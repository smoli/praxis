import { DocxExtractor } from './docx-extractor.js'
import { ExtractorRegistry } from './extractor.js'
import { HtmlExtractor } from './html-extractor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

/**
 * The registry wired with the built-in extractors.
 *
 * Implemented: plain-text (md/markdown/txt), HTML, DOCX.
 * Pending (see STEPS2): PDF, Outlook .msg, and ODT (the latter needs Pandoc).
 */
export function createDefaultExtractorRegistry(): ExtractorRegistry {
  return new ExtractorRegistry()
    .register(new PlainTextExtractor())
    .register(new HtmlExtractor())
    .register(new DocxExtractor())
}
