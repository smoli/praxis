import type { Artifact } from '../../shared/artifact.js'
import type { LLMClient } from '../../shared/llm-client.js'
import type { Piece } from '../../shared/piece.js'
import type { Relationship } from '../../shared/relationship.js'
import { buildEnrichmentPrompt, ENRICHMENT_SYSTEM } from './enrichment-prompt.js'
import { enrichmentResponseSchema } from './enrichment-schema.js'
import { locateSpan } from './grounding.js'

export interface SourceInput {
  id: string
  markdown: string
}

export interface EnrichmentResult {
  summary: string
  topics: string[]
  pieces: Piece[]
  artifacts: Artifact[]
  relationships: Relationship[]
}

export interface EnricherDeps {
  newId?: () => string
}

/**
 * Turns a Source's Markdown into grounded Knowledge via the LLM (behind the
 * LLMClient seam). The model proposes; this orchestrator **validates** (Zod) and
 * **grounds** (locate each verbatim quote). Anything ungrounded is **dropped** —
 * decisions especially are never persisted without a locatable span (§7.4).
 */
export class Enricher {
  readonly #llm: LLMClient
  readonly #newId: () => string

  constructor(llm: LLMClient, deps: EnricherDeps = {}) {
    this.#llm = llm
    this.#newId = deps.newId ?? (() => crypto.randomUUID())
  }

  async enrich(source: SourceInput): Promise<EnrichmentResult> {
    const raw = await this.#llm.complete(buildEnrichmentPrompt(source.markdown), {
      system: ENRICHMENT_SYSTEM,
    })
    const response = enrichmentResponseSchema.parse(parseJsonResponse(raw))

    const pieces: Piece[] = []
    for (const p of response.pieces) {
      const trace = locateSpan(source.markdown, p.quote)
      if (!trace) continue // ungrounded → dropped
      pieces.push({ id: this.#newId(), sourceId: source.id, text: p.text, trace, topics: p.topics })
    }

    const artifacts: Artifact[] = []
    for (const a of response.artifacts) {
      const trace = locateSpan(source.markdown, a.quote)
      if (!trace) continue // ungrounded → dropped (decisions especially)
      artifacts.push({
        id: this.#newId(),
        sourceId: source.id,
        kind: a.kind,
        text: a.text,
        trace,
        state: 'open',
        createdBy: 'llm',
      })
    }

    const relationships: Relationship[] = []
    for (const r of response.relationships) {
      const from = locateSpan(source.markdown, r.fromQuote)
      const to = locateSpan(source.markdown, r.toQuote)
      if (!from || !to) continue // both ends must be grounded (v1: within this source)
      relationships.push({
        id: this.#newId(),
        type: r.type,
        from: { sourceId: source.id, trace: from },
        to: { sourceId: source.id, trace: to },
        createdBy: 'llm',
      })
    }

    return { summary: response.summary, topics: response.topics, pieces, artifacts, relationships }
  }
}

/** Parse the model's text as JSON, tolerating ```json fences. */
export function parseJsonResponse(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const text = (fenced ? fenced[1]! : raw).trim()
  try {
    return JSON.parse(text)
  } catch (err) {
    throw new Error('Enrichment response was not valid JSON', { cause: err })
  }
}
