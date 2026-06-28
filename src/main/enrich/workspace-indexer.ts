import type { PieceIndex } from '../db/piece-index.js'
import type { Embedder } from '../../shared/embedder.js'
import type { Piece } from '../../shared/piece.js'
import type { VectorRecord, VectorStore } from '../../shared/vector-store.js'
import { chunk } from './chunker.js'

export interface IndexableSource {
  id: string
  markdown: string
}

/**
 * Projects a source's enrichment into the SQLite Index: embeds its pieces,
 * (recomputed) chunks, and summary as passages and upserts the vectors, and
 * projects piece metadata + topics into the `PieceIndex` for retrieval. The Index
 * is rebuildable from the Workspace — this is the build (and re-embed) step.
 */
export class WorkspaceIndexer {
  readonly #embedder: Embedder
  readonly #store: VectorStore
  readonly #pieces: PieceIndex

  constructor(embedder: Embedder, store: VectorStore, pieces: PieceIndex) {
    this.#embedder = embedder
    this.#store = store
    this.#pieces = pieces
  }

  async indexSource(source: IndexableSource, pieces: Piece[], summary: string): Promise<void> {
    this.#pieces.replaceSourcePieces(source.id, pieces)

    const records: VectorRecord[] = []

    if (pieces.length > 0) {
      const vectors = await this.#embedder.embedPassages(pieces.map((p) => p.text))
      pieces.forEach((p, i) => {
        records.push({ id: p.id, kind: 'piece', sourceId: source.id, embedding: vectors[i]! })
      })
    }

    const chunks = chunk(source.markdown)
    if (chunks.length > 0) {
      const vectors = await this.#embedder.embedPassages(chunks.map((c) => c.text))
      chunks.forEach((c, i) => {
        records.push({
          id: `${source.id}:chunk:${c.index}`,
          kind: 'chunk',
          sourceId: source.id,
          embedding: vectors[i]!,
        })
      })
    }

    const [summaryVector] = await this.#embedder.embedPassages([summary])
    records.push({
      id: `${source.id}:summary`,
      kind: 'summary',
      sourceId: source.id,
      embedding: summaryVector!,
    })

    this.#store.upsert(records)
  }
}
