import { describe, expect, it } from 'vitest'
import { openDatabase } from './open-database.js'
import { SourceStore, type Source } from './source-store.js'

function makeSource(over: Partial<Source> = {}): Source {
  return {
    id: 's1',
    kind: 'import',
    originalPath: '/x/a.md',
    markdown: '# A',
    contentHash: 'h1',
    createdAt: 100,
    updatedAt: 100,
    ...over,
  }
}

describe('SourceStore', () => {
  const store = (): SourceStore => new SourceStore(openDatabase())

  it('creates and reads back a source', () => {
    const s = store()
    const src = makeSource()
    s.create(src)
    expect(s.getById('s1')).toEqual(src)
    expect(s.count()).toBe(1)
  })

  it('finds by original path', () => {
    const s = store()
    s.create(makeSource())
    expect(s.findByPath('/x/a.md')?.id).toBe('s1')
    expect(s.findByPath('/nope')).toBeUndefined()
  })

  it('updates an existing source in place', () => {
    const s = store()
    s.create(makeSource())
    s.update(makeSource({ markdown: '# A2', contentHash: 'h2', updatedAt: 200 }))
    expect(s.getById('s1')).toMatchObject({ markdown: '# A2', contentHash: 'h2', updatedAt: 200 })
    expect(s.count()).toBe(1)
  })

  it('returns undefined for a missing id', () => {
    expect(store().getById('nope')).toBeUndefined()
  })

  it('stores native sources with a null original path', () => {
    const s = store()
    s.create(makeSource({ id: 'n1', kind: 'native', originalPath: null }))
    expect(s.getById('n1')).toMatchObject({ kind: 'native', originalPath: null })
  })
})
