# Phase 1 — Scaffolding + storage

Goal: a working foundation — local SQLite + `sqlite-vec` vector storage behind the
`VectorStore` seam, the other seams (`Embedder`, `LLMClient`) defined, and the
Electron/Vite/Vue shell — with the DoD tooling (lint, format, typecheck,
pre-commit) wired in. Independent of the Phase 0 embedding verdict.

## Steps

### Storage core (de-risks plan A1/A2 — do first, fully testable in Node)

- [x] Install `better-sqlite3` + `sqlite-vec` (+ types); confirmed the native
      module loads and `sqlite-vec` v0.1.9 cosine KNN works (probe)
- [x] `Embedder` / `VectorStore` / `LLMClient` seam interfaces (`src/shared/`)
- [x] Open-database helper: load `sqlite-vec`, WAL + busy_timeout, migration runner
- [x] `SqliteVectorStore` implementing `VectorStore` over a `vec0` table — TDD:
      round-trip, nearest-neighbour ordering, upsert, empty store, dimension
      mismatch, persistence across reopen (8 tests)
- [x] In-memory fakes (`FakeVectorStore`, `FakeEmbedder`) for testing other layers
- [x] `vitest` config + `tsconfig` cover `src/`

### Domain schema (grown as consumers arrive; full shape in the plan)

- [ ] Migrations for `sources`, `pieces`, `chunks`, `summaries`, `topics` +
      `piece_topics`, `artifacts` + `artifact_traces`, `relationships`, anchors —
      added incrementally with the phase that first needs each (noted below)

### App shell + tooling

- [ ] `electron-vite` skeleton (main / preload / renderer) with typed IPC,
      `contextIsolation` on
- [ ] `@electron/rebuild` so `better-sqlite3` matches Electron's ABI (CI from day 1)
- [ ] Vue 3 + Pinia renderer; `vue-i18n` with `de` + `en` locale files
- [x] ESLint (flat, typescript-eslint) + Prettier configs + npm scripts
- [x] Husky + lint-staged pre-commit hook running the DoD gates (verified live)

## Notes / decisions

- The full domain schema is designed in the plan but built **incrementally** with
  the phase that first consumes each table, rather than all up front — keeps the
  schema honest against real usage (TDD). The migration runner lands now so adding
  tables later is a one-file change.

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
