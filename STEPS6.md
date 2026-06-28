# Phase 6 — Thin MCP server

Goal: expose the find-then-expand library to the external `claude` CLI via a thin
stdio MCP server (`@modelcontextprotocol/sdk`). Tool **handlers** are TDD'd against
the real services; the SDK wiring is thin glue (build-verified). Ingestion is
deliberately NOT a tool (§7.5).

## Steps

### Retrieval tools (backed by Phase 4)

- [x] `ToolContext` + Zod input schemas + handlers + `TOOLS` registry:
      `search_pieces`, `expand`, `get_source`, `get_raw`, `list_topics` — TDD
- [x] `TransformersEmbedder` (real e5-base @ 768, passage/query prefixes) — the
      Embedder seam impl the server needs
- [x] `src/mcp/server.ts`: construct context (open Index DB + Workspace stores),
      register tools over stdio — typecheck/build-verified
- [x] MCP config snippet for the `claude` CLI (below)

#### `claude` CLI config

```json
{
  "mcpServers": {
    "praxis": {
      "command": "node",
      "args": ["out/mcp/server.js"],
      "env": {
        "WORKSPACE_DIR": "/path/to/your/workspace",
        "INDEX_DB": "/path/to/your/workspace/.praxis/index.sqlite"
      }
    }
  }
}
```

### Artifact tools

- [x] `ArtifactService` over the frontmatter truth (scan all sources): `list`
      (type / status / topic filters), `get`, `setState` (human-owned state) — TDD
- [x] MCP tools: `list_artifacts`, `get_artifact`, `set_artifact_state`,
      `list_relationships` (by type) — TDD
- [ ] `create_artifact` — deferred: a hand-created artifact may have no source span,
      so the `Artifact.trace` (currently required) needs an optional/owner-note
      variant; design wrinkle to resolve first.

## Notes

- The MCP server runs as its own **Node** process spawned by the `claude` CLI, so
  it uses the Node-ABI `better-sqlite3` — no Electron-ABI conflict (plan A5).
- Ingestion stays app-driven (not a tool) so the agent can't trigger token spend.

## Conclusion summary

**Phase 6 done.** A thin stdio MCP server exposes the whole library to the
`claude` CLI: `search_pieces`, `expand`, `get_source`, `get_raw`, `list_topics`,
`list_artifacts`, `get_artifact`, `set_artifact_state`, `list_relationships`. Tool
handlers are TDD'd against the real services; the SDK wiring is build-verified.

**Decisions:**

- Tool handlers are plain, testable functions; a `TOOLS` registry maps name →
  schema → handler, and `server.ts` registers them with the SDK (Zod input
  validation at the boundary).
- `ArtifactService` queries/mutates the frontmatter **truth** directly (scan), so
  human-owned state changes persist to the Workspace files. A SQLite artifact
  projection can come later if scale demands.
- `TransformersEmbedder` (e5-base@768) added as the real Embedder seam impl.

**Things to flag (deferred):**

- `create_artifact` — needs the trace-optional design for hand-created artifacts.
- The MCP server isn't yet spawned by a running app (it's a standalone Node
  entrypoint; wiring the app to launch/configure it is part of the Electron-main
  integration, which also resolves the better-sqlite3 ABI question).
