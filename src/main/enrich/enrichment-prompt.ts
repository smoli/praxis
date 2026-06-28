// Prompt for the enrichment LLM call. Tests drive the orchestrator with fixture
// responses (the prompt text isn't asserted heavily), but the instructions matter
// for real runs: verbatim quotes are what make grounding possible.

export const ENRICHMENT_SYSTEM = `You enrich a single Markdown document for a knowledge base.
Return ONLY a JSON object with this shape:
{
  "summary": string,                // a concise summary of the document
  "topics": string[],               // a few topic labels the document belongs to
  "pieces": [                       // atomic, single-idea facts
    { "text": string, "quote": string, "topics": string[] }
  ],
  "artifacts": [                    // todos / decisions / open questions found IN the text
    { "kind": "todo" | "decision" | "open_question", "text": string, "quote": string }
  ],
  "relationships": [                // only when the text explicitly states the link
    { "type": "supersedes" | "answered_by", "fromQuote": string, "toQuote": string }
  ]
}
Rules:
- Every "quote"/"fromQuote"/"toQuote" MUST be copied VERBATIM from the document
  (exact characters), so it can be located in the source. If you cannot quote it
  verbatim, omit the item.
- A "decision" must be explicitly stated in the text — never inferred.
- Only assert a relationship the text states outright (e.g. "this replaces our
  earlier decision to ..."). Never infer one.
- Keep pieces atomic: one idea each.`

export function buildEnrichmentPrompt(markdown: string): string {
  return `Enrich the following document:\n\n${markdown}`
}
