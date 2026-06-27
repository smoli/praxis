import type { Embedder } from './types.js'

/**
 * Real embedder backed by transformers.js (ONNX) — the app's intended runtime.
 *
 * `@huggingface/transformers` is intentionally NOT a hard dependency of the spike
 * package: the metric/ranking tests run without it. It is imported lazily so you
 * only need it installed when actually running the benchmark on real data:
 *
 *     npm install @huggingface/transformers
 */
export async function createTransformersEmbedder(modelId: string): Promise<Embedder> {
  // Non-literal specifier keeps the typechecker from resolving an optional dep.
  const specifier = '@huggingface/transformers'
  let pipe: (texts: string[], opts: Record<string, unknown>) => Promise<{ tolist(): number[][] }>
  try {
    const mod: { pipeline: (task: string, model: string) => Promise<typeof pipe> } =
      await import(specifier)
    pipe = await mod.pipeline('feature-extraction', modelId)
  } catch (err) {
    throw new Error(
      `Could not load "${specifier}" / model "${modelId}". ` +
        `Install the runtime first:  npm install ${specifier}\n` +
        `Original error: ${(err as Error).message}`,
    )
  }

  return {
    async embed(texts: string[]): Promise<number[][]> {
      const output = await pipe(texts, { pooling: 'mean', normalize: true })
      return output.tolist()
    },
  }
}
