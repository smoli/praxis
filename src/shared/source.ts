/** Origin of a Source: an imported file, or content authored in the app. */
export type SourceKind = 'import' | 'native'

/** A Source document in the Provenance layer. */
export interface Source {
  id: string
  kind: SourceKind
  /** Absolute path of the original file; null for Native authoring. */
  originalPath: string | null
  /** The extracted (or authored) Markdown carrier. */
  markdown: string
  /** Content hash of `markdown`, for the re-ingestion no-op gate. */
  contentHash: string
  createdAt: number
  updatedAt: number
}
