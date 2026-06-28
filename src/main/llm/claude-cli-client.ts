import { execFile } from 'node:child_process'
import process from 'node:process'
import type { CompletionOptions, LLMClient } from '../../shared/llm-client.js'

/** Runs the CLI with args, feeding `input` on stdin, resolving with stdout. */
export type CliRunner = (command: string, args: string[], input: string) => Promise<string>

export interface ClaudeCliOptions {
  /** CLI binary (default: $CLAUDE_CLI_PATH or 'claude'). */
  command?: string
  /** Injectable process runner — tests pass a fake; production spawns the CLI. */
  run?: CliRunner
}

/**
 * LLMClient backed by the external `claude` CLI in print mode (`-p`), with the
 * prompt on stdin (so large documents don't hit arg-length limits). The spawn is
 * behind a `CliRunner` seam, so the argument-building is unit-tested while the real
 * process is exercised only at runtime.
 */
export class ClaudeCliClient implements LLMClient {
  readonly #command: string
  readonly #run: CliRunner

  constructor(options: ClaudeCliOptions = {}) {
    this.#command = options.command ?? process.env['CLAUDE_CLI_PATH'] ?? 'claude'
    this.#run = options.run ?? defaultRunner
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const args = ['-p']
    if (options?.system) args.unshift('--append-system-prompt', options.system)
    return (await this.#run(this.#command, args, prompt)).trim()
  }
}

const defaultRunner: CliRunner = (command, args, input) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`claude CLI failed: ${stderr || error.message}`, { cause: error }))
        } else {
          resolve(stdout)
        }
      },
    )
    child.stdin?.end(input)
  })
