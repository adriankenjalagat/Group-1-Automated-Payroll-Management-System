import { useEffect, useRef, useState, type FormEvent } from 'react'
import { authApi } from '../api/auth'
import { Alert, Button, PasswordField, PasswordRules, passwordRules } from '../MsuPayroll'
import type { MockUser } from '../auth/mockData'
import { seedUsers } from '../admin/data'

export type AccountProfile = {
  name: string
  employeeId: string
  email: string
  username: string
  role: string
  office: string
  profilePhoto?: string
}

export function profileFor(user: MockUser, role: string): AccountProfile {
  const seeded = seedUsers.find((s) => s.username === user.username)
  const idx = Math.max(0, ['msantos', 'jdelacruz', 'avillanueva', 'rbautista', 'etorres', 'mlim', 'tnavarro', 'caquino', 'lmercado', 'preyes'].indexOf(user.username))
  return {
    name: user.name, email: user.email, username: user.username, role, office: user.office,
    employeeId: seeded?.employeeId ?? `TEST-${String(100 + idx).padStart(4, '0')}`,
    profilePhoto: user.profilePhoto,
  }
}

const card = 'elevate rounded-card bg-surface p-5 sm:p-8'

function ReadOnlyDetail({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-control border border-border bg-canvas/50 px-4 py-3">
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-text break-all">{value}</dd>
      {hint && <p className="mt-1 text-xs text-text-muted">{hint}</p>}
    </div>
  )
}

function readStoredPhoto(username: string): string | null {
  if (!username || typeof window === 'undefined') return null
  try {
    const direct = localStorage.getItem(`msu_profile_photo_${username}`)
    if (direct) return direct
    const rawUser = sessionStorage.getItem('msu_user')
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as MockUser
      if (parsed?.username === username && parsed.profilePhoto) return parsed.profilePhoto
    }
  } catch {
    // Ignore storage read errors
  }
  return null
}

function persistLocalPhoto(username: string, photo: string | null) {
  if (!username || typeof window === 'undefined') return
  try {
    if (photo) {
      localStorage.setItem(`msu_profile_photo_${username}`, photo)
    } else {
      localStorage.removeItem(`msu_profile_photo_${username}`)
    }
    const rawUser = sessionStorage.getItem('msu_user')
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as MockUser
      if (parsed?.username === username) {
        const updated: MockUser = { ...parsed, profilePhoto: photo || undefined }
        sessionStorage.setItem('msu_user', JSON.stringify(updated))
        window.dispatchEvent(new CustomEvent('msu-user-updated', { detail: updated }))
        return
      }
    }
    window.dispatchEvent(new CustomEvent('msu-user-updated'))
  } catch {
    // Ignore storage quota errors
  }
}

async function fileToProfileDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })

  if (file.type === 'image/gif') return rawDataUrl

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Invalid image'))
      image.src = rawDataUrl
    })
    const maxDim = 320
    const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim))
    const width = Math.max(1, Math.round((img.width || maxDim) * scale))
    const height = Math.max(1, Math.round((img.height || maxDim) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return rawDataUrl
    ctx.drawImage(img, 0, 0, width, height)
    const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    return canvas.toDataURL(outType, 0.88)
  } catch {
    return rawDataUrl
  }
}

