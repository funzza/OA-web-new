/**
 * 通用信息发布流程表单状态与流程动作编排（任务卡 T-0046 分片 A）
 * 对照旧前端 src/views/flow/form/publish_info/NewsContent.vue（1277 行，
 * 只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - init :635-680（字典加载、新建/详情分支、loadData、pageMod）
 * - getNew :826-878（详情回填、showSelOrgs、applyMan、已选平台解析）
 * - loadData :715-766（机构树、新建默认全选部门）
 * - pageMod :681-688 / changeMod :689-696 / doSaveTpl :697-714（模板选用与存为模板）
 * - onSubmit :961-1004 / onFinishProc :1083-1128 / 撤销撤回回退 :1030-1141
 * 落实：D15 六状态、D6.1 富文本、LI-034 只读纯 HTML 展示、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getInfoModApi, pageInfoModApi, saveInfoModApi, type InfoModItem } from '@/api/info'
import {
  getPublishInfoApi,
  submitPublishInfoApi,
  type PublishInfoSaveSubmitPayload
} from '@/api/flow/publish-info'
import { getSmDictValByKeyCodeApi, type DictValueItem } from '@/api/sys/dict'
import { getOrgTreeApi, type OrgTreeNode } from '@/api/sys/org'
import { finishTaskApi } from '@/api/flow/inst'
import type { StaffItem } from '@/api/staff'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem } from '@/flow/types'
import type {
  PublishInfoFormModel,
  PublishInfoModModel,
  PublishInfoOrgItem,
  PublishInfoPlatformOption
} from '../types'
import {
  assignPublishInfoBackfill,
  buildDefWfTitle,
  buildPublishInfoPayload,
  buildShowSelOrgs,
  computePublishInfoProgress,
  createInitialPublishInfoForm,
  flattenOrgTree,
  formatNowDate,
  mapPromPlatformToOptions,
  mapStaffSelectionToReceives,
  parsePromPlatform,
  validatePublishInfoTitle
} from './publishInfoPure'

/** 已选推广平台初始化结构（旧 initSelPlatforms :371） */
interface InitSelPlatform {
  keyValue: string
  valueName?: string
}

/** 右侧填写导航分节（01 基本信息 / 02 发布范围 / 03 信息内容 / 04 附件区域） */
const PUBLISH_INFO_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '基本信息', subtitle: '流程标题、信息标题与备注说明' },
  { id: 'section-scope', number: '02', title: '发布范围', subtitle: '发布部门与接收人员' },
  { id: 'section-content', number: '03', title: '信息内容', subtitle: '信息正文，支持富文本编辑' },
  { id: 'section-attach', number: '04', title: '附件区域', subtitle: '相关附件上传与查看' }
]

/**
 * 通用信息发布表单组合式函数
 * @param title 流程名（路由 title，如「公司新闻」），用于流程标题拼接与新闻类型行显隐
 */
