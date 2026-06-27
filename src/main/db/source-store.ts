import type Database from 'better-sqlite3'

/** Origin of a Source: an imported file, or content authored in the app. */
export type SourceKind = 'import' | 'native'

/** A Source document in the Provenance layer. */
export interface Source {
  id: string
  kind: SourceKind
  /** Absolute path of the original file; null for Native authoring. */
  originalPath: string | null
  /** The extracted (or authored) Markdown. */
  markdown: string
  /** Content hash of `markdown`, for the re-ingestion no-op gate. */
  contentHash: string
  createdAt: number
  updatedAt: number
}

interface Row {
  id: string
  kind: SourceKind
  original_path: string | null
  markdown: string
  content_hash: string
  created_at: number
  updated_at: number
}

function toSource(row: Row): Source {
  return {
    id: row.id,
    kind: row.kind,
    originalPath: row.original_path,
    markdown: row.markdown,
    contentHash: row.content_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** CRUD for the `sources` table. Persistence only — ingestion logic is in Ingestor. */
export class SourceStore {
  readonly #insert: Database.Statement
  readonly #update: Database.Statement
  readonly #getById: Database.Statement
  readonly #findByPath: Database.Statement
  readonly #count: Database.Statement

  constructor(db: Database.Database) {
    this.#insert = db.prepare(
      `INSERT INTO sources (id, kind, original_path, markdown, content_hash, created_at, updated_at)
       VALUES (@id, @kind, @originalPath, @markdown, @contentHash, @createdAt, @updatedAt)`,
    )
    this.#update = db.prepare(
      `UPDATE sources
       SET kind = @kind, original_path = @originalPath, markdown = @markdown,
           content_hash = @contentHash, created_at = @createdAt, updated_at = @updatedAt
       WHERE id = @id`,
    )
    this.#getById = db.prepare('SELECT * FROM sources WHERE id = ?')
    this.#findByPath = db.prepare('SELECT * FROM sources WHERE original_path = ?')
    this.#count = db.prepare('SELECT COUNT(*) AS n FROM sources')
  }

  create(source: Source): void {
    this.#insert.run(source)
  }

  update(source: Source): void {
    this.#update.run(source)
  }

  getById(id: string): Source | undefined {
    const row = this.#getById.get(id) as Row | undefined
    return row ? toSource(row) : undefined
  }

  findByPath(originalPath: string): Source | undefined {
    const row = this.#findByPath.get(originalPath) as Row | undefined
    return row ? toSource(row) : undefined
  }

  count(): number {
    return (this.#count.get() as { n: number }).n
  }
}
