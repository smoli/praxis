import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import { FakeLLMClient } from '../../shared/fakes/fake-llm-client.js'
import { openDatabase } from '../db/open-database.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { Enricher } from './enrichment.js'
import { EnrichmentPipeline } from './enrichment-pipeline.js'
import { WorkspaceIndexer } from './workspace-indexer.js'

describe('EnrichmentPipeline (enrich -> persist -> index)', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-pipe-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('persists grounded pieces and makes them searchable end-to-end', async () => {
    const markdown = 'The system is local-first.\n\nWe decided to use Postgres.\n'
    const response = JSON.stringify({
      summary: 'Local-first; Postgres chosen.',
      topics: ['arch'],
      pieces: [
        {
          text: 'The system is local-first.',
          quote: 'The system is local-first.',
          topics: ['arch'],
        },
      ],
      artifacts: [{ kind: 'decision', text: 'Use Postgres', quote: 'We decided to use Postgres.' }],
    })

    const sources = new FileSourceStore(join(root, 'workspace'))
    const embedder = new FakeEmbedder(8)
    const store = new SqliteVectorStore(openDatabase(), 8)
    let n = 0
    const pipeline = new EnrichmentPipeline(
      new Enricher(new FakeLLMClient(response), { newId: () => `k${++n}` }),
      sources,
      new WorkspaceIndexer(embedder, store),
    )

    const result = await pipeline.run({ id: 'src1', markdown })

    // Persisted to the Workspace (pieces.json), matching the in-memory result.
    const persisted = sources.getPieces('src1')
    expect(persisted).toHaveLength(1)
    expect(persisted[0]).toMatchObject({ id: 'k1', text: 'The system is local-first.' })
    expect(persisted).toEqual(result.pieces)

    // And findable via the Index.
    const hits = store.search(await embedder.embedQuery('The system is local-first.'), { k: 1 })
    expect(hits[0]).toMatchObject({ id: 'k1', kind: 'piece', sourceId: 'src1' })
  })
})
