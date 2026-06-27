import type { SearchOptions, VectorMatch, VectorRecord, VectorStore } from '../vector-store.js'

/** In-memory VectorStore for tests; mirrors SqliteVectorStore's contract. */
export class FakeVectorStore implements VectorStore {
  readonly #records = new Map<string, VectorRecord>()

  upsert(records: VectorRecord[]): void {
    for (const r of records) this.#records.set(r.id, { ...r })
  }

  search(embedding: number[], options: SearchOptions): VectorMatch[] {
    return [...this.#records.values()]
      .map((r) => ({
        id: r.id,
        kind: r.kind,
        sourceId: r.sourceId,
        distance: 1 - cosineSimilarity(embedding, r.embedding),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, options.k)
  }

  count(): number {
    return this.#records.size
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!
    na += a[i]! * a[i]!
    nb += b[i]! * b[i]!
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}
