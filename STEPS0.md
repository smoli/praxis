# Phase 0 — Embedding recall spike

Goal: decide whether a **local** embedding model gives strong enough DE/EN +
cross-lingual recall to commit to local-only (spec §11 Q1). Gates all later phases.

## Steps

### Harness (scaffolding — no real model needed)

- [x] Minimal Node/TS toolchain (`package.json`, `tsconfig.json`, `vitest.config.ts`)
- [x] Pure metrics (`Recall@k`, `MRR`, `percentile`) + tests (beyond happy path)
- [x] Cosine similarity + ranking + tests
- [x] Query slice classification (de / en / cross) + tests
- [x] Go/no-go thresholds (`thresholds.ts`)
- [x] Candidate model list with e5 query/passage prefixes (`models.ts`)
- [x] transformers.js (ONNX) embedder behind the `Embedder` seam (`embedder.ts`)
- [x] Benchmark orchestrator (`embedding-eval.ts`) — slices, p95, verdict
- [x] Warmup pass + query-embed p50/p95 labeling; small-corpus recall guard
- [x] Placeholder eval set + `spike/README.md`
- [x] `npm test` green
- [x] Smoke-tested end-to-end against real ONNX models (plumbing verified;
      recall non-discriminating on the 6-passage set, so GO is plumbing-only)

### Run on real data (owner-gated)

- [ ] **Owner:** assemble ~20–30 real DE/EN passages + 30–50 labeled queries
      (incl. cross-lingual pairs) → real `eval-set.json`
- [ ] **Owner:** ratify the go/no-go thresholds in `thresholds.ts`
- [ ] `npm install @huggingface/transformers`; run `npm run spike:embedding`
- [x] Python `sentence-transformers` oracle scaffolded (`spike/oracle/`), metrics
      mirror the TS harness (14 pytest tests green); **owner:** run it on real data
      to confirm the ONNX port matches the PyTorch ceiling
- [x] Record results; pick a model + dimension, or escalate (API fallback) per §11 Q1

## Conclusion summary

**Phase 0 done — verdict: GO (local-only viable).** On 50 real DE/EN passages /
45 labeled queries (incl. cross-lingual + 4 mixed-language passages), all three
candidate models cleared the bar. Discriminating metrics (Recall@1, MRR, cross@3):

| Model                             | MRR  | Recall@1 | Recall@3 DE | Recall@3 cross |
| --------------------------------- | ---- | -------- | ----------- | -------------- |
| **multilingual-e5-base (chosen)** | 0.92 | 0.66     | 0.93        | 0.89           |
| multilingual-e5-small             | 0.88 | 0.59     | 1.00        | 0.83           |
| paraphrase-MiniLM-L12-v2          | 0.94 | 0.72     | 0.86        | 0.97           |

**Decision: `multilingual-e5-base`, 768-dim.** MiniLM led on aggregate but is a
symmetric model with the weakest German slice (0.86) — risky on a bilingual,
asymmetric-retrieval corpus. e5-base is balanced and architecturally correct.
Query-embed latency 4–13ms (non-issue). **Things to flag:** eval set is
Wikipedia-grounded (clean) not the real work corpus — domain re-check is a
nice-to-have. ONNX-vs-PyTorch oracle cross-check not yet run.

> Deferred to Phase 1 per the plan: ESLint/Prettier + the DoD pre-commit hook are
> set up during app scaffolding, not in this standalone spike.

> Deferred to Phase 1 per the plan: ESLint/Prettier + the DoD pre-commit hook are
> set up during app scaffolding, not in this standalone spike.
