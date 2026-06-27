declare module 'sqlite-vec' {
  import type Database from 'better-sqlite3'
  /** Load the sqlite-vec extension into an open better-sqlite3 database. */
  export function load(db: Database.Database): void
  /** Absolute path to the loadable extension (for manual loading). */
  export function getLoadablePath(): string
}
