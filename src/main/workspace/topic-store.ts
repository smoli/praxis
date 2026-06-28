import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The canonical set of Topics (workspace-level `topics.json`). The LLM proposes
 * free-text topic labels; `resolve` matches each to an existing Topic
 * (case/whitespace-insensitive) or **mints** a new one — so "Architecture" and
 * "architecture" across documents converge to one Topic.
 */
export class TopicStore {
  readonly #path: string
  readonly #byKey = new Map<string, string>() // normalized key -> canonical display name

  constructor(root: string) {
    mkdirSync(root, { recursive: true })
    this.#path = join(root, 'topics.json')
    if (existsSync(this.#path)) {
      for (const name of JSON.parse(readFileSync(this.#path, 'utf8')) as string[]) {
        this.#byKey.set(normalize(name), name)
      }
    }
  }

  /** All canonical Topic names. */
  all(): string[] {
    return [...this.#byKey.values()]
  }

  /** Canonicalize labels (match or mint), persisting new Topics. Deduped, ordered. */
  resolve(labels: string[]): string[] {
    const out: string[] = []
    const seen = new Set<string>()
    let dirty = false
    for (const label of labels) {
      const key = normalize(label)
      if (key.length === 0) continue
      let canonical = this.#byKey.get(key)
      if (!canonical) {
        canonical = label.trim()
        this.#byKey.set(key, canonical)
        dirty = true
      }
      if (!seen.has(canonical)) {
        seen.add(canonical)
        out.push(canonical)
      }
    }
    if (dirty) writeFileSync(this.#path, `${JSON.stringify(this.all(), null, 2)}\n`)
    return out
  }
}

function normalize(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase()
}
