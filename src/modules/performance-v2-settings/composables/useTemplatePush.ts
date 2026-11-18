/**
 * 模板推送到本期 composable（T-0041 移植）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的推送链路
 * （只读参照 76d3468578c79a71bf2c14c58f364049fc76109a：
 * :1491-1512 打开、:1523-1539 HANDLING 权威目标解析、:1550-1589 预览加载、
 * :778-850 派生、:1590-1637 确认推送）等价改写。
 *
 * 行为要点（逐条对应旧实现）：
 * - 推送目标**永远**是后端权威的 HANDLING 办理周期（discover entryClass
 *   HANDLING + resolveHandlingPeriod fail-closed），绝不回退 CONFIG 页面
 *   选择器、绝不从本地时钟或路由推导；拿不到即 fail closed（旧 :1556-1566）
 * - 预览先于确认：只有预览事实可见时才可达确认；预览失败保持可重试错误态
 * - 零影响（impactedStaff===0）禁确认并给出诚实原因（旧 :811-832）
 * - 推送体恰四字段 {periodType, periodKey, confirm:true, reason}；推送**不做**
 *   调用方冻结重放（后端幂等兜底），失败保持弹窗可带新键重试
 */
import { ref } from 'vue'
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import type {
  TemplatePushCounts,
  TemplatePushPreview,
  TemplatePushQuery,
  TemplatePushResult
} from '@/api/performance-v2-settings'
import {
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  PERIOD_REQUEST_TIMEOUT_MS,
  messageOf,
  parsePeriodDiscovery,
  resolveHandlingPeriod,
  withBoundedTimeout
} from '@/modules/performance-shared'
import { PERIOD_ENTRY_CLASS } from '@/modules/performance-shared'
import { isPresentValue } from '../models/valueGuards'

/** 推送预览计数（缺省空对象） */
const EMPTY_COUNTS: TemplatePushCounts = {}

/** 推送预览人名行（旧 pushItemLines 产物） */
export interface PushItemLine {
  label: string
  names: string
}

/** 零影响提示（旧 pushZeroImpactNotice 产物） */
export interface PushZeroImpactNotice {
  type: 'warning' | 'info'
  title: string
}

/** 推送 api 注入面 */
export interface TemplatePushApi {
  preview: (templateId: string | number, params: TemplatePushQuery) => Promise<TemplatePushPreview>
  push: (
    templateId: string | number,
    body: { periodType: string; periodKey: string; confirm: boolean; reason: string },
    idempotencyKey?: string
  ) => Promise<TemplatePushResult>
  discover: (params: { entryClass: string }) => Promise<unknown>
}

