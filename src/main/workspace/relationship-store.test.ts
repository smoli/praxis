import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Relationship } from '../../shared/relationship.js'
import { RelationshipStore } from './relationship-store.js'

function rel(id: string, fromSource: string): Relationship {
  return {
    id,
    type: 'supersedes',
    from: { sourceId: fromSource, trace: { start: 0, end: 1, quote: 'a' } },
    to: { sourceId: fromSource, trace: { start: 2, end: 3, quote: 'b' } },
    createdBy: 'llm',
  }
}

describe('RelationshipStore', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-rel-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('is empty before anything is written', () => {
    expect(new RelationshipStore(root).all()).toEqual([])
  })

  it('stores and reloads relationships', () => {
    new RelationshipStore(root).setSourceRelationships('s1', [rel('r1', 's1')])
    expect(new RelationshipStore(root).all()).toEqual([rel('r1', 's1')])
  })

  it('replaces only the edges from the given source, leaving others intact', () => {
    const store = new RelationshipStore(root)
    store.setSourceRelationships('s1', [rel('r1', 's1')])
    store.setSourceRelationships('s2', [rel('r2', 's2')])
    // Re-enrich s1: its old edge is replaced, s2's survives.
    store.setSourceRelationships('s1', [rel('r3', 's1')])
    expect(
      store
        .all()
        .map((r) => r.id)
        .sort(),
    ).toEqual(['r2', 'r3'])
  })
})
