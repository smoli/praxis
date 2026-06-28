import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { openDatabase } from './db/open-database.js'
import { PieceIndex } from './db/piece-index.js'
import { SqliteVectorStore } from './db/sqlite-vector-store.js'
import { TransformersEmbedder } from './embed/transformers-embedder.js'
import { Enricher } from './enrich/enrichment.js'
import { EnrichmentPipeline } from './enrich/enrichment-pipeline.js'
import { WorkspaceIndexer } from './enrich/workspace-indexer.js'
import { ChokidarWatcher } from './ingest/chokidar-watcher.js'
import { createDefaultExtractorRegistry } from './ingest/default-registry.js'
import { registerIngestionHandlers, type IpcLike } from './ingest/ingestion-ipc.js'
import { IngestionService } from './ingest/ingestion-service.js'
import { IngestionWorkflow } from './ingest/ingestion-workflow.js'
import { Ingestor } from './ingest/ingestor.js'
import { WatchedFolderTrigger } from './ingest/watched-folder-trigger.js'
import { registerChatHandlers } from './ipc/chat-ipc.js'
import { registerRetrievalHandlers } from './ipc/retrieval-ipc.js'
import { ClaudeChatAgent } from './llm/claude-chat-agent.js'
import { ClaudeCliClient } from './llm/claude-cli-client.js'
import { Expander } from './retrieval/expander.js'
import { Retriever } from './retrieval/retriever.js'
import { FileSourceStore } from './workspace/file-source-store.js'
import { RelationshipStore } from './workspace/relationship-store.js'
import { TopicStore } from './workspace/topic-store.js'

const EMBEDDING_DIMENSION = 768

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      contextIsolation: true,
      sandbox: false,
    },
  })

  window.on('ready-to-show', () => window.show())

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void window.loadURL(devUrl)
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

/**
 * Wire the whole backend over a Workspace (git-trackable source of truth) and its
 * rebuildable `.praxis/index.sqlite` Index: retrieval handlers for the renderer,
 * ingestion+enrichment (real `claude` CLI), and a watched-folder inbox.
 *
 * better-sqlite3 must be rebuilt for Electron's ABI first:
 *   npx electron-rebuild -f -w better-sqlite3
 */
function startBackend(): void {
  const workspaceDir = process.env['WORKSPACE_DIR'] ?? join(app.getPath('userData'), 'workspace')
  const indexDbPath = join(workspaceDir, '.praxis', 'index.sqlite')
  const inbox = join(workspaceDir, 'inbox')
  mkdirSync(dirname(indexDbPath), { recursive: true })
  mkdirSync(inbox, { recursive: true })

  const db = openDatabase(indexDbPath)
  const embedder = new TransformersEmbedder({ dimension: EMBEDDING_DIMENSION })
  const vectors = new SqliteVectorStore(db, EMBEDDING_DIMENSION)
  const pieces = new PieceIndex(db)
  const sources = new FileSourceStore(workspaceDir)
  const topics = new TopicStore(workspaceDir)
  const relationships = new RelationshipStore(workspaceDir)

  const ipc: IpcLike = { handle: (channel, listener) => ipcMain.handle(channel, listener) }
  registerRetrievalHandlers(ipc, {
    retriever: new Retriever(embedder, vectors, pieces),
    expander: new Expander(pieces, sources),
    topics,
  })

  // Ingestion → enrichment → index, driven by IPC and the watched inbox folder.
  const registry = createDefaultExtractorRegistry()
  const service = new IngestionService(new Ingestor(sources, registry), registry)
  const pipeline = new EnrichmentPipeline(
    new Enricher(new ClaudeCliClient()),
    { sources, topics, relationships },
    new WorkspaceIndexer(embedder, vectors, pieces),
  )
  const workflow = new IngestionWorkflow(service, pipeline)
  registerIngestionHandlers(ipc, workflow)

  new WatchedFolderTrigger(new ChokidarWatcher(inbox), (paths) => {
    void workflow.ingestPaths(paths)
  }).start()

  // Chat runs `claude` in the Workspace, so a workspace `.mcp.json` (registering
  // the praxis MCP server) gives the agent corpus access.
  registerChatHandlers(ipc, new ClaudeChatAgent({ cwd: workspaceDir }))
}

void app.whenReady().then(() => {
  startBackend()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // macOS apps usually stay active until the user quits explicitly.
  if (process.platform !== 'darwin') app.quit()
})
