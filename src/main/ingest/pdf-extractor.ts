import type { Extractor } from './extractor.js'

/**
 * Extracts text from PDF files via pdfjs (pure JS, no native deps). Output is the
 * page text joined by blank lines — deterministic, no LLM. Layout/figures are not
 * recovered here; the raw original stays reachable for that (spec §7.3).
 *
 * NOTE: scanned/image-only PDFs yield little/no text (OCR is out of scope).
 */
export class PdfExtractor implements Extractor {
  readonly id = 'pdf'
  readonly extensions = ['pdf'] as const

  async extract(content: Buffer): Promise<string> {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const loadingTask = getDocument({
      data: new Uint8Array(content),
      useSystemFonts: true,
    })
    const doc = await loadingTask.promise

    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const text = await page.getTextContent()
      pages.push(
        text.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .trim(),
      )
    }
    await loadingTask.destroy()
    return pages.join('\n\n')
  }
}
