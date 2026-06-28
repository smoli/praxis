import type Database from 'better-sqlite3'
import type { Piece } from '../../shared/piece.js'

interface PieceRow {
  id: string
  source_id: string
  text: string
  trace_start: number
  trace_end: number
  trace_quote: string
}

/**
 * Index projection of atomic pieces (rebuilt from the Workspace). Holds piece
 * metadata + trace and topic membership so retrieval can enrich KNN hits and
 * scope by topic without touching the files.
 */
export class PieceIndex {
  readonly #db: Database.Database
  readonly #insertPiece: Database.Statement
  readonly #insertTopic: Database.Statement
  readonly #deleteTopicsForSource: Database.Statement
  readonly #deletePiecesForSource: Database.Statement
  readonly #getPiece: Database.Statement
  readonly #getTopics: Database.Statement
  readonly #idsByTopic: Database.Statement
  readonly #count: Database.Statement

  constructor(db: Database.Database) {
    this.#db = db
    this.#insertPiece = db.prepare(
      `INSERT INTO pieces (id, source_id, text, trace_start, trace_end, trace_quote)
       VALUES (@id, @sourceId, @text, @start, @end, @quote)`,
    )
    this.#insertTopic = db.prepare('INSERT INTO piece_topics (piece_id, topic) VALUES (?, ?)')
    this.#deleteTopicsForSource = db.prepare(
      'DELETE FROM piece_topics WHERE piece_id IN (SELECT id FROM pieces WHERE source_id = ?)',
    )
    this.#deletePiecesForSource = db.prepare('DELETE FROM pieces WHERE source_id = ?')
    this.#getPiece = db.prepare('SELECT * FROM pieces WHERE id = ?')
    this.#getTopics = db.prepare('SELECT topic FROM piece_topics WHERE piece_id = ? ORDER BY topic')
    this.#idsByTopic = db.prepare(
      'SELECT piece_id FROM piece_topics WHERE topic = ? ORDER BY piece_id',
    )
    this.#count = db.prepare('SELECT COUNT(*) AS n FROM pieces')
  }

  /** Replace all pieces of a Source (idempotent re-index). */
  replaceSourcePieces(sourceId: string, pieces: Piece[]): void {
    const tx = this.#db.transaction((items: Piece[]) => {
      this.#deleteTopicsForSource.run(sourceId)
      this.#deletePiecesForSource.run(sourceId)
      for (const p of items) {
        this.#insertPiece.run({
          id: p.id,
          sourceId: p.sourceId,
          text: p.text,
          start: p.trace.start,
          end: p.trace.end,
          quote: p.trace.quote,
        })
        for (const topic of p.topics) this.#insertTopic.run(p.id, topic)
      }
    })
    tx(pieces)
  }

  get(id: string): Piece | undefined {
    const row = this.#getPiece.get(id) as PieceRow | undefined
    if (!row) return undefined
    const topics = (this.#getTopics.all(id) as { topic: string }[]).map((r) => r.topic)
    return {
      id: row.id,
      sourceId: row.source_id,
      text: row.text,
      trace: { start: row.trace_start, end: row.trace_end, quote: row.trace_quote },
      topics,
    }
  }

  /** All pieces tagged with a topic (for browsing). */
  byTopic(topic: string): Piece[] {
    const ids = (this.#idsByTopic.all(topic) as { piece_id: string }[]).map((r) => r.piece_id)
    return ids.map((id) => this.get(id)).filter((p): p is Piece => p !== undefined)
  }

  count(): number {
    return (this.#count.get() as { n: number }).n
  }
}
