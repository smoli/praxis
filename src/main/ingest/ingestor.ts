import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { Source } from '../../shared/source.js'
import {
  ensureTrailingNewline,
  FileSourceStore,
  sourceIdForPath,
} from '../workspace/file-source-store.js'
import type { ExtractorRegistry } from './extractor.js'

export interface IngestorDeps {
  /** Clock (epoch ms) — inject a fixed value in tests. */
  now?: () => number
  /** New id for Native sources — inject a deterministic generator in tests. */
  newId?: () => string
}

/**
 * Brings a Source into the Workspace as Markdown files — deterministically, with
 * no LLM (enrichment is Phase 3). Import reads + extracts a file (id derived from
 * its path, so re-ingest is stable); Native takes authored Markdown directly.
 * Re-ingesting unchanged content is a no-op (content-hash gate).
 */
export class Ingestor {
  readonly #store: FileSourceStore
  readonly #registry: ExtractorRegistry
  readonly #now: () => number
  readonly #newId: () => string

  constructor(store: FileSourceStore, registry: ExtractorRegistry, deps: IngestorDeps = {}) {
    this.#store = store
    this.#registry = registry
    this.#now = deps.now ?? (() => Date.now())
    this.#newId = deps.newId ?? (() => crypto.randomUUID())
  }

  /** Import: read a file, deterministically extract it to Markdown, persist it. */
  async ingestFile(filePath: string): Promise<Source> {
    const content = await readFile(filePath)
    const markdown = ensureTrailingNewline(
      await this.#registry.extract(basename(filePath), content),
    )
    const id = sourceIdForPath(filePath)
    const contentHash = hashContent(markdown)

    const existing = this.#store.get(id)
    // Content-hash gate: unchanged re-ingestion is a no-op.
    if (existing && existing.contentHash === contentHash) return existing

    this.#store.saveOriginal(id, basename(filePath), content)
    const now = this.#now()
    const source: Source = existing
      ? { ...existing, markdown, contentHash, updatedAt: now }
      : {
          id,
          kind: 'import',
          originalPath: filePath,
          markdown,
          contentHash,
          createdAt: now,
          updatedAt: now,
        }
    this.#store.save(source)
    return source
  }

  /** Native: persist Markdown authored in the app (no extraction). */
  ingestNative(markdown: string, options: { originalPath?: string | null } = {}): Source {
    const now = this.#now()
    const body = ensureTrailingNewline(markdown)
    const source: Source = {
      id: this.#newId(),
      kind: 'native',
      originalPath: options.originalPath ?? null,
      markdown: body,
      contentHash: hashContent(body),
      createdAt: now,
      updatedAt: now,
    }
    this.#store.save(source)
    return source
  }
}

function hashContent(markdown: string): string {
  return createHash('sha256').update(markdown, 'utf8').digest('hex')
}
