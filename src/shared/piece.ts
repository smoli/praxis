import type { Trace } from './trace.js'

/**
 * An Atomic piece: a small, single-idea unit of knowledge extracted by the LLM
 * from a Source, grounded by a Trace to the exact span it came from. The precise
 * entry point for retrieval. (See specs/ubiquitous-language.md.)
 */
export interface Piece {
  id: string
  sourceId: string
  text: string
  /** Where in the Source's Markdown this piece is grounded. */
  trace: Trace
  /** Topics this piece belongs to (many-to-many). */
  topics: string[]
}
