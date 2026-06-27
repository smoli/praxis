import { describe, expect, it } from 'vitest'
import { classifySlice } from './slices.js'
import type { Lang, Query } from './types.js'

const langs = new Map<string, Lang>([
  ['en1', 'en'],
  ['en2', 'en'],
  ['de1', 'de'],
])

function query(lang: Lang, relevant: string[]): Query {
  return { id: 'q', lang, text: 't', relevant }
}

describe('classifySlice', () => {
  it('is the query language when all relevant passages share it', () => {
    expect(classifySlice(query('en', ['en1', 'en2']), langs)).toBe('en')
    expect(classifySlice(query('de', ['de1']), langs)).toBe('de')
  })

  it("is 'cross' when any relevant passage is in another language", () => {
    expect(classifySlice(query('de', ['en1']), langs)).toBe('cross')
    expect(classifySlice(query('en', ['en1', 'de1']), langs)).toBe('cross')
  })

  it('ignores unknown passage ids rather than misclassifying', () => {
    expect(classifySlice(query('en', ['missing']), langs)).toBe('en')
  })
})
