/**
 * 员工入职 / 员工合同签署共用的合同行与附件用印交互状态
 *
 * 收口两个表单完全一致的行为：增删合同行、用印开关与选章、附件上传/删除/预览/下载、
 * 线上签章启用状态与已签章附件（onlineSealAttachInfos）；表单专属编排放在各自 composable。
 */

import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { uploadAttachmentApi, type UploadedFileItem } from '@/api/file'
import { openProtectedFilePreview } from '@/core/platform'
import { getEsignEnableStatusApi } from '@/api/flow/hr-staff'
import { useAuthStore } from '@/stores/auth'
import type { HrStaffContractAttach, HrStaffContractRow } from '../../types'
import type { SealSettingItem } from '@/api/signature'
import { createEmptyContractRow } from './entryContractSignPure'

/** 允许在未挂载 pinia 的隔离环境下容错（与 OaAttachmentUpload 同口径） */
function useAuthStoreSafe() {
  try {
    return useAuthStore()
  } catch {
    return null
  }
}

export function useContractSignShared() {
  const authStore = useAuthStoreSafe()

  /** 合同/协议动态行：初始即有一行（旧 data 均带一行空行） */
  const contractInfos = ref<HrStaffContractRow[]>([createEmptyContractRow()])

  /** 线上签章启用状态（esignSettingController/getEnableStatus） */
  const settingEnableStatus = ref(false)

  /** 已生成的线上签章附件（onlineSealAttachInfos） */
  const signedAttachs = ref<UploadedFileItem[]>([])

  /** 选择用印弹窗状态 */
  const sealDialogVisible = ref(false)
  const sealTarget = ref<{ rowIndex: number; attach: HrStaffContractAttach } | null>(null)

  /** 旧 StaffEntryApply.vue:926-934 / StaffContractSignApply.vue:754-762：添加合同信息 */
  function addNewForm() {
    contractInfos.value.push(createEmptyContractRow())
  }

  /** 旧 StaffEntryApply.vue:936-938 / StaffContractSignApply.vue:781-783：删除合同信息 */
  function deleteContractInfo(index: number) {
    contractInfos.value.splice(index, 1)
  }

  /**
   * 「无需盖章 / 需要盖章」开关
   * 复刻旧 StaffEntryApply.vue:1013-1030 / StaffContractSignApply.vue:785-802：
   * status 为 true（无需盖章）时清空 sealList，否则仅置位 disableSignStatus
   */
  function toggleSignStatus(attach: HrStaffContractAttach, status: boolean) {
    attach.disableSignStatus = status
    if (status) {
      attach.sealList = []
    }
  }

  /** 旧 StaffEntryApply.vue:1005-1011 / StaffContractSignApply.vue:764-770：打开选章弹窗 */
  function openSealDialog(rowIndex: number, attach: HrStaffContractAttach) {
    sealTarget.value = { rowIndex, attach }
    sealDialogVisible.value = true
  }

  /** 旧 StaffEntryApply.vue:1039-1042 / StaffContractSignApply.vue:749-752：确认用印 */
  function confirmSealSelection(items: SealSettingItem[]) {
    const target = sealTarget.value
    if (target) {
      target.attach.sealList = items
    }
    sealTarget.value = null
    sealDialogVisible.value = false
  }

  function cancelSealSelection() {
    sealTarget.value = null
    sealDialogVisible.value = false
  }

  /** 旧 StaffEntryApply.vue:1054-1056 / StaffContractSignApply.vue:806-808：删除行内附件 */
  function deleteContractAttach(rowIndex: number, attachIndex: number) {
    contractInfos.value[rowIndex]?.attachs?.splice(attachIndex, 1)
  }

  /**
   * 上传合同/协议附件
   * 复刻旧 StaffEntryApply.vue:1066-1084 / StaffContractSignApply.vue:818-836：
   * 上传成功即 push 且 disableSignStatus 置 false
   * 差异：旧代码上传失败无提示（Promise 裸奔），此处补错误提示
   */
  async function uploadContractAttach(rowIndex: number, files: File[]) {
    const row = contractInfos.value[rowIndex]
    if (!row || !files.length) return
    try {
      const uploaded = await uploadAttachmentApi(files)
      uploaded.forEach((item) => {
        ;(row.attachs as HrStaffContractAttach[]).push({ ...item, disableSignStatus: false })
      })
    } catch {
      ElMessage.error('合同/协议附件上传失败')
    }
  }

  /** 经平台受保护文件通道打开在线预览（token 仅为过渡兼容保留，平台层按 SEC-006 忽略） */
  async function previewFile(fileId: number | string) {
    await openProtectedFilePreview({
      fileId,
      mode: 'preview',
      token: authStore?.token ?? null,
      staffId: authStore?.userInfo?.staffId ?? null,
      entId: authStore?.userInfo?.entId ?? null
    })
  }

  /** 经平台受保护文件通道跳转免登下载页（平台层统一回源文件名） */
  async function downloadFile(fileId: number | string) {
    await openProtectedFilePreview({
      fileId,
      mode: 'download'
    })
  }

  /** 拉取线上签章启用状态 */
  async function loadSignEnableStatus() {
    try {
      settingEnableStatus.value = await getEsignEnableStatusApi()
    } catch {
      settingEnableStatus.value = false
    }
  }

  return {
    contractInfos,
    settingEnableStatus,
    signedAttachs,
    sealDialogVisible,
    sealTarget,
    addNewForm,
    deleteContractInfo,
    toggleSignStatus,
    openSealDialog,
    confirmSealSelection,
    cancelSealSelection,
    deleteContractAttach,
    uploadContractAttach,
    previewFile,
    downloadFile,
    loadSignEnableStatus
  }
}
