# LLM-Wiki App (working title) — Specification

> Status: **Approved — ready for implementation planning.** Derived from an
> interview against [Concept.md](Concept.md). Remaining open decisions are
> collected in §11; none block starting, but Q1 and Q2 should be resolved early.

## 1. Summary

A local-first desktop app for personal knowledge management that keeps the
spirit of Karpathy's "LLM-Wiki" (Markdown as the carrier of knowledge, an LLM
working over it) but replaces its two most token-expensive mechanics —
LLM-parsed file reading and navigation-by-index-traversal — with a
deterministic extraction step and a semantic retrieval layer. The goal is to let
an LLM ingest and answer over a personal corpus while spending far fewer tokens
than the plain-files approach, without giving up provenance or human browsability.

## 2. Problem & Motivation

The owner has used a file-based LLM-Wiki (with a custom Obsidian plugin) for ~2
weeks and hit two concrete inefficiencies:

- **Ingestion** relies on the LLM's ability to read arbitrary file types
  directly — expensive in tokens and fragile across formats.
- **Retrieval** relies on the LLM traversing folder structure and index files to
  *locate* information — burning tokens on navigation before it even reaches the
  answer.

The motivation is token economy in daily knowledge work, not privacy and not a
hosted product. The corpus is the owner's work knowledge at a new employer (≈30
ingested files after two weeks, expected to grow as they ramp up).

## 3. Goals

- Reduce the tokens spent on **locating** information by letting the LLM search
  semantically and expand only as far as needed.
- Reduce the tokens spent on **reading** by deterministically extracting files to
  Markdown before any LLM involvement.
- Preserve full **provenance**: every derived piece of knowledge traces back to
  the exact spot in a source, and the original file stays reachable.
- Keep the knowledge **human-browsable and human-actionable** (todos, decisions,
  open questions), not just machine-queryable.
- Run with **zero infrastructure** — no database server to operate.

## 4. Non-Goals

- **Privacy / data residency.** Content is sent to a cloud LLM by design; this app
  does not promise that knowledge stays on-device. ("Local" here means
  zero-infra storage, not confidentiality.)
- **Multi-user / collaboration / hosting.** Single-user, single-machine.
- **Being a general Obsidian replacement.** It complements Markdown-centric
  workflows; it is not a full note editor or plugin ecosystem.
- **Owning the answering model.** The LLM is an external CLI agent; the app is the
  harness around it, not the model.

## 5. Users & Stakeholders

- **Primary and only user:** the owner — technically capable, comfortable with
  CLI agents and Markdown. Will open-source under MIT, so a secondary audience of
  technical self-hosters may appear, but they are not a design driver for v1.

## 6. Core Concepts & Domain

The system is best understood as **three layers** over the same knowledge.

| Layer | Holds | Source of truth? | Audience |
|---|---|---|---|
| **Provenance** | Raw source files + their deterministically-extracted full Markdown | Yes | system / "go to original" |
| **Knowledge** | Atomic pieces, document chunks, summaries, derived artifacts — all embedded/queryable, all traceable to Provenance | No (derived) | LLM + human |
| **Topic** | A tag-based tree of topics; membership by tagging Knowledge items | No (organizational) | human browsing + LLM scoping |

Glossary:

- **Source document** — one ingested file (or one Markdown file authored in the
  app). Lives in the Provenance layer as the raw original plus its extracted
  Markdown.
- **Atomic piece** — a small, single-idea unit of knowledge extracted by the LLM
  from a source. Stored as an embedding + metadata + a **trace** (atomic piece →
  location in the extracted Markdown → raw source file). The precise entry point
  for retrieval.
- **Chunk** — overlapping window over a source's full Markdown, embedded. The
  "surrounding context" an atomic hit expands into.
- **Summary** — a per-source-document summary. Human-facing *and* a compression
  rung in the LLM's expansion ladder.
