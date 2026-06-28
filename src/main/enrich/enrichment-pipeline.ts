import type { FileSourceStore } from '../workspace/file-source-store.js'
import type { Enricher, EnrichmentResult, SourceInput } from './enrichment.js'
import type { WorkspaceIndexer } from './workspace-indexer.js'

/**
 * Ties the enrichment loop together: enrich a source, persist its pieces to the
 * Workspace (`pieces.json`), and project it into the SQLite Index. The summary +
 * artifacts frontmatter write is the next slice (see STEPS3).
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

  async run(source: SourceInput): Promise<EnrichmentResult> {
    const result = await this.#enricher.enrich(source)
    this.#sources.savePieces(source.id, result.pieces)
    await this.#indexer.indexSource(source, result.pieces, result.summary)
    return result
  }
}
