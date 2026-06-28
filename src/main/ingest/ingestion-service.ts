import { basename } from 'node:path'
import type { Source } from '../db/source-store.js'
import type { ExtractorRegistry } from './extractor.js'
import type { Ingestor } from './ingestor.js'

export type IngestStatus = 'ingested' | 'unsupported' | 'error'

export interface IngestResult {
  path: string
  status: IngestStatus
  sourceId?: string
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
        const source = await this.#ingestor.ingestFile(path)
        results.push({ path, status: 'ingested', sourceId: source.id })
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
