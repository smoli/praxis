<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ChatPanel from './components/ChatPanel.vue'
import SearchPanel from './components/SearchPanel.vue'
import StartPage from './components/StartPage.vue'
import TopicsPanel from './components/TopicsPanel.vue'
import { SUPPORTED_LOCALES } from './i18n'
import { useLocaleStore } from './stores/locale'
import { useWorkspaceStore } from './stores/workspace'

const { t, locale } = useI18n()
const { locale: selectedLocale } = storeToRefs(useLocaleStore())
const { current } = storeToRefs(useWorkspaceStore())

// The locale store is the source of truth; mirror it into vue-i18n.
watch(selectedLocale, (next) => (locale.value = next), { immediate: true })

onMounted(() => useWorkspaceStore().load())
</script>

<template>
  <StartPage v-if="!current" />
  <div v-else class="shell">
    <header class="shell__header">
      <h1>{{ t('app.title') }}</h1>
      <p>{{ t('shell.tagline') }}</p>
      <label class="shell__lang">
        {{ t('language.label') }}
        <select v-model="selectedLocale">
          <option v-for="loc in SUPPORTED_LOCALES" :key="loc" :value="loc">
            {{ t(`language.${loc}`) }}
          </option>
        </select>
      </label>
    </header>
    <main class="shell__columns">
      <section class="shell__col shell__col--topics">
        <TopicsPanel />
      </section>
      <section class="shell__col shell__col--content">
        <h2 class="shell__col-title">{{ t('shell.columns.content') }}</h2>
        <SearchPanel />
      </section>
      <section class="shell__col shell__col--chat">
        <ChatPanel />
      </section>
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  margin: 0;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
}
.shell__header {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #ddd;
}
.shell__columns {
  display: grid;
  grid-template-columns: 1fr 2fr 1fr;
  flex: 1;
  min-height: 0;
}
.shell__col {
  padding: 1rem;
  overflow: auto;
}
.shell__col--topics,
.shell__col--content {
  border-right: 1px solid #ddd;
}
</style>
