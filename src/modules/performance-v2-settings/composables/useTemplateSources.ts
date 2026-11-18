/**
 * 设计器「选择来源」composable（T-0041 移植）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue` 的来源面板
 * 链路（只读参照 76d3468 基准：:1306-1332 打开、:1334-1359 母版列表、
 * :1360-1427 同部门列表与部门树、:1428-1515 使用来源与确认注入）等价改写。
 *
 * 行为要点：
 * - 两个业务来源：ENABLED 标准母版 / 同部门普通模板（显式部门，绝不从部门名
 *   或管理员自身部门推断；员工配置入口带部门上下文，管理页入口需显式选部门）
 * - 同部门来源必须回传列表行的精确 `enabledVersionId` 作 versionId，绝不猜测、
 *   取最新或取另一周期；任何漂移由后端拒绝
 * - 注入前经 `sanitizeSourceDocument` 防御性消毒 + `isPresetReusable` 复查
 *   （旧 isPresetReusable 为死导出，见核对表 ③ #7 / ⑧ #7）
 * - 三个单调序号（sourcePresetSeq/sourceDeptSeq/sourceDetailSeq）保证迟响应
 *   绝不覆盖更新的页面/编辑器内容
 * - 打开面板与切换部门严格按旧口径重置：tab 归位、三个错误清空、周期以打开时
 *   页面周期注入（旧 period prop）、母版（预设）模式只提供标准母版来源、
 *   切部门使在途详情响应失效并重置部门分页（旧 watch :554-561）
 */
