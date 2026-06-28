// Deterministic chunking: overlapping character windows over the extracted
// Markdown. Chunks are NOT stored (spec §7.2) — they are recomputed here on
// demand and at re-embed, so this must be a pure, stable function of its inputs.

export interface Chunk {
  index: number
  /** Character offset of the chunk start in the Markdown. */
  start: number
  /** Character offset just past the chunk end. */
  end: number
  text: string
}

export interface ChunkOptions {
  /** Window size in characters. */
  size?: number
  /** Overlap between consecutive windows, in characters. */
  overlap?: number
}

const DEFAULT_SIZE = 1000
const DEFAULT_OVERLAP = 200

export function chunk(markdown: string, options: ChunkOptions = {}): Chunk[] {
  const size = options.size ?? DEFAULT_SIZE
  const overlap = options.overlap ?? DEFAULT_OVERLAP
  if (size <= 0) throw new Error('chunk: size must be a positive number')
  if (overlap < 0 || overlap >= size) throw new Error('chunk: overlap must be in [0, size)')

  if (markdown.length === 0) return []

  const stride = size - overlap
  const chunks: Chunk[] = []
  for (let start = 0, index = 0; start < markdown.length; start += stride, index++) {
    const end = Math.min(start + size, markdown.length)
    chunks.push({ index, start, end, text: markdown.slice(start, end) })
    if (end === markdown.length) break
  }
  return chunks
}
