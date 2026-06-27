import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { VectorRecord } from '../../shared/vector-store.js'
import { openDatabase } from './open-database.js'
import { SqliteVectorStore } from './sqlite-vector-store.js'

function piece(id: string, embedding: number[], sourceId = 'src1'): VectorRecord {
  return { id, kind: 'piece', sourceId, embedding }
}

describe('SqliteVectorStore', () => {
  const tmpDirs: string[] = []
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) rmSync(d, { recursive: true, force: true })
  })
  function tmpFile(): string {
    const dir = mkdtempSync(join(tmpdir(), 'praxis-vec-'))
    tmpDirs.push(dir)
    return join(dir, 'test.sqlite')
  }

  it('stores records and returns nearest neighbours closest-first with metadata', () => {
    const store = new SqliteVectorStore(openDatabase(), 3)
    store.upsert([
      piece('a', [1, 0, 0]),
      piece('b', [0, 1, 0]),
      piece('c', [0.9, 0.1, 0], 'src2'),
    ])

    const hits = store.search([1, 0, 0], { k: 2 })
    expect(hits.map((h) => h.id)).toEqual(['a', 'c'])
    expect(hits[0]).toMatchObject({ id: 'a', kind: 'piece', sourceId: 'src1' })
    expect(hits[1]).toMatchObject({ id: 'c', sourceId: 'src2' })
    expect(hits[0]!.distance).toBeLessThan(hits[1]!.distance)
  })

  it('counts stored records', () => {
    const store = new SqliteVectorStore(openDatabase(), 3)
    expect(store.count()).toBe(0)
    store.upsert([piece('a', [1, 0, 0]), piece('b', [0, 1, 0])])
    expect(store.count()).toBe(2)
  })

  it('upserts by id — replacing the embedding and metadata, not duplicating', () => {
    const store = new SqliteVectorStore(openDatabase(), 3)
    store.upsert([piece('a', [1, 0, 0])])
    // Re-point 'a' to a new direction and a new source.
    store.upsert([{ id: 'a', kind: 'summary', sourceId: 'src9', embedding: [0, 0, 1] }])

    expect(store.count()).toBe(1)
    const hits = store.search([0, 0, 1], { k: 1 })
    expect(hits[0]).toMatchObject({ id: 'a', kind: 'summary', sourceId: 'src9' })
    expect(hits[0]!.distance).toBeCloseTo(0)
  })

  it('returns an empty array when searching an empty store', () => {
    const store = new SqliteVectorStore(openDatabase(), 3)
    expect(store.search([1, 0, 0], { k: 5 })).toEqual([])
  })

  it('persists across reopen of the same file', () => {
    const file = tmpFile()
    const store = new SqliteVectorStore(openDatabase(file), 3)
    store.upsert([piece('a', [1, 0, 0])])

    const reopened = new SqliteVectorStore(openDatabase(file), 3)
    expect(reopened.count()).toBe(1)
    expect(reopened.search([1, 0, 0], { k: 1 })[0]).toMatchObject({ id: 'a' })
  })

  // Beyond the happy path:
  it('rejects a non-positive or non-integer dimension', () => {
    expect(() => new SqliteVectorStore(openDatabase(), 0)).toThrow(/positive integer/)
    expect(() => new SqliteVectorStore(openDatabase(), -3)).toThrow(/positive integer/)
    expect(() => new SqliteVectorStore(openDatabase(), 1.5)).toThrow(/positive integer/)
  })

  it('refuses to reopen a store with a different dimension', () => {
    const file = tmpFile()
    new SqliteVectorStore(openDatabase(file), 3)
    expect(() => new SqliteVectorStore(openDatabase(file), 4)).toThrow(/dimension 3/)
  })

  it('throws on an embedding whose dimension is wrong', () => {
    const store = new SqliteVectorStore(openDatabase(), 3)
    expect(() => store.upsert([piece('a', [1, 0])])).toThrow(/dimension 3/)
    expect(() => store.search([1, 0, 0, 0], { k: 1 })).toThrow(/dimension 3/)
  })
})
