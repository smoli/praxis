// Phase 0 spike orchestrator: benchmark candidate local embedding models for
// recall across German, English, and cross-lingual queries, and apply the
// go/no-go bar. Run with:  npm run spike:embedding
//
// Requires the runtime + a real eval set:
//   npm install @huggingface/transformers
//   EVAL_SET=/path/to/eval-set.json npm run spike:embedding   (defaults to the placeholder)

import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { createTransformersEmbedder } from './embedder.js'
import { mean, percentile, recallAtK, reciprocalRank } from './metrics.js'
import { CANDIDATE_MODELS, type Candidate } from './models.js'
import { rankBySimilarity, type Embedded } from './rank.js'
import { classifySlice, type Slice } from './slices.js'
import { GO_NO_GO } from './thresholds.js'
import type { EvalSet, Lang } from './types.js'
import { recallDiscriminationWarning } from './warnings.js'

// How many timed embeds per query. With a warmup pass done first, more samples
// give a steadier p95 — cheap, since query embedding is fast.
const LATENCY_REPEATS = Number(process.env.LATENCY_REPEATS ?? 3)

interface ModelReport {
  model: string
  recallAt10BySlice: Record<Slice, number>
  recallAt3BySlice: Record<Slice, number>
  recallAt1: number
  mrr: number
  p50LatencyMs: number
  p95LatencyMs: number
  pass: boolean
  reasons: string[]
}

function loadEvalSet(): EvalSet {
  const path = process.env.EVAL_SET ?? new URL('./data/eval-set.json', import.meta.url)
  const raw = readFileSync(path, 'utf8')
  const set = JSON.parse(raw) as EvalSet
  if (!set.passages?.length || !set.queries?.length) {
    throw new Error('Eval set must contain passages and queries.')
  }
  return set
}

async function evaluateModel(candidate: Candidate, set: EvalSet): Promise<ModelReport> {
  const embedder = await createTransformersEmbedder(candidate.id)
  const passageLangById = new Map<string, Lang>(set.passages.map((p) => [p.id, p.lang]))

  const passageVectors = await embedder.embed(
    set.passages.map((p) => (candidate.passagePrefix ?? '') + p.text),
  )
  const embedded: Embedded[] = set.passages.map((p, i) => ({
    id: p.id,
    vector: passageVectors[i]!,
  }))

  const recall10: Record<Slice, number[]> = { de: [], en: [], cross: [] }
  const recall3: Record<Slice, number[]> = { de: [], en: [], cross: [] }
  const recall1: number[] = []
  const rr: number[] = []
  const latencies: number[] = []

  // Warmup: the first inference triggers ONNX graph allocation/optimization for
  // the batch-1 query shape. Run it untimed so it can't pollute the p95.
  await embedder.embed([(candidate.queryPrefix ?? '') + (set.queries[0]?.text ?? 'warmup')])

  for (const query of set.queries) {
    const text = (candidate.queryPrefix ?? '') + query.text
    let queryVector: number[] | undefined
    for (let r = 0; r < LATENCY_REPEATS; r++) {
      const start = performance.now()
      const [vec] = await embedder.embed([text])
      latencies.push(performance.now() - start)
      if (r === 0) queryVector = vec
    }
    const ranked = rankBySimilarity(queryVector!, embedded)

    const relevant = new Set(query.relevant)
    const slice = classifySlice(query, passageLangById)
    recall10[slice].push(recallAtK(ranked, relevant, 10))
    recall3[slice].push(recallAtK(ranked, relevant, 3))
    recall1.push(recallAtK(ranked, relevant, 1))
    rr.push(reciprocalRank(ranked, relevant))
  }

  const bySlice = (r: Record<Slice, number[]>): Record<Slice, number> => ({
    de: mean(r.de),
    en: mean(r.en),
    cross: mean(r.cross),
  })
  const recallAt10BySlice = bySlice(recall10)
  const recallAt3BySlice = bySlice(recall3)
  const p50LatencyMs = percentile(latencies, 50)
  const p95LatencyMs = percentile(latencies, 95)

  const reasons: string[] = []
  for (const slice of ['de', 'en'] as const) {
    if (recall10[slice].length && recallAt10BySlice[slice] < GO_NO_GO.recallAt10MonoMin) {
      reasons.push(
        `${slice} Recall@10 ${recallAt10BySlice[slice].toFixed(2)} < ${GO_NO_GO.recallAt10MonoMin}`,
      )
    }
  }
  if (recall10.cross.length && recallAt10BySlice.cross < GO_NO_GO.recallAt10CrossMin) {
    reasons.push(
      `cross Recall@10 ${recallAt10BySlice.cross.toFixed(2)} < ${GO_NO_GO.recallAt10CrossMin}`,
    )
  }
  if (p95LatencyMs > GO_NO_GO.p95LatencyMsMax) {
    reasons.push(`p95 latency ${p95LatencyMs.toFixed(0)}ms > ${GO_NO_GO.p95LatencyMsMax}ms`)
  }

  return {
    model: candidate.id,
    recallAt10BySlice,
    recallAt3BySlice,
    recallAt1: mean(recall1),
    mrr: mean(rr),
    p50LatencyMs,
    p95LatencyMs,
    pass: reasons.length === 0,
    reasons,
  }
}

function printReport(reports: ModelReport[], recallWarning: string | null): void {
  console.log('\n=== Phase 0 — embedding recall benchmark ===\n')
  if (recallWarning) console.log(`⚠ ${recallWarning}\n`)
  for (const r of reports) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.model}`)
    console.log(
      `      Recall@10 (gate)  de=${r.recallAt10BySlice.de.toFixed(2)}  ` +
        `en=${r.recallAt10BySlice.en.toFixed(2)}  cross=${r.recallAt10BySlice.cross.toFixed(2)}`,
    )
    console.log(
      `      Recall@3  (discr.) de=${r.recallAt3BySlice.de.toFixed(2)}  ` +
        `en=${r.recallAt3BySlice.en.toFixed(2)}  cross=${r.recallAt3BySlice.cross.toFixed(2)}`,
    )
    console.log(
      `      Recall@1=${r.recallAt1.toFixed(2)}  MRR=${r.mrr.toFixed(2)}  ` +
        `query-embed p50=${r.p50LatencyMs.toFixed(0)}ms p95=${r.p95LatencyMs.toFixed(0)}ms`,
    )
    if (r.reasons.length) console.log(`      ↳ ${r.reasons.join('; ')}`)
    console.log('')
  }
  const go = reports.some((r) => r.pass)
  console.log(
    `VERDICT: ${go ? 'GO — at least one model clears the bar.' : 'NO-GO — escalate (see plan §11 Q1).'}`,
  )
  if (go && recallWarning) {
    console.log(
      '         (but recall is non-discriminating on this set — treat the GO as plumbing-only.)',
    )
  }
  console.log(
    '\nNote: latency here is query-embedding time only. Full find-then-expand search\n' +
      'latency at real corpus scale is measured in Phase 4, not this spike.\n',
  )
}

async function main(): Promise<void> {
  const set = loadEvalSet()
  const reports: ModelReport[] = []
  for (const candidate of CANDIDATE_MODELS) {
    console.error(`Evaluating ${candidate.id} …`)
    try {
      reports.push(await evaluateModel(candidate, set))
    } catch (err) {
      console.error(`  skipped: ${(err as Error).message}`)
    }
  }
  if (!reports.length) {
    throw new Error('No model could be evaluated. Did you `npm install @huggingface/transformers`?')
  }
  printReport(reports, recallDiscriminationWarning(set.passages.length, 10))
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
