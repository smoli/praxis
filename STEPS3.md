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

- [x] Zod schema for the enrichment output (`enrichment-schema.ts`)
- [x] Enrichment prompt + `FakeLLMClient` (fixture responses; no real CLI)
- [x] Atomic-piece extraction: Zod-validate, **ground each piece's span**, attach
      topic tags; drop ungrounded
- [x] Per-source summary
- [x] Grounded artifacts (todos / decisions / open questions); a decision REQUIRES
      a locatable span or is dropped (no synthesis)
- [x] Topic placement: `TopicStore` canonicalizes LLM labels (match
      case/whitespace-insensitively or mint), persisted to `topics.json`; the
      pipeline canonicalizes source + piece topics
- [x] Grounded relationships (supersedes / answered-by): the LLM proposes
      fromQuote/toQuote, **both** grounded or the edge is dropped; persisted to
      `relationships.json` (`RelationshipStore`). v1 is **within-source** (both
      ends must quote the same source) — cross-source linking is deferred.
- [x] Embed pieces / chunks / summary via the `Embedder` seam into the Index
      (`WorkspaceIndexer`). Seam refactored to `embedPassages` / `embedQuery` so
      model-specific e5 prefixes live in the impl, not callers.
- [x] Write pieces to `pieces.json` (`FileSourceStore.savePieces`); `EnrichmentPipeline`
      ties enrich → persist → index (end-to-end test: searchable from a query).
- [x] Write summary / topics / artifacts into `extracted.md` frontmatter
      (`FileSourceStore.saveEnrichment`/`getEnrichment`, merged, body untouched);
      pipeline takes a `sourceId`, loads from the Workspace, persists all of it

### Invariants (dedicated tests)

- [x] A decision without a locatable source span is never persisted
- [ ] Re-enrichment preserves human-owned artifact state (overlaps Phase 5)

## Notes

- Embedding model: **multilingual-e5-base @ 768**, `query:` / `passage:` prefixes.
- Chunks are recomputed deterministically — only pieces / summary / artifacts /
  relationships are durable (in the Workspace files).

## Conclusion summary

**Phase 3 done.** A Source flows end-to-end: deterministic foundations (chunker,
grounding), LLM enrichment behind the `LLMClient` seam (Zod-validated, every quote
grounded, ungrounded dropped), durable persistence to the Workspace
(`pieces.json` + `extracted.md` frontmatter + `topics.json` + `relationships.json`),
and projection into the rebuildable SQLite Index — with an end-to-end test proving
a grounded piece is searchable.

**Implementation decisions:**

- The model proposes; the app **validates + grounds**. Pieces/artifacts/relationships
  carry verbatim quotes; `locateSpan` enforces grounding; anything unmatched is
  dropped (no synthesis). Tested invariant: a decision without a locatable span is
  never persisted.
- `Embedder` seam split into `embedPassages`/`embedQuery` so e5 prefixes live in the
  implementation.
- Topics canonicalized via `TopicStore` (match/mint); relationships grounded on both
  ends.

**Things to flag (deferred):**

- **Cross-source relationships** — v1 grounds both ends within one source; the real
  use case (decision in B supersedes one in A) needs the agent to reference prior
  artifacts and is deferred.
- **Re-enrichment & human-owned state** — re-ingest/re-enrich currently regenerates
  artifacts/edges fresh; preserving human-owned state and human-removed edges across
  re-enrichment is **Phase 5** (re-anchoring).
- Enrichment is not yet wired into the Electron main process (better-sqlite3 ABI).
