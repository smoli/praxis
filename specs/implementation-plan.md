# LLM-Wiki App — Implementation Plan

> Companion to [llm-wiki-app.md](llm-wiki-app.md). Greenfield Electron build.
> Front-loaded with a de-risking embedding spike (spec §11 Q1) and treats trace
> re-anchoring (§11 Q2) as a designed-up-front mechanic.

## Guiding architectural decisions (decide once, up front)

- **A1 — Vector store: `sqlite-vec`** (not the deprecated `sqlite-vss`). Prebuilt
  npm binaries, lightweight, loadable extension. Brute-force KNN is under the
  300 ms budget at the stated scale, so no ANN needed initially. Pin the version
  (pre-1.0) and hide it behind a `VectorStore` interface.
- **A2 — SQLite driver: `better-sqlite3`** (synchronous, supports `loadExtension`).
  Needs `@electron/rebuild` against Electron's ABI — bake into CI from day one
  (most common build-breakage).
- **A3 — Embedding runtime: `transformers.js` (ONNX) in an Electron
  `utilityProcess`**, with Python `sentence-transformers` as the spike's reference
  oracle. Keeps the "fully local, zero-infra" story. Fallbacks if a winning model
  has no usable ONNX build: bundled Python sidecar, then embedding API.
- **A4 — Topics are many-to-many tags, modeled relationally.** `topics(id, name,
parent_id)` + `piece_topics(piece_id, topic_id)`. The left-column "tree" is
  rendered from `parent_id`; it is not a literal folder tree. Satisfies "one piece
  under multiple topics" (§12) directly.
- **A5 — MCP server: a thin stdio server spawned by the `claude` CLI**, importing
  the same data-access + retrieval layers as the app, sharing the SQLite file
  (WAL + busy-timeout). Ingestion is deliberately **not** a tool, so the agent
  can't trigger token spend.
- **A6 — Process model:** main (orchestration, file-watch, ingest queue, DB) →
  renderer (Vue 3 UI, no direct Node/DB; typed IPC via preload, `contextIsolation`
  on) → utilityProcess embedder → child-process extractors → separate MCP server.
- **A7 — Stack:** Electron + `electron-vite`, Vue 3 + TS, Pinia, typed IPC,
  `@modelcontextprotocol/sdk`, `chokidar`, Pandoc + PDF extractor, Zod for tool +
  LLM-JSON validation. `vue-i18n` for DE/EN i18n.

## Phases

### Phase 0 — De-risking spike: local DE+EN embedding recall (gates everything)

Resolves §11 Q1, validates §8/§10. Assemble ~20–30 real mixed DE/EN docs + a
labeled query→passage eval set **including cross-lingual pairs**. Benchmark 2–3
local multilingual models (candidates: `multilingual-e5-large`, `bge-m3`,
`jina-embeddings-v3`; lighter baseline `paraphrase-multilingual-mpnet`) on
Recall@5/10 + MRR, sliced DE-only / EN-only / cross-lingual, plus p95 latency, run
both via Python oracle and the ONNX runtime.
**Go/no-go:** pass if some candidate hits **Recall@10 ≥ 0.85 monolingual, ≥ 0.75
cross-lingual, p95 < 300 ms** via ONNX. Else escalate to owner: accept reduced
cross-lingual recall or fall back to an embedding API (changes §4/§8/§10).
Output: chosen model + dimension (locks the schema's vector width).

### Phase 1 — Scaffolding + storage

`electron-vite` skeleton (main/preload/renderer + typed IPC); `better-sqlite3` +
`@electron/rebuild`; load `sqlite-vec`, prove a KNN round-trip; design the schema
(`sources`, `pieces`, `chunks`, `summaries`, vec virtual tables, `topics` +
`piece_topics`, `artifacts` + `artifact_traces`, anchor records, and a **generic
`relationships` table** — typed edge with polymorphic `(from_kind, from_id,
type, to_kind, to_id)`, a trace, `created_by`, and a `human_removed` flag per
§7.7) with migrations; a single shared data-access layer used by both app and MCP
server. The relationships table is built generic so future edge types cost a row,
not a migration; v1 only populates artifact-anchored `supersedes` / `answered_by`.
Trade-off recorded: embedding dimension is now baked in — model swap = re-embed.

### Phase 2 — Deterministic extraction + ingestion flavors & triggers (no LLM)

Pluggable extractor registry: Pandoc for docx/odt/html/rtf, dedicated PDF path
(scanned/OCR out of scope unless needed), pass-through for text. Two flavors
(import vs native) converge on "extracted Markdown". Three triggers (watched
folder via `chokidar`, drag-drop, author-in-app) feed one ingestion queue.
**Bulk policy (§11 Q3):** queue + confirmation gate (recommended) so dropping N
files doesn't auto-fire N enrichments. Resolves §11 Q3, Q6 (needs owner's file-type
list).

