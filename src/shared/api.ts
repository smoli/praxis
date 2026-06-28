// The renderer↔main contract, exposed to the renderer as `window.api`. Pure types
// (no runtime), shared by the preload bridge and the Vue app.

export interface SearchHit {
  pieceId: string
  sourceId: string
  text: string
  topics: string[]
  distance: number
}

export type ExpandLevel = 'section' | 'summary' | 'source'

export interface Expansion {
  level: ExpandLevel
  sourceId: string
  text: string
}

export interface SearchOptions {
  k?: number
  topics?: string[]
}

export interface IngestResult {
  path: string
  status: 'ingested' | 'empty' | 'unsupported' | 'error'
  sourceId?: string
  /** Extraction method used (e.g. 'pdf', 'pdf+ocr', 'docx'). */
  method?: string
  /** Atomic pieces produced by enrichment. */
  pieceCount?: number
  /** Topics on the source after enrichment. */
  topicCount?: number
  /** Non-fatal notes (e.g. an OCR fallback, or a scan with no text). */
  warnings?: string[]
  /** Fatal error message (status 'error'). */
  error?: string
}

export interface ChatReply {
  reply: string
  sessionId: string
}

export interface WorkspaceInfo {
  path: string
  name: string
  openedAt: number
}

export interface PraxisApi {
  /** Pick a folder and open it as the workspace (null if cancelled). */
  openWorkspaceDialog(): Promise<WorkspaceInfo | null>
  /** Open a specific (recent) workspace path. */
  openWorkspace(path: string): Promise<WorkspaceInfo>
  recentWorkspaces(): Promise<WorkspaceInfo[]>
  currentWorkspace(): Promise<WorkspaceInfo | null>
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  /** Browse: all pieces tagged with a topic. */
  piecesByTopic(topic: string): Promise<SearchHit[]>
  expand(pieceId: string, level: ExpandLevel): Promise<Expansion>
  getSource(sourceId: string): Promise<string>
  listTopics(): Promise<string[]>
  /** Import + enrich files (drag-drop). */
  ingestPaths(paths: string[]): Promise<IngestResult[]>
  /** Send a chat message to the agent; thread follow-ups with the returned id. */
  chat(message: string, sessionId?: string): Promise<ChatReply>
}
