import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import type { Source } from '../../shared/source.js'
import { openDatabase } from '../db/open-database.js'
import { PieceIndex } from '../db/piece-index.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { WorkspaceIndexer } from '../enrich/workspace-indexer.js'
import type { IpcLike } from '../ingest/ingestion-ipc.js'
import { Expander } from '../retrieval/expander.js'
import { Retriever } from '../retrieval/retriever.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { TopicStore } from '../workspace/topic-store.js'
import { RETRIEVAL_CHANNELS, registerRetrievalHandlers } from './retrieval-ipc.js'

class FakeIpc implements IpcLike {
  readonly handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void {
    this.handlers.set(channel, listener)
  }
  invoke(channel: string, ...args: unknown[]): unknown {
    return this.handlers.get(channel)!({}, ...args)
  }
}

const markdown = 'the system is local-first\n'

describe('registerRetrievalHandlers', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-ripc-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  async function setup(): Promise<FakeIpc> {
    const workspace = join(root, 'workspace')
    const db = openDatabase()
    const embedder = new FakeEmbedder(8)
    const vectors = new SqliteVectorStore(db, 8)
    const pieces = new PieceIndex(db)
    const sources = new FileSourceStore(workspace)
    const topics = new TopicStore(workspace)

    const src: Source = {
      id: 'src1',
      kind: 'native',
      originalPath: null,
      markdown,
      contentHash: 'h',
      createdAt: 1,
      updatedAt: 1,
    }
    sources.save(src)
    sources.saveEnrichment('src1', { summary: 'the gist', topics: ['arch'], artifacts: [] })
    topics.resolve(['arch'])
    await new WorkspaceIndexer(embedder, vectors, pieces).indexSource(
      { id: 'src1', markdown },
      [
        {
          id: 'p1',
          sourceId: 'src1',
          text: 'the system is local-first',
          trace: { start: 0, end: 25, quote: 'the system is local-first' },
          topics: ['arch'],
        },
      ],
      'the gist',
    )

    const ipc = new FakeIpc()
    registerRetrievalHandlers(ipc, () => ({
      retriever: new Retriever(embedder, vectors, pieces),
      expander: new Expander(pieces, sources),
      topics,
    }))
    return ipc
  }

  it('search returns plain SearchHit objects', async () => {
    const ipc = await setup()
    const hits = (await ipc.invoke(
      RETRIEVAL_CHANNELS.search,
      'the system is local-first',
    )) as unknown[]
    expect(hits[0]).toMatchObject({ pieceId: 'p1', sourceId: 'src1', topics: ['arch'] })
  })

  it('by_topic lists the topic’s pieces as hits', async () => {
    const ipc = await setup()
    const hits = (await ipc.invoke(RETRIEVAL_CHANNELS.byTopic, 'arch')) as { pieceId: string }[]
    expect(hits.map((h) => h.pieceId)).toEqual(['p1'])
  })

  it('expand, get_source and list_topics route through', async () => {
    const ipc = await setup()
    expect(
      (await ipc.invoke(RETRIEVAL_CHANNELS.expand, 'p1', 'summary')) as { text: string },
    ).toMatchObject({
      text: 'the gist',
    })
    expect(await ipc.invoke(RETRIEVAL_CHANNELS.getSource, 'src1')).toBe(markdown)
    expect(await ipc.invoke(RETRIEVAL_CHANNELS.listTopics)).toEqual(['arch'])
  })
})
