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

## Main activation

- [x] `main/index.ts` opens the Index DB + Workspace stores and registers the
      retrieval handlers on app-ready (build-verified; `electron-vite build` passes).
- [x] `rebuild:electron` / `rebuild:node` scripts for the ABI swap.

### To run the live app (owner-verified)

```bash
npm run rebuild:electron   # better-sqlite3 for Electron's ABI
npm run dev                # launch; SearchPanel queries the Index
npm run rebuild:node       # before `npm test` again (back to Node ABI)
```

## Self-contained ingestion (last mile — done)

- [x] `ClaudeCliClient` — the real `LLMClient` (spawns `claude -p`, prompt on stdin,
      `--append-system-prompt`), behind a `CliRunner` seam — TDD.
- [x] `IngestionWorkflow` — extract → enrich → index, end-to-end TDD'd with fakes.
- [x] `main` wires ingestion + enrichment (`ClaudeCliClient`) and a **watched
      inbox** (`<workspace>/inbox`): drop a file → ingested, enriched, searchable.

**Run it:** `npm run rebuild:electron && npm run dev`, then drop a `.md`/`.pdf`/…
into `<userData>/workspace/inbox` (or set `WORKSPACE_DIR`). It gets extracted,
enriched via your `claude` CLI, indexed, and is then searchable in the panel.

## Columns (done)

- [x] **Topics column** — a drop area: drag files on → import + enrich (TopicsPanel).
- [x] **Content column** — search + expansion (SearchPanel).
- [x] **Chat column** — converse with the `claude` agent (ChatPanel + ClaudeChatAgent,
      session-threaded). Runs `claude` in the Workspace cwd; with a workspace
      `.mcp.json` (the praxis MCP server, STEPS6) it answers grounded in the corpus.

## Deferred

- [ ] Auto-generate the workspace `.mcp.json` so chat has corpus access out of the
      box (today the user drops in the STEPS6 config). In-app "New note" authoring.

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
