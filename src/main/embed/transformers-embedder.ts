import type { Embedder } from '../../shared/embedder.js'

type Pipe = (texts: string[], opts: Record<string, unknown>) => Promise<{ tolist(): number[][] }>

export interface TransformersEmbedderOptions {
  /** Hugging Face / Xenova model id. */
  modelId?: string
  /** Vector dimension the model produces. */
  dimension?: number
}

/**
 * The production Embedder: `multilingual-e5-base` (768-dim) via transformers.js
 * (ONNX), with the e5 `passage:` / `query:` prefixes applied here so callers stay
 * model-agnostic (Phase 0 verdict). Not unit-tested — the seam is exercised via
 * FakeEmbedder; this is the real wiring, loaded lazily.
 */
export class TransformersEmbedder implements Embedder {
  readonly dimension: number
  readonly #modelId: string
  #pipe?: Pipe

  constructor(options: TransformersEmbedderOptions = {}) {
    this.#modelId = options.modelId ?? 'Xenova/multilingual-e5-base'
    this.dimension = options.dimension ?? 768
  }

  async embedPassages(texts: string[]): Promise<number[][]> {
    return this.#embed(texts.map((t) => `passage: ${t}`))
  }

  async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.#embed([`query: ${text}`])
    return vector!
  }

  async #embed(inputs: string[]): Promise<number[][]> {
    const pipe = await this.#pipeline()
    const output = await pipe(inputs, { pooling: 'mean', normalize: true })
    return output.tolist()
  }

  async #pipeline(): Promise<Pipe> {
    if (!this.#pipe) {
      // Non-literal specifier keeps the typechecker from resolving the heavy dep.
      const specifier = '@huggingface/transformers'
      const mod: { pipeline: (task: string, model: string) => Promise<Pipe> } = await import(
        specifier
      )
      this.#pipe = await mod.pipeline('feature-extraction', this.#modelId)
    }
    return this.#pipe
  }
}
