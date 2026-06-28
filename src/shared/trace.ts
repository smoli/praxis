/**
 * A Trace locates derived knowledge back in a Source's extracted Markdown — the
 * basis of provenance. v1 is a character-offset span + the verbatim quote; Phase 5
 * adds resilient anchoring (prefix/suffix/hash) so traces survive edits.
 */
export interface Trace {
  /** Character offset of the span start in the extracted Markdown. */
  start: number
  /** Character offset just past the span end. */
  end: number
  /** The exact text at [start, end). */
  quote: string
}
