/**
 * 模板设计器初始化清场与文档加载编排（T-0041）
 *
 * 自 `useTemplateDesigner.ts` 伴生拆出（参照 `useTemplateDesignerSubmit.ts` 模式，
 * 满足 D18 单文件 ≤400 有效行门禁），承接旧 `TemplateEditor.vue` 的
 * `resetForFreshInit`（:659-686）、`initForm`（:564-653）、`initPresetDocument`
 * （:692-719）以及结构化配置 ⇄ VForm 文档双向同步（`applyStructure` /
 * `loadDocumentIntoStructure`）。
 *
 * 行为要点：loadSeq 单调序号防乱序；未决冻结命令与 stale 恢复跨关闭/重开存活；
 * 新初始化立即清空结构化配置与文档，防止陈旧行在详情 GET resolve 前覆盖文档。
 */
import type { ComputedRef, Ref } from 'vue'
import type { TemplatePeriodRef } from '@/api/performance-v2-settings'
import type { VFormDocument } from '@/flow/dynamic-form'
import {
  buildKpiAdjustmentDocument,
  createScaffoldDocument,
  firstKpiStructureViolationMessage,
  parseKpiAdjustmentStructure
} from '../models/kpi-adjustment-structure'
import { getCommandDocument } from '../models/template-model'
import { isPresentValue } from '../models/valueGuards'
import {
  COPY_SUFFIX,
  resolveCopyTargetPeriodValue,
  type TemplateCommandOperation,
  type TemplateDesignerCommand
} from './templateDesignerCommands'
import type { TemplateDesignerApi } from './useTemplateDesignerSubmit'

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

/** 初始化编排所需的状态面（由 useTemplateDesigner 提供） */
export interface DesignerInitState {
  input: Ref<TemplateDesignerInput>
  name: Ref<string>
  structure: Ref<{ kpiRows: Array<{ name: string; weight: string; standard: string }> }>
  document: Ref<VFormDocument | null>
  loading: Ref<boolean>
  loadError: Ref<string | null>
  structureError: Ref<string | null>
  targetPeriodValue: Ref<string>
  isCopy: ComputedRef<boolean> | Ref<boolean>
  writableTargetPeriods:
    | ComputedRef<Array<{ periodType: string; periodKey: string }>>
    | Ref<Array<{ periodType: string; periodKey: string }>>
  operation: ComputedRef<TemplateCommandOperation> | Ref<TemplateCommandOperation>
  replayPending: Ref<TemplateDesignerCommand | null>
  stalePending: Ref<boolean>
  staleReady: Ref<boolean>
  staleConfirmed: Ref<boolean>
  staleRefreshing: Ref<boolean>
  staleNewRootVersion: Ref<number | null>
  staleNewStatus: Ref<string | null>
  staleLoadError: Ref<string | null>
  staleCommand: Ref<TemplateDesignerCommand | null>
  staleTemplateId: Ref<string | number | null>
  stalePeriod: Ref<TemplatePeriodRef | null>
  staleRefreshSeq: { value: number }
  setRefreshedRootVersion: (value: number | null) => void
  setCurrentRootVersion: (value: number | null) => void
}

/** 初始化编排依赖 */
export interface DesignerInitDeps {
  state: DesignerInitState
  api: {
    getTemplate: TemplateDesignerApi['getTemplate']
    getTemplatePreset: TemplateDesignerApi['getTemplatePreset']
  }
}

