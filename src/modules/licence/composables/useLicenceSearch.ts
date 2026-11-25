/**
 * 证照查询页状态与动作（任务卡 T-0028，/licencemanage/search）
 * 自 views/LicenceManageSearchView.vue 拆出（保持单文件充裕行数余量，对齐 useLicenceMaintain.ts）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：Search.vue:1-939
 */

import { computed, reactive, ref } from 'vue'
import {
  exportLicenceCompanyApi,
  exportLicencePersonalApi,
  pageLicenceInfoApi
} from '@/api/licence'
import type { LicenceInfoItem, LicencePageQueryParams } from '@/api/licence'
import type { PageResult } from '@/types/api'
import { LICENCE_SEARCH_ALL_FIELDS, type LicenceStaticFieldModel } from '../types'
import { buildLicencePageQuery, createLicencePageQuery } from './licencePure'
import { useLicenceCateTree } from './useLicenceCateTree'
import { useLicenceHolderView } from './useLicenceHolderView'

export function useLicenceSearch() {
  /* ---------------- 共享状态 ---------------- */
  const {
    licenceType,
    isHolderViewType,
    keyword,
    treeNodes,
    loadCateTree,
    loadCompanyCateTree,
    resetKeyword
  } = useLicenceCateTree()
  const {
    personLicenceParams,
    holderInfo,
    holderLicenceList,
    candidateHolders,
    selectedHolderIndex,
    holderDialogVisible,
    fetchLicenceByHolder,
    confirmHolderSelect
  } = useLicenceHolderView()

  /* ---------------- 列表状态 ---------------- */
  const param = reactive(createLicencePageQuery())
  const licencePage = ref<PageResult<LicenceInfoItem>>({
    list: [],
    total: 0,
    pageSize: 10,
    pages: 0
  })
  const loading = ref(false)
  const isShowDetails = ref(false)

  /** 是否持有人视图（旧 isHolderViewType 且为个人证照） */
  const showHolderView = computed(() => licenceType.value === 2 && isHolderViewType.value)

  /** 个人证照列表列（旧 computedFields：isShowDetails 控制详情列显隐） */
  const personalListFields = computed<LicenceStaticFieldModel[]>(() => {
    const filtered = LICENCE_SEARCH_ALL_FIELDS.filter(
      (field) => isShowDetails.value || !field.isDetail
    )
    return filtered.map(({ key, label, sensitiveType }) =>
      sensitiveType ? { key, label, sensitiveType } : { key, label }
    )
  })

  /* ---------------- 数据加载 ---------------- */
  async function getLicencePage() {
    loading.value = true
    try {
      licencePage.value = await pageLicenceInfoApi(buildLicencePageQuery(param, licenceType.value))
    } finally {
      loading.value = false
    }
  }

  /** 重置（旧 reloadData；修复 P0-6：一并清除动态挂载的 param.cateName） */
  function reloadData() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      void loadCompanyCateTree()
      return
    }
    Object.assign(param, createLicencePageQuery())
    delete param.cateName
    resetKeyword()
    void loadCateTree()
    void getLicencePage()
  }

  /** 页签切换（旧 doSelectItem） */
  function handleTypeChange(val?: string | number | boolean) {
    licenceType.value = Number(val) === 2 ? 2 : 1
    reloadData()
  }

  /** 树节点点击（旧 treeSel） */
  function handleTreeNodeClick(node: {
    cateId?: number | string
    cateName?: string
    upCateId?: number | string
  }) {
    if (licenceType.value === 2 && isHolderViewType.value) {
      if (node.upCateId === 0) return
      personLicenceParams.idCard = String(node.cateId ?? '')
      void fetchLicenceByHolder()
      return
    }
    param.cateId = node.cateId ?? 0
    param.pageNo = 1
    if (Number(node.cateId) === 0) {
      delete param.cateName
    } else {
      param.cateName = node.cateName ?? ''
    }
    void getLicencePage()
  }

  /** 查询（旧 onSearch） */
  function handleSearch() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      void fetchLicenceByHolder()
      return
    }
    param.pageNo = 1
    void getLicencePage()
  }

  /** 重置按钮（旧 reloadData） */
  function handleReset() {
    reloadData()
  }

  /** 分页变化（旧 changeCurrPage） */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    param.pageNo = params.pageNo
    param.pageSize = params.pageSize
    void getLicencePage()
  }

  /** 切换视图（旧 switchCateType） */
  function handleSwitchView() {
    isHolderViewType.value = !isHolderViewType.value
    if (isHolderViewType.value) {
      void loadCompanyCateTree()
    } else {
      reloadData()
    }
  }

  /** 显示/隐藏详细信息（旧 toggleDetails） */
  function handleToggleDetails() {
    isShowDetails.value = !isShowDetails.value
  }

  /** 导出（旧 outputLicences：公司/个人两个导出端点；修复 P1-10：持有人视图同步携带当前持有人筛选条件） */
  async function handleExport() {
    const params: LicencePageQueryParams = buildLicencePageQuery(param, licenceType.value)
    if (licenceType.value === 2 && isHolderViewType.value) {
      params.ownerName = personLicenceParams.ownerName || holderInfo.value.ownerName || ''
      params.idCard = personLicenceParams.idCard || holderInfo.value.idCard || ''
    }
    if (licenceType.value === 1) {
      await exportLicenceCompanyApi(params)
    } else {
      await exportLicencePersonalApi(params)
    }
  }

  /* ---------------- 附件弹窗 ---------------- */
  const attachVisible = ref(false)
  const currentLicence = ref<LicenceInfoItem | null>(null)

  function handleShowAttach(row: LicenceInfoItem) {
    currentLicence.value = row
    attachVisible.value = true
  }

  function init() {
    void loadCateTree()
    void getLicencePage()
  }

  return {
    licenceType,
    isHolderViewType,
    keyword,
    treeNodes,
    showHolderView,
    param,
    licencePage,
    loading,
    isShowDetails,
    personalListFields,
    personLicenceParams,
    holderInfo,
    holderLicenceList,
    candidateHolders,
    selectedHolderIndex,
    holderDialogVisible,
    attachVisible,
    currentLicence,
    init,
    handleTypeChange,
    handleTreeNodeClick,
    handleSearch,
    handleReset,
    handlePaginationChange,
    handleSwitchView,
    handleToggleDetails,
    handleExport,
    handleShowAttach,
    confirmHolderSelect
  }
}
