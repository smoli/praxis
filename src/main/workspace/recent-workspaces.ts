import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'

export interface WorkspaceInfo {
  path: string
  name: string
  openedAt: number
}

const MAX_RECENTS = 10

/** Persists the list of recently-opened workspaces (most recent first). */
export class RecentWorkspaces {
  readonly #file: string

  constructor(file: string) {
    this.#file = file
    mkdirSync(dirname(file), { recursive: true })
  }

  list(): WorkspaceInfo[] {
    if (!existsSync(this.#file)) return []
    return JSON.parse(readFileSync(this.#file, 'utf8')) as WorkspaceInfo[]
  }

  /** Record an opened workspace — deduped by path and moved to the front. */
  record(path: string, openedAt: number): WorkspaceInfo {
    const info: WorkspaceInfo = { path, name: basename(path), openedAt }
    const rest = this.list().filter((w) => w.path !== path)
    writeFileSync(this.#file, `${JSON.stringify([info, ...rest].slice(0, MAX_RECENTS), null, 2)}\n`)
    return info
  }
}
