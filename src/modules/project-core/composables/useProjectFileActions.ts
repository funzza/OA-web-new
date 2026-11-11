/**
 * 项目附件预览/下载动作（任务卡 T-0032，落实 LI-111④）
 * 对照旧前端：Edit.vue:1595-1602、Detail.vue:2434-2441 → util.downLoadFile / util.previewFile
 * 新仓复用 src/api/file 既有链路，不出现 URL 明文 token。
 */

import { useAuthStore } from '@/stores/auth'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'

export function useProjectFileActions() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览（旧 util.previewFile） */
  function preview(fileId: number | string | null | undefined): void {
    if (fileId === '' || fileId === null || fileId === undefined) return
    const url = buildOnlinePreviewUrl({
      fileId,
      token: authStore?.token,
      staffId: authStore?.userInfo?.staffId,
      entId: authStore?.userInfo?.entId
    })
    if (typeof window !== 'undefined') window.open(url, '_blank')
  }

  /** 下载（旧 util.downLoadFile：取真实文件名失败时回退空串仍打开预览页） */
  async function download(fileId: number | string | null | undefined): Promise<void> {
    if (fileId === '' || fileId === null || fileId === undefined) return
    let fileName = ''
    try {
      fileName = await getFileNameApi(fileId)
    } catch {
      fileName = ''
    }
    if (typeof window !== 'undefined') {
      window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')
    }
  }

  return { preview, download }
}
