import type { Artifact, ArtifactKind, ArtifactState } from '../../shared/artifact.js'
import type { FileSourceStore } from './file-source-store.js'

export interface ArtifactFilter {
  type?: ArtifactKind
  status?: ArtifactState
  /** Restrict to artifacts whose Source is tagged with this topic. */
  topic?: string
}

/**
 * Query + human-owned-state mutation over derived artifacts. The truth is each
 * Source's `extracted.md` frontmatter; this scans/updates it (the Workspace is
 * the source of truth — a SQLite projection can come later if scale demands).
 */
export class ArtifactService {
  readonly #sources: FileSourceStore

  constructor(sources: FileSourceStore) {
    this.#sources = sources
  }

  list(filter: ArtifactFilter = {}): Artifact[] {
    const out: Artifact[] = []
    for (const sourceId of this.#sources.allSourceIds()) {
      const enrichment = this.#sources.getEnrichment(sourceId)
      if (!enrichment) continue
      if (filter.topic !== undefined && !enrichment.topics.includes(filter.topic)) continue
      for (const artifact of enrichment.artifacts) {
        if (filter.type !== undefined && artifact.kind !== filter.type) continue
        if (filter.status !== undefined && artifact.state !== filter.status) continue
        out.push(artifact)
      }
    }
    return out
  }

  get(artifactId: string): Artifact | undefined {
    for (const sourceId of this.#sources.allSourceIds()) {
      const found = this.#sources
        .getEnrichment(sourceId)
        ?.artifacts.find((a) => a.id === artifactId)
      if (found) return found
    }
    return undefined
  }

  /** Set an artifact's human-owned lifecycle state (todo done, question answered, …). */
  setState(artifactId: string, state: ArtifactState): Artifact {
    for (const sourceId of this.#sources.allSourceIds()) {
      const enrichment = this.#sources.getEnrichment(sourceId)
      if (!enrichment) continue
      const index = enrichment.artifacts.findIndex((a) => a.id === artifactId)
      if (index < 0) continue
      const updated: Artifact = { ...enrichment.artifacts[index]!, state }
      const artifacts = [...enrichment.artifacts]
      artifacts[index] = updated
      this.#sources.saveEnrichment(sourceId, { ...enrichment, artifacts })
      return updated
    }
    throw new Error(`Unknown artifact "${artifactId}"`)
  }
}
