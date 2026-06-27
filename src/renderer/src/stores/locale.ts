import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Locale } from '../i18n'

/** The user's selected UI locale. The shell mirrors this into vue-i18n. */
export const useLocaleStore = defineStore('locale', () => {
  const locale = ref<Locale>('en')

  function setLocale(next: Locale): void {
    locale.value = next
  }

  return { locale, setLocale }
})
