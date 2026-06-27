// The Embedder seam: turn text into vectors. Behind an interface so tests use a
// deterministic fake and production swaps the local model without rewrites.
// See specs/ubiquitous-language.md ("Seam").

export interface Embedder {
  /** Dimension of the vectors this embedder produces. */
  readonly dimension: number
  /** Embed each text; result[i] corresponds to texts[i]. */
  embed(texts: string[]): Promise<number[][]>
}
