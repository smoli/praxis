import { describe, expect, it } from 'vitest'
import { FakeLLMClient } from '../../shared/fakes/fake-llm-client.js'
import { Enricher, parseJsonResponse } from './enrichment.js'

const markdown =
  'We decided to use Postgres for storage.\n\nTODO: pick an ORM.\n\nThe system is local-first.\n'

function enricher(raw: string): Enricher {
  let n = 0
  return new Enricher(new FakeLLMClient(raw), { newId: () => `k${++n}` })
}

describe('Enricher', () => {
  it('extracts grounded pieces, summary, topics, and artifacts', async () => {
    const raw = JSON.stringify({
      summary: 'A local-first storage decision.',
      topics: ['storage'],
      pieces: [
        {
          text: 'The system is local-first.',
          quote: 'The system is local-first.',
          topics: ['arch'],
        },
      ],
      artifacts: [
        {
          kind: 'decision',
          text: 'Use Postgres',
          quote: 'We decided to use Postgres for storage.',
        },
        { kind: 'todo', text: 'Pick an ORM', quote: 'TODO: pick an ORM.' },
      ],
    })
    const result = await enricher(raw).enrich({ id: 'src1', markdown })

    expect(result.summary).toBe('A local-first storage decision.')
    expect(result.topics).toEqual(['storage'])
    expect(result.pieces).toHaveLength(1)
    expect(result.pieces[0]).toMatchObject({
      id: 'k1',
      sourceId: 'src1',
      text: 'The system is local-first.',
      topics: ['arch'],
    })
    // The trace indexes back to the exact span.
    const t = result.pieces[0]!.trace
    expect(markdown.slice(t.start, t.end)).toBe('The system is local-first.')
    expect(result.artifacts.map((a) => a.kind)).toEqual(['decision', 'todo'])
    expect(result.artifacts[0]).toMatchObject({ kind: 'decision', state: 'open', createdBy: 'llm' })
  })

  it('drops an ungrounded decision — a decision without a locatable span is never persisted', async () => {
    const raw = JSON.stringify({
      summary: 's',
      pieces: [],
      artifacts: [{ kind: 'decision', text: 'Use MySQL', quote: 'We decided to use MySQL.' }],
    })
    expect((await enricher(raw).enrich({ id: 'src1', markdown })).artifacts).toEqual([])
  })

  it('drops ungrounded (hallucinated) pieces but keeps grounded ones', async () => {
    const raw = JSON.stringify({
      summary: 's',
      pieces: [
        { text: 'real', quote: 'use Postgres', topics: [] },
        { text: 'hallucinated', quote: 'use Cassandra', topics: [] },
      ],
      artifacts: [],
    })
    const result = await enricher(raw).enrich({ id: 'src1', markdown })
    expect(result.pieces.map((p) => p.text)).toEqual(['real'])
  })

  it('tolerates a JSON response wrapped in code fences', async () => {
    const raw = '```json\n' + JSON.stringify({ summary: 'ok' }) + '\n```'
    expect((await enricher(raw).enrich({ id: 'src1', markdown })).summary).toBe('ok')
  })

  it('creates a relationship only when both ends are grounded in the source', async () => {
    const md = 'We will use Postgres.\n\nThis replaces the earlier plan to use MySQL.\n'
    const raw = JSON.stringify({
      summary: 's',
      relationships: [
        // both ends quoted verbatim -> kept
        {
          type: 'supersedes',
          fromQuote: 'We will use Postgres.',
          toQuote: 'earlier plan to use MySQL',
        },
        // "to" end not in the text -> dropped
        { type: 'supersedes', fromQuote: 'We will use Postgres.', toQuote: 'use MongoDB' },
      ],
    })
    let n = 0
    const result = await new Enricher(new FakeLLMClient(raw), { newId: () => `r${++n}` }).enrich({
      id: 'src1',
      markdown: md,
    })
    expect(result.relationships).toHaveLength(1)
    expect(result.relationships[0]).toMatchObject({ type: 'supersedes', createdBy: 'llm' })
    expect(
      md.slice(result.relationships[0]!.from.trace.start, result.relationships[0]!.from.trace.end),
    ).toBe('We will use Postgres.')
  })

  it('rejects malformed JSON', async () => {
    await expect(enricher('not json').enrich({ id: 'src1', markdown })).rejects.toThrow(
      /valid JSON/,
    )
  })

  it('rejects a response missing required fields (Zod)', async () => {
    const raw = JSON.stringify({ topics: [], pieces: [], artifacts: [] }) // no summary
    await expect(enricher(raw).enrich({ id: 'src1', markdown })).rejects.toThrow()
  })
})

describe('parseJsonResponse', () => {
  it('parses bare and fenced JSON', () => {
    expect(parseJsonResponse('{"a":1}')).toEqual({ a: 1 })
    expect(parseJsonResponse('```json\n{"a":2}\n```')).toEqual({ a: 2 })
  })
})
