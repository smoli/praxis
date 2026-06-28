<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { IngestResult } from '../../../shared/api'
import { useSearchStore } from '../stores/search'

const { t } = useI18n()
const search = useSearchStore()
const topics = ref<string[]>([])
const status = ref('')
const reports = ref<IngestResult[]>([])
const dragging = ref(false)

const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path

async function refresh(): Promise<void> {
  topics.value = await window.api.listTopics()
}

onMounted(refresh)

async function onDrop(event: DragEvent): Promise<void> {
  dragging.value = false
  const files = Array.from(event.dataTransfer?.files ?? [])
  const paths = files.map((file) => window.api.getPathForFile(file)).filter((p) => p.length > 0)
  if (paths.length === 0) return

  status.value = t('ingest.working', { n: paths.length })
  reports.value = []
  try {
    const results = await window.api.ingestPaths(paths)
    reports.value = results
    const ok = results.filter((r) => r.status === 'ingested').length
    status.value = t('ingest.done', { ok, total: results.length })
    await refresh()
  } catch (err) {
    status.value = t('ingest.failed', { error: (err as Error).message })
  }
}
</script>

<template>
  <div
    class="topics"
    :class="{ 'topics--dragging': dragging }"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop.prevent="onDrop"
  >
    <h2 class="shell__col-title">{{ t('shell.columns.topics') }}</h2>
    <p class="topics__hint">{{ t('ingest.dropHint') }}</p>
    <p v-if="status" class="topics__status">{{ status }}</p>
    <ul v-if="reports.length > 0" class="topics__reports">
      <li v-for="r in reports" :key="r.path" class="report" :class="`report--${r.status}`">
        <div class="report__head">
          <span class="report__name">{{ baseName(r.path) }}</span>
          <span class="report__status">{{ t(`ingest.status.${r.status}`) }}</span>
        </div>
        <div class="report__meta">
          <span v-if="r.method">{{ t('ingest.via', { method: r.method }) }}</span>
          <span v-if="r.pieceCount !== undefined">{{
            t('ingest.counts', { p: r.pieceCount, n: r.topicCount })
          }}</span>
        </div>
        <p v-for="(w, i) in r.warnings" :key="i" class="report__warn">{{ w }}</p>
        <p v-if="r.error" class="report__error">{{ r.error }}</p>
      </li>
    </ul>
    <ul class="topics__list">
      <li v-for="topic in topics" :key="topic">
        <button type="button" class="topics__topic" @click="search.browseTopic(topic)">
          {{ topic }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.topics {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: 100%;
  min-height: 0;
  border: 2px dashed transparent;
  border-radius: 6px;
  transition: border-color 0.15s ease;
}
.topics--dragging {
  border-color: #4a90d9;
  background: #f0f7ff;
}
.topics__hint {
  font-size: 0.85rem;
  color: #888;
  margin: 0;
}
.topics__status {
  font-size: 0.85rem;
  color: #4a90d9;
  margin: 0;
}
.topics__reports {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.report {
  font-size: 0.8rem;
  border-left: 3px solid #ccc;
  padding: 0.2rem 0 0.2rem 0.5rem;
}
.report--ingested {
  border-color: #3fae6a;
}
.report--empty,
.report--unsupported {
  border-color: #d9a13a;
}
.report--error {
  border-color: #d94a4a;
}
.report__head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}
.report__name {
  font-weight: 600;
  word-break: break-all;
}
.report__status {
  color: #666;
  white-space: nowrap;
}
.report__meta {
  display: flex;
  gap: 0.6rem;
  color: #888;
}
.report__warn {
  margin: 0.1rem 0 0;
  color: #b4791f;
}
.report__error {
  margin: 0.1rem 0 0;
  color: #c0392b;
}
.topics__list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
}
.topics__topic {
  display: block;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  padding: 0.2rem 0;
  cursor: pointer;
  color: inherit;
}
.topics__topic:hover {
  color: #4a90d9;
}
</style>
