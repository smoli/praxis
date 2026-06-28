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

### Artifact tools (need an artifact projection — next slice)

- [ ] `list_artifacts` (topic + status filters), `get_artifact`,
      `list_relationships`, `create_artifact`, `set_artifact_state`
- [ ] An artifact Index projection (or scan frontmatter) to back them

## Notes

- The MCP server runs as its own **Node** process spawned by the `claude` CLI, so
  it uses the Node-ABI `better-sqlite3` — no Electron-ABI conflict (plan A5).
- Ingestion stays app-driven (not a tool) so the agent can't trigger token spend.

## Conclusion summary

_(written when the phase is done — commits, decisions, things to flag)_
