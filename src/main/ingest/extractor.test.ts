import { describe, expect, it } from 'vitest'
import { ExtractorRegistry, type Extractor } from './extractor.js'
import { PlainTextExtractor } from './plain-text-extractor.js'

const fake = (id: string, extensions: string[], out: string): Extractor => ({
  id,
  extensions,
  extract: async () => ({ text: out }),
})

describe('ExtractorRegistry', () => {
  it('selects an extractor by file extension, case-insensitively', () => {
    const reg = new ExtractorRegistry().register(fake('f', ['html'], 'x'))
    expect(reg.extractorFor('page.HTML')?.id).toBe('f')
    expect(reg.extractorFor('note.md')).toBeUndefined()
  })

  it('dispatches extract() to the matching extractor, defaulting the method to its id', async () => {
    const reg = new ExtractorRegistry().register(fake('f', ['html'], '# converted'))
    expect(await reg.extract('p.html', Buffer.from('<h1>x</h1>'))).toEqual({
      text: '# converted',
      method: 'f',
    })
  })

  it('throws for an unregistered file type', async () => {
    await expect(new ExtractorRegistry().extract('mystery.xyz', Buffer.from(''))).rejects.toThrow(
      /No extractor/,
    )
  })

  it('last registration wins for a shared extension', () => {
    const reg = new ExtractorRegistry()
      .register(fake('a', ['md'], 'a'))
      .register(fake('b', ['md'], 'b'))
    expect(reg.extractorFor('x.md')?.id).toBe('b')
  })

  it('treats a dotless or trailing-dot name as having no extension', () => {
    const reg = new ExtractorRegistry().register(new PlainTextExtractor())
    expect(reg.extractorFor('README')).toBeUndefined()
    expect(reg.extractorFor('weird.')).toBeUndefined()
  })
})

describe('PlainTextExtractor', () => {
  it('passes through text and normalizes CRLF to LF', async () => {
    expect((await new PlainTextExtractor().extract(Buffer.from('# Title\r\nbody\r\n'))).text).toBe(
      '# Title\nbody\n',
    )
  })

  it('handles md, markdown, and txt', () => {
    const reg = new ExtractorRegistry().register(new PlainTextExtractor())
    for (const f of ['a.md', 'b.markdown', 'c.txt']) {
      expect(reg.extractorFor(f)?.id).toBe('plain-text')
    }
  })
})
