import { z } from 'zod'
import type { Expander } from '../main/retrieval/expander.js'
import type { Retriever } from '../main/retrieval/retriever.js'
import type { TopicStore } from '../main/workspace/topic-store.js'

/** Services the MCP tools operate over (the find-then-expand library). */
export interface ToolContext {
  retriever: Retriever
  expander: Expander
  topics: TopicStore
}

// --- search_pieces ---------------------------------------------------------

export const searchPiecesInput = z.object({
  query: z.string().min(1),
  k: z.number().int().positive().max(50).optional(),
  topics: z.array(z.string().min(1)).optional(),
})

export async function searchPieces(ctx: ToolContext, input: z.infer<typeof searchPiecesInput>) {
  const hits = await ctx.retriever.searchPieces(input.query, {
    k: input.k ?? 5,
    topics: input.topics,
  })
  return {
    hits: hits.map((h) => ({
      pieceId: h.id,
      sourceId: h.sourceId,
      text: h.text,
      topics: h.topics,
      trace: h.trace,
      distance: h.distance,
    })),
  }
}

// --- expand ----------------------------------------------------------------

export const expandInput = z.object({
  pieceId: z.string().min(1),
  level: z.enum(['section', 'summary', 'source']),
})

export function expand(ctx: ToolContext, input: z.infer<typeof expandInput>) {
  return ctx.expander.expand(input.pieceId, input.level)
}

// --- get_source / get_raw --------------------------------------------------

export const sourceInput = z.object({ sourceId: z.string().min(1) })

export function getSource(ctx: ToolContext, input: z.infer<typeof sourceInput>) {
  const markdown = ctx.expander.getSource(input.sourceId)
  if (markdown === undefined) throw new Error(`Unknown source "${input.sourceId}"`)
  return { sourceId: input.sourceId, markdown }
}

export function getRaw(ctx: ToolContext, input: z.infer<typeof sourceInput>) {
  return { sourceId: input.sourceId, path: ctx.expander.getRaw(input.sourceId) ?? null }
}

// --- list_topics -----------------------------------------------------------

export const listTopicsInput = z.object({})

export function listTopics(ctx: ToolContext) {
  return { topics: ctx.topics.all() }
}

// --- registry --------------------------------------------------------------

export interface McpToolDef {
  name: string
  description: string
  inputSchema: z.ZodObject<z.ZodRawShape>
  run: (ctx: ToolContext, input: unknown) => unknown
}

export const TOOLS: McpToolDef[] = [
  {
    name: 'search_pieces',
    description: 'Semantic search over atomic pieces, optionally scoped to topics.',
    inputSchema: searchPiecesInput,
    run: (ctx, input) => searchPieces(ctx, searchPiecesInput.parse(input)),
  },
  {
    name: 'expand',
    description: 'Widen a piece: section (enclosing chunk), summary, or full source.',
    inputSchema: expandInput,
    run: (ctx, input) => expand(ctx, expandInput.parse(input)),
  },
  {
    name: 'get_source',
    description: 'The full extracted Markdown of a source.',
    inputSchema: sourceInput,
    run: (ctx, input) => getSource(ctx, sourceInput.parse(input)),
  },
  {
    name: 'get_raw',
    description: 'Path to a source’s raw original (for info lost in extraction).',
    inputSchema: sourceInput,
    run: (ctx, input) => getRaw(ctx, sourceInput.parse(input)),
  },
  {
    name: 'list_topics',
    description: 'All known topics.',
    inputSchema: listTopicsInput,
    run: (ctx) => listTopics(ctx),
  },
]
