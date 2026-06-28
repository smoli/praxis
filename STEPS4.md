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

- [ ] `expand(pieceId, level)`: enclosing section (chunk containing the piece's
      trace, recomputed) → document summary → full source — by LOCATION, not vectors
- [ ] `getSource` / `getRaw` — extracted Markdown / pointer to the raw original

### Quality

- [ ] Latency check toward the < 300 ms budget at synthetic scale (§9)

## Notes

- Find is over **atomic pieces** (§7.3). Chunk/summary vectors (whole-doc search)
  stay indexed but search_pieces filters to pieces via `PieceIndex` membership.
- Expansion is by **location** (trace offsets → enclosing recomputed chunk; source
  summary; full Markdown) — no vector search needed for the ladder.

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
