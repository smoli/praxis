// Shared types for the Phase 0 embedding-recall spike.
// See specs/implementation-plan.md "Phase 0" and specs/ubiquitous-language.md.

export type Lang = 'de' | 'en'

/** A candidate passage the embedding model must be able to recall. */
export interface Passage {
  id: string
  lang: Lang
  text: string
}

/** A query plus the passage ids that genuinely answer it (the labels). */
export interface Query {
  id: string
  lang: Lang
  text: string
  relevant: string[]
}

/** The labeled evaluation set: passages + queries with relevance labels. */
export interface EvalSet {
  passages: Passage[]
  queries: Query[]
}

/**
 * The one seam the spike depends on: turn texts into vectors.
 * Mirrors the app's `Embedder` seam so a fake can be injected in tests.
 */
export interface Embedder {
  embed(texts: string[]): Promise<number[][]>
}
