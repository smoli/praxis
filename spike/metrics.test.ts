import { describe, expect, it } from 'vitest'
import { mean, percentile, recallAtK, reciprocalRank } from './metrics.js'

describe('recallAtK', () => {
  it('returns the fraction of relevant items found in the top k', () => {
    const ranked = ['a', 'b', 'c', 'd']
    expect(recallAtK(ranked, new Set(['a', 'c']), 3)).toBe(1) // both in top 3
    expect(recallAtK(ranked, new Set(['a', 'd']), 2)).toBe(0.5) // only 'a' in top 2
  })

  it('counts each relevant id at most once despite duplicates in the ranking', () => {
    expect(recallAtK(['a', 'a', 'a'], new Set(['a', 'b']), 3)).toBe(0.5)
  })

  it('clamps k larger than the ranking length', () => {
    expect(recallAtK(['a', 'b'], new Set(['a', 'b']), 99)).toBe(1)
  })

  it('returns 0 when no relevant item is in the top k', () => {
    expect(recallAtK(['x', 'y', 'z'], new Set(['a']), 2)).toBe(0)
  })

  // Beyond the happy path:
  it('returns 0 for k <= 0', () => {
    expect(recallAtK(['a'], new Set(['a']), 0)).toBe(0)
    expect(recallAtK(['a'], new Set(['a']), -5)).toBe(0)
  })

  it('throws when the relevant set is empty (undefined recall)', () => {
    expect(() => recallAtK(['a'], new Set(), 5)).toThrow(/non-empty/)
  })

  it('handles an empty ranking', () => {
    expect(recallAtK([], new Set(['a']), 5)).toBe(0)
  })
})

describe('reciprocalRank', () => {
  it('is 1/position of the first relevant hit', () => {
    expect(reciprocalRank(['a', 'b', 'c'], new Set(['b']))).toBe(1 / 2)
    expect(reciprocalRank(['a', 'b', 'c'], new Set(['a']))).toBe(1)
  })

  it('is 0 when nothing relevant is ranked', () => {
    expect(reciprocalRank(['a', 'b'], new Set(['z']))).toBe(0)
    expect(reciprocalRank([], new Set(['z']))).toBe(0)
  })
})

describe('mean', () => {
  it('averages the values', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5)
  })

  it('is 0 for empty input', () => {
    expect(mean([])).toBe(0)
  })
})

describe('percentile', () => {
  it('computes the nearest-rank percentile', () => {
    const xs = [10, 20, 30, 40, 50]
    expect(percentile(xs, 50)).toBe(30)
    expect(percentile(xs, 95)).toBe(50)
  })

  it('is order-independent', () => {
    expect(percentile([50, 10, 40, 20, 30], 50)).toBe(30)
  })

  it('clamps the bounds and handles empty input', () => {
    expect(percentile([5, 1, 9], 0)).toBe(1)
    expect(percentile([5, 1, 9], 100)).toBe(9)
    expect(percentile([], 95)).toBe(0)
  })
})
