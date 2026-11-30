/**
 * 合同用章申报审批备案新版数据加载辅助（4 组字典、电子签章全局开关、项目合同统计、材料预览）
 */
import { reactive, ref } from 'vue'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getEsignEnableStatusApi,
  getProjectContractStatsApi,
  pageProjectBillMaterialGroupApi
} from '@/api/flow/contract-manage'
import type {
  ContractCategoryDictCode,
  ContractDictOption,
  ProjectBillMaterialRow,
  ProjectContractStats
} from '../../types'
import { getContractBigCategoryDictCode, hasNonEmptyValue } from '../../utils/contractManagePure'

type DictMap = Record<ContractCategoryDictCode, ContractDictOption[]>

export function useContractCachetNewData() {
  const settingEnableStatus = ref(false)
  const rawContractStats = ref<ProjectContractStats | null>(null)
  const showProjectContractStats = ref(false)
  const statsLoading = ref(false)
  const materielList = ref<ProjectBillMaterialRow[]>([])

  const dictMap = reactive<DictMap>({
    humanContract: [],
    materialContract: [],
    mechanicalContract: [],
    otherContract: []
  })

  let dictLoaded = false
  let statsRequestSeq = 0
  let materialRequestSeq = 0

  async function loadContractDicts(): Promise<void> {
    if (dictLoaded) return
    const codes: ContractCategoryDictCode[] = [
      'humanContract',
      'materialContract',
      'mechanicalContract',
      'otherContract'
    ]
    const settled = await Promise.allSettled(codes.map((code) => getDictValuesApi(code)))
    settled.forEach((res, idx) => {
      const code = codes[idx]
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        dictMap[code] = res.value
          .filter((item) => hasNonEmptyValue(item.keyValue))
          .map((item) => ({
            keyValue: String(item.keyValue),
            valueName: item.valueName ?? ''
          }))
      }
    })
    dictLoaded = true
  }

  async function loadEsignEnableStatus(): Promise<void> {
    try {
      const enabled = await getEsignEnableStatusApi()
      settingEnableStatus.value = Boolean(enabled)
    } catch {
      settingEnableStatus.value = false
    }
  }

  async function loadProjectContractStats(projectId: string | number): Promise<void> {
    if (!hasNonEmptyValue(projectId)) {
      statsRequestSeq += 1
      rawContractStats.value = null
      showProjectContractStats.value = false
      statsLoading.value = false
      return
    }
    const seq = ++statsRequestSeq
    statsLoading.value = true
    try {
      const data = await getProjectContractStatsApi(projectId)
      if (seq !== statsRequestSeq) return
      rawContractStats.value = data
      showProjectContractStats.value = true
    } catch {
      if (seq !== statsRequestSeq) return
      rawContractStats.value = null
      showProjectContractStats.value = false
    } finally {
      if (seq === statsRequestSeq) {
        statsLoading.value = false
      }
    }
  }

  async function loadProjectMaterialsPreview(projectId: string | number): Promise<void> {
    if (!hasNonEmptyValue(projectId)) {
      materialRequestSeq += 1
      materielList.value = []
      return
    }
    const seq = ++materialRequestSeq
    try {
      const page = await pageProjectBillMaterialGroupApi({
        projectId,
        pageNo: 1,
        pageSize: 50
      })
      if (seq !== materialRequestSeq) return
      materielList.value = Array.isArray(page?.list) ? page.list : []
    } catch {
      if (seq !== materialRequestSeq) return
      materielList.value = []
    }
  }

  function resetProjectData(): void {
    statsRequestSeq += 1
    materialRequestSeq += 1
    rawContractStats.value = null
    showProjectContractStats.value = false
    statsLoading.value = false
    materielList.value = []
  }

  function getOptionsByBigCategory(
    bigCategory: string | number | null | undefined
  ): ContractDictOption[] {
    const code = getContractBigCategoryDictCode(bigCategory)
    return code ? dictMap[code] : []
  }

  return {
    settingEnableStatus,
    rawContractStats,
    showProjectContractStats,
    statsLoading,
    materielList,
    loadContractDicts,
    loadEsignEnableStatus,
    loadProjectContractStats,
    loadProjectMaterialsPreview,
    resetProjectData,
    getOptionsByBigCategory
  }
}
