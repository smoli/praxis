import { basename } from 'node:path'
import type { Source } from '../db/source-store.js'
import type { ExtractorRegistry } from './extractor.js'
import type { Ingestor } from './ingestor.js'

export type IngestStatus = 'ingested' | 'empty' | 'unsupported' | 'error'

export interface IngestResult {
  path: string
  status: IngestStatus
  sourceId?: string
  /** Extraction method used (e.g. 'pdf', 'pdf+ocr', 'docx'). */
  method?: string
  /** Atomic pieces produced by enrichment (set once enriched). */
  pieceCount?: number
  /** Topics on the source after enrichment (set once enriched). */
  topicCount?: number
  /** Non-fatal notes (e.g. an OCR fallback, or a scan with no text). */
  warnings?: string[]
  /** Fatal error message (status 'error'). */
  error?: string
}

/**
 * The single funnel all three triggers (watched folder, drag-drop, author-in-app)
 * feed into. Skips unsupported file types and isolates per-file failures so one
 * bad file can't sink a whole batch.
 */
export class IngestionService {
  readonly #ingestor: Ingestor
  readonly #registry: ExtractorRegistry

  constructor(ingestor: Ingestor, registry: ExtractorRegistry) {
    this.#ingestor = ingestor
    this.#registry = registry
  }

  /** Import a batch of files (watched folder / drag-drop). */
  async ingestPaths(paths: string[]): Promise<IngestResult[]> {
    const results: IngestResult[] = []
    for (const path of paths) {
      if (!this.#registry.extractorFor(basename(path))) {
        results.push({ path, status: 'unsupported' })
        continue
      }
      try {
        const { source, method, warnings, empty } = await this.#ingestor.ingestFile(path)
        // An empty extraction (e.g. a scan with OCR off) is not enrichable — skip
        // it gracefully rather than feeding the LLM a blank document.
        results.push({
          path,
          status: empty ? 'empty' : 'ingested',
          sourceId: source.id,
          method,
          ...(warnings.length > 0 ? { warnings } : {}),
        })
      } catch (err) {
        results.push({ path, status: 'error', error: (err as Error).message })
      }
    }
    return results
  }

  /** Author-in-app: persist Markdown written in the app (Native flavor). */
  ingestAuthored(markdown: string): Source {
    return this.#ingestor.ingestNative(markdown)
  }
}
