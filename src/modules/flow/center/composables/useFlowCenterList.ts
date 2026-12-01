/**
 * 流程中心五合一列表状态与交互逻辑 composable
 */

import { ref, reactive, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { usePermission } from '@/core/permission'
import { isPageJumpOk } from '@/core/utils/dateFormat'
import {
  pageReqProcApi,
  pageProcActApi,
  pageWaitDealTaskApi,
  pageDealedTaskApi,
  listFlowCateApi,
  listWfInfoApi,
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
  validateDateRange
} from '../utils/flowCenterPure'
import { useFlowCenterCache } from './useFlowCenterCache'
import { useFlowCenterActions } from './useFlowCenterActions'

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
  const loadError = ref<string | boolean>(false)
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

  const isGoOk = computed<boolean>(() => isPageJumpOk(toPage.value, flowPage.value.pages || 1))

  // 监听日期变化进行前后校验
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
        loadError.value = false

        const cachedParam = getFlowPageQueryCache(targetType)
        Object.assign(param, DEFAULT_FLOW_QUERY_PARAM, cachedParam)
        flowPage.value = getFlowPageDataCache(targetType)
        getList()
      }
    }
  )

  async function getList(): Promise<void> {
    loading.value = true
    loadError.value = false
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message.trim() : ''
      loadError.value = msg || '加载流程列表失败，请稍后重试'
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

  const {
    checkedTaskChange,
    isTaskChecked,
    toggleSelectAllTasks,
    checkedUrgeChange,
    isUrgeChecked,
    toggleSelectAllUrge,
    canUrgeRow,
    onBatchTask,
    openUrgeDialog,
    onFinishInsturgeTask,
    onOutput
  } = useFlowCenterActions({
    currentType,
    param,
    flowPage,
    taskIds,
    wfInstIds,
    insturgeTaskParam,
    showUrgeDialog,
    loginUserId,
    hasPermission,
    getList
  })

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
    loadError,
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
    toggleSelectAllUrge,
    canUrgeRow,
    onBatchTask,
    openUrgeDialog,
    onFinishInsturgeTask,
    onOutput,
    rowClicked
  }
}
