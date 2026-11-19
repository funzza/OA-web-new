/**
 * 项目详情页数据 composable（任务卡 T-0032）
 * 对照旧前端 Detail.vue:2466-2678（保证金/资金/合同/发票/物资/总台账）、
 * :2572-2639（总台账与产值统计）、:2225-2228（冻结数据）、:2487-2508（导出）。
 */

import { reactive, ref } from 'vue'
import {
  exportProjectAccountApi,
  exportProjectContractApi,
  exportProjectDepositApi,
  getProjectAllDataApi,
  getProjectFrozenDataApi,
  getProjectOutputStatApi,
  getProjectWindowDataApi,
  pageProjectAccountApi,
  pageProjectContractApi,
  pageProjectDepositApi,
  pageProjectGoodsPurApi,
  pageProjectInvoiceApi
} from '@/api/project/core'
import { listSubAreaApi } from '@/api/system/entConfig'
import { normalizePageResult } from './useProjectCorePure'
import type {
  ProjectAccountRow,
  ProjectAllDataRow,
  ProjectContractRow,
  ProjectDepositRow,
  ProjectGoodsPurRow,
  ProjectInvoiceRow
} from '@/api/project/coreTypes'
import type { ProjectAreaItem, ProjectDetailTabKey, ProjectNormalizedPage } from '../types'

/** 总台账查询条件（旧 Detail.vue paramData:1201-1208） */
export interface ProjectLedgerFilter {
  startTime: string
  endTime: string
  contractName: string
  contractBigCategory: string
  contractCategory: string
}

/** 简单台账行（保证金/项目资金/发票三张通用分页表共用，旧 Detail.vue:707-876） */
export type ProjectLedgerSimpleRow = ProjectDepositRow | ProjectInvoiceRow | ProjectAccountRow

/** 创建总台账默认查询条件 */
export function createProjectLedgerFilter(): ProjectLedgerFilter {
  return {
    startTime: '',
    endTime: '',
    contractName: '',
    contractBigCategory: '',
    contractCategory: ''
  }
}

/**
 * 后端 Jackson2Object 全局把 JSON 中的 null 序列化为空字符串 ""（AGENTS.md 加固铁律 4）。
 * 本页产值统计、法务冻结、弹窗发票金额均为 COUNT/SUM 聚合，无数据时后端返回 null -> ""。
 * 这里显式做 `val !== '' && val != null` 非空守卫并把无数据归一为空串：
 * 严禁裸 `Number("")` 把空串隐式算成 0（无数据 ≠ 0），也严禁 `val ?? fallback`（空串不触发 ??）。
 * 是否按 0 参与展示/计算由调用方显式决定。
 */
export function numOrEmpty(value: number | string | null | undefined): number | string {
  return value === '' || value == null ? '' : value
}

/** 加载下级区域选项（旧 Detail.vue:2383 getCurCities、manageSubItem/BasicInfo.vue:327-341） */
export async function loadSubAreaOptions(
  upAreaId: string | number | undefined
): Promise<ProjectAreaItem[]> {
  if (!upAreaId) return []
  const list = await listSubAreaApi(upAreaId)
  return list as ProjectAreaItem[]
}

function emptyPage<T>(pageSize = 10): ProjectNormalizedPage<T> {
  return { list: [], total: 0, pageNo: 1, pageSize, pages: 0 }
}

