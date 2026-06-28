import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TopicStore } from './topic-store.js'

describe('TopicStore', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-topics-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('mints new topics and returns them canonically', () => {
    const store = new TopicStore(root)
    expect(store.resolve(['Architecture', 'Storage'])).toEqual(['Architecture', 'Storage'])
    expect(store.all()).toEqual(['Architecture', 'Storage'])
  })

  it('matches existing topics case/whitespace-insensitively (first spelling wins)', () => {
    const store = new TopicStore(root)
    store.resolve(['Architecture'])
    expect(store.resolve(['  architecture ', 'ARCHITECTURE'])).toEqual(['Architecture'])
    expect(store.all()).toEqual(['Architecture'])
  })

  it('dedupes within a single call and skips blank labels', () => {
    const store = new TopicStore(root)
    expect(store.resolve(['x', 'x', '   ', 'y'])).toEqual(['x', 'y'])
  })

  it('persists across reload so later documents match earlier topics', () => {
    new TopicStore(root).resolve(['Retrieval'])
    const reopened = new TopicStore(root)
    expect(reopened.resolve(['retrieval'])).toEqual(['Retrieval'])
  })
})
