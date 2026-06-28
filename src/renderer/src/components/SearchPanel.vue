<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useSearchStore } from '../stores/search'

const { t } = useI18n()
const store = useSearchStore()
const { query, hits, expansion, activeTopic } = storeToRefs(store)
</script>

<template>
  <div class="search">
    <form class="search__form" @submit.prevent="store.search()">
      <input
        v-model="query"
        class="search__input"
        :placeholder="t('search.placeholder')"
        aria-label="search"
      />
      <button type="submit">{{ t('search.action') }}</button>
    </form>
    <p v-if="activeTopic" class="search__topic">
      {{ t('search.browsingTopic', { topic: activeTopic }) }}
    </p>
    <ul class="search__results">
      <li v-for="hit in hits" :key="hit.pieceId">
        <button type="button" class="search__hit" @click="store.select(hit)">{{ hit.text }}</button>
      </li>
    </ul>
    <pre v-if="expansion" class="search__expansion">{{ expansion }}</pre>
  </div>
</template>

<style scoped>
.search {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: 100%;
  min-height: 0;
}
.search__form {
  display: flex;
  gap: 0.5rem;
}
.search__input {
  flex: 1;
}
.search__results {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
}
.search__hit {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.25rem 0;
  background: none;
  border: none;
  cursor: pointer;
}
.search__expansion {
  white-space: pre-wrap;
  background: #f6f6f6;
  padding: 0.5rem;
  overflow: auto;
}
</style>
