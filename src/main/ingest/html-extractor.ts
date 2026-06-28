import type { ExtractionResult, Extractor } from './extractor.js'
import { htmlToMarkdown } from './html-to-markdown.js'

/** Extracts Markdown from HTML documents. Deterministic, no LLM. */
export class HtmlExtractor implements Extractor {
  readonly id = 'html'
  readonly extensions = ['html', 'htm'] as const

  async extract(content: Buffer): Promise<ExtractionResult> {
    return { text: htmlToMarkdown(content.toString('utf8')) }
  }
}
