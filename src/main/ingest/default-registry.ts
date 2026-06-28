import { DocxExtractor } from './docx-extractor.js'
import { ExtractorRegistry } from './extractor.js'
import { HtmlExtractor } from './html-extractor.js'
import { PdfExtractor, type PdfOcr } from './pdf-extractor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

/**
 * The registry wired with the built-in extractors.
 *
 * Implemented: plain-text (md/markdown/txt), HTML, DOCX, PDF.
 * Pending (see STEPS2): Outlook .msg, and ODT (the latter needs Pandoc).
 *
 * Pass an `ocr` engine to enable the PDF extractor's scanned-page fallback.
 */
export function createDefaultExtractorRegistry(ocr?: PdfOcr): ExtractorRegistry {
  return new ExtractorRegistry()
    .register(new PlainTextExtractor())
    .register(new HtmlExtractor())
    .register(new DocxExtractor())
    .register(new PdfExtractor({ ocr }))
}
