import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { ExpandLevel, PraxisApi, SearchOptions } from '../shared/api.js'

// `File` is a DOM type not present in the main/preload tsconfig; webUtils accepts
// the dropped File at runtime, so we widen the param to `unknown` here. The
// renderer sees the strict `getPathForFile(file: File)` type (see env.d.ts).
const getPathForFile = webUtils.getPathForFile as (file: unknown) => string

// The typed API bridged to the renderer (contextIsolation on). Each call forwards
// to a main-process handler; the renderer never touches Node/Electron.
const api: PraxisApi & { getPathForFile: (file: unknown) => string } = {
  openWorkspaceDialog: () => ipcRenderer.invoke('workspace:open_dialog'),
  openWorkspace: (path: string) => ipcRenderer.invoke('workspace:open', path),
  recentWorkspaces: () => ipcRenderer.invoke('workspace:recents'),
  currentWorkspace: () => ipcRenderer.invoke('workspace:current'),
  search: (query: string, options?: SearchOptions) =>
    ipcRenderer.invoke('retrieval:search', query, options),
  piecesByTopic: (topic: string) => ipcRenderer.invoke('retrieval:by_topic', topic),
  expand: (pieceId: string, level: ExpandLevel) =>
    ipcRenderer.invoke('retrieval:expand', pieceId, level),
  getSource: (sourceId: string) => ipcRenderer.invoke('retrieval:get_source', sourceId),
  listTopics: () => ipcRenderer.invoke('retrieval:list_topics'),
  ingestPaths: (paths: string[]) => ipcRenderer.invoke('ingest:paths', paths),
  chat: (message: string, sessionId?: string) =>
    ipcRenderer.invoke('chat:send', message, sessionId),
  getPathForFile,
}

contextBridge.exposeInMainWorld('api', api)
