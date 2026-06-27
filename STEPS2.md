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

### Deferred (own slices)

- [ ] HTML→Markdown extractor (turndown) and other content extractors
- [ ] Pandoc (docx/odt/rtf) + PDF extractors — external binaries; **gated on §11 Q6**
      (owner to enumerate the file types actually ingested)
- [ ] Triggers: watched folder (chokidar), drag-drop (IPC), author-in-app
- [ ] Ingestion queue + bulk confirmation gate (§11 Q3)

## Notes / decisions

- Extracted Markdown is stored as a TEXT column on `sources` for now (simple,
  testable). Moving it to on-disk files under `DATA_DIR` is a later optimization;
  `SourceStore` is the seam that hides where it lives.
- The Import/Native split is about **origin** (file vs authored-in-app), not format:
  a dropped `.md` is an Import that happens to use the passthrough extractor.

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
