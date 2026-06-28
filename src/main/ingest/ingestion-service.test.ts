import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileSourceStore, sourceIdForPath } from '../workspace/file-source-store.js'
import { ExtractorRegistry } from './extractor.js'
import { IngestionService } from './ingestion-service.js'
import { Ingestor } from './ingestor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

describe('IngestionService', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-svc-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  function service() {
    const store = new FileSourceStore(join(dir, 'workspace'))
    const registry = new ExtractorRegistry().register(new PlainTextExtractor())
    let n = 0
    const ingestor = new Ingestor(store, registry, { now: () => 1, newId: () => `native-${++n}` })
    return { svc: new IngestionService(ingestor, registry), store }
  }

  function write(name: string, content: string): string {
    const path = join(dir, name)
    writeFileSync(path, content)
    return path
  }

  it('ingests supported files and reports source ids and method', async () => {
    const { svc, store } = service()
    const aPath = write('a.md', '# A')
    const results = await svc.ingestPaths([aPath, write('b.txt', 'B')])
    expect(results.map((r) => r.status)).toEqual(['ingested', 'ingested'])
    expect(results[0]!.sourceId).toBe(sourceIdForPath(aPath))
    expect(results[0]!.method).toBe('plain-text')
    expect(store.count()).toBe(2)
  })

  it('marks a blank extraction as empty (so it is never enriched)', async () => {
    const { svc } = service()
    const results = await svc.ingestPaths([write('blank.txt', '   \n')])
    expect(results[0]).toMatchObject({ status: 'empty', method: 'plain-text' })
  })

  it('marks unsupported file types without ingesting them', async () => {
    const { svc, store } = service()
    const results = await svc.ingestPaths([write('c.bin', 'x')])
    expect(results[0]).toMatchObject({ status: 'unsupported' })
    expect(store.count()).toBe(0)
  })

  it('isolates a per-file error so the rest of the batch continues', async () => {
    const { svc, store } = service()
    const results = await svc.ingestPaths([join(dir, 'missing.md'), write('ok.md', '# ok')])
    expect(results[0]!.status).toBe('error')
    expect(results[1]!.status).toBe('ingested')
    expect(store.count()).toBe(1)
  })

  it('ingests authored markdown as a native source', () => {
    const src = service().svc.ingestAuthored('# authored')
    expect(src).toMatchObject({ kind: 'native', originalPath: null, markdown: '# authored\n' })
  })
})
