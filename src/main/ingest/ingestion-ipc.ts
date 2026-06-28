import type { IngestResult, IngestionService } from './ingestion-service.js'

/** The slice of Electron's `ipcMain` we use — kept abstract so this is testable. */
export interface IpcLike {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export const INGEST_PATHS_CHANNEL = 'ingest:paths'
export const INGEST_AUTHORED_CHANNEL = 'ingest:authored'

/**
 * Wire the drag-drop (file paths) and author-in-app (Markdown) triggers over IPC.
 * The renderer invokes these channels; the main process ingests.
 */
export function registerIngestionHandlers(ipc: IpcLike, service: IngestionService): void {
  ipc.handle(INGEST_PATHS_CHANNEL, (_event, ...args): Promise<IngestResult[]> => {
    return service.ingestPaths(args[0] as string[])
  })
  ipc.handle(INGEST_AUTHORED_CHANNEL, (_event, ...args) => {
    return service.ingestAuthored(args[0] as string)
  })
}
