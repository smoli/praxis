import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FakeEmbedder } from '../../shared/fakes/fake-embedder.js'
import { FakeLLMClient } from '../../shared/fakes/fake-llm-client.js'
import { openDatabase } from '../db/open-database.js'
import { PieceIndex } from '../db/piece-index.js'
import { SqliteVectorStore } from '../db/sqlite-vector-store.js'
import { Enricher } from '../enrich/enrichment.js'
import { EnrichmentPipeline } from '../enrich/enrichment-pipeline.js'
import { WorkspaceIndexer } from '../enrich/workspace-indexer.js'
import { Retriever } from '../retrieval/retriever.js'
import { FileSourceStore } from '../workspace/file-source-store.js'
import { RelationshipStore } from '../workspace/relationship-store.js'
import { TopicStore } from '../workspace/topic-store.js'
import { ExtractorRegistry } from './extractor.js'
import { IngestionService } from './ingestion-service.js'
import { IngestionWorkflow } from './ingestion-workflow.js'
import { Ingestor } from './ingestor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

describe('IngestionWorkflow (extract -> enrich -> index)', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-wf-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  function setup() {
    const workspace = join(dir, 'workspace')
    const sources = new FileSourceStore(workspace)
    const registry = new ExtractorRegistry().register(new PlainTextExtractor())
    const service = new IngestionService(new Ingestor(sources, registry), registry)

    const embedder = new FakeEmbedder(8)
    const db = openDatabase()
    const vectors = new SqliteVectorStore(db, 8)
    const pieces = new PieceIndex(db)
    const response = JSON.stringify({
      summary: 'A local-first note.',
      topics: ['arch'],
      pieces: [
        {
          text: 'The system is local-first.',
          quote: 'The system is local-first.',
          topics: ['arch'],
        },
      ],
    })
    const pipeline = new EnrichmentPipeline(
      new Enricher(new FakeLLMClient(response)),
      {
        sources,
        topics: new TopicStore(workspace),
        relationships: new RelationshipStore(workspace),
      },
      new WorkspaceIndexer(embedder, vectors, pieces),
    )
    return {
      sources,
      workflow: new IngestionWorkflow(service, pipeline),
      retriever: new Retriever(embedder, vectors, pieces),
    }
  }

  it('imports a file, enriches it, and makes its piece searchable', async () => {
    const { sources, workflow, retriever } = setup()
    const path = join(dir, 'note.md')
    writeFileSync(path, 'The system is local-first.\n')

    const [result] = await workflow.ingestPaths([path])
    expect(result!.status).toBe('ingested')

    // Enrichment persisted to the Workspace…
    expect(sources.getEnrichment(result!.sourceId!)!.summary).toBe('A local-first note.')
    expect(sources.getPieces(result!.sourceId!)).toHaveLength(1)

    // …and the piece is searchable via the Index.
    const hits = await retriever.searchPieces('The system is local-first.', { k: 1 })
    expect(hits[0]).toMatchObject({ text: 'The system is local-first.', topics: ['arch'] })
  })

  it('enriches authored Markdown too', async () => {
    const { sources, workflow } = setup()
    const source = await workflow.ingestAuthored('The system is local-first.\n')
    expect(sources.getPieces(source.id)).toHaveLength(1)
  })
})
