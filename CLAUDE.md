# CLAUDE.md — LLM-Wiki App

Working agreement for anyone (human or agent) implementing this project. Read the
specs first; this file governs **how** we build, not **what** we build.

## Project

A local-first Electron knowledge-management app: an external CLI agent operates
over a personal Markdown corpus via a thin MCP server, backed by a local embedded
vector DB, using deterministic extraction + find-then-expand retrieval.

- **What & why:** [specs/llm-wiki-app.md](specs/llm-wiki-app.md) (the source of truth)
- **How (phased build):** [specs/implementation-plan.md](specs/implementation-plan.md)
- **Vocabulary:** [specs/ubiquitous-language.md](specs/ubiquitous-language.md) (see below)
- **Background:** [specs/Concept.md](specs/Concept.md)

## Ubiquitous language

[specs/ubiquitous-language.md](specs/ubiquitous-language.md) is the project's shared
vocabulary, and it is binding:

- **Consult it whenever uncertain** about what a term means or which word to use.
- **Use these terms in the implementation** — type names, table/column names,
  functions, MCP tool names, and i18n keys must match the defined vocabulary so the
  code reads coherently against the spec. A `Piece` in code is the *Atomic piece*
  defined there; do not invent synonyms.
- **Extend it when a new concept emerges** — add or refine the term in
  `ubiquitous-language.md` *in the same change* that introduces the concept, before
  the word spreads undefined. Treat this as part of the Definition of Done.
- **One concept, one word.** If you catch a synonym drifting in (code or docs),
  rename to the canonical term rather than letting both live.

## Tech stack

- **Runtime/shell:** Electron, TypeScript everywhere.
- **Bundling:** Vite (via `electron-vite`).
- **Frontend:** Vue 3 (`<script setup>`) + Pinia for state.
- **i18n:** `vue-i18n` (see Internationalization below).
- **Testing:** Vitest (unit + integration).
- **Storage:** SQLite via `better-sqlite3` + the `sqlite-vec` extension (vector
  search). Hidden behind a `VectorStore` seam.
- **Embeddings:** local model via `transformers.js` (ONNX) in an Electron
  `utilityProcess`. Behind an `Embedder` seam. (Model chosen by the Phase 0 spike.)
- **LLM:** external `claude` CLI, behind an `LLMClient` seam.
- **MCP:** `@modelcontextprotocol/sdk` (thin stdio server).
- **Validation:** Zod for all tool inputs and any LLM-returned JSON.

Keep the named **seams** (`VectorStore`, `Embedder`, `LLMClient`) real interfaces —
they are what make TDD possible (fakes in tests) and what let us swap the vector
backend, embedding model, or LLM later without rewrites.

## Development workflow — TDD is mandatory

Test-Driven Development with **Vitest**, no exceptions, for **every new feature and
every bug fix**:

1. **Red** — write a failing test that captures the desired behavior (for a bug,
   the test must reproduce the bug and fail).
2. **Green** — write the minimum code to make it pass.
3. **Refactor** — clean up with tests staying green.

Rules:

- **Always test beyond the happy path.** Every feature gets tests for the unhappy
  cases too: empty / huge / malformed input, failures mid-operation, concurrent
  access, first-run / empty-state, and the domain invariants below.
- **Determinism.** Tests must not call the real `claude` CLI, real embedding
  models, or the network. Use the seams with fakes/fixtures. LLM-shaped tests
  assert on parsing/validation/orchestration against recorded fixture responses.
- **Domain invariants worth a dedicated test wherever touched** (from the spec):
  - Provenance integrity — no orphaned/dangling traces after re-ingestion.
  - Decisions are always grounded — a decision without a locatable source span is
    never persisted.
  - Human-owned state survives re-ingestion — a done todo stays done; hand-created
    artifacts are never deleted by re-ingest.
  - One atomic piece can appear under multiple topic nodes.
  - Superseded decisions are excluded from "current agreements" — a decision with a
    grounded `supersedes` edge pointing past it is never returned as standing.
  - A human-removed relationship is never recreated by re-ingestion.

## Implementation log — STEPS files

For each phase, maintain a dedicated **`STEPS<phaseno>.md`** (e.g. `STEPS0.md`,
`STEPS1.md`) at the repo root:

- At phase start, lay out the concrete implementation steps as a checklist.
- **Tick steps off** (`- [x]`) as they are completed during implementation.
- When the phase is done, append a short **summary** section:
  - **Commits created** (hashes + one-line subjects).
  - **Implementation decisions** (what we chose and why; deviations from the plan).
  - **Things to flag** (risks, follow-ups, open questions surfaced, tech debt).

## Definition of Done (per step)

A step is not done until **all** of these hold:

- ✅ **All tests green** (`vitest` passes; includes the new beyond-happy-path tests).
- ✅ **Documentation up to date** — specs/plan/STEPS and any code docs reflect reality.
- ✅ **Working tree is clean** — everything committed; nothing stray or uncommitted.
- ✅ **Steps ticked off** in the phase's `STEPS<phaseno>.md`, and (at phase end) the
  conclusion summary written.

Additionally:

- ✅ **Lint, format, and typecheck pass** (ESLint + Prettier + `tsc --noEmit`).
- ✅ **No new user-facing string is untranslated** (DE + EN both present).
- ✅ **Ubiquitous language honored** — code uses the canonical terms, and any new
  concept is added to `ubiquitous-language.md` in the same change.

The mechanical gates (tests, lint, format, typecheck) are enforced by a
**pre-commit hook** (see Conventions) so a commit can't land that violates them.

## Internationalization

- **All user-facing text is internationalized** via `vue-i18n` — no hardcoded
  strings in components.
- Maintain **German (`de`) and English (`en`)** translations for every key. A new
  string lands in *both* locale files in the same change, or the step isn't done.
- English (`en`) is the source/default locale; keys are stable identifiers
  (e.g. `ingest.dropzone.title`), not English sentences.

## Conventions

- **Commits:** small and focused; Conventional Commits style
  (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`). The STEPS summary
  references the hashes, so keep commits coherent and reviewable.
- **Pre-commit hook** (Husky + lint-staged, wired up in Phase 1 scaffolding) runs
  the DoD gates before every commit: `vitest` (related tests), ESLint, Prettier,
  and `tsc --noEmit`. A commit that fails any of these is rejected.
- **Config & secrets:** all configuration and secrets come from environment
  variables loaded from a **`.env`** file (mandatory). `.env` is **git-ignored and
  never committed**; a committed **`.env.example`** documents every variable with
  placeholder values. Never read secrets from anywhere but the environment.
- **`.gitignore` is kept current** — at minimum `node_modules/`, build output
  (`dist/`, `out/`, `.vite/`), `.env` (and `.env.*` except `.env.example`),
  coverage output, local SQLite data, OS/editor cruft.
- **No secrets in the repo;** no real employer/corpus data in tests or fixtures —
  use small synthetic samples (the spec treats real content as cloud-bound and
  compliance-sensitive).
- **Test coverage** is **reported** (Vitest `--coverage`) for visibility, but is
  **not a gate** — no minimum threshold blocks commits or CI.
- **Phase gates:** respect the owner-input gates in the plan — don't start a phase
  whose preconditions are unresolved.
