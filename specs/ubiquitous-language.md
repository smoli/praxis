# Ubiquitous Language

The shared vocabulary of this project. These terms mean _exactly_ what is written
here — in the spec, the plan, conversations, commit messages, and **in the code**
(type names, table names, functions, i18n keys). One concept → one word.

How to use this document:

- **Consult it when uncertain** what a term means or which word to use.
- **Use these terms in implementation** so names stay coherent across the codebase
  (a `Piece` in the schema is the _Atomic piece_ defined here, not a synonym).
- **Extend it when a new concept emerges** — add the term here in the same change
  that introduces it, rather than letting an undefined word spread.
- **Don't introduce a synonym** for an existing term. If "fragment" means the same
  as _Atomic piece_, use _Atomic piece_. If it means something genuinely new,
  define it here.

See [llm-wiki-app.md](llm-wiki-app.md) for the full specification.

## The three layers

The system is understood as **three layers** over the same knowledge.

| Layer          | Holds                                                                                                              | Source of truth?    | Audience                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------- | ---------------------------- |
| **Provenance** | Raw source files + their deterministically-extracted full Markdown                                                 | Yes                 | system / "go to original"    |
| **Knowledge**  | Atomic pieces, document chunks, summaries, derived artifacts — all embedded/queryable, all traceable to Provenance | No (derived)        | LLM + human                  |
| **Topic**      | A tag-based tree of topics; membership by tagging Knowledge items                                                  | No (organizational) | human browsing + LLM scoping |

- **Provenance layer** — raw originals + extracted Markdown; the source of truth.
- **Knowledge layer** — everything the LLM derives; never authoritative on its own.
- **Topic layer** — the organizational tagging over Knowledge.

## Core entities

- **Source document** — one ingested file (or one Markdown file authored in the
  app). Lives in the Provenance layer as the raw original plus its extracted
  Markdown.
- **Atomic piece** — a small, single-idea unit of knowledge extracted by the LLM
  from a source. Stored as an embedding + metadata + a **trace** (atomic piece →
  location in the extracted Markdown → raw source file). The precise entry point
  for retrieval.
- **Chunk** — overlapping window over a source's full Markdown, embedded. The
  "surrounding context" an atomic hit expands into.
- **Summary** — a per-source-document summary. Human-facing _and_ a compression
  rung in the expansion ladder.
- **Derived artifact** — a **todo**, **decision**, or **open question** the LLM
  surfaces from a source. First-class, queryable, traceable, and **stateful**
  (lifecycle state is human-owned and survives re-ingestion).
  - **Todo** — an actionable item; organizes the owner's work.
  - **Decision** — an agreement; provides accountability. Always grounded in the
    ingested text (never synthesized).
  - **Open question** — an unresolved point; drives follow-ups.
- **Topic** — an organizational tag rendered as a tree node. **Many-to-many:** one
  atomic piece may belong to several topics and thus appear under several nodes.
- **Relationship (edge)** — a typed, directional link between two entities
  (v1: between artifacts), e.g. **supersedes** or **answered-by**. Encodes
  connections that semantic similarity cannot (direction, type).

## Process & mechanics

- **Trace** — the durable link from a derived item back to the exact spot in a
  source (extracted Markdown → raw source file). The basis of provenance.
- **Ingestion** — bringing a source into the system. Two **flavors**:
  - **Import** — a non-Markdown file is deterministically extracted to Markdown,
    then enriched.
  - **Native** — a Markdown file authored in the app skips extraction and goes
    straight to enrichment.
- **Extraction** — deterministic, LLM-free preprocessing of a file into Markdown.
- **Extractor** — a component that performs Extraction for one or more file types
  (e.g. plain-text/Markdown passthrough, HTML, PDF). Selected per file by an
  extractor registry.
- **Enrichment** — the LLM-driven step that produces atomic pieces, chunk
  embeddings, a summary, derived artifacts, topic placement, and grounded
  relationships for a source.
- **Topic placement** — assigning a source's pieces to existing topics or minting
  a new topic during enrichment.
- **Find-then-expand** — the retrieval model: locate via narrow atomic search, then
  widen only as needed.
- **Expansion ladder** — the graded widening an atomic hit can climb:
  `atomic piece → enclosing section (chunk) → document summary → full source`.
- **Topic scoping** — constraining retrieval to one or more topics (hybrid with
  semantic recall).
- **Grounded** — supported by an explicit, locatable span in the source text;
  the opposite of LLM-synthesized/inferred. Decisions and relationships must be
  grounded.
- **Re-anchoring** — re-attaching traces (and thus pieces/artifacts/edges) to a
  source's content after it is edited or re-ingested, while preserving
  human-owned state.
- **Human-owned state** — lifecycle status the human sets (todo done, question
  answered, decision superseded, edge removed) that the LLM must never overwrite
  and that survives re-ingestion.

## Persistence

- **Workspace** — the git-trackable file tree that is the **source of truth**:
  raw originals + `extracted.md` (with YAML frontmatter for topics, summary, and
  artifacts+state) + `pieces.json` + workspace-level `relationships.json`.
- **Index** — the derived, git-ignored, rebuildable cache (`.praxis/index.sqlite`,
  the `sqlite-vec` vectors + query structures) built from the Workspace. Never the
  source of truth.
- **Re-embed** — rebuild the Index's vectors from the Workspace text with the
  chosen embedding model. Deterministic, local, no LLM; the supported path for
  **changing the embedding model**. Distinct from re-Enrichment (which re-runs the
  LLM and is non-deterministic).

## Harness

- **Harness** — the app's surface that lets the external LLM operate over the
  corpus: the MCP server and its tools.
- **MCP server** — the thin stdio server exposing the tools (`search_pieces`,
  `expand`, `list_artifacts`, `list_relationships`, …) to the CLI agent.
- **Seam** — an interface that decouples a swappable dependency (`VectorStore`,
  `Embedder`, `LLMClient`) and makes deterministic testing possible.
