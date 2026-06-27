import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { latestVersion, runMigrations } from './migrations.js'
import { openDatabase } from './open-database.js'

describe('runMigrations', () => {
  it('creates the schema and stamps user_version', () => {
    const db = openDatabase() // runs migrations on the way up
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((r) => (r as { name: string }).name)
    expect(tables).toContain('knowledge')
    expect(tables).toContain('vector_config')
    expect(db.pragma('user_version', { simple: true })).toBe(latestVersion())
  })

  it('is idempotent — running again applies nothing and does not throw', () => {
    const db = openDatabase()
    expect(() => runMigrations(db)).not.toThrow()
    expect(db.pragma('user_version', { simple: true })).toBe(latestVersion())
  })

  it('advances a fresh database from version 0', () => {
    const db = new Database(':memory:')
    expect(db.pragma('user_version', { simple: true })).toBe(0)
    runMigrations(db)
    expect(db.pragma('user_version', { simple: true })).toBe(latestVersion())
  })
})