- **Derived artifact** — a **todo**, **decision**, or **open question** the LLM
  surfaces from a source. First-class, queryable, traceable, and **stateful**
  (see §7.4).
- **Topic** — an organizational tag rendered as a tree node. **Many-to-many:** one
  atomic piece may belong to several topics and thus appear under several nodes.

## 7. Functional Requirements

Priority tags: **[M]** must / **[S]** should / **[C]** could for v1.

### 7.1 Ingestion

- **[M]** Two ingestion flavors:
  - **Import** — a non-Markdown file is deterministically extracted to Markdown by
    the app (preprocessing only; no LLM), then enriched.
  - **Native** — a Markdown file authored in the app skips extraction and goes
    straight to enrichment.
- **[M]** Three triggers: (a) a file placed in a watched folder, (b) a file
  dropped onto the app, (c) a Markdown file created in the app.
- **[M]** Enrichment (LLM-driven) produces, per source: atomic pieces, chunk
  embeddings, a summary, and any derived artifacts, plus topic placement.
- **[M]** Topic placement: the LLM matches the source's pieces to existing topics
  or mints a new topic (subfolder) when none fits.
- **[M]** Re-ingestion / edit of an existing source **re-anchors traces** to the
  updated content **without destroying human-owned artifact state** (§7.4).
- **[S]** Bulk ingestion (many files at once) is handled without unbounded
  surprise token spend — see open question §11.

### 7.2 Storage

- **[M]** Raw originals and extracted Markdown are retained (Provenance layer).
- **[M]** Atomic pieces, chunks, summaries, and derived artifacts are stored in a
  local, embedded vector DB (SQLite + vector extension) with metadata and traces.
- **[M]** Markdown remains the human-readable carrier; the vector store is an index
  over it, not a replacement for it.

### 7.3 Retrieval — find-then-expand

- **[M]** Recall is semantic search over **atomic pieces** (precise entry points).
- **[M]** Hybrid scoping: vector recall **plus** optional topic scoping (e.g.
  "only within Topic X").
- **[M]** **Graded expansion ladder**, widening only as needed and stopping early:
  `atomic piece → enclosing section (chunk) → document summary → full source`.
- **[M]** The LLM decides how far to expand (the app exposes each rung as a tool;
  it does not force a fixed depth).
- **[M]** The raw original remains reachable from any piece, for information lost
  in extraction (tables, figures, layout).

### 7.4 Derived artifacts (todos / decisions / open questions)

- **[M]** First-class, queryable entities, each with a trace to its source.
- **[M]** **Decisions are always grounded in the ingested text** — extracted, with
  a trace to the supporting sentence(s); never synthesized/inferred by the LLM.
- **[M]** **Stateful, human-owned lifecycle:** todos can be done, questions
  answered, decisions superseded. State is set by the human and **survives
  re-ingestion** (the LLM proposes and traces; the human owns status).
- **[M]** The human can also **create artifacts by hand**, not only act on
  LLM-proposed ones.
- **[M]** Rendered both as **overview lists** (with metadata) and **single-item
  detail views** so the human can read and act.
- Purpose: todos organize the owner's work; decisions provide accountability;
  open questions drive follow-ups.

### 7.5 The harness / MCP tools

The app exposes a thin MCP server so an external CLI agent (e.g. `claude`) can
operate over the corpus. Initial tool set:

- `search_pieces(query, topic_scope?, k?)` → atomic hits with metadata + trace.
- `expand(piece_id, level)` → enclosing section | document summary | full source.
- `get_source(doc_id)` / `get_raw(doc_id)` → extracted Markdown / pointer to the
  original file.
- `list_topics()` / topic-scoped search support.
- `list_artifacts(type, filter)` / `get_artifact(id)` → query todos/decisions/
  questions.
- `create_artifact(...)` / `set_artifact_state(id, state)` → human-driven actions
  the agent can perform on request.

