import Database from 'better-sqlite3'
import * as sqliteVec from 'sqlite-vec'
import { runMigrations } from './migrations.js'

/**
 * Open a local SQLite database with the sqlite-vec extension loaded, sensible
 * pragmas set, and migrations applied. Defaults to an in-memory database (tests).
 *
 * WAL + a busy timeout let the Electron app and the MCP server share one file
 * with only the occasional, single-user write contention (plan A5).
 */
export function openDatabase(filename = ':memory:'): Database.Database {
  const db = new Database(filename)
  sqliteVec.load(db)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.pragma('foreign_keys = ON')
  runMigrations(db)
  return db
}
