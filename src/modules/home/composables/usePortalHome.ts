/**
 * 门户首页数据加载与行为逻辑 Composable
 */

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatDateYmd } from '@/core/utils/dateFormat'
import { sanitizeInternalRoutePath } from '@/core/utils/safeRedirect'
import {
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
  return formatDateYmd(date)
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

const HOME_HIDDEN_INFO_KEYWORDS = ['会议记录', '收文'] as const

/**
 * 判定信息分组是否归入首页「公告与红头文件」聚合卡：
 * - bigCate === 2（通知）或 bigCate === 3（公告），经 toSafeNumber 空串守卫防御 null -> ""
 * - 或 bigCateName 包含「红头」（归并字典中的真实红头文件栏目，消除首页重名双卡）
 */
export function isNoticeCategoryGroup(group: InfoCategoryGroup): boolean {
  const cate = toSafeNumber(group.bigCate)
  if (cate === 2 || cate === 3) return true
  return String(group.bigCateName ?? '').includes('红头')
}

/**
 * 判定首页是否隐藏该低频冗余信息栏目（会议记录、收文/收文流程）
 * 严格保持后端 POST /busi/index/listInfoByBigCates 原请求契约不变，仅在首页展示层精简过滤
 */
export function isHiddenHomeInfoCategory(group: InfoCategoryGroup): boolean {
  const name = String(group.bigCateName ?? '')
  return HOME_HIDDEN_INFO_KEYWORDS.some((keyword) => name.includes(keyword))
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

  // 5. 未读消息数（复用已有 /msg/listUnreadMsg 接口，不新增后端调用）
  const unreadCount = ref<number>(0)

  // 计算属性：常规核心资讯栏目（剔除已归并的公告/红头文件及首页精简的会议记录、收文栏目）
  const normalInfoGroups = computed(() =>
    infoGroups.value.filter(
      (group) => !isNoticeCategoryGroup(group) && !isHiddenHomeInfoCategory(group)
    )
  )

  // 计算属性：通知、公告与红头文件聚合栏目（大类 2/3 或栏目名含「红头」）
  const noticeGroups = computed(() => infoGroups.value.filter(isNoticeCategoryGroup))

  // 计算属性：通知公告总条目数（取自已有 noticeGroups 真实数据）
  const noticeTotalCount = computed(() => {
    return noticeGroups.value.reduce((sum, group) => sum + (group.infos?.length ?? 0), 0)
  })

  const firstNoticeBigCate = computed<number | string>(() => {
    return noticeGroups.value[0]?.bigCate ?? ''
  })

  // 查询流程待办/已办列表（严格保持后端查询参数契约）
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
      // 字典为空时仍发起请求，保持接口调用契约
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

  // 初始化加载全量数据（不再发起首页已移除的 filedownListApi 请求）
  async function initAll(): Promise<void> {
    await Promise.all([
      fetchFlowList(1),
      fetchInfoGroups(),
      fetchScheduleList(),
      fetchContactList(1),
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
    fetchFlowList,
    fetchInfoGroups,
    fetchScheduleList,
    fetchContactList,
    fetchUnreadCount,
    handleJumpFlowDetail,
    initAll
  }
}
