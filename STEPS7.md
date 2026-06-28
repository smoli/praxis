# Phase 7 — UI (three-column) + renderer↔main wiring

Goal: a working search UI in the renderer, talking to the retrieval library in main
over a typed IPC bridge. Verifiable parts (API contract, Pinia store, components,
IPC handlers) are TDD'd; the live Electron launch + DB-in-main is owner-verified
(and forces the better-sqlite3 ABI decision).

## Steps

- [x] `PraxisApi` contract (`src/shared/api.ts`) + `window.api` typing
- [x] Preload exposes `PraxisApi` via `ipcRenderer.invoke` — build-verified
- [x] Main `registerRetrievalHandlers(ipc, ctx)` → Retriever/Expander/TopicStore — TDD
- [x] Pinia `useSearchStore` (query → hits → select → expansion) — TDD (jsdom)
- [x] `SearchPanel.vue` (input + results + expansion) — TDD (@vue/test-utils)
- [x] Integrated `SearchPanel` into the three-column shell; DE/EN i18n keys;
      `electron-vite build` compiles all three processes

## Deferred / owner-verified

- [ ] Instantiate the retrieval context (open DB + stores) in Electron **main** and
      register the handlers — needs `@electron/rebuild` for better-sqlite3 (Electron
      ABI) at dev/package time; `npm test` uses the Node ABI. The live app launch is
      owner-verified (`npm run dev`).
- [ ] Topics column wiring + chat column; ingestion UI.

## Conclusion summary

**Phase 7 core done — the UI exists and is wired by contract.** A typed `PraxisApi`
bridges renderer↔main; the preload forwards to main retrieval handlers (TDD'd); a
Pinia `useSearchStore` + `SearchPanel.vue` (search → results → click → expansion)
are unit-tested (jsdom / @vue/test-utils) and integrated into the three-column
shell. `electron-vite build` compiles all three processes.

**Things to flag (owner-verified / deferred):**

- **Not yet activated in Electron main** — `main/index.ts` doesn't yet construct the
  retrieval context (open DB + stores) and call `registerRetrievalHandlers`. Doing
  so requires `@electron/rebuild` for better-sqlite3 (Electron ABI), which conflicts
  with the Node-ABI build `npm test` uses. **This is the final integration step**,
  owner-verified via `npm run dev` (I can't launch a GUI or safely rebuild here).
- Topics + chat columns and the ingestion UI are still placeholders.
