# Phase 2 — Deterministic extraction + ingestion

Goal: bring a Source into the system as Markdown **without any LLM** (§12: "no LLM
call to read the raw file"). Two flavors (Import / Native), a pluggable Extractor
registry, and the Provenance `sources` store. Triggers + bulk policy wire the app
in a later slice.

## Steps

### Core (deterministic, fully testable)

- [x] `sources` migration (Provenance layer): id, kind, original_path, markdown,
      content_hash, timestamps
- [x] `Extractor` seam + `ExtractorRegistry` (select by file extension) — TDD
- [x] `PlainTextExtractor` (md / markdown / txt passthrough, CRLF→LF) — TDD
- [x] `SourceStore` DAL (create / getById / findByPath / update / count) — TDD
- [x] `Ingestor`: `ingestFile` (Import) + `ingestNative` (Native), with the
      content-hash gate (unchanged content is a no-op) — TDD
- [x] Add **Extractor** to `ubiquitous-language.md`

### Extractors (file types resolved — §11 Q6: HTML, PDF, DOCX, ODT, md, txt, .msg)

- [x] HTML→Markdown extractor (turndown) + shared `htmlToMarkdown`
- [x] DOCX extractor (mammoth → HTML → Markdown), round-trip TDD
- [x] `createDefaultExtractorRegistry()` wiring the implemented extractors
- [x] PDF extractor (pdfjs) — round-trip TDD (written by pdf-lib, read by pdfjs)
- [ ] Outlook `.msg` extractor (pure-JS msgreader) — **needs a real `.msg` sample**
      from the owner to TDD honestly
- [ ] ODT extractor — **skipped for now** (would need Pandoc; owner deferred it)
- [ ] Outlook `.msg` — **skipped for now**; reminder set to get a sample

### Triggers

- [x] `IngestionService` — the single funnel (filter unsupported, isolate per-file
      errors) for all three triggers; `ingestPaths` + `ingestAuthored` — TDD
- [x] Watched folder: `FileWatcher` seam + `ChokidarWatcher` + `WatchedFolderTrigger`
      (logic TDD'd with a fake watcher)
- [x] Drag-drop + author-in-app: `registerIngestionHandlers` over an `IpcLike`
      seam (TDD'd with a fake ipc)
- [ ] **Wire into the Electron main process** — deferred until the better-sqlite3
      Electron-ABI question is resolved (instantiating the DB in main is what
      forces it; Phase 1 flag).

### Deferred (own slices)

- [ ] Ingestion queue + bulk confirmation gate (§11 Q3) — pairs with Phase 3
      enrichment cost (extraction itself is cheap)

## Notes / decisions

- **File-as-truth (spec §7.2, decided after this slice):** the **Workspace** (git-
  tracked files) is the source of truth; SQLite is a rebuildable **Index**. This
  **supersedes** storing Markdown in the `sources` TEXT column — that store becomes
  a projection of the files. **Next storage step:** a file-based workspace store
  (`extracted.md` + YAML frontmatter, `pieces.json`, `relationships.json`) with the
  SQLite layer rebuilt from it; `SourceStore`/`VectorStore` seams stay.
- The Import/Native split is about **origin** (file vs authored-in-app), not format:
  a dropped `.md` is an Import that happens to use the passthrough extractor.

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
