/**
 * 台账附件预览/下载共享动作（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/common/js/utils/util.js:468-485 downLoadFile（先取文件名再走同源免登预览页）
 * - src/common/js/utils/util.js:519-542 previewFile（onlinePreview 带 token/staffId/entId）
 * 新实现收口至 src/api/file 既有工具（先例见 licence/useLicenceFileActions.ts），
 * 不新增 URL 明文 token 拼接（LI-112④）。
 */

import { useAuthStore } from '@/stores/auth'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'

export function useLedgerFileActions() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览（旧 previewFile） */
  function preview(fileId: number | string) {
    if (fileId === '' || fileId === null || fileId === undefined) return
    const url = buildOnlinePreviewUrl({
      fileId,
      token: authStore?.token ?? null,
      staffId: authStore?.userInfo?.staffId ?? null,
      entId: authStore?.userInfo?.entId ?? null
    })
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 下载（旧 downLoadFile：取真实文件名失败时回退空串仍打开预览页） */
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
