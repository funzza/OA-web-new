/**
 * 投标与检测模块附件预览 / 下载共享动作（任务卡 T-0030）
 * 对照旧前端 src/common/js/utils/util.js:468-485（downLoadFile）、:519-542（previewFile）
 * 新实现收口至 src/api/file 既有工具（先例见 licence 模块 useLicenceFileActions.ts），
 * 不新增 URL 明文 token 拼接（LI-109④ / LI-027 / LI-054）。
 */

import { useAuthStore } from '@/stores/auth'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'

export function useBidFileActions() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览（旧 previewFile：onlinePreview 带 token/staffId/entId） */
  function preview(fileId: number | string) {
    if (fileId === '' || fileId === null || fileId === undefined) return
    const url = buildOnlinePreviewUrl({
      fileId,
      token: authStore?.token,
      staffId: authStore?.userInfo?.staffId,
      entId: authStore?.userInfo?.entId
    })
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 下载（旧 downLoadFile：取真实文件名失败时回退空串仍打开同源免登下载通道） */
  async function download(fileId: number | string) {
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
