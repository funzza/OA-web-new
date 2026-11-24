/**
 * 红头文件流程表单主编排组合式函数
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/publish_info/RedHeadFile.vue（1326 行）
 * 单份定义驱动 6 状态多态；承接发文字号生成、模板加载、机关代字、发布范围选择与保存/提交/调度。
 * 不复刻死代码：pageMod 选择模板（:687,694-701）与 doSaveTpl/onTplOk 存为模板（:731-748）。
 */

import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState, useFlowActionController, resolveFlowActions } from '@/flow'
import { finishTaskApi } from '@/api/flow/inst'
import { getOrgTreeApi, type OrgTreeNode } from '@/api/sys/org'
import { getInfoModApi, pageOfficialWordApi } from '@/api/info'
import { getSmDictValByKeyCodeApi } from '@/api/sys/dict'
import {
  getPublishInfoApi,
  submitPublishInfoApi,
  generateFullWordApi
} from '@/api/flow/publish-info'
import { buildFileUrlById } from '@/api/file-url'
import type { UploadedFileItem } from '@/api/file'
import type { StaffItem } from '@/api/staff'
import {
  RED_HEAD_FILE_INFO_MOD_ID,
  BOSS_USER_ID,
  type PublishInfoFormModel,
  type PublishInfoOrgItem
} from '../types'
import {
  validateRedHeadTitle,
  flattenOrgTree,
  buildShowSelOrgs,
  buildDefWfTitle,
  buildRedHeadPayload,
  computeRedHeadProgress,
  createInitialRedHeadForm,
  mapWordList,
  parseInitSelPlatforms,
  buildPromPlatform,
  normalizeFileInfos,
  mergeBackfillKeys
} from './redHeadFilePure'

/** 机关代字下拉选项 */
export interface WordOption {
  text: string
  value: string | number
}

