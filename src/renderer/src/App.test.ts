// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App.vue'
import { i18n } from './i18n'
import { useLocaleStore } from './stores/locale'

describe('App shell', () => {
  let pinia: Pinia
  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
    i18n.global.locale.value = 'en'
  })

  function mountApp() {
    return mount(App, { global: { plugins: [i18n, pinia] } })
  }

  it('renders the three-column shell with English labels by default', () => {
    const text = mountApp().text()
    expect(text).toContain('Local-first knowledge')
    expect(text).toContain('Topics')
    expect(text).toContain('Content')
    expect(text).toContain('Chat')
  })

  it('switches every label to German when the locale store changes', async () => {
    const wrapper = mountApp()
    useLocaleStore().setLocale('de')
    await wrapper.vm.$nextTick()
    const text = wrapper.text()
    expect(text).toContain('Lokal-first Wissen')
    expect(text).toContain('Themen')
    expect(text).toContain('Inhalt')
  })
})
