// Candidate local embedding models to benchmark. Final choice is the spike's
// output, not a foregone conclusion. ONNX builds (Xenova/*) run in transformers.js
// with no Python at runtime — the intended app runtime (plan A3).
//
// NOTE: e5-family models expect "query:" / "passage:" prefixes; getting these
// wrong silently tanks recall, so they are part of each candidate's config.

export interface Candidate {
  id: string
  /** Prepended to queries before embedding (e.g. 'query: '). */
  queryPrefix?: string
  /** Prepended to passages before embedding (e.g. 'passage: '). */
  passagePrefix?: string
  note: string
}

export const CANDIDATE_MODELS: Candidate[] = [
  {
    id: 'Xenova/multilingual-e5-base',
    queryPrefix: 'query: ',
    passagePrefix: 'passage: ',
    note: 'multilingual-e5-base — strong DE/EN retrieval; needs query/passage prefixes',
  },
  {
    id: 'Xenova/multilingual-e5-small',
    queryPrefix: 'query: ',
    passagePrefix: 'passage: ',
    note: 'multilingual-e5-small — faster, lower ceiling; latency reference',
  },
  {
    id: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
    note: 'light multilingual baseline — no prefixes',
  },
  // bge-m3 and jina-embeddings-v3 are strong candidates too; confirm a usable
  // ONNX build before adding (part of the spike's job).
]
