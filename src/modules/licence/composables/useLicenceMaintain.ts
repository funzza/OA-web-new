/**
 * 证照信息维护页状态与动作（任务卡 T-0028，/licencemanage/maintain）
 * 自 views/LicenceManageMaintainView.vue 拆出（D18 单文件 400 行门禁）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：Maintain.vue:1-1630
 * 复用 useLicenceCateTree / useLicenceHolderView 共享状态（证照查询页同款）
 */

import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteLicenceInfoApi,
  getHolderByCompanyListApi,
  inputLicenceInfoApi,
  pageLicenceInfoApi,
  removeAttachByAttachIdApi,
  updateHolderApi,
  updateLicenceInfoApi,
  updateLicenceInfoV2Api
} from '@/api/licence'
import type { LicenceInfoItem } from '@/api/licence'
import type { PageResult } from '@/types/api'
import { LICENCE_MAINTAIN_ALL_FIELDS } from '../types'
import type { LicenceHolderSummaryModel } from '../types'
import {
  buildLicencePageQuery,
  buildUpdateHolderPayload,
  createLicencePageQuery,
  isIdCardChecksumValid,
  toTimestamp
} from './licencePure'
import { useLicenceCateTree } from './useLicenceCateTree'
import { useLicenceHolderView } from './useLicenceHolderView'

