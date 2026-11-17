/**
 * 员工自评页表单文档读写 composable（T-0039）
 *
 * 对照旧 `SelfForm.vue` methods 段（:690-986）承接：表单面重置、渲染器绑定
 * 与重建、GET 套用、实时总分投影、冻结/解冻、读失败分类与竞态守卫。
 * dirty 机制按旧页保真（deep watch formData + formChange 判定 + finishApplyingForm
 * 单拍 nextTick 清 dirty），不引入其他页的签名基线方案。
 *
 * 适配点（契约零改动）：新 API 层成功路径解包 Result.data
 * （src/core/http/instance.ts:228），getSelfForm 直接回 data 载荷，以
 * applyFormEnvelope(data) 承接旧「envelope.data」读取；业务失败经
 * preservedResultOf 解 raw 后复用 performance-shared 谓词。
 */
import { nextTick, watch } from 'vue'
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  applyTotalPatch,
  isPermissionError,
  locateScoreField,
  pageErrorText,
  projectDocumentTotals,
  reasonOf,
  writeDocumentTotals
} from '@/modules/performance-shared'
import type { ScoreRendererLike } from '@/modules/performance-shared'
import { getSelfForm } from '@/api/performance-v2-eval'
import type {
  PerfFormPrimitive,
  PerfFormValueMap,
  PerfV2ComputedScore,
  PerfV2FormRow,
  PerfV2SelfContent,
  PerfV2TemplateSnapshot,
  SelfFormEnvelope
} from '@/api/performance-v2-eval'
import type { VFormDataModel } from '@/flow/dynamic-form'
import {
  buildFormData,
  classifySelfFormReadFailure,
  collectSelfScoreKeys,
  parseSnapshotDocument,
  prepareRuntimeDocument,
  preservedResultOf
} from './selfFormModel'
import { SELF_FORM_ERROR_TEXTS } from './selfFormTexts'
import type { SelfFormState } from './selfFormState'
import type { SelfFormComputeds } from './useSelfFormComputed'

/** 渲染器弱契约（与 VFormJsonRenderer expose 对应，按旧页防御式访问） */
export interface SelfFormRendererApi extends ScoreRendererLike {
  setFormJson?(json: unknown): void
  getFieldValue?(name: string): unknown
}