function ProfilePhoto({
  name,
  username,
  initialPhoto,
  onAudit,
}: {
  name: string
  username: string
  initialPhoto?: string
  onAudit?: (action: string, target: string, toast: string) => void
}) {
  const [url, setUrl] = useState<string | null>(() => initialPhoto || readStoredPhoto(username))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setUrl(initialPhoto || readStoredPhoto(username))
  }, [initialPhoto, username])

  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('')

  async function pick(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Choose an image file, such as a JPG or PNG.')
    if (file.size > 2 * 1024 * 1024) return setError('Choose an image under 2 MB.')
    setError('')
    setSavedNotice('')
    setSaving(true)
    try {
      const dataUrl = await fileToProfileDataUrl(file)
      setUrl(dataUrl)
      persistLocalPhoto(username, dataUrl)
      if (sessionStorage.getItem('msu_token')) {
        await authApi.updateProfilePhoto(dataUrl)
      }
      setSavedNotice('Profile photo saved.')
      onAudit?.('Updated profile photo of', name, 'Profile photo saved')
    } catch (err: any) {
      setError(err?.message || 'Failed to save profile photo.')
    } finally {
      setSaving(false)
    }
  }

  async function removePhoto() {
    setError('')
    setSavedNotice('')
    setSaving(true)
    try {
      setUrl(null)
      persistLocalPhoto(username, null)
      if (sessionStorage.getItem('msu_token')) {
        await authApi.updateProfilePhoto(null)
      }
      setSavedNotice('Profile photo removed.')
      onAudit?.('Removed profile photo of', name, 'Profile photo removed')
    } catch (err: any) {
      setError(err?.message || 'Failed to remove profile photo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex items-center gap-4">
      {url
        ? <img src={url} alt="Your profile photo" className="size-16 rounded-full object-cover shrink-0" />
        : <span aria-hidden="true" className="size-16 rounded-full bg-primary/15 text-primary text-lg font-semibold grid place-items-center shrink-0">{initials}</span>}
      <div className="min-w-0">
        <p className="text-sm font-semibold">Profile photo</p>
        <div className="flex flex-wrap gap-x-4 items-center">
          <Button variant="link" disabled={saving} onClick={() => input.current?.click()}>
            {saving ? 'Saving…' : url ? 'Change photo' : 'Upload photo'}
          </Button>
          {url && !saving && <Button variant="link" onClick={() => void removePhoto()}>Remove</Button>}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        {error ? (
          <p role="alert" className="text-xs text-danger font-medium">{error}</p>
        ) : savedNotice ? (
          <p role="status" className="text-xs text-success font-medium">{savedNotice}</p>
        ) : (
          <p className="text-xs text-text-muted">JPG or PNG image under 2 MB.</p>
        )}
      </div>
    </div>
  )
}

export function ChangePassword({ onCancel }: { onCancel?: () => void } = {}) {
  const [f, setF] = useState({ cur: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<typeof f>>({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => { setDone(false); setServerError(''); setF((s) => ({ ...s, [k]: v })) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!f.cur) next.cur = 'Enter your current password.'
    if (!f.next) next.next = 'Enter a new password.'
    else if (!passwordRules.every((r) => r.test(f.next))) next.next = 'Your new password does not meet all requirements yet.'
    else if (f.next === f.cur) next.next = 'Choose a password different from your current one.'
    if (!f.confirm) next.confirm = 'Confirm your new password.'
    else if (f.confirm !== f.next) next.confirm = 'Passwords do not match.'
    setErrors(next)
    setServerError('')
    setDone(false)
    if (Object.keys(next).length) return
    setLoading(true)
    try {
      await authApi.changePassword(f.cur, f.next)
      setF({ cur: '', next: '', confirm: '' })
      setDone(true)
    } catch (err: any) {
      const msg = err?.message || 'Failed to update password.'
      if (/current password/i.test(msg)) {
        setErrors({ cur: msg })
      } else {
        setServerError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {done && <Alert tone="success" title="Password changed">Your new password has been saved to the database. Use it the next time you sign in.</Alert>}
      {serverError && <Alert tone="danger" title="Unable to change password">{serverError}</Alert>}
      <PasswordField label="Current password" autoComplete="current-password" value={f.cur} onChange={(e) => set('cur')(e.target.value)} error={errors.cur} />
      <PasswordField label="New password" autoComplete="new-password" value={f.next} onChange={(e) => set('next')(e.target.value)} error={errors.next} />
      <PasswordRules value={f.next} />
      <PasswordField label="Confirm new password" autoComplete="new-password" value={f.confirm} onChange={(e) => set('confirm')(e.target.value)} error={errors.confirm} />
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} className="h-11! px-5!">
            Close
          </Button>
        )}
        <Button type="submit" loading={loading} className="h-11! px-5!">{loading ? 'Saving…' : 'Change Password'}</Button>
      </div>
    </form>
  )
}

export function MyAccount({
  profile,
  lastSignIn,
  onAudit,
  hideHeading = false,
  extraInfo,
}: {
  profile: AccountProfile
  lastSignIn?: string
  onAudit?: (action: string, target: string, toast: string) => void
  hideHeading?: boolean
  extraInfo?: { label: string; value: string; hint?: string }[]
}) {
  return (
    <div className="grid gap-6">
      <section className={card} aria-labelledby={hideHeading ? undefined : 'acct-title'}>
        {!hideHeading && <h2 id="acct-title" className="text-lg font-semibold mb-4">My Account</h2>}
        <div className="grid gap-6">
          <ProfilePhoto
            name={profile.name}
            username={profile.username}
            initialPhoto={profile.profilePhoto}
            onAudit={onAudit}
          />
          <dl className="grid gap-4 md:grid-cols-2">
            <ReadOnlyDetail label="Full Name" value={profile.name} hint="Official name changes require verification." />
            <ReadOnlyDetail label="Employee ID" value={profile.employeeId} />
            <ReadOnlyDetail label="Username" value={profile.username} />
            <ReadOnlyDetail label="Assigned Role" value={profile.role} hint="Roles are assigned by a System Administrator." />
            <ReadOnlyDetail label="Institutional Email" value={profile.email} />
            {extraInfo?.map((item) => (
              <ReadOnlyDetail key={item.label} label={item.label} value={item.value} hint={item.hint} />
            ))}
          </dl>
          <p className="text-xs text-text-muted text-pretty">
            Account details are read-only. To update your official name, employee ID, email, or role, contact the HR Office or System Administrator.{lastSignIn ? ` Last sign-in: ${lastSignIn}.` : ''}
          </p>
        </div>
      </section>
    </div>
  )
}
