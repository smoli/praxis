// The LLMClient seam: the external claude CLI agent, behind an interface so tests
// run against recorded fixtures rather than the real CLI (determinism — see
// CLAUDE.md). See specs/ubiquitous-language.md ("Seam", "Harness").

export interface CompletionOptions {
  /** Optional system prompt. */
  system?: string
}

export interface LLMClient {
  /** Run a single completion and return the model's text. */
  complete(prompt: string, options?: CompletionOptions): Promise<string>
}
