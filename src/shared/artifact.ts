import type { Trace } from './trace.js'

export type ArtifactKind = 'todo' | 'decision' | 'open_question'

/** Lifecycle state — human-owned, survives re-ingestion (spec §7.4). */
export type ArtifactState = 'open' | 'done' | 'answered' | 'superseded'

/**
 * A Derived artifact (todo / decision / open question) surfaced from a Source.
 * First-class, queryable, grounded by a Trace. Decisions are always grounded
 * (never synthesized). `state` is owned by the human; `createdBy` records origin.
 */
export interface Artifact {
  id: string
  sourceId: string
  kind: ArtifactKind
  text: string
  trace: Trace
  state: ArtifactState
  createdBy: 'llm' | 'human'
}
