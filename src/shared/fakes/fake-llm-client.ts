import type { CompletionOptions, LLMClient } from '../llm-client.js'

/**
 * Deterministic LLMClient for tests: returns preset responses (the i-th call gets
 * the i-th response, clamped to the last). Records calls for assertions. Keeps
 * LLM-shaped tests off the real CLI (CLAUDE.md determinism).
 */
export class FakeLLMClient implements LLMClient {
  readonly #responses: string[]
  readonly calls: { prompt: string; options?: CompletionOptions }[] = []

  constructor(responses: string | string[]) {
    this.#responses = Array.isArray(responses) ? [...responses] : [responses]
    if (this.#responses.length === 0) throw new Error('FakeLLMClient: needs at least one response')
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const index = Math.min(this.calls.length, this.#responses.length - 1)
    this.calls.push({ prompt, options })
    return this.#responses[index]!
  }
}
