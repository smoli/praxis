import type { Embedder } from '../embedder.js'

/**
 * Deterministic, network-free Embedder for tests. Same text always maps to the
 * same unit vector; different texts generally differ. Not semantically
 * meaningful — just stable and fast, for exercising layers above the seam.
 */
export class FakeEmbedder implements Embedder {
  constructor(readonly dimension = 8) {}

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.#vectorFor(t))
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
