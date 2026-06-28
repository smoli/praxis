import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { openDatabase } from './db/open-database.js'
import { PieceIndex } from './db/piece-index.js'
import { SqliteVectorStore } from './db/sqlite-vector-store.js'
import { TransformersEmbedder } from './embed/transformers-embedder.js'
import type { IpcLike } from './ingest/ingestion-ipc.js'
import { registerRetrievalHandlers } from './ipc/retrieval-ipc.js'
import { Expander } from './retrieval/expander.js'
import { Retriever } from './retrieval/retriever.js'
import { FileSourceStore } from './workspace/file-source-store.js'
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
 * Wire the renderer's PraxisApi to the retrieval library over IPC. The Workspace
 * (git-trackable files) is the source of truth; `.praxis/index.sqlite` is the
 * rebuildable Index. better-sqlite3 must be rebuilt for Electron's ABI first
 * (`npx electron-rebuild -f -w better-sqlite3`).
 */
function registerRetrieval(): void {
  const workspaceDir = process.env['WORKSPACE_DIR'] ?? join(app.getPath('userData'), 'workspace')
  const indexDbPath = join(workspaceDir, '.praxis', 'index.sqlite')
  mkdirSync(dirname(indexDbPath), { recursive: true })

  const db = openDatabase(indexDbPath)
  const embedder = new TransformersEmbedder({ dimension: EMBEDDING_DIMENSION })
  const vectors = new SqliteVectorStore(db, EMBEDDING_DIMENSION)
  const pieces = new PieceIndex(db)
  const sources = new FileSourceStore(workspaceDir)
  const topics = new TopicStore(workspaceDir)

  const ipc: IpcLike = { handle: (channel, listener) => ipcMain.handle(channel, listener) }
  registerRetrievalHandlers(ipc, {
    retriever: new Retriever(embedder, vectors, pieces),
    expander: new Expander(pieces, sources),
    topics,
  })
}

void app.whenReady().then(() => {
  registerRetrieval()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // macOS apps usually stay active until the user quits explicitly.
  if (process.platform !== 'darwin') app.quit()
})