### Phase 3 — LLM-driven enrichment (app-driven only)

Orchestrator runs per source: atomic pieces (with exact supporting spans, Zod-
validated and span-verified), deterministic overlapping chunks, per-source summary,
derived artifacts, topic placement. Embeddings via the Phase-0 utilityProcess.
**Decisions must be grounded** — locatable source span required or dropped (§12).
Topic placement uses `list_topics()` then tags or mints (A4). **Relationship
extraction (§7.7):** the LLM auto-asserts `supersedes` / `answered_by` edges
**only when grounded in the text**, each with a trace — inferred-but-unstated
relationships are never auto-created (same no-synthesis rule as decisions); a
human-removed edge is never recreated. v1 stance on §11 Q4 (sprawl): manual
cleanup OK; §11 Q5 (per-topic summaries): out for v1.

### Phase 4 — Find-then-expand retrieval (library, no MCP yet)

`search_pieces(query, topic_scope?, k?)` → query embed → KNN over `vec_pieces` →
metadata + trace; hybrid topic scoping via `piece_topics`. `expand(piece_id,
level)` resolves the ladder (enclosing section → summary → full source) as
separately-callable rungs. `get_source` / `get_raw` keep the original reachable.
Benchmark at synthetic scale against the <300 ms budget.

### Phase 5 — Trace re-anchoring on edit/re-ingest (§11 Q2, hardest mechanic)

Resilient anchors (quoted span + normalized hash + prefix/suffix context + offset
hint), not raw offsets. Re-anchor algorithm: exact-at-hint → exact-anywhere →
context match → fuzzy/embedding match, with a confidence score; sub-threshold
traces become **needs-review**, never silently dropped. Re-ingest regenerates
LLM-derived content but **preserves human-owned artifact state** and hand-created
artifacts; content-hash gate skips unchanged sources. Ship an automated test:
ingest → mark todo done → edit source → re-ingest → assert todo still done, trace
resolves, no danglers.

### Phase 6 — Thin MCP server (§7.5)

`@modelcontextprotocol/sdk` stdio server importing Phase-1/Phase-4 layers. Tools:
`search_pieces`, `expand`, `get_source`, `get_raw`, `list_topics`,
`list_artifacts` (with topic + status filters, e.g. current/non-superseded),
`get_artifact`, `list_relationships`, `create_artifact`, `set_artifact_state` —
Zod-validated. **No ingestion tool.** Writes go through Phase-5 human-owned-state
rules. Provide the `claude` CLI MCP config snippet.

### Phase 7 — Three-column UI + stateful artifacts (§7.6, §7.4)

Left: topic tree from `parent_id` + membership counts, scopes search, rename/merge
actions (v1 answer to §11 Q4). Middle: single-item detail with ladder navigation +
"open raw original" + a Markdown editor for native authoring. Right: `claude` CLI
chat via the MCP server. Artifacts: overview lists + detail views, human can set
state / hand-create, sharing the MCP write path.

## First milestone — thin end-to-end slice (value early)

One **native** Markdown file → enrichment (pieces + chunks + summary + topic) →
`search_pieces` + full expansion ladder → minimal three-column UI (chat/MCP
stubbed). Proves find-then-expand-with-provenance before breadth. Depends on Phase 0
passing.

## Owner-input gates

- **Before Phase 0 done:** supply real DE/EN corpus sample; ratify recall thresholds (Q1).
- **Before Phase 2:** enumerate ingested file types (Q6); ratify bulk policy (Q3).
- **Before Phase 3:** confirm manual topic cleanup OK (Q4); per-topic summaries out (Q5).
- **Compliance (Q7):** confirm sending employer content to a cloud LLM is permitted before using real data live. Non-blocking for building.
- **Before release:** app name (Q8).

## Risks

- `sqlite-vec` pre-1.0 → pin + `VectorStore` seam.
- `better-sqlite3` ABI rebuild is the top build-breakage → `@electron/rebuild` in CI.
- Re-anchoring is heuristic → needs-review escape hatch; never silently drop traces.
- Embedding-dimension lock-in → model change = re-embed migration.

## Critical files to create

- `spike/embedding-eval.ts` — Phase 0 recall benchmark + go/no-go harness
- `src/main/db/schema.ts` — SQLite + sqlite-vec schema, migrations, shared DAL
- `src/main/ingest/enrichment.ts` — LLM enrichment orchestrator
- `src/main/retrieval/findThenExpand.ts` — search + expansion ladder + scoping
- `src/main/ingest/reanchor.ts` — trace re-anchoring + state preservation
- `src/main/knowledge/relationships.ts` — generic typed-edge model + grounded
  edge creation + "current vs. superseded" resolution (§7.7)
- `src/mcp/server.ts` — thin stdio MCP server (§7.5 tools)
