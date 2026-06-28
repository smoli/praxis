import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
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
import { TesseractPdfOcr } from './ingest/tesseract-pdf-ocr.js'
import { WatchedFolderTrigger } from './ingest/watched-folder-trigger.js'
import { registerChatHandlers } from './ipc/chat-ipc.js'
import { registerRetrievalHandlers } from './ipc/retrieval-ipc.js'
import { ClaudeChatAgent } from './llm/claude-chat-agent.js'
import { ClaudeCliClient } from './llm/claude-cli-client.js'
import { Expander } from './retrieval/expander.js'
import { Retriever } from './retrieval/retriever.js'
import { FileSourceStore } from './workspace/file-source-store.js'
import { RecentWorkspaces } from './workspace/recent-workspaces.js'
import { RelationshipStore } from './workspace/relationship-store.js'
import { TopicStore } from './workspace/topic-store.js'
import { WorkspaceManager, type WorkspaceContext } from './workspace/workspace-manager.js'
import { registerWorkspaceHandlers, type DirectoryPicker } from './workspace/workspace-ipc.js'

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

/** Build the full backend for one workspace (DB + stores + ingestion + chat). */
function buildWorkspaceContext(workspaceDir: string, indexDbPath: string): WorkspaceContext {
  const db = openDatabase(indexDbPath)
  const embedder = new TransformersEmbedder({ dimension: EMBEDDING_DIMENSION })
  const vectors = new SqliteVectorStore(db, EMBEDDING_DIMENSION)
  const pieces = new PieceIndex(db)
  const sources = new FileSourceStore(workspaceDir)
  const topics = new TopicStore(workspaceDir)
  const relationships = new RelationshipStore(workspaceDir)

  // Tesseract (deu+eng) OCRs scanned PDFs; output is persisted, so it runs once.
  const registry = createDefaultExtractorRegistry(new TesseractPdfOcr())
  const service = new IngestionService(new Ingestor(sources, registry), registry)
  const pipeline = new EnrichmentPipeline(
    new Enricher(new ClaudeCliClient()),
    { sources, topics, relationships },
    new WorkspaceIndexer(embedder, vectors, pieces),
  )
  const workflow = new IngestionWorkflow(service, pipeline)

  const inbox = join(workspaceDir, 'inbox')
  mkdirSync(inbox, { recursive: true })
  const trigger = new WatchedFolderTrigger(new ChokidarWatcher(inbox), (paths) => {
    void workflow.ingestPaths(paths)
  })
  trigger.start()

  return {
    retrieval: {
      retriever: new Retriever(embedder, vectors, pieces),
      expander: new Expander(pieces, sources),
      topics,
    },
    ingestion: workflow,
    chat: new ClaudeChatAgent({
      cwd: workspaceDir,
      mcpConfigPath: join(workspaceDir, '.mcp.json'),
    }),
    dispose: () => {
      void trigger.stop()
      db.close()
    },
  }
}

function startBackend(): void {
  const appPath = app.getAppPath()
  const manager = new WorkspaceManager({
    recents: new RecentWorkspaces(join(app.getPath('userData'), 'recent-workspaces.json')),
    buildContext: buildWorkspaceContext,
    // Launch the MCP server under Electron's own runtime (ELECTRON_RUN_AS_NODE) so
    // its native better-sqlite3 shares the app's (Electron) ABI, via tsx for TS.
    mcpServer: {
      command: process.execPath,
      args: [
        join(appPath, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
        join(appPath, 'src', 'mcp', 'server.ts'),
      ],
      env: { ELECTRON_RUN_AS_NODE: '1' },
    },
  })

  const ipc: IpcLike = { handle: (channel, listener) => ipcMain.handle(channel, listener) }
  const picker: DirectoryPicker = {
    async pickDirectory() {
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory'],
      })
      return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]!
    },
  }

  registerWorkspaceHandlers(ipc, manager, picker)
  registerRetrievalHandlers(ipc, () => manager.active().retrieval)
  registerIngestionHandlers(ipc, () => manager.active().ingestion)
  registerChatHandlers(ipc, () => manager.active().chat)

  // Optional: auto-open a workspace from the env (skips the start page).
  const envWorkspace = process.env['WORKSPACE_DIR']
  if (envWorkspace) manager.open(envWorkspace)
}

void app.whenReady().then(() => {
  startBackend()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // We also quit immediately on macOS
  app.quit()
})
