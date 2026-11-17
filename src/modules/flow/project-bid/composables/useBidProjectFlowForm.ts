/**
 * 投标立项表单状态与流程动作编排（/flow/bidproject）
 * 对照旧前端 BidProject.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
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
import {
  assignFormValues,
  withAttachFileType,
  formatDateText,
  buildDefaultWfTitle
} from '../utils/projectBidPure'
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

/** 投标立项表单模型（字段与旧 data.form 逐字对齐） */
export type BidProjectFormModel = {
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
}

function createDefaultForm(): BidProjectFormModel {
  return {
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
  }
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

  const wanAmount = useWanAmountPrompt()
  const form = reactive<BidProjectFormModel>(createDefaultForm())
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

  async function loadDicts() {
    const [tenderMethod, projectCate] = await Promise.all([
      getDictValuesApi('tenderMethod'),
      getDictValuesApi('projectCate')
    ])
    tenderMethodOptions.value = tenderMethod || []
    projectCateOptions.value = projectCate || []
  }

  async function loadProvinces() {
    provinces.value = await listProvinceApi().catch(() => [])
  }

  async function loadBigCates() {
    qualBigCate.value = await listQualInfoByUpApi({ upAptitudeId: 0 }).catch(() => [])
  }

  async function loadCities(upAreaId: unknown) {
    if (upAreaId === null || upAreaId === undefined || upAreaId === '') {
      cities.value = []
      return
    }
    cities.value = await listSubAreaApi(upAreaId as string | number).catch(() => [])
  }

  async function loadQualOptions(upAptitudeId: string | number) {
    return listQualInfoByUpApi({ upAptitudeId }).catch(() => [])
  }

  async function loadQualCascade(idx: number) {
    const row = info.value[idx]
    if (!row) return
    const fields: BidAptitudeField[] = ['aptitudeCate', 'aptitudeProfession', 'aptitudeLevel']
    for (const field of fields) {
      const upId = row[field]
      if (!upId) continue
      const options = await loadQualOptions(upId)
      Object.assign(row, buildAptitudeCascadePatch(field, options, true))
    }
  }

  async function handleRowChange(payload: {
    index: number
    field: BidAptitudeField
    value: string
  }) {
    const row = info.value[payload.index]
    if (!row) return
    row[payload.field] = payload.value
    if (payload.field === 'aptitudeLevel1') return
    const options = payload.value ? await loadQualOptions(payload.value) : []
    Object.assign(row, buildAptitudeCascadePatch(payload.field, options, false))
  }

  function handleAddAptitude() {
    if (info.value.length < 4) info.value.push(createBidAptitudeRow(false))
  }

  function handleRemoveAptitude(index: number) {
    info.value.splice(index, 1)
  }

  function handleProjectCateChange(value: string | number | null) {
    const val = value === null ? '' : String(value)
    form.projectCate = val
    const match = projectCateOptions.value.find((item) => String(item.keyValue) === val)
    form.projectCateName = match ? String(match.valueName ?? '') : ''
    isOtherProject.value = match ? isOtherProjectCateName(match.valueName) : false
  }

  /** 省份切换联动城市（旧 getCurCities，切换省份时同步清空旧城市 ID 与名称） */
  function handleProvinceChange(value: string | number | null) {
    form.province = value === null ? '' : String(value)
    form.city = ''
    form.cityName = ''
    loadCities(form.province)
  }

  function handleFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  async function loadDetail() {
    const res = await getBidProjectByWfInstIdApi({ wfInstId: form.wfInstId })
    await loadCities(res.province)
    attachs.value = withAttachFileType((res.attachs || []) as UploadedFileItem[])
    const backfill = backfillBidProjectDetail(res, form, wfBaseMsg)
    info.value = backfill.info
    await Promise.all(backfill.info.map((_row, idx) => loadQualCascade(idx)))
    if (form.bidOpenDate) {
      form.bidOpenDate = isFormEdit.value
        ? new Date(form.bidOpenDate as string)
        : formatDateText(form.bidOpenDate)
    }
    if (backfill.isOtherProject) {
      isOtherProject.value = true
      otherProjectCate.value = backfill.otherProjectCate
      form.projectCate = backfill.projectCateCode
      form.projectCateName = '其他类别'
    } else {
      isOtherProject.value = false
      otherProjectCate.value = ''
    }
  }

  async function initForm() {
    Object.assign(form, createDefaultForm())
    Object.assign(wfBaseMsg, { importance: '1', wfTitle: '', wfId: '', nextStaffId: '' })
    attachs.value = []
    info.value = [createBidAptitudeRow(true)]
    cities.value = []
    otherProjectCate.value = ''
    isOtherProject.value = false
    opinion.value = ''
    switchType.value = 1
    wanAmount.reset()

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
      form.province =
        user?.provinceId !== undefined && user?.provinceId !== null && user?.provinceId !== ''
          ? String(user.provinceId)
          : ''
      await loadCities(form.province)
      wfBaseMsg.wfId = (route.query.wfId as string) || ''
    }
  }

  function buildPayload(withCateName: boolean): BidProjectSavePayload {
    return buildBidProjectPayload(form, wfBaseMsg, info.value, {
      defWfTitle: defWfTitle.value,
      isOtherProject: isOtherProject.value,
      otherProjectCate: otherProjectCate.value,
      withCateName,
      attachs: attachs.value
    })
  }

  function checkSubmit(): boolean {
    const warn = (msg: string) => {
      ElMessage.warning(msg)
      return false
    }
    const partnerSkip = Number(branch.value) === 1 ? BID_PROJECT_PARTNER_KEYS : []
    const formCheck = validateLegacyForm(BID_PROJECT_FIELD_RULES, form, partnerSkip)
    if (!formCheck.valid) return warn(formCheck.message)
    if (!hasAttachType(attachs.value, 1)) return warn('请上传招标公告截图！')
    if (!hasAttachType(attachs.value, 2)) return warn('请上传招标文件！')
    if (!hasAttachType(attachs.value, 3)) return warn('请上传清单文件！')
    if (!isBidAptitudeComplete(info.value)) {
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
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  watch(
    () => form.projectCost,
    (val) => wanAmount.checkAmount('projectCost', val, isFormEdit.value)
  )
  watch(
    () => form.costIncome,
    (val) => wanAmount.checkAmount('costIncome', val, isFormEdit.value)
  )
  watch(
    () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
    () => initForm()
  )
  onMounted(() => initForm())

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
