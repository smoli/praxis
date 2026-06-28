// Deterministic extraction: file content -> Markdown, with NO LLM involved
// (spec §12). An Extractor handles one or more file types; the registry selects
// one by file extension. See specs/ubiquitous-language.md ("Extractor").

/** What an Extractor produces: the text plus telemetry for the ingestion log. */
export interface ExtractionResult {
  /** The extracted Markdown / plain text. */
  text: string
  /** Method actually used; overrides the extractor's id (e.g. 'pdf' → 'pdf+ocr'). */
  method?: string
  /** Non-fatal notes surfaced to the ingestion log (e.g. an OCR fallback). */
  warnings?: string[]
}

export interface Extractor {
  /** Stable identifier, e.g. 'plain-text'. */
  readonly id: string
  /** Lower-case file extensions this extractor handles (no dot), e.g. ['md']. */
  readonly extensions: readonly string[]
  /** Convert raw file content to Markdown. */
  extract(content: Buffer, filename: string): Promise<ExtractionResult>
}

export class ExtractorRegistry {
  readonly #byExtension = new Map<string, Extractor>()

  /** Register an extractor for its declared extensions (last wins on conflict). */
  register(extractor: Extractor): this {
    for (const ext of extractor.extensions) {
      this.#byExtension.set(ext.toLowerCase(), extractor)
    }
    return this
  }

  /** The extractor for a filename's extension, or undefined if none. */
  extractorFor(filename: string): Extractor | undefined {
    const ext = extensionOf(filename)
    return ext ? this.#byExtension.get(ext) : undefined
  }

  /** Extract to Markdown; throws if no extractor handles the file type. */
  async extract(filename: string, content: Buffer): Promise<ExtractionResult> {
    const extractor = this.extractorFor(filename)
    if (!extractor) {
      throw new Error(`No extractor registered for "${filename}"`)
    }
    const result = await extractor.extract(content, filename)
    return { ...result, method: result.method ?? extractor.id }
  }
}

function extensionOf(filename: string): string | undefined {
  const dot = filename.lastIndexOf('.')
  if (dot < 0 || dot === filename.length - 1) return undefined
  return filename.slice(dot + 1).toLowerCase()
}
