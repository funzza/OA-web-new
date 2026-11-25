/**
 * 证照附件预览/下载共享动作
 * 统一经平台适配器 openProtectedFilePreview 收口在线预览与免登下载，
 * 严禁裸调 window.open 或拼接 URL 明文 token（LI-103 / SEC-006）。
 */

import { useAuthStore } from '@/stores/auth'
import { openProtectedFilePreview } from '@/core/platform'

export function useLicenceFileActions() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览（经平台适配器免凭据直链预览，SEC-006） */
  function preview(fileId: number | string) {
    if (fileId === '' || fileId === null || fileId === undefined) return
    void openProtectedFilePreview({
      fileId,
      mode: 'preview',
      staffId: authStore?.userInfo?.staffId,
      entId: authStore?.userInfo?.entId
    })
  }

  /** 下载（经平台适配器免登下载通道，文件名由平台解析器兜底） */
  async function download(fileId: number | string) {
    if (fileId === '' || fileId === null || fileId === undefined) return
    await openProtectedFilePreview({
      fileId,
      mode: 'download'
    })
  }

  return { preview, download }
}
