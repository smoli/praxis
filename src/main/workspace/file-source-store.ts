import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import matter from 'gray-matter'
import type { Artifact } from '../../shared/artifact.js'
import type { Piece } from '../../shared/piece.js'
import type { Source } from '../../shared/source.js'

/** Document-level enrichment stored in `extracted.md` frontmatter. */
export interface SourceEnrichment {
  summary: string
  topics: string[]
  artifacts: Artifact[]
}

/**
 * The file-based **source of truth** for Source documents (spec §7.2): each Source
 * is a folder under `<root>/sources/<id>/` containing the raw original and
 * `extracted.md` (the Markdown carrier + YAML frontmatter for the document-level
 * metadata). This is git-trackable; the SQLite Index is a rebuildable projection.
 */
export class FileSourceStore {
  readonly #sourcesDir: string

  constructor(root: string) {
    this.#sourcesDir = join(root, 'sources')
    mkdirSync(this.#sourcesDir, { recursive: true })
  }

  has(id: string): boolean {
    return existsSync(this.#extractedPath(id))
  }

  get(id: string): Source | undefined {
    const path = this.#extractedPath(id)
    if (!existsSync(path)) return undefined
    const { data, content } = matter(readFileSync(path, 'utf8'))
    return {
      id: String(data.id),
      kind: data.kind as Source['kind'],
      originalPath: (data.originalPath as string | null) ?? null,
      markdown: content,
      contentHash: String(data.contentHash),
      createdAt: Number(data.createdAt),
      updatedAt: Number(data.updatedAt),
    }
  }

  /** Write the Source's `extracted.md` (frontmatter + Markdown body). */
  save(source: Source): void {
    mkdirSync(this.#dir(source.id), { recursive: true })
    const frontmatter = {
      id: source.id,
      kind: source.kind,
      originalPath: source.originalPath,
      contentHash: source.contentHash,
      createdAt: source.createdAt,
      updatedAt: source.updatedAt,
    }
    const body = ensureTrailingNewline(source.markdown)
    writeFileSync(this.#extractedPath(source.id), matter.stringify(body, frontmatter))
  }

  /** Persist the raw original alongside the Source (Provenance). */
  saveOriginal(id: string, originalFilename: string, content: Buffer): void {
    mkdirSync(this.#dir(id), { recursive: true })
    writeFileSync(join(this.#dir(id), `original${extension(originalFilename)}`), content)
  }

  /** Absolute path to the retained raw original, or undefined (e.g. Native). */
  rawPath(sourceId: string): string | undefined {
    const dir = this.#dir(sourceId)
    if (!existsSync(dir)) return undefined
    const file = readdirSync(dir).find((f) => f.startsWith('original.'))
    return file ? join(dir, file) : undefined
  }

  /** Write the source's atomic pieces (the machine-owned `pieces.json` sidecar). */
  savePieces(sourceId: string, pieces: Piece[]): void {
    mkdirSync(this.#dir(sourceId), { recursive: true })
    writeFileSync(this.#piecesPath(sourceId), `${JSON.stringify(pieces, null, 2)}\n`)
  }

  getPieces(sourceId: string): Piece[] {
    const path = this.#piecesPath(sourceId)
    if (!existsSync(path)) return []
    return JSON.parse(readFileSync(path, 'utf8')) as Piece[]
  }

  /**
   * Merge document-level enrichment (summary, topics, artifacts) into the Source's
   * `extracted.md` frontmatter, leaving the Markdown body untouched. The Source
   * must already exist (it is ingested first).
   */
  saveEnrichment(sourceId: string, enrichment: SourceEnrichment): void {
    const path = this.#extractedPath(sourceId)
    if (!existsSync(path)) {
      throw new Error(`saveEnrichment: no source "${sourceId}" to enrich`)
    }
    const parsed = matter(readFileSync(path, 'utf8'))
    const data = {
      ...parsed.data,
      summary: enrichment.summary,
      topics: enrichment.topics,
      artifacts: enrichment.artifacts,
    }
    writeFileSync(path, matter.stringify(ensureTrailingNewline(parsed.content), data))
  }

  getEnrichment(sourceId: string): SourceEnrichment | undefined {
    const path = this.#extractedPath(sourceId)
    if (!existsSync(path)) return undefined
    const { data } = matter(readFileSync(path, 'utf8'))
    if (data.summary === undefined) return undefined
    return {
      summary: String(data.summary),
      topics: (data.topics as string[] | undefined) ?? [],
      artifacts: (data.artifacts as Artifact[] | undefined) ?? [],
    }
  }

  count(): number {
    return this.allSourceIds().length
  }

  /** Ids of every Source in the Workspace. */
  allSourceIds(): string[] {
    if (!existsSync(this.#sourcesDir)) return []
    return readdirSync(this.#sourcesDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
  }

  #dir(id: string): string {
    return join(this.#sourcesDir, id)
  }

  #extractedPath(id: string): string {
    return join(this.#dir(id), 'extracted.md')
  }

  #piecesPath(id: string): string {
    return join(this.#dir(id), 'pieces.json')
  }
}

/** Stable, readable Source id for an imported file (so re-ingest finds it). */
export function sourceIdForPath(absolutePath: string): string {
  const stem = basename(absolutePath).replace(/\.[^.]+$/, '')
  const slug = stem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const hash = createHash('sha256').update(absolutePath).digest('hex').slice(0, 8)
  return slug ? `${slug}-${hash}` : `source-${hash}`
}

function extension(filename: string): string {
  const dot = filename.lastIndexOf('.')
  return dot >= 0 ? filename.slice(dot) : ''
}

/**
 * The Markdown carrier's invariant: a non-empty body ends with exactly one
 * newline (Markdown-file convention, and what the frontmatter serializer emits),
 * so what's written and what's read back are identical.
 */
export function ensureTrailingNewline(text: string): string {
  if (text.length === 0 || text.endsWith('\n')) return text
  return `${text}\n`
}
