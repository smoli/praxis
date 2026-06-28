// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { PraxisApi } from '../../../shared/api'
import { i18n } from '../i18n'
import TopicsPanel from './TopicsPanel.vue'

let api: { listTopics: Mock; ingestPaths: Mock; piecesByTopic: Mock; getPathForFile: Mock }
let pinia: Pinia

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  i18n.global.locale.value = 'en'
  api = {
    listTopics: vi.fn(async () => ['arch', 'storage']),
    ingestPaths: vi.fn(async () => [{ path: '/x/a.md', status: 'ingested', sourceId: 's1' }]),
    piecesByTopic: vi.fn(async () => []),
    getPathForFile: vi.fn((f: { path?: string }) => f.path ?? '/x/a.md'),
  }
  window.api = api as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('TopicsPanel', () => {
  const mountPanel = () => mount(TopicsPanel, { global: { plugins: [i18n, pinia] } })

  it('lists topics on mount', async () => {
    const wrapper = mountPanel()
    await flushPromises()
    expect(wrapper.text()).toContain('arch')
    expect(wrapper.text()).toContain('storage')
  })

  it('ingests dropped files and refreshes topics', async () => {
    const wrapper = mountPanel()
    await flushPromises()
    api.listTopics.mockResolvedValue(['arch', 'storage', 'new'])

    const file = { name: 'a.md', path: '/x/a.md' }
    await wrapper.find('.topics').trigger('drop', { dataTransfer: { files: [file] } })
    await flushPromises()

    expect(api.getPathForFile).toHaveBeenCalledWith(file)
    expect(api.ingestPaths).toHaveBeenCalledWith(['/x/a.md'])
    expect(wrapper.text()).toContain('Added 1 of 1')
    expect(wrapper.text()).toContain('new') // topics refreshed after ingest
  })

  it('ignores a drop with no files', async () => {
    const wrapper = mountPanel()
    await flushPromises()
    await wrapper.find('.topics').trigger('drop', { dataTransfer: { files: [] } })
    await flushPromises()
    expect(api.ingestPaths).not.toHaveBeenCalled()
  })
})
