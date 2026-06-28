import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Artifact } from '../../shared/artifact.js'
import type { Piece } from '../../shared/piece.js'
import type { Source } from '../../shared/source.js'
import { FileSourceStore, sourceIdForPath } from './file-source-store.js'

function makeSource(over: Partial<Source> = {}): Source {
  return {
    id: 's1',
    kind: 'import',
    originalPath: '/x/a.md',
    markdown: '# A\n\nbody\n',
    contentHash: 'h1',
    createdAt: 100,
    updatedAt: 100,
    ...over,
  }
}

describe('FileSourceStore', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-ws-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('round-trips a source through extracted.md with frontmatter', () => {
    const store = new FileSourceStore(root)
    const src = makeSource()
    store.save(src)
    expect(store.has('s1')).toBe(true)
    expect(store.get('s1')).toEqual(src)
  })

  it('writes human-readable frontmatter + Markdown body', () => {
    const store = new FileSourceStore(root)
    store.save(makeSource())
    const text = readFileSync(join(root, 'sources', 's1', 'extracted.md'), 'utf8')
    expect(text).toMatch(/^---\n/)
    expect(text).toContain('kind: import')
    expect(text).toContain('# A')
  })

  it('persists the raw original alongside, by extension', () => {
    const store = new FileSourceStore(root)
    store.saveOriginal('s1', 'report.pdf', Buffer.from('PDFDATA'))
    expect(readFileSync(join(root, 'sources', 's1', 'original.pdf'), 'utf8')).toBe('PDFDATA')
  })

  it('returns undefined / zero for an empty workspace', () => {
    const store = new FileSourceStore(root)
    expect(store.get('nope')).toBeUndefined()
    expect(store.has('nope')).toBe(false)
    expect(store.count()).toBe(0)
  })

  it('stores native sources with a null original path', () => {
    const store = new FileSourceStore(root)
    store.save(makeSource({ id: 'n1', kind: 'native', originalPath: null }))
    expect(store.get('n1')).toMatchObject({ kind: 'native', originalPath: null })
  })

  it('derives a stable, readable id from a file path', () => {
    const id = sourceIdForPath('/Users/x/Meeting Notes.md')
    expect(id).toMatch(/^meeting-notes-[0-9a-f]{8}$/)
    expect(sourceIdForPath('/Users/x/Meeting Notes.md')).toBe(id)
  })

  it('round-trips pieces through pieces.json', () => {
    const store = new FileSourceStore(root)
    const pieces: Piece[] = [
      {
        id: 'p1',
        sourceId: 's1',
        text: 'local-first',
        trace: { start: 0, end: 11, quote: 'local-first' },
        topics: ['arch'],
      },
    ]
    store.savePieces('s1', pieces)
    expect(store.getPieces('s1')).toEqual(pieces)
  })

  it('returns no pieces when none were written', () => {
    expect(new FileSourceStore(root).getPieces('nope')).toEqual([])
  })

  it('merges enrichment into frontmatter and round-trips it, body untouched', () => {
    const store = new FileSourceStore(root)
    store.save(makeSource())
    const artifact: Artifact = {
      id: 'a1',
      sourceId: 's1',
      kind: 'decision',
      text: 'Use Postgres',
      trace: { start: 0, end: 3, quote: '# A' },
      state: 'open',
      createdBy: 'llm',
    }
    store.saveEnrichment('s1', { summary: 'sum', topics: ['t'], artifacts: [artifact] })

    expect(store.getEnrichment('s1')).toEqual({
      summary: 'sum',
      topics: ['t'],
      artifacts: [artifact],
    })
    // Source-level fields and the Markdown body survive the enrichment write.
    expect(store.get('s1')).toMatchObject({ id: 's1', kind: 'import', markdown: '# A\n\nbody\n' })
  })

  it('has no enrichment before it is written, and rejects enrichment of a missing source', () => {
    const store = new FileSourceStore(root)
    store.save(makeSource())
    expect(store.getEnrichment('s1')).toBeUndefined()
    expect(() => store.saveEnrichment('nope', { summary: 's', topics: [], artifacts: [] })).toThrow(
      /no source/,
    )
  })
})
