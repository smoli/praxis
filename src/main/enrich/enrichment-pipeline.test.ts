import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import { FakeLLMClient } from '../../shared/fakes/fake-llm-client.js'
import type { Source } from '../../shared/source.js'
import { openDatabase } from '../db/open-database.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { Enricher } from './enrichment.js'
import { EnrichmentPipeline } from './enrichment-pipeline.js'
import { WorkspaceIndexer } from './workspace-indexer.js'

const markdown = 'The system is local-first.\n\nWe decided to use Postgres.\n'

function source(): Source {
  return {
    id: 'src1',
    kind: 'native',
    originalPath: null,
    markdown,
    contentHash: 'h',
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('EnrichmentPipeline (load -> enrich -> persist -> index)', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-pipe-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('persists pieces + frontmatter enrichment and makes pieces searchable', async () => {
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
    sources.save(source()) // the Source is ingested first
    const embedder = new FakeEmbedder(8)
    const store = new SqliteVectorStore(openDatabase(), 8)
    let n = 0
    const pipeline = new EnrichmentPipeline(
      new Enricher(new FakeLLMClient(response), { newId: () => `k${++n}` }),
      sources,
      new WorkspaceIndexer(embedder, store),
    )

    const result = await pipeline.run('src1')

    // Pieces persisted to pieces.json.
    expect(sources.getPieces('src1')).toEqual(result.pieces)

    // Summary / topics / grounded artifacts persisted to frontmatter.
    const enrichment = sources.getEnrichment('src1')
    expect(enrichment).toMatchObject({ summary: 'Local-first; Postgres chosen.', topics: ['arch'] })
    expect(enrichment!.artifacts).toHaveLength(1)
    expect(enrichment!.artifacts[0]).toMatchObject({ kind: 'decision', state: 'open' })

    // The Markdown body is untouched by the enrichment write.
    expect(sources.get('src1')!.markdown).toBe(markdown)

    // And the piece is findable via the Index.
    const hits = store.search(await embedder.embedQuery('The system is local-first.'), { k: 1 })
    expect(hits[0]).toMatchObject({ id: 'k1', kind: 'piece', sourceId: 'src1' })
  })

  it('throws for an unknown source', async () => {
    const sources = new FileSourceStore(join(root, 'workspace'))
    const pipeline = new EnrichmentPipeline(
      new Enricher(new FakeLLMClient('{}')),
      sources,
      new WorkspaceIndexer(new FakeEmbedder(8), new SqliteVectorStore(openDatabase(), 8)),
    )
    await expect(pipeline.run('missing')).rejects.toThrow(/unknown source/)
  })
})
