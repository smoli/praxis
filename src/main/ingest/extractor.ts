// Deterministic extraction: file content -> Markdown, with NO LLM involved
// (spec §12). An Extractor handles one or more file types; the registry selects
// one by file extension. See specs/ubiquitous-language.md ("Extractor").

export interface Extractor {
  /** Stable identifier, e.g. 'plain-text'. */
  readonly id: string
  /** Lower-case file extensions this extractor handles (no dot), e.g. ['md']. */
  readonly extensions: readonly string[]
  /** Convert raw file content to Markdown. */
  extract(content: Buffer, filename: string): Promise<string>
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
  async extract(filename: string, content: Buffer): Promise<string> {
    const extractor = this.extractorFor(filename)
    if (!extractor) {
      throw new Error(`No extractor registered for "${filename}"`)
    }
    return extractor.extract(content, filename)
  }
}

function extensionOf(filename: string): string | undefined {
  const dot = filename.lastIndexOf('.')
  if (dot < 0 || dot === filename.length - 1) return undefined
  return filename.slice(dot + 1).toLowerCase()
}
