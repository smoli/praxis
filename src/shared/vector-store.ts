// The VectorStore seam: semantic storage + KNN over Knowledge items, decoupled
// from the concrete backend (SQLite + sqlite-vec today). See
// specs/ubiquitous-language.md ("Seam", "Knowledge").

/** Which kind of Knowledge item a vector represents. */
export type KnowledgeKind = 'piece' | 'chunk' | 'summary'

/** An embedded Knowledge item to store. */
export interface VectorRecord {
  /** Stable id of the item (atomic piece / chunk / summary). */
  id: string
  kind: KnowledgeKind
  /** The Source document this item derives from (provenance). */
  sourceId: string
  embedding: number[]
}

/** A KNN hit: the item plus its cosine distance (0 = identical, 2 = opposite). */
export interface VectorMatch {
  id: string
  kind: KnowledgeKind
  sourceId: string
  distance: number
}

export interface SearchOptions {
  /** Number of nearest neighbours to return. */
  k: number
}

export interface VectorStore {
  /** Insert or replace records by id. */
  upsert(records: VectorRecord[]): void
  /** Nearest neighbours to `embedding`, closest first. */
  search(embedding: number[], options: SearchOptions): VectorMatch[]
  /** Total stored records. */
  count(): number
}
