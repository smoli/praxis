<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWorkspaceStore } from '../stores/workspace'

const { t } = useI18n()
const store = useWorkspaceStore()
const { recents } = storeToRefs(store)

onMounted(() => store.load())

function ago(epochMs: number): string {
  const hours = Math.floor((Date.now() - epochMs) / 3_600_000)
  if (hours < 1) return 'just now'
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}
</script>

<template>
  <div class="start">
    <div class="start__panel">
      <p class="start__brand">PRAXIS</p>
      <h1 class="start__title">{{ t('start.tagline') }}</h1>

      <button class="start__open" @click="store.openDialog()">{{ t('start.openFolder') }}</button>

      <section v-if="recents.length > 0" class="start__recents">
        <h2 class="start__recents-title">{{ t('start.recent') }}</h2>
        <ul class="start__list">
          <li v-for="ws in recents" :key="ws.path">
            <button class="start__recent" @click="store.open(ws.path)">
              <span class="start__recent-text">
                <span class="start__recent-name">{{ ws.name }}</span>
                <span class="start__recent-path">{{ ws.path }}</span>
              </span>
              <span class="start__recent-ago">{{ ago(ws.openedAt) }}</span>
            </button>
          </li>
        </ul>
      </section>
      <p v-else class="start__empty">{{ t('start.empty') }}</p>
    </div>
  </div>
</template>

<style scoped>
.start {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
}
.start__panel {
  width: min(560px, 90vw);
}
.start__brand {
  margin: 0;
  font-size: 0.8rem;
  letter-spacing: 0.18em;
  color: #b4531f;
  font-weight: 700;
}
.start__title {
  margin: 0.25rem 0 1.25rem;
  font-size: 2rem;
}
.start__open {
  background: #b4531f;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 1rem;
  font-weight: 600;
  cursor: pointer;
}
.start__recents {
  margin-top: 1.5rem;
}
.start__recents-title {
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: #888;
  text-transform: uppercase;
}
.start__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.start__recent {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  text-align: left;
  background: #f3ede6;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 0.9rem;
  cursor: pointer;
}
.start__recent-text {
  display: flex;
  flex-direction: column;
}
.start__recent-name {
  font-weight: 600;
}
.start__recent-path {
  font-size: 0.8rem;
  color: #888;
}
.start__recent-ago {
  font-size: 0.8rem;
  color: #888;
}
.start__empty {
  margin-top: 1rem;
  color: #888;
}
</style>
