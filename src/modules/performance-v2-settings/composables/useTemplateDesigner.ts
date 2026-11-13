/**
 * 模板设计器状态编排 composable（T-0041，D13 路线 A）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue` 的编辑器
 * 编排（只读参照 76d3468578c79a71bf2c14c58f364049fc76109a：:564-653 初始化、
 * :692-719 预设初始化、:723-755 文档注入/回读、:762-1003 提交与结果分类、
 * :1015-1020 冻结重放、:1047-1145 stale 恢复）等价改写。
 *
 * 与旧实现的对应关系：
 * - 旧 `v-form-designer`（setFormJson/getFormJson）→ 本卡「结构化配置 ⇄
 *   formJson」纯函数（models/kpi-adjustment-structure.ts）+ T-0035 渲染层
 *   预览；`designerReady` 的 5 次 nextTick 重试分支因自研设计器无异步插件
 *   装载而自然消失（核对表 ③ #2）
 * - 命令装配/重放/stale 重建/根 id 解析拆至 templateDesignerCommands.ts
 *
 * 行为要点：loadSeq 单调序号防乱序；恢复态跨关闭/重开/周期切换存活；
 * 未知结果冻结整条命令只允许同键重放；stale 必须重读详情成功且用户勾选后
 * 用刷新 rootVersion + 新键重建命令；保存成功 emit saved(rootId, targetPeriod)。
 */
import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { TemplatePeriodRef } from '@/api/performance-v2-settings'
import { generateIdempotencyKey } from '@/api/performance-v2-settings'
import {
  buildKpiAdjustmentDocument,
  createScaffoldDocument,
  firstKpiStructureViolationMessage,
  parseKpiAdjustmentStructure
} from '../models/kpi-adjustment-structure'
import {
  COPY_SUFFIX,
  activeOperation,
  resolveCopyTargetPeriodValue,
  titleByOperation,
  type TemplateDesignerCommand
} from './templateDesignerCommands'
import { getCommandDocument } from '../models/template-model'
import {
  buildReplayAlertTitle,
  buildStaleAlertTitle,
  formatRecoveryIdentity,
  recoveryOwnerPeriodLabel
} from '../models/template-recovery-display'
import { createDesignerSubmitPipeline, type DesignerSubmitState } from './useTemplateDesignerSubmit'
import type { TemplateDesignerApi, TemplateDesignerMessager } from './useTemplateDesignerSubmit'

export type { TemplateDesignerApi, TemplateDesignerMessager } from './useTemplateDesignerSubmit'

/** 设计器入参（旧 props 的 composable 面） */
export interface TemplateDesignerInput {
  /** 弹窗可见性 */
  visible: boolean
  /** 编辑的模板根 id */
  templateId?: string | number | null
  /** 复制的来源模板根 id */
  copyFromId?: string | number | null
  /** 页面当前周期（preset 模式可为 null） */
  period?: TemplatePeriodRef | null
  /** 复制源详情 GET 的范围（独立于目标周期） */
  copySourcePeriod?: TemplatePeriodRef | null
  /** 授权发现周期（复制目标来源） */
  discoverablePeriods?: Array<{ periodType: string; periodKey: string; configWritable?: boolean }>
  /** 预设模式 */
  presetMode?: boolean
  presetId?: string | number | null
  presetCopyFromId?: string | number | null
}

/** 注入选项 */
export interface UseTemplateDesignerOptions {
  api: TemplateDesignerApi
  message?: TemplateDesignerMessager
  generateIdempotencyKey?: () => string
  /** 保存成功回调（旧 $emit('saved', savedResourceId, command.targetPeriod)） */
  onSaved?: (
    savedResourceId: string | number | null,
    targetPeriod: TemplatePeriodRef | null
  ) => void
}

