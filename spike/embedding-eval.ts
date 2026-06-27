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

interface ModelReport {
  model: string
  recallAt10BySlice: Record<Slice, number>
  recallAt5: number
  mrr: number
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
  const embedded: Embedded[] = set.passages.map((p, i) => ({ id: p.id, vector: passageVectors[i]! }))

  const recall10: Record<Slice, number[]> = { de: [], en: [], cross: [] }
  const recall5: number[] = []
  const rr: number[] = []
  const latencies: number[] = []

  for (const query of set.queries) {
    const start = performance.now()
    const [queryVector] = await embedder.embed([(candidate.queryPrefix ?? '') + query.text])
    const ranked = rankBySimilarity(queryVector!, embedded)
    latencies.push(performance.now() - start)

    const relevant = new Set(query.relevant)
    recall10[classifySlice(query, passageLangById)].push(recallAtK(ranked, relevant, 10))
    recall5.push(recallAtK(ranked, relevant, 5))
    rr.push(reciprocalRank(ranked, relevant))
  }

  const recallAt10BySlice: Record<Slice, number> = {
    de: mean(recall10.de),
    en: mean(recall10.en),
    cross: mean(recall10.cross),
  }
  const p95LatencyMs = percentile(latencies, 95)

  const reasons: string[] = []
  for (const slice of ['de', 'en'] as const) {
    if (recall10[slice].length && recallAt10BySlice[slice] < GO_NO_GO.recallAt10MonoMin) {
      reasons.push(`${slice} Recall@10 ${recallAt10BySlice[slice].toFixed(2)} < ${GO_NO_GO.recallAt10MonoMin}`)
    }
  }
  if (recall10.cross.length && recallAt10BySlice.cross < GO_NO_GO.recallAt10CrossMin) {
    reasons.push(`cross Recall@10 ${recallAt10BySlice.cross.toFixed(2)} < ${GO_NO_GO.recallAt10CrossMin}`)
  }
  if (p95LatencyMs > GO_NO_GO.p95LatencyMsMax) {
    reasons.push(`p95 latency ${p95LatencyMs.toFixed(0)}ms > ${GO_NO_GO.p95LatencyMsMax}ms`)
  }

  return {
    model: candidate.id,
    recallAt10BySlice,
    recallAt5: mean(recall5),
    mrr: mean(rr),
    p95LatencyMs,
    pass: reasons.length === 0,
    reasons,
  }
}

function printReport(reports: ModelReport[]): void {
  console.log('\n=== Phase 0 — embedding recall benchmark ===\n')
  for (const r of reports) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.model}`)
    console.log(
      `      Recall@10  de=${r.recallAt10BySlice.de.toFixed(2)}  ` +
        `en=${r.recallAt10BySlice.en.toFixed(2)}  cross=${r.recallAt10BySlice.cross.toFixed(2)}`,
    )
    console.log(`      Recall@5=${r.recallAt5.toFixed(2)}  MRR=${r.mrr.toFixed(2)}  p95=${r.p95LatencyMs.toFixed(0)}ms`)
    if (r.reasons.length) console.log(`      ↳ ${r.reasons.join('; ')}`)
    console.log('')
  }
  const go = reports.some((r) => r.pass)
  console.log(`VERDICT: ${go ? 'GO — at least one model clears the bar.' : 'NO-GO — escalate (see plan §11 Q1).'}\n`)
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
  printReport(reports)
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
