# Phase 3 — LLM-driven enrichment

Goal: per Source, produce atomic pieces, a summary, topic placement, grounded
artifacts + relationships, and embeddings — written into the Workspace
(`pieces.json` + frontmatter) and projected into the SQLite Index. All LLM work
sits behind the `LLMClient` seam (fixtures in tests; never the real CLI/model —
CLAUDE.md determinism).

## Steps

### Deterministic foundations (no LLM)

- [x] **Chunker** — deterministic overlapping windows over `extracted.md`
      (recomputed on demand / at re-embed, never stored)
- [x] **Grounding** — locate a verbatim quote's span in the source (`Trace`); the
      basis for "decisions/relationships are always grounded"

### LLM-driven (behind the `LLMClient` seam, fixture-tested)

- [ ] Zod schemas for the enrichment output (pieces, summary, topics, artifacts,
      relationships)
- [ ] Enrichment prompt(s) + recorded `LLMClient` fixture responses
- [ ] Atomic-piece extraction: Zod-validate, **ground each piece's span**, attach
      topic tags; drop ungrounded
- [ ] Per-source summary
- [ ] Topic placement: match existing topics or mint new (`list_topics` context)
- [ ] Grounded artifacts (todos / decisions / open questions); a decision REQUIRES
      a locatable span or is dropped (no synthesis)
- [ ] Grounded relationships (supersedes / answered-by) — auto-assert only when
      extracted from the text
- [ ] Embed pieces / chunks / summary via the `Embedder` seam (e5-base prefixes)
- [ ] Write output to `pieces.json` + frontmatter; project into the SQLite Index

### Invariants (dedicated tests)

- [ ] A decision without a locatable source span is never persisted
- [ ] Re-enrichment preserves human-owned artifact state (overlaps Phase 5)

## Notes

- Embedding model: **multilingual-e5-base @ 768**, `query:` / `passage:` prefixes.
- Chunks are recomputed deterministically — only pieces / summary / artifacts /
  relationships are durable (in the Workspace files).

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
