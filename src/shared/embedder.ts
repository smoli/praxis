// The Embedder seam: turn text into vectors. Behind an interface so tests use a
// deterministic fake and production swaps the local model without rewrites.
//
// Passages (documents) and queries are embedded separately because some models
// (e5) require different `passage:` / `query:` prefixes — a model-specific detail
// that lives INSIDE the implementation, not in callers.

export interface Embedder {
  /** Dimension of the vectors this embedder produces. */
  readonly dimension: number
  /** Embed documents/passages for indexing. */
  embedPassages(texts: string[]): Promise<number[][]>
  /** Embed a single query for search. */
  embedQuery(text: string): Promise<number[]>
}
