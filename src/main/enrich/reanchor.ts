// Resilient anchoring (spec §11 Q2): re-locate a quoted span after the source
// Markdown is edited, using surrounding context rather than brittle raw offsets.

export interface Anchor {
  quote: string
  /** Up to `context` chars immediately before the quote. */
  prefix: string
  /** Up to `context` chars immediately after the quote. */
  suffix: string
}

export interface Reanchored {
  start: number
  end: number
  /** 0.5 (quote found, context changed) … 1.0 (quote + both sides intact). */
  confidence: number
}

const DEFAULT_CONTEXT = 32

/** Build a resilient anchor from a span in the current Markdown. */
export function buildAnchor(
  markdown: string,
  start: number,
  end: number,
  context = DEFAULT_CONTEXT,
): Anchor {
  return {
    quote: markdown.slice(start, end),
    prefix: markdown.slice(Math.max(0, start - context), start),
    suffix: markdown.slice(end, end + context),
  }
}

/**
 * Re-locate an anchor in (possibly edited) Markdown. Tries every occurrence of the
 * quote and scores by surrounding context (and proximity to `hint` as a tiebreak).
 * Returns the best match with a confidence, or null only if the quote is gone
 * entirely — never silently drops; the caller flags low confidence for review.
 */
export function reanchor(markdown: string, anchor: Anchor, hint?: number): Reanchored | null {
  const { quote } = anchor
  if (quote.length === 0) return null

  let best: { index: number; confidence: number; proximity: number } | undefined
  for (let i = markdown.indexOf(quote); i !== -1; i = markdown.indexOf(quote, i + 1)) {
    const confidence = scoreContext(markdown, i, anchor)
    const proximity = hint === undefined ? 0 : 1 / (1 + Math.abs(i - hint))
    if (
      !best ||
      confidence > best.confidence ||
      (confidence === best.confidence && proximity > best.proximity)
    ) {
      best = { index: i, confidence, proximity }
    }
  }
  if (!best) return null
  return { start: best.index, end: best.index + quote.length, confidence: best.confidence }
}

function scoreContext(markdown: string, index: number, anchor: Anchor): number {
  const before = markdown.slice(Math.max(0, index - anchor.prefix.length), index)
  const after = markdown.slice(
    index + anchor.quote.length,
    index + anchor.quote.length + anchor.suffix.length,
  )
  let confidence = 0.5
  if (anchor.prefix.length === 0 || before === anchor.prefix) confidence += 0.25
  if (anchor.suffix.length === 0 || after === anchor.suffix) confidence += 0.25
  return confidence
}
