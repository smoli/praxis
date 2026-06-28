import process from 'node:process'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { openDatabase } from '../main/db/open-database.js'
import { PieceIndex } from '../main/db/piece-index.js'
import { SqliteVectorStore } from '../main/db/sqlite-vector-store.js'
import { TransformersEmbedder } from '../main/embed/transformers-embedder.js'
import { Expander } from '../main/retrieval/expander.js'
import { Retriever } from '../main/retrieval/retriever.js'
import { ArtifactService } from '../main/workspace/artifact-service.js'
import { FileSourceStore } from '../main/workspace/file-source-store.js'
import { RelationshipStore } from '../main/workspace/relationship-store.js'
import { TopicStore } from '../main/workspace/topic-store.js'
import { TOOLS, type ToolContext } from './tools.js'

const EMBEDDING_DIMENSION = 768

/**
 * Build the tool context over a Workspace (source of truth) and its Index DB.
 * Runs as its own Node process (spawned by the `claude` CLI), so it uses the
 * Node-ABI better-sqlite3 — no Electron-ABI conflict (plan A5).
 */
export function createToolContext(workspaceDir: string, indexDbPath: string): ToolContext {
  const db = openDatabase(indexDbPath)
  const embedder = new TransformersEmbedder({ dimension: EMBEDDING_DIMENSION })
  const vectors = new SqliteVectorStore(db, EMBEDDING_DIMENSION)
  const pieces = new PieceIndex(db)
  const sources = new FileSourceStore(workspaceDir)
  const topics = new TopicStore(workspaceDir)
  return {
    retriever: new Retriever(embedder, vectors, pieces),
    expander: new Expander(pieces, sources),
    topics,
    artifacts: new ArtifactService(sources),
    relationships: new RelationshipStore(workspaceDir),
  }
}

/** Register every tool and serve over stdio. Ingestion is intentionally NOT a tool. */
export async function startServer(ctx: ToolContext): Promise<void> {
  const server = new McpServer({ name: 'praxis', version: '0.0.0' })
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema.shape },
      async (args: unknown) => {
        const result = await tool.run(ctx, args)
        return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
      },
    )
  }
  await server.connect(new StdioServerTransport())
}

// Entrypoint: configured via env when spawned by the CLI.
const workspaceDir = process.env['WORKSPACE_DIR']
const indexDbPath = process.env['INDEX_DB']
if (workspaceDir && indexDbPath) {
  startServer(createToolContext(workspaceDir, indexDbPath)).catch((err: unknown) => {
    console.error(err)
    process.exitCode = 1
  })
}
