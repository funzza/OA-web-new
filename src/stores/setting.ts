/**
 * 用户偏好与系统设置状态 Store
 * 依据：旧前端 src/store/modules/frame/setting/index.js 及 opus-design-system-spec.md §3.2
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { swStorage } from '@/core/storage'

export const useSettingStore = defineStore('setting', () => {
  const voiceStatus = ref<boolean>(swStorage.get<boolean>('voiceStatus') ?? true)
  const msgWinAllowed = ref<boolean>(swStorage.get<boolean>('msgWinAllowed') ?? true)
  const sidebarCollapsed = ref<boolean>(swStorage.get<boolean>('sidebarCollapsed') ?? false)

  function setVoice(status: boolean): void {
    voiceStatus.value = status
    swStorage.set('voiceStatus', status)
  }

  function toggleVoice(): void {
    setVoice(!voiceStatus.value)
  }

  function setMsgWin(allowed: boolean): void {
    msgWinAllowed.value = allowed
    swStorage.set('msgWinAllowed', allowed)
  }

  function toggleMsgWin(): void {
    setMsgWin(!msgWinAllowed.value)
  }

  function setSidebarCollapsed(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed
    swStorage.set('sidebarCollapsed', collapsed)
  }

  function toggleSidebarCollapsed(): void {
    setSidebarCollapsed(!sidebarCollapsed.value)
  }

  return {
    voiceStatus,
    msgWinAllowed,
    sidebarCollapsed,
    setVoice,
    toggleVoice,
    setMsgWin,
    toggleMsgWin,
    setSidebarCollapsed,
    toggleSidebarCollapsed
  }
})