/** useTemplateDesigner 返回面 */
export interface UseTemplateDesignerReturn {
  /** 当前输入（页面每轮打开时整体替换） */
  input: Ref<TemplateDesignerInput>
  /** 名称 */
  name: Ref<string>
  /** 结构化 KPI 配置 */
  structure: Ref<{ kpiRows: Array<{ name: string; weight: string; standard: string }> }>
  /** 生成文档（每次结构变更产生新引用，触发预览层 setFormJson） */
  document: Ref<unknown>
  /** 加载中 */
  loading: Ref<boolean>
  /** 提交中 */
  submitting: Ref<boolean>
  /** 文档/设计错误（旧 designerLoadError） */
  loadError: Ref<string | null>
  /** 结构自检失败文案（保存前即时反馈） */
  structureError: Ref<string | null>
  /** 未知结果冻结命令（旧 replayPending） */
  replayPending: Ref<TemplateDesignerCommand | null>
  /** stale 恢复中（旧 stalePending） */
  stalePending: Ref<boolean>
  /** stale 详情已重读成功（旧 staleReady） */
  staleReady: Ref<boolean>
  /** 用户已勾选确认重新保存（旧 staleConfirmed） */
  staleConfirmed: Ref<boolean>
  /** stale 命令所有者（旧 staleCommand：模式/资源 id/周期/名称与完整提交文档） */
  staleCommand: Ref<TemplateDesignerCommand | null>
  /** stale 刷新中（旧 staleRefreshing） */
  staleRefreshing: Ref<boolean>
  /** stale 刷新错误（旧 staleLoadError） */
  staleLoadError: Ref<string | null>
  /** 新权威 rootVersion（旧 staleNewRootVersion） */
  staleNewRootVersion: Ref<number | null>
  /** 新权威状态（旧 staleNewStatus） */
  staleNewStatus: Ref<string | null>
  /** 恢复告警标题（旧 staleAlertTitle / replayAlertTitle） */
  staleAlertTitle: Ref<string>
  replayAlertTitle: Ref<string>
  /** 恢复身份文案（旧 recoveryIdentityText） */
  recoveryIdentityText: Ref<string>
  /** 恢复态只读周期标签（旧 displayedPeriodLabel；无恢复所有者时为空串） */
  recoveryPeriodLabel: Ref<string>
  /** 复制目标周期选择值 */
  targetPeriodValue: Ref<string>
  /** 提交按钮文案（旧 submitLabel） */
  submitLabel: Ref<string>
  /** 弹窗标题（旧 modalTitle） */
  modalTitle: Ref<string>
  /** 是否复制模式 */
  isCopy: Ref<boolean>
  /** 可写目标周期（旧 writableTargetPeriods） */
  writableTargetPeriods: Ref<Array<{ periodType: string; periodKey: string }>>
  /** 名称输入是否禁用（恢复态只读） */
  nameDisabled: Ref<boolean>
  /** 结构编辑是否被恢复态遮罩罩住 */
  editorMasked: Ref<boolean>
  /** 初始化（旧 initForm；visible 变 true 时调用） */
  init(input: TemplateDesignerInput): void
  /** 结构化编辑入口 */
  setStructure(structure: {
    kpiRows: Array<{ name: string; weight: string; standard: string }>
  }): void
  /** 从权威/来源文档反解析进结构化编辑态 */
  loadDocument(documentJson: unknown): void
  /** 提交（旧 handleSubmit） */
  submit(): Promise<void>
  /** 重新读取最新状态（旧 refreshStaleDetail） */
  refreshStaleDetail(): Promise<void>
  /** 放弃恢复（旧 abandonStaleRecovery） */
  abandonStaleRecovery(): void
}

