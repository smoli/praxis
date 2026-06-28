import { describe, expect, it } from 'vitest'
import { ClaudeCliClient, type CliRunner } from './claude-cli-client.js'

describe('ClaudeCliClient', () => {
  it('passes the prompt on stdin, prepends the system prompt, and trims stdout', async () => {
    const calls: { command: string; args: string[]; input: string }[] = []
    const run: CliRunner = async (command, args, input) => {
      calls.push({ command, args, input })
      return '  {"summary":"x"}  \n'
    }
    const out = await new ClaudeCliClient({ command: 'claude', run }).complete('PROMPT', {
      system: 'SYS',
    })
    expect(out).toBe('{"summary":"x"}')
    expect(calls[0]).toEqual({
      command: 'claude',
      args: ['--append-system-prompt', 'SYS', '-p'],
      input: 'PROMPT',
    })
  })

  it('omits the system flag when no system prompt is given', async () => {
    let seenArgs: string[] = []
    const run: CliRunner = async (_c, args) => {
      seenArgs = args
      return 'ok'
    }
    await new ClaudeCliClient({ command: 'claude', run }).complete('hi')
    expect(seenArgs).toEqual(['-p'])
  })

  it('surfaces a runner failure', async () => {
    const run: CliRunner = () => Promise.reject(new Error('boom'))
    await expect(new ClaudeCliClient({ run }).complete('x')).rejects.toThrow(/boom/)
  })
})
