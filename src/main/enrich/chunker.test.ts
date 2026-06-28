import { describe, expect, it } from 'vitest'
import { chunk } from './chunker.js'

describe('chunk', () => {
  it('returns a single chunk covering text shorter than the window', () => {
    const chunks = chunk('# short', { size: 1000, overlap: 200 })
    expect(chunks).toEqual([{ index: 0, start: 0, end: 7, text: '# short' }])
  })

  it('produces overlapping windows that exactly cover the text', () => {
    const text = 'x'.repeat(2500)
    const chunks = chunk(text, { size: 1000, overlap: 200 })
    expect(chunks.map((c) => [c.start, c.end])).toEqual([
      [0, 1000],
      [800, 1800],
      [1600, 2500],
    ])
    // Consecutive windows share exactly `overlap` characters.
    expect(chunks[0]!.text.slice(800)).toBe(chunks[1]!.text.slice(0, 200))
    // Every character is covered; offsets index back into the source.
    expect(text.slice(chunks[1]!.start, chunks[1]!.end)).toBe(chunks[1]!.text)
  })

  it('is deterministic — same input, same output', () => {
    const text = 'abc '.repeat(500)
    expect(chunk(text, { size: 300, overlap: 50 })).toEqual(chunk(text, { size: 300, overlap: 50 }))
  })

  it('returns no chunks for empty input', () => {
    expect(chunk('', { size: 100, overlap: 10 })).toEqual([])
  })

  it('rejects invalid size/overlap', () => {
    expect(() => chunk('x', { size: 0 })).toThrow(/size/)
    expect(() => chunk('x', { size: 100, overlap: 100 })).toThrow(/overlap/)
    expect(() => chunk('x', { size: 100, overlap: -1 })).toThrow(/overlap/)
  })
})
