import type { Lang, Query } from './types.js'

/**
 * Which recall slice a query belongs to:
 * - 'cross' if any of its relevant passages is in a different language than the
 *   query (the bilingual case we most need to validate),
 * - otherwise the query's own language ('de' | 'en').
 */
export type Slice = Lang | 'cross'

export function classifySlice(query: Query, passageLangById: Map<string, Lang>): Slice {
  for (const id of query.relevant) {
    const lang = passageLangById.get(id)
    if (lang && lang !== query.lang) return 'cross'
  }
  return query.lang
}
