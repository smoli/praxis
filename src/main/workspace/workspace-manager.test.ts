import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecentWorkspaces } from './recent-workspaces.js'
import { WorkspaceManager, type WorkspaceContext } from './workspace-manager.js'

describe('WorkspaceManager', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-wsm-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function manager() {
    const built: { dir: string; indexDbPath: string }[] = []
    const buildContext = vi.fn((dir: string, indexDbPath: string): WorkspaceContext => {
      built.push({ dir, indexDbPath })
      return { marker: dir } as unknown as WorkspaceContext
    })
    const m = new WorkspaceManager({
      recents: new RecentWorkspaces(join(root, 'recents.json')),
      buildContext,
      mcpServer: { command: 'npx', args: ['tsx', '/app/server.ts'] },
      now: () => 100,
    })
    return { m, buildContext, built }
  }

  it('opens a workspace: writes .mcp.json, builds context, records recent', () => {
    const ws = join(root, 'ws-a')
    const { m, built } = manager()

    const info = m.open(ws)

    expect(info).toMatchObject({ path: ws, name: 'ws-a', openedAt: 100 })
    expect(existsSync(join(ws, '.mcp.json'))).toBe(true)
    expect(
      JSON.parse(readFileSync(join(ws, '.mcp.json'), 'utf8')).mcpServers.praxis.env.WORKSPACE_DIR,
    ).toBe(ws)
    expect(built[0]).toEqual({ dir: ws, indexDbPath: join(ws, '.praxis', 'index.sqlite') })
    expect(m.current()).toEqual(info)
    expect(m.recents().map((w) => w.path)).toEqual([ws])
  })

  it('throws from active() until a workspace is open, then returns the context', () => {
    const { m } = manager()
    expect(() => m.active()).toThrow(/No workspace/)
    m.open(join(root, 'ws-b'))
    expect(m.active()).toMatchObject({ marker: join(root, 'ws-b') })
  })

  it('disposes the previous workspace when switching', () => {
    const dispose = vi.fn()
    const m = new WorkspaceManager({
      recents: new RecentWorkspaces(join(root, 'r.json')),
      buildContext: () => ({ dispose }) as unknown as WorkspaceContext,
      mcpServer: { command: 'c', args: [] },
    })
    m.open(join(root, 'one'))
    m.open(join(root, 'two'))
    expect(dispose).toHaveBeenCalledTimes(1)
  })
})
