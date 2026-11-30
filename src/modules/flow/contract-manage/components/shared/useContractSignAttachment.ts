/**
 * 合同电子签章附件区交互逻辑（T-0099 共享组件内部 composable）
 * 收口附件上传、安全预览/下载（经 @/core/platform/file）、外链辅助定位（经 @/core/platform/navigation）、
 * 用印选章与单据/附件签章进度弹窗状态管理。
 */
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { uploadAttachmentApi } from '@/api/file'
import {
  getContractSignFlowDetailByFileIdApi,
  getContractSignFlowDetailByWfInstIdApi
} from '@/api/flow/contract-manage'
import type { SealSettingItem, SignFlowDetail } from '@/api/signature'
import { openProtectedFilePreview } from '@/core/platform/file'
import { openExternalUrl } from '@/core/platform/navigation'
import { useAuthStore } from '@/stores/auth'
import type { ContractSealInfo, ContractSignAttachItem } from '../../types'
import { hasNonEmptyValue, normalizeSealPositionUrl } from '../../utils/contractManagePure'

function useAuthStoreSafe() {
  try {
    return useAuthStore()
  } catch {
    return null
  }
}

function toContractSealInfo(item: SealSettingItem): ContractSealInfo {
  return {
    seqId: item.seqId ?? '',
    sealCode: item.sealCode,
    sealName: item.sealName,
    sealType: item.sealType,
    ownershipOfSeal: item.ownershipOfSeal,
    relevanceEntity: item.relevanceEntity,
    relevanceEntityName: item.relevanceEntityName,
    remark: item.remark,
    createManName: item.createManName,
    state: item.state
  }
}

export function isContractAttachSigned(
  item: ContractSignAttachItem,
  settingEnableStatus: boolean
): boolean {
  return settingEnableStatus && String(item.positioned ?? item.signed ?? '') === '1'
}

export function isContractAttachPendingSign(
  item: ContractSignAttachItem,
  settingEnableStatus: boolean
): boolean {
  const pos = item.positioned ?? item.signed
  return (
    hasNonEmptyValue(pos) &&
    String(pos) === '0' &&
    settingEnableStatus &&
    (item.sealList?.length ?? 0) > 0
  )
}

export function isContractAttachNoSignNeeded(
  item: ContractSignAttachItem,
  settingEnableStatus: boolean
): boolean {
  const pos = item.positioned ?? item.signed
  return (
    hasNonEmptyValue(pos) &&
    String(pos) === '0' &&
    (!settingEnableStatus || (item.sealList?.length ?? 0) === 0)
  )
}

export function formatContractSealNames(item: ContractSignAttachItem): string {
  const list = Array.isArray(item.sealList) ? item.sealList : []
  return list
    .map((seal) => seal.sealName ?? '')
    .filter((name) => name !== '')
    .join('、')
}

export interface UseContractSignAttachmentOptions {
  /** 切单会话键（如表单加载代际号或 route.fullPath），变化时立即重置会话并作废在途请求 */
  getSessionKey?: () => number | string | null | undefined
  /** 当前流程实例 ID，未传 sessionKey 时作为兜底切单标识 */
  getWfInstId?: () => number | string | null | undefined
}

function normalizeWfInstId(val: number | string | null | undefined): string {
  if (val === null || val === undefined) return ''
  return String(val).trim()
}

