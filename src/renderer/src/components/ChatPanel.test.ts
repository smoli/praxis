// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { PraxisApi } from '../../../shared/api'
import { i18n } from '../i18n'
import ChatPanel from './ChatPanel.vue'

let chat: Mock

beforeEach(() => {
  i18n.global.locale.value = 'en'
  chat = vi.fn(async () => ({ reply: 'the answer', sessionId: 'sess-1' }))
  window.api = { chat } as unknown as PraxisApi & { getPathForFile(file: File): string }
})

describe('ChatPanel', () => {
  const mountPanel = () => mount(ChatPanel, { global: { plugins: [i18n] } })

  async function ask(wrapper: ReturnType<typeof mountPanel>, text: string): Promise<void> {
    await wrapper.find('input').setValue(text)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  it('shows the user message and the assistant reply', async () => {
    const wrapper = mountPanel()
    await ask(wrapper, 'what did we decide?')
    expect(wrapper.text()).toContain('what did we decide?')
    expect(wrapper.text()).toContain('the answer')
    expect(chat).toHaveBeenCalledWith('what did we decide?', undefined)
  })

  it('threads the session id into the next turn', async () => {
    const wrapper = mountPanel()
    await ask(wrapper, 'first')
    await ask(wrapper, 'second')
    expect(chat).toHaveBeenNthCalledWith(2, 'second', 'sess-1')
  })

  it('ignores an empty message', async () => {
    const wrapper = mountPanel()
    await ask(wrapper, '   ')
    expect(chat).not.toHaveBeenCalled()
  })
})
