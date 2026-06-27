"""Pure retrieval-quality metrics — the Python mirror of spike/metrics.ts.

These MUST behave identically to the TypeScript versions; otherwise comparing the
Python (PyTorch) oracle against the JS (ONNX) harness is meaningless. Kept pure
and dependency-free so they test without torch.
"""

from __future__ import annotations

import math
from collections.abc import Sequence


def recall_at_k(ranked: Sequence[str], relevant: set[str], k: int) -> float:
    """Fraction of relevant items appearing in the top-k ranked ids.

    Duplicates in ``ranked`` count once; ``k <= 0`` yields 0.
    """
    if not relevant:
        raise ValueError("recall_at_k: relevant set must be non-empty")
    if k <= 0:
        return 0.0
    seen: set[str] = set()
    hits = 0
    for id_ in ranked[:k]:
        if id_ in relevant and id_ not in seen:
            seen.add(id_)
            hits += 1
    return hits / len(relevant)


def reciprocal_rank(ranked: Sequence[str], relevant: set[str]) -> float:
    """1 / (1-based position of the first relevant id), else 0."""
    for i, id_ in enumerate(ranked):
        if id_ in relevant:
            return 1.0 / (i + 1)
    return 0.0


def mean(xs: Sequence[float]) -> float:
    """Arithmetic mean; empty input yields 0."""
    return sum(xs) / len(xs) if xs else 0.0


def percentile(xs: Sequence[float], p: float) -> float:
    """Nearest-rank percentile. ``p`` in [0, 100]; empty input yields 0."""
    if not xs:
        return 0.0
    s = sorted(xs)
    if p <= 0:
        return s[0]
    if p >= 100:
        return s[-1]
    rank = math.ceil((p / 100) * len(s))
    return s[rank - 1]
