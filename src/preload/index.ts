import { contextBridge, ipcRenderer } from 'electron'
import type { ExpandLevel, PraxisApi, SearchOptions } from '../shared/api.js'

// The typed API bridged to the renderer (contextIsolation on). Each call forwards
// to a main-process retrieval handler; the renderer never touches Node/Electron.
const api: PraxisApi = {
  search: (query: string, options?: SearchOptions) =>
    ipcRenderer.invoke('retrieval:search', query, options),
  expand: (pieceId: string, level: ExpandLevel) =>
    ipcRenderer.invoke('retrieval:expand', pieceId, level),
  getSource: (sourceId: string) => ipcRenderer.invoke('retrieval:get_source', sourceId),
  listTopics: () => ipcRenderer.invoke('retrieval:list_topics'),
}

contextBridge.exposeInMainWorld('api', api)
