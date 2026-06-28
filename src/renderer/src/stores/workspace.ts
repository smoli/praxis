import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { WorkspaceInfo } from '../../../shared/api'

/** The open workspace + recents; the app shows the start page until one is open. */
export const useWorkspaceStore = defineStore('workspace', () => {
  const current = ref<WorkspaceInfo | null>(null)
  const recents = ref<WorkspaceInfo[]>([])

  async function load(): Promise<void> {
    current.value = await window.api.currentWorkspace()
    recents.value = await window.api.recentWorkspaces()
  }

  /** Pick a folder; returns the opened workspace (or null if cancelled). */
  async function openDialog(): Promise<WorkspaceInfo | null> {
    const info = await window.api.openWorkspaceDialog()
    if (info) {
      current.value = info
      recents.value = await window.api.recentWorkspaces()
    }
    return info
  }

  async function open(path: string): Promise<void> {
    current.value = await window.api.openWorkspace(path)
    recents.value = await window.api.recentWorkspaces()
  }

  return { current, recents, load, openDialog, open }
})
