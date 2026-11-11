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
  pageProjectAccountApi,
  pageProjectContractApi,
  pageProjectDepositApi,
  pageProjectGoodsPurApi,
  pageProjectInvoiceApi
} from '@/api/project/core'
import { normalizePageResult } from './useProjectCorePure'
import type {
  ProjectAccountRow,
  ProjectAllDataRow,
  ProjectContractRow,
  ProjectDepositRow,
  ProjectGoodsPurRow,
  ProjectInvoiceRow
} from '@/api/project/coreTypes'
import type { ProjectNormalizedPage } from '../types'

/** 总台账查询条件（旧 Detail.vue paramData:1201-1208） */
export interface ProjectLedgerFilter {
  startTime: string
  endTime: string
  contractName: string
  contractBigCategory: string
  contractCategory: string
}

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

function emptyPage<T>(pageSize = 10): ProjectNormalizedPage<T> {
  return { list: [], total: 0, pageNo: 1, pageSize, pages: 0 }
}

/** 项目详情页数据状态与加载动作 */
export function useProjectDetailData() {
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
    depositLoading.value = true
    try {
      const res = await pageProjectDepositApi({ pageNo, pageSize: depositPage.pageSize, projectId })
      Object.assign(depositPage, normalizePageResult<ProjectDepositRow>(res))
    } finally {
      depositLoading.value = false
    }
  }

  async function loadAccount(projectId: number | string, pageNo = 1): Promise<void> {
    accountLoading.value = true
    try {
      const res = await pageProjectAccountApi({ pageNo, pageSize: accountPage.pageSize, projectId })
      Object.assign(accountPage, normalizePageResult<ProjectAccountRow>(res))
    } finally {
      accountLoading.value = false
    }
  }

  async function loadContract(projectId: number | string, pageNo = 1): Promise<void> {
    contractLoading.value = true
    try {
      const res = await pageProjectContractApi({
        pageNo,
        pageSize: contractPage.pageSize,
        projectId
      })
      Object.assign(contractPage, normalizePageResult<ProjectContractRow>(res))
    } finally {
      contractLoading.value = false
    }
  }

  async function loadInvoice(projectId: number | string, pageNo = 1): Promise<void> {
    invoiceLoading.value = true
    try {
      const res = await pageProjectInvoiceApi({ pageNo, pageSize: invoicePage.pageSize, projectId })
      Object.assign(invoicePage, normalizePageResult<ProjectInvoiceRow>(res))
    } finally {
      invoiceLoading.value = false
    }
  }

  async function loadGoodsPur(projectId: number | string, pageNo = 1): Promise<void> {
    goodsPurLoading.value = true
    try {
      const res = await pageProjectGoodsPurApi({
        pageNo,
        pageSize: goodsPurPage.pageSize,
        projectId
      })
      Object.assign(goodsPurPage, normalizePageResult<ProjectGoodsPurRow>(res))
    } finally {
      goodsPurLoading.value = false
    }
  }

  async function loadLedger(
    projectId: number | string,
    filter: ProjectLedgerFilter,
    pageNo = 1
  ): Promise<void> {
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
      Object.assign(ledgerPage, normalizePageResult<ProjectAllDataRow>(res))
    } finally {
      ledgerLoading.value = false
    }
  }

  async function loadOutputStat(
    projectId: number | string,
    filter: Pick<ProjectLedgerFilter, 'startTime' | 'endTime'>
  ): Promise<void> {
    const res = await getProjectOutputStatApi({
      projectId,
      startTime: filter.startTime,
      endTime: filter.endTime
    })
    outputStat.output = res?.output ?? ''
    outputStat.metering = res?.metering ?? ''
    outputStat.realrojectfunds = res?.realrojectfunds ?? ''
  }

  async function loadFrozen(projectId: number | string): Promise<void> {
    const res = await getProjectFrozenDataApi(projectId)
    frozen.frozenNum = res?.frozenNum ?? 0
    frozen.frozenAccount = res?.frozenAccount ?? 0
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
    exportDeposit,
    exportAccount,
    exportContract
  }
}
