/**
 * 项目合同台账附件预览/下载动作
 * LI-113 ③ 仅约束模板下载与 Excel 导出；附件预览/下载沿用既有同源预览通道
 * （经平台 openProtectedFilePreview 收口，落实 SEC-006 不拼接 URL 明文 token）。
 */

import { useAuthStore } from '@/stores/auth'
import { openProtectedFilePreview } from '@/core/platform'

export function useProjectContractFiles() {
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  /** 在线预览 */
  function preview(fileId: number | string): void {
    if (fileId === '' || fileId === null || fileId === undefined) return
    void openProtectedFilePreview({
      fileId,
      mode: 'preview',
      staffId: authStore?.userInfo?.staffId ?? null,
      entId: authStore?.userInfo?.entId ?? null
    })
  }

  /** 下载（取真实文件名失败时由平台适配器回退空串并打开同源免登下载通道） */
  async function download(fileId: number | string): Promise<void> {
    if (fileId === '' || fileId === null || fileId === undefined) return
    await openProtectedFilePreview({
      fileId,
      mode: 'download'
    })
  }

  return { preview, download }
}
