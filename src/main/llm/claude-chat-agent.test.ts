import { describe, expect, it } from 'vitest'
import { ClaudeChatAgent, type ChatRunner } from './claude-chat-agent.js'

// Minimal agent: no MCP / tools / system prompt, so the base args are isolated.
const bare = { allowedTools: [], systemPrompt: '' }

describe('ClaudeChatAgent', () => {
  it('sends a message on stdin in cwd and returns reply + session id', async () => {
    const calls: { command: string; args: string[]; input: string; cwd: string }[] = []
    const run: ChatRunner = async (command, args, input, cwd) => {
      calls.push({ command, args, input, cwd })
      return JSON.stringify({ result: 'hi there', session_id: 'sess-1' })
    }
    const reply = await new ClaudeChatAgent({ command: 'claude', cwd: '/ws', run, ...bare }).send(
      'hello',
    )

    expect(reply).toEqual({ reply: 'hi there', sessionId: 'sess-1' })
    expect(calls[0]).toMatchObject({
      command: 'claude',
      args: ['-p', '--output-format', 'json'],
      input: 'hello',
      cwd: '/ws',
    })
  })

  it('resumes the session on a follow-up turn', async () => {
    let seen: string[] = []
    const run: ChatRunner = async (_c, args) => {
      seen = args
      return JSON.stringify({ result: 'r', session_id: 'sess-1' })
    }
    await new ClaudeChatAgent({ run, ...bare }).send('again', 'sess-1')
    expect(seen).toEqual(['-p', '--output-format', 'json', '--resume', 'sess-1'])
  })

  it('wires the MCP config, pre-allows the praxis tools, and appends a system prompt', async () => {
    let seen: string[] = []
    const run: ChatRunner = async (_c, args) => {
      seen = args
      return JSON.stringify({ result: 'r', session_id: 's' })
    }
    await new ClaudeChatAgent({ run, mcpConfigPath: '/ws/.mcp.json' }).send('hi')

    expect(seen).toContain('--mcp-config')
    expect(seen).toContain('/ws/.mcp.json')
    expect(seen).toContain('--strict-mcp-config')
    const allowedIndex = seen.indexOf('--allowedTools')
    expect(seen[allowedIndex + 1]).toContain('mcp__praxis__search_pieces')
    expect(seen).toContain('--append-system-prompt')
  })
})
