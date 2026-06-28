import type { Trace } from './trace.js'

export type RelationshipType = 'supersedes' | 'answered_by'

/** One end of a relationship: a grounded location in a Source. */
export interface RelationshipEndpoint {
  sourceId: string
  trace: Trace
}

/**
 * A typed, directional edge between grounded locations (v1: within one Source —
 * both endpoints must quote that Source verbatim). Encodes what similarity can't:
 * `supersedes` (a decision overturns an earlier one) and `answered_by` (a question
 * is resolved). See specs/ubiquitous-language.md and spec §7.7.
 */
export interface Relationship {
  id: string
  type: RelationshipType
  from: RelationshipEndpoint
  to: RelationshipEndpoint
  createdBy: 'llm' | 'human'
}
