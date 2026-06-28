import { describe, expect, it } from 'vitest'
import { HtmlExtractor } from './html-extractor.js'

describe('HtmlExtractor', () => {
  const ex = new HtmlExtractor()

  it('converts headings, paragraphs, and links to Markdown', async () => {
    const { text: md } = await ex.extract(
      Buffer.from('<h1>Title</h1><p>Hello <a href="https://x.test">link</a></p>'),
    )
    expect(md).toContain('# Title')
    expect(md).toContain('[link](https://x.test)')
  })

  it('converts unordered lists with the dash marker', async () => {
    const { text: md } = await ex.extract(Buffer.from('<ul><li>one</li><li>two</li></ul>'))
    expect(md).toMatch(/-\s+one/)
    expect(md).toMatch(/-\s+two/)
  })
})
