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

  it('writes .mcp.json registering the praxis server with workspace env', () => {
    const path = writeMcpConfig(
      dir,
      { command: 'npx', args: ['tsx', '/app/server.ts'] },
      '/ws/.praxis/index.sqlite',
    )
    expect(path).toBe(join(dir, '.mcp.json'))

    const config = JSON.parse(readFileSync(path, 'utf8'))
    expect(config.mcpServers.praxis).toEqual({
      command: 'npx',
      args: ['tsx', '/app/server.ts'],
      env: { WORKSPACE_DIR: dir, INDEX_DB: '/ws/.praxis/index.sqlite' },
    })
  })
})
