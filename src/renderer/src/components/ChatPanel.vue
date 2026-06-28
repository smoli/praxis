<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { renderMarkdown } from '../lib/markdown'

interface Message {
  role: 'user' | 'assistant'
  text: string
}

const { t } = useI18n()
const messages = ref<Message[]>([])
const input = ref('')
const sessionId = ref<string | undefined>(undefined)
const sending = ref(false)

async function send(): Promise<void> {
  const text = input.value.trim()
  if (text.length === 0 || sending.value) return

  messages.value.push({ role: 'user', text })
  input.value = ''
  sending.value = true
  try {
    const reply = await window.api.chat(text, sessionId.value)
    sessionId.value = reply.sessionId
    messages.value.push({ role: 'assistant', text: reply.reply })
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="chat">
    <h2 class="shell__col-title">{{ t('shell.columns.chat') }}</h2>
    <ul class="chat__messages">
      <li v-for="(m, i) in messages" :key="i" :class="`chat__msg chat__msg--${m.role}`">
        <!-- eslint-disable-next-line vue/no-v-html (sanitized in renderMarkdown) -->
        <div v-if="m.role === 'assistant'" class="chat__md" v-html="renderMarkdown(m.text)"></div>
        <template v-else>{{ m.text }}</template>
      </li>
      <li v-if="sending" class="chat__msg chat__msg--pending">{{ t('chat.thinking') }}</li>
    </ul>
    <form class="chat__form" @submit.prevent="send">
      <input
        v-model="input"
        class="chat__input"
        :placeholder="t('chat.placeholder')"
        aria-label="chat"
        :disabled="sending"
      />
      <button type="submit" :disabled="sending">{{ t('chat.send') }}</button>
    </form>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: 100%;
  min-height: 0;
}
.chat__messages {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.chat__msg {
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  white-space: pre-wrap;
  max-width: 90%;
}
.chat__msg--user {
  align-self: flex-end;
  background: #4a90d9;
  color: white;
}
.chat__msg--assistant {
  align-self: flex-start;
  background: #f0f0f0;
}
.chat__msg--pending {
  align-self: flex-start;
  color: #888;
  font-style: italic;
}
/* rendered Markdown (v-html escapes scoped styles, so reach in with :deep) */
.chat__md :deep(:first-child) {
  margin-top: 0;
}
.chat__md :deep(:last-child) {
  margin-bottom: 0;
}
.chat__md :deep(pre) {
  background: #fff;
  padding: 0.4rem;
  border-radius: 4px;
  overflow: auto;
}
.chat__md :deep(code) {
  background: #fff;
  padding: 0 0.2rem;
  border-radius: 3px;
}
.chat__form {
  display: flex;
  gap: 0.5rem;
}
.chat__input {
  flex: 1;
}
</style>
