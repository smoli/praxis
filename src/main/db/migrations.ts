import type Database from 'better-sqlite3'

// Schema migrations, applied in order via SQLite's user_version. The domain
// schema (pieces, topics, artifacts, relationships, …) grows here, one migration
// per phase that first needs it (see CLAUDE.md / the plan). Dimension-dependent
// vector tables are created by SqliteVectorStore, not here.

export interface Migration {
  readonly version: number
  readonly up: string
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: `
      CREATE TABLE knowledge (
        rowid     INTEGER PRIMARY KEY,
        id        TEXT NOT NULL UNIQUE,
        kind      TEXT NOT NULL,
        source_id TEXT NOT NULL
      );
      CREATE TABLE vector_config (
        id        INTEGER PRIMARY KEY CHECK (id = 1),
        dimension INTEGER NOT NULL
      );
    `,
  },
]

/** Apply any migrations newer than the database's current user_version. */
export function runMigrations(db: Database.Database): void {
  const current = db.pragma('user_version', { simple: true }) as number
  for (const migration of MIGRATIONS) {
    if (migration.version > current) {
      db.exec(migration.up)
      db.pragma(`user_version = ${migration.version}`)
    }
  }
}

/** The highest migration version known to this build. */
export function latestVersion(): number {
  return MIGRATIONS.reduce((max, m) => Math.max(max, m.version), 0)
}
