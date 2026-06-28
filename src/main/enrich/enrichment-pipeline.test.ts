import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import { FakeLLMClient } from '../../shared/fakes/fake-llm-client.js'
import type { Source } from '../../shared/source.js'
import { openDatabase } from '../db/open-database.js'
import { PieceIndex } from '../db/piece-index.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { ArtifactService } from '../workspace/artifact-service.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { RelationshipStore } from '../workspace/relationship-store.js'
import { TopicStore } from '../workspace/topic-store.js'
import { Enricher } from './enrichment.js'
import { EnrichmentPipeline } from './enrichment-pipeline.js'
import { WorkspaceIndexer } from './workspace-indexer.js'

const markdown =
  'We will use Postgres. This replaces the earlier plan to use MySQL.\n\nThe system is local-first.\n'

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

  function build(response: string) {
    const workspace = join(root, 'workspace')
    const sources = new FileSourceStore(workspace)
    const topics = new TopicStore(workspace)
    const relationships = new RelationshipStore(workspace)
    const embedder = new FakeEmbedder(8)
    const db = openDatabase()
    const store = new SqliteVectorStore(db, 8)
    let n = 0
    const pipeline = new EnrichmentPipeline(
      new Enricher(new FakeLLMClient(response), { newId: () => `k${++n}` }),
      { sources, topics, relationships },
      new WorkspaceIndexer(embedder, store, new PieceIndex(db)),
    )
    return { sources, topics, relationships, embedder, store, pipeline }
  }

  it('persists pieces, frontmatter, canonical topics, relationships; pieces searchable', async () => {
    const response = JSON.stringify({
      summary: 'Local-first; Postgres chosen.',
      topics: ['Architecture'],
      pieces: [
        {
          text: 'The system is local-first.',
          quote: 'The system is local-first.',
          topics: ['architecture'],
        },
      ],
      artifacts: [{ kind: 'decision', text: 'Use Postgres', quote: 'We will use Postgres.' }],
      relationships: [
        {
          type: 'supersedes',
          fromQuote: 'We will use Postgres.',
          toQuote: 'earlier plan to use MySQL',
        },
      ],
    })
    const { sources, topics, relationships, embedder, store, pipeline } = build(response)
    sources.save(source())

    const result = await pipeline.run('src1')

    // Topics canonicalized: piece's 'architecture' matches the source's 'Architecture'.
    expect(topics.all()).toEqual(['Architecture'])
    expect(sources.getPieces('src1')[0]!.topics).toEqual(['Architecture'])
    expect(sources.getEnrichment('src1')!.topics).toEqual(['Architecture'])

    // Grounded relationship persisted to relationships.json.
    expect(relationships.all()).toHaveLength(1)
    expect(relationships.all()[0]).toMatchObject({ type: 'supersedes', createdBy: 'llm' })
    expect(result.relationships).toHaveLength(1)

    // Pieces searchable via the Index.
    const hits = store.search(await embedder.embedQuery('The system is local-first.'), { k: 1 })
    expect(hits[0]).toMatchObject({ id: 'k1', kind: 'piece', sourceId: 'src1' })
  })

  it('throws for an unknown source', async () => {
    const { pipeline } = build('{"summary":"s"}')
    await expect(pipeline.run('missing')).rejects.toThrow(/unknown source/)
  })

  it('preserves human-owned artifact state across re-enrichment (§12)', async () => {
    const response = JSON.stringify({
      summary: 's',
      artifacts: [{ kind: 'decision', text: 'Use Postgres', quote: 'We will use Postgres.' }],
    })
    const { sources, pipeline } = build(response)
    sources.save(source())

    const first = await pipeline.run('src1')
    const decisionId = first.artifacts.find((a) => a.kind === 'decision')!.id

    // Human marks it superseded, then the source is re-enriched.
    new ArtifactService(sources).setState(decisionId, 'superseded')
    const second = await pipeline.run('src1')

    const decision = second.artifacts.find((a) => a.kind === 'decision')!
    expect(decision).toMatchObject({ id: decisionId, state: 'superseded' })
    expect(sources.getEnrichment('src1')!.artifacts.find((a) => a.kind === 'decision')!.state).toBe(
      'superseded',
    )
  })
})
