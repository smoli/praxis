// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PraxisApi } from '../../../shared/api'
import { i18n } from '../i18n'
import SearchPanel from './SearchPanel.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  window.api = {
    search: vi.fn(async () => [
      { pieceId: 'p1', sourceId: 's1', text: 'local-first fact', topics: [], distance: 0 },
    ]),
    expand: vi.fn(async () => ({
      level: 'section',
      sourceId: 's1',
      text: 'the enclosing section',
    })),
    getSource: vi.fn(async () => ''),
    listTopics: vi.fn(async () => []),
  } as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('SearchPanel', () => {
  const mountPanel = () => mount(SearchPanel, { global: { plugins: [i18n] } })

  it('searches on submit and lists the hits', async () => {
    const wrapper = mountPanel()
    await wrapper.find('input').setValue('local-first')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('local-first fact')
  })

  it('clicking a hit shows its expansion', async () => {
    const wrapper = mountPanel()
    await wrapper.find('input').setValue('local-first')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    await wrapper.find('.search__hit').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('the enclosing section')
  })
})
