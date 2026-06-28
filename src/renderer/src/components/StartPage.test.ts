// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { PraxisApi, WorkspaceInfo } from '../../../shared/api'
import { i18n } from '../i18n'
import StartPage from './StartPage.vue'

const ws = (path: string, name: string): WorkspaceInfo => ({ path, name, openedAt: Date.now() })
let api: {
  openWorkspaceDialog: Mock
  openWorkspace: Mock
  recentWorkspaces: Mock
  currentWorkspace: Mock
}

beforeEach(() => {
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  api = {
    openWorkspaceDialog: vi.fn(async () => ws('/picked', 'picked')),
    openWorkspace: vi.fn(async (p: string) => ws(p, 'recent')),
    recentWorkspaces: vi.fn(async () => [ws('/Users/x/notes', 'notes')]),
    currentWorkspace: vi.fn(async () => null),
  }
  window.api = api as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('StartPage', () => {
  const mountPage = () => mount(StartPage, { global: { plugins: [i18n] } })

  it('lists recent workspaces with name and path', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('notes')
    expect(wrapper.text()).toContain('/Users/x/notes')
  })

  it('opens a folder via the dialog', async () => {
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.find('.start__open').trigger('click')
    expect(api.openWorkspaceDialog).toHaveBeenCalled()
  })

  it('opens a recent workspace on click', async () => {
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.find('.start__recent').trigger('click')
    expect(api.openWorkspace).toHaveBeenCalledWith('/Users/x/notes')
  })
})
