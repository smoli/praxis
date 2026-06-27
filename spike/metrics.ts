// Pure retrieval-quality metrics. No I/O, no model — fully unit-testable.

/**
 * Recall@k: fraction of the relevant items that appear in the top-k ranked ids.
 * Duplicates in `ranked` are counted once. `k <= 0` yields 0.
 */
export function recallAtK(ranked: string[], relevant: Set<string>, k: number): number {
  if (relevant.size === 0) {
    throw new Error('recallAtK: relevant set must be non-empty')
  }
  if (k <= 0) return 0
  const seen = new Set<string>()
  let hits = 0
  for (const id of ranked.slice(0, k)) {
    if (relevant.has(id) && !seen.has(id)) {
      seen.add(id)
      hits++
    }
  }
  return hits / relevant.size
}

/**
 * Reciprocal rank: 1 / (1-based position of the first relevant id), else 0.
 */
export function reciprocalRank(ranked: string[], relevant: Set<string>): number {
  for (let i = 0; i < ranked.length; i++) {
    if (relevant.has(ranked[i]!)) return 1 / (i + 1)
  }
  return 0
}

/** Arithmetic mean; empty input yields 0. */
export function mean(xs: number[]): number {
  if (xs.length === 0) return 0
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

/**
 * Percentile via the nearest-rank method. `p` is in [0, 100].
 * Empty input yields 0; p<=0 is the min, p>=100 is the max.
 */
export function percentile(xs: number[], p: number): number {
  if (xs.length === 0) return 0
  const sorted = [...xs].sort((a, b) => a - b)
  if (p <= 0) return sorted[0]!
  if (p >= 100) return sorted[sorted.length - 1]!
  const rank = Math.ceil((p / 100) * sorted.length)
  return sorted[rank - 1]!
}
