import { type FSWatcher, watch } from 'chokidar'
import type { FileWatcher, FileWatchEvent } from './file-watcher.js'

/**
 * FileWatcher backed by chokidar, watching one folder. Thin library glue —
 * the testable trigger logic lives in WatchedFolderTrigger (with a fake watcher).
 */
export class ChokidarWatcher implements FileWatcher {
  readonly #watcher: FSWatcher

  constructor(folder: string) {
    this.#watcher = watch(folder, { ignoreInitial: false, persistent: true })
  }

  on(handler: (event: FileWatchEvent) => void): void {
    this.#watcher.on('add', (path) => handler({ type: 'add', path }))
    this.#watcher.on('change', (path) => handler({ type: 'change', path }))
  }

  close(): Promise<void> {
    return this.#watcher.close()
  }
}
