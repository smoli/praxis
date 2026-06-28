<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const topics = ref<string[]>([])
const status = ref('')
const dragging = ref(false)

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
  const results = await window.api.ingestPaths(paths)
  const ok = results.filter((r) => r.status === 'ingested').length
  status.value = t('ingest.done', { ok, total: results.length })
  await refresh()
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
    <ul class="topics__list">
      <li v-for="topic in topics" :key="topic">{{ topic }}</li>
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
.topics__list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
}
</style>
