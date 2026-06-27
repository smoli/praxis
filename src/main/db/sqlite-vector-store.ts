import type Database from 'better-sqlite3'
import type {
  SearchOptions,
  VectorMatch,
  VectorRecord,
  VectorStore,
} from '../../shared/vector-store.js'

/**
 * VectorStore backed by SQLite + sqlite-vec.
 *
 * Layout: a `vec0` virtual table holds the embeddings keyed by integer rowid; a
 * `knowledge` meta table maps that rowid to the item's id / kind / source. Cosine
 * distance is used so normalized and unnormalized embeddings rank consistently.
 *
 * The embedding dimension is fixed at first creation and recorded in
 * `vector_config`; reopening with a different dimension throws (changing models
 * means a re-embed migration — see the plan's trade-off note).
 */
export class SqliteVectorStore implements VectorStore {
  readonly #db: Database.Database
  readonly #dimension: number

  readonly #selectRowid: Database.Statement
  readonly #insertMeta: Database.Statement
  readonly #updateMeta: Database.Statement
  readonly #insertVec: Database.Statement
  readonly #deleteVec: Database.Statement
  readonly #count: Database.Statement
  readonly #search: Database.Statement

  constructor(db: Database.Database, dimension: number) {
    if (!Number.isInteger(dimension) || dimension <= 0) {
      throw new Error(`SqliteVectorStore: dimension must be a positive integer, got ${dimension}`)
    }
    this.#db = db
    this.#dimension = dimension

    const existing = db.prepare('SELECT dimension FROM vector_config WHERE id = 1').get() as
      | { dimension: number }
      | undefined
    if (existing && existing.dimension !== dimension) {
      throw new Error(
        `SqliteVectorStore: store was created with dimension ${existing.dimension}, ` +
          `cannot reopen as ${dimension}`,
      )
    }
    if (!existing) {
      db.prepare('INSERT INTO vector_config (id, dimension) VALUES (1, ?)').run(dimension)
    }

    // dimension is a validated positive integer — safe to interpolate.
    db.exec(
      `CREATE VIRTUAL TABLE IF NOT EXISTS vec_knowledge USING vec0(` +
        `embedding float[${dimension}] distance_metric=cosine)`,
    )

    this.#selectRowid = db.prepare('SELECT rowid FROM knowledge WHERE id = ?')
    this.#insertMeta = db.prepare(
      'INSERT INTO knowledge (id, kind, source_id) VALUES (?, ?, ?)',
    )
    this.#updateMeta = db.prepare('UPDATE knowledge SET kind = ?, source_id = ? WHERE id = ?')
    this.#insertVec = db.prepare('INSERT INTO vec_knowledge (rowid, embedding) VALUES (?, ?)')
    this.#deleteVec = db.prepare('DELETE FROM vec_knowledge WHERE rowid = ?')
    this.#count = db.prepare('SELECT COUNT(*) AS n FROM knowledge')
    this.#search = db.prepare(
      `SELECT km.id AS id, km.kind AS kind, km.source_id AS sourceId, m.distance AS distance
       FROM (
         SELECT rowid, distance FROM vec_knowledge
         WHERE embedding MATCH ? AND k = ?
         ORDER BY distance
       ) m
       JOIN knowledge km ON km.rowid = m.rowid
       ORDER BY m.distance`,
    )
  }

  upsert(records: VectorRecord[]): void {
    const tx = this.#db.transaction((recs: VectorRecord[]) => {
      for (const r of recs) {
        this.#assertDimension(r.embedding)
        const vec = Float32Array.from(r.embedding)
        const existing = this.#selectRowid.get(r.id) as { rowid: number } | undefined
        if (existing) {
          this.#updateMeta.run(r.kind, r.sourceId, r.id)
          this.#deleteVec.run(BigInt(existing.rowid))
          this.#insertVec.run(BigInt(existing.rowid), vec)
        } else {
          const info = this.#insertMeta.run(r.id, r.kind, r.sourceId)
          this.#insertVec.run(BigInt(info.lastInsertRowid), vec)
        }
      }
    })
    tx(records)
  }

  search(embedding: number[], options: SearchOptions): VectorMatch[] {
    this.#assertDimension(embedding)
    return this.#search.all(Float32Array.from(embedding), options.k) as VectorMatch[]
  }

  count(): number {
    return (this.#count.get() as { n: number }).n
  }

  #assertDimension(embedding: number[]): void {
    if (embedding.length !== this.#dimension) {
      throw new Error(
        `SqliteVectorStore: expected embedding of dimension ${this.#dimension}, ` +
          `got ${embedding.length}`,
      )
    }
  }
}
