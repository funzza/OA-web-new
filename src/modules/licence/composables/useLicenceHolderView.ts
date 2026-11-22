/**
 * 持证人视图共享状态（任务卡 T-0028，供证照查询/维护页持有人视图复用）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - Search.vue:531-534,669-717（getLicenceByHolder / confirmHolderSelect / processHolderData）
 * - Maintain.vue:1177-1225（同款逻辑）
 */

import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getLicenceByHolderApi } from '@/api/licence'
import type { LicenceHolderInfo } from '@/api/licence'
import type { LicenceHolderSummaryModel } from '../types'
import { buildHolderSummary } from './licencePure'

export function useLicenceHolderView() {
  /** 持有人查询参数（旧 personLicenceParams） */
  const personLicenceParams = reactive({ idCard: '', ownerName: '' })
  /** 持有人摘要 */
  const holderInfo = ref<LicenceHolderSummaryModel>({
    idCard: '',
    ownerName: '',
    sex: '',
    companyName: '',
    licenceNum: 0
  })
  /** 持有名下的证照及附件（旧 licenceAttachAndDetailList） */
  const holderLicenceList = ref<LicenceHolderInfo['list']>([])
  /** 多个候选持证人（旧 candidateHolders） */
  const candidateHolders = ref<LicenceHolderInfo[]>([])
  const selectedHolderIndex = ref<number | null>(null)
  const holderDialogVisible = ref(false)
  const loading = ref(false)

  /** 按持证人查询证照（旧 Search.vue:669-691 / Maintain.vue:1177-1199） */
  async function fetchLicenceByHolder() {
    loading.value = true
    try {
      const res = await getLicenceByHolderApi({ ...personLicenceParams })
      if (res == null || res.length === 0) {
        ElMessage.warning({ message: '未查询到该人员及相关证件，请检查搜索词', duration: 1500 })
        return
      }
      if (res.length > 1) {
        candidateHolders.value = res
        selectedHolderIndex.value = null
        holderDialogVisible.value = true
        return
      }
      processHolderData(res[0])
    } finally {
      loading.value = false
    }
  }

  /** 确认选择持证人（旧 Search.vue:693-698；修复 P1-9：未选择候选人时提示拦截） */
  function confirmHolderSelect() {
    if (selectedHolderIndex.value == null) {
      ElMessage.warning({ message: '请先选择需要查看的人员', duration: 1500 })
      return
    }
    const chosen = candidateHolders.value[selectedHolderIndex.value]
    if (chosen) {
      processHolderData(chosen)
      holderDialogVisible.value = false
    }
  }

  /** 处理持证人数据（旧 Search.vue:700-717 / Maintain.vue:1208-1218） */
  function processHolderData(holder: LicenceHolderInfo) {
    holderInfo.value = buildHolderSummary(holder)
    holderLicenceList.value = Array.isArray(holder.list) ? holder.list : []
    clearSearchParams()
  }

  /** 清空查询参数（旧 clearSearchParams） */
  function clearSearchParams() {
    personLicenceParams.idCard = ''
    personLicenceParams.ownerName = ''
  }

  return {
    personLicenceParams,
    holderInfo,
    holderLicenceList,
    candidateHolders,
    selectedHolderIndex,
    holderDialogVisible,
    loading,
    fetchLicenceByHolder,
    confirmHolderSelect,
    processHolderData,
    clearSearchParams
  }
}
