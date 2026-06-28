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
  _locate_ information — burning tokens on navigation before it even reaches the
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

| Layer          | Holds                                                                                                              | Source of truth?    | Audience                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------- | ---------------------------- |
| **Provenance** | Raw source files + their deterministically-extracted full Markdown                                                 | Yes                 | system / "go to original"    |
| **Knowledge**  | Atomic pieces, document chunks, summaries, derived artifacts — all embedded/queryable, all traceable to Provenance | No (derived)        | LLM + human                  |
| **Topic**      | A tag-based tree of topics; membership by tagging Knowledge items                                                  | No (organizational) | human browsing + LLM scoping |

The full glossary of domain terms lives in
[ubiquitous-language.md](ubiquitous-language.md) — the single source for project
vocabulary, used consistently in the spec, the plan, and the implementation.
Terms in **bold** throughout this document are defined there.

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

The **Workspace is a git-trackable file tree** and the **source of truth**; the
SQLite + `sqlite-vec` database is a **derived Index** rebuildable from it at any
time. This is what lets the embedding model be swapped: drop the index and
**re-embed** from the files (deterministic, no LLM — only vectors are
regenerated). See "Durability & rebuild" below.

- **[M]** Durable, file-based, git-tracked (the truth):
  - `sources/<id>/original.<ext>` — the raw original (kept in git).
  - `sources/<id>/extracted.md` — the Markdown carrier, with **YAML frontmatter**
    holding the document-level derived data: `id`, `kind`, content hash,
    timestamps, **topics**, **summary**, and **artifacts** (todos/decisions/open
    questions) with their human-owned state + traces.
  - `sources/<id>/pieces.json` — the atomic pieces (text + anchor + topic tags);
    a JSON sidecar because it is machine-owned, high-volume, and body-derived.
  - `relationships.json` — workspace-level cross-source typed edges (§7.7).
- **[M]** Derived, **git-ignored**, rebuildable (the cache): `.praxis/index.sqlite`
  (the `sqlite-vec` vectors + query structures) and the embedding model cache.
- **[M]** **Chunks are not stored** — they are deterministic overlapping windows
  over `extracted.md`, recomputed on demand / at re-embed.
- **[M]** Markdown remains the human-readable carrier; the vector store is an index
  over the Workspace, never a replacement for it.

**Durability & rebuild:** everything needed to rebuild the Index lives in the
Workspace files. **Re-embed** (emergency / model change) reads `extracted.md`
(summary) + `pieces.json` (piece text), recomputes chunks from the body, and
re-vectorizes with the chosen model — deterministic, local, no LLM. Re-_enrich_
(re-running the LLM) is a separate, non-deterministic operation and is **not** on
the model-change path.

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
- **[M]** Artifacts can carry **typed relationships** to one another (e.g. a
  decision _supersedes_ an earlier one; a question is _answered by_ a piece or
  decision) — see §7.7. These are what let the agent answer "what did we
  _currently_ agree on about X" without returning overturned decisions.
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
- `list_artifacts(type, {topic?, status?, ...})` / `get_artifact(id)` → query
  todos/decisions/questions; supports topic and status filters (e.g. only
  _current_, non-superseded decisions).
- `list_relationships({artifact_id?, type?})` → typed edges (supersedes,
  answered-by) with their traces, so the agent can reason over current vs.
  overturned without re-deriving the connections.
- `create_artifact(...)` / `set_artifact_state(id, state)` → human-driven actions
  the agent can perform on request.

Ingestion is treated as **app-driven**, not an LLM tool, so token spend stays
under the app's (and owner's) control rather than the agent's.

### 7.6 UI

- **[M]** Three-column layout: **left** = topic tree (browse + scope), **middle** =
  content/detail view (one item: a source, a piece, a summary, or an artifact),
  **right** = LLM chat.
- **[S]** Overview views for artifacts (todo list, decision log, open questions).

### 7.7 Relationships (typed links)

A small set of **typed, directional links** between artifacts/Knowledge entities.
Their purpose is to give the **LLM relationship context for reasoning** — not to
provide human link-navigation. (The owner's real two-week usage was asking the
agent "what did we agree on about X", with the LLM exploiting links for reasoning;
the owner essentially never followed links by hand.) Semantic similarity already
covers "what else is about the same thing"; these links exist only for relationships
similarity _cannot_ express (direction, type).

- **[M]** v1 link types, **artifact-anchored only**:
  - `decision —supersedes→ decision` — **correctness-critical:** lets the agent
    report only agreements that still hold.
  - `open_question —answered_by→ piece | decision` — resolves whether a question
    is still open.
- **[M]** **Creation follows the grounding rule of §7.4:** the LLM **auto-asserts**
  an edge only when it is **extracted from the text** (e.g. "this replaces our
  earlier decision to…"), always with a trace. Merely _inferred_ relationships are
  **not** auto-created (that would be synthesis); the agent may at most surface a
  candidate. This matches the owner's prior workflow (LLM authored links, human
  never did) while keeping the accountability log honest.
