import type { Source } from '../../shared/source.js'
import type { EnrichmentPipeline } from '../enrich/enrichment-pipeline.js'
import type { IngestionService, IngestResult } from './ingestion-service.js'

/** Sink for the per-file ingestion log (Error, Warnings, counts, method). */
export type IngestLogger = (report: IngestResult) => void

const consoleLogger: IngestLogger = (r) => {
  const parts = [
    `ingest ${r.status}`,
    `path=${r.path}`,
    r.method ? `method=${r.method}` : '',
    r.pieceCount !== undefined ? `pieces=${r.pieceCount}` : '',
    r.topicCount !== undefined ? `topics=${r.topicCount}` : '',
    r.warnings?.length ? `warnings=${r.warnings.join('; ')}` : '',
    r.error ? `error=${r.error}` : '',
  ].filter(Boolean)
  const line = parts.join(' ')
  if (r.status === 'error') console.error(line)
  else if (r.status === 'empty' || r.warnings?.length) console.warn(line)
  else console.info(line)
}

/**
 * Ties extraction to enrichment: a file dropped in (or Markdown authored) is
 * extracted into the Workspace, then enriched + indexed. This is the app-level
 * "ingest" the triggers and IPC handlers drive. Each file is isolated — a failing
 * enrichment is recorded as an 'error' result, never thrown, so one bad file can't
 * sink the batch or hang the UI.
 */
export class IngestionWorkflow {
  readonly #service: IngestionService
  readonly #pipeline: EnrichmentPipeline
  readonly #log: IngestLogger

  constructor(
    service: IngestionService,
    pipeline: EnrichmentPipeline,
    log: IngestLogger = consoleLogger,
  ) {
    this.#service = service
    this.#pipeline = pipeline
    this.#log = log
  }

  async ingestPaths(paths: string[]): Promise<IngestResult[]> {
    const results = await this.#service.ingestPaths(paths)
    for (const result of results) {
      if (result.status === 'ingested' && result.sourceId) {
        try {
          const enriched = await this.#pipeline.run(result.sourceId)
          result.pieceCount = enriched.pieces.length
          result.topicCount = enriched.topics.length
        } catch (err) {
          result.status = 'error'
          result.error = (err as Error).message
        }
      }
      this.#log(result)
    }
    return results
  }

  async ingestAuthored(markdown: string): Promise<Source> {
    const source = this.#service.ingestAuthored(markdown)
    await this.#pipeline.run(source.id)
    return source
  }
}
