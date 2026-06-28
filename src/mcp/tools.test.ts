import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../shared/fakes/fake-embedder.js'
import type { Source } from '../shared/source.js'
import { openDatabase } from '../main/db/open-database.js'
import { PieceIndex } from '../main/db/piece-index.js'
import { SqliteVectorStore } from '../main/db/sqlite-vector-store.js'
import { WorkspaceIndexer } from '../main/enrich/workspace-indexer.js'
import { Expander } from '../main/retrieval/expander.js'
import { Retriever } from '../main/retrieval/retriever.js'
import { ArtifactService } from '../main/workspace/artifact-service.js'
import { FileSourceStore } from '../main/workspace/file-source-store.js'
import { RelationshipStore } from '../main/workspace/relationship-store.js'
import { TopicStore } from '../main/workspace/topic-store.js'
import {
  expand,
  getRaw,
  getSource,
  listArtifacts,
  listRelationships,
  listTopics,
  searchPieces,
  setArtifactState,
  TOOLS,
  type ToolContext,
} from './tools.js'

const markdown = 'the system is local-first\n'

describe('MCP tools', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-mcp-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  async function setup(): Promise<ToolContext & { sources: FileSourceStore }> {
    const workspace = join(root, 'workspace')
    const db = openDatabase()
    const embedder = new FakeEmbedder(8)
    const vectors = new SqliteVectorStore(db, 8)
    const pieces = new PieceIndex(db)
    const sources = new FileSourceStore(workspace)
    const topics = new TopicStore(workspace)

    const src: Source = {
      id: 'src1',
      kind: 'import',
      originalPath: '/x/a.md',
      markdown,
      contentHash: 'h',
      createdAt: 1,
      updatedAt: 1,
    }
    sources.save(src)
    sources.saveEnrichment('src1', {
      summary: 'the gist',
      topics: ['arch'],
      artifacts: [
        {
          id: 'a1',
          sourceId: 'src1',
          kind: 'todo',
          text: 'pick an ORM',
          trace: { start: 0, end: 3, quote: 'the' },
          state: 'open',
          createdBy: 'llm',
        },
      ],
    })
    sources.saveOriginal('src1', 'a.md', Buffer.from('raw'))
    topics.resolve(['arch'])
    const relationships = new RelationshipStore(workspace)
    relationships.setSourceRelationships('src1', [
      {
        id: 'r1',
        type: 'supersedes',
        from: { sourceId: 'src1', trace: { start: 0, end: 1, quote: 't' } },
        to: { sourceId: 'src1', trace: { start: 2, end: 3, quote: 'e' } },
        createdBy: 'llm',
      },
    ])
    await new WorkspaceIndexer(embedder, vectors, pieces).indexSource(
      { id: 'src1', markdown },
      [
        {
          id: 'p1',
          sourceId: 'src1',
          text: 'the system is local-first',
          trace: { start: 0, end: 25, quote: 'the system is local-first' },
          topics: ['arch'],
        },
      ],
      'the gist',
    )

    return {
      retriever: new Retriever(embedder, vectors, pieces),
      expander: new Expander(pieces, sources),
      topics,
      artifacts: new ArtifactService(sources),
      relationships,
      sources,
    }
  }

  it('search_pieces returns hits with text, topics, and trace', async () => {
    const ctx = await setup()
    const result = await searchPieces(ctx, { query: 'the system is local-first', k: 3 })
    expect(result.hits[0]).toMatchObject({ pieceId: 'p1', sourceId: 'src1', topics: ['arch'] })
    expect(result.hits[0]!.text).toBe('the system is local-first')
  })

  it('search_pieces honours topic scoping', async () => {
    const ctx = await setup()
    expect((await searchPieces(ctx, { query: 'x', topics: ['nope'] })).hits).toEqual([])
    expect((await searchPieces(ctx, { query: 'x', topics: ['arch'] })).hits).toHaveLength(1)
  })

  it('expand climbs the ladder', async () => {
    const ctx = await setup()
    expect(expand(ctx, { pieceId: 'p1', level: 'source' }).text).toBe(markdown)
    expect(expand(ctx, { pieceId: 'p1', level: 'summary' }).text).toBe('the gist')
  })

  it('get_source / get_raw / list_topics', async () => {
    const ctx = await setup()
    expect(getSource(ctx, { sourceId: 'src1' }).markdown).toBe(markdown)
    expect(getRaw(ctx, { sourceId: 'src1' }).path?.endsWith('original.md')).toBe(true)
    expect(getRaw(ctx, { sourceId: 'nope' }).path).toBeNull()
    expect(listTopics(ctx)).toEqual({ topics: ['arch'] })
  })

  it('get_source throws for an unknown source', async () => {
    const ctx = await setup()
    expect(() => getSource(ctx, { sourceId: 'nope' })).toThrow(/Unknown source/)
  })

  it('list_artifacts / get_artifact / set_artifact_state', async () => {
    const ctx = await setup()
    expect(listArtifacts(ctx, {}).artifacts.map((a) => a.id)).toEqual(['a1'])
    expect(listArtifacts(ctx, { status: 'done' }).artifacts).toEqual([])
    expect(setArtifactState(ctx, { artifactId: 'a1', state: 'done' }).state).toBe('done')
    expect(listArtifacts(ctx, { status: 'done' }).artifacts.map((a) => a.id)).toEqual(['a1'])
  })

  it('list_relationships, optionally by type', async () => {
    const ctx = await setup()
    expect(listRelationships(ctx, {}).relationships).toHaveLength(1)
    expect(listRelationships(ctx, { type: 'answered_by' }).relationships).toEqual([])
  })

  it('the registry exposes every tool and validates input', async () => {
    const ctx = await setup()
    expect(TOOLS.map((t) => t.name).sort()).toEqual([
      'expand',
      'get_artifact',
      'get_raw',
      'get_source',
      'list_artifacts',
      'list_relationships',
      'list_topics',
      'search_pieces',
      'set_artifact_state',
    ])
    // run() validates with the schema before dispatching.
    const tool = TOOLS.find((t) => t.name === 'expand')!
    expect(() => tool.run(ctx, { pieceId: 'p1', level: 'bogus' })).toThrow()
  })
})
