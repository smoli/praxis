import type { ExtractionResult, Extractor } from './extractor.js'

/**
 * OCR engine for scanned/image-only PDFs (no usable text layer). Behind a seam so
 * the extractor's decision logic is testable with a fake, and the real engine
 * (Tesseract today, possibly a vision LLM later) can be swapped without rewrites.
 */
export interface PdfOcr {
  /** OCR every page of a PDF; returns the recognized text per page. */
  ocrPages(pdf: Buffer): Promise<string[]>
}

export interface PdfExtractorDeps {
  /** OCR fallback for scanned PDFs; omit to leave OCR disabled. */
  ocr?: PdfOcr
  /** Below this many characters of text-layer output, treat the PDF as scanned. */
  minChars?: number
}

/**
 * Extracts text from PDFs via pdfjs (pure JS). Born-digital PDFs use the embedded
 * text layer — deterministic, no LLM. When that yields almost nothing (a scan),
 * we fall back to OCR if an engine is wired; the result is persisted to the
 * Workspace so re-embedding never re-runs OCR (file-as-truth, §12).
 */
export class PdfExtractor implements Extractor {
  readonly id = 'pdf'
  readonly extensions = ['pdf'] as const
  readonly #ocr: PdfOcr | undefined
  readonly #minChars: number

  constructor(deps: PdfExtractorDeps = {}) {
    this.#ocr = deps.ocr
    this.#minChars = deps.minChars ?? 16
  }

  async extract(content: Buffer): Promise<ExtractionResult> {
    const textLayer = await this.#extractTextLayer(content)
    if (textLayer.replace(/\s/g, '').length >= this.#minChars) {
      return { text: textLayer }
    }

    // Looks like a scan: little or no embedded text.
    if (!this.#ocr) {
      return {
        text: textLayer,
        warnings: ['No text layer found (looks like a scan); OCR is disabled.'],
      }
    }

    const pages = await this.#ocr.ocrPages(content)
    const text = pages
      .map((p) => p.trim())
      .join('\n\n')
      .trim()
    const warnings =
      text.length > 0
        ? [`No text layer; applied OCR to ${pages.length} page(s).`]
        : ['No text layer and OCR found no text.']
    return { text, method: 'pdf+ocr', warnings }
  }

  async #extractTextLayer(content: Buffer): Promise<string> {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const loadingTask = getDocument({ data: new Uint8Array(content), useSystemFonts: true })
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
