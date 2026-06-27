// Guards that stop a misleading verdict from being read off a too-small eval set.

/**
 * Recall@k can only discriminate between models when the corpus is meaningfully
 * larger than k. With `passageCount <= k`, every relevant passage fits in the
 * top k by construction, so Recall@k == 1.0 for *any* model and tells you nothing.
 * Returns a warning string in that case, else null.
 */
export function recallDiscriminationWarning(passageCount: number, k: number): string | null {
  if (passageCount <= k) {
    return (
      `Recall@${k} is non-discriminating: only ${passageCount} passages (<= ${k}), ` +
      `so every relevant item fits in the top ${k} and Recall@${k}=1.0 regardless of ` +
      `model. Grow the corpus well beyond ${k} before trusting the recall verdict.`
    )
  }
  return null
}
