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
  {
    // Provenance layer: ingested Source documents + their extracted Markdown.
    version: 2,
    up: `
      CREATE TABLE sources (
        id            TEXT PRIMARY KEY,
        kind          TEXT NOT NULL CHECK (kind IN ('import', 'native')),
        original_path TEXT,
        markdown      TEXT NOT NULL,
        content_hash  TEXT NOT NULL,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL
      );
      CREATE INDEX idx_sources_original_path ON sources(original_path);
      CREATE INDEX idx_sources_content_hash ON sources(content_hash);
    `,
  },
  {
    // Index projection of atomic pieces (rebuilt from the Workspace) for
    // retrieval: piece metadata + trace, and many-to-many topic membership.
    version: 3,
    up: `
      CREATE TABLE pieces (
        id          TEXT PRIMARY KEY,
        source_id   TEXT NOT NULL,
        text        TEXT NOT NULL,
        trace_start INTEGER NOT NULL,
        trace_end   INTEGER NOT NULL,
        trace_quote TEXT NOT NULL
      );
      CREATE INDEX idx_pieces_source ON pieces(source_id);
      CREATE TABLE piece_topics (
        piece_id TEXT NOT NULL,
        topic    TEXT NOT NULL,
        PRIMARY KEY (piece_id, topic)
      );
      CREATE INDEX idx_piece_topics_topic ON piece_topics(topic);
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
