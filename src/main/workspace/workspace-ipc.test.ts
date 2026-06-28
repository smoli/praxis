import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { IpcLike } from '../ingest/ingestion-ipc.js'
import { RecentWorkspaces } from './recent-workspaces.js'
import { WorkspaceManager, type WorkspaceContext } from './workspace-manager.js'
import {
  registerWorkspaceHandlers,
  WORKSPACE_CHANNELS,
  type DirectoryPicker,
} from './workspace-ipc.js'

class FakeIpc implements IpcLike {
  readonly handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void {
    this.handlers.set(channel, listener)
  }
  invoke(channel: string, ...args: unknown[]): unknown {
    return this.handlers.get(channel)!({}, ...args)
  }
}

describe('registerWorkspaceHandlers', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-wsipc-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function setup(picker: DirectoryPicker) {
    const manager = new WorkspaceManager({
      recents: new RecentWorkspaces(join(root, 'recents.json')),
      buildContext: () => ({}) as unknown as WorkspaceContext,
      mcpServer: { command: 'c', args: [] },
      now: () => 1,
    })
    const ipc = new FakeIpc()
    registerWorkspaceHandlers(ipc, manager, picker)
    return ipc
  }

  it('open_dialog opens the picked directory, or returns null when cancelled', async () => {
    const ws = join(root, 'picked')
    const opened = await setup({ pickDirectory: async () => ws }).invoke(
      WORKSPACE_CHANNELS.openDialog,
    )
    expect(opened).toMatchObject({ path: ws, name: 'picked' })

    const cancelled = await setup({ pickDirectory: async () => null }).invoke(
      WORKSPACE_CHANNELS.openDialog,
    )
    expect(cancelled).toBeNull()
  })

  it('open a recent path, then list recents and current', async () => {
    const ipc = setup({ pickDirectory: vi.fn() })
    const ws = join(root, 'recent-one')
    await ipc.invoke(WORKSPACE_CHANNELS.open, ws)
    expect(((await ipc.invoke(WORKSPACE_CHANNELS.current)) as { path: string }).path).toBe(ws)
    expect(((await ipc.invoke(WORKSPACE_CHANNELS.recents)) as { path: string }[])[0]!.path).toBe(ws)
  })
})