/** 项目详情页数据状态与加载动作 */
export function useProjectDetailData() {
  /**
   * 实例级请求序号：加载器在 await 后校验序号再写入状态，
   * resetAll() 递增序号使在途请求全部失效——连续切换 projectId 时，
   * 上一项目的慢响应不会反向覆盖新项目的台账数据与汇总（铁律 5）。
   */
  let loadSeq = 0

  const depositPage = reactive<ProjectNormalizedPage<ProjectDepositRow>>(emptyPage())
  const accountPage = reactive<ProjectNormalizedPage<ProjectAccountRow>>(emptyPage())
  const contractPage = reactive<ProjectNormalizedPage<ProjectContractRow>>(emptyPage())
  const invoicePage = reactive<ProjectNormalizedPage<ProjectInvoiceRow>>(emptyPage())
  const goodsPurPage = reactive<ProjectNormalizedPage<ProjectGoodsPurRow>>(emptyPage())
  const ledgerPage = reactive<ProjectNormalizedPage<ProjectAllDataRow>>(emptyPage(5))

  const depositLoading = ref(false)
  const accountLoading = ref(false)
  const contractLoading = ref(false)
  const invoiceLoading = ref(false)
  const goodsPurLoading = ref(false)
  const ledgerLoading = ref(false)

  /** 空串即无数据（Jackson2Object null -> ""），展示层据此显式判空 */
  const outputStat = reactive({
    output: '' as number | string,
    metering: '' as number | string,
    realrojectfunds: '' as number | string
  })
  const frozen = reactive({
    frozenNum: '' as number | string,
    frozenAccount: '' as number | string
  })

  async function loadDeposit(projectId: number | string, pageNo = 1): Promise<void> {
    const seq = loadSeq
    depositLoading.value = true
    try {
      const res = await pageProjectDepositApi({ pageNo, pageSize: depositPage.pageSize, projectId })
      if (seq !== loadSeq) return
      Object.assign(depositPage, normalizePageResult<ProjectDepositRow>(res))
    } finally {
      if (seq === loadSeq) depositLoading.value = false
    }
  }

  async function loadAccount(projectId: number | string, pageNo = 1): Promise<void> {
    const seq = loadSeq
    accountLoading.value = true
    try {
      const res = await pageProjectAccountApi({ pageNo, pageSize: accountPage.pageSize, projectId })
      if (seq !== loadSeq) return
      Object.assign(accountPage, normalizePageResult<ProjectAccountRow>(res))
    } finally {
      if (seq === loadSeq) accountLoading.value = false
    }
  }

  async function loadContract(projectId: number | string, pageNo = 1): Promise<void> {
    const seq = loadSeq
    contractLoading.value = true
    try {
      const res = await pageProjectContractApi({
        pageNo,
        pageSize: contractPage.pageSize,
        projectId
      })
      if (seq !== loadSeq) return
      Object.assign(contractPage, normalizePageResult<ProjectContractRow>(res))
    } finally {
      if (seq === loadSeq) contractLoading.value = false
    }
  }

  async function loadInvoice(projectId: number | string, pageNo = 1): Promise<void> {
    const seq = loadSeq
    invoiceLoading.value = true
    try {
      const res = await pageProjectInvoiceApi({ pageNo, pageSize: invoicePage.pageSize, projectId })
      if (seq !== loadSeq) return
      Object.assign(invoicePage, normalizePageResult<ProjectInvoiceRow>(res))
    } finally {
      if (seq === loadSeq) invoiceLoading.value = false
    }
  }

  async function loadGoodsPur(projectId: number | string, pageNo = 1): Promise<void> {
    const seq = loadSeq
    goodsPurLoading.value = true
    try {
      const res = await pageProjectGoodsPurApi({
        pageNo,
        pageSize: goodsPurPage.pageSize,
        projectId
      })
      if (seq !== loadSeq) return
      Object.assign(goodsPurPage, normalizePageResult<ProjectGoodsPurRow>(res))
    } finally {
      if (seq === loadSeq) goodsPurLoading.value = false
    }
  }

  async function loadLedger(
    projectId: number | string,
    filter: ProjectLedgerFilter,
    pageNo = 1
  ): Promise<void> {
    const seq = loadSeq
    ledgerLoading.value = true
    try {
      const res = await getProjectAllDataApi({
        pageNo,
        pageSize: ledgerPage.pageSize,
        projectId,
        contractName: filter.contractName,
        contractBigCategory: filter.contractBigCategory,
        contractCategory: filter.contractCategory
      })
      if (seq !== loadSeq) return
      Object.assign(ledgerPage, normalizePageResult<ProjectAllDataRow>(res))
    } finally {
      if (seq === loadSeq) ledgerLoading.value = false
    }
  }

  async function loadOutputStat(
    projectId: number | string,
    filter: Pick<ProjectLedgerFilter, 'startTime' | 'endTime'>
  ): Promise<void> {
    const seq = loadSeq
    const res = await getProjectOutputStatApi({
      projectId,
      startTime: filter.startTime,
      endTime: filter.endTime
    })
    if (seq !== loadSeq) return
    outputStat.output = numOrEmpty(res?.output)
    outputStat.metering = numOrEmpty(res?.metering)
    outputStat.realrojectfunds = numOrEmpty(res?.realrojectfunds)
  }

  async function loadFrozen(projectId: number | string): Promise<void> {
    const seq = loadSeq
    const res = await getProjectFrozenDataApi(projectId)
    if (seq !== loadSeq) return
    frozen.frozenNum = numOrEmpty(res?.frozenNum)
    frozen.frozenAccount = numOrEmpty(res?.frozenAccount)
  }

  /** 台账页汇总数据（旧 Detail.vue:2225-2228 法务冻结 + :2622-2639 开累产值统计） */
  async function loadSummary(
    projectId: number | string,
    filter: ProjectLedgerFilter
  ): Promise<void> {
    await Promise.all([loadFrozen(projectId), loadOutputStat(projectId, filter)])
  }

  /** 总台账查询（旧 Detail.vue:2622-2639 onSearch：总台账 + 开累产值统计一起刷新） */
  async function searchLedger(
    projectId: number | string,
    filter: ProjectLedgerFilter
  ): Promise<void> {
    await Promise.all([loadLedger(projectId, filter), loadOutputStat(projectId, filter)])
  }

  /** 页签切换按需加载对应台账（旧 Detail.vue:2467-2560 各 getPageXxx；项目详情页签无需台账数据） */
  async function loadTab(
    tab: ProjectDetailTabKey,
    projectId: number | string,
    filter: ProjectLedgerFilter
  ): Promise<void> {
    if (tab === 'ledger') {
      await searchLedger(projectId, filter)
    } else if (tab === 'deposit') {
      await loadDeposit(projectId)
    } else if (tab === 'contract') {
      await loadContract(projectId)
    } else if (tab === 'invoice') {
      await loadInvoice(projectId)
    } else if (tab === 'account') {
      await loadAccount(projectId)
    }
  }

  /** 人机材其他费弹窗金额（旧 Detail.vue:2263-2274 doShowHumanWindow；无数据返回空串而非 0） */
  async function loadWindowAccount(
    projectId: number | string,
    category: number | string
  ): Promise<number | string> {
    const seq = loadSeq
    const res = await getProjectWindowDataApi({ projectId, contractBigCategory: category })
    if (seq !== loadSeq) return ''
    return numOrEmpty(res?.account)
  }

  /** 全量重置台账数据（同路由切换 projectId 时调用，铁律 5：严禁残留上一项目数据） */
  function resetAll(): void {
    // 递增序号使在途请求全部失效：上一项目的慢响应到达时不会写入新项目状态
    loadSeq += 1
    Object.assign(depositPage, emptyPage())
    Object.assign(accountPage, emptyPage())
    Object.assign(contractPage, emptyPage())
    Object.assign(invoicePage, emptyPage())
    Object.assign(goodsPurPage, emptyPage())
    Object.assign(ledgerPage, emptyPage(5))
    outputStat.output = ''
    outputStat.metering = ''
    outputStat.realrojectfunds = ''
    frozen.frozenNum = ''
    frozen.frozenAccount = ''
  }

  function exportDeposit(): Promise<{ blob: Blob; filename: string }> {
    return exportProjectDepositApi()
  }

  function exportAccount(): Promise<{ blob: Blob; filename: string }> {
    return exportProjectAccountApi()
  }

  function exportContract(projectId: number | string): Promise<{ blob: Blob; filename: string }> {
    return exportProjectContractApi(projectId)
  }

  return {
    depositPage,
    accountPage,
    contractPage,
    invoicePage,
    goodsPurPage,
    ledgerPage,
    depositLoading,
    accountLoading,
    contractLoading,
    invoiceLoading,
    goodsPurLoading,
    ledgerLoading,
    outputStat,
    frozen,
    loadDeposit,
    loadAccount,
    loadContract,
    loadInvoice,
    loadGoodsPur,
    loadLedger,
    loadOutputStat,
    loadFrozen,
    loadSummary,
    searchLedger,
    loadTab,
    loadWindowAccount,
    resetAll,
    exportDeposit,
    exportAccount,
    exportContract
  }
}
