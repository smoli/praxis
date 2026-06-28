import type { Embedder } from '../embedder.js'

/**
 * Deterministic, network-free Embedder for tests. Same text always maps to the
 * same unit vector (passages and queries alike, so a query equal to a passage
 * matches it exactly). Not semantically meaningful — just stable and fast.
 */
export class FakeEmbedder implements Embedder {
  constructor(readonly dimension = 8) {}

  async embedPassages(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.#vectorFor(t))
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.#vectorFor(text)
  }

  #vectorFor(text: string): number[] {
    const v = new Array<number>(this.dimension).fill(0)
    for (let i = 0; i < text.length; i++) {
      v[i % this.dimension]! += text.charCodeAt(i)
    }
    const norm = Math.hypot(...v) || 1
    return v.map((x) => x / norm)
  }
}
