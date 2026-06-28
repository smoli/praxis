# Phase 4 — Find-then-expand retrieval

Goal: the retrieval library over the SQLite Index — semantic search over atomic
pieces with hybrid topic scoping, then the graded expansion ladder. Pure library
(no MCP yet); the MCP server (Phase 6) and UI (Phase 7) consume it.

## Steps

### Find (search over pieces)

- [x] Index projection: `pieces` + `piece_topics` tables (migration 3);
      `PieceIndex` DAL (`replaceSourcePieces`, `get`, `count`) — TDD
- [x] `WorkspaceIndexer` also projects pieces + topics into the Index
- [x] `Retriever.searchPieces(query, { k, topics? })`: embed query → KNN → enrich
      from `PieceIndex` (filters out chunk/summary vectors) → hybrid topic scope →
      `PieceHit[]` (text + trace + topics + distance) — TDD

### Expand (the graded ladder)

- [x] `Expander.expand(pieceId, level)`: enclosing section (recomputed chunk
      containing the piece's trace) → document summary → full source — by LOCATION
- [x] `Expander.getSource` / `getRaw` — extracted Markdown / raw-original path

### Quality

- [~] Latency check — deferred until wired with the **real** embedder; against the
  FakeEmbedder a benchmark is meaningless. Phase 0 already showed query-embed
  at 4–13 ms; KNN at real scale is the thing to measure then.

## Notes

- Find is over **atomic pieces** (§7.3). Chunk/summary vectors (whole-doc search)
  stay indexed but search_pieces filters to pieces via `PieceIndex` membership.
- Expansion is by **location** (trace offsets → enclosing recomputed chunk; source
  summary; full Markdown) — no vector search needed for the ladder.

## Conclusion summary

**Phase 4 done — find-then-expand works as a library.** `Retriever.searchPieces`
finds atomic pieces (embed → KNN → enrich → hybrid topic scope); `Expander.expand`
widens by location through the ladder (section → summary → source), with
`getSource`/`getRaw` keeping the original reachable.

**Decisions:**

- Find is over pieces only; chunk/summary vectors are filtered out via `PieceIndex`
  membership (overfetch covers the loss).
- Expansion is **location-based** (trace offsets → recomputed enclosing chunk), so
  the ladder needs no vectors — cheap and deterministic.
- The `PieceIndex` (pieces + piece_topics) is a rebuildable Index projection,
  consistent with the file-as-truth architecture.

**Things to flag:** real-scale KNN latency unmeasured (deferred to real-embedder
wiring); the retrieval library isn't yet exposed via MCP (Phase 6) or UI (Phase 7).
