import { describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import type { Piece } from '../../shared/piece.js'
import { openDatabase } from '../db/open-database.js'
import { PieceIndex } from '../db/piece-index.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { WorkspaceIndexer } from '../enrich/workspace-indexer.js'
import { Retriever } from './retriever.js'

function piece(id: string, text: string, topics: string[]): Piece {
  return { id, sourceId: 'src1', text, trace: { start: 0, end: text.length, quote: text }, topics }
}

function setup() {
  const db = openDatabase()
  const embedder = new FakeEmbedder(8)
  const vectors = new SqliteVectorStore(db, 8)
  const pieces = new PieceIndex(db)
  return {
    indexer: new WorkspaceIndexer(embedder, vectors, pieces),
    retriever: new Retriever(embedder, vectors, pieces),
  }
}

describe('Retriever.searchPieces', () => {
  it('returns the nearest piece for a query, with text + trace + topics', async () => {
    const { indexer, retriever } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'body' },
      [
        piece('p1', 'the system is local-first', ['arch']),
        piece('p2', 'storage uses postgres', ['storage']),
      ],
      'summary',
    )

    const hits = await retriever.searchPieces('the system is local-first', { k: 1 })
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({ id: 'p1', text: 'the system is local-first', topics: ['arch'] })
    expect(hits[0]!.distance).toBeCloseTo(0)
  })

  it('never returns chunk/summary vectors as piece hits', async () => {
    const { indexer, retriever } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'some body text' },
      [piece('p1', 'fact', ['t'])],
      'a summary',
    )
    // Query the summary text; the summary vector is in the store but must be skipped.
    const hits = await retriever.searchPieces('a summary', { k: 5 })
    expect(hits.every((h) => h.id === 'p1')).toBe(true)
  })

  it('scopes to a topic — excludes the closer piece when it is out of scope', async () => {
    const { indexer, retriever } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'body' },
      [piece('p1', 'local-first design', ['arch']), piece('p2', 'local-first design', ['storage'])],
      'summary',
    )

    const hits = await retriever.searchPieces('local-first design', { k: 1, topics: ['storage'] })
    expect(hits.map((h) => h.id)).toEqual(['p2'])
  })

  it('browses all pieces of a topic (unranked)', async () => {
    const { indexer, retriever } = setup()
    await indexer.indexSource(
      { id: 'src1', markdown: 'body' },
      [piece('p1', 'one', ['arch']), piece('p2', 'two', ['storage'])],
      'summary',
    )
    expect(retriever.piecesByTopic('arch').map((p) => p.id)).toEqual(['p1'])
  })

  it('returns nothing for an empty index or k<=0', async () => {
    const { retriever, indexer } = setup()
    expect(await retriever.searchPieces('anything', { k: 5 })).toEqual([])
    await indexer.indexSource({ id: 'src1', markdown: 'b' }, [piece('p1', 'x', [])], 's')
    expect(await retriever.searchPieces('x', { k: 0 })).toEqual([])
  })
})
