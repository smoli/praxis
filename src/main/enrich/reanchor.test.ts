import { describe, expect, it } from 'vitest'
import { buildAnchor, reanchor } from './reanchor.js'

describe('reanchor', () => {
  const md = 'alpha BRAVO charlie'
  const anchor = buildAnchor(md, 6, 11) // "BRAVO"

  it('finds the span unchanged, with full confidence', () => {
    expect(reanchor(md, anchor, 6)).toEqual({ start: 6, end: 11, confidence: 1 })
  })

  it('follows the span when text is inserted before it (offsets shift)', () => {
    const edited = `XX ${md}` // "BRAVO" now at 9
    const result = reanchor(edited, anchor, 6)
    expect(result).toMatchObject({ start: 9, end: 14, confidence: 1 })
  })

  it('disambiguates duplicate quotes by surrounding context', () => {
    const dup = 'see BRAVO here and BRAVO there'
    const a = buildAnchor(dup, 4, 9) // the first BRAVO (prefix "see ")
    expect(reanchor(dup, a)).toMatchObject({ start: 4, confidence: 1 })
  })

  it('returns lower confidence when the quote survives but context changed', () => {
    const edited = 'totally different surroundings BRAVO and more'
    const result = reanchor(edited, anchor)
    expect(result).not.toBeNull()
    expect(result!.confidence).toBe(0.5)
  })

  it('returns null when the quote is gone entirely', () => {
    expect(reanchor('alpha DELTA charlie', anchor)).toBeNull()
  })
})
