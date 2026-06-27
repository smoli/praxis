import { cosineSimilarity } from './vectors.js'

export interface Embedded {
  id: string
  vector: number[]
}

/**
 * Rank passage ids by descending cosine similarity to the query vector.
 * Ties keep their original (input) order, so ranking is deterministic.
 */
export function rankBySimilarity(query: number[], passages: Embedded[]): string[] {
  return passages
    .map((p, index) => ({ id: p.id, index, score: cosineSimilarity(query, p.vector) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((p) => p.id)
}
