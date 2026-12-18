import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AuthFlow } from './auth/AuthFlow'

type BoundaryState = {
  error: Error | null
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MSU Payroll UI ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-dvh bg-canvas text-text grid place-items-center p-6">
          <div className="w-full max-w-lg rounded-card border border-border bg-surface p-6 shadow-md grid gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-danger">
                MSU–Naawan Payroll System · Recovery
              </p>
              <h1 className="mt-1 text-lg font-bold text-text">
                Something went wrong while rendering this screen
              </h1>
              <p className="mt-2 text-sm text-text-muted">
                {this.state.error.message || 'An unexpected runtime error occurred.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-on-primary cursor-pointer hover:opacity-90"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem('msu_token')
                    sessionStorage.removeItem('msu_user')
                    localStorage.removeItem('msu_token')
                    localStorage.removeItem('msu_user')
                  } catch {
                    // ignore
                  }
                  window.location.reload()
                }}
                className="rounded-control border border-border bg-canvas px-4 py-2 text-sm font-semibold text-text cursor-pointer hover:bg-info-soft"
              >
                Sign Out &amp; Reset Session
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthFlow />
    </AppErrorBoundary>
  )
}
