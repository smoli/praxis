"""Python oracle for the Phase 0 embedding spike.

Runs the *original* PyTorch weights via sentence-transformers over the SAME eval
set, metrics, and thresholds as the JS/ONNX harness (spike/embedding-eval.ts).
Purpose: establish each model's true recall ceiling so you can tell whether the
quantized ONNX port the app ships is losing quality.

Run (after `pip install -r requirements.txt`):
    python embedding_eval.py
    EVAL_SET=/path/to/eval-set.json python embedding_eval.py
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import numpy as np

from metrics import mean, percentile, recall_at_k, reciprocal_rank
from models import CANDIDATES, Candidate

# Mirrors spike/thresholds.ts — keep in sync.
RECALL10_MONO_MIN = 0.85
RECALL10_CROSS_MIN = 0.75
P95_LATENCY_MS_MAX = 300.0

LATENCY_REPEATS = int(os.environ.get("LATENCY_REPEATS", "3"))


def load_eval_set() -> dict:
    path = os.environ.get("EVAL_SET")
    p = Path(path) if path else Path(__file__).parent.parent / "data" / "eval-set.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    if not data.get("passages") or not data.get("queries"):
        raise ValueError("Eval set must contain passages and queries.")
    return data


def classify_slice(query: dict, passage_lang: dict[str, str]) -> str:
    """de | en | cross — mirrors spike/slices.ts."""
    for pid in query["relevant"]:
        lang = passage_lang.get(pid)
        if lang and lang != query["lang"]:
            return "cross"
    return query["lang"]


def recall_discrimination_warning(passage_count: int, k: int) -> str | None:
    if passage_count <= k:
        return (
            f"Recall@{k} is non-discriminating: only {passage_count} passages (<= {k}), "
            f"so every relevant item fits in the top {k} and Recall@{k}=1.0 regardless of "
            f"model. Grow the corpus well beyond {k} before trusting the recall verdict."
        )
    return None


def evaluate(candidate: Candidate, eval_set: dict) -> dict:
    from sentence_transformers import SentenceTransformer  # lazy: keep tests torch-free

    model = SentenceTransformer(candidate.id)
    passages = eval_set["passages"]
    queries = eval_set["queries"]
    passage_lang = {p["id"]: p["lang"] for p in passages}

    # Normalized embeddings → cosine similarity is a plain dot product.
    passage_vecs = model.encode(
        [candidate.passage_prefix + p["text"] for p in passages],
        normalize_embeddings=True,
    )
    passage_ids = [p["id"] for p in passages]

    # Warmup so the first timed encode isn't a cold-start outlier.
    model.encode([candidate.query_prefix + queries[0]["text"]], normalize_embeddings=True)

    recall10: dict[str, list[float]] = {"de": [], "en": [], "cross": []}
    recall5: list[float] = []
    rr: list[float] = []
    latencies: list[float] = []

    for q in queries:
        text = candidate.query_prefix + q["text"]
        qvec = None
        for r in range(LATENCY_REPEATS):
            start = time.perf_counter()
            vec = model.encode([text], normalize_embeddings=True)[0]
            latencies.append((time.perf_counter() - start) * 1000.0)
            if r == 0:
                qvec = vec
        scores = passage_vecs @ qvec
        ranked = [passage_ids[i] for i in np.argsort(-scores, kind="stable")]

        relevant = set(q["relevant"])
        recall10[classify_slice(q, passage_lang)].append(recall_at_k(ranked, relevant, 10))
        recall5.append(recall_at_k(ranked, relevant, 5))
        rr.append(reciprocal_rank(ranked, relevant))

    recall10_by_slice = {s: mean(v) for s, v in recall10.items()}
    reasons: list[str] = []
    for s in ("de", "en"):
        if recall10[s] and recall10_by_slice[s] < RECALL10_MONO_MIN:
            reasons.append(f"{s} Recall@10 {recall10_by_slice[s]:.2f} < {RECALL10_MONO_MIN}")
    if recall10["cross"] and recall10_by_slice["cross"] < RECALL10_CROSS_MIN:
        reasons.append(f"cross Recall@10 {recall10_by_slice['cross']:.2f} < {RECALL10_CROSS_MIN}")
    p95 = percentile(latencies, 95)
    if p95 > P95_LATENCY_MS_MAX:
        reasons.append(f"p95 latency {p95:.0f}ms > {P95_LATENCY_MS_MAX:.0f}ms")

    return {
        "model": candidate.id,
        "onnx": candidate.onnx,
        "recall10": recall10_by_slice,
        "recall5": mean(recall5),
        "mrr": mean(rr),
        "p50": percentile(latencies, 50),
        "p95": p95,
        "pass": not reasons,
        "reasons": reasons,
    }


def print_report(reports: list[dict], warning: str | None) -> None:
    print("\n=== Phase 0 — embedding recall ORACLE (PyTorch / sentence-transformers) ===\n")
    if warning:
        print(f"⚠ {warning}\n")
    for r in reports:
        print(f"{'PASS' if r['pass'] else 'FAIL'}  {r['model']}")
        print(f"      (ONNX counterpart: {r['onnx']})")
        rc = r["recall10"]
        print(f"      Recall@10  de={rc['de']:.2f}  en={rc['en']:.2f}  cross={rc['cross']:.2f}")
        print(
            f"      Recall@5={r['recall5']:.2f}  MRR={r['mrr']:.2f}  "
            f"query-embed p50={r['p50']:.0f}ms p95={r['p95']:.0f}ms"
        )
        if r["reasons"]:
            print(f"      ↳ {'; '.join(r['reasons'])}")
        print()
    print(
        "Compare these Recall/MRR numbers against `npm run spike:embedding` (the ONNX\n"
        "harness). Large gaps (> ~0.05 Recall) mean the quantized port is degrading the\n"
        "model and you should consider a higher-precision ONNX build."
    )


def main() -> None:
    eval_set = load_eval_set()
    reports = []
    for candidate in CANDIDATES:
        print(f"Evaluating {candidate.id} …")
        try:
            reports.append(evaluate(candidate, eval_set))
        except Exception as err:  # noqa: BLE001 — report and continue to next model
            print(f"  skipped: {err}")
    if not reports:
        raise SystemExit("No model could be evaluated. Did you install requirements.txt?")
    print_report(reports, recall_discrimination_warning(len(eval_set["passages"]), 10))


if __name__ == "__main__":
    main()
