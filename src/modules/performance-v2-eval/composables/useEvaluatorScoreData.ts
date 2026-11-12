/**
 * 考核人评分页面数据装配（T-0039）——详情双读/渲染器联动/dirty 基线
 *
 * 对应旧 `EvaluatorScore.vue` methods（基准 76d3468578c79a71bf2c14c58f364049fc76109a：
 * openAssignment/loadTarget/applyTargetEnvelopes/finishApplyingForm/
 * handleFormChange/projectLiveTotals 等，语义零改动）；任务目录刷新在
 * useEvaluatorScoreAssignments.ts。
 *
 * 双 nextTick 基线（旧 PR#136 承接，不回退）：editableSignature（仅考核人
 * 可编辑键 + 页面备注）在投影 flush 后采集 clean 基线再放开 applyingForm；
 * 此后 dirty = 签名比较（syncDirtyFromBaseline）。
 */
import { nextTick, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getEvaluatorForm, getScore } from '@/api/performance-v2-eval'
import {
  applyTotalPatch,
  isPermissionError,
  pageErrorText,
  pinnedHandlingPeriod,
  projectDocumentTotals,
  reasonOf,
  writeDocumentTotals
} from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import {
  buildFormData,
  collectEvaluatorScoreKeys,
  editableSignature,
  isEvaluatorEditableBinding,
  mergeSelfReference,
  parseSnapshotDocument,
  prepareRuntimeDocument
} from './evaluatorScoreDocument'
import { EVALUATOR_SCORE_ERROR_TEXTS } from './evaluatorScoreTexts'
import type { EvaluatorScoreState } from './evaluatorScoreState'
import type { EvaluatorScoreComputeds } from './useEvaluatorScoreComputed'

/** 渲染器弱契约（VFormJsonRenderer expose 面，防御式访问同旧页） */
export interface RendererLike {
  setFormJson?(json: unknown): void
  setFormData?(data: Record<string, unknown> | null | undefined): void
  getFormData?(needValidation: boolean): unknown
  setFieldValue?(name: string, value: unknown): void
  getWidgetRef?(name: string): unknown
}

/** 数据装配入参 */
export interface EvaluatorScoreDataOptions {
  state: EvaluatorScoreState
  computeds: EvaluatorScoreComputeds
  periodDiscovery: PeriodDiscoveryState
  /** 渲染器实例取值器（视图经 page.rendererRef 注入） */
  getRenderer: () => RendererLike | null
  /** 重置详情面（旧 resetTargetSurface，装配层提供） */
  resetTargetSurface: () => void
}

/** 数据装配返回面（旧 methods 的打开/详情/渲染/dirty 子集） */
export interface EvaluatorScoreDataApi {
  openAssignment(item: { staffId?: unknown } | null): Promise<unknown>
  loadTarget(): Promise<unknown>
  markDirty(): void
  captureCleanEditable(): void
  syncDirtyFromBaseline(): void
  handleFormChange(
    fieldName: string,
    newValue: unknown,
    oldValue: unknown,
    formModel: unknown
  ): void
  projectLiveTotals(): void
  collectWorkingFormData(): Record<string, unknown>
}

