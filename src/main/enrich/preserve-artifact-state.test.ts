import { describe, expect, it } from 'vitest'
import type { Artifact } from '../../shared/artifact.js'
import { preserveArtifactState } from './preserve-artifact-state.js'

function artifact(over: Partial<Artifact>): Artifact {
  return {
    id: 'x',
    sourceId: 's1',
    kind: 'todo',
    text: 'todo',
    trace: { start: 0, end: 1, quote: 'q' },
    state: 'open',
    createdBy: 'llm',
    ...over,
  }
}

describe('preserveArtifactState', () => {
  it('carries human-owned state and the stable id onto a re-enriched match', () => {
    const previous = [
      artifact({ id: 'old', state: 'done', trace: { start: 0, end: 1, quote: 'q' } }),
    ]
    const fresh = [
      artifact({
        id: 'new',
        state: 'open',
        text: 'todo (reworded)',
        trace: { start: 5, end: 6, quote: 'q' },
      }),
    ]
    const [merged] = preserveArtifactState(previous, fresh)
    expect(merged).toMatchObject({ id: 'old', state: 'done', text: 'todo (reworded)' })
  })

  it('keeps a hand-created artifact the LLM did not regenerate', () => {
    const previous = [
      artifact({ id: 'h1', createdBy: 'human', trace: { start: 0, end: 1, quote: 'note' } }),
    ]
    const merged = preserveArtifactState(previous, [])
    expect(merged.map((a) => a.id)).toEqual(['h1'])
  })

  it('drops a prior LLM artifact the LLM no longer surfaces', () => {
    const previous = [artifact({ id: 'gone', trace: { start: 0, end: 1, quote: 'stale' } })]
    expect(preserveArtifactState(previous, [])).toEqual([])
  })

  it('passes through genuinely new artifacts unchanged', () => {
    const fresh = [artifact({ id: 'fresh', trace: { start: 0, end: 1, quote: 'brand new' } })]
    expect(preserveArtifactState([], fresh)).toEqual(fresh)
  })
})
