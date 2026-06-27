import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/open-database.js'
import { SourceStore } from '../db/source-store.js'
import { ExtractorRegistry } from './extractor.js'
import { Ingestor } from './ingestor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

describe('Ingestor', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-ingest-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  function ingestor() {
    const store = new SourceStore(openDatabase())
    const registry = new ExtractorRegistry().register(new PlainTextExtractor())
    let n = 0
    const ing = new Ingestor(store, registry, { now: () => 1000, newId: () => `id${++n}` })
    return { ing, store }
  }

  function write(name: string, content: string): string {
    const path = join(dir, name)
    writeFileSync(path, content)
    return path
  }

  it('imports a markdown file deterministically (no LLM)', async () => {
    const { ing } = ingestor()
    const src = await ing.ingestFile(write('a.md', '# Title\r\nbody\r\n'))
    expect(src).toMatchObject({
      id: 'id1',
      kind: 'import',
      markdown: '# Title\nbody\n',
      createdAt: 1000,
    })
    expect(src.originalPath?.endsWith('a.md')).toBe(true)
    expect(src.contentHash).toHaveLength(64)
  })

  it('is a no-op when re-ingesting unchanged content (hash gate)', async () => {
    const { ing, store } = ingestor()
    const path = write('a.md', '# same')
    const first = await ing.ingestFile(path)
    const again = await ing.ingestFile(path)
    expect(again).toEqual(first)
    expect(store.count()).toBe(1)
  })

  it('updates in place when the file content changes', async () => {
    const { ing, store } = ingestor()
    const path = write('a.md', '# v1')
    const first = await ing.ingestFile(path)
    writeFileSync(path, '# v2')
    const second = await ing.ingestFile(path)
    expect(second.id).toBe(first.id)
    expect(second.markdown).toBe('# v2')
    expect(second.contentHash).not.toBe(first.contentHash)
    expect(store.count()).toBe(1)
  })

  it('ingests native authored markdown with no original path', () => {
    const src = ingestor().ing.ingestNative('# authored')
    expect(src).toMatchObject({ kind: 'native', originalPath: null, markdown: '# authored' })
  })

  it('throws when no extractor handles the file type', async () => {
    const { ing } = ingestor()
    await expect(ing.ingestFile(write('x.bin', 'data'))).rejects.toThrow(/No extractor/)
  })
})
