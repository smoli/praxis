import { describe, expect, it } from 'vitest'
import { recallDiscriminationWarning } from './warnings.js'

describe('recallDiscriminationWarning', () => {
  it('warns when the corpus is no larger than k (recall is trivially 1.0)', () => {
    expect(recallDiscriminationWarning(6, 10)).toMatch(/non-discriminating/)
  })

  it('warns at the boundary where passageCount equals k', () => {
    expect(recallDiscriminationWarning(10, 10)).toMatch(/non-discriminating/)
  })

  it('is silent when the corpus is comfortably larger than k', () => {
    expect(recallDiscriminationWarning(100, 10)).toBeNull()
  })
})
