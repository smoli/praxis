import type { PieceIndex } from '../db/piece-index.js'
import { chunk } from '../enrich/chunker.js'
import type { FileSourceStore } from '../workspace/file-source-store.js'

/** Rungs of the expansion ladder (spec §7.3). */
export type ExpandLevel = 'section' | 'summary' | 'source'

export interface Expansion {
  level: ExpandLevel
  sourceId: string
  text: string
}

/**
 * The "expand" half of find-then-expand: widen a piece by LOCATION (not vectors).
 * `section` = the enclosing (recomputed) chunk; `summary` = the source summary;
 * `source` = the full extracted Markdown. The raw original stays reachable too.
 */
export class Expander {
  readonly #pieces: PieceIndex
  readonly #sources: FileSourceStore

  constructor(pieces: PieceIndex, sources: FileSourceStore) {
    this.#pieces = pieces
    this.#sources = sources
  }

  expand(pieceId: string, level: ExpandLevel): Expansion {
    const piece = this.#pieces.get(pieceId)
    if (!piece) throw new Error(`Expander: unknown piece "${pieceId}"`)
    const source = this.#sources.get(piece.sourceId)
    if (!source) throw new Error(`Expander: missing source for piece "${pieceId}"`)

    switch (level) {
      case 'source':
        return { level, sourceId: source.id, text: source.markdown }
      case 'summary':
        return {
          level,
          sourceId: source.id,
          text: this.#sources.getEnrichment(source.id)?.summary ?? '',
        }
      case 'section': {
        const chunks = chunk(source.markdown)
        const enclosing =
          chunks.find((c) => piece.trace.start >= c.start && piece.trace.end <= c.end) ??
          chunks.find((c) => piece.trace.start >= c.start && piece.trace.start < c.end)
        return { level, sourceId: source.id, text: enclosing?.text ?? source.markdown }
      }
    }
  }

  /** The full extracted Markdown of a Source. */
  getSource(sourceId: string): string | undefined {
    return this.#sources.get(sourceId)?.markdown
  }

  /** Path to the Source's raw original (for info lost in extraction). */
  getRaw(sourceId: string): string | undefined {
    return this.#sources.rawPath(sourceId)
  }
}
