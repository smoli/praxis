import { describe, expect, it, vi } from 'vitest'
import {
  INGEST_AUTHORED_CHANNEL,
  INGEST_PATHS_CHANNEL,
  registerIngestionHandlers,
  type IpcLike,
} from './ingestion-ipc.js'
import type { IngestionService } from './ingestion-service.js'

class FakeIpc implements IpcLike {
  readonly handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void {
    this.handlers.set(channel, listener)
  }
  invoke(channel: string, ...args: unknown[]): unknown {
    return this.handlers.get(channel)!({}, ...args)
  }
}

describe('registerIngestionHandlers', () => {
  it('routes the paths channel to ingestPaths', async () => {
    const ipc = new FakeIpc()
    const service = {
      ingestPaths: vi.fn(async () => [{ path: 'a.md', status: 'ingested' as const }]),
      ingestAuthored: vi.fn(),
    }
    registerIngestionHandlers(ipc, () => service as unknown as IngestionService)

    const result = await ipc.invoke(INGEST_PATHS_CHANNEL, ['a.md'])
    expect(service.ingestPaths).toHaveBeenCalledWith(['a.md'])
    expect(result).toEqual([{ path: 'a.md', status: 'ingested' }])
  })

  it('routes the authored channel to ingestAuthored', () => {
    const ipc = new FakeIpc()
    const service = {
      ingestPaths: vi.fn(),
      ingestAuthored: vi.fn(() => ({ id: 's1' })),
    }
    registerIngestionHandlers(ipc, () => service as unknown as IngestionService)

    expect(ipc.invoke(INGEST_AUTHORED_CHANNEL, '# md')).toEqual({ id: 's1' })
    expect(service.ingestAuthored).toHaveBeenCalledWith('# md')
  })
})
