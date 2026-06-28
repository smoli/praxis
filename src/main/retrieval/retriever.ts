import type { PieceIndex } from '../db/piece-index.js'
import type { Embedder } from '../../shared/embedder.js'
import type { Piece } from '../../shared/piece.js'
import type { VectorStore } from '../../shared/vector-store.js'

/** A search hit: the atomic piece plus its cosine distance to the query. */
export interface PieceHit extends Piece {
  distance: number
}

export interface SearchPiecesOptions {
  k: number
  /** Hybrid scoping: keep only pieces tagged with at least one of these topics. */
  topics?: string[]
}

/**
 * The "find" half of find-then-expand (spec §7.3): semantic search over atomic
 * pieces, with optional topic scoping. Embeds the query, runs KNN over the vector
 * Index, enriches hits from the `PieceIndex` (which also filters out non-piece
 * vectors like chunks/summaries), and applies the topic scope.
 */
export class Retriever {
  readonly #embedder: Embedder
  readonly #vectors: VectorStore
  readonly #pieces: PieceIndex

  constructor(embedder: Embedder, vectors: VectorStore, pieces: PieceIndex) {
    this.#embedder = embedder
    this.#vectors = vectors
    this.#pieces = pieces
  }

  async searchPieces(query: string, options: SearchPiecesOptions): Promise<PieceHit[]> {
    const { k, topics } = options
    if (k <= 0) return []

    const scoped = topics !== undefined && topics.length > 0
    const vector = await this.#embedder.embedQuery(query)
    // Overfetch so we still reach k after dropping non-pieces and out-of-scope hits.
    const hits = this.#vectors.search(vector, { k: k * (scoped ? 5 : 3) })

    const results: PieceHit[] = []
    for (const hit of hits) {
      const piece = this.#pieces.get(hit.id)
      if (!piece) continue // a chunk/summary vector, not a piece
      if (scoped && !topics.some((t) => piece.topics.includes(t))) continue
      results.push({ ...piece, distance: hit.distance })
      if (results.length >= k) break
    }
    return results
  }

  /** Browse: all pieces tagged with a topic (no ranking). */
  piecesByTopic(topic: string): Piece[] {
    return this.#pieces.byTopic(topic)
  }
}
