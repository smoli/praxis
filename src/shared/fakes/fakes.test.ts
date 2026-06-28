import { describe, expect, it } from 'vitest'
import { FakeEmbedder } from './fake-embedder.js'
import { FakeLLMClient } from './fake-llm-client.js'
import { FakeVectorStore } from './fake-vector-store.js'

describe('FakeEmbedder', () => {
  it('is deterministic and produces unit vectors of the configured dimension', async () => {
    const embedder = new FakeEmbedder(8)
    const [a1] = await embedder.embedPassages(['hello'])
    const [a2] = await embedder.embedPassages(['hello'])
    expect(a1).toHaveLength(8)
    expect(a1).toEqual(a2)
    expect(Math.hypot(...a1!)).toBeCloseTo(1)
  })

  it('embeds a query identically to the same text as a passage', async () => {
    const embedder = new FakeEmbedder(8)
    const [passage] = await embedder.embedPassages(['needle'])
    expect(await embedder.embedQuery('needle')).toEqual(passage)
  })

  it('generally maps different texts to different vectors', async () => {
    const [a, b] = await new FakeEmbedder(8).embedPassages(['alpha', 'omega'])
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

describe('FakeLLMClient', () => {
  it('returns preset responses in order, clamped to the last, and records calls', async () => {
    const llm = new FakeLLMClient(['first', 'second'])
    expect(await llm.complete('a')).toBe('first')
    expect(await llm.complete('b', { system: 'sys' })).toBe('second')
    expect(await llm.complete('c')).toBe('second') // clamped to last
    expect(llm.calls).toEqual([
      { prompt: 'a', options: undefined },
      { prompt: 'b', options: { system: 'sys' } },
      { prompt: 'c', options: undefined },
    ])
  })

  it('accepts a single response string', async () => {
    expect(await new FakeLLMClient('only').complete('x')).toBe('only')
  })
})
