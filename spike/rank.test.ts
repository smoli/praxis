import { describe, expect, it } from 'vitest'
import { rankBySimilarity } from './rank.js'
import { cosineSimilarity } from './vectors.js'

describe('cosineSimilarity', () => {
  it('is 1 for identical direction, 0 for orthogonal, -1 for opposite', () => {
    expect(cosineSimilarity([1, 0], [2, 0])).toBeCloseTo(1)
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0)
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1)
  })

  it('returns 0 when a vector is all zeros (no direction)', () => {
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0)
  })

  it('throws on dimension mismatch', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(/dimension mismatch/)
  })
})

describe('rankBySimilarity', () => {
  const passages = [
    { id: 'far', vector: [0, 1] },
    { id: 'near', vector: [1, 0.1] },
    { id: 'mid', vector: [1, 1] },
  ]

  it('orders passages by closeness to the query', () => {
    expect(rankBySimilarity([1, 0], passages)).toEqual(['near', 'mid', 'far'])
  })

  it('breaks ties by original order for determinism', () => {
    const tied = [
      { id: 'a', vector: [1, 0] },
      { id: 'b', vector: [1, 0] },
    ]
    expect(rankBySimilarity([1, 0], tied)).toEqual(['a', 'b'])
  })

  it('handles an empty passage list', () => {
    expect(rankBySimilarity([1, 0], [])).toEqual([])
  })
})
