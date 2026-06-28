import type { FileSourceStore } from '../workspace/file-source-store.js'
import type { RelationshipStore } from '../workspace/relationship-store.js'
import type { TopicStore } from '../workspace/topic-store.js'
import type { Enricher, EnrichmentResult } from './enrichment.js'
import { preserveArtifactState } from './preserve-artifact-state.js'
import type { WorkspaceIndexer } from './workspace-indexer.js'

export interface PipelineStores {
  sources: FileSourceStore
  topics: TopicStore
  relationships: RelationshipStore
}

/**
 * Ties the enrichment loop together for an already-ingested Source: load it,
 * enrich, canonicalize topics (match/mint), persist (pieces.json +
 * summary/topics/artifacts frontmatter + relationships.json), and project into
 * the SQLite Index.
 */
export class EnrichmentPipeline {
  readonly #enricher: Enricher
  readonly #sources: FileSourceStore
  readonly #topics: TopicStore
  readonly #relationships: RelationshipStore
  readonly #indexer: WorkspaceIndexer

  constructor(enricher: Enricher, stores: PipelineStores, indexer: WorkspaceIndexer) {
    this.#enricher = enricher
    this.#sources = stores.sources
    this.#topics = stores.topics
    this.#relationships = stores.relationships
    this.#indexer = indexer
  }

  async run(sourceId: string): Promise<EnrichmentResult> {
    const source = this.#sources.get(sourceId)
    if (!source) throw new Error(`EnrichmentPipeline: unknown source "${sourceId}"`)

    const input = { id: source.id, markdown: source.markdown }
    const result = await this.#enricher.enrich(input)

    // Canonicalize topics (match existing or mint) on the source and each piece.
    const topics = this.#topics.resolve(result.topics)
    const pieces = result.pieces.map((p) => ({ ...p, topics: this.#topics.resolve(p.topics) }))

    // Re-enrichment preserves human-owned artifact state (§12); a fresh source has none.
    const previous = this.#sources.getEnrichment(sourceId)?.artifacts ?? []
    const artifacts = preserveArtifactState(previous, result.artifacts)

    this.#sources.savePieces(sourceId, pieces)
    this.#sources.saveEnrichment(sourceId, { summary: result.summary, topics, artifacts })
    this.#relationships.setSourceRelationships(sourceId, result.relationships)
    await this.#indexer.indexSource(input, pieces, result.summary)

    return { ...result, topics, pieces, artifacts }
  }
}
