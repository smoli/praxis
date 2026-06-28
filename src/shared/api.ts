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

export interface PraxisApi {
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  expand(pieceId: string, level: ExpandLevel): Promise<Expansion>
  getSource(sourceId: string): Promise<string>
  listTopics(): Promise<string[]>
}
