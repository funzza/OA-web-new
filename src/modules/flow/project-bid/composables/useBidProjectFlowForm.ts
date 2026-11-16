/**
 * 投标立项表单状态与流程动作编排（/flow/bidproject）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidProject.vue:402-616（表单字段与校验声明）
 * - :750-796（init 字典/省份/资质大类/新建默认值）、:816-907（getProject 详情回填）
 * - :909-996（资质四级联动 /sys/aptitude/listByUp）、:1033-1069（getUploadData）
 * - :1091-1172（onSubmit 校验）、:1174-1240（onSave 免校验直存）、:1374-1392（打印）
 * 落实：D15 六状态、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getBidProjectByWfInstIdApi,
  saveBidProjectApi,
  submitBidProjectApi,
  type BidProjectSavePayload
} from '@/api/flow/project-bid'
import { listProvinceApi, listSubAreaApi, type AreaItem } from '@/api/system/entConfig'
import { listQualInfoByUpApi, type QualInfoItem } from '@/api/car-qual'
import { getDictValuesApi } from '@/api/sys/dict'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { useWanAmountPrompt } from './useWanAmountPrompt'
import { printWithFallback } from '@/core/lodop'
import type { UploadedFileItem } from '@/api/file'
import type { ProjectBidFormWfBaseMsg, ProjectBidDictItem } from '../types'
import { withAttachFileType, formatDateText, buildDefaultWfTitle } from '../utils/projectBidPure'
import {
  BID_PROJECT_FIELD_RULES,
  BID_PROJECT_PARTNER_KEYS,
  backfillBidProjectDetail,
  buildAptitudeCascadePatch,
  buildBidProjectPayload,
  createBidAptitudeRow,
  hasAttachType,
  isBidAptitudeComplete,
  isOtherProjectCateName,
  validateLegacyForm,
  type BidAptitudeField,
  type BidAptitudeRow
} from '../utils/bidDetectionPure'

/** 投标立项表单模型（字段与旧 data.form 逐字对齐，附件外均为字符串标量） */
export interface BidProjectFormModel {
  attachs: UploadedFileItem[]
  bidId: string
  wfInstId: string
  isProvince: string
  projectName: string
  tenderMethod: string
  province: string
  provinceName: string
  cityName: string
  tenderMethodName: string
  city: string
  projectCate: string
  projectCateName: string
  projectCode: string
  projectCost: string
  tenderee: string
  bidOpenDate: string | Date
  otherRequest: string
  projectOverview: string
  biddingUrl: string
  applyMan: string | number
  applyManName: string
  regFee: string
  notarialFee: string
  travelFee: string
  legalFee: string
  builderFee: string
  ohterFee: string
  costIncome: string
  partnerUnit: string
  partnerRela: string
  partnerType: string
  partnerDesc: string
  [key: string]: unknown
}

