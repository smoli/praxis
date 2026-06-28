import { describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import type { Piece } from '../../shared/piece.js'
import { openDatabase } from '../db/open-database.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { WorkspaceIndexer } from './workspace-indexer.js'

function piece(id: string, text: string): Piece {
  return {
    id,
    sourceId: 'src1',
    text,
    trace: { start: 0, end: text.length, quote: text },
    topics: [],
  }
}

function setup() {
  const embedder = new FakeEmbedder(8)
  const store = new SqliteVectorStore(openDatabase(), 8)
  return { embedder, store, indexer: new WorkspaceIndexer(embedder, store) }
}

describe('WorkspaceIndexer', () => {
  it('indexes pieces, chunks, and the summary', async () => {
    const { store, indexer } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'The system is local-first.' },
      [piece('p1', 'The system is local-first.')],
      'A summary.',
    )
    expect(store.count()).toBe(3) // 1 piece + 1 chunk + 1 summary
  })

  it('makes a piece findable by a query equal to its text', async () => {
    const { embedder, store, indexer } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'body' },
      [piece('p1', 'local-first design')],
      'sum',
    )
    const hits = store.search(await embedder.embedQuery('local-first design'), { k: 1 })
    expect(hits[0]).toMatchObject({ id: 'p1', kind: 'piece', sourceId: 'src1' })
    expect(hits[0]!.distance).toBeCloseTo(0)
  })

  it('still indexes the summary when there are no pieces', async () => {
    const { store, indexer } = setup()
    await indexer.indexSource({ id: 'src1', markdown: 'x' }, [], 'only summary')
    expect(store.count()).toBe(2) // 1 chunk + 1 summary
  })
})
