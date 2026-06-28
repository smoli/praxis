import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { SearchHit } from '../../../shared/api'

/** Drives the search UI: query → hits → select a hit → its expansion. */
export const useSearchStore = defineStore('search', () => {
  const query = ref('')
  const hits = ref<SearchHit[]>([])
  const selected = ref<SearchHit | null>(null)
  const expansion = ref('')
  const loading = ref(false)
  /** Set when browsing a topic (vs. a free-text search); shown as a label. */
  const activeTopic = ref<string | null>(null)

  async function search(): Promise<void> {
    activeTopic.value = null
    if (query.value.trim().length === 0) {
      hits.value = []
      return
    }
    loading.value = true
    try {
      hits.value = await window.api.search(query.value, { k: 10 })
    } finally {
      loading.value = false
    }
  }

  /** Browse a topic's pieces into the content list (introspection / discovery). */
  async function browseTopic(topic: string): Promise<void> {
    activeTopic.value = topic
    query.value = ''
    selected.value = null
    expansion.value = ''
    loading.value = true
    try {
      hits.value = await window.api.piecesByTopic(topic)
    } finally {
      loading.value = false
    }
  }

  async function select(hit: SearchHit): Promise<void> {
    selected.value = hit
    expansion.value = (await window.api.expand(hit.pieceId, 'section')).text
  }

  return { query, hits, selected, expansion, loading, activeTopic, search, browseTopic, select }
})