export function useContractSignAttachment(
  getList: () => ContractSignAttachItem[],
  emitList: (next: ContractSignAttachItem[]) => void,
  options?: UseContractSignAttachmentOptions
) {
  const authStore = useAuthStoreSafe()
  const uploading = ref(false)
  const sealDialogVisible = ref(false)
  const sealTargetIndex = ref(-1)

  const signFlowDialogVisible = ref(false)
  const signFlowLoading = ref(false)
  const signFlowDetail = ref<SignFlowDetail | null>(null)

  // 单调递增会话与异步请求代际号：切单或重入时作废旧单上传、选章与签章进度响应
  let sessionSeq = 0
  let uploadSeq = 0
  let signDetailSeq = 0
  let sealDialogSessionSeq = -1

  function resetSession() {
    sessionSeq += 1
    uploadSeq += 1
    signDetailSeq += 1
    uploading.value = false
    sealDialogVisible.value = false
    sealTargetIndex.value = -1
    sealDialogSessionSeq = -1
    signFlowDialogVisible.value = false
    signFlowLoading.value = false
    signFlowDetail.value = null
  }

  if (options?.getSessionKey || options?.getWfInstId) {
    watch(
      () => [options.getSessionKey?.(), options.getWfInstId?.()] as const,
      ([nextKey, nextWfInstId], [prevKey, prevWfInstId]) => {
        const hasSessionKey =
          (nextKey !== undefined && nextKey !== null) || (prevKey !== undefined && prevKey !== null)
        if (hasSessionKey) {
          if (nextKey !== prevKey) {
            resetSession()
          }
          return
        }
        const prevId = normalizeWfInstId(prevWfInstId)
        const nextId = normalizeWfInstId(nextWfInstId)
        if (prevId !== '' && prevId !== nextId) {
          resetSession()
        }
      },
      { flush: 'sync' }
    )
  }

  function updateAttachAt(
    index: number,
    updater: (item: ContractSignAttachItem) => ContractSignAttachItem
  ) {
    const next = getList().map((item, idx) => (idx === index ? updater(item) : item))
    emitList(next)
  }

  async function uploadFilesToAttachList(files: File[]) {
    if (files.length === 0) return
    const reqSession = sessionSeq
    const reqSeq = ++uploadSeq
    uploading.value = true
    try {
      const uploaded = await uploadAttachmentApi(files)
      if (reqSeq !== uploadSeq || reqSession !== sessionSeq) return
      const appended: ContractSignAttachItem[] = uploaded.map((item) => ({
        fileId: item.fileId,
        fileName: item.fileName,
        filePath: item.filePath,
        disableSignStatus: false,
        corporateSeal: false,
        sealList: []
      }))
      emitList([...getList(), ...appended])
    } catch {
      if (reqSeq !== uploadSeq || reqSession !== sessionSeq) return
      ElMessage.error('附件上传失败，请稍后重试')
    } finally {
      if (reqSeq === uploadSeq && reqSession === sessionSeq) {
        uploading.value = false
      }
    }
  }

  function removeAttachAt(index: number) {
    const next = [...getList()]
    next.splice(index, 1)
    emitList(next)
  }

  function toggleSignStatus(index: number, disableSign: boolean) {
    updateAttachAt(index, (item) =>
      disableSign
        ? { ...item, disableSignStatus: true, sealList: [], corporateSeal: false }
        : { ...item, disableSignStatus: false }
    )
  }

  function toggleCorporateSeal(index: number, nextValue: boolean) {
    updateAttachAt(index, (item) => ({ ...item, corporateSeal: nextValue }))
  }

  function openSealDialog(index: number) {
    sealTargetIndex.value = index
    sealDialogSessionSeq = sessionSeq
    sealDialogVisible.value = true
  }

  function handleSealConfirmed(items: SealSettingItem[]) {
    if (sealDialogSessionSeq !== sessionSeq) {
      sealDialogVisible.value = false
      sealTargetIndex.value = -1
      sealDialogSessionSeq = -1
      return
    }
    const targetIdx = sealTargetIndex.value
    const current = getList()
    if (targetIdx >= 0 && targetIdx < current.length) {
      const normalized = items
        .map(toContractSealInfo)
        .filter((seal) => hasNonEmptyValue(seal.seqId))
      updateAttachAt(targetIdx, (attach) => ({ ...attach, sealList: normalized }))
    }
    sealDialogVisible.value = false
    sealTargetIndex.value = -1
    sealDialogSessionSeq = -1
  }

  function cancelSeals() {
    sealDialogVisible.value = false
    sealTargetIndex.value = -1
    sealDialogSessionSeq = -1
  }

  async function previewFile(fileId: number | string, fileName?: string) {
    if (!hasNonEmptyValue(fileId)) return
    await openProtectedFilePreview({
      fileId,
      fileName,
      mode: 'preview',
      staffId: authStore?.userInfo?.staffId ?? null,
      entId: authStore?.userInfo?.entId ?? null
    })
  }

  async function downloadFile(fileId: number | string, fileName?: string) {
    if (!hasNonEmptyValue(fileId)) return
    await openProtectedFilePreview({
      fileId,
      fileName,
      mode: 'download'
    })
  }

  async function openPositionUrl(rawUrl: string | undefined) {
    const safeUrl = normalizeSealPositionUrl(rawUrl)
    if (!safeUrl) {
      ElMessage.warning('签章辅助定位地址无效或协议不受支持')
      return
    }
    const opened = await openExternalUrl(safeUrl)
    if (!opened) {
      ElMessage.warning('未能打开签章辅助定位地址')
    }
  }

  async function openFileSignDetail(fileId: number | string) {
    if (!hasNonEmptyValue(fileId)) return
    const reqSession = sessionSeq
    const reqSeq = ++signDetailSeq
    signFlowDetail.value = null
    signFlowDialogVisible.value = true
    signFlowLoading.value = true
    try {
      const detail = await getContractSignFlowDetailByFileIdApi(fileId)
      if (reqSeq !== signDetailSeq || reqSession !== sessionSeq) return
      signFlowDetail.value = detail
    } catch {
      if (reqSeq !== signDetailSeq || reqSession !== sessionSeq) return
      signFlowDetail.value = null
      ElMessage.error('获取附件签章进度失败')
    } finally {
      if (reqSeq === signDetailSeq && reqSession === sessionSeq) {
        signFlowLoading.value = false
      }
    }
  }

  async function openFlowSignDetail(wfInstId: number | string) {
    if (!hasNonEmptyValue(wfInstId)) return
    const reqSession = sessionSeq
    const reqSeq = ++signDetailSeq
    signFlowDetail.value = null
    signFlowDialogVisible.value = true
    signFlowLoading.value = true
    try {
      const detail = await getContractSignFlowDetailByWfInstIdApi(wfInstId)
      if (reqSeq !== signDetailSeq || reqSession !== sessionSeq) return
      signFlowDetail.value = detail
    } catch {
      if (reqSeq !== signDetailSeq || reqSession !== sessionSeq) return
      signFlowDetail.value = null
      ElMessage.error('获取单据签章进度失败')
    } finally {
      if (reqSeq === signDetailSeq && reqSession === sessionSeq) {
        signFlowLoading.value = false
      }
    }
  }

  return {
    uploading,
    sealDialogVisible,
    signFlowDialogVisible,
    signFlowLoading,
    signFlowDetail,
    resetSession,
    uploadFilesToAttachList,
    removeAttachAt,
    toggleSignStatus,
    toggleCorporateSeal,
    openSealDialog,
    handleSealConfirmed,
    confirmSeals: handleSealConfirmed,
    cancelSeals,
    previewFile,
    downloadFile,
    openPositionUrl,
    openFileSignDetail,
    openFlowSignDetail
  }
}
