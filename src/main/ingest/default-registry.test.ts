import { describe, expect, it } from 'vitest'
import { createDefaultExtractorRegistry } from './default-registry.js'

describe('createDefaultExtractorRegistry', () => {
  const reg = createDefaultExtractorRegistry()

  it('registers extractors for the implemented file types', () => {
    expect(reg.extractorFor('a.md')?.id).toBe('plain-text')
    expect(reg.extractorFor('a.markdown')?.id).toBe('plain-text')
    expect(reg.extractorFor('a.txt')?.id).toBe('plain-text')
    expect(reg.extractorFor('a.html')?.id).toBe('html')
    expect(reg.extractorFor('a.htm')?.id).toBe('html')
    expect(reg.extractorFor('a.docx')?.id).toBe('docx')
  })

  it('has no extractor yet for the deferred binary formats', () => {
    expect(reg.extractorFor('a.pdf')).toBeUndefined()
    expect(reg.extractorFor('a.msg')).toBeUndefined()
    expect(reg.extractorFor('a.odt')).toBeUndefined()
  })
})
