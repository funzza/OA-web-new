/**
 * 流程中心五合一列表状态与交互逻辑 composable
 * 对照旧前端：src/views/flow/Index.vue
 */

import { ref, reactive, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { usePermission } from '@/core/permission'
import {
  pageReqProcApi,
  pageProcActApi,
  pageWaitDealTaskApi,
  pageDealedTaskApi,
  listFlowCateApi,
  listWfInfoApi,
  finishTaskBatchApi,
  exportProcApi,
  urgeTaskApi,
  type FlowCateItem,
  type FlowInfoSimpleItem
} from '@/api'
import {
  DEFAULT_FLOW_QUERY_PARAM,
  type FlowCenterType,
  type FlowCenterQueryParams,
  type FlowTaskItem,
  type FlowTaskPageResult,
  type FlowUrgeTaskModel
} from '../types'
import {
  resolveFlowCenterType,
  buildFlowDetailPath,
  buildBatchFinishPayload,
  resolveExportFromFlag,
  validateDateRange,
  isFlowArchived
} from '../utils/flowCenterPure'
import { useFlowCenterCache } from './useFlowCenterCache'

export function useFlowCenterList() {
  const router = useRouter()
  const route = useRoute()
  const authStore = useAuthStore()
  const { hasPermission } = usePermission()
  const {
    getFlowPageQueryCache,
    saveFlowPageQueryParams,
    getFlowPageDataCache,
    updateFlowPageDataCache
  } = useFlowCenterCache()

  const loading = ref<boolean>(false)
  const currentType = ref<FlowCenterType>(resolveFlowCenterType(route.path, route.query.type))

  const param = reactive<FlowCenterQueryParams>({
    ...DEFAULT_FLOW_QUERY_PARAM,
    ...getFlowPageQueryCache(currentType.value)
  })

  const flowPage = ref<FlowTaskPageResult>(getFlowPageDataCache(currentType.value))
  const cateLists = ref<FlowCateItem[]>([])
  const wfList = ref<FlowInfoSimpleItem[]>([])
  const toPage = ref<string>('')
  const showAdvanced = ref<boolean>(false)

  // 待办勾选 taskId 列表
  const taskIds = ref<Array<number | string>>([])
  // 监控/查询勾选 wfInstId 列表
  const wfInstIds = ref<Array<number | string>>([])

  // 催办参数（修复 LI-064）
  const insturgeTaskParam = reactive<FlowUrgeTaskModel>({
    isSendSms: 0,
    content: '',
    urgeMsgs: []
  })
  const showUrgeDialog = ref<boolean>(false)

  const loginUserId = computed<string | number>(() => {
    return authStore.userInfo?.userId ?? ''
  })

  const isGoOk = computed<boolean>(() => {
    const p = Number(toPage.value)
    return p >= 1 && p <= (flowPage.value.pages || 1)
  })

  // 监听日期变化进行前后校验（对照 Index.vue:351-364）
  watch(
    () => param.beginDate,
    (val) => {
      if (!val || !param.endDate) return
      const check = validateDateRange(val, param.endDate)
      if (!check.valid) {
        param.beginDate = ''
        ElMessage.warning(check.message || '开始时间不能晚于结束时间')
      }
    }
  )

  watch(
    () => param.endDate,
    (val) => {
      if (!val || !param.beginDate) return
      const check = validateDateRange(param.beginDate, val)
      if (!check.valid) {
        param.endDate = ''
        ElMessage.warning('结束时间不能早于开始时间')
      }
    }
  )

  // 监听路由变化自动更新 type 并重新拉取列表
  watch(
    () => [route.path, route.query.type],
    ([newPath, newQueryType]) => {
      const targetType = resolveFlowCenterType(String(newPath), newQueryType)
      if (targetType !== currentType.value) {
        currentType.value = targetType
        taskIds.value = []
        wfInstIds.value = []
        insturgeTaskParam.urgeMsgs = []
        insturgeTaskParam.isSendSms = 0
        insturgeTaskParam.content = ''
        toPage.value = ''
        showAdvanced.value = false

        const cachedParam = getFlowPageQueryCache(targetType)
        Object.assign(param, DEFAULT_FLOW_QUERY_PARAM, cachedParam)
        flowPage.value = getFlowPageDataCache(targetType)
        getList()
      }
    }
  )

  async function getList(): Promise<void> {
    loading.value = true
    saveFlowPageQueryParams(param, currentType.value)

    try {
      let res: FlowTaskPageResult
      const type = currentType.value

      if (type === 1) {
        res = await pageReqProcApi(param)
      } else if (type === 2) {
        res = await pageDealedTaskApi(param)
      } else if (type === 3) {
        res = await pageWaitDealTaskApi(param)
      } else {
        // type === 4 || type === 5
        res = await pageProcActApi(param)
      }

      flowPage.value = res || { list: [], total: 0 }
      updateFlowPageDataCache(flowPage.value, currentType.value)
    } catch {
      // 异常提示已由 http 拦截器统一处理
    } finally {
      loading.value = false
    }
  }

  async function init(): Promise<void> {
    try {
      const cates = await listFlowCateApi()
      cateLists.value = Array.isArray(cates) ? cates : []
      const wfs = await listWfInfoApi({ state: 1 })
      wfList.value = Array.isArray(wfs) ? wfs : []
    } catch {
      // 容错已在 http 拦截器处理
    }
    await getList()
  }

  function handleIsH(isH: number | null): void {
    const thisYear = param.thisYear
    Object.assign(param, DEFAULT_FLOW_QUERY_PARAM, { isH, thisYear })
    taskIds.value = []
    wfInstIds.value = []
    insturgeTaskParam.urgeMsgs = []
    toPage.value = ''
    getList()
  }

  function onSearch(): void {
    param.pageNo = 1
    toPage.value = ''
    getList()
  }

  function reloadData(): void {
    const hadCateFilter =
      param.wfCateId !== '' && param.wfCateId !== undefined && param.wfCateId !== null
    Object.assign(param, DEFAULT_FLOW_QUERY_PARAM)
    taskIds.value = []
    wfInstIds.value = []
    insturgeTaskParam.urgeMsgs = []
    toPage.value = ''
    if (hadCateFilter) {
      void changeWfCate('')
    }
    getList()
  }

  function setThisYear(): void {
    param.thisYear = !param.thisYear
    onSearch()
  }

  async function changeWfCate(wfCateId: number | string): Promise<void> {
    param.wfId = ''
    try {
      if (wfCateId !== '' && wfCateId !== undefined && wfCateId !== null) {
        const res = await listWfInfoApi({ state: 1, deleteMark: 0, wfCateId })
        wfList.value = Array.isArray(res) ? res : []
      } else {
        const res = await listWfInfoApi({ state: 1 })
        wfList.value = Array.isArray(res) ? res : []
      }
    } catch {
      wfList.value = []
    }
  }

  function changeCurrPage(currPage: number): void {
    param.pageNo = currPage
    toPage.value = ''
    getList()
  }

  function changePageSize(size: number): void {
    param.pageSize = size
    param.pageNo = 1
    toPage.value = ''
    getList()
  }

  function goToCurrPage(): void {
    if (!isGoOk.value) return
    param.pageNo = Number(toPage.value)
    getList()
  }

  function checkedTaskChange(row: FlowTaskItem): void {
    const id = row.taskId
    if (id === undefined || id === null) return
    const index = taskIds.value.indexOf(id)
    if (index > -1) {
      taskIds.value.splice(index, 1)
    } else {
      taskIds.value.push(id)
    }
  }

  function isTaskChecked(taskId?: number | string): boolean {
    if (taskId === undefined || taskId === null) return false
    return taskIds.value.includes(taskId)
  }

  function toggleSelectAllTasks(checked: boolean): void {
    if (!checked) {
      taskIds.value = []
    } else {
      taskIds.value = (flowPage.value.list || [])
        .map((r) => r.taskId)
        .filter((id): id is number | string => id !== undefined && id !== null)
    }
  }

  function checkedUrgeChange(row: FlowTaskItem): void {
    const wfInstId = row.wfInstId
    if (wfInstId === undefined || wfInstId === null) return
    const index = wfInstIds.value.indexOf(wfInstId)
    if (index > -1) {
      wfInstIds.value.splice(index, 1)
      const msgIndex = insturgeTaskParam.urgeMsgs.findIndex((m) => m.wfInstId === wfInstId)
      if (msgIndex > -1) {
        insturgeTaskParam.urgeMsgs.splice(msgIndex, 1)
      }
    } else {
      wfInstIds.value.push(wfInstId)
      insturgeTaskParam.urgeMsgs.push({
        ...row,
        toUserId: row.userId
      })
    }
  }

  function isUrgeChecked(wfInstId?: number | string): boolean {
    if (wfInstId === undefined || wfInstId === null) return false
    return wfInstIds.value.includes(wfInstId)
  }

  function canUrgeRow(row: FlowTaskItem): boolean {
    if (currentType.value !== 4 && currentType.value !== 5) return false
    if (isFlowArchived(row.isH)) return false
    if (!row.userId) return false
    return String(row.userId) !== String(loginUserId.value)
  }

  function onBatchTask(batchType: number): void {
    if (taskIds.value.length === 0) return

    if (batchType === 1) {
      ElMessageBox.confirm(`您将【${taskIds.value.length}】条知晓，确认继续吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
        .then(async () => {
          const payload = buildBatchFinishPayload(taskIds.value, '知晓')
          await finishTaskBatchApi(payload)
          ElMessage.success('审批成功！')
          taskIds.value = []
          param.pageNo = 1
          await getList()
        })
        .catch(() => {})
    } else {
      ElMessageBox.prompt(`您将【${taskIds.value.length}】条流程，确认继续吗？`, '提示', {
        inputType: 'textarea',
        inputPlaceholder: '请输入您的审批意见',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
        .then(async (result) => {
          const note = result && 'value' in result ? result.value : ''
          const payload = buildBatchFinishPayload(taskIds.value, note ?? '')
          await finishTaskBatchApi(payload)
          ElMessage.success('审批成功！')
          taskIds.value = []
          param.pageNo = 1
          await getList()
        })
        .catch(() => {})
    }
  }

  function openUrgeDialog(): void {
    if (wfInstIds.value.length === 0) return
    showUrgeDialog.value = true
  }

  async function onFinishInsturgeTask(data?: {
    isSendSms: number
    content: string
  }): Promise<void> {
    if (data) {
      insturgeTaskParam.isSendSms = data.isSendSms
      insturgeTaskParam.content = data.content
    }
    try {
      await urgeTaskApi(insturgeTaskParam)
      // 修复 LI-064：彻底重置状态
      insturgeTaskParam.urgeMsgs = []
      insturgeTaskParam.isSendSms = 0
      insturgeTaskParam.content = ''
      wfInstIds.value = []
      param.pageNo = 1
      showUrgeDialog.value = false
      await getList()
      ElMessage.success('催办成功！')
    } catch {
      // 异常提示已由 http 拦截器统一处理
    }
  }

  async function onOutput(): Promise<void> {
    if (!hasPermission('process:inst:exportProc')) {
      ElMessage.error('没有权限，请联系管理员授权')
      return
    }
    const fromFlag = resolveExportFromFlag(currentType.value)
    await exportProcApi({
      fromFlag,
      beginDate: param.beginDate,
      endDate: param.endDate,
      wfCateId: param.wfCateId,
      wfId: param.wfId,
      createTimeType: param.createTimeType,
      isH: param.isH,
      wfTitle: param.wfTitle
    })
  }

  function rowClicked(row: FlowTaskItem): void {
    const targetPath = buildFlowDetailPath(row)
    if (targetPath) {
      router.push(targetPath)
    }
  }

  function updateParam(newParam: FlowCenterQueryParams): void {
    Object.assign(param, newParam)
  }

  return {
    loading,
    currentType,
    param,
    updateParam,
    flowPage,
    cateLists,
    wfList,
    toPage,
    showAdvanced,
    taskIds,
    wfInstIds,
    insturgeTaskParam,
    showUrgeDialog,
    isGoOk,
    loginUserId,
    init,
    getList,
    handleIsH,
    onSearch,
    reloadData,
    setThisYear,
    changeWfCate,
    changeCurrPage,
    changePageSize,
    goToCurrPage,
    checkedTaskChange,
    isTaskChecked,
    toggleSelectAllTasks,
    checkedUrgeChange,
    isUrgeChecked,
    canUrgeRow,
    onBatchTask,
    openUrgeDialog,
    onFinishInsturgeTask,
    onOutput,
    rowClicked
  }
}