export function usePublishInfoForm(title: string) {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')

  // 初值键集合与旧 form 严格一一对应（NewsContent.vue:372-453）
  const form = reactive<PublishInfoFormModel>(createInitialPublishInfoForm())

  const dictNewsTypeList = ref<DictValueItem[]>([])
  const dictPlatformList = ref<DictValueItem[]>([])
  const initSelPlatforms = ref<InitSelPlatform[]>([])
  const orgTreeData = ref<OrgTreeNode[]>([])
  /** 机构弹窗打开时预勾选的部门 ID（旧 formtTreeData 的 orgs 勾选态 :715-744） */
  const checkedOrgIds = ref<string[]>([])

  const modList = ref<InfoModItem[]>([])
  const infoModId = ref<number | string>('')
  const showTplModal = ref(false)
  /** 路由携带的任务 ID（旧 oprateParam.taskId :456-459、:656-658） */
  const taskId = ref<number | string>('')

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => {
    const actions = resolveFlowActions(flowState.value, { canPrint: true })
    // 旧页面保存按钮整段被注释（NewsContent.vue:48-50），强制隐藏保存入口
    return { ...actions, showSave: false }
  })

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  /** 流程标题（旧 defWfTitle :560-568） */
  const defWfTitle = computed(() => buildDefWfTitle(form.applyManName, form.infoTitle, title))

  /** 已选推广平台选项（旧 selPlatforms :575-600） */
  const selPlatforms = computed<PublishInfoPlatformOption[]>(() =>
    initSelPlatforms.value.map((item) => {
      const valueName =
        item.valueName ||
        dictPlatformList.value.find((dict) => String(dict.keyValue) === String(item.keyValue))
          ?.valueName ||
        ''
      return { value: String(item.keyValue), label: String(valueName) }
    })
  )

  /** 推广平台下拉可选项（旧 mutiselOptions :603-617） */
  const platformOptions = computed<PublishInfoPlatformOption[]>(() =>
    mapPromPlatformToOptions(dictPlatformList.value)
  )

  /**
   * 编辑态多选绑定值
   * 旧 v-select 的 set 为空实现（NewsContent.vue:598-599），用户改选被静默丢弃；
   * 新实现放开编辑（载荷字段与口径不变），已登记核对表遗留观察项
   */
  const selPlatformValues = computed<string[]>({
    get: () => selPlatforms.value.map((item) => item.value),
    set: (values) => {
      initSelPlatforms.value = values.map((value) => ({ keyValue: value }))
    }
  })

  /** 是否公司新闻路由（旧 :91 仅公司新闻渲染新闻类型与推广平台） */
  const isNewsRoute = computed(() => title === '公司新闻')

  /** 选择模板行显隐（旧 :166 !exit_wfInstId && modList.length > 0） */
  const showModRow = computed(
    () =>
      !(form.wfInstId !== '' && form.wfInstId != null && Number(form.wfInstId) > 0) &&
      modList.value.length > 0
  )

  /** 分节填写进度与底部动态分态提示 */
  const progressState = computed(() =>
    computePublishInfoProgress({
      form,
      isFormEdit: isFormEdit.value,
      isH: flowState.value.isH,
      isOprate: flowState.value.isOprate
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const basePendingCount = computed(() => progressState.value.basePendingCount)
  const saveHint = computed(() => progressState.value.saveHint)

  /** 初始化（旧 init :635-680） */
  async function init() {
    Object.assign(form, createInitialPublishInfoForm())
    dictNewsTypeList.value = []
    dictPlatformList.value = []
    initSelPlatforms.value = []
    infoModId.value = ''
    taskId.value = ''
    opinion.value = ''
    switchType.value = 1

    const rawBigCate = route.query.bigCate
    const queryBigCate =
      rawBigCate !== undefined && rawBigCate !== null && String(rawBigCate) !== ''
        ? String(rawBigCate)
        : ''
    // 公司新闻路由缺少 bigCate 参数时兜底默认 '1'（与旧路由 ?bigCate=1 及后端 StmInfo.bigCate 一致）
    const effectiveBigCate = queryBigCate || (isNewsRoute.value ? '1' : '')

    // 公司新闻路由或 bigCate=1 时始终加载新闻类型与推广平台字典
    if (isNewsRoute.value || effectiveBigCate === '1') {
      const newsTypeRes = await getSmDictValByKeyCodeApi('newsType').catch(() => [])
      dictNewsTypeList.value = newsTypeRes || []
      if (!route.query.wfInstId && dictNewsTypeList.value.length > 0) {
        // 新建时新闻类型默认选择第一项（旧 :641-645）
        const firstVal = dictNewsTypeList.value[0].keyValue
        form.newsType = firstVal !== '' && firstVal != null ? String(firstVal) : ''
      }

      const platformRes = await getSmDictValByKeyCodeApi('promPlatform').catch(() => [])
      dictPlatformList.value = platformRes || []
      if (!route.query.wfInstId) {
        // 新建时推广平台默认选择全部平台（旧 :650-653）
        initSelPlatforms.value = (platformRes || []).map((item) => ({
          keyValue: item.keyValue !== '' && item.keyValue != null ? String(item.keyValue) : '',
          valueName: item.valueName
        }))
      }
    }

    if (route.query.taskId) {
      // 记录任务 ID（旧 :656-658）
      taskId.value = route.query.taskId as string
    }

    if (route.query.wfInstId) {
      // 路由携带 wfInstId => 拉取详情回填
      form.wfInstId = route.query.wfInstId as string
      await getNew()
    } else {
      // 新建态：申请日期取今天，流程与大类取路由参数（公司新闻缺省兜底 '1'），申请人取当前登录用户
      form.applyDate = formatNowDate()
      form.wfId = (route.query.wfId as string) ?? ''
      form.bigCate = effectiveBigCate
      const userinfo = authStore.userInfo
      if (userinfo) {
        form.applyManName = userinfo.userName
        form.applyMan = userinfo.userId
      }
    }

    await loadData()
    await pageMod()
  }

  /** 详情回填（旧 getNew :826-878） */
  async function getNew() {
    if (!form.wfInstId || Number(form.wfInstId) <= 0) return

    const res = await getPublishInfoApi(form.wfInstId)
    const info = res.info || {}
    const wfBaseMsg = res.wfBaseMsg || {}

    // 先回填 wfBaseMsg 再回填 info，仅写入 form 已存在的键（旧 :835-844）
    assignPublishInfoBackfill(form, wfBaseMsg, info)

    const orgs: PublishInfoOrgItem[] = res.orgs || []
    form.receives = res.receives || []
    form.showSelOrgs = buildShowSelOrgs(orgs)
    form.orgs = orgs
    form.fileInfos = res.fileInfos || []
    form.applyMan = info.issueMan
    form.applyManName = info.issueManName

    // 已选平台解析（旧 :869-874，新实现做空值保护）
    initSelPlatforms.value = parsePromPlatform(info.promPlatform)

    await loadData(orgs)
  }

  /** 加载机构树；新建态默认全选部门（旧 loadData :715-744 + doDefaultSelectAllOrg :750-766） */
  async function loadData(orgs?: PublishInfoOrgItem[]) {
    const tree = await getOrgTreeApi().catch(() => [])
    orgTreeData.value = tree

    // 新建时默认选中所有部门（旧 :737-739）
    if (!route.query.wfInstId) {
      const allOrgs = flattenOrgTree(tree)
      form.orgs = allOrgs
      form.showSelOrgs = buildShowSelOrgs(allOrgs)
    }

    // 机构弹窗预勾选态：优先入参 orgs，否则当前发布范围（旧 formtTreeData checked :728）
    const preset = orgs && orgs.length > 0 ? orgs : form.orgs || []
    checkedOrgIds.value = preset.map((item) => String(item.orgId ?? ''))
  }

  /** 模板分页（旧 pageMod :681-688） */
  async function pageMod() {
    const res = await pageInfoModApi({ pageNo: 1, pageSize: 10000 }).catch(() => null)
    modList.value = res?.list || []
  }

  /** 选用模板回填正文与附件（旧 changeMod :689-696） */
  async function changeMod(val: unknown) {
    const infoModIdValue = (val ?? '') as number | string
    if (infoModIdValue === '') return
    infoModId.value = infoModIdValue
    const res = await getInfoModApi(infoModIdValue)
    form.fileInfos = res.attachs || []
    form.infoDetail = res.infoDetail || ''
  }

  /** 存为模板：信息内容为空时拦截（旧 doSaveTpl :697-703） */
  function doSaveTpl() {
    if (!form.infoDetail || form.infoDetail.length === 0) {
      ElMessage.error('请先填写信息内容')
      return
    }
    showTplModal.value = true
  }

  /** 确认保存为模板（旧 onTplOk :707-714） */
  async function onTplOk(mod: PublishInfoModModel) {
    await saveInfoModApi({
      modName: mod.modName,
      modDesc: mod.modDesc,
      attachs: form.fileInfos,
      infoDetail: form.infoDetail
    })
    ElMessage.success('保存成功！')
    showTplModal.value = false
  }

  /** 部门选择确认（旧 onOk :812-820 + deepNodeChecked :794-811） */
  function handleOrgsConfirmed(orgs: PublishInfoOrgItem[]) {
    form.orgs = orgs
    form.showSelOrgs = buildShowSelOrgs(orgs)
  }

  /** 人员选择确认（旧 SelectUser 回传 receives） */
  function handleReceivesConfirmed(selection: StaffItem | StaffItem[]) {
    form.receives = mapStaffSelectionToReceives(selection)
  }

  /** 删除单个已选人员（旧 SelectUser deleteReceives :229-231） */
  function handleDeleteReceive(index: number) {
    form.receives?.splice(index, 1)
  }

  /** 组装保存/提交请求体（旧 getUploadData :879-929） */
  function buildPayload(): PublishInfoSaveSubmitPayload {
    return buildPublishInfoPayload({ form, title, selPlatforms: selPlatforms.value })
  }

  /** 发布（编辑态提交，旧 onSubmit :961-1004 → doSubmit :995-1004） */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: taskId.value,
      wfId: form.wfId,
      validate: () => {
        const result = validatePublishInfoTitle(form.infoTitle)
        if (!result.valid) {
          ElMessage.warning(result.message || '信息有误，请检查。')
          return false
        }
        return true
      },
      onSubmit: async (nextStaffId) => {
        if (nextStaffId != null) {
          form.nextStaffId = nextStaffId
        }
        await submitPublishInfoApi(buildPayload())
      }
    })

  /** 发布（办理态调度，旧 onFinishProc :1083-1128 → doFinishTask :1119-1128） */
  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: taskId.value,
      wfId: form.wfId,
      note: opinion.value,
      onFinish: async (staffId) => {
        if (staffId != null) {
          form.nextStaffId = staffId
        }
        await finishTaskApi({
          taskId: String(taskId.value ?? ''),
          note: opinion.value,
          nextStaffId: staffId ?? undefined
        })
      }
    })

  /** 撤销流程（旧 onCancelProc :1030-1051） */
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: taskId.value
    })

  /** 发起人撤回流程（旧 onRecallProc :1053-1070） */
  const handleRecall = () => actionController.recallProcess(taskId.value as string)

  /** 打开回退弹窗（旧 onBackDirect :1130-1132） */
  const handleBackDirect = () => actionController.openBackDirect()

  /** 回退成功（旧 BackProOk :1134-1137） */
  const handleBackSuccess = () => actionController.handleBackDirectSuccess()

  /** 打印（经框架动作栏统一处理，D6.5/D14） */
  const handlePrint = () => actionController.printProcess()

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode,
      route.query.bigCate
    ],
    () => {
      void init()
    }
  )

  onMounted(() => {
    void init()
  })

  return {
    form,
    init,
    opinion,
    switchType,
    sections: PUBLISH_INFO_SECTIONS,
    sectionStatus,
    basePendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    defWfTitle,
    isNewsRoute,
    showModRow,
    dictNewsTypeList,
    platformOptions,
    selPlatforms,
    selPlatformValues,
    modList,
    infoModId,
    taskId,
    showTplModal,
    orgTreeData,
    checkedOrgIds,
    changeMod,
    doSaveTpl,
    onTplOk,
    handleOrgsConfirmed,
    handleReceivesConfirmed,
    handleDeleteReceive,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleBackSuccess,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
