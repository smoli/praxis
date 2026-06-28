import type { FileWatcher } from './file-watcher.js'

/**
 * Forwards files added or changed in a watched folder to an ingestion callback
 * (typically `IngestionService.ingestPaths`). The watcher is injected so this
 * logic is testable with a fake.
 */
export class WatchedFolderTrigger {
  readonly #watcher: FileWatcher
  readonly #onPaths: (paths: string[]) => void

  constructor(watcher: FileWatcher, onPaths: (paths: string[]) => void) {
    this.#watcher = watcher
    this.#onPaths = onPaths
  }

  start(): void {
    this.#watcher.on((event) => this.#onPaths([event.path]))
  }

  stop(): Promise<void> {
    return this.#watcher.close()
  }
}