Ingestion is treated as **app-driven**, not an LLM tool, so token spend stays
under the app's (and owner's) control rather than the agent's.

### 7.6 UI

- **[M]** Three-column layout: **left** = topic tree (browse + scope), **middle** =
  content/detail view (one item: a source, a piece, a summary, or an artifact),
  **right** = LLM chat.
- **[S]** Overview views for artifacts (todo list, decision log, open questions).

## 8. Constraints

- **[M]** Electron desktop app.
- **[M]** LLM integration via an external **CLI agent** (e.g. `claude`), wired
  through a **thin MCP server** the app provides.
- **[M]** Vector DB is **local and embedded**: SQLite + a vector extension. No DB
  server process.
- **[M]** Embeddings generated by a **local embedding model** — conditional on it
  having a wide-enough semantic space, which specifically means **strong recall
  across both German and English** (the owner's working languages). An
  English-only model is a non-starter.

## 9. Quality Attributes

- **Scale (design target):** hundreds to low-thousands of source documents; tens
  of thousands of atomic pieces. Not a hosted-scale system.
- **Latency:** semantic search feels instant on a laptop — target **< 300 ms** for
  a top-k atomic search at the stated scale.
- **Token economy** is the headline metric: a typical "locate + answer" should
  cost materially fewer tokens than navigating index files + LLM-reading sources
  in the file-based baseline. (Needs a concrete measurement — §11.)
- **Provenance integrity:** every derived item resolves to a valid source trace;
  no orphaned or dangling traces after re-ingestion.

## 10. Assumptions

- A local embedding model exists that is good enough *and* multilingual enough for
  the owner's corpus. (If false, fall back to an embedding API — changes §4 and §8.)
- Sending the owner's work content to a cloud LLM is acceptable to the owner and
  permitted by their employer (see §11 risk).
- The corpus stays single-user and local-machine for the foreseeable future.
- Deterministic extractors of acceptable quality exist for the file types the
  owner actually ingests (the set of types is not yet enumerated).

## 11. Risks & Open Questions

1. **Embedding model selection.** Languages are fixed (German + English); the open
   part is *which* local model and the *acceptance test* for "good enough" — a
   concrete recall check on real German/English corpus samples before committing
   to local-only.
2. **Trace re-anchoring on edit/re-ingest** is the hardest mechanic: mapping
   pieces/artifacts back to shifted content while preserving human-owned state.
   Strategy undefined.
3. **Bulk-ingestion cost policy:** dropping many files at once could fire many LLM
   enrichments. Auto-process, or queue/throttle/confirm? Undefined.
4. **Topic sprawl.** LLM-minted subfolders can proliferate or mis-merge over time.
   Is there a maintenance/merge story, or is occasional manual cleanup acceptable?
5. **Per-topic summaries** — in or out? Currently only per-source summaries are
   specified.
6. **File-type coverage** for deterministic extraction is unenumerated.
7. **Compliance risk:** employer's internal information is sent to a third-party
   cloud LLM. Owner must confirm this is permitted.
8. **App name** — "LLM-Wiki App" is a placeholder.

## 12. Acceptance Criteria

- Importing a non-Markdown file produces extracted Markdown, atomic pieces,
  chunks, a summary, and topic placement — with **no LLM call made to *read* the
  raw file** (extraction is deterministic).
- A semantic query returns atomic hits, and the agent can climb the full expansion
  ladder (piece → section → summary → source) through tools, stopping at any rung.
- From any atomic piece, the user/agent can reach the **raw original** file.
- A decision artifact always carries a trace to a specific source sentence; no
  decision exists without one.
- Marking a todo done, then re-ingesting its source, leaves the todo **done** (state
  survives) while traces are re-anchored to the updated content.
- One atomic piece can appear under multiple topic nodes.
- Top-k semantic search returns in < 300 ms at the stated scale on the owner's
  laptop.
- The app runs with no separate database server process.
