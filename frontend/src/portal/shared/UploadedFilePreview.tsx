import { useEffect, useState } from "react"
import { Alert, Icon } from "../../MsuPayroll"
import { submissionsApi } from "../../api/submissions"

/** Fetches and renders an inline preview + download action for an uploaded submission attachment. */
export function UploadedFilePreview({
  submissionId,
  filename,
  storedFilename,
}: {
  submissionId: string
  filename: string
  storedFilename?: string
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [mimeType, setMimeType] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    setLoading(true)
    setError(null)
    setBlobUrl(null)

    const url = submissionsApi.downloadFileUrl(
      submissionId,
      storedFilename || filename,
    )
    const token =
      typeof window !== "undefined" ? sessionStorage.getItem("msu_token") : null

    fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) {
          let message = "Attachment file is not available on the server."
          try {
            const body = await res.json()
            if (body?.message) message = body.message
          } catch {
            // ignore non-JSON error body
          }
          throw new Error(message)
        }
        const contentType = res.headers.get("Content-Type") || ""
        const blob = await res.blob()
        return { blob, contentType: contentType || blob.type }
      })
      .then(({ blob, contentType }) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setBlobUrl(objectUrl)
        setMimeType(contentType)
        setLoading(false)
      })
      .catch((err: any) => {
        if (!active) return
        setError(err?.message || "Could not load file preview.")
        setLoading(false)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [submissionId, filename, storedFilename])

  const lower = filename.toLowerCase()
  const isPdf = mimeType.includes("pdf") || lower.endsWith(".pdf")
  const isImage =
    mimeType.startsWith("image/") ||
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg")

  if (loading) {
    return (
      <div className="rounded-control border border-border bg-canvas p-6 text-center text-sm text-text-muted">
        Loading uploaded document...
      </div>
    )
  }

  if (error || !blobUrl) {
    return (
      <Alert tone="warning" title="Attachment preview unavailable">
        {error || "Payroll attachment reference. Original file content is not available."}
      </Alert>
    )
  }

  return (
    <div className="grid gap-3">
      {isPdf ? (
        <iframe
          src={blobUrl}
          title={filename}
          className="h-[26rem] w-full rounded-control border border-border bg-white"
        />
      ) : isImage ? (
        <div className="flex justify-center rounded-control border border-border bg-canvas p-3">
          <img
            src={blobUrl}
            alt={filename}
            className="max-h-[26rem] max-w-full rounded object-contain"
          />
        </div>
      ) : (
        <Alert tone="info" title="File ready for download">
          Inline preview is not supported for this file type. Use the download button below to open it.
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <a
          href={blobUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-xs font-medium text-text hover:bg-canvas"
        >
          <Icon name="eye" size={14} /> Open in New Tab
        </a>
        <a
          href={blobUrl}
          download={filename}
          className="inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-3 text-xs font-semibold text-white hover:opacity-90"
        >
          <Icon name="clipboard" size={14} /> Download File
        </a>
      </div>
    </div>
  )
}
