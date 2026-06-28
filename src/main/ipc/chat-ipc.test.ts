import { describe, expect, it, vi } from 'vitest'
import type { IpcLike } from '../ingest/ingestion-ipc.js'
import { CHAT_SEND_CHANNEL, registerChatHandlers, type ChatAgent } from './chat-ipc.js'

class FakeIpc implements IpcLike {
  readonly handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void {
    this.handlers.set(channel, listener)
  }
  invoke(channel: string, ...args: unknown[]): unknown {
    return this.handlers.get(channel)!({}, ...args)
  }
}

describe('registerChatHandlers', () => {
  it('routes chat:send to the agent, threading the session id', async () => {
    const agent: ChatAgent = { send: vi.fn(async () => ({ reply: 'pong', sessionId: 's2' })) }
    const ipc = new FakeIpc()
    registerChatHandlers(ipc, () => agent)

    const result = await ipc.invoke(CHAT_SEND_CHANNEL, 'ping', 's1')
    expect(result).toEqual({ reply: 'pong', sessionId: 's2' })
    expect(agent.send).toHaveBeenCalledWith('ping', 's1')
  })
})
