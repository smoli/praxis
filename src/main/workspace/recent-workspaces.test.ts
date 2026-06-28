import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RecentWorkspaces } from './recent-workspaces.js'

describe('RecentWorkspaces', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-recents-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const store = (): RecentWorkspaces => new RecentWorkspaces(join(dir, 'recents.json'))

  it('is empty initially', () => {
    expect(store().list()).toEqual([])
  })

  it('records a workspace with its basename and persists across reload', () => {
    store().record('/Users/x/My Notes', 100)
    expect(store().list()).toEqual([{ path: '/Users/x/My Notes', name: 'My Notes', openedAt: 100 }])
  })

  it('dedupes by path and moves the most recent to the front', () => {
    const s = store()
    s.record('/a', 1)
    s.record('/b', 2)
    s.record('/a', 3) // re-open /a
    expect(s.list().map((w) => w.path)).toEqual(['/a', '/b'])
    expect(s.list()[0]!.openedAt).toBe(3)
  })
})
