// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PraxisApi, WorkspaceInfo } from '../../shared/api'
import App from './App.vue'
import { i18n } from './i18n'
import { useLocaleStore } from './stores/locale'
import { useWorkspaceStore } from './stores/workspace'

const open: WorkspaceInfo = { path: '/ws', name: 'ws', openedAt: 1 }

function stubApi(current: WorkspaceInfo | null): void {
  window.api = {
    currentWorkspace: vi.fn(async () => current),
    recentWorkspaces: vi.fn(async () => []),
    openWorkspaceDialog: vi.fn(),
    openWorkspace: vi.fn(),
    search: vi.fn(async () => []),
    expand: vi.fn(),
    getSource: vi.fn(),
    listTopics: vi.fn(async () => []),
    ingestPaths: vi.fn(async () => []),
    chat: vi.fn(),
    getPathForFile: vi.fn(() => ''),
  } as unknown as PraxisApi & { getPathForFile(file: File): string }
}

describe('App', () => {
  let pinia: Pinia
  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
    i18n.global.locale.value = 'en'
  })
  const mountApp = () => mount(App, { global: { plugins: [i18n, pinia] } })

  it('shows the start page when no workspace is open', () => {
    stubApi(null)
    expect(mountApp().text()).toContain('Open a workspace')
  })

  it('shows the three-column shell when a workspace is open', () => {
    stubApi(open)
    useWorkspaceStore().current = open // render the shell synchronously
    const text = mountApp().text()
    expect(text).toContain('Topics')
    expect(text).toContain('Content')
    expect(text).toContain('Chat')
  })

  it('switches the shell labels to German', async () => {
    stubApi(open)
    useWorkspaceStore().current = open
    const wrapper = mountApp()
    useLocaleStore().setLocale('de')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Themen')
  })
})
