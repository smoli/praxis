// Guards that stop a misleading verdict from being read off a too-small eval set.

/**
 * Recall@k only discriminates between models when the corpus is meaningfully
 * larger than k. Below this multiple of k, Recall@k saturates and stops telling
 * models apart, so prefer Recall@1/@3 + MRR and grow the corpus.
 */
export const DISCRIMINATION_FACTOR = 5

/**
 * Returns a warning when the corpus is too small for Recall@k to discriminate:
 * - `<= k`: Recall@k is *trivially* 1.0 for any model (every item fits in top k).
 * - `< DISCRIMINATION_FACTOR * k`: *weakly* discriminating — it saturates easily.
 * Otherwise null.
 */
export function recallDiscriminationWarning(passageCount: number, k: number): string | null {
  if (passageCount <= k) {
    return (
      `Recall@${k} is non-discriminating: only ${passageCount} passages (<= ${k}), ` +
      `so every relevant item fits in the top ${k} and Recall@${k}=1.0 regardless of ` +
      `model. Grow the corpus well beyond ${k} before trusting the recall verdict.`
    )
  }
  if (passageCount < DISCRIMINATION_FACTOR * k) {
    return (
      `Recall@${k} is weakly discriminating: ${passageCount} passages is under ` +
      `${DISCRIMINATION_FACTOR}x k (${DISCRIMINATION_FACTOR * k}), so it saturates easily. ` +
      `Lean on Recall@1/@3 and MRR here, and grow the corpus to >= ${DISCRIMINATION_FACTOR * k} ` +
      `(ideally with hard distractors) for a real recall verdict.`
    )
  }
  return null
}
