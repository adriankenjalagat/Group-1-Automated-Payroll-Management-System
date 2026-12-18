export type PrintDocumentOptions = {
  title?: string
  landscape?: boolean
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Prints the active `.print-area` cleanly via a hidden same-origin iframe.
 * Eliminates Chromium native `<dialog>` top-layer centering and overflow clipping
 * while keeping full Tailwind styles, images, colors, and multi-page pagination.
 */
export function printActiveDocument(options: PrintDocumentOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const { title = 'MSU–Naawan Official Form', landscape = false } = options

  // Prefer the `.print-area` inside the currently open modal `<dialog>` if present
  const area =
    document.querySelector<HTMLElement>('dialog[open] .print-area') ??
    document.querySelector<HTMLElement>('.print-area')

  if (!area) {
    window.print()
    return
  }

  const clone = area.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.print\\:hidden').forEach((el) => el.remove())
  clone.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    if (src) {
      try {
        img.setAttribute('src', new URL(src, window.location.href).href)
      } catch {
        // leave data/blob URLs untouched
      }
    }
  })

  const styleMarkup = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style'),
  )
    .map((node) => {
      if (node.tagName === 'LINK') {
        const href = node.getAttribute('href')
        if (!href) return ''
        const absHref = new URL(href, window.location.href).href
        return `<link rel="stylesheet" href="${escapeHtml(absHref)}" />`
      }
      return `<style>${node.textContent ?? ''}</style>`
    })
    .join('\n')

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.top = '0'
  iframe.style.left = '-10000px'
  iframe.style.width = landscape ? '1122px' : '794px'
  iframe.style.height = '1px'
  iframe.style.border = '0'
  iframe.style.visibility = 'hidden'
  iframe.style.pointerEvents = 'none'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (!doc || !win) {
    iframe.remove()
    window.print()
    return
  }

  const pageSize = landscape ? 'A4 landscape' : 'A4 portrait'
  const pageMargin = landscape ? '8mm' : '10mm'

  doc.open()
  doc.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    ${styleMarkup}
    <style>
      @page {
        size: ${pageSize};
        margin: ${pageMargin};
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .print-root {
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .print-root .print-area {
        position: static !important;
        inset: auto !important;
        width: 100% !important;
        max-width: none !important;
        max-height: none !important;
        height: auto !important;
        margin: 0 !important;
        overflow: visible !important;
        box-shadow: none !important;
        background: #ffffff !important;
        color: #0f172a !important;
        --color-surface: #ffffff;
        --color-canvas: #f8fafc;
        --color-text: #0f172a;
        --color-text-muted: #475569;
        --color-border: #cbd5e1;
        --color-border-strong: #94a3b8;
        --color-accent: #17325c;
        --color-on-accent: #ffffff;
        --color-success: #15803d;
        --color-success-soft: #f0fdf4;
      }
      .print-root .overflow-x-auto,
      .print-root .overflow-hidden,
      .print-root .overflow-y-auto {
        overflow: visible !important;
      }
      .print-root table {
        page-break-inside: auto;
      }
      .print-root tr {
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .print-root thead {
        display: table-header-group;
      }
      @media print {
        body * {
          visibility: visible !important;
        }
        .print-root .print-area {
          position: static !important;
          inset: auto !important;
        }
      }
    </style>
  </head>
  <body>
    <div class="print-root"></div>
  </body>
</html>`)
  doc.close()

  const root = doc.querySelector('.print-root')
  if (root) {
    root.appendChild(doc.importNode(clone, true))
  }

  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    window.setTimeout(() => {
      iframe.remove()
    }, 300)
  }

  win.addEventListener('afterprint', cleanup, { once: true })

  // Wait for stylesheets and images to finish loading inside the print iframe
  const linkPromises = Array.from(
    doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ).map((link) => {
    if (link.sheet) return Promise.resolve()
    return new Promise<void>((resolve) => {
      link.addEventListener('load', () => resolve(), { once: true })
      link.addEventListener('error', () => resolve(), { once: true })
    })
  })

  const imgPromises = Array.from(doc.querySelectorAll<HTMLImageElement>('img')).map(
    (img) => {
      if (img.complete) return Promise.resolve()
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true })
        img.addEventListener('error', () => resolve(), { once: true })
      })
    },
  )

  let printed = false
  const runPrint = () => {
    if (printed) return
    printed = true
    win.focus()
    win.print()
    // Fallback cleanup in case afterprint does not fire
    window.setTimeout(cleanup, 60_000)
  }

  const timeout = window.setTimeout(runPrint, 1500)
  Promise.all([...linkPromises, ...imgPromises]).then(() => {
    window.clearTimeout(timeout)
    window.setTimeout(runPrint, 80)
  })
}