export function useEvaluatorScoreData(options: EvaluatorScoreDataOptions): EvaluatorScoreDataApi {
  const state = options.state
  const computeds = options.computeds
  const periodDiscovery = options.periodDiscovery
  const getRenderer = options.getRenderer
  const resetTargetSurface = options.resetTargetSurface

  /** 旧 markDirty（:1062-1064） */
  function markDirty(): void {
    syncDirtyFromBaseline()
  }

  /** 旧 captureCleanEditable（:1065-1067） */
  function captureCleanEditable(): void {
    state.cleanEditableSignature.value = editableSignature(
      state.formData.value,
      state.snapshotDocument.value,
      state.remark.value
    )
  }

  /**
   * dirty 表示考核人改了分数、说明或页面备注；总分行投影与渲染器同值
   * 回显不算编辑（旧 :1073-1078）。
   */
  function syncDirtyFromBaseline(): void {
    if (state.applyingForm.value || state.detailLoading.value || !state.score.value) return
    const next = editableSignature(
      state.formData.value,
      state.snapshotDocument.value,
      state.remark.value
    )
    state.dirty.value = next !== state.cleanEditableSignature.value
  }

  // 旧 watch（:668-678）：formData 深度 + remark 变化时同步 dirty
  watch(
    state.formData,
    function () {
      syncDirtyFromBaseline()
    },
    { deep: true }
  )
  watch(state.remark, function () {
    syncDirtyFromBaseline()
  })

  /** 打开一名员工（旧 openAssignment :1185-1197）：unknownCommand 时警告阻止 */
  function openAssignment(item: { staffId?: unknown } | null): Promise<unknown> {
    if (!item || typeof item.staffId !== 'number') return Promise.resolve()
    if (state.unknownCommand.value) {
      ElMessage.warning('存在结果未知的操作，请先重试')
      return Promise.resolve()
    }
    const staffId = item.staffId
    state.scoreViewOpen.value = true
    state.selectedStaffId.value = staffId
    resetTargetSurface()
    return loadTarget()
  }

  /** 双读详情（旧 loadTarget :1211-1262）：两读独立 settle，form 失败即整体失败 */
  function loadTarget(): Promise<unknown> {
    const period = pinnedHandlingPeriod(periodDiscovery)
    if (!period || state.selectedStaffId.value == null) return Promise.resolve()
    const seq = state.detailRequestSeq.value + 1
    state.detailRequestSeq.value = seq
    const staffId = state.selectedStaffId.value
    state.detailLoading.value = true
    state.detailError.value = null
    state.detailErrorCode.value = null
    return Promise.all([
      getEvaluatorForm(staffId, period).then(
        function (envelope) {
          return { ok: true as const, envelope: envelope }
        },
        function (error: unknown) {
          return { ok: false as const, error: error }
        }
      ),
      getScore(staffId, period).then(
        function (envelope) {
          return { ok: true as const, envelope: envelope }
        },
        function (error: unknown) {
          return { ok: false as const, error: error }
        }
      )
    ]).then(function (results) {
      const formResult = results[0]
      const scoreResult = results[1]
      if (seq !== state.detailRequestSeq.value) return undefined
      state.detailLoading.value = false
      if (!formResult.ok) {
        applyTargetFailure(formResult.error)
        return undefined
      }
      if (!scoreResult.ok) {
        // 员工尚未提交自评（PERF_SCORE_NOT_VISIBLE）：表单投影仍渲染员工
        // 上下文，页面展示业务态而非错误。
        if (reasonOf(scoreResult.error) === 'PERF_SCORE_NOT_VISIBLE') {
          state.scoreUnavailable.value = true
          applyTargetEnvelopes(formResult.envelope, null)
          return undefined
        }
        applyTargetFailure(scoreResult.error)
        return undefined
      }
      state.scoreUnavailable.value = false
      applyTargetEnvelopes(formResult.envelope, scoreResult.envelope)
      return undefined
    })
  }

  /** 详情读取失败（旧 applyTargetFailure :1263-1278） */
  function applyTargetFailure(error: unknown): void {
    state.evaluatorForm.value = null
    state.score.value = null
    state.scoreUnavailable.value = false
    state.renderReady.value = false
    state.detailErrorCode.value = reasonOf(error)
    if (reasonOf(error) === 'PERF_NOT_ASSIGNED_EVALUATOR') {
      state.detailError.value = '您当前没有该员工的评分任务'
      return
    }
    if (isPermissionError(error)) {
      state.detailError.value = '无权限读取该员工的评分信息'
      return
    }
    state.detailError.value = pageErrorText(
      error,
      EVALUATOR_SCORE_ERROR_TEXTS,
      '加载评分详情失败，请重试'
    )
  }

  /** templateSnapshot.document 读取 */
  function readTemplateDocument(record: Record<string, unknown>): unknown {
    const snapshot = record.templateSnapshot as { document?: unknown } | null | undefined
    return (snapshot && snapshot.document) || null
  }

  /** templateSnapshot 引用读取 */
  function readTemplateSnapshot(record: Record<string, unknown>): unknown {
    return record.templateSnapshot || null
  }

  /** 双 envelope 落地（旧 applyTargetEnvelopes :1279-1328），含模板校验失败诊断 */
  function applyTargetEnvelopes(formEnvelope: unknown, scoreEnvelope: unknown): void {
    const formDataEnvelope = (formEnvelope as Record<string, unknown> | null) || {}
    const scoreData = (scoreEnvelope as Record<string, unknown> | null) || {}
    const documentJson = parseSnapshotDocument(
      readTemplateDocument(scoreData) || readTemplateDocument(formDataEnvelope)
    )
    state.applyingForm.value = true
    state.serverValidationDetails.value = []
    state.evaluatorForm.value = formDataEnvelope as EvaluatorScoreState['evaluatorForm']['value']
    // null score envelope（员工未提交自评）保持评分面诚实缺席而非半填充对象。
    state.score.value = scoreEnvelope ? (scoreData as EvaluatorScoreState['score']['value']) : null
    state.templateSnapshot.value =
      readTemplateSnapshot(scoreData) || readTemplateSnapshot(formDataEnvelope) || null
    state.snapshotDocument.value = documentJson
    const draft = scoreData.currentDraft as { remark?: unknown } | null | undefined
    state.remark.value = draft && draft.remark != null ? String(draft.remark) : ''
    state.formData.value = mergeSelfReference(
      buildFormData(draft as never),
      formDataEnvelope.selfContent as never,
      formDataEnvelope.selfReferenceScore
    )
    if (!documentJson) {
      state.renderReady.value = false
      state.renderFormJson.value = null
      state.detailError.value = '考核表无法显示'
      state.detailErrorCode.value = 'PERF_TEMPLATE_VALIDATION_FAILED'
      state.dirty.value = false
      finishApplyingForm()
      return
    }
    try {
      state.renderFormJson.value = prepareRuntimeDocument(documentJson, computeds.readOnly.value)
    } catch (error) {
      state.renderReady.value = false
      state.renderFormJson.value = null
      state.detailError.value =
        (error as { userMessage?: string } | null)?.userMessage || '考核表无法显示'
      state.detailErrorCode.value = 'PERF_TEMPLATE_VALIDATION_FAILED'
      state.dirty.value = false
      finishApplyingForm()
      return
    }
    state.renderReady.value = true
    state.rendererGeneration.value += 1
    bindAuthoritativeRenderer()
    captureCleanEditable()
    state.dirty.value = false
    finishApplyingForm()
  }

  /** 权威渲染器灌入（旧 bindAuthoritativeRenderer :1329-1338） */
  function bindAuthoritativeRenderer(): void {
    const renderer = getRenderer()
    if (!renderer) return
    if (typeof renderer.setFormJson === 'function' && state.renderFormJson.value) {
      renderer.setFormJson(state.renderFormJson.value)
    }
    if (typeof renderer.setFormData === 'function') {
      renderer.setFormData(state.formData.value)
    }
  }

  /**
   * 两级 $nextTick（旧 finishApplyingForm :1339-1367）：先绑定渲染器并投影
   * 合计，再于深度 watcher flush 后采集 clean 基线并放开 applyingForm；
   * 按 rendererGeneration 防过期回调。
   */
  function finishApplyingForm(): void {
    const generation = state.rendererGeneration.value
    const release = function (): void {
      if (generation !== state.rendererGeneration.value) return
      bindAuthoritativeRenderer()
      projectLiveTotals()
      // 合计投影同步替换 formData，深度 watcher 在下一 tick flush；保持
      // applyingForm 直至该 flush，再记录可编辑基线（旧两级 $nextTick）。
      void nextTick(function () {
        if (generation !== state.rendererGeneration.value) return
        captureCleanEditable()
        state.dirty.value = false
        state.applyingForm.value = false
      })
    }
    void nextTick(release)
  }

  /** 渲染器联动（旧 handleFormChange :1368-1390） */
  function handleFormChange(
    fieldName: string,
    newValue: unknown,
    oldValue: unknown,
    formModel: unknown
  ): void {
    let patched: Record<string, unknown>
    if (state.applyingForm.value || state.detailLoading.value) return
    if (
      formModel &&
      typeof formModel === 'object' &&
      typeof (formModel as { then?: unknown }).then !== 'function'
    ) {
      syncWorkingFormData(formModel as Record<string, unknown>)
      projectLiveTotals()
    } else if (isEvaluatorEditableBinding(fieldName) && newValue !== oldValue) {
      patched = Object.assign({}, state.formData.value)
      patched[fieldName] = newValue
      state.formData.value = patched
    }
    syncDirtyFromBaseline()
    // 当前分数的阻断条是即时反馈：修好后过期列表即消失；assignment 级
    // （其他员工）阻断条非 current 来源，保留至下一次权威任务刷新。
    if (
      state.submitBlockers.value.length > 0 &&
      computeds.liveScoreIssues.value.length === 0 &&
      state.submitBlockers.value.every(function (blocker) {
        return blocker.source === 'current'
      })
    ) {
      state.submitBlockers.value = []
    }
  }

  /** 同步对象浅拷贝整体回写（旧 syncWorkingFormData :1391-1396） */
  function syncWorkingFormData(formModel: Record<string, unknown>): void {
    const copy: Record<string, unknown> = {}
    Object.keys(formModel).forEach(function (key) {
      copy[key] = formModel[key]
    })
    state.formData.value = copy
  }

  /** 取值优先渲染器同步对象（旧 collectWorkingFormData :1407-1422） */
  function collectWorkingFormData(): Record<string, unknown> {
    const renderer = getRenderer()
    let rendererData: unknown
    if (renderer && typeof renderer.getFormData === 'function') {
      try {
        rendererData = renderer.getFormData(false)
      } catch {
        rendererData = null
      }
      if (
        rendererData &&
        typeof rendererData === 'object' &&
        typeof (rendererData as { then?: unknown }).then !== 'function'
      ) {
        return rendererData as Record<string, unknown>
      }
    }
    return state.formData.value || {}
  }

  /**
   * 即时预览投影进快照只读合计行（旧 projectLiveTotals :1827-1848）：仅展示，
   * 绝不进保存/提交体；持有 applyingForm 防渲染器 setValue 事件回流。
   */
  function projectLiveTotals(): void {
    if (!state.snapshotDocument.value) return
    const patch = projectDocumentTotals({
      scoreKeys: collectEvaluatorScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'evaluator_',
      formData: state.formData.value,
      documentJson: state.snapshotDocument.value
    })
    const next = applyTotalPatch(state.formData.value, patch)
    if (!next) return
    state.formData.value = next
    const ownsGuard = !state.applyingForm.value
    if (ownsGuard) state.applyingForm.value = true
    try {
      writeDocumentTotals(getRenderer() as never, patch)
    } finally {
      if (ownsGuard) state.applyingForm.value = false
    }
  }

  return {
    openAssignment: openAssignment,
    loadTarget: loadTarget,
    markDirty: markDirty,
    captureCleanEditable: captureCleanEditable,
    syncDirtyFromBaseline: syncDirtyFromBaseline,
    handleFormChange: handleFormChange,
    projectLiveTotals: projectLiveTotals,
    collectWorkingFormData: collectWorkingFormData
  }
}
