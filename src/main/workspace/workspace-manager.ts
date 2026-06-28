import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ChatAgent } from '../ipc/chat-ipc.js'
import type { IngestionApi } from '../ingest/ingestion-ipc.js'
import type { RetrievalContext } from '../ipc/retrieval-ipc.js'
import { type McpServerLauncher, writeMcpConfig } from './mcp-config.js'
import { RecentWorkspaces, type WorkspaceInfo } from './recent-workspaces.js'

/** Everything wired for one open workspace. */
export interface WorkspaceContext {
  retrieval: RetrievalContext
  ingestion: IngestionApi
  chat: ChatAgent
  /** Release resources (close the DB, stop watchers) when switching workspaces. */
  dispose?: () => void
}

export interface WorkspaceManagerDeps {
  recents: RecentWorkspaces
  /** Build the full backend for a workspace (DB + stores + watcher). */
  buildContext: (workspaceDir: string, indexDbPath: string) => WorkspaceContext
  /** How the workspace's `.mcp.json` should launch the praxis MCP server. */
  mcpServer: McpServerLauncher
  now?: () => number
}

/**
 * Tracks the active workspace and switches between them. Opening a workspace
 * ensures its `.praxis/` Index dir, writes its `.mcp.json`, builds the backend,
 * and records it in recents. The IPC handlers read `active()` per call.
 */
export class WorkspaceManager {
  readonly #deps: WorkspaceManagerDeps
  #active: { info: WorkspaceInfo; context: WorkspaceContext } | null = null

  constructor(deps: WorkspaceManagerDeps) {
    this.#deps = deps
  }

  open(workspaceDir: string): WorkspaceInfo {
    const indexDbPath = join(workspaceDir, '.praxis', 'index.sqlite')
    mkdirSync(join(workspaceDir, '.praxis'), { recursive: true })
    writeMcpConfig(workspaceDir, this.#deps.mcpServer, indexDbPath)

    this.#active?.context.dispose?.()
    const context = this.#deps.buildContext(workspaceDir, indexDbPath)
    const info = this.#deps.recents.record(workspaceDir, (this.#deps.now ?? Date.now)())
    this.#active = { info, context }
    return info
  }

  active(): WorkspaceContext {
    if (!this.#active) throw new Error('No workspace is open')
    return this.#active.context
  }

  current(): WorkspaceInfo | null {
    return this.#active?.info ?? null
  }

  recents(): WorkspaceInfo[] {
    return this.#deps.recents.list()
  }
}