- **[M]** **Human override:** any edge can be added or removed by the human; human
  edits win and **survive re-ingestion** (same ownership model as artifact state).
- **[M]** **Endpoints are artifact-anchored in v1** (stable, human-owned), which
  keeps edges clear of the atomic-piece re-anchoring problem (§11 Q2).
- **[M]** **Extensible by design:** edges are stored generically (a typed
  relationship with polymorphic endpoints) so new semantics can be added later
  without schema upheaval. **Discipline gate:** every proposed new edge type must
  first be weighed against (a) endpoint stability / re-anchoring cost, (b) its
  creation/trust model, and (c) whether semantic similarity already answers the
  need for free. Add a type only when similarity genuinely cannot express it.

## 8. Constraints

- **[M]** Electron desktop app.
- **[M]** LLM integration via an external **CLI agent** (e.g. `claude`), wired
  through a **thin MCP server** the app provides.
- **[M]** Vector DB is **local and embedded**: SQLite + a vector extension. No DB
  server process.
- **[M]** Embeddings generated by a **local embedding model** with strong recall
  across both German and English. **Chosen (Phase 0): `multilingual-e5-base`,
  768-dim** (ONNX via transformers.js), with `query:` / `passage:` prefixes.
  Picked over MiniLM (best aggregate but symmetric + weak German) and e5-small
  (faster, lower top-1) for being balanced across both languages and trained for
  asymmetric query→passage retrieval.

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

- A local embedding model exists that is good enough _and_ multilingual enough for
  the owner's corpus. (If false, fall back to an embedding API — changes §4 and §8.)
- Sending the owner's work content to a cloud LLM is acceptable to the owner and
  permitted by their employer (see §11 risk).
- The corpus stays single-user and local-machine for the foreseeable future.
- Deterministic extractors of acceptable quality exist for the file types the
  owner actually ingests (the set of types is not yet enumerated).

## 11. Risks & Open Questions

1. **Embedding model selection** — _resolved._ Phase 0 ran 50 real DE/EN passages
   (incl. cross-lingual + mixed-language) through three local models; all cleared
   the bar. Chosen: **`multilingual-e5-base`, 768-dim** (see §8). Local-only is
   confirmed viable. Residual: the eval set is Wikipedia-grounded, not the owner's
   real work corpus — a domain re-check is nice-to-have, not a blocker.
2. **Trace re-anchoring on edit/re-ingest** is the hardest mechanic: mapping
   pieces/artifacts back to shifted content while preserving human-owned state.
   Strategy undefined.
3. **Bulk-ingestion cost policy:** dropping many files at once could fire many LLM
   enrichments. Auto-process, or queue/throttle/confirm? Undefined.
4. **Topic sprawl.** LLM-minted subfolders can proliferate or mis-merge over time.
   Is there a maintenance/merge story, or is occasional manual cleanup acceptable?
5. **Per-topic summaries** — in or out? Currently only per-source summaries are
   specified.
6. **File-type coverage** — _resolved._ The corpus contains: HTML, PDF, DOCX, ODT,
   Markdown, plain text, and Outlook `.msg`. Extractor status: Markdown/text +
   HTML + DOCX implemented; PDF and `.msg` pending (pure-JS libs); ODT pending and
   **needs Pandoc** (an external-binary dependency — owner to confirm before adding).
7. **Compliance risk:** employer's internal information is sent to a third-party
   cloud LLM. Owner must confirm this is permitted.
8. **App name** — "LLM-Wiki App" is a placeholder.
9. **Richer relationship semantics (deferred).** v1 ships only artifact-anchored
   `supersedes` / `answered-by` edges (§7.7). A general knowledge graph over
   atomic pieces, additional edge types (e.g. _contradicts_, _depends-on_), and an
   emergent-structure view are deliberately out of v1. Any addition must pass the
   §7.7 discipline gate (endpoint stability, trust model, "does similarity already
   cover it"). The edge model is built generic so these remain cheap to add.

## 12. Acceptance Criteria

- Importing a non-Markdown file produces extracted Markdown, atomic pieces,
  chunks, a summary, and topic placement — with **no LLM call made to _read_ the
  raw file** (extraction is deterministic).
- A semantic query returns atomic hits, and the agent can climb the full expansion
  ladder (piece → section → summary → source) through tools, stopping at any rung.
- From any atomic piece, the user/agent can reach the **raw original** file.
- A decision artifact always carries a trace to a specific source sentence; no
  decision exists without one.
- Querying "what did we agree on about topic X" returns only **current** decisions:
  a decision superseded by a grounded `supersedes` edge is excluded (or clearly
  marked as overturned), never reported as a standing agreement.
- A `supersedes` / `answered-by` edge auto-created by the LLM always carries a
  trace; an edge the human removes stays removed across re-ingestion.
- Marking a todo done, then re-ingesting its source, leaves the todo **done** (state
  survives) while traces are re-anchored to the updated content.
- One atomic piece can appear under multiple topic nodes.
- Top-k semantic search returns in < 300 ms at the stated scale on the owner's
  laptop.
- The app runs with no separate database server process.
