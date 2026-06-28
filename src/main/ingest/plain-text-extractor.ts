import type { ExtractionResult, Extractor } from './extractor.js'

/**
 * Passthrough for Markdown and plain text: the content already *is* the carrier,
 * so we only normalize line endings. This is the Import path for `.md`/`.txt`
 * files and the underlying mechanism for Native authoring.
 */
export class PlainTextExtractor implements Extractor {
  readonly id = 'plain-text'
  readonly extensions = ['md', 'markdown', 'txt'] as const

  async extract(content: Buffer): Promise<ExtractionResult> {
    return { text: content.toString('utf8').replace(/\r\n/g, '\n') }
  }
}