export function useLicenceMaintain() {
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

  /** 勾选的证照 ID（旧 licenceIds） */
  const selectedLicenceIds = ref<(number | string)[]>([])

  /** 是否持有人视图 */
  const showHolderView = computed(() => licenceType.value === 2 && isHolderViewType.value)

  /** 个人证照列表列（旧 computedFields） */
  const personalListFields = computed(() => {
    const filtered = LICENCE_MAINTAIN_ALL_FIELDS.filter(
      (field) => isShowDetails.value || !field.isDetail
    )
    return filtered.map(({ key, label }) => ({ key, label }))
  })

  /* ---------------- 数据加载 ---------------- */
  async function getLicencePage() {
    loading.value = true
    selectedLicenceIds.value = []
    try {
      licencePage.value = await pageLicenceInfoApi(buildLicencePageQuery(param, licenceType.value))
    } finally {
      loading.value = false
    }
  }

  /** 重置（旧 reloadData） */
  function reloadData() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      void loadCompanyCateTree()
      return
    }
    Object.assign(param, createLicencePageQuery())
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
    void getLicencePage()
  }

  /** 查询（旧 onSearch：持有人视图查持证人，否则分页查询） */
  function handleSearch() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      void fetchLicenceByHolder()
      return
    }
    param.pageNo = 1
    void getLicencePage()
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

  /* ---------------- 勾选 ---------------- */
  function handleSelectionChange(rows: unknown[]) {
    selectedLicenceIds.value = (rows as LicenceInfoItem[]).map((row) => row.licenceId ?? '')
  }

  /* ---------------- 录入弹窗（新增/编辑） ---------------- */
  const manEditDialogVisible = ref(false)
  const manEditShowAdd = ref<number | null>(null)
  const manEditForm = ref<LicenceInfoItem | null>(null)

  /** 添加（旧 onAdd：showAdd=0 展示附件区） */
  function handleAdd() {
    manEditShowAdd.value = 0
    manEditForm.value = null
    manEditDialogVisible.value = true
  }

  /** 修改（旧 onEdit：showAdd=1 隐藏附件区，回填整行） */
  function handleEdit(row: LicenceInfoItem) {
    manEditShowAdd.value = 1
    manEditForm.value = row
    manEditDialogVisible.value = true
  }

  /** 个人证照身份证校验（旧 onSave/doLicenceOk：util.idCardVerification） */
  function checkIdCard(idCard: string): boolean {
    if (!isIdCardChecksumValid(idCard)) {
      ElMessage.error({ message: '身份证号错误，请检查！', duration: 1500 })
      return false
    }
    return true
  }

  /** 弹窗确定：新增走 input、编辑走 update（旧 onSave / doLicenceOk） */
  async function handleManEditOk(payload: Record<string, unknown>) {
    if (licenceType.value === 2 && !checkIdCard(String(payload.idCard ?? ''))) return
    const data = {
      ...payload,
      issuing: toTimestamp(payload.issuing as string | number | undefined),
      yearlyInspection: toTimestamp(payload.yearlyInspection as string | number | undefined)
    }
    try {
      if (manEditShowAdd.value === 1) {
        await updateLicenceInfoApi(data)
        manEditDialogVisible.value = false
        ElMessage.success({ message: '修改成功！', duration: 1500 })
        await getLicencePage()
      } else {
        await inputLicenceInfoApi([data])
        manEditDialogVisible.value = false
        ElMessage.success({ message: '保存成功！', duration: 1500 })
        await getLicencePage()
      }
    } catch {
      // 失败时保留弹窗，错误提示由 http 统一拦截器弹出
    }
  }

  /* ---------------- 删除 ---------------- */
  /** 删除（旧 onDelete：id 为 0 表示批量删除勾选行） */
  async function handleDelete(id: number | string) {
    const isBatch = id === 0
    const ids = isBatch ? selectedLicenceIds.value : [id]
    if (ids.length === 0) return
    try {
      await ElMessageBox.confirm(
        isBatch ? '您确认要删除选中的数据?' : '您确认要删除该条数据?',
        '提示',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
    } catch {
      return
    }
    await deleteLicenceInfoApi(ids)
    param.pageNo = 1
    selectedLicenceIds.value = []
    ElMessage.success({ message: '删除成功！', duration: 1500 })
    await getLicencePage()
    if (licenceType.value === 2 && isHolderViewType.value) {
      personLicenceParams.idCard = holderInfo.value.idCard
      void fetchLicenceByHolder()
    }
  }

  /* ---------------- 附件弹窗 ---------------- */
  const attachVisible = ref(false)
  const currentLicence = ref<LicenceInfoItem | null>(null)

  function handleShowAttach(row: LicenceInfoItem) {
    currentLicence.value = row
    attachVisible.value = true
  }

  /* ---------------- 证照编辑弹窗（V2） ---------------- */
  const editLicenceDialogVisible = ref(false)
  const editLicenceRow = ref<LicenceInfoItem | null>(null)

  function handleCertificateEdit(row: LicenceInfoItem) {
    editLicenceRow.value = row
    editLicenceDialogVisible.value = true
  }

  function handleHolderAddLicence() {
    editLicenceRow.value = null
    editLicenceDialogVisible.value = true
  }

  /** V2 保存（旧 editLicenceOk：确认 → POST /licence/info/updateLicenceInfoV2 → 刷新持有人） */
  async function handleEditLicenceSaved(payload: Record<string, unknown>) {
    await updateLicenceInfoV2Api(payload)
    ElMessage.success({ message: '保存成功！', duration: 1500 })
    personLicenceParams.idCard = holderInfo.value.idCard
    void fetchLicenceByHolder()
  }

  /* ---------------- 持证人编辑 ---------------- */
  const holderInfoEdit = ref(false)
  const companyList = ref<{ value?: number | string; text?: string }[]>([])
  const bindCompany = ref<number | string | null>(null)

  function handleEditHolder() {
    holderInfoEdit.value = true
    void loadCompanyList()
  }

  async function loadCompanyList() {
    companyList.value = await getHolderByCompanyListApi()
  }

  /** 完成持证人编辑（旧 editHolderOk：POST /licence/info/updateHolder） */
  async function handleSaveHolder(summary: LicenceHolderSummaryModel) {
    if (bindCompany.value == null) {
      ElMessage.warning({ message: '请选择所属公司', duration: 1500 })
      return
    }
    const payload = buildUpdateHolderPayload({
      licenceList: (holderLicenceList.value ?? []) as LicenceInfoItem[],
      holderInfo: summary,
      companyId: bindCompany.value
    })
    await updateHolderApi(payload as Parameters<typeof updateHolderApi>[0])
    holderInfoEdit.value = false
    bindCompany.value = null
    ElMessage.success({ message: '修改成功', duration: 1000 })
    personLicenceParams.idCard = summary.idCard
    // 旧 Maintain.vue:1279-1280：更新持证人后同步刷新左栏按公司类别树与持有人数据
    void loadCompanyCateTree()
    void fetchLicenceByHolder()
  }

  /* ---------------- 持有人卡片操作 ---------------- */
  function handleCertificateDelete(row: LicenceInfoItem) {
    void handleDelete(row.licenceId ?? 0)
  }

  /** 卡片附件删除（旧 newDeleteFile：POST /licence/info/removeAttachByAttachId） */
  async function handleAttachDelete(attach: Record<string, unknown>, idCard: string) {
    const fileId = attach.fileId as number | string
    try {
      await ElMessageBox.confirm('您确认要删除该附件？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
    await removeAttachByAttachIdApi(fileId)
    ElMessage.success({ message: '删除成功！', duration: 1500 })
    personLicenceParams.idCard = idCard
    void fetchLicenceByHolder()
  }

  /** 初始化（旧 created） */
  function init() {
    void loadCateTree()
    void getLicencePage()
  }

  return {
    // 类别树与页签
    licenceType,
    isHolderViewType,
    keyword,
    treeNodes,
    showHolderView,
    // 列表
    param,
    licencePage,
    loading,
    isShowDetails,
    personalListFields,
    selectedLicenceIds,
    // 持有人视图
    personLicenceParams,
    holderInfo,
    holderLicenceList,
    candidateHolders,
    selectedHolderIndex,
    holderDialogVisible,
    holderInfoEdit,
    companyList,
    bindCompany,
    // 弹窗
    manEditDialogVisible,
    manEditShowAdd,
    manEditForm,
    attachVisible,
    currentLicence,
    editLicenceDialogVisible,
    editLicenceRow,
    // 动作
    init,
    handleTypeChange,
    handleTreeNodeClick,
    handleSearch,
    reloadData,
    handlePaginationChange,
    handleSwitchView,
    handleToggleDetails,
    handleSelectionChange,
    handleAdd,
    handleEdit,
    handleManEditOk,
    handleDelete,
    handleShowAttach,
    handleCertificateEdit,
    handleHolderAddLicence,
    handleEditLicenceSaved,
    handleEditHolder,
    handleSaveHolder,
    handleCertificateDelete,
    handleAttachDelete,
    confirmHolderSelect
  }
}
