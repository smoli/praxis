// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { PraxisApi, SearchHit } from '../../../shared/api'
import { useSearchStore } from './search'

let api: { search: Mock; expand: Mock; getSource: Mock; listTopics: Mock }

beforeEach(() => {
  setActivePinia(createPinia())
  api = {
    search: vi.fn(async () => [] as SearchHit[]),
    expand: vi.fn(async () => ({ level: 'section', sourceId: 's', text: '' })),
    getSource: vi.fn(async () => ''),
    listTopics: vi.fn(async () => []),
  }
  window.api = api as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('useSearchStore', () => {
  it('runs a search and stores the hits', async () => {
    const hits: SearchHit[] = [
      { pieceId: 'p1', sourceId: 's1', text: 'x', topics: [], distance: 0 },
    ]
    api.search.mockResolvedValue(hits)
    const store = useSearchStore()
    store.query = 'q'
    await store.search()
    expect(store.hits).toEqual(hits)
    expect(api.search).toHaveBeenCalledWith('q', { k: 10 })
  })

  it('clears hits for a blank query without calling the api', async () => {
    const store = useSearchStore()
    store.query = '   '
    store.hits = [{ pieceId: 'p', sourceId: 's', text: 't', topics: [], distance: 0 }]
    await store.search()
    expect(store.hits).toEqual([])
    expect(api.search).not.toHaveBeenCalled()
  })

  it('selecting a hit loads its expansion', async () => {
    api.expand.mockResolvedValue({ level: 'section', sourceId: 's1', text: 'the section' })
    const store = useSearchStore()
    const hit: SearchHit = { pieceId: 'p1', sourceId: 's1', text: 'x', topics: [], distance: 0 }
    await store.select(hit)
    expect(store.selected).toEqual(hit)
    expect(store.expansion).toBe('the section')
    expect(api.expand).toHaveBeenCalledWith('p1', 'section')
  })
})
