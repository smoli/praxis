import { contextBridge } from 'electron'

/**
 * The minimal, typed API bridged to the renderer. It grows as features land
 * (search, expand, list_artifacts, …); the renderer never touches Node/Electron
 * directly. Keep `Window['api']` in src/renderer/src/env.d.ts in sync.
 */
const api = {
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
