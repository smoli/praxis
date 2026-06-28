import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Artifact } from '../../shared/artifact.js'
import type { Source } from '../../shared/source.js'
import { ArtifactService } from './artifact-service.js'
import { FileSourceStore } from './file-source-store.js'

function artifact(id: string, over: Partial<Artifact> = {}): Artifact {
  return {
    id,
    sourceId: 's1',
    kind: 'todo',
    text: `todo ${id}`,
    trace: { start: 0, end: 1, quote: 'x' },
    state: 'open',
    createdBy: 'llm',
    ...over,
  }
}

function source(id: string): Source {
  return {
    id,
    kind: 'native',
    originalPath: null,
    markdown: 'x\n',
    contentHash: 'h',
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('ArtifactService', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'praxis-art-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function setup() {
    const sources = new FileSourceStore(join(root, 'workspace'))
    sources.save(source('s1'))
    sources.saveEnrichment('s1', {
      summary: 's',
      topics: ['arch'],
      artifacts: [
        artifact('a1', { kind: 'todo', state: 'open' }),
        artifact('a2', { kind: 'decision', state: 'open' }),
      ],
    })
    sources.save(source('s2'))
    sources.saveEnrichment('s2', {
      summary: 's',
      topics: ['storage'],
      artifacts: [artifact('a3', { sourceId: 's2', kind: 'todo', state: 'done' })],
    })
    return { sources, service: new ArtifactService(sources) }
  }

  it('lists artifacts across sources, filtered by type / status / topic', () => {
    const { service } = setup()
    expect(
      service
        .list()
        .map((a) => a.id)
        .sort(),
    ).toEqual(['a1', 'a2', 'a3'])
    expect(
      service
        .list({ type: 'todo' })
        .map((a) => a.id)
        .sort(),
    ).toEqual(['a1', 'a3'])
    expect(service.list({ status: 'done' }).map((a) => a.id)).toEqual(['a3'])
    expect(
      service
        .list({ topic: 'arch' })
        .map((a) => a.id)
        .sort(),
    ).toEqual(['a1', 'a2'])
  })

  it('gets one artifact by id, or undefined', () => {
    const { service } = setup()
    expect(service.get('a2')).toMatchObject({ id: 'a2', kind: 'decision' })
    expect(service.get('nope')).toBeUndefined()
  })

  it('sets human-owned state and persists it to the source frontmatter', () => {
    const { sources, service } = setup()
    const updated = service.setState('a1', 'done')
    expect(updated.state).toBe('done')
    // Persisted (and only that artifact changed).
    const artifacts = sources.getEnrichment('s1')!.artifacts
    expect(artifacts.find((a) => a.id === 'a1')!.state).toBe('done')
    expect(artifacts.find((a) => a.id === 'a2')!.state).toBe('open')
  })

  it('throws when setting state on an unknown artifact', () => {
    expect(() => setup().service.setState('nope', 'done')).toThrow(/Unknown artifact/)
  })
})
