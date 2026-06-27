# Embedding oracle (PyTorch reference)

A cross-check for the JS/ONNX harness one level up. It runs the **original
sentence-transformers (PyTorch) weights** over the **same** eval set, metrics, and
thresholds, so you can tell whether the quantized **ONNX port** the app actually
ships (`Xenova/*` in `spike/models.ts`) is losing recall versus the model's true
ceiling.

Why it matters: transformers.js defaults to quantized ONNX. Quantization usually
costs little, but "usually" isn't "always" — and on a bilingual (DE/EN) corpus a
silent recall drop would undermine the whole local-only premise. This makes the
cost measurable instead of assumed.

## Layout

| File                | Role                                                             |
| ------------------- | ---------------------------------------------------------------- |
| `metrics.py`        | Recall@k / MRR / percentile — exact mirror of `spike/metrics.ts` |
| `test_metrics.py`   | pytest mirror of `spike/metrics.test.ts` (no torch needed)       |
| `models.py`         | candidates mapped to their ONNX counterparts                     |
| `embedding_eval.py` | the oracle run                                                   |
| `requirements.txt`  | heavy deps (torch via sentence-transformers)                     |

## Run the metric tests (light — no torch)

```bash
cd spike/oracle
python3 -m venv .venv && source .venv/bin/activate
pip install pytest
pytest
```

## Run the oracle (heavy — pulls torch + model weights)

```bash
cd spike/oracle
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python embedding_eval.py
# or against your real set:
EVAL_SET=/path/to/eval-set.json python embedding_eval.py
```

First run downloads the PyTorch weights (hundreds of MB per model) into the HF
cache. CPU is fine.

## Interpreting it

Run both harnesses on the **same** eval set and compare per model + slice:

```bash
# JS / ONNX (what the app ships)
cd .. && EVAL_SET=... npm run spike:embedding
# Python / PyTorch (the ceiling)
cd oracle && EVAL_SET=... python embedding_eval.py
```

- **Recall/MRR within ~0.05** → the ONNX port is faithful; trust the JS harness as
  the day-to-day benchmark.
- **Gap > ~0.05 Recall** → quantization is hurting this model; try a
  higher-precision ONNX build (e.g. fp16/fp32) before discarding the model.

Same caveats as the parent spike apply: a corpus of `<= 10` passages makes
Recall@10 non-discriminating (the oracle prints the same ⚠), and latency here is
query-embedding time only.