/** 提示注入面 */
export interface TemplatePushMessager {
  success(message: string): void
  info(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 注入选项 */
export interface UseTemplatePushOptions {
  api: TemplatePushApi
  /** 提示（缺省 ElMessage） */
  message?: TemplatePushMessager
  /** 推送成功回调（旧 self.loadTemplates()） */
  onPushSuccess?: () => void
  /** 有界超时上限（旧 periodRequestTimeoutMs，缺省 20000ms） */
  requestTimeoutMs?: number
}

/** useTemplatePush 返回面 */
export interface UseTemplatePushReturn {
  visible: Ref<boolean>
  loading: Ref<boolean>
  submitting: Ref<boolean>
  previewError: Ref<string | null>
  counts: Ref<TemplatePushCounts>
  items: Ref<Record<string, Array<{ staffId?: unknown; staffName?: string }>> | null>
  itemsTruncated: Ref<boolean>
  targetVersion: Ref<number | null>
  period: Ref<{ periodType: string | null; periodKey: string | null }>
  reason: Ref<string>
  confirmed: Ref<boolean>
  /** 零影响（旧 pushZeroImpact） */
  zeroImpact: Ref<boolean>
  /** 零影响提示（旧 pushZeroImpactNotice） */
  zeroImpactNotice: Ref<PushZeroImpactNotice | null>
  /** 草稿非推送目标（旧 pushDraftNotTarget） */
  draftNotTarget: Ref<boolean>
  /** 草稿非目标警示文案（旧 pushDraftWarningText） */
  draftWarningText: Ref<string>
  /** 分类别人名行（旧 pushItemLines） */
  itemLines: Ref<PushItemLine[]>
  /** 打开弹窗并加载预览（旧 openPushModal + loadPushPreview） */
  open(templateId: string | number, currentDraftVersion?: number | null): void
  /** 重试预览加载（旧 loadPushPreview） */
  loadPreview(): void
  /** 确认推送（旧 confirmPush） */
  confirm(): Promise<void>
  /** 关闭弹窗 */
  close(): void
}

/** 人名行类别（旧 :782-788；protected 计数键特判 protectedForms） */
const PUSH_ITEM_CATEGORIES = [
  { key: 'noForm', label: '尚未生成' },
  { key: 'notStarted', label: '未开始' },
  { key: 'draft', label: '草稿将丢失' },
  { key: 'rejected', label: '已拒绝待重填' },
  { key: 'protected', label: '受保护', countKey: 'protectedForms' }
]

export function useTemplatePush(options: UseTemplatePushOptions): UseTemplatePushReturn {
  const messager: TemplatePushMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    info: (msg) => {
      ElMessage.info(msg)
    },
    warning: (msg) => {
      ElMessage.warning(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const api = options.api
  const timeoutMs = options.requestTimeoutMs || PERIOD_REQUEST_TIMEOUT_MS

  const visible = ref(false)
  const loading = ref(false)
  const submitting = ref(false)
  const previewError = ref<string | null>(null)
  const counts = ref<TemplatePushCounts>(EMPTY_COUNTS)
  const items = ref<Record<string, Array<{ staffId?: unknown; staffName?: string }>> | null>(null)
  const itemsTruncated = ref(false)
  const targetVersion = ref<number | null>(null)
  const period = ref<{ periodType: string | null; periodKey: string | null }>({
    periodType: null,
    periodKey: null
  })
  const reason = ref('')
  const confirmed = ref(false)

  /** 当前推送目标模板根 id 与行上的当前草稿版本（列表投影） */
  let currentTemplateId: string | number | null = null
  let currentDraftVersion: number | null = null

  const zeroImpact = ref(false)
  const zeroImpactNotice = ref<PushZeroImpactNotice | null>(null)
  const draftNotTarget = ref(false)
  const draftWarningText = ref('')
  const itemLines = ref<PushItemLine[]>([])

  /** 解析后端权威推送目标（旧 resolveHandlingPushTarget :1523-1539） */
  async function resolveHandlingPushTarget(): Promise<{
    periodType: string
    periodKey: string
  } | null> {
    const entryClass = PERIOD_ENTRY_CLASS.HANDLING
    const result = await withBoundedTimeout(
      api.discover({ entryClass }),
      timeoutMs,
      '周期发现请求超时，请稍后重试'
    )
    const parsed = parsePeriodDiscovery(result, entryClass)
    const resolved = resolveHandlingPeriod(parsed.items, parsed.serverDefault)
    if (!resolved.period) return null
    return {
      periodType: resolved.period.periodType as string,
      periodKey: resolved.period.periodKey as string
    }
  }

  /** 派生（旧 :778-850）：人名行、零影响、草稿非目标 */
  function refreshDerived(): void {
    const current = counts.value || {}
    // 人名行：按类别取服务端截断后的明细，名字缺省回退 staffId
    const lines: PushItemLine[] = []
    const details = items.value
    if (details) {
      PUSH_ITEM_CATEGORIES.forEach((category) => {
        const count = current[(category.countKey || category.key) as keyof TemplatePushCounts]
        const list = details[category.key]
        if (!count || !list || !list.length) return
        const names = list.map((detail) => detail.staffName || String(detail.staffId)).join('、')
        lines.push({ label: category.label, names })
      })
    }
    itemLines.value = lines

    const impacted = current.impactedStaff
    zeroImpact.value = Boolean(current && impacted === 0)
    if (!zeroImpact.value) {
      zeroImpactNotice.value = null
    } else if ((current.protectedForms || 0) > 0) {
      zeroImpactNotice.value = { type: 'warning', title: '当期考核表已提交或已开始评分，不能推送' }
    } else if ((current.alreadyOnTargetForms || 0) > 0) {
      zeroImpactNotice.value = { type: 'info', title: '当期考核表已使用该模板版本，无需推送' }
    } else {
      zeroImpactNotice.value = { type: 'info', title: '当期没有可推送的关联员工或考核表' }
    }

    draftNotTarget.value = Boolean(
      currentDraftVersion && targetVersion.value && currentDraftVersion !== targetVersion.value
    )
    draftWarningText.value = draftNotTarget.value
      ? '当前草稿 v' +
        currentDraftVersion +
        ' 尚未启用，本次推送应用的是 v' +
        targetVersion.value +
        '；如需推送该草稿，请先在可写的考核周期「启用新版本」。'
      : ''
  }

  /** 加载预览（旧 loadPushPreview :1550-1589） */
  async function loadPreview(): Promise<void> {
    if (!isPresentValue(currentTemplateId)) {
      loading.value = false
      return
    }
    loading.value = true
    previewError.value = null
    try {
      const target = await resolveHandlingPushTarget()
      if (!target) {
        // fail closed：没有权威目标身份就不呈现可确认形状，也不发写
        loading.value = false
        previewError.value = HANDLING_PERIOD_UNAVAILABLE_MESSAGE
        counts.value = EMPTY_COUNTS
        items.value = null
        targetVersion.value = null
        return
      }
      period.value = target
      const data = await api.preview(currentTemplateId, target)
      counts.value = (data && data.counts) || EMPTY_COUNTS
      items.value = (data && data.items) || null
      itemsTruncated.value = (data && data.itemsTruncated) === true
      targetVersion.value =
        data &&
        typeof data.targetTemplateVersion === 'number' &&
        Number.isFinite(data.targetTemplateVersion)
          ? data.targetTemplateVersion
          : null
      // 预览响应确认解析出的权威目标；缺投影时保留发现值
      period.value = {
        periodType: (data && data.periodType) || period.value.periodType,
        periodKey: (data && data.periodKey) || period.value.periodKey
      }
      loading.value = false
      refreshDerived()
    } catch (error) {
      // 普通读：全局拦截器已弹一次后端 message；弹窗保持可重试错误态
      loading.value = false
      previewError.value = messageOf(error, '影响预览加载失败，请重试')
    }
  }

  function open(templateId: string | number, draft?: number | null): void {
    if (!isPresentValue(templateId)) {
      currentTemplateId = null
      currentDraftVersion = null
      visible.value = false
      loading.value = false
      submitting.value = false
      previewError.value = null
      return
    }
    currentTemplateId = templateId
    currentDraftVersion = draft || null
    visible.value = true
    loading.value = true
    submitting.value = false
    previewError.value = null
    counts.value = EMPTY_COUNTS
    items.value = null
    itemsTruncated.value = false
    targetVersion.value = null
    period.value = { periodType: null, periodKey: null }
    reason.value = ''
    confirmed.value = false
    zeroImpact.value = false
    zeroImpactNotice.value = null
    draftNotTarget.value = false
    draftWarningText.value = ''
    itemLines.value = []
    void loadPreview()
  }

  /** 确认推送（旧 confirmPush :1590-1637） */
  async function confirm(): Promise<void> {
    if (submitting.value || loading.value || previewError.value) return
    if (zeroImpact.value) {
      // 诚实零影响文案：与弹窗警示同一句，不发写、不做成功宣称
      const notice = zeroImpactNotice.value
      if (notice) messager.warning(notice.title)
      return
    }
    if (!reason.value.trim()) {
      messager.warning('请输入推送原因')
      return
    }
    if (!confirmed.value) {
      messager.warning('请勾选确认')
      return
    }
    if (!isPresentValue(currentTemplateId) || !period.value.periodType || !period.value.periodKey) {
      return
    }
    submitting.value = true
    try {
      await api.push(currentTemplateId, {
        periodType: period.value.periodType,
        periodKey: period.value.periodKey,
        confirm: true,
        reason: reason.value.trim()
      })
      submitting.value = false
      visible.value = false
      if (zeroImpact.value) {
        messager.info('推送已完成，当前没有需要更新的考核表')
      } else {
        messager.success('推送成功，受影响的考核表已使用新模板')
      }
      options.onPushSuccess?.()
    } catch (error) {
      // 推送后端幂等且被拒/失败未写任何数据：弹窗保持打开以便带新键重试
      submitting.value = false
      messager.error(messageOf(error, '推送失败，请重试'))
    }
  }

  function close(): void {
    visible.value = false
  }

  return {
    visible,
    loading,
    submitting,
    previewError,
    counts,
    items,
    itemsTruncated,
    targetVersion,
    period,
    reason,
    confirmed,
    zeroImpact,
    zeroImpactNotice,
    draftNotTarget,
    draftWarningText,
    itemLines,
    open,
    loadPreview,
    confirm,
    close
  }
}
