import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { writeMcpConfig } from './mcp-config.js'

describe('writeMcpConfig', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'praxis-mcpcfg-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('writes .mcp.json registering the praxis server with merged env', () => {
    const path = writeMcpConfig(
      dir,
      {
        command: '/electron',
        args: ['/tsx', '/app/server.ts'],
        env: { ELECTRON_RUN_AS_NODE: '1' },
      },
      '/ws/.praxis/index.sqlite',
    )
    expect(path).toBe(join(dir, '.mcp.json'))

    const config = JSON.parse(readFileSync(path, 'utf8'))
    expect(config.mcpServers.praxis).toEqual({
      command: '/electron',
      args: ['/tsx', '/app/server.ts'],
      env: {
        ELECTRON_RUN_AS_NODE: '1',
        WORKSPACE_DIR: dir,
        INDEX_DB: '/ws/.praxis/index.sqlite',
      },
    })
  })
})