export function useTemplateDesigner(
  options: UseTemplateDesignerOptions
): UseTemplateDesignerReturn {
  const messager = options.message || (ElMessage as unknown as TemplateDesignerMessager)
  const generateKey = options.generateIdempotencyKey || generateIdempotencyKey

  const input = ref<TemplateDesignerInput>({ visible: false })
  const name = ref('')
  const structure = ref<{ kpiRows: Array<{ name: string; weight: string; standard: string }> }>({
    kpiRows: []
  })
  const document = ref<unknown>(null)
  const loading = ref(false)
  const submitting = ref(false)
  const loadError = ref<string | null>(null)
  const structureError = ref<string | null>(null)

  const replayPending = ref<TemplateDesignerCommand | null>(null)
  const stalePending = ref(false)
  const staleReady = ref(false)
  const staleConfirmed = ref(false)
  const staleRefreshing = ref(false)
  const staleLoadError = ref<string | null>(null)
  const staleNewRootVersion = ref<number | null>(null)
  const staleNewStatus = ref<string | null>(null)
  /** stale 命令所有者（旧 staleCommand）：模式/资源 id/周期/名称与完整提交文档 */
  const staleCommand = ref<TemplateDesignerCommand | null>(null)
  const staleTemplateId = ref<string | number | null>(null)
  const stalePeriod = ref<TemplatePeriodRef | null>(null)
  /** stale 刷新得到的新 rootVersion（仅所有者绑定，旧 refreshedRootVersion） */
  let refreshedRootVersion: number | null = null

  const targetPeriodValue = ref('')

  /** 单调请求身份（旧 loadSeq；stale 刷新序号随 staleRefreshSeq ref 传入提交管道） */
  let loadSeq = 0
  /** stale 刷新单调序号（旧 staleRefreshSeq；ref 形态供提交管道读写） */
  const staleRefreshSeq = ref(0)

  const isCopy = computed(() => activeOperation(input.value) === 'copy')
  const writableTargetPeriods = computed(() =>
    (input.value.discoverablePeriods || []).filter((p) => p.configWritable === true)
  )

  const operation = computed(() => activeOperation(input.value))
  const modalTitle = computed(() => {
    if (replayPending.value) return titleByOperation(replayPending.value.operation)
    if (stalePending.value && staleCommand.value) {
      return titleByOperation(staleCommand.value.operation)
    }
    return titleByOperation(operation.value)
  })
  const submitLabel = computed(() => {
    if (replayPending.value) return '重试提交'
    if (stalePending.value) return '确认重新保存'
    return operation.value === 'edit' || operation.value === 'preset-edit' ? '保存' : '创建'
  })
  const nameDisabled = computed(() => Boolean(replayPending.value) || stalePending.value)
  const editorMasked = computed(() => Boolean(replayPending.value) || stalePending.value)

  const recoveryIdentityText = computed(() =>
    formatRecoveryIdentity(replayPending.value || staleCommand.value)
  )
  /** 恢复态只读周期标签（旧 displayedPeriodLabel 的所有者口径，见 recovery-display） */
  const recoveryPeriodLabel = computed(() =>
    recoveryOwnerPeriodLabel(replayPending.value || staleCommand.value)
  )
  const staleAlertTitle = computed(() =>
    buildStaleAlertTitle(
      recoveryIdentityText.value,
      staleReady.value,
      staleNewRootVersion.value,
      staleNewStatus.value
    )
  )
  const replayAlertTitle = computed(() => buildReplayAlertTitle(recoveryIdentityText.value))

  /** 同步结构化配置 → 文档（旧 setDesignerDocument 的新实现等价） */
  function applyStructure(next: {
    kpiRows: Array<{ name: string; weight: string; standard: string }>
  }): void {
    if (next.kpiRows.length < 1) {
      // 后端 4n+14 要求 n≥1：空配置不生成文档，只保留自检失败态
      structure.value = { kpiRows: [] }
      document.value = null
      structureError.value = '至少需要 1 条 KPI 指标行（后端 4n+14 要求 n≥1）'
      return
    }
    structure.value = next
    document.value = buildKpiAdjustmentDocument(next)
    structureError.value = firstKpiStructureViolationMessage(document.value)
  }

  /** 从权威文档反解析进结构化编辑态 */
  function loadDocumentIntoStructure(documentJson: unknown): void {
    try {
      const parsed = parseKpiAdjustmentStructure(documentJson)
      structure.value = parsed
      document.value = documentJson
      structureError.value = firstKpiStructureViolationMessage(documentJson)
      loadError.value = null
    } catch (error) {
      loadError.value = (error instanceof Error && error.message) || '模板文档不是可渲染的表单结构'
      structure.value = { kpiRows: [] }
      document.value = null
      structureError.value = null
    }
  }

  /** 新初始化清场（旧 resetForFreshInit :659-686） */
  function resetForFreshInit(): void {
    loadSeq += 1
    loading.value = true
    loadError.value = null
    structureError.value = null
    // B5：结构化配置与文档同步清空。旧实现不复位这两项，权威详情 GET resolve
    // 前表格停留上一次会话的行，且此刻任一次 onEdit 都会把陈旧行生成的新文档
    // 整份覆盖刚载入的权威文档（丢 id/绑定名）；清空后提交期被
    // 「模板文档为空」拦截，与旧空画布口径一致。
    structure.value = { kpiRows: [] }
    document.value = null
    replayPending.value = null
    stalePending.value = false
    staleReady.value = false
    staleConfirmed.value = false
    staleRefreshing.value = false
    staleNewRootVersion.value = null
    staleNewStatus.value = null
    staleLoadError.value = null
    staleCommand.value = null
    staleTemplateId.value = null
    stalePeriod.value = null
    refreshedRootVersion = null
    staleRefreshSeq.value += 1
    name.value = ''
    targetPeriodValue.value = ''
  }

  /** 初始化（旧 initForm :564-653） */
  function init(next: TemplateDesignerInput): void {
    input.value = next
    if (!next.visible) return
    if (replayPending.value) {
      // 未决命令跨关闭/取消/重开存活：只进入恢复态，绝不铸造新命令
      loading.value = false
      loadError.value = null
      name.value = replayPending.value.name
      loadDocumentIntoStructure(getCommandDocument(replayPending.value))
      return
    }
    if (stalePending.value && staleCommand.value) {
      // stale 恢复跨关闭/重开存活：只进入原所有者的恢复态
      loading.value = false
      loadError.value = null
      staleRefreshing.value = false
      name.value = staleCommand.value.name
      loadDocumentIntoStructure(getCommandDocument(staleCommand.value))
      return
    }
    resetForFreshInit()
    const seq = loadSeq
    if (next.presetMode) {
      initPresetDocument(seq)
      return
    }
    if (isCopy.value) {
      targetPeriodValue.value = resolveCopyTargetPeriodValue(
        next.period,
        writableTargetPeriods.value
      )
    } else {
      targetPeriodValue.value = ''
    }
    if (operation.value === 'edit' || operation.value === 'copy') {
      const sourceId = operation.value === 'edit' ? next.templateId : next.copyFromId
      const sourcePeriod =
        operation.value === 'copy' && next.copySourcePeriod ? next.copySourcePeriod : next.period
      if (sourceId == null || !sourcePeriod) {
        loading.value = false
        loadError.value = '模板加载失败，请重试'
        return
      }
      options.api
        .getTemplate(sourceId, {
          periodType: sourcePeriod.periodType,
          periodKey: sourcePeriod.periodKey
        })
        .then((data) => {
          if (loadSeq !== seq || stalePending.value || replayPending.value) return
          name.value =
            operation.value === 'copy' ? (data.name || '') + COPY_SUFFIX : data.name || ''
          if (operation.value === 'edit') currentRootVersion = data.rootVersion ?? null
          loading.value = false
          // 编辑/复制从权威完整文档开始
          loadDocumentIntoStructure(data.templateDocument)
        })
        .catch(() => {
          if (loadSeq !== seq || stalePending.value || replayPending.value) return
          loading.value = false
          loadError.value = '模板加载失败，请重试'
        })
      return
    }
    // 新建从提交上去标识化的 KPI_ADJUSTMENT_V1 结构外壳开始
    name.value = ''
    loading.value = false
    currentRootVersion = null
    applyStructure(parseKpiAdjustmentStructure(createScaffoldDocument()))
  }

  /** 当前编辑的权威 rootVersion（edit/preset-edit 时用作 expectedVersion） */
  let currentRootVersion: number | null = null

  /** 预设初始化（旧 initPresetDocument :692-719） */
  function initPresetDocument(seq: number): void {
    const current = input.value
    if (operation.value === 'preset-edit' || operation.value === 'preset-copy') {
      const sourceId =
        operation.value === 'preset-edit' ? current.presetId : current.presetCopyFromId
      if (sourceId == null) {
        loading.value = false
        loadError.value = '标准母版加载失败，请重试'
        return
      }
      options.api
        .getTemplatePreset(sourceId)
        .then((data) => {
          if (loadSeq !== seq || stalePending.value || replayPending.value) return
          name.value =
            operation.value === 'preset-copy' ? (data.name || '') + COPY_SUFFIX : data.name || ''
          if (operation.value === 'preset-edit') currentRootVersion = data.rootVersion ?? null
          loading.value = false
          loadDocumentIntoStructure(data.templateDocument)
        })
        .catch(() => {
          if (loadSeq !== seq || stalePending.value || replayPending.value) return
          loading.value = false
          loadError.value = '标准母版加载失败，请重试'
        })
      return
    }
    // 预设新建从同一 KPI_ADJUSTMENT_V1 外壳开始
    name.value = ''
    loading.value = false
    currentRootVersion = null
    applyStructure(parseKpiAdjustmentStructure(createScaffoldDocument()))
  }

  /** 结构化编辑入口 */
  function setStructure(next: {
    kpiRows: Array<{ name: string; weight: string; standard: string }>
  }): void {
    if (editorMasked.value) return
    applyStructure(next)
  }

  /** 从权威/来源文档反解析进结构化编辑态（返回面暴露，供来源注入调用） */
  function loadDocument(documentJson: unknown): void {
    if (editorMasked.value) return
    loadDocumentIntoStructure(documentJson)
  }

  /* ------------------------ 提交管道与恢复态（拆出文件，D18 行数门禁） ------------------------ */
  const submitPipeline = createDesignerSubmitPipeline({
    state: {
      name,
      document,
      input: input as unknown as DesignerSubmitState['input'],
      targetPeriodValue,
      submitting,
      loading,
      isCopy,
      writableTargetPeriods,
      operation: operation as unknown as Ref<string>,
      replayPending,
      stalePending,
      staleReady,
      staleConfirmed,
      staleCommand,
      staleRefreshSeq,
      staleRefreshing,
      staleLoadError,
      staleNewRootVersion,
      staleNewStatus,
      staleTemplateId,
      stalePeriod,
      refreshedRootVersion: () => refreshedRootVersion,
      setRefreshedRootVersion: (value) => {
        refreshedRootVersion = value
      },
      currentRootVersion: () => currentRootVersion,
      setCurrentRootVersion: (value) => {
        currentRootVersion = value
      },
      loadDocumentIntoStructure,
      staleAlertTitle
    },
    api: {
      createTemplate: options.api.createTemplate,
      updateTemplate: options.api.updateTemplate,
      createTemplatePreset: options.api.createTemplatePreset,
      updateTemplatePreset: options.api.updateTemplatePreset,
      getTemplate: options.api.getTemplate,
      getTemplatePreset: options.api.getTemplatePreset
    },
    message: messager,
    generateKey,
    onSaved: options.onSaved
  })

  return {
    input,
    name,
    structure,
    document,
    loading,
    submitting,
    loadError,
    structureError,
    replayPending,
    stalePending,
    staleReady,
    staleConfirmed,
    staleCommand,
    staleRefreshing,
    staleLoadError,
    staleNewRootVersion,
    staleNewStatus,
    staleAlertTitle,
    replayAlertTitle,
    recoveryIdentityText,
    recoveryPeriodLabel,
    targetPeriodValue,
    submitLabel,
    modalTitle,
    isCopy,
    writableTargetPeriods,
    nameDisabled,
    editorMasked,
    init,
    setStructure,
    loadDocument,
    submit: submitPipeline.submit,
    refreshStaleDetail: submitPipeline.refreshStaleDetail,
    abandonStaleRecovery: submitPipeline.abandonStaleRecovery
  }
}

/**
 * 把一份消毒后的来源文档注入结构化编辑态（旧 setDesignerDocument 的来源注入尾部）。
 */
export function injectDocumentIntoDesigner(
  designer: UseTemplateDesignerReturn,
  documentJson: unknown
): void {
  designer.loadDocument(documentJson)
}
