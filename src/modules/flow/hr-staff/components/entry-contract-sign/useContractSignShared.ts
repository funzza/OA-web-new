/**
 * 员工入职 / 员工合同签署共用的合同行与附件用印交互状态
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 B
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 增删合同行：StaffEntryApply.vue:926-938、StaffContractSignApply.vue:754-762,781-783
 * - 用印开关与选章：StaffEntryApply.vue:1005-1047、StaffContractSignApply.vue:764-770,785-802,744-752
 * - 附件上传/删除/预览/下载：StaffEntryApply.vue:1053-1084、StaffContractSignApply.vue:805-836
 * - 线上签章启用状态：StaffEntryApply.vue:1032-1037、StaffContractSignApply.vue:734-738
 * - 已签章附件（onlineSealAttachInfos）：StaffEntryApply.vue:884、StaffContractSignApply.vue:574
 *
 * 只放两个表单完全一致的行为；表单专属编排放在各自 composable。
 */

import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  uploadAttachmentApi,
  buildOnlinePreviewUrl,
  buildNotLoginFilePreviewHashUrl,
  getFileNameApi,
  type UploadedFileItem
} from '@/api/file'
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
   * 上传成功即 push 且 disableSignStatus 置 false（旧 :1074/:826）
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

  /** 旧 util.js:519 previewFile → 新框架 buildOnlinePreviewUrl（对齐 OaAttachmentUpload） */
  function previewFile(fileId: number | string) {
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

  /** 旧 util.js:468-485 downLoadFile → 新框架 getFileNameApi + buildNotLoginFilePreviewHashUrl */
  async function downloadFile(fileId: number | string) {
    let fileName = ''
    try {
      fileName = await getFileNameApi(fileId)
    } catch {
      // 接口容错回退现有文件名
    }
    const url = buildNotLoginFilePreviewHashUrl(fileId, fileName)
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 旧 StaffEntryApply.vue:1032-1037 / StaffContractSignApply.vue:734-738 */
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
