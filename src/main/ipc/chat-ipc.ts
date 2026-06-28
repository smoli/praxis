import type { IpcLike } from '../ingest/ingestion-ipc.js'
import type { ChatReply } from '../llm/claude-chat-agent.js'

export const CHAT_SEND_CHANNEL = 'chat:send'

/** What the IPC layer needs from the chat agent (ClaudeChatAgent satisfies it). */
export interface ChatAgent {
  send(message: string, sessionId?: string): Promise<ChatReply>
}

/** Bridge the renderer's chat to the conversational `claude` agent (active workspace). */
export function registerChatHandlers(ipc: IpcLike, getAgent: () => ChatAgent): void {
  ipc.handle(CHAT_SEND_CHANNEL, (_event, ...args): Promise<ChatReply> => {
    return getAgent().send(args[0] as string, args[1] as string | undefined)
  })
}
