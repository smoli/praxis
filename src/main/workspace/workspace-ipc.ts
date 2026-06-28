import type { IpcLike } from '../ingest/ingestion-ipc.js'
import type { WorkspaceInfo } from './recent-workspaces.js'
import type { WorkspaceManager } from './workspace-manager.js'

export const WORKSPACE_CHANNELS = {
  openDialog: 'workspace:open_dialog',
  open: 'workspace:open',
  recents: 'workspace:recents',
  current: 'workspace:current',
} as const

/** Native folder picker (Electron dialog at runtime; faked in tests). */
export interface DirectoryPicker {
  pickDirectory(): Promise<string | null>
}

/** Workspace lifecycle over IPC: open via dialog, open a recent, list recents. */
export function registerWorkspaceHandlers(
  ipc: IpcLike,
  manager: WorkspaceManager,
  picker: DirectoryPicker,
): void {
  ipc.handle(WORKSPACE_CHANNELS.openDialog, async (): Promise<WorkspaceInfo | null> => {
    const dir = await picker.pickDirectory()
    return dir ? manager.open(dir) : null
  })
  ipc.handle(WORKSPACE_CHANNELS.open, (_event, ...args): WorkspaceInfo =>
    manager.open(args[0] as string),
  )
  ipc.handle(WORKSPACE_CHANNELS.recents, (): WorkspaceInfo[] => manager.recents())
  ipc.handle(WORKSPACE_CHANNELS.current, (): WorkspaceInfo | null => manager.current())
}
