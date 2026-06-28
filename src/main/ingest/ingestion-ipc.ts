import type { Source } from '../../shared/source.js'
import type { IngestResult } from './ingestion-service.js'

/** The slice of Electron's `ipcMain` we use — kept abstract so this is testable. */
export interface IpcLike {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

/** What the IPC layer needs from the ingestion side — satisfied by both the bare
 * IngestionService (extract only) and the IngestionWorkflow (extract + enrich). */
export interface IngestionApi {
  ingestPaths(paths: string[]): Promise<IngestResult[]>
  ingestAuthored(markdown: string): Source | Promise<Source>
}

export const INGEST_PATHS_CHANNEL = 'ingest:paths'
export const INGEST_AUTHORED_CHANNEL = 'ingest:authored'

/**
 * Wire the drag-drop (file paths) and author-in-app (Markdown) triggers over IPC.
 * `getService` resolves the active workspace's ingestion per call.
 */
export function registerIngestionHandlers(ipc: IpcLike, getService: () => IngestionApi): void {
  ipc.handle(INGEST_PATHS_CHANNEL, (_event, ...args): Promise<IngestResult[]> => {
    return getService().ingestPaths(args[0] as string[])
  })
  ipc.handle(INGEST_AUTHORED_CHANNEL, (_event, ...args) => {
    return getService().ingestAuthored(args[0] as string)
  })
}