/** 创建设计器初始化编排器（返回 applyStructure / loadDocumentIntoStructure / resetForFreshInit / initPresetDocument / init） */
export function createDesignerInitializer(deps: DesignerInitDeps): {
  applyStructure: (next: {
    kpiRows: Array<{ name: string; weight: string; standard: string }>
  }) => void
  loadDocumentIntoStructure: (documentJson: unknown) => void
  resetForFreshInit: () => void
  initPresetDocument: (seq: number) => void
  init: (next: TemplateDesignerInput) => void
} {
  const { state, api } = deps

  /** 单调请求身份（旧 loadSeq） */
  let loadSeq = 0

  /** 同步结构化配置 → 文档（旧 setDesignerDocument 的新实现等价） */
  function applyStructure(next: {
    kpiRows: Array<{ name: string; weight: string; standard: string }>
  }): void {
    if (next.kpiRows.length < 1) {
      // 后端 4n+14 要求 n≥1：空配置不生成文档，只保留自检失败态
      state.structure.value = { kpiRows: [] }
      state.document.value = null
      state.structureError.value = '至少需要 1 条 KPI 指标行（后端 4n+14 要求 n≥1）'
      return
    }
    state.structure.value = next
    state.document.value = buildKpiAdjustmentDocument(next)
    state.structureError.value = firstKpiStructureViolationMessage(state.document.value)
  }

  /** 从权威文档反解析进结构化编辑态 */
  function loadDocumentIntoStructure(documentJson: unknown): void {
    try {
      const parsed = parseKpiAdjustmentStructure(documentJson)
      state.structure.value = parsed
      state.document.value = documentJson as VFormDocument
      state.structureError.value = firstKpiStructureViolationMessage(documentJson)
      state.loadError.value = null
    } catch (error) {
      state.loadError.value =
        (error instanceof Error && error.message) || '模板文档不是可渲染的表单结构'
      state.structure.value = { kpiRows: [] }
      state.document.value = null
      state.structureError.value = null
    }
  }

  /** 新初始化清场（旧 resetForFreshInit :659-686） */
  function resetForFreshInit(): void {
    loadSeq += 1
    state.loading.value = true
    state.loadError.value = null
    state.structureError.value = null
    // B5：结构化配置与文档同步清空。旧实现不复位这两项，权威详情 GET resolve
    // 前表格停留上一次会话的行，且此刻任一次 onEdit 都会把陈旧行生成的新文档
    // 整份覆盖刚载入的权威文档（丢 id/绑定名）；清空后提交期被
    // 「模板文档为空」拦截，与旧空画布口径一致。
    state.structure.value = { kpiRows: [] }
    state.document.value = null
    state.setCurrentRootVersion(null)
    state.replayPending.value = null
    state.stalePending.value = false
    state.staleReady.value = false
    state.staleConfirmed.value = false
    state.staleRefreshing.value = false
    state.staleNewRootVersion.value = null
    state.staleNewStatus.value = null
    state.staleLoadError.value = null
    state.staleCommand.value = null
    state.staleTemplateId.value = null
    state.stalePeriod.value = null
    state.setRefreshedRootVersion(null)
    state.staleRefreshSeq.value += 1
    state.name.value = ''
    state.targetPeriodValue.value = ''
  }

  /** 预设初始化（旧 initPresetDocument :692-719） */
  function initPresetDocument(seq: number): void {
    const current = state.input.value
    if (state.operation.value === 'preset-edit' || state.operation.value === 'preset-copy') {
      const sourceId =
        state.operation.value === 'preset-edit' ? current.presetId : current.presetCopyFromId
      if (!isPresentValue(sourceId)) {
        state.loading.value = false
        state.loadError.value = '标准母版加载失败，请重试'
        return
      }
      api
        .getTemplatePreset(sourceId)
        .then((data) => {
          if (loadSeq !== seq || state.stalePending.value || state.replayPending.value) return
          state.name.value =
            state.operation.value === 'preset-copy'
              ? (data.name || '') + COPY_SUFFIX
              : data.name || ''
          if (state.operation.value === 'preset-edit') {
            state.setCurrentRootVersion(
              typeof data.rootVersion === 'number' && Number.isFinite(data.rootVersion)
                ? data.rootVersion
                : null
            )
          }
          state.loading.value = false
          loadDocumentIntoStructure(data.templateDocument)
        })
        .catch(() => {
          if (loadSeq !== seq || state.stalePending.value || state.replayPending.value) return
          state.loading.value = false
          state.loadError.value = '标准母版加载失败，请重试'
        })
      return
    }
    // 预设新建从同一 KPI_ADJUSTMENT_V1 外壳开始
    state.name.value = ''
    state.loading.value = false
    state.setCurrentRootVersion(null)
    applyStructure(parseKpiAdjustmentStructure(createScaffoldDocument()))
  }

  /** 初始化（旧 initForm :564-653） */
  function init(next: TemplateDesignerInput): void {
    state.input.value = next
    if (!next.visible) return
    if (state.replayPending.value) {
      // 未决命令跨关闭/取消/重开存活：只进入恢复态，绝不铸造新命令
      state.loading.value = false
      state.loadError.value = null
      state.name.value = state.replayPending.value.name
      loadDocumentIntoStructure(getCommandDocument(state.replayPending.value))
      return
    }
    if (state.stalePending.value && state.staleCommand.value) {
      // stale 恢复跨关闭/重开存活：只进入原所有者的恢复态
      state.loading.value = false
      state.loadError.value = null
      state.staleRefreshing.value = false
      state.name.value = state.staleCommand.value.name
      loadDocumentIntoStructure(getCommandDocument(state.staleCommand.value))
      return
    }
    resetForFreshInit()
    const seq = loadSeq
    if (next.presetMode) {
      initPresetDocument(seq)
      return
    }
    if (state.isCopy.value) {
      state.targetPeriodValue.value = resolveCopyTargetPeriodValue(
        next.period,
        state.writableTargetPeriods.value
      )
    } else {
      state.targetPeriodValue.value = ''
    }
    if (state.operation.value === 'edit' || state.operation.value === 'copy') {
      const sourceId = state.operation.value === 'edit' ? next.templateId : next.copyFromId
      const sourcePeriod =
        state.operation.value === 'copy' && next.copySourcePeriod
          ? next.copySourcePeriod
          : next.period
      if (!isPresentValue(sourceId) || !sourcePeriod) {
        state.loading.value = false
        state.loadError.value = '模板加载失败，请重试'
        return
      }
      api
        .getTemplate(sourceId, {
          periodType: sourcePeriod.periodType,
          periodKey: sourcePeriod.periodKey
        })
        .then((data) => {
          if (loadSeq !== seq || state.stalePending.value || state.replayPending.value) return
          state.name.value =
            state.operation.value === 'copy' ? (data.name || '') + COPY_SUFFIX : data.name || ''
          if (state.operation.value === 'edit') {
            state.setCurrentRootVersion(
              typeof data.rootVersion === 'number' && Number.isFinite(data.rootVersion)
                ? data.rootVersion
                : null
            )
          }
          state.loading.value = false
          // 编辑/复制从权威完整文档开始
          loadDocumentIntoStructure(data.templateDocument)
        })
        .catch(() => {
          if (loadSeq !== seq || state.stalePending.value || state.replayPending.value) return
          state.loading.value = false
          state.loadError.value = '模板加载失败，请重试'
        })
      return
    }
    // 新建从提交上去标识化的 KPI_ADJUSTMENT_V1 结构外壳开始
    state.name.value = ''
    state.loading.value = false
    state.setCurrentRootVersion(null)
    applyStructure(parseKpiAdjustmentStructure(createScaffoldDocument()))
  }

  return {
    applyStructure,
    loadDocumentIntoStructure,
    resetForFreshInit,
    initPresetDocument,
    init
  }
}
