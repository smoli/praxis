import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { Source, SourceStore } from '../db/source-store.js'
import type { ExtractorRegistry } from './extractor.js'

export interface IngestorDeps {
  /** Clock (epoch ms) — inject a fixed value in tests. */
  now?: () => number
  /** New Source id — inject a deterministic generator in tests. */
  newId?: () => string
}

/**
 * Brings a Source into the system as Markdown — deterministically, with no LLM
 * (enrichment is Phase 3). Import reads + extracts a file; Native takes authored
 * Markdown directly. Re-ingesting unchanged content is a no-op (content-hash gate).
 */
export class Ingestor {
  readonly #store: SourceStore
  readonly #registry: ExtractorRegistry
  readonly #now: () => number
  readonly #newId: () => string

  constructor(store: SourceStore, registry: ExtractorRegistry, deps: IngestorDeps = {}) {
    this.#store = store
    this.#registry = registry
    this.#now = deps.now ?? (() => Date.now())
    this.#newId = deps.newId ?? (() => crypto.randomUUID())
  }

  /** Import: read a file, deterministically extract it to Markdown, persist it. */
  async ingestFile(filePath: string): Promise<Source> {
    const content = await readFile(filePath)
    const markdown = await this.#registry.extract(basename(filePath), content)
    return this.#persist('import', filePath, markdown)
  }

  /** Native: persist Markdown authored in the app (no extraction). */
  ingestNative(markdown: string, options: { originalPath?: string | null } = {}): Source {
    return this.#persist('native', options.originalPath ?? null, markdown)
  }

  #persist(kind: Source['kind'], originalPath: string | null, markdown: string): Source {
    const contentHash = hashContent(markdown)

    const existing = originalPath ? this.#store.findByPath(originalPath) : undefined
    if (existing) {
      // Content-hash gate: unchanged re-ingestion is a no-op.
      if (existing.contentHash === contentHash) return existing
      const updated: Source = { ...existing, kind, markdown, contentHash, updatedAt: this.#now() }
      this.#store.update(updated)
      return updated
    }

    const ts = this.#now()
    const source: Source = {
      id: this.#newId(),
      kind,
      originalPath,
      markdown,
      contentHash,
      createdAt: ts,
      updatedAt: ts,
    }
    this.#store.create(source)
    return source
  }
}

function hashContent(markdown: string): string {
  return createHash('sha256').update(markdown, 'utf8').digest('hex')
}
