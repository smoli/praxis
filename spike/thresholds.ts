// The go/no-go acceptance bar for Phase 0 (specs/implementation-plan.md).
// A candidate model PASSES only if it clears all three. These are the recommended
// starting bar — the owner ratifies them before the verdict is acted on.

export const GO_NO_GO = {
  /** Recall@10 on each monolingual slice (de-only, en-only). */
  recallAt10MonoMin: 0.85,
  /** Recall@10 on the cross-lingual slice. */
  recallAt10CrossMin: 0.75,
  /** p95 query latency (embed + rank), via the ONNX runtime. */
  p95LatencyMsMax: 300,
} as const