/** 表单文档 composable 动作集 */
export function useSelfFormDocument(
  state: SelfFormState,
  computeds: SelfFormComputeds,
  vFormRef: Ref<SelfFormRendererApi | null>
) {
  /** v-form-render 对 form-json/form-data 无旧式响应式重建语义：每次接受的
   * GET 须手动 setFormJson/setFormData（带能力探测），rendererGeneration 作
   * :key 强制重建实例（旧 :855-864）。 */
  function bindAuthoritativeRenderer(): void {
    const renderer = vFormRef.value
    if (!renderer) return
    if (typeof renderer.setFormJson === 'function' && state.renderFormJson.value) {
      renderer.setFormJson(state.renderFormJson.value)
    }
    if (typeof renderer.setFormData === 'function') {
      renderer.setFormData(state.formData.value)
    }
  }

  /** 渲染器写入期间临时置 applyingForm，回环守卫与旧 :819-824 一致 */
  function projectLiveTotals(): void {
    if (!state.snapshotDocument.value) return
    const patch = projectDocumentTotals({
      scoreKeys: collectSelfScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'self_',
      formData: state.formData.value,
      documentJson: state.snapshotDocument.value
    })
    const next = applyTotalPatch(state.formData.value, patch)
    if (!next) return
    state.formData.value = next as PerfFormValueMap
    const ownsGuard = !state.applyingForm.value
    if (ownsGuard) state.applyingForm.value = true
    try {
      writeDocumentTotals(vFormRef.value as ScoreRendererLike | null, patch)
    } finally {
      if (ownsGuard) state.applyingForm.value = false
    }
  }

  /** applyFormEnvelope 全程 applyingForm=true；nextTick 里补绑定+投影再复位并强制 dirty=false（旧 :907-922） */
  function finishApplyingForm(): void {
    void nextTick(() => {
      bindAuthoritativeRenderer()
      projectLiveTotals()
      state.dirty.value = false
      state.applyingForm.value = false
    })
  }

  /** 读 GET data 四段并重建渲染文档；解析/制备失败置「考核表无法显示」（旧 :865-906） */
  function applyFormEnvelope(data: SelfFormEnvelope): void {
    const payload = data || ({} as SelfFormEnvelope)
    const documentJson = parseSnapshotDocument(
      payload.templateSnapshot && (payload.templateSnapshot as PerfV2TemplateSnapshot).document
    )
    state.applyingForm.value = true
    state.serverValidationDetails.value = []
    state.form.value = (payload.form as PerfV2FormRow) || null
    state.templateSnapshot.value = payload.templateSnapshot || null
    state.selfContent.value = (payload.selfContent as PerfV2SelfContent) || null
    state.computedScore.value = (payload.computedScore as PerfV2ComputedScore) || null
    state.snapshotDocument.value = documentJson
    state.remark.value =
      payload.selfContent && (payload.selfContent as PerfV2SelfContent).remark != null
        ? String((payload.selfContent as PerfV2SelfContent).remark as string)
        : ''
    state.formData.value = buildFormData(state.selfContent.value, state.computedScore.value)
    state.formError.value = null
    state.formErrorCode.value = null
    if (!documentJson) {
      state.renderReady.value = false
      state.renderFormJson.value = null
      state.formError.value = '考核表无法显示'
      state.formErrorCode.value = 'PERF_TEMPLATE_VALIDATION_FAILED'
      state.dirty.value = false
      finishApplyingForm()
      return
    }
    try {
      state.renderFormJson.value = prepareRuntimeDocument(documentJson, computeds.readOnly.value)
    } catch (error) {
      state.renderReady.value = false
      state.renderFormJson.value = null
      state.formError.value = (error as { userMessage?: string })?.userMessage || '考核表无法显示'
      state.formErrorCode.value = 'PERF_TEMPLATE_VALIDATION_FAILED'
      state.dirty.value = false
      finishApplyingForm()
      return
    }
    state.renderReady.value = true
    state.rendererGeneration.value += 1
    bindAuthoritativeRenderer()
    state.dirty.value = false
    finishApplyingForm()
  }

  /** 提交成功冻结：只读重建渲染文档，不替换已填值（旧 :719-734） */
  function lockSubmittedSurface(): void {
    state.postSubmitRefreshPending.value = true
    state.dirty.value = false
    state.reviewRequired.value = false
    applyFrozenDocument()
  }

  function applyFrozenDocument(): void {
    if (!state.snapshotDocument.value) return
    state.applyingForm.value = true
    try {
      state.renderFormJson.value = prepareRuntimeDocument(state.snapshotDocument.value, true)
    } catch {
      state.applyingForm.value = false
      return
    }
    state.renderReady.value = true
    bindAuthoritativeRenderer()
    finishApplyingForm()
  }

  /** 冻结解除唯一路径：重读且 form.state==='REJECTED' 才解冻（旧 :741-774） */
  function confirmReturnedTask(): Promise<boolean> {
    const entry = state.activeEntry.value
    const period = computeds.activeTaskPeriod.value
    if (!period || !entry || entry.listKind !== 'pending' || entry.state !== 'REJECTED') {
      return Promise.resolve(false)
    }
    const seq = ++state.formRequestSeq.value
    state.formLoading.value = true
    state.formError.value = null
    state.formErrorCode.value = null
    return getSelfForm(period).then(
      (data) => {
        const form = data && data.form
        const current = computeds.activeTaskPeriod.value
        if (seq !== state.formRequestSeq.value) return false
        if (
          !current ||
          current.periodType + '|' + current.periodKey !==
            period.periodType + '|' + period.periodKey
        ) {
          return false
        }
        state.formLoading.value = false
        if (!form || form.state !== 'REJECTED') return false
        state.postSubmitRefreshPending.value = false
        applyFormEnvelope(data as SelfFormEnvelope)
        return true
      },
      (error: unknown) => {
        if (seq !== state.formRequestSeq.value) return false
        state.formLoading.value = false
        state.formError.value = pageErrorText(
          preservedResultOf(error),
          SELF_FORM_ERROR_TEXTS,
          '加载考核表失败，请重试'
        )
        state.formErrorCode.value = reasonOf(preservedResultOf(error))
        return false
      }
    )
  }

  /** 表单错误条重试：冻结期改道 confirmReturnedTask；内部重读走普通路径（旧 :932-934） */
  function loadForm(options?: { manual?: boolean }): Promise<unknown> {
    if (state.postSubmitRefreshPending.value && options && options.manual) {
      return confirmReturnedTask()
    }
    const period = computeds.activeTaskPeriod.value
    if (!period) return Promise.resolve()
    const requestedKey = period.periodType + '|' + period.periodKey
    const seq = ++state.formRequestSeq.value
    state.formLoading.value = true
    state.formError.value = null
    state.formErrorCode.value = null
    state.serverValidationDetails.value = []
    return getSelfForm(period).then(
      (data) => {
        const current = computeds.activeTaskPeriod.value
        if (seq !== state.formRequestSeq.value) return
        if (!current || current.periodType + '|' + current.periodKey !== requestedKey) return
        applyFormEnvelope(data as SelfFormEnvelope)
        state.formLoading.value = false
      },
      (error: unknown) => {
        const current = computeds.activeTaskPeriod.value
        if (seq !== state.formRequestSeq.value) return
        if (!current || current.periodType + '|' + current.periodKey !== requestedKey) return
        state.formLoading.value = false
        const readFailure = classifySelfFormReadFailure(error)
        if (readFailure) {
          state.formErrorCode.value = readFailure.diagnosticCode
          state.formError.value = readFailure.message
          return
        }
        state.form.value = null
        state.renderReady.value = false
        state.formErrorCode.value = reasonOf(preservedResultOf(error))
        if (isPermissionError(preservedResultOf(error))) {
          state.formError.value = '无权限读取该周期的员工自评表'
          return
        }
        state.formError.value = pageErrorText(
          preservedResultOf(error),
          SELF_FORM_ERROR_TEXTS,
          '加载考核表失败，请重试'
        )
      }
    )
  }

  /** 取值优先级：renderer.getFormData(false) 同步对象优先，异常吞掉回退工作数据（旧 :971-986） */
  function collectWorkingFormData(): PerfFormValueMap {
    const renderer = vFormRef.value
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
        typeof (rendererData as Promise<unknown>).then !== 'function'
      ) {
        return rendererData as PerfFormValueMap
      }
    }
    return state.formData.value || {}
  }

  /** 渲染器联动：浅拷贝同步回工作数据并投影总分行；newValue!==oldValue 置 dirty（旧 :780-796） */
  function handleFormChange(
    _fieldName: string,
    newValue: unknown,
    oldValue: unknown,
    formModel: VFormDataModel
  ): void {
    if (
      state.postSubmitRefreshPending.value ||
      state.applyingForm.value ||
      state.formLoading.value
    ) {
      return
    }
    if (
      formModel &&
      typeof formModel === 'object' &&
      typeof (formModel as { then?: unknown }).then !== 'function'
    ) {
      syncWorkingFormData(formModel)
      projectLiveTotals()
    }
    if (newValue !== oldValue) {
      state.dirty.value = true
    }
  }

  function syncWorkingFormData(formModel: VFormDataModel): void {
    const copy: PerfFormValueMap = {}
    Object.keys(formModel).forEach((key) => {
      copy[key] = formModel[key] as PerfFormPrimitive
    })
    state.formData.value = copy
  }

  /** 行级问题定位：scrollIntoView 居中 + 持久高亮 + 尝试 focus；失败绝不虚报（旧 :836-847） */
  function openLiveIssue(
    issue: { binding?: string | null; message?: string } | null,
    highlightRoot?: ParentNode | null
  ): void {
    if (!issue || !issue.binding) return
    const located = locateScoreField({
      renderer: vFormRef.value as ScoreRendererLike | null,
      binding: issue.binding,
      highlightRoot: highlightRoot || null
    })
    if (!located.located && !located.focused) {
      ElMessage.warning('未能自动定位到该位置，请在表单中查找：' + (issue.message || ''))
    }
  }

  function acknowledgeReview(): void {
    state.reviewRequired.value = false
  }

  /** 任务面重置（旧 :690-709） */
  function resetFormSurface(): void {
    state.formRequestSeq.value += 1
    state.form.value = null
    state.templateSnapshot.value = null
    state.selfContent.value = null
    state.computedScore.value = null
    state.snapshotDocument.value = null
    state.renderReady.value = false
    state.rendererGeneration.value = 0
    state.renderFormJson.value = null
    state.formData.value = {}
    state.remark.value = ''
    state.dirty.value = false
    state.reviewRequired.value = false
    state.closedByServer.value = false
    state.formError.value = null
    state.formErrorCode.value = null
    state.applyingForm.value = false
    state.serverValidationDetails.value = []
  }

  /** 备注输入置脏（提交后冻结期间忽略，旧 :710-713） */
  function markDirty(): void {
    if (state.postSubmitRefreshPending.value) return
    state.dirty.value = true
  }

  // dirty 深度守卫：加载/回填/投影期间不置脏（旧 watch :386-393 原样承接）
  watch(
    state.formData,
    () => {
      if (!state.applyingForm.value && !state.formLoading.value && state.form.value) {
        state.dirty.value = true
      }
    },
    { deep: true }
  )

  return {
    resetFormSurface,
    markDirty,
    lockSubmittedSurface,
    confirmReturnedTask,
    loadForm,
    collectWorkingFormData,
    handleFormChange,
    openLiveIssue,
    acknowledgeReview,
    projectLiveTotals,
    bindAuthoritativeRenderer,
    applyFormEnvelope,
    finishApplyingForm,
    applyFrozenDocument
  }
}