import { ref } from 'vue'
import type { Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type {
  OaId,
  OrgTreeNode,
  TemplatePresetListData,
  TemplatePresetListItem,
  TemplatePresetListQuery,
  TemplateReuseSourceDetail,
  TemplateReuseSourceListData,
  TemplateReuseSourceListQuery,
  TemplateReuseSourceQuery,
  TemplateReuseSourceRow
} from '@/api/performance-v2-settings'
import { toOrgCascaderTree, type OrgCascaderNode } from '@/modules/performance-shared'
import { isPresetReusable, sanitizeSourceDocument } from '../models/template-preset-model'
import { isPresentValue } from '../models/valueGuards'

/** 母版列表 api 注入面 */
export interface SourcePresetApi {
  list: (params: TemplatePresetListQuery) => Promise<TemplatePresetListData>
  get: (presetId: OaId) => Promise<{ templateDocument?: unknown; name?: string }>
}

/** 同部门来源 api 注入面 */
export interface SourceDeptApi {
  list: (params: TemplateReuseSourceListQuery) => Promise<TemplateReuseSourceListData>
  get: (
    templateRootId: OaId,
    params: TemplateReuseSourceQuery
  ) => Promise<TemplateReuseSourceDetail>
  orgTree: () => Promise<OrgTreeNode | OrgTreeNode[] | null>
}

/** 确认弹窗配置项 */
export interface SourceConfirmOptions {
  confirmButtonText?: string
  cancelButtonText?: string
  type?: 'warning' | 'info' | 'success' | 'error'
}

/** 确认弹窗注入面（结构兼容 ElMessageBox.confirm） */
export type SourceConfirm = (
  message: string,
  title: string,
  options?: SourceConfirmOptions
) => Promise<unknown>

/** 提示注入面 */
export interface SourceMessager {
  success(message: string): void
  error(message: string): void
}

/** 注入选项 */
export interface UseTemplateSourcesOptions {
  presetApi: SourcePresetApi
  deptApi: SourceDeptApi
  /** 确认弹窗（缺省 ElMessageBox.confirm） */
  confirm?: SourceConfirm
  /** 提示（缺省 ElMessage） */
  message?: SourceMessager
  /** 注入成功回调（把消毒后的文档交给设计器） */
  onInject?: (document: unknown) => void
  /** 页面当前周期读取（旧 period prop：同部门来源的 periodType/periodKey） */
  getPeriod?: () => { periodType: string; periodKey: string } | null
  /** 是否母版（预设）模式（旧 presetMode prop：母版模式只提供标准母版来源） */
  isPresetMode?: () => boolean
}

/** useTemplateSources 返回面 */
export interface UseTemplateSourcesReturn {
  visible: Ref<boolean>
  activeTab: Ref<'preset' | 'dept'>
  presetName: Ref<string>
  presetLoading: Ref<boolean>
  presetError: Ref<string | null>
  presetItems: Ref<TemplatePresetListItem[]>
  presetPage: Ref<number>
  presetTotal: Ref<number>
  deptName: Ref<string>
  deptLoading: Ref<boolean>
  deptError: Ref<string | null>
  deptItems: Ref<TemplateReuseSourceRow[]>
  deptPage: Ref<number>
  deptTotal: Ref<number>
  selectedOrgId: Ref<string | number | null>
  orgTree: Ref<OrgCascaderNode[]>
  orgTreeLoading: Ref<boolean>
  orgTreeError: Ref<boolean>
  orgTreeLoaded: Ref<boolean>
  /** 当前生效部门 id（员工上下文优先，否则显式选择） */
  activeOrgId: Ref<string | number | null>
  /** 是否存在员工部门上下文（其 orgId 可能合法为空） */
  sourceOrgProvided: Ref<boolean>
  sourceOrgName: Ref<string>
  detailError: Ref<string | null>
  /** 打开面板（旧 openSourcePanel）：tab 归位、清三个错误、按守卫加载母版/部门 */
  open(): void
  /** 关闭面板 */
  close(): void
  /** 切换 tab（旧 watch sourceActiveTab 递增序号） */
  switchTab(tab: 'preset' | 'dept'): void
  /** 切换部门（旧 watch activeSourceOrgId）：在途详情失效 + 分页归 1 + 守卫内重载 */
  changeOrg(value: string | number | null): void
  /** 母版查询（旧 loadSourcePresets） */
  loadPresets(reset: boolean): void
  /** 同部门查询（旧 loadSourceDepartments） */
  loadDepartments(reset: boolean): void
  /** 部门树加载（旧 loadSourceOrgTree） */
  loadOrgTree(): void
  /** 使用母版来源（旧 usePresetSource） */
  usePreset(row: TemplatePresetListItem): Promise<void>
  /** 使用同部门来源（旧 useDeptSource） */
  useDept(row: TemplateReuseSourceRow): Promise<void>
  /** 员工部门上下文注入（旧 sourceOrgId/sourceOrgName/sourceOrgProvided props） */
  setSourceOrgContext(orgId: string | number | null, orgName: string): void
  /** 页面周期注入（同部门来源的 periodType/periodKey，旧 period prop） */
  setPeriod(period: { periodType: string; periodKey: string } | null): void
}

/** 母版/部门分页大小（旧 :433、:442 默认 10） */
const SOURCE_PAGE_SIZE = 10

/** 组织 cascader 属性（旧 SOURCE_ORG_CASCADER_PROPS :304-310） */
export const SOURCE_ORG_CASCADER_PROPS = {
  value: 'orgId',
  label: 'orgName',
  children: 'children',
  checkStrictly: true,
  emitPath: false
}

export function useTemplateSources(options: UseTemplateSourcesOptions): UseTemplateSourcesReturn {
  const messager: SourceMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const confirmFn: SourceConfirm =
    options.confirm ||
    ((message, title, confirmOpts) => ElMessageBox.confirm(message, title, confirmOpts))

  const visible = ref(false)
  const activeTab = ref<'preset' | 'dept'>('preset')
  const presetName = ref('')
  const presetLoading = ref(false)
  const presetError = ref<string | null>(null)
  const presetItems = ref<TemplatePresetListItem[]>([])
  const presetPage = ref(1)
  const presetTotal = ref(0)
  const deptName = ref('')
  const deptLoading = ref(false)
  const deptError = ref<string | null>(null)
  const deptItems = ref<TemplateReuseSourceRow[]>([])
  const deptPage = ref(1)
  const deptTotal = ref(0)
  const selectedOrgId = ref<string | number | null>(null)
  const orgTree = ref<OrgCascaderNode[]>([])
  const orgTreeLoading = ref(false)
  const orgTreeError = ref(false)
  const orgTreeLoaded = ref(false)
  const sourceOrgProvided = ref(false)
  const sourceOrgName = ref('')
  const detailError = ref<string | null>(null)

  /** 员工上下文部门（本卡管理页入口不传，保留注入面供员工配置页复用） */
  const contextOrgId = ref<string | number | null>(null)

  const activeOrgId = ref<string | number | null>(null)

  /** 三个单调序号：迟响应绝不覆盖更新内容 */
  let presetSeq = 0
  let deptSeq = 0
  let detailSeq = 0

  /** 当前页面周期（同部门来源查询范围，由页面经 setPeriod 注入） */
  let currentPeriod: { periodType: string; periodKey: string } | null = null

  /** 员工部门上下文（旧 sourceOrgId/sourceOrgName/sourceOrgProvided props） */
  function setSourceOrgContext(orgId: string | number | null, orgName: string): void {
    contextOrgId.value = orgId
    sourceOrgProvided.value = true
    sourceOrgName.value = orgName || ''
  }

  /** 页面周期注入（同部门来源的 periodType/periodKey） */
  function setPeriod(period: { periodType: string; periodKey: string } | null): void {
    currentPeriod = period
  }

  /** 是否母版（预设）模式（旧 presetMode prop：母版模式只提供标准母版来源） */
  function presetMode(): boolean {
    return options.isPresetMode ? options.isPresetMode() : false
  }

  function refreshActiveOrgId(): void {
    if (sourceOrgProvided.value) {
      activeOrgId.value = contextOrgId.value
      return
    }
    activeOrgId.value = selectedOrgId.value
  }

  function open(): void {
    // 旧 openSourcePanel :1306-1320：tab 归位、三个错误清空、母版列表重载
    activeTab.value = 'preset'
    presetError.value = null
    deptError.value = null
    detailError.value = null
    visible.value = true
    // 同部门来源的查询范围以打开时的页面周期为准（旧 period prop），
    // 绝不沿用上一轮残留（B4：此前从未注入，整链恒不发部门侧请求）
    setPeriod(options.getPeriod ? options.getPeriod() : null)
    loadPresets(true)
    if (presetMode()) return
    refreshActiveOrgId()
    // 管理页入口（无员工部门上下文）懒加载部门树，绝不重复加载
    if (!sourceOrgProvided.value && !orgTreeLoaded.value && !orgTreeLoading.value) {
      loadOrgTree()
    }
    // 员工上下文入口带部门上下文：打开即按当前部门加载（旧 :1317-1319）
    if (sourceOrgProvided.value && isPresentValue(activeOrgId.value)) {
      loadDepartments(true)
    }
  }

  function close(): void {
    visible.value = false
  }

  function switchTab(tab: 'preset' | 'dept'): void {
    activeTab.value = tab
    // 切换 tab 立即使在途来源详情响应失效
    detailSeq += 1
    refreshActiveOrgId()
  }

  /**
   * 切换部门（旧 watch activeSourceOrgId :555-561）：在途来源详情响应立即
   * 失效（detailSeq += 1）、部门分页归 1；非母版模式且面板可见时才重载同部门
   * 列表（loadDepartments 自身对无部门/无周期 fail-closed）。
   */
  function changeOrg(value: string | number | null): void {
    selectedOrgId.value = value
    detailSeq += 1
    deptPage.value = 1
    if (presetMode() || !visible.value) return
    loadDepartments(true)
  }

  /** 母版列表（旧 loadSourcePresets :1334-1359）：仅 ENABLED */
  function loadPresets(reset: boolean): void {
    if (reset) presetPage.value = 1
    const seq = (presetSeq += 1)
    presetLoading.value = true
    presetError.value = null
    options.presetApi
      .list({
        status: 'ENABLED',
        name: presetName.value || undefined,
        page: presetPage.value,
        pageSize: SOURCE_PAGE_SIZE
      })
      .then((data) => {
        if (seq !== presetSeq) return
        presetItems.value = (data && data.items) || []
        presetTotal.value = (data && data.total) || 0
        presetLoading.value = false
      })
      .catch(() => {
        if (seq !== presetSeq) return
        presetLoading.value = false
        presetError.value = '标准母版列表加载失败，请刷新后重试'
        presetItems.value = []
        presetTotal.value = 0
      })
  }

  /** 同部门来源列表（旧 loadSourceDepartments :1360-1401） */
  function loadDepartments(reset: boolean): void {
    refreshActiveOrgId()
    const orgId = activeOrgId.value
    if (reset) deptPage.value = 1
    if (!isPresentValue(orgId)) {
      deptItems.value = []
      deptTotal.value = 0
      return
    }
    if (!currentPeriod) {
      // 旧 :1372-1376：周期不可用即 fail-closed 并给出可读原因，绝不静默空列表
      deptLoading.value = false
      deptItems.value = []
      deptTotal.value = 0
      deptError.value = '当前周期不可用，无法读取同部门模板'
      return
    }
    const seq = (deptSeq += 1)
    deptLoading.value = true
    deptError.value = null
    options.deptApi
      .list({
        orgId,
        periodType: currentPeriod.periodType,
        periodKey: currentPeriod.periodKey,
        name: deptName.value || undefined,
        page: deptPage.value,
        pageSize: SOURCE_PAGE_SIZE
      })
      .then((data) => {
        if (seq !== deptSeq) return
        deptItems.value = (data && data.items) || []
        deptTotal.value = (data && data.total) || 0
        deptLoading.value = false
      })
      .catch(() => {
        if (seq !== deptSeq) return
        deptLoading.value = false
        deptError.value = '同部门模板列表加载失败，请刷新后重试'
        deptItems.value = []
        deptTotal.value = 0
      })
  }

  /** 部门树（旧 loadSourceOrgTree :1402-1427） */
  function loadOrgTree(): void {
    orgTreeLoading.value = true
    orgTreeError.value = false
    options.deptApi
      .orgTree()
      .then((data) => {
        orgTree.value = toOrgCascaderTree(data)
        orgTreeLoaded.value = true
        orgTreeLoading.value = false
      })
      .catch(() => {
        orgTree.value = []
        orgTreeError.value = true
        orgTreeLoading.value = false
      })
  }

  /** 确认后注入的公共尾部（旧 confirmAndInject :1496-1515） */
  async function confirmAndInject(summary: string, sourceDocument: unknown): Promise<void> {
    try {
      await confirmFn(summary, '使用来源设计', {
        confirmButtonText: '使用来源设计',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      // 显式取消 / 关闭确认框：不动当前设计，面板保持打开
      return
    }
    const sanitized = sanitizeSourceDocument(sourceDocument)
    if (!sanitized) {
      detailError.value = '来源内容格式不可用，已保留当前设计'
      return
    }
    options.onInject?.(sanitized)
    visible.value = false
    messager.success('已参考来源设计，请检查后保存')
  }

  /** 使用母版来源（旧 usePresetSource :1428-1447） */
  async function usePreset(row: TemplatePresetListItem): Promise<void> {
    const seq = (detailSeq += 1)
    if (!row || !isPresentValue(row.presetId)) return
    // 复查仍为 ENABLED（列表加载后可能已被停用；后端对 DISABLED 仍返回文档）
    if (!isPresetReusable(row)) {
      detailError.value = '该标准母版已停用，请刷新列表后重试'
      return
    }
    try {
      const detail = await options.presetApi.get(row.presetId)
      if (seq !== detailSeq) return
      if (!detail || !detail.templateDocument) {
        detailError.value = '来源内容读取失败，请重试'
        return
      }
      await confirmAndInject(
        '将参考标准母版「' +
          (detail.name || row.name || '') +
          '」的设计替换当前设计内容，未保存的修改将丢失。是否继续？',
        detail.templateDocument
      )
    } catch {
      if (seq !== detailSeq) return
      detailError.value = '来源内容读取失败，请刷新列表后重试'
    }
  }

  /** 使用同部门来源（旧 useDeptSource :1454-1490） */
  async function useDept(row: TemplateReuseSourceRow): Promise<void> {
    const seq = (detailSeq += 1)
    refreshActiveOrgId()
    const orgId = activeOrgId.value
    if (!row || !isPresentValue(row.templateRootId)) return
    if (!isPresentValue(row.enabledVersionId) || !isPresentValue(orgId)) return
    if (!currentPeriod || !currentPeriod.periodType || !currentPeriod.periodKey) return
    try {
      const detail = await options.deptApi.get(row.templateRootId, {
        orgId,
        periodType: currentPeriod.periodType,
        periodKey: currentPeriod.periodKey,
        // 精确版本回传：绝不猜测、取最新或取另一周期
        versionId: row.enabledVersionId
      })
      if (seq !== detailSeq) return
      if (!detail || !detail.templateDocument) {
        detailError.value = '来源内容读取失败，请重试'
        return
      }
      const deptLabel = detail.orgName || row.orgName || ''
      await confirmAndInject(
        '将参考考核模板「' +
          (detail.name || row.name || '') +
          '」' +
          (deptLabel ? '（部门：' + deptLabel + '）' : '') +
          '的设计替换当前设计内容，未保存的修改将丢失。是否继续？',
        detail.templateDocument
      )
    } catch {
      if (seq !== detailSeq) return
      // 版本漂移 / 范围漂移 / 网络失败都落在这里：当前设计不动，用户刷新列表重选
      detailError.value = '来源内容读取失败，请刷新列表后重试'
    }
  }

  return {
    visible,
    activeTab,
    presetName,
    presetLoading,
    presetError,
    presetItems,
    presetPage,
    presetTotal,
    deptName,
    deptLoading,
    deptError,
    deptItems,
    deptPage,
    deptTotal,
    selectedOrgId,
    orgTree,
    orgTreeLoading,
    orgTreeError,
    orgTreeLoaded,
    activeOrgId,
    sourceOrgProvided,
    sourceOrgName,
    detailError,
    open,
    close,
    switchTab,
    changeOrg,
    loadPresets,
    loadDepartments,
    loadOrgTree,
    usePreset,
    useDept,
    // 注入面（供页面设置员工上下文与周期；旧 props 等价）
    setSourceOrgContext,
    setPeriod
  }
}
