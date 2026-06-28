import type { Source } from '../../shared/source.js'
import type { EnrichmentPipeline } from '../enrich/enrichment-pipeline.js'
import type { IngestionService, IngestResult } from './ingestion-service.js'

/**
 * Ties extraction to enrichment: a file dropped in (or Markdown authored) is
 * extracted into the Workspace, then enriched + indexed. This is the app-level
 * "ingest" the triggers and IPC handlers drive.
 */
export class IngestionWorkflow {
  readonly #service: IngestionService
  readonly #pipeline: EnrichmentPipeline

  constructor(service: IngestionService, pipeline: EnrichmentPipeline) {
    this.#service = service
    this.#pipeline = pipeline
  }

  async ingestPaths(paths: string[]): Promise<IngestResult[]> {
    const results = await this.#service.ingestPaths(paths)
    for (const result of results) {
      if (result.status === 'ingested' && result.sourceId) {
        await this.#pipeline.run(result.sourceId)
      }
    }
    return results
  }

  async ingestAuthored(markdown: string): Promise<Source> {
    const source = this.#service.ingestAuthored(markdown)
    await this.#pipeline.run(source.id)
    return source
  }
}
