import { describe, expect, it } from 'vitest'
import { FakeEmbedder } from './fake-embedder.js'
import { FakeVectorStore } from './fake-vector-store.js'

describe('FakeEmbedder', () => {
  it('is deterministic and produces unit vectors of the configured dimension', async () => {
    const embedder = new FakeEmbedder(8)
    const [a1] = await embedder.embed(['hello'])
    const [a2] = await embedder.embed(['hello'])
    expect(a1).toHaveLength(8)
    expect(a1).toEqual(a2)
    expect(Math.hypot(...a1!)).toBeCloseTo(1)
  })

  it('generally maps different texts to different vectors', async () => {
    const embedder = new FakeEmbedder(8)
    const [a, b] = await embedder.embed(['alpha', 'omega'])
    expect(a).not.toEqual(b)
  })
})

describe('FakeVectorStore', () => {
  it('upserts, counts, and returns nearest-first matches', () => {
    const store = new FakeVectorStore()
    store.upsert([
      { id: 'a', kind: 'piece', sourceId: 's', embedding: [1, 0] },
      { id: 'b', kind: 'piece', sourceId: 's', embedding: [0, 1] },
    ])
    expect(store.count()).toBe(2)
    const hits = store.search([1, 0], { k: 1 })
    expect(hits.map((h) => h.id)).toEqual(['a'])
  })

  it('replaces by id rather than duplicating', () => {
    const store = new FakeVectorStore()
    store.upsert([{ id: 'a', kind: 'piece', sourceId: 's', embedding: [1, 0] }])
    store.upsert([{ id: 'a', kind: 'summary', sourceId: 's2', embedding: [0, 1] }])
    expect(store.count()).toBe(1)
    expect(store.search([0, 1], { k: 1 })[0]).toMatchObject({ kind: 'summary', sourceId: 's2' })
  })
})
