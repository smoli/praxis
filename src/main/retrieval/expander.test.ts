import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Source } from '../../shared/source.js'
import { openDatabase } from '../db/open-database.js'
import { PieceIndex } from '../db/piece-index.js'
import { locateSpan } from '../enrich/grounding.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { Expander } from './expander.js'

// Long enough that chunk() yields more than one window (default size 1000).
const markdown = `${'a'.repeat(1100)}NEEDLE here${'b'.repeat(400)}\n`

function source(): Source {
  return {
    id: 's1',
    kind: 'import',
    originalPath: '/x/a.md',
    markdown,
    contentHash: 'h',
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('Expander', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-exp-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function setup() {
    const sources = new FileSourceStore(join(root, 'workspace'))
    const pieces = new PieceIndex(openDatabase())
    sources.save(source())
    const trace = locateSpan(markdown, 'NEEDLE')!
    pieces.replaceSourcePieces('s1', [
      { id: 'p1', sourceId: 's1', text: 'NEEDLE', trace, topics: [] },
    ])
    return { sources, expander: new Expander(pieces, sources) }
  }

  it('expands to the full source', () => {
    expect(setup().expander.expand('p1', 'source')).toEqual({
      level: 'source',
      sourceId: 's1',
      text: markdown,
    })
  })

  it('expands to the enclosing section (a chunk, not the whole doc)', () => {
    const { text } = setup().expander.expand('p1', 'section')
    expect(text).toContain('NEEDLE')
    expect(text.length).toBeLessThan(markdown.length)
  })

  it('expands to the document summary', () => {
    const { sources, expander } = setup()
    sources.saveEnrichment('s1', { summary: 'the gist', topics: [], artifacts: [] })
    expect(expander.expand('p1', 'summary').text).toBe('the gist')
  })

  it('throws for an unknown piece', () => {
    expect(() => setup().expander.expand('nope', 'source')).toThrow(/unknown piece/)
  })

  it('exposes the source Markdown and the raw original path', () => {
    const { sources, expander } = setup()
    sources.saveOriginal('s1', 'report.pdf', Buffer.from('PDF'))
    expect(expander.getSource('s1')).toBe(markdown)
    expect(expander.getRaw('s1')?.endsWith('original.pdf')).toBe(true)
    expect(expander.getRaw('missing')).toBeUndefined()
  })
})