export function useBidProjectFlowForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const info = ref<BidAptitudeRow[]>([createBidAptitudeRow(true)])
  const provinces = ref<AreaItem[]>([])
  const cities = ref<AreaItem[]>([])
  const qualBigCate = ref<QualInfoItem[]>([])
  const tenderMethodOptions = ref<ProjectBidDictItem[]>([])
  const projectCateOptions = ref<ProjectBidDictItem[]>([])
  const otherProjectCate = ref('')
  const isOtherProject = ref(false)
  const branch = ref<string | number>('')

  /** 万元金额五位数提示（旧 :651-666 projectCost/costIncome 双 watch） */
  const wanAmount = useWanAmountPrompt()

  // 表单默认值（旧 BidProject.vue:402-616 data.form，逐字段对齐；费用类旧默认 '0'）
  const form = reactive<BidProjectFormModel>({
    attachs: [],
    bidId: '',
    wfInstId: '',
    isProvince: '',
    projectName: '',
    tenderMethod: '',
    province: '',
    provinceName: '',
    cityName: '',
    tenderMethodName: '',
    city: '',
    projectCate: '',
    projectCateName: '',
    projectCode: '',
    projectCost: '',
    tenderee: '',
    bidOpenDate: '',
    otherRequest: '',
    projectOverview: '',
    biddingUrl: '',
    applyMan: '',
    applyManName: '',
    regFee: '0',
    notarialFee: '0',
    travelFee: '0',
    legalFee: '0',
    builderFee: '0',
    ohterFee: '0',
    costIncome: '0',
    partnerUnit: '',
    partnerRela: '',
    partnerType: '',
    partnerDesc: ''
  })
  const wfBaseMsg = reactive<ProjectBidFormWfBaseMsg>({
    importance: '1',
    wfTitle: '',
    wfId: '',
    nextStaffId: ''
  })

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, form.projectName, '项目登记申请')
  )

  /* ---------------- 基础数据加载 ---------------- */

  async function loadDicts() {
    const [tenderMethod, projectCate] = await Promise.all([
      getDictValuesApi('tenderMethod'),
      getDictValuesApi('projectCate')
    ])
    tenderMethodOptions.value = tenderMethod || []
    projectCateOptions.value = projectCate || []
  }

  async function loadProvinces() {
    try {
      provinces.value = await listProvinceApi()
    } catch {
      provinces.value = []
    }
  }

  /** 资质大类（旧 getInfoList(0)，/sys/aptitude/listByUp） */
  async function loadBigCates() {
    try {
      qualBigCate.value = await listQualInfoByUpApi({ upAptitudeId: 0 })
    } catch {
      qualBigCate.value = []
    }
  }

  async function loadCities(upAreaId: unknown) {
    try {
      cities.value = await listSubAreaApi(upAreaId as string | number)
    } catch {
      cities.value = []
    }
  }

  async function loadQualOptions(upAptitudeId: string | number) {
    try {
      return await listQualInfoByUpApi({ upAptitudeId })
    } catch {
      return []
    }
  }

  /* ---------------- 资质四级联动 ---------------- */

  /** 详情回填后按行级联加载（旧 getProject 的 setTimeout 0/1000/2000 错峰加载，此处按序 await 等效） */
  async function loadQualCascade(idx: number) {
    const row = info.value[idx]
    if (!row) return
    const fields: BidAptitudeField[] = ['aptitudeCate', 'aptitudeProfession', 'aptitudeLevel']
    for (const field of fields) {
      const upId = row[field]
      if (!upId) continue
      const options = await loadQualOptions(upId)
      Object.assign(row, buildAptitudeCascadePatch(field, options))
    }
  }

  /** 行字段变更（旧 selBigCate/selQualType/selQualType1；第四级为叶子无联动） */
  async function handleRowChange(payload: {
    index: number
    field: BidAptitudeField
    value: string
  }) {
    const row = info.value[payload.index]
    if (!row) return
    row[payload.field] = payload.value
    if (payload.field === 'aptitudeLevel1') return
    const options = await loadQualOptions(payload.value)
    Object.assign(row, buildAptitudeCascadePatch(payload.field, options))
  }

  function handleAddAptitude() {
    if (info.value.length < 4) info.value.push(createBidAptitudeRow(false))
  }

  function handleRemoveAptitude(index: number) {
    info.value.splice(index, 1)
  }

  /* ---------------- 字段联动 ---------------- */

  /** 项目类别选择（旧 selProjectCate：回填名称并判定“其他”类别） */
  function handleProjectCateChange(value: string | number | null) {
    const val = value === null ? '' : String(value)
    form.projectCate = val
    const match = projectCateOptions.value.find((item) => String(item.keyValue) === val)
    form.projectCateName = match ? String(match.valueName ?? '') : ''
    isOtherProject.value = match ? isOtherProjectCateName(match.valueName) : false
  }

  /** 省份切换联动城市（旧 getCurCities） */
  function handleProvinceChange(value: string | number | null) {
    form.province = value === null ? '' : String(value)
    loadCities(form.province)
  }

  /** FlowFieldGrid 内置控件回写（保持同一响应式表单对象，供 composable 闭包读取） */
  function handleFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /* ---------------- 详情回填 ---------------- */

  async function loadDetail() {
    const res = await getBidProjectByWfInstIdApi({ wfInstId: form.wfInstId as string })
    await loadCities(res.province)
    attachs.value = withAttachFileType((res.attachs || []) as UploadedFileItem[])
    const backfill = backfillBidProjectDetail(
      res,
      form as unknown as Record<string, unknown>,
      wfBaseMsg as unknown as Record<string, unknown>
    )
    info.value = backfill.info as unknown as BidAptitudeRow[]
    await Promise.all(backfill.info.map((_row, idx) => loadQualCascade(idx)))
    // 开标时间：编辑态转 Date 供日期选择器，只读态格式化文本（旧 :889-895）
    if (form.bidOpenDate) {
      form.bidOpenDate = isFormEdit.value
        ? new Date(form.bidOpenDate as string)
        : formatDateText(form.bidOpenDate)
    }
    // 项目类别“其他”拆分（旧 :896-904）
    if (backfill.isOtherProject) {
      isOtherProject.value = true
      otherProjectCate.value = backfill.otherProjectCate
      form.projectCate = backfill.projectCateCode
      form.projectCateName = '其他类别'
    }
  }

  async function initForm() {
    branch.value = (route.query.branch as string) ?? ''
    await Promise.all([loadDicts(), loadProvinces(), loadBigCates()])
    const wfInstId = route.query.wfInstId
    if (wfInstId && Number(wfInstId) > 0) {
      form.wfInstId = String(wfInstId)
      await loadDetail()
    } else {
      const user = authStore.userInfo
      form.applyManName = user?.userName ?? ''
      form.applyMan = user?.userId ?? ''
      form.province = (user?.provinceId as string) ?? ''
      await loadCities(form.province)
      wfBaseMsg.wfId = route.query.wfId as string
    }
  }

  /* ---------------- 保存 / 提交 ---------------- */

  function buildPayload(withCateName: boolean): BidProjectSavePayload {
    return buildBidProjectPayload(
      form as unknown as Record<string, unknown>,
      wfBaseMsg as unknown as Record<string, unknown>,
      info.value as unknown as Array<Record<string, unknown>>,
      {
        defWfTitle: defWfTitle.value,
        isOtherProject: isOtherProject.value,
        otherProjectCate: otherProjectCate.value,
        withCateName,
        // 附件列表（旧 getUploadData 的 params.attachs = form.attachs.value，:1038-1039）
        attachs: attachs.value as Array<Record<string, unknown>>
      }
    ) as BidProjectSavePayload
  }

  /** 提交前完整校验（旧 onSubmit :1091-1172） */
  function checkSubmit(): boolean {
    const warn = (msg: string) => {
      ElMessage.warning(msg)
      return false
    }
    const partnerSkip = Number(branch.value) === 1 ? BID_PROJECT_PARTNER_KEYS : []
    const formCheck = validateLegacyForm(
      BID_PROJECT_FIELD_RULES,
      form as unknown as Record<string, unknown>,
      partnerSkip
    )
    if (!formCheck.valid) return warn(formCheck.message)
    if (!hasAttachType(attachs.value, 1)) return warn('请上传招标公告截图！')
    if (!hasAttachType(attachs.value, 2)) return warn('请上传招标文件！')
    if (!hasAttachType(attachs.value, 3)) return warn('请上传清单文件！')
    if (!isBidAptitudeComplete(info.value as unknown as Array<Record<string, unknown>>)) {
      return warn('请将资质信息填写完整！')
    }
    if (isOtherProject.value && !otherProjectCate.value) {
      ElMessage.error('您选择的其他项目，请填写项目类别')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave 校验全部注释仅直存，保留“其他项目类别”必填（:1174-1240）
      validate: () => {
        if (isOtherProject.value && !otherProjectCate.value) {
          ElMessage.error('您选择的其他项目，请填写项目类别')
          return false
        }
        return true
      },
      onSave: async () => {
        const params = buildPayload(false)
        const newInstId = await saveBidProjectApi(params)
        if (newInstId) form.wfInstId = String(newInstId)
        isOtherProject.value = false
        await loadDetail()
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: wfBaseMsg.wfId,
      validate: checkSubmit,
      onSubmit: async (staffId) => {
        if (staffId !== undefined && staffId !== null) wfBaseMsg.nextStaffId = staffId
        await submitBidProjectApi(buildPayload(true))
      }
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: wfBaseMsg.wfId,
      note: opinion.value
    })

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  watch(
    () => form.projectCost,
    (val) => {
      wanAmount.checkAmount('projectCost', val, isFormEdit.value)
    }
  )
  watch(
    () => form.costIncome,
    (val) => {
      wanAmount.checkAmount('costIncome', val, isFormEdit.value)
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    wfBaseMsg,
    attachs,
    info,
    provinces,
    cities,
    qualBigCate,
    tenderMethodOptions,
    projectCateOptions,
    otherProjectCate,
    isOtherProject,
    branch,
    defWfTitle,
    wanAmount,
    opinion,
    switchType,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleFormUpdate,
    handleRowChange,
    handleAddAptitude,
    handleRemoveAptitude,
    handleProjectCateChange,
    handleProvinceChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
