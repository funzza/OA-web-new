/**
 * 模板管理页编排 composable（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的页面级编排
 * （只读参照 76d3468 基准）拆出：母版管理、设计器打开/保存后处理、详情抽屉
 * 入口与来源面板接线。拆出目的：D18 单文件 ≤400 行（视图只保留模板分区）。
 *
 * 行为要点（逐条对应旧实现）：
 * - 设计器入口（旧 :1024-1059）：create/copy/edit + preset 三态，两个 id 空间
 *   每次进入互重置（旧 resetPresetEditorProps :1646-1650）
 * - 保存后处理（旧 handleEditorSaved :1407-1441）：preset 只刷母版列表；
 *   跨周期保存先切页面周期；savedResourceId 非空则开详情抽屉
 * - 抽屉入口（旧 :1442-1463）：edit/copy（copySourcePeriod=页面周期）/lifecycle
 * - 行命令分发（旧 handleCommand :1053-1059）：edit/enable/enableNewVersion/
 *   disable/delete/push
 */
import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import {
  createTemplate,
  createTemplatePreset,
  disableTemplatePreset,
  getTemplate,
  getTemplatePreset,
  getTemplateReuseSource,
  getOrganizationTree,
  listTemplatePresets,
  listTemplateReuseSources,
  updateTemplate,
  updateTemplatePreset
} from '@/api/performance-v2-settings'
import type { TemplateDetail } from '@/api/performance-v2-settings'
import { useTemplatePresets } from './useTemplatePresets'
import { useTemplateDesigner } from './useTemplateDesigner'
import { useTemplateSources } from './useTemplateSources'
import { isPresentValue, pickNonEmptyId } from '../models/valueGuards'
import type { UseTemplateDesignerReturn } from './useTemplateDesigner'
import type { UseTemplatePresetsReturn } from './useTemplatePresets'
import type { UseTemplateSourcesReturn } from './useTemplateSources'

/** 复制名称后缀（旧 TemplateEditor.vue:634） */
const COPY_SUFFIX = ' (副本)'

/** 设计器打开参数 */
export interface OpenDesignerOverrides {
  presetMode?: boolean
  presetId?: string | number | null
  presetCopyFromId?: string | number | null
  templateId?: string | number | null
  copyFromId?: string | number | null
  copySourcePeriod?: { periodType: string; periodKey: string } | null
}

/** 注入选项 */
export interface UseTemplatesPageOptions {
  /** 当前周期定位（页面 selectedPeriod 的读取函数） */
  getSelectedPeriod: () => { periodType: string; periodKey: string } | null
  /** 切换页面周期（旧 applyPeriodFromDiscovery） */
  applyPeriodFromDiscovery: (period: {
    periodType: string
    periodKey: string
  }) => boolean | Promise<boolean>
  /** 详情抽屉内的生命周期操作转发（旧 handleLifecycleFromDetail） */
  openLifecycleFromDetail: (payload: {
    action: 'enable' | 'disable' | 'delete'
    record: {
      templateId?: string | number
      id?: string | number
      effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
    }
  }) => void
  /** 模板列表重载（旧 loadTemplates） */
  reloadTemplates: () => void
  /** 母版列表重载（旧 loadPresets） */
  reloadPresets: () => void
  /** 授权发现周期（复制目标来源） */
  discoverablePeriods: () => Array<{
    periodType: string
    periodKey: string
    configWritable?: boolean
  }>
}

/** useTemplatesPage 返回面 */
export interface UseTemplatesPageReturn {
  presets: UseTemplatePresetsReturn
  designer: UseTemplateDesignerReturn
  sources: UseTemplateSourcesReturn
  designerVisible: Ref<boolean>
  designerInput: Ref<{
    visible: boolean
    templateId: string | number | null
    copyFromId: string | number | null
    period: { periodType: string; periodKey: string } | null
    copySourcePeriod: { periodType: string; periodKey: string } | null
    discoverablePeriods: Array<{ periodType: string; periodKey: string; configWritable?: boolean }>
    presetMode: boolean
    presetId: string | number | null
    presetCopyFromId: string | number | null
  }>
  presetEditorMode: ComputedRef<boolean>
  detailVisible: Ref<boolean>
  currentTemplateId: Ref<string | number | null>
  drawerDetail: Ref<TemplateDetail | null>
  openDesigner(overrides: OpenDesignerOverrides): void
  handleDesignerVisibleChange(value: boolean): void
  handleDesignerSaved(
    savedResourceId: string | number | null,
    targetPeriod: { periodType: string; periodKey: string } | null
  ): void
  handleCreate(): void
  handleCopy(record: {
    templateId?: string | number
    id?: string | number
    effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  }): void
  handleEdit(record: { templateId?: string | number; id?: string | number }): void
  handleViewDetail(record: { templateId?: string | number; id?: string | number }): void
  handleEditFromDetail(templateId: string | number): void
  handleCopyFromDetail(templateId: string | number): void
  handleLifecycleFromDetail(payload: {
    action: 'enable' | 'disable' | 'delete'
    record: {
      templateId?: string | number
      id?: string | number
      effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
    }
  }): void
  handlePresetCreate(): void
  handlePresetEdit(record: { presetId?: string | number; id?: string | number }): void
  handlePresetCopy(record: { presetId?: string | number; id?: string | number }): void
  handlePresetDisable(record: {
    presetId?: string | number
    id?: string | number
    name?: string
  }): void
  handleOpenFrozenPresetModal(): void
  handleOpenSource(): void
  onSourceOrgChange(value: string | number | null): void
  onSourcePresetPageChange(page: number): void
  onSourceDeptPageChange(page: number): void
}

