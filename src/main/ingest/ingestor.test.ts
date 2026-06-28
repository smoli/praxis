import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileSourceStore, sourceIdForPath } from '../workspace/file-source-store.js'
import { ExtractorRegistry } from './extractor.js'
import { Ingestor } from './ingestor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

describe('Ingestor', () => {
  let dir: string // workspace + scratch input files both live under here
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-ingest-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  function ingestor() {
    const store = new FileSourceStore(join(dir, 'workspace'))
    const registry = new ExtractorRegistry().register(new PlainTextExtractor())
    let n = 0
    const ing = new Ingestor(store, registry, { now: () => 1000, newId: () => `native-${++n}` })
    return { ing, store }
  }

  function write(name: string, content: string): string {
    const path = join(dir, name)
    writeFileSync(path, content)
    return path
  }

  it('imports a markdown file deterministically (no LLM)', async () => {
    const { ing } = ingestor()
    const path = write('a.md', '# Title\r\nbody\r\n')
    const { source: src, method, empty } = await ing.ingestFile(path)
    expect(src).toMatchObject({
      id: sourceIdForPath(path),
      kind: 'import',
      markdown: '# Title\nbody\n',
      originalPath: path,
      createdAt: 1000,
    })
    expect(src.contentHash).toHaveLength(64)
    expect(method).toBe('plain-text')
    expect(empty).toBe(false)
  })

  it('reports an empty extraction (e.g. a scan) rather than ingesting blank text', async () => {
    const { ing } = ingestor()
    const { empty } = await ing.ingestFile(write('blank.txt', '   \n'))
    expect(empty).toBe(true)
  })

  it('persists the source as readable files that round-trip', async () => {
    const { ing, store } = ingestor()
    const { source: src } = await ing.ingestFile(write('a.md', '# A'))
    expect(store.get(src.id)).toEqual(src)
    expect(src.markdown).toBe('# A\n') // trailing-newline invariant
    expect(store.count()).toBe(1)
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
    const { source: first } = await ing.ingestFile(path)
    writeFileSync(path, '# v2')
    const { source: second } = await ing.ingestFile(path)
    expect(second.id).toBe(first.id)
    expect(second.markdown).toBe('# v2\n')
    expect(second.contentHash).not.toBe(first.contentHash)
    expect(store.count()).toBe(1)
  })

  it('ingests native authored markdown with no original path', () => {
    const src = ingestor().ing.ingestNative('# authored')
    expect(src).toMatchObject({
      id: 'native-1',
      kind: 'native',
      originalPath: null,
      markdown: '# authored\n',
    })
  })

  it('throws when no extractor handles the file type', async () => {
    const { ing } = ingestor()
    await expect(ing.ingestFile(write('x.bin', 'data'))).rejects.toThrow(/No extractor/)
  })
})
