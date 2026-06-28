import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface McpServerLauncher {
  command: string
  args: string[]
  /** Extra env (e.g. ELECTRON_RUN_AS_NODE so the server shares the Electron ABI). */
  env?: Record<string, string>
}

/**
 * Write `.mcp.json` into a workspace so the `claude` CLI auto-discovers the praxis
 * MCP server (giving chat corpus access). Returns the config path.
 */
export function writeMcpConfig(
  workspaceDir: string,
  launcher: McpServerLauncher,
  indexDbPath: string,
): string {
  const config = {
    mcpServers: {
      praxis: {
        command: launcher.command,
        args: launcher.args,
        env: { ...launcher.env, WORKSPACE_DIR: workspaceDir, INDEX_DB: indexDbPath },
      },
    },
  }
  const path = join(workspaceDir, '.mcp.json')
  writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`)
  return path
}
