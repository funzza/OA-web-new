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
import type {
  LicenceAttachFileInfo,
  LicenceCompanyOption,
  LicenceEditLicenceV2Payload,
  LicenceInfoItem
} from '@/api/licence'
import type { PageResult } from '@/types/api'
import { LICENCE_MAINTAIN_ALL_FIELDS } from '../types'
import type { LicenceHolderSummaryModel, LicenceStaticFieldModel } from '../types'
import {
  buildLicencePageQuery,
  buildUpdateHolderPayload,
  createLicencePageQuery,
  isIdCardChecksumValid,
  isIdCardFormatValid,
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
    confirmHolderSelect: rawConfirmHolderSelect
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
  const selectedLicenceIds = ref<(number | string)[]>([])
  const showHolderView = computed(() => licenceType.value === 2 && isHolderViewType.value)

  /**
   * 个人证照列表列（旧 computedFields）
   * 修复 P0-4：过滤掉首项 { key: 'licenceId', label: '勾选' }（旧 b-table 复选框插槽占位），避免与 el-table selection 列重复渲染出裸主键列
   */
  const personalListFields = computed<LicenceStaticFieldModel[]>(() =>
    LICENCE_MAINTAIN_ALL_FIELDS.filter(
      (field) => field.key !== 'licenceId' && (isShowDetails.value || !field.isDetail)
    ).map(({ key, label, sensitiveType }) =>
      sensitiveType ? { key, label, sensitiveType } : { key, label }
    )
  )

  /* ---------------- 持证人编辑态管理 ---------------- */
  const holderInfoEdit = ref(false)
  const companyList = ref<LicenceCompanyOption[]>([])
  const bindCompany = ref<number | string | null>(null)

  /** 复位持证人编辑态（修复 P0-7：切换左树持证人、重查或取消时清零编辑态与所属公司选择，严防串人篡改） */
  function resetHolderEditState() {
    holderInfoEdit.value = false
    bindCompany.value = null
  }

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

  /** 重置（旧 reloadData；修复 P0-6：一并清除动态挂载的 param.cateName 与已勾选 ID） */
  function reloadData() {
    resetHolderEditState()
    selectedLicenceIds.value = []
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

  /** 树节点点击（旧 treeSel；修复 P0-7：切换持有人即复位编辑态） */
  function handleTreeNodeClick(node: {
    cateId?: number | string
    cateName?: string
    upCateId?: number | string
  }) {
    if (licenceType.value === 2 && isHolderViewType.value) {
      if (node.upCateId === 0) return
      resetHolderEditState()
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

  /** 查询（旧 onSearch：持有人视图查持证人，否则分页查询；修复 P0-7：查询新持证人即复位编辑态） */
  function handleSearch() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      resetHolderEditState()
      void fetchLicenceByHolder()
      return
    }
    param.pageNo = 1
    void getLicencePage()
  }

  /** 重名持证人选择确认（修复 P0-7：切换候选持证人时同步复位编辑态） */
  function confirmHolderSelect() {
    resetHolderEditState()
    rawConfirmHolderSelect()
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
    resetHolderEditState()
    selectedLicenceIds.value = []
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
    selectedLicenceIds.value = (rows as LicenceInfoItem[])
      .map((row) => row.licenceId)
      .filter((id): id is number | string => id != null && String(id).trim() !== '')
  }

  /* ---------------- 录入弹窗（新增/编辑） ---------------- */
  const manEditDialogVisible = ref(false)
  const manEditShowAdd = ref<number | null>(null)
  const manEditForm = ref<LicenceInfoItem | null>(null)

  function handleAdd() {
    manEditShowAdd.value = 0
    manEditForm.value = null
    manEditDialogVisible.value = true
  }

  function handleEdit(row: LicenceInfoItem) {
    manEditShowAdd.value = 1
    manEditForm.value = row
    manEditDialogVisible.value = true
  }

  function checkIdCard(idCard: string): boolean {
    if (!isIdCardChecksumValid(idCard)) {
      ElMessage.error({ message: '身份证号错误，请检查！', duration: 1500 })
      return false
    }
    return true
  }

  /** 弹窗确定：新增走 input、编辑走 update（修复 P1-3：持有人视图新增后同步刷新左栏公司树与当前持证人） */
  async function handleManEditOk(payload: LicenceInfoItem) {
    if (licenceType.value === 2 && !checkIdCard(String(payload.idCard ?? ''))) return
    const data: LicenceInfoItem = {
      ...payload,
      issuing: toTimestamp(payload.issuing),
      yearlyInspection: toTimestamp(payload.yearlyInspection)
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
        if (licenceType.value === 2 && isHolderViewType.value) {
          void loadCompanyCateTree()
          if (holderInfo.value.idCard && String(payload.idCard ?? '') === holderInfo.value.idCard) {
            personLicenceParams.idCard = holderInfo.value.idCard
            void fetchLicenceByHolder()
          }
        }
      }
    } catch {
      // 失败时保留弹窗，错误提示由 http 统一拦截器弹出
    }
  }

  /* ---------------- 删除 ---------------- */
  async function handleDelete(id: number | string | null | undefined) {
    const isBatch = id === 0
    const ids = isBatch
      ? selectedLicenceIds.value.filter((item) => item != null && String(item).trim() !== '')
      : id != null && String(id).trim() !== ''
        ? [id]
        : []
    if (ids.length === 0) {
      if (!isBatch) ElMessage.warning({ message: '缺少证照主键，无法删除', duration: 1500 })
      return
    }
    try {
      await ElMessageBox.confirm(
        isBatch ? '您确认要删除选中的数据?' : '您确认要删除该条数据?',
        '提示',
        { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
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

  /** 附件弹窗上传/删除完成回调（修复 P1-3：持有人视图下同步按当前持证人身份证刷新证照卡片） */
  function handleAttachSaved() {
    if (licenceType.value === 2 && isHolderViewType.value) {
      if (holderInfo.value.idCard) {
        personLicenceParams.idCard = holderInfo.value.idCard
        void fetchLicenceByHolder()
      }
      void loadCompanyCateTree()
      return
    }
    reloadData()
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

  /** V2 保存（修复 P1-7：确认 → POST /licence/info/updateLicenceInfoV2 → 成功后关窗并刷新持有人） */
  async function handleEditLicenceSaved(payload: LicenceEditLicenceV2Payload) {
    try {
      await updateLicenceInfoV2Api(payload)
      editLicenceDialogVisible.value = false
      ElMessage.success({ message: '保存成功！', duration: 1500 })
      personLicenceParams.idCard = holderInfo.value.idCard
      void fetchLicenceByHolder()
    } catch {
      // 接口失败时保留弹窗与用户输入
    }
  }

  /* ---------------- 持证人编辑动作 ---------------- */
  async function handleEditHolder() {
    holderInfoEdit.value = true
    companyList.value = await getHolderByCompanyListApi()
    // 修复 P1-9：按当前持证人所属公司名称自动匹配回填 bindCompany
    if (holderInfo.value.companyName) {
      const matched = companyList.value.find((item) => item.text === holderInfo.value.companyName)
      bindCompany.value = matched?.value ?? null
    } else {
      bindCompany.value = null
    }
  }

  function handleCancelHolder() {
    resetHolderEditState()
  }

  /** 完成持证人编辑（修复 P1-9：补齐姓名/身份证必填格式校验） */
  async function handleSaveHolder(summary: LicenceHolderSummaryModel) {
    if (!summary.ownerName?.trim()) {
      ElMessage.warning({ message: '姓名不能为空', duration: 1500 })
      return
    }
    if (!summary.idCard?.trim() || !isIdCardFormatValid(summary.idCard.trim())) {
      ElMessage.warning({ message: '请输入正确的身份证号码', duration: 1500 })
      return
    }
    if (bindCompany.value == null || bindCompany.value === '') {
      ElMessage.warning({ message: '请选择所属公司', duration: 1500 })
      return
    }
    const payload = buildUpdateHolderPayload({
      licenceList: Array.isArray(holderLicenceList.value) ? holderLicenceList.value : [],
      holderInfo: summary,
      companyId: bindCompany.value
    })
    await updateHolderApi(payload)
    resetHolderEditState()
    ElMessage.success({ message: '修改成功', duration: 1000 })
    personLicenceParams.idCard = summary.idCard
    void loadCompanyCateTree()
    void fetchLicenceByHolder()
  }

  /* ---------------- 持有人卡片操作 ---------------- */
  function handleCertificateDelete(row: LicenceInfoItem) {
    void handleDelete(row.licenceId ?? '')
  }

  async function handleAttachDelete(attach: LicenceAttachFileInfo, idCard: string) {
    const fileId = attach.fileId ?? ''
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
    selectedLicenceIds,
    personLicenceParams,
    holderInfo,
    holderLicenceList,
    candidateHolders,
    selectedHolderIndex,
    holderDialogVisible,
    holderInfoEdit,
    companyList,
    bindCompany,
    manEditDialogVisible,
    manEditShowAdd,
    manEditForm,
    attachVisible,
    currentLicence,
    editLicenceDialogVisible,
    editLicenceRow,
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
    handleAttachSaved,
    handleCertificateEdit,
    handleHolderAddLicence,
    handleEditLicenceSaved,
    handleEditHolder,
    handleCancelHolder,
    handleSaveHolder,
    handleCertificateDelete,
    handleAttachDelete,
    confirmHolderSelect
  }
}
