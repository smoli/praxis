// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { PraxisApi, WorkspaceInfo } from '../../../shared/api'
import { useWorkspaceStore } from './workspace'

const ws = (path: string): WorkspaceInfo => ({ path, name: path, openedAt: 1 })
let api: {
  openWorkspaceDialog: Mock
  openWorkspace: Mock
  recentWorkspaces: Mock
  currentWorkspace: Mock
}

beforeEach(() => {
  setActivePinia(createPinia())
  api = {
    openWorkspaceDialog: vi.fn(async () => ws('/picked')),
    openWorkspace: vi.fn(async (p: string) => ws(p)),
    recentWorkspaces: vi.fn(async () => [ws('/a'), ws('/b')]),
    currentWorkspace: vi.fn(async () => null),
  }
  window.api = api as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('useWorkspaceStore', () => {
  it('loads current + recents', async () => {
    api.currentWorkspace.mockResolvedValue(ws('/open'))
    const store = useWorkspaceStore()
    await store.load()
    expect(store.current).toEqual(ws('/open'))
    expect(store.recents.map((w) => w.path)).toEqual(['/a', '/b'])
  })

  it('openDialog sets current and refreshes recents', async () => {
    const store = useWorkspaceStore()
    expect(await store.openDialog()).toEqual(ws('/picked'))
    expect(store.current).toEqual(ws('/picked'))
  })

  it('openDialog leaves current null when cancelled', async () => {
    api.openWorkspaceDialog.mockResolvedValue(null)
    const store = useWorkspaceStore()
    await store.openDialog()
    expect(store.current).toBeNull()
  })

  it('open(path) opens a recent workspace', async () => {
    const store = useWorkspaceStore()
    await store.open('/a')
    expect(store.current).toEqual(ws('/a'))
  })
})
