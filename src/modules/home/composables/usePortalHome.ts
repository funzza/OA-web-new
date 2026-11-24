/**
 * 门户首页数据加载与行为逻辑 Composable
 * 对应旧前端：src/views/index/Index.vue
 */

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { sanitizeInternalRoutePath } from '@/core/utils/safeRedirect'
import {
  filedownListApi,
  getSmDictValByKeyCodeApi,
  listContactApi,
  listInfoByBigCatesApi,
  listSameOrgStaffApi,
  listScheduleApi,
  listSubStaffApi,
  listUnreadMsgApi,
  pageDealedTaskApi,
  pageWaitDealTaskApi,
  type ContactItem,
  type FileDocItem,
  type FlowTaskItem,
  type FlowTaskQueryParams,
  type InfoCategoryGroup,
  type ScheduleItem
} from '@/api'

export function buildFlowDetailUrl(item: FlowTaskItem): string {
  const path = sanitizeInternalRoutePath(item.baseUrl)
  if (!path) return ''

  const query =
    `wfInstId=${item.wfInstId ?? ''}` +
    `&procInstId=${item.procInstId ?? ''}` +
    `&tacheCode=${item.tacheCode ?? ''}` +
    `&taskId=${item.taskId ?? ''}` +
    `&isH=${item.isH ?? ''}` +
    `&userId=${item.userId ?? ''}`

  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}${query}`
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 空串非空守卫后的数值转换（后端 Jackson2Object 全局 null -> "" 陷阱防御）
 * 空值/空串统一返回 null，严禁裸写 Number(val) 把 "" 变成 0
 */
export function toSafeNumber(val: number | string | null | undefined): number | null {
  if (val === '' || val === null || val === undefined) return null
  const num = Number(val)
  return Number.isNaN(num) ? null : num
}

export function usePortalHome() {
  const router = useRouter()

  // 1. 流程中心状态
  const flowTabType = ref<number>(1) // 1: 待办, 2: 已办
  const flowList = ref<FlowTaskItem[]>([])
  const flowLoading = ref<boolean>(false)
  const waitDealTotal = ref<number>(0)

  // 2. 信息大类状态
  const infoGroups = ref<InfoCategoryGroup[]>([])
  const infoLoading = ref<boolean>(false)

  // 3. 工作日程状态
  const selectedDay = ref<string>(formatLocalDate(new Date()))
  const scheduleList = ref<ScheduleItem[]>([])
  const scheduleLoading = ref<boolean>(false)

  // 4. 通讯录状态
  const contactTab = ref<number>(1) // 1: 最近, 2: 我的下属, 3: 同部门
  const contactKeyword = ref<string>('')
  const contactList = ref<ContactItem[]>([])
  const contactLoading = ref<boolean>(false)

  // 5. 文件资料状态
  const fileList = ref<FileDocItem[]>([])
  const fileLoading = ref<boolean>(false)

  // 6. 未读消息数（复用已有 /msg/listUnreadMsg 接口，不新增后端调用）
  const unreadCount = ref<number>(0)

  // 计算属性：常规信息栏目（非 2 通知、非 3 公告；空串按空值处理，与旧前端 loose == 行为一致）
  const normalInfoGroups = computed(() => {
    return infoGroups.value.filter((g) => {
      const cate = toSafeNumber(g.bigCate)
      return cate !== 2 && cate !== 3
    })
  })

  // 计算属性：通知与公告栏目（大类 2 或 3）
  const noticeGroups = computed(() => {
    return infoGroups.value.filter((g) => {
      const cate = toSafeNumber(g.bigCate)
      return cate === 2 || cate === 3
    })
  })

  // 计算属性：通知公告总条目数（取自已有 noticeGroups 真实数据）
  const noticeTotalCount = computed(() => {
    return noticeGroups.value.reduce((sum, group) => sum + (group.infos?.length ?? 0), 0)
  })

  const firstNoticeBigCate = computed<number | string>(() => {
    return noticeGroups.value[0]?.bigCate ?? ''
  })

  // 查询流程待办/已办列表（严格传旧版参数，Index.vue:172-185,301-318）
  async function fetchFlowList(type: number = 1): Promise<void> {
    flowTabType.value = type
    flowLoading.value = true

    const params: FlowTaskQueryParams = {
      importance: '',
      beginDate: '',
      endDate: '',
      wfCateId: '',
      wfId: '',
      createTimeType: '',
      isH: null,
      wfTitle: '',
      pageNo: 1,
      pageSize: 6,
      outPut: 0,
      bidId: 0
    }

    try {
      if (type === 2) {
        const res = await pageDealedTaskApi(params)
        flowList.value = res.list || []
      } else {
        const res = await pageWaitDealTaskApi(params)
        flowList.value = res.list || []
        waitDealTotal.value = res.total ?? res.list?.length ?? 0
      }
    } catch {
      flowList.value = []
    } finally {
      flowLoading.value = false
    }
  }

  // 加载信息大类及条目
  async function fetchInfoGroups(): Promise<void> {
    infoLoading.value = true
    try {
      const dictItems = await getSmDictValByKeyCodeApi('infoBigCate')
      const bigCates = (dictItems || []).map((d) => d.keyValue ?? '')
      // 对齐旧 Index.vue:225-231：字典为空时仍发起请求
      const groups = await listInfoByBigCatesApi(bigCates)
      infoGroups.value = groups || []
    } catch {
      infoGroups.value = []
    } finally {
      infoLoading.value = false
    }
  }

  // 加载日程列表
  async function fetchScheduleList(): Promise<void> {
    scheduleLoading.value = true
    try {
      const res = await listScheduleApi({ someDay: selectedDay.value })
      scheduleList.value = res || []
    } catch {
      scheduleList.value = []
    } finally {
      scheduleLoading.value = false
    }
  }

  // 加载通讯录列表
  async function fetchContactList(tab?: number): Promise<void> {
    if (tab !== undefined) {
      contactTab.value = tab
    }
    contactLoading.value = true
    const params = { staffName: contactKeyword.value.trim() || null }

    try {
      let res: ContactItem[] = []
      if (contactTab.value === 1) {
        res = await listContactApi(params)
      } else if (contactTab.value === 2) {
        res = await listSubStaffApi(params)
      } else {
        res = await listSameOrgStaffApi(params)
      }
      contactList.value = res || []
    } catch {
      contactList.value = []
    } finally {
      contactLoading.value = false
    }
  }

  // 加载文件资料列表
  async function fetchFileList(): Promise<void> {
    fileLoading.value = true
    try {
      const res = await filedownListApi(0)
      fileList.value = res || []
    } catch {
      fileList.value = []
    } finally {
      fileLoading.value = false
    }
  }

  // 加载未读消息计数（复用已有 /msg/listUnreadMsg 接口）
  async function fetchUnreadCount(): Promise<void> {
    try {
      const list = await listUnreadMsgApi()
      unreadCount.value = Array.isArray(list) ? list.length : 0
    } catch {
      unreadCount.value = 0
    }
  }

  // 跳转流程详情 (jumpFlowDetail)
  function handleJumpFlowDetail(item: FlowTaskItem): void {
    const url = buildFlowDetailUrl(item)
    if (url) {
      void router.push(url)
    }
  }

  // 初始化加载全量数据
  async function initAll(): Promise<void> {
    await Promise.all([
      fetchFlowList(1),
      fetchInfoGroups(),
      fetchScheduleList(),
      fetchContactList(1),
      fetchFileList(),
      fetchUnreadCount()
    ])
  }

  return {
    flowTabType,
    flowList,
    flowLoading,
    waitDealTotal,
    unreadCount,
    normalInfoGroups,
    noticeGroups,
    noticeTotalCount,
    firstNoticeBigCate,
    infoLoading,
    selectedDay,
    scheduleList,
    scheduleLoading,
    contactTab,
    contactKeyword,
    contactList,
    contactLoading,
    fileList,
    fileLoading,
    fetchFlowList,
    fetchInfoGroups,
    fetchScheduleList,
    fetchContactList,
    fetchFileList,
    fetchUnreadCount,
    handleJumpFlowDetail,
    initAll
  }
}
