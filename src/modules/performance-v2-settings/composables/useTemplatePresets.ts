/**
 * 标准母版（预设）管理 composable（T-0041 移植）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的预设管理与停用
 * 链路（只读参照 76d3468578c79a71bf2c14c58f364049fc76109a：
 * :1682-1711 列表、:1747-1795 停用预读与门、:1796-1826 确认、:1827-1869
 * 分发与错误分流、:1870-1889 冻结重放）等价改写。
 *
 * 行为要点：
 * - 预设跨周期：列表无周期参数；status/name 服务端过滤；乱序响应丢弃
 * - 停用先读权威详情（fail closed）：`canApplyPresetLifecycle('disable', status)`
 *   不通过则报错并刷新列表（旧 :1778-1784）
 * - 停用体恰 {expectedVersion, confirm:true, reason}（buildPresetDisableBody）
 * - 未知结果页面级冻结 + 同键重放（与模板生命周期同构）
 */
import { reactive, ref } from 'vue'
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { generateIdempotencyKey } from '@/api/performance-v2-settings'
import type {
  TemplatePresetDetail,
  TemplatePresetListData,
  TemplatePresetListQuery
} from '@/api/performance-v2-settings'
import {
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  normalizeWriteError
} from '@/modules/performance-shared'
import {
  PRESET_STATUS_LABELS,
  buildPresetDisableBody,
  canApplyPresetLifecycle
} from '../models/template-preset-model'
import { isPresentValue } from '../models/valueGuards'

/** 母版列表 api 注入面 */
export interface TemplatePresetListApi {
  list: (params?: TemplatePresetListQuery) => Promise<TemplatePresetListData>
}

/** 母版停用 api 注入面 */
export interface TemplatePresetDisableApi {
  get: (presetId: string | number) => Promise<TemplatePresetDetail>
  disable: (
    presetId: string | number,
    body: { expectedVersion: number; confirm: boolean; reason: string },
    idempotencyKey: string
  ) => Promise<TemplatePresetDetail>
}

/** 提示注入面 */
export interface TemplatePresetMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 注入选项 */
export interface UseTemplatePresetsOptions {
  listApi: TemplatePresetListApi
  disableApi: TemplatePresetDisableApi
  /** 提示（缺省 ElMessage） */
  message?: TemplatePresetMessager
  /** 幂等键生成注入 */
  generateIdempotencyKey?: () => string
  /** 列表重载回调（旧 self.loadPresets()） */
  onRefreshNeeded?: () => void
}

/** 停用弹窗状态 */
export interface PresetDisableModalState {
  visible: boolean
  message: string
  loading: boolean
  submitting: boolean
  reason: string
  confirmed: boolean
  presetId: string | number | null
  presetName: string
  rootVersion: number | null
  frozenBody: { expectedVersion: number; confirm: boolean; reason: string } | null
  frozenKey: string | null
}

/** useTemplatePresets 返回面 */
export interface UseTemplatePresetsReturn {
  items: Ref<TemplatePresetListData['items']>
  listLoading: Ref<boolean>
  listError: Ref<string | null>
  /** 筛选（旧 presetFilters；reactive 使筛选值可回显） */
  filters: { status: string; name: string }
  /** 服务端分页（旧 presetPagination；reactive 使翻页后可回显） */
  pagination: { current: number; pageSize: number; total: number }
  /** 页面级未决命令（跨弹窗关闭存活） */
  pageFrozen: Ref<{
    presetId: string | number
    presetName: string
    body: { expectedVersion: number; confirm: boolean; reason: string }
    key: string
  } | null>
  modal: Ref<PresetDisableModalState>
  /** 状态 tag 类型（旧 getPresetStatusType） */
  statusType(status: string | undefined): 'success' | 'danger' | 'info'
  /** 状态文案（旧 getPresetStatusLabel） */
  statusLabel(status: string | undefined): string
  /** 加载一页（旧 loadPresets） */
  loadPresets(): void
  /**
   * 状态筛选变化：写入筛选值（空串=全部）→ 重置页码 → 重载
   * （旧 v-model="presetFilters.status" 写入 + handlePresetFilterChange :1659-1662）
   */
  handleFilterChange(status?: string): void
  /**
   * 名称搜索框实时回显：只写过滤器值、不重载（旧 v-model="presetFilters.name"
   * 语义；旧 :314-325 只有 Enter/clear/搜索按钮才触发名称搜索）
   */
  updateNameFilter(value: string): void
  /** 名称搜索：trim 后重置分页（旧 handlePresetNameSearch :1663-1666） */
  handleNameSearch(value?: string): void
  /** 页大小变化（旧 handlePresetSizeChange） */
  handleSizeChange(size: number): void
  /** 翻页（旧 handlePresetCurrentChange） */
  handleCurrentChange(page: number): void
  /** 打开停用弹窗：权威详情预读 + 域门（旧 handlePresetDisable） */
  openDisable(presetId: string | number, presetName: string): Promise<void>
  /** 确认停用（旧 confirmPresetDisable） */
  confirmDisable(): Promise<void>
  /** 打开页面级冻结重放弹窗（旧 openFrozenPresetDisableModal） */
  openFrozenModal(): void
  /** 关闭弹窗 */
  closeModal(): void
}

