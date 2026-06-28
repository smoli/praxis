import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Relationship } from '../../shared/relationship.js'

/**
 * Workspace-level `relationships.json` — the cross-source typed edges (§7.7).
 * Stored above sources because an edge can span them.
 */
export class RelationshipStore {
  readonly #path: string

  constructor(root: string) {
    mkdirSync(root, { recursive: true })
    this.#path = join(root, 'relationships.json')
  }

  all(): Relationship[] {
    if (!existsSync(this.#path)) return []
    return JSON.parse(readFileSync(this.#path, 'utf8')) as Relationship[]
  }

  /**
   * Replace the edges originating from one Source (on re-enrichment), leaving
   * edges from other sources intact. NOTE: preserving human-removed edges across
   * re-enrichment is Phase 5 (§12 invariant) — not yet enforced here.
   */
  setSourceRelationships(sourceId: string, relationships: Relationship[]): void {
    const others = this.all().filter((r) => r.from.sourceId !== sourceId)
    writeFileSync(this.#path, `${JSON.stringify([...others, ...relationships], null, 2)}\n`)
  }
}
