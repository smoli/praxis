import type { FileSourceStore } from '../workspace/file-source-store.js'
import type { Enricher, EnrichmentResult } from './enrichment.js'
import type { WorkspaceIndexer } from './workspace-indexer.js'

/**
 * Ties the enrichment loop together for an already-ingested Source: load it from
 * the Workspace, enrich, persist (pieces.json + summary/topics/artifacts into
 * frontmatter), and project into the SQLite Index.
 */
export class EnrichmentPipeline {
  readonly #enricher: Enricher
  readonly #sources: FileSourceStore
  readonly #indexer: WorkspaceIndexer

  constructor(enricher: Enricher, sources: FileSourceStore, indexer: WorkspaceIndexer) {
    this.#enricher = enricher
    this.#sources = sources
    this.#indexer = indexer
  }

  async run(sourceId: string): Promise<EnrichmentResult> {
    const source = this.#sources.get(sourceId)
    if (!source) throw new Error(`EnrichmentPipeline: unknown source "${sourceId}"`)

    const input = { id: source.id, markdown: source.markdown }
    const result = await this.#enricher.enrich(input)

    this.#sources.savePieces(sourceId, result.pieces)
    this.#sources.saveEnrichment(sourceId, {
      summary: result.summary,
      topics: result.topics,
      artifacts: result.artifacts,
    })
    await this.#indexer.indexSource(input, result.pieces, result.summary)

    return result
  }
}
