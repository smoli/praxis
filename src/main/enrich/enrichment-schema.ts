import { z } from 'zod'

// The contract for what the LLM returns during enrichment. Validated with Zod so
// malformed output is rejected, never trusted (CLAUDE.md). Each piece/artifact
// carries a verbatim `quote` used to ground it back to the Source (see grounding).

export const enrichmentResponseSchema = z.object({
  summary: z.string().min(1),
  topics: z.array(z.string().min(1)).default([]),
  pieces: z
    .array(
      z.object({
        text: z.string().min(1),
        /** Verbatim span from the Source this piece is grounded in. */
        quote: z.string().min(1),
        topics: z.array(z.string().min(1)).default([]),
      }),
    )
    .default([]),
  artifacts: z
    .array(
      z.object({
        kind: z.enum(['todo', 'decision', 'open_question']),
        text: z.string().min(1),
        /** Verbatim span grounding this artifact (required — decisions especially). */
        quote: z.string().min(1),
      }),
    )
    .default([]),
  relationships: z
    .array(
      z.object({
        type: z.enum(['supersedes', 'answered_by']),
        /** Verbatim span of the "from" end (e.g. the superseding decision). */
        fromQuote: z.string().min(1),
        /** Verbatim span of the "to" end (e.g. the superseded decision). */
        toQuote: z.string().min(1),
      }),
    )
    .default([]),
})

export type EnrichmentResponse = z.infer<typeof enrichmentResponseSchema>
