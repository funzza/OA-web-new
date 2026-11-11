/**
 * 项目合同台账附件预览/下载动作（任务卡 T-0034）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/common/js/utils/util.js:468-485 downLoadFile（取文件名后走同源免登预览页）
 * - src/common/js/utils/util.js:519-542 previewFile（onlinePreview 带 token/staffId/entId）
 * 新实现复用 src/api/file 既有工具（先例 T-0028），不新增 URL 明文 token 的模板/导出地址。
 * LI-113 ③ 仅约束模板下载与 Excel 导出；附件预览/下载沿用既有同源预览通道。
 */

import { useAuthStore } from '@/stores/auth'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'

export function useProjectContractFiles() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览（旧 util.previewFile） */
  function preview(fileId: number | string): void {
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

  /** 下载（旧 util.downLoadFile：取真实文件名失败时回退空串仍打开预览页） */
  async function download(fileId: number | string): Promise<void> {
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
