# Phase 5 — Re-anchoring & human-owned state

Goal: make re-ingestion/re-enrichment **safe** (spec §11 Q2, §12). Two mechanics:
resilient anchors that survive edits, and preserving human-owned state across
re-enrichment (a done todo stays done; hand-created artifacts aren't lost).

## Steps

- [x] **Resilient anchor**: `buildAnchor` (quote + prefix/suffix context) +
      `reanchor` (exact / context-disambiguated, with a confidence; null only if
      the quote is gone; follows the span across inserted text). Deterministic — TDD.
- [x] **State preservation**: `preserveArtifactState(previous, fresh)` carries
      human-owned `state` + stable id onto re-enriched artifacts (match by
      kind+quote) and keeps hand-created artifacts the LLM didn't regenerate — TDD.
- [x] Wire into `EnrichmentPipeline`: re-enrich preserves artifact state.
- [x] Invariant test: mark a decision superseded → re-enrich → still superseded,
      same id (§12).

## Notes / deferred

- Pieces don't need re-anchoring on re-enrich — they're regenerated and re-grounded
  against the new Markdown. Re-anchoring matters for **human-owned** things that
  aren't regenerated.
- v1 matches artifacts by exact (kind, quote); using `reanchor` to match across
  edited quotes (and a needs-review surface for low confidence) is a refinement.
- Human-**removed** relationships never recreated (§12) — needs a tombstone record;
  deferred.

## Conclusion summary

**Phase 5 core done.** Re-ingestion is now safe for human-owned state: the §12
invariant (a human-set state survives re-enrichment, with a stable id) is enforced
and tested, and hand-created artifacts are preserved. The resilient-anchor
primitive (`buildAnchor`/`reanchor`) exists and is tested.

**Decisions:** artifact identity across re-enrich is matched by (kind, quote);
matches keep the prior id/state/createdBy and take fresh text. Pieces don't need
re-anchoring — they're regenerated and re-grounded against the new Markdown.

**Things to flag (deferred):**

- `reanchor` is built and tested but **not yet wired** into artifact matching for
  _edited_ quotes (v1 matches exact quote); plus a **needs-review** surface for
  low-confidence anchors.
- **Human-removed relationships** are not yet tombstoned, so re-enrich can recreate
  a removed edge (§12) — needs a removal record.