export function useTemplatesPage(options: UseTemplatesPageOptions): UseTemplatesPageReturn {
  /* ============================ 母版管理 ============================ */
  const presets = useTemplatePresets({
    listApi: { list: listTemplatePresets },
    disableApi: { get: getTemplatePreset, disable: disableTemplatePreset },
    onRefreshNeeded: () => options.reloadPresets()
  })

  /* ============================ 设计器 ============================ */
  const detailVisible = ref(false)
  const currentTemplateId = ref<string | number | null>(null)
  const drawerDetail = ref<TemplateDetail | null>(null)

  const designer = useTemplateDesigner({
    api: {
      getTemplate: (templateId, params) =>
        getTemplate(templateId, { periodType: params.periodType, periodKey: params.periodKey }),
      getTemplatePreset,
      createTemplate,
      updateTemplate,
      createTemplatePreset,
      updateTemplatePreset
    },
    onSaved: (savedResourceId, targetPeriod) => handleDesignerSaved(savedResourceId, targetPeriod)
  })

  /** 设计器输入（页面每轮打开时整体装配；两个 id 空间互不污染） */
  const designerInput = ref({
    visible: false,
    templateId: null as string | number | null,
    copyFromId: null as string | number | null,
    period: null as { periodType: string; periodKey: string } | null,
    copySourcePeriod: null as { periodType: string; periodKey: string } | null,
    discoverablePeriods: [] as Array<{
      periodType: string
      periodKey: string
      configWritable?: boolean
    }>,
    presetMode: false,
    presetId: null as string | number | null,
    presetCopyFromId: null as string | number | null
  })
  const designerVisible = ref(false)
  const presetEditorMode = computed(() => designerInput.value.presetMode)

  function currentPeriodRef(): { periodType: string; periodKey: string } | null {
    return options.getSelectedPeriod()
  }

  function openDesigner(overrides: OpenDesignerOverrides): void {
    const presetMode = overrides.presetMode === true
    designerInput.value = {
      visible: true,
      // 对侧 id 空间每次进入都重置，绝不混用一个打开的编辑器实例
      templateId: presetMode ? null : (overrides.templateId ?? null),
      copyFromId: presetMode ? null : (overrides.copyFromId ?? null),
      period: currentPeriodRef(),
      copySourcePeriod: presetMode ? null : (overrides.copySourcePeriod ?? null),
      discoverablePeriods: options.discoverablePeriods(),
      presetMode,
      presetId: presetMode ? (overrides.presetId ?? null) : null,
      presetCopyFromId: presetMode ? (overrides.presetCopyFromId ?? null) : null
    }
    designerVisible.value = true
    designer.init(designerInput.value)
  }

  function handleDesignerVisibleChange(value: boolean): void {
    designerVisible.value = value
    if (!value) {
      designerInput.value = { ...designerInput.value, visible: false }
    }
  }

  /** 编辑器保存后处理（旧 handleEditorSaved :1407-1441） */
  function handleDesignerSaved(
    savedResourceId: string | number | null,
    targetPeriod: { periodType: string; periodKey: string } | null
  ): void {
    designerVisible.value = false
    designerInput.value = { ...designerInput.value, visible: false }
    if (presetEditorMode.value) {
      // 预设保存只刷新母版列表：预设无详情抽屉、无周期可重定位
      options.reloadPresets()
      return
    }
    const current = currentPeriodRef()
    if (
      targetPeriod &&
      current &&
      (targetPeriod.periodType !== current.periodType ||
        targetPeriod.periodKey !== current.periodKey)
    ) {
      // 跨周期保存（如复制到另一周期）：切页面周期后重读（只接受授权发现结果）
      const applied = options.applyPeriodFromDiscovery({
        periodType: targetPeriod.periodType,
        periodKey: targetPeriod.periodKey
      })
      if (applied !== true) options.reloadTemplates()
    } else {
      options.reloadTemplates()
    }
    if (isPresentValue(savedResourceId)) {
      // 与列表刷新一起重读保存根的权威详情，绝不让保存前状态残留
      currentTemplateId.value = savedResourceId
      drawerDetail.value = null
      detailVisible.value = true
    }
  }

  function handleCreate(): void {
    openDesigner({})
  }

  function handleCopy(record: {
    templateId?: string | number
    id?: string | number
    effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  }): void {
    const copyFromId = pickNonEmptyId(record.templateId, record.id)
    if (copyFromId == null) return
    const source = record.effectiveFromPeriod
    const copySourcePeriod =
      source && source.periodType && source.periodKey
        ? { periodType: source.periodType, periodKey: source.periodKey }
        : currentPeriodRef()
    openDesigner({
      copyFromId,
      copySourcePeriod
    })
  }

  function handleEdit(record: { templateId?: string | number; id?: string | number }): void {
    const templateId = pickNonEmptyId(record.templateId, record.id)
    if (templateId == null) return
    openDesigner({ templateId })
  }

  function handleViewDetail(record: { templateId?: string | number; id?: string | number }): void {
    const templateId = pickNonEmptyId(record.templateId, record.id)
    if (templateId == null) return
    currentTemplateId.value = templateId
    // 新开抽屉必走权威 GET：写成功快照绝不能冒充新根的详情
    drawerDetail.value = null
    detailVisible.value = true
  }

  function handleEditFromDetail(templateId: string | number): void {
    if (!isPresentValue(templateId)) return
    detailVisible.value = false
    openDesigner({ templateId })
  }

  function handleCopyFromDetail(templateId: string | number): void {
    if (!isPresentValue(templateId)) return
    detailVisible.value = false
    // 详情读取范围即页面周期；目标周期另选
    openDesigner({ copyFromId: templateId, copySourcePeriod: currentPeriodRef() })
  }

  function handleLifecycleFromDetail(payload: {
    action: 'enable' | 'disable' | 'delete'
    record: {
      templateId?: string | number
      id?: string | number
      effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
    }
  }): void {
    // 抽屉内操作转页面生命周期管道（视图注入 useTemplateLifecycle.open）
    options.openLifecycleFromDetail(payload)
  }

  /* ============================ 母版入口 ============================ */
  function handlePresetCreate(): void {
    openDesigner({ presetMode: true, presetId: null, presetCopyFromId: null })
  }

  function handlePresetEdit(record: { presetId?: string | number; id?: string | number }): void {
    const presetId = pickNonEmptyId(record.presetId, record.id)
    if (presetId == null) return
    openDesigner({
      presetMode: true,
      presetId,
      presetCopyFromId: null
    })
  }

  function handlePresetCopy(record: { presetId?: string | number; id?: string | number }): void {
    const presetCopyFromId = pickNonEmptyId(record.presetId, record.id)
    if (presetCopyFromId == null) return
    openDesigner({
      presetMode: true,
      presetId: null,
      presetCopyFromId
    })
  }

  function handlePresetDisable(record: {
    presetId?: string | number
    id?: string | number
    name?: string
  }): void {
    const id = pickNonEmptyId(record.presetId, record.id)
    if (id != null) {
      void presets.openDisable(id, record.name || '')
    }
  }

  function handleOpenFrozenPresetModal(): void {
    presets.openFrozenModal()
  }

  /* ============================ 来源面板 ============================ */
  const sources = useTemplateSources({
    presetApi: { list: listTemplatePresets, get: getTemplatePreset },
    deptApi: {
      list: listTemplateReuseSources,
      get: getTemplateReuseSource,
      orgTree: getOrganizationTree
    },
    onInject: (doc) => {
      // 消毒后的来源文档反解析进结构化编辑态（保留既有 id 与绑定名）
      designer.loadDocument(doc)
    },
    // 同部门来源的查询范围与页面周期同源（旧 TemplateEditor.vue period prop；
    // B4：打开面板时经 open() → setPeriod 注入，未注入则整链 fail-closed）
    getPeriod: () => options.getSelectedPeriod(),
    // 母版（预设）模式下来源面板只提供标准母版，绝不发部门侧请求（旧 presetMode 守卫）
    isPresetMode: () => presetEditorMode.value
  })

  function handleOpenSource(): void {
    // 周期与母版模式在 open() 内按上述注入面刷新，口径同旧 openSourcePanel
    sources.open()
  }

  function onSourceOrgChange(value: string | number | null): void {
    // 切部门整链纪律收敛在 useTemplateSources.changeOrg（旧 watch
    // activeSourceOrgId :555-561）：在途详情响应失效 + 部门分页归 1 +
    // 非母版且面板可见才重载同部门列表
    sources.changeOrg(value)
  }

  function onSourcePresetPageChange(page: number): void {
    sources.presetPage.value = page
    sources.loadPresets(false)
  }

  function onSourceDeptPageChange(page: number): void {
    sources.deptPage.value = page
    sources.loadDepartments(false)
  }

  return {
    presets,
    designer,
    sources,
    designerVisible,
    designerInput,
    presetEditorMode,
    detailVisible,
    currentTemplateId,
    drawerDetail,
    openDesigner,
    handleDesignerVisibleChange,
    handleDesignerSaved,
    handleCreate,
    handleCopy,
    handleEdit,
    handleViewDetail,
    handleEditFromDetail,
    handleCopyFromDetail,
    handleLifecycleFromDetail,
    handlePresetCreate,
    handlePresetEdit,
    handlePresetCopy,
    handlePresetDisable,
    handleOpenFrozenPresetModal,
    handleOpenSource,
    onSourceOrgChange,
    onSourcePresetPageChange,
    onSourceDeptPageChange
  }
}

/** 复制名称后缀再导出（供单测钉住旧口径） */
export { COPY_SUFFIX }