/** 母版列表失败兜底文案（旧 :1707） */
const LIST_ERROR_MESSAGE = '标准母版列表加载失败，请点击重试'

/** 新建弹窗态（旧 :1758-1768） */
function createModalState(): PresetDisableModalState {
  return {
    visible: false,
    message: '',
    loading: false,
    submitting: false,
    reason: '',
    confirmed: false,
    presetId: null,
    presetName: '',
    rootVersion: null,
    frozenBody: null,
    frozenKey: null
  }
}

export function useTemplatePresets(options: UseTemplatePresetsOptions): UseTemplatePresetsReturn {
  const messager: TemplatePresetMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    warning: (msg) => {
      ElMessage.warning(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const generateKey = options.generateIdempotencyKey || generateIdempotencyKey

  const items = ref<TemplatePresetListData['items']>([])
  const listLoading = ref(false)
  const listError = ref<string | null>(null)
  // 筛选与分页必须是 reactive：普通对象的字段变更不会驱动子组件 prop 更新，
  // 筛选值与分页 current 因此无法回显（旧页面 v-model 直写 data 字段）
  const filters = reactive({ status: '', name: '' })
  const pagination = reactive({ current: 1, pageSize: 20, total: 0 })
  const modal = ref<PresetDisableModalState>(createModalState())
  const pageFrozen = ref<{
    presetId: string | number
    presetName: string
    body: { expectedVersion: number; confirm: boolean; reason: string }
    key: string
  } | null>(null)

  /** 单调请求身份（旧 presetRequestSeq） */
  let requestSeq = 0
  /** confirm→settle 单一所有者（旧 presetLifecycleInFlight） */
  let inFlightKey: string | null = null

  function loadPresets(): void {
    const seq = (requestSeq += 1)
    listLoading.value = true
    listError.value = null
    const params: TemplatePresetListQuery = {
      page: pagination.current,
      pageSize: pagination.pageSize
    }
    if (filters.status) params.status = filters.status
    if (filters.name) params.name = filters.name
    options.listApi
      .list(params)
      .then((data) => {
        if (seq !== requestSeq) return
        items.value = (data && data.items) || []
        pagination.total = (data && data.total) || 0
        listLoading.value = false
      })
      .catch(() => {
        if (seq !== requestSeq) return
        listLoading.value = false
        // fail closed：显式错误态替换表格
        listError.value = LIST_ERROR_MESSAGE
        items.value = []
        pagination.total = 0
      })
  }

  /** 打开停用弹窗（旧 handlePresetDisable :1747-1795） */
  async function openDisable(presetId: string | number, presetName: string): Promise<void> {
    if (inFlightKey) {
      messager.warning('已有标准母版操作正在提交中，请等待其结果')
      return
    }
    if (pageFrozen.value) {
      // 存在未决命令：只允许重放
      openFrozenModal()
      return
    }
    if (!isPresentValue(presetId)) {
      messager.error('标准母版详情无效，请刷新后重试')
      return
    }
    modal.value = {
      ...createModalState(),
      visible: true,
      message: '正在读取标准母版最新状态...',
      loading: true,
      presetId,
      presetName
    }
    try {
      const detail = await options.disableApi.get(presetId)
      if (!detail || !isPresentValue(detail.presetId)) {
        messager.error('标准母版详情无效，请刷新后重试')
        modal.value.visible = false
        return
      }
      if (!canApplyPresetLifecycle('disable', detail.status)) {
        // fail closed：权威事实不允许时不呈现可确认弹窗、不发写
        messager.error(
          '标准母版当前状态为「' +
            (PRESET_STATUS_LABELS[String(detail.status)] || detail.status) +
            '」，无法停用'
        )
        modal.value.visible = false
        options.onRefreshNeeded?.()
        return
      }
      modal.value.presetName = detail.name || presetName
      modal.value.rootVersion =
        typeof detail.rootVersion === 'number' && Number.isFinite(detail.rootVersion)
          ? detail.rootVersion
          : null
      modal.value.message =
        '停用标准母版「' +
        (detail.name || presetName) +
        '」后，它将不能再被取用为设计来源；已创建的考核模板与员工考核不受影响。是否继续？'
      modal.value.loading = false
    } catch {
      // 普通读：全局拦截器已弹一次后端 message，弹窗直接关闭不重复提示
      modal.value.visible = false
    }
  }

  /** 分发一条停用命令（旧 executePresetDisable :1827-1869） */
  async function execute(
    body: {
      expectedVersion: number
      confirm: boolean
      reason: string
    },
    key: string
  ): Promise<void> {
    const presetId = modal.value.presetId
    if (!isPresentValue(presetId)) return
    modal.value.submitting = true
    inFlightKey = key
    try {
      await options.disableApi.disable(presetId, body, key)
      modal.value.submitting = false
      inFlightKey = null
      modal.value.frozenBody = null
      modal.value.frozenKey = null
      releaseFreeze(key)
      modal.value.visible = false
      messager.success('操作成功')
      options.onRefreshNeeded?.()
    } catch (error) {
      modal.value.submitting = false
      inFlightKey = null
      // 新 http 通道的 rejection（BusinessError，原始 Result 挂 .raw）先经共享层
      // normalizeWriteError 归一化为旧链路口径，再喂共享层谓词分类；判别依据见
      // performance-shared/resultEnvelope.ts（T-0043 单一来源）
      const normalized = normalizeWriteError(error)
      if (isStaleVersionError(normalized)) {
        // 已知失败：解除冻结；下次确认是新逻辑命令、新键
        messager.warning(messageOf(normalized))
        modal.value.frozenBody = null
        modal.value.frozenKey = null
        releaseFreeze(key)
        modal.value.visible = false
        options.onRefreshNeeded?.()
      } else if (isUnknownResultError(normalized)) {
        // 未知结果：精确命令在页面级保留，跨弹窗关闭/取消存活
        pageFrozen.value = {
          presetId,
          presetName: modal.value.presetName,
          body,
          key
        }
        messager.error(
          messageOf(normalized) + '。结果未知，本次操作已冻结，请重试提交或取消。重试不会重复提交。'
        )
      } else {
        modal.value.frozenBody = null
        modal.value.frozenKey = null
        releaseFreeze(key)
        messager.error(messageOf(normalized))
      }
    }
  }

  /** 仅当冻结属于正在结算的命令（同键）时解除（旧 releasePresetLifecycleFreeze） */
  function releaseFreeze(key: string): void {
    if (!pageFrozen.value || pageFrozen.value.key === key) {
      pageFrozen.value = null
    }
  }

  /** 确认停用（旧 confirmPresetDisable :1796-1826） */
  async function confirmDisable(): Promise<void> {
    const current = modal.value
    if (inFlightKey) {
      messager.warning('已有标准母版操作正在提交中，请等待其结果')
      return
    }
    if (current.loading) {
      // 权威详情预读未完成：绝从未知状态发命令
      return
    }
    if (current.frozenBody && current.frozenKey) {
      // 只重放冻结命令（同 body/key）
      await execute(current.frozenBody, current.frozenKey)
      return
    }
    if (!String(current.reason || '').trim()) {
      messager.warning('请输入停用原因')
      return
    }
    if (!current.confirmed) {
      messager.warning('请勾选确认')
      return
    }
    if (!isPresentValue(current.presetId) || current.rootVersion == null) return
    const body = buildPresetDisableBody(current.rootVersion, current.reason)
    const key = generateKey()
    current.frozenBody = body
    current.frozenKey = key
    await execute(body, key)
  }

  /** 页面级冻结重放弹窗（旧 openFrozenPresetDisableModal :1875-1889） */
  function openFrozenModal(): void {
    const frozen = pageFrozen.value
    if (!frozen) return
    modal.value = {
      ...createModalState(),
      visible: true,
      message:
        '上一次「停用标准母版」操作结果未知。请重试提交，或取消后重新操作。重试不会重复提交。',
      presetId: frozen.presetId,
      presetName: frozen.presetName,
      frozenBody: frozen.body,
      frozenKey: frozen.key
    }
  }

  function closeModal(): void {
    modal.value.visible = false
  }

  return {
    items,
    listLoading,
    listError,
    filters,
    pagination,
    pageFrozen,
    modal,
    statusType: (status) => {
      if (status === 'ENABLED') return 'success'
      if (status === 'DISABLED') return 'danger'
      return 'info'
    },
    statusLabel: (status) => (status ? PRESET_STATUS_LABELS[status] || status : ''),
    loadPresets,
    handleFilterChange: (status?: string) => {
      if (status !== undefined) filters.status = String(status || '')
      pagination.current = 1
      loadPresets()
    },
    /** 名称搜索框实时回显（旧 v-model 语义）：只写不重载 */
    updateNameFilter: (value: string) => {
      filters.name = String(value || '')
    },
    handleNameSearch: (value?: string) => {
      if (value !== undefined) filters.name = String(value || '')
      filters.name = String(filters.name || '').trim()
      pagination.current = 1
      loadPresets()
    },
    handleSizeChange: (size) => {
      pagination.pageSize = size
      pagination.current = 1
      loadPresets()
    },
    handleCurrentChange: (page) => {
      pagination.current = page
      loadPresets()
    },
    openDisable,
    confirmDisable,
    openFrozenModal,
    closeModal
  }
}
