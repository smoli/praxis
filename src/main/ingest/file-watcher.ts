export interface FileWatchEvent {
  type: 'add' | 'change'
  path: string
}

/**
 * Abstraction over a filesystem watcher, so the trigger logic is testable with a
 * deterministic fake instead of real (flaky-to-test) fs events.
 */
export interface FileWatcher {
  on(handler: (event: FileWatchEvent) => void): void
  close(): Promise<void>
}
