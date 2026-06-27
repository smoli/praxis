"""Candidate models for the oracle, mapped to their ONNX counterparts in the JS
harness (spike/models.ts). The oracle runs the *original* PyTorch weights via
sentence-transformers to establish each model's true ceiling; the JS harness runs
the quantized ONNX port. Comparing the two tells you what the port costs.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Candidate:
    id: str  # sentence-transformers / HF id (PyTorch weights)
    onnx: str  # the matching Xenova ONNX id used by the JS harness
    query_prefix: str = ""
    passage_prefix: str = ""


CANDIDATES: list[Candidate] = [
    Candidate(
        id="intfloat/multilingual-e5-base",
        onnx="Xenova/multilingual-e5-base",
        query_prefix="query: ",
        passage_prefix="passage: ",
    ),
    Candidate(
        id="intfloat/multilingual-e5-small",
        onnx="Xenova/multilingual-e5-small",
        query_prefix="query: ",
        passage_prefix="passage: ",
    ),
    Candidate(
        id="sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        onnx="Xenova/paraphrase-multilingual-MiniLM-L12-v2",
    ),
]
