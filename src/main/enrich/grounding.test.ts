import { describe, expect, it } from 'vitest'
import { isGrounded, locateSpan } from './grounding.js'

const md = 'We decided to use Postgres.\n\nOpen question: which ORM?\n'

describe('locateSpan', () => {
  it('locates a verbatim quote and returns offsets that index back to it', () => {
    const trace = locateSpan(md, 'use Postgres')
    expect(trace).not.toBeNull()
    expect(md.slice(trace!.start, trace!.end)).toBe('use Postgres')
    expect(trace!.quote).toBe('use Postgres')
  })

  it('returns null when the quote is not present verbatim', () => {
    expect(locateSpan(md, 'use MySQL')).toBeNull()
    // Whitespace/case differences are NOT grounded (strict; Phase 5 adds fuzziness).
    expect(locateSpan(md, 'use  Postgres')).toBeNull()
  })

  it('returns the first occurrence when the quote repeats', () => {
    expect(locateSpan('ab ab ab', 'ab')).toMatchObject({ start: 0, end: 2 })
  })

  it('matches across newlines', () => {
    const trace = locateSpan(md, 'Postgres.\n\nOpen question')
    expect(trace).not.toBeNull()
  })

  it('treats an empty quote as ungrounded', () => {
    expect(locateSpan(md, '')).toBeNull()
  })
})

describe('isGrounded', () => {
  it('is true only when the quote is locatable', () => {
    expect(isGrounded(md, 'which ORM?')).toBe(true)
    expect(isGrounded(md, 'which database?')).toBe(false)
  })
})
