import type { Trace } from '../../shared/trace.js'

/**
 * Locate a verbatim `quote` within the source Markdown and return its Trace, or
 * null if it isn't present. This is what enforces "grounded": the LLM must quote
 * the source exactly, and anything it can't be matched against is dropped (never
 * synthesized — spec §7.4 / §7.7). Returns the FIRST occurrence; resilient
 * anchoring for repeats/edits is Phase 5.
 */
export function locateSpan(markdown: string, quote: string): Trace | null {
  if (quote.length === 0) return null
  const start = markdown.indexOf(quote)
  if (start < 0) return null
  return { start, end: start + quote.length, quote }
}

/** Whether a verbatim quote can be located in the source. */
export function isGrounded(markdown: string, quote: string): boolean {
  return locateSpan(markdown, quote) !== null
}
