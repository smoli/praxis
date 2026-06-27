import { describe, expect, it } from 'vitest'
import { DISCRIMINATION_FACTOR, recallDiscriminationWarning } from './warnings.js'

describe('recallDiscriminationWarning', () => {
  it('flags it non-discriminating when the corpus is no larger than k (trivially 1.0)', () => {
    expect(recallDiscriminationWarning(6, 10)).toMatch(/non-discriminating/)
    expect(recallDiscriminationWarning(10, 10)).toMatch(/non-discriminating/)
  })

  it('flags it weakly discriminating between k and DISCRIMINATION_FACTOR * k', () => {
    expect(recallDiscriminationWarning(20, 10)).toMatch(/weakly discriminating/)
    expect(recallDiscriminationWarning(DISCRIMINATION_FACTOR * 10 - 1, 10)).toMatch(/weakly/)
  })

  it('is silent once the corpus reaches DISCRIMINATION_FACTOR * k', () => {
    expect(recallDiscriminationWarning(DISCRIMINATION_FACTOR * 10, 10)).toBeNull()
    expect(recallDiscriminationWarning(100, 10)).toBeNull()
  })
})
