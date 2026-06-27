# Phase 0 — Embedding recall spike

Validates the project's core premise (specs/implementation-plan.md "Phase 0",
§11 Q1): **can a _local_ embedding model give strong enough recall across German
and English — including cross-lingual queries — to commit to local-only?**

If yes → lock the model and build on it. If no → fall back to an embedding API,
which changes the "fully local" story (spec §4/§8/§10).

## What's here

| File                     | Role                                                         |
| ------------------------ | ------------------------------------------------------------ |
| `metrics.ts`             | Recall@k, MRR, percentile — pure, unit-tested                |
| `vectors.ts` / `rank.ts` | cosine similarity + ranking — pure, unit-tested              |
| `slices.ts`              | classify a query as `de` / `en` / `cross` — unit-tested      |
| `thresholds.ts`          | the go/no-go bar                                             |
| `models.ts`              | candidate models (with e5 query/passage prefixes)            |
| `embedder.ts`            | transformers.js (ONNX) embedder — the app's intended runtime |
| `embedding-eval.ts`      | the orchestrator (`npm run spike:embedding`)                 |
| `data/eval-set.json`     | **PLACEHOLDER** data — replace with real DE/EN samples       |

## Run it

The pure logic is tested without any model:

```bash
npm install      # dev toolchain only
npm test         # metrics / ranking / slices — all green, no model needed
```

The actual benchmark needs the runtime and **real data**:

```bash
npm install @huggingface/transformers          # one-time; pulls the ONNX runtime
EVAL_SET=/path/to/your/eval-set.json npm run spike:embedding
```

First run downloads each model (hundreds of MB) into the HF cache.

## Building the real eval set (owner task)

Replace `data/eval-set.json` (or point `EVAL_SET` elsewhere) with:

- **~20–30 passages** drawn from your real corpus, mixed German and English. Use
  `passage` text the way the app would store it (extracted Markdown snippets).
- **30–50 queries**, each labeled with the passage ids that genuinely answer it.
  Deliberately include **cross-lingual pairs** — a German query whose answer is an
  English passage and vice-versa. That slice is the real test; monolingual recall
  is the easy part.

Schema (see `types.ts`):

```jsonc
{
  "passages": [{ "id": "p1", "lang": "de" | "en", "text": "…" }],
  "queries":  [{ "id": "q1", "lang": "de" | "en", "text": "…", "relevant": ["p1"] }]
}
```

## The go/no-go bar (`thresholds.ts`, ratify before acting)

A model **passes** only if it clears all of:

- Recall@10 ≥ **0.85** on each monolingual slice (de, en)
- Recall@10 ≥ **0.75** on the cross-lingual slice
- p95 query latency < **300 ms** via the ONNX runtime

At least one model passing → **GO** (local-only). None → escalate per §11 Q1.

## Caveats baked in

- **e5 prefixes matter.** `multilingual-e5-*` needs `query: ` / `passage: `
  prefixes; `models.ts` carries them per-candidate. Wrong prefixes silently wreck
  recall.
- **Recall@k saturates on a small corpus.** Recall@k only discriminates when the
  corpus is well beyond k. The harness prints a ⚠ and marks any GO as
  "plumbing-only" when `passages <= k` (trivially 1.0) and a softer warning up to
  `5 x k` (`DISCRIMINATION_FACTOR`). Because of this it also reports **Recall@1 and
  per-slice Recall@3** as discriminators — lean on those (and MRR) until the corpus
  is large, and add **hard distractors** (several similar passages) so the model
  has to pick the _right_ one rather than just a topically-near one.
- **Latency reported here is query-embedding time only** (after a warmup pass, so
  cold-start doesn't pollute p95). Full find-then-expand search latency at real
  corpus scale belongs to Phase 4, not this spike.
- **Placeholder data proves the _plumbing_, not the _verdict_.** Don't read a real
  GO/NO-GO off the placeholder set.
- A Python `sentence-transformers` oracle run (to confirm the ONNX port matches the
  model's true ceiling) is recommended in the plan but not yet scripted here.
