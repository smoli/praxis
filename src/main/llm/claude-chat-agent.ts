import { execFile } from 'node:child_process'
import process from 'node:process'

export interface ChatReply {
  reply: string
  /** The claude session id, to thread follow-up turns. */
  sessionId: string
}

/** Runs the CLI in `cwd` with args, feeding `input` on stdin, resolving stdout. */
export type ChatRunner = (
  command: string,
  args: string[],
  input: string,
  cwd: string,
) => Promise<string>

export interface ClaudeChatOptions {
  command?: string
  /** Working directory — the Workspace, so a workspace `.mcp.json` is picked up. */
  cwd?: string
  /** Explicit MCP config (registers the praxis tools for corpus access). */
  mcpConfigPath?: string
  /** Tools pre-allowed in headless mode (so calls don't block on a prompt). */
  allowedTools?: string[]
  /** Appended system prompt — tells the agent to search the corpus first. */
  systemPrompt?: string
  run?: ChatRunner
}

/** The praxis MCP tools, pre-allowed so headless `claude -p` can call them. */
export const PRAXIS_CHAT_TOOLS = [
  'mcp__praxis__search_pieces',
  'mcp__praxis__expand',
  'mcp__praxis__get_source',
  'mcp__praxis__get_raw',
  'mcp__praxis__list_topics',
  'mcp__praxis__list_artifacts',
  'mcp__praxis__get_artifact',
  'mcp__praxis__list_relationships',
]

const DEFAULT_SYSTEM_PROMPT =
  "You answer questions about the user's personal knowledge base. ALWAYS use the " +
  'praxis MCP tools first — call search_pieces (then expand for surrounding context, ' +
  'and list_artifacts for todos/decisions) — and ground your answer in what they return, ' +
  'referencing the sources. If the tools surface nothing relevant, say so plainly rather ' +
  'than answering from general knowledge.'

/**
 * Conversational agent over the external `claude` CLI (print mode, JSON output so
 * we can thread the session). When the praxis MCP server is configured (workspace
 * `.mcp.json` or `mcpConfigPath`), the agent can search the corpus via the tools.
 * The spawn is behind a `ChatRunner` seam, so the logic is unit-tested.
 */
export class ClaudeChatAgent {
  readonly #command: string
  readonly #cwd: string
  readonly #mcpConfigPath: string | undefined
  readonly #allowedTools: string[]
  readonly #systemPrompt: string
  readonly #run: ChatRunner

  constructor(options: ClaudeChatOptions = {}) {
    this.#command = options.command ?? process.env['CLAUDE_CLI_PATH'] ?? 'claude'
    this.#cwd = options.cwd ?? process.cwd()
    this.#mcpConfigPath = options.mcpConfigPath
    this.#allowedTools = options.allowedTools ?? PRAXIS_CHAT_TOOLS
    this.#systemPrompt = options.systemPrompt ?? DEFAULT_SYSTEM_PROMPT
    this.#run = options.run ?? defaultChatRunner
  }

  async send(message: string, sessionId?: string): Promise<ChatReply> {
    const args = ['-p', '--output-format', 'json']
    if (this.#mcpConfigPath) {
      args.push('--mcp-config', this.#mcpConfigPath, '--strict-mcp-config')
    }
    if (this.#allowedTools.length > 0) args.push('--allowedTools', this.#allowedTools.join(','))
    if (this.#systemPrompt) args.push('--append-system-prompt', this.#systemPrompt)
    if (sessionId) args.push('--resume', sessionId)

    const stdout = await this.#run(this.#command, args, message, this.#cwd)
    const parsed = JSON.parse(stdout) as { result?: string; session_id?: string }
    return { reply: parsed.result ?? '', sessionId: parsed.session_id ?? sessionId ?? '' }
  }
}

const defaultChatRunner: ChatRunner = (command, args, input, cwd) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { cwd, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error)
          reject(new Error(`claude chat failed: ${stderr || error.message}`, { cause: error }))
        else resolve(stdout)
      },
    )
    child.stdin?.end(input)
  })