export function useRedHeadFileForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const currentUserId = computed(() => String(authStore.userInfo?.userId || ''))

  const form = reactive<PublishInfoFormModel>(createInitialRedHeadForm())

  const wordList = ref<WordOption[]>([])
  const templateFiles = ref<UploadedFileItem[]>([])
  const initSelPlatforms = ref<Array<{ keyValue: string }>>([])
  const orgTreeData = ref<OrgTreeNode[]>([])
  const checkedOrgIds = ref<Array<string | number>>([])
  const showOrgModal = ref(false)
  const showStaffPicker = ref(false)
  const switchType = ref(1)
  const opinion = ref('')

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  // 流程公共 6 状态
  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  // 红头专属状态（旧 isBoos :612-614 / isReOperation :615-622）
  const isBoos = computed(() => String(authStore.userInfo?.userId) === String(BOSS_USER_ID))
  const isReOperation = computed(
    () =>
      !flowState.value.isH &&
      String(form.applyMan) === currentUserId.value &&
      route.query.tacheCode === 'reOperation'
  )

  // 派生 FlowShell 操作栏：canPrint 提供打印（旧打印按钮注释，偏差登记）；showSave 恒 false
  const actions = computed(() => ({
    ...resolveFlowActions(flowState.value, { canPrint: true }),
    showSave: false
  }))

  const defWfTitle = computed(() => buildDefWfTitle(form.applyManName, form.infoTitle))

  /** 分节填写进度与底部动态分态提示 */
  const progressState = computed(() =>
    computeRedHeadProgress({
      form,
      isFormEdit: flowState.value.isFormEdit,
      isH: flowState.value.isH,
      isOprate: flowState.value.isOprate,
      isReOperation: isReOperation.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const basePendingCount = computed(() => progressState.value.basePendingCount)
  const saveHint = computed(() => progressState.value.saveHint)

  /** 新建默认日期 YYYY-MM-DD */
  function today(): string {
    const now = new Date()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${now.getFullYear()}-${month}-${day}`
  }

  /** 加载机构树；新建态默认全选发布范围（旧 loadData :749-800 / doDefaultSelectAllOrg :784-800） */
  async function loadData(orgs?: PublishInfoOrgItem[]) {
    try {
      const tree = await getOrgTreeApi()
      orgTreeData.value = tree
      if (!route.query.wfInstId) {
        const allOrgs = flattenOrgTree(tree)
        if (allOrgs.length > 0) {
          form.orgs = allOrgs
          form.showSelOrgs = buildShowSelOrgs(allOrgs)
        }
      }
      const seed = Array.isArray(orgs) ? orgs : form.orgs || []
      checkedOrgIds.value = seed.map((item) => item.orgId ?? '')
    } catch {
      orgTreeData.value = []
    }
  }

  /** 模板加载：模板文件 + 红头文件发布规范只读正文（旧 getMod :702-710） */
  async function getMod() {
    try {
      const res = await getInfoModApi(RED_HEAD_FILE_INFO_MOD_ID)
      templateFiles.value = res?.attachs || []
      form.infoDetail = res?.infoDetail || ''
    } catch {
      templateFiles.value = []
    }
  }

  /** 机关代字下拉（旧 getWord :711-730） */
  async function getWord() {
    try {
      const res = await pageOfficialWordApi({ pageNo: 1, pageSize: 10 })
      wordList.value = mapWordList(res?.pageInfo?.list)
    } catch {
      wordList.value = []
    }
  }

  /** 编辑态详情回填（旧 getNew :860-912） */
  async function getNew() {
    const wfInstId = form.wfInstId
    if (!wfInstId || Number(wfInstId) <= 0) return
    try {
      const res = await getPublishInfoApi(String(wfInstId))
      const info = res?.info || {}
      // 先 wfBaseMsg 后 info，仅回填已存在键（旧 :869-878）
      mergeBackfillKeys(form, res?.wfBaseMsg)
      mergeBackfillKeys(form, info)

      const orgs = res?.orgs || []
      form.receives = res?.receives || []
      form.showSelOrgs = buildShowSelOrgs(orgs)
      form.fileInfos = normalizeFileInfos(res?.fileInfos || [])
      form.orgs = orgs
      form.applyMan = info.issueMan
      form.applyManName = info.issueManName
      initSelPlatforms.value = parseInitSelPlatforms(info.promPlatform)
      await loadData(orgs)
    } catch {
      ElMessage.error('获取红头文件详情失败')
    }
  }

  /** 初始化（旧 init :640-693；不复刻 pageMod 死代码） */
  async function init() {
    Object.assign(form, createInitialRedHeadForm())
    initSelPlatforms.value = []
    opinion.value = ''
    switchType.value = 1

    // bigCate == 1 时加载新闻类型/推广平台字典（旧 :643-662；红头无此二字段 UI 行，保留请求）
    if (String(route.query.bigCate) === '1') {
      try {
        const [newsType, platform] = await Promise.all([
          getSmDictValByKeyCodeApi('newsType'),
          getSmDictValByKeyCodeApi('promPlatform')
        ])
        if (!route.query.wfInstId) {
          if (newsType && newsType.length > 0) form.newsType = newsType[0].keyValue
          initSelPlatforms.value = (platform || []).map((item) => ({
            keyValue: String(item.keyValue ?? '')
          }))
        }
      } catch {
        // 字典降级兜底
      }
    }

    if (route.query.wfInstId) {
      form.wfInstId = route.query.wfInstId as string
      await getNew()
    } else {
      form.applyDate = today()
      form.wfId = route.query.wfId as string
      form.bigCate = route.query.bigCate as string
      if (authStore.userInfo) {
        form.applyManName = authStore.userInfo.userName
        form.applyMan = authStore.userInfo.userId
      }
    }

    await loadData()
    await getMod()
    await getWord()
  }

  /** 组装保存/提交载荷 */
  function buildPayload() {
    return buildRedHeadPayload({
      form,
      defWfTitle: defWfTitle.value,
      promPlatform: buildPromPlatform(initSelPlatforms.value),
      fileInfos: form.fileInfos,
      receives: form.receives
    })
  }

  /** 机关代字选择联动：同步 word 文本供只读回显 */
  function handleWordChange(wordId: string | number) {
    const opt = wordList.value.find((item) => String(item.value) === String(wordId))
    form.word = opt ? opt.text : ''
  }

  /** 打开选择部门弹窗（编辑态；旧选部门按钮注释属死代码，新实现登记） */
  function openOrgModal() {
    checkedOrgIds.value = (form.orgs || []).map((item) => item.orgId ?? '')
    showOrgModal.value = true
  }

  function confirmOrgModal(orgs: PublishInfoOrgItem[]) {
    form.orgs = orgs
    form.showSelOrgs = buildShowSelOrgs(orgs)
  }

  /** 人员选择确认（编辑态）→ receives = [{userId, staffId, staffName}] */
  function confirmStaffPicker(selection: StaffItem | StaffItem[]) {
    const list = Array.isArray(selection) ? selection : [selection]
    form.receives = list.map((item) => ({
      userId: item.userId as number | string,
      staffId: item.staffId,
      staffName: item.staffName
    }))
    showStaffPicker.value = false
  }

  /** 删除单个已选接收人员 */
  function handleDeleteReceive(index: number) {
    form.receives?.splice(index, 1)
  }

  /** 模板文件下载（旧 onDownload :1189-1191 util.downLoadFile） */
  function downloadTemplateFile(item: UploadedFileItem) {
    const url = buildFileUrlById(item.fileId, authStore.token ?? null)
    if (typeof window !== 'undefined' && url) {
      window.open(url, '_blank')
    }
  }

  /** 生成发文字号（旧 generateFullWord :1258-1265；后端无数据体，空值保护不更新 fullWord） */
  async function generateFullWord(infoId: number | string | undefined) {
    const data = await generateFullWordApi(infoId as number | string)
    if (data !== null && data !== undefined && data !== '') {
      form.fullWord = data as string
    }
  }

  /** 编辑态发布（旧 onSubmit :991-1004 / doSubmit :1021-1030） */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const check = validateRedHeadTitle(form.infoTitle)
        if (!check.valid) {
          ElMessage.warning(check.message)
          return false
        }
        return true
      },
      onSubmit: async (nextStaffId) => {
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        await submitPublishInfoApi(buildPayload())
      }
    })

  /** 办理态发布（旧 onFinishProc :1109-1155） */
  const handleFinishProc = async () => {
    // 申请人重办分支：不校验意见，先提交后调度（旧 :1115-1121）
    if (isReOperation.value) {
      actionController.submitting.value = true
      try {
        await submitPublishInfoApi(buildPayload())
        await finishTaskApi({
          taskId: String(route.query.taskId ?? ''),
          note: opinion.value,
          // 旧此分支不走选人，oprateParam.nextStaffId 恒为 undefined（RedHeadFile.vue:1115-1121）
          nextStaffId: form.nextStaffId || undefined
        })
        ElMessage.success('提交成功！')
        router.back()
      } catch {
        // 异常由全局 http 拦截器处理
      } finally {
        actionController.submitting.value = false
      }
      return
    }

    // 常规审批分支（旧 :1137-1151）
    await actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value,
      onFinish: async (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        if (isBoos.value) {
          await generateFullWord(form.infoId)
        }
        await finishTaskApi({
          taskId: String(route.query.taskId ?? ''),
          note: opinion.value,
          nextStaffId: staffId ?? undefined
        })
      }
    })
  }

  const handleBackDirect = () => actionController.openBackDirect()
  const handleBackDirectSuccess = () => actionController.handleBackDirectSuccess()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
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

  // 挂载后初始化（对照旧 created() -> init()，RedHeadFile.vue:624-626）
  onMounted(() => {
    init()
  })

  return {
    form,
    wordList,
    templateFiles,
    orgTreeData,
    checkedOrgIds,
    showOrgModal,
    showStaffPicker,
    opinion,
    switchType,
    actionController,
    flowState,
    isBoos,
    isReOperation,
    actions,
    defWfTitle,
    sectionStatus,
    basePendingCount,
    saveHint,
    init,
    buildPayload,
    handleWordChange,
    openOrgModal,
    confirmOrgModal,
    confirmStaffPicker,
    handleDeleteReceive,
    downloadTemplateFile,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleBackDirectSuccess,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
