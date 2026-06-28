import type { Expansion, SearchHit } from '../../shared/api.js'
import type { IpcLike } from '../ingest/ingestion-ipc.js'
import type { Expander } from '../retrieval/expander.js'
import type { Retriever } from '../retrieval/retriever.js'
import type { TopicStore } from '../workspace/topic-store.js'

export interface RetrievalContext {
  retriever: Retriever
  expander: Expander
  topics: TopicStore
}

export const RETRIEVAL_CHANNELS = {
  search: 'retrieval:search',
  byTopic: 'retrieval:by_topic',
  expand: 'retrieval:expand',
  getSource: 'retrieval:get_source',
  listTopics: 'retrieval:list_topics',
} as const

/**
 * Bridge the renderer's `window.api` (PraxisApi) to the retrieval library.
 * `getContext` resolves the *active* workspace's context per call (it throws if no
 * workspace is open — the start page gates the shell, so that won't normally fire).
 */
export function registerRetrievalHandlers(ipc: IpcLike, getContext: () => RetrievalContext): void {
  ipc.handle(RETRIEVAL_CHANNELS.search, async (_event, ...args): Promise<SearchHit[]> => {
    const query = args[0] as string
    const options = (args[1] as { k?: number; topics?: string[] } | undefined) ?? {}
    const hits = await getContext().retriever.searchPieces(query, {
      k: options.k ?? 10,
      topics: options.topics,
    })
    return hits.map((h) => ({
      pieceId: h.id,
      sourceId: h.sourceId,
      text: h.text,
      topics: h.topics,
      distance: h.distance,
    }))
  })

  ipc.handle(RETRIEVAL_CHANNELS.byTopic, (_event, ...args): SearchHit[] => {
    return getContext()
      .retriever.piecesByTopic(args[0] as string)
      .map((p) => ({
        pieceId: p.id,
        sourceId: p.sourceId,
        text: p.text,
        topics: p.topics,
        distance: 0,
      }))
  })

  ipc.handle(RETRIEVAL_CHANNELS.expand, (_event, ...args): Expansion => {
    return getContext().expander.expand(args[0] as string, args[1] as Expansion['level'])
  })

  ipc.handle(RETRIEVAL_CHANNELS.getSource, (_event, ...args): string => {
    const sourceId = args[0] as string
    const markdown = getContext().expander.getSource(sourceId)
    if (markdown === undefined) throw new Error(`Unknown source "${sourceId}"`)
    return markdown
  })

  ipc.handle(RETRIEVAL_CHANNELS.listTopics, (): string[] => getContext().topics.all())
}
