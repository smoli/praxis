import { describe, expect, it } from 'vitest'
import type { FileWatchEvent, FileWatcher } from './file-watcher.js'
import { WatchedFolderTrigger } from './watched-folder-trigger.js'

class FakeWatcher implements FileWatcher {
  #handler?: (event: FileWatchEvent) => void
  closed = false
  on(handler: (event: FileWatchEvent) => void): void {
    this.#handler = handler
  }
  emit(event: FileWatchEvent): void {
    this.#handler?.(event)
  }
  async close(): Promise<void> {
    this.closed = true
  }
}

describe('WatchedFolderTrigger', () => {
  it('forwards added and changed files to the ingestion callback', () => {
    const watcher = new FakeWatcher()
    const seen: string[][] = []
    new WatchedFolderTrigger(watcher, (paths) => seen.push(paths)).start()

    watcher.emit({ type: 'add', path: '/w/a.md' })
    watcher.emit({ type: 'change', path: '/w/a.md' })

    expect(seen).toEqual([['/w/a.md'], ['/w/a.md']])
  })

  it('closes the underlying watcher on stop', async () => {
    const watcher = new FakeWatcher()
    await new WatchedFolderTrigger(watcher, () => {}).stop()
    expect(watcher.closed).toBe(true)
  })
})
