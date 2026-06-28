import mammoth from 'mammoth'
import type { ExtractionResult, Extractor } from './extractor.js'
import { htmlToMarkdown } from './html-to-markdown.js'

/**
 * Extracts Markdown from .docx (Word) files. mammoth maps the document to
 * semantic HTML, which we convert to Markdown — deterministic, no LLM.
 */
export class DocxExtractor implements Extractor {
  readonly id = 'docx'
  readonly extensions = ['docx'] as const

  async extract(content: Buffer): Promise<ExtractionResult> {
    const { value: html } = await mammoth.convertToHtml({ buffer: content })
    return { text: htmlToMarkdown(html) }
  }
}
