/**
 * 模板设计器提交管道与恢复态（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue` 的提交与恢复
 * 编排拆出（只读参照 76d3468 基准：:762-1003 提交与结果分类、:1015-1020
 * 冻结重放、:1047-1145 stale 恢复），与 useTemplateDesigner（初始化与派生）
 * 分离以满足 D18 单文件 ≤400 行。
 *
 * 冻结纪律：未知结果冻结**精确的已装配命令**，只允许同键逐字重放；stale 必须
 * 重读权威详情成功且用户显式勾选后，才用刷新 rootVersion + 新键重建命令。
 */
import type { ComputedRef, Ref } from 'vue'
import {
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  normalizeWriteError
} from '@/modules/performance-shared'
import { getCommandDocument, validateTemplateFormName } from '../models/template-model'
import { validatePresetFormName } from '../models/template-preset-model'
import { firstKpiStructureViolationMessage } from '../models/kpi-adjustment-structure'
import {
  assemblePresetCommand,
  assembleTemplateCommand,
  rebuildStaleReconfirmCommand,
  resolveSavedResourceId,
  resolveSubmitPeriod,
  type TemplateDesignerCommand
} from './templateDesignerCommands'
import type {
  TemplateCreateBody,
  TemplatePeriodRef,
  TemplateUpdateBody
} from '../models/template-model'
import type { PresetCreateBody, PresetUpdateBody } from '../models/template-preset-model'
import type { TemplateDetail, TemplatePresetDetail } from '@/api/performance-v2-settings'
import type { VFormDocument } from '@/flow/dynamic-form'

/** 设计器 api 注入面（本文件与 useTemplateDesigner 共用） */
export interface TemplateDesignerApi {
  getTemplate: (templateId: string | number, params: TemplatePeriodRef) => Promise<TemplateDetail>
  getTemplatePreset: (presetId: string | number) => Promise<TemplatePresetDetail>
  createTemplate: (body: TemplateCreateBody, key: string) => Promise<unknown>
  updateTemplate: (
    templateId: string | number,
    body: TemplateUpdateBody,
    key: string
  ) => Promise<unknown>
  createTemplatePreset: (body: PresetCreateBody, key: string) => Promise<unknown>
  updateTemplatePreset: (
    presetId: string | number,
    body: PresetUpdateBody,
    key: string
  ) => Promise<unknown>
}

/** 提示注入面（本文件与 useTemplateDesigner 共用） */
export interface TemplateDesignerMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 提交管道所需的状态面（由 useTemplateDesigner 提供） */
export interface DesignerSubmitState {
  name: Ref<string>
  document: Ref<VFormDocument | null>
  input: Ref<{
    visible?: boolean
    presetMode?: boolean
    period?: TemplatePeriodRef | null
    copySourcePeriod?: TemplatePeriodRef | null
    copyFromId?: string | number | null
    presetCopyFromId?: string | number | null
    templateId?: string | number | null
    presetId?: string | number | null
  }>
  targetPeriodValue: Ref<string>
  submitting: Ref<boolean>
  loading: Ref<boolean>
  isCopy: Ref<boolean>
  writableTargetPeriods: Ref<Array<{ periodType: string; periodKey: string }>>
  operation: ComputedRef<string> | Ref<string>
  replayPending: Ref<TemplateDesignerCommand | null>
  stalePending: Ref<boolean>
  staleReady: Ref<boolean>
  staleConfirmed: Ref<boolean>
  staleCommand: Ref<TemplateDesignerCommand | null>
  staleRefreshSeq: { value: number }
  staleRefreshing: Ref<boolean>
  staleLoadError: Ref<string | null>
  staleNewRootVersion: Ref<number | null>
  staleNewStatus: Ref<string | null>
  staleTemplateId: Ref<string | number | null>
  stalePeriod: Ref<TemplatePeriodRef | null>
  refreshedRootVersion: () => number | null
  setRefreshedRootVersion: (value: number | null) => void
  currentRootVersion: () => number | null
  setCurrentRootVersion: (value: number | null) => void
  loadDocumentIntoStructure: (documentJson: unknown) => void
  staleAlertTitle: Ref<string>
}

/** 提交管道依赖 */
export interface DesignerSubmitDeps {
  state: DesignerSubmitState
  api: {
    createTemplate: (body: TemplateCreateBody, key: string) => Promise<unknown>
    updateTemplate: (
      templateId: string | number,
      body: TemplateUpdateBody,
      key: string
    ) => Promise<unknown>
    createTemplatePreset: (body: PresetCreateBody, key: string) => Promise<unknown>
    updateTemplatePreset: (
      presetId: string | number,
      body: PresetUpdateBody,
      key: string
    ) => Promise<unknown>
    getTemplate: (
      templateId: string | number,
      params: TemplatePeriodRef
    ) => Promise<{ rootVersion?: number | null; status?: string }>
    getTemplatePreset: (
      presetId: string | number
    ) => Promise<{ rootVersion?: number | null; status?: string }>
  }
  message: {
    success(message: string): void
    warning(message: string): void
    error(message: string): void
  }
  generateKey: () => string
  onSaved?: (
    savedResourceId: string | number | null,
    targetPeriod: TemplatePeriodRef | null
  ) => void
}

/** 创建提交管道（返回 submit / refreshStaleDetail / abandonStaleRecovery） */
export function createDesignerSubmitPipeline(deps: DesignerSubmitDeps): {
  submit(): Promise<void>
  refreshStaleDetail(): Promise<void>
  abandonStaleRecovery(): void
} {
  const { state, api, message: messager } = deps

  /** 分发一条命令（旧 executeCommand :946-1003） */
  async function execute(command: TemplateDesignerCommand): Promise<void> {
    state.submitting.value = true
    const id = command.kind === 'preset' ? command.presetId : command.templateId
    try {
      const envelope =
        command.kind === 'preset'
          ? command.method === 'PUT'
            ? await api.updateTemplatePreset(
                id as string | number,
                command.body as PresetUpdateBody,
                command.key
              )
            : await api.createTemplatePreset(command.body as PresetCreateBody, command.key)
          : command.method === 'PUT'
            ? await api.updateTemplate(
                id as string | number,
                command.body as TemplateUpdateBody,
                command.key
              )
            : await api.createTemplate(command.body as TemplateCreateBody, command.key)
      const savedResourceId = resolveSavedResourceId(envelope, command)
      state.submitting.value = false
      state.replayPending.value = null
      state.stalePending.value = false
      state.staleReady.value = false
      state.staleConfirmed.value = false
      state.staleCommand.value = null
      state.setRefreshedRootVersion(null)
      messager.success(command.method === 'PUT' ? '保存成功' : '创建成功')
      deps.onSaved?.(savedResourceId, command.targetPeriod)
    } catch (error) {
      state.submitting.value = false
      // 新 http 通道的 rejection（BusinessError，原始 Result 挂 .raw）先经共享层
      // normalizeWriteError 归一化为旧链路口径，再喂共享层谓词分类；判别依据见
      // performance-shared/resultEnvelope.ts（T-0043 单一来源）
      const normalized = normalizeWriteError(error)
      if (isStaleVersionError(normalized)) {
        // 已知失败：解除冻结；stale 流程铸新键
        state.replayPending.value = null
        handleStaleVersion(command)
      } else if (isUnknownResultError(normalized)) {
        // 冻结精确的已装配命令，只允许同键重放；立即还原所有者名称/文档
        state.replayPending.value = command
        state.stalePending.value = false
        state.staleReady.value = false
        state.staleConfirmed.value = false
        state.staleCommand.value = null
        state.loading.value = false
        state.name.value = command.name
        // B6：PUT 更新体的文档在 body.patch.templateDocument，POST 创建体在
        // 顶层 body.templateDocument（旧 getCommandDocument :1240-1247）
        state.loadDocumentIntoStructure(getCommandDocument(command))
        messager.error(
          messageOf(normalized) + '。结果未知，本次提交已冻结，请重试提交或取消。重试不会重复提交。'
        )
      } else {
        state.replayPending.value = null
        messager.error(messageOf(normalized))
      }
    }
  }

  /** 提交前校验（旧 validateSubmitInput :917-931 / validatePresetSubmitInput :873-882） */
  function validateSubmit(): { ok: boolean; targetPeriod: TemplatePeriodRef | null } {
    if (state.input.value.presetMode) {
      const nameResult = validatePresetFormName(state.name.value)
      if (!nameResult.valid) {
        messager.warning(nameResult.message as string)
        return { ok: false, targetPeriod: null }
      }
      if (!state.document.value || typeof state.document.value !== 'object') {
        messager.warning('标准母版内容为空，请先编制设计内容')
        return { ok: false, targetPeriod: null }
      }
      return { ok: true, targetPeriod: null }
    }
    const nameResult = validateTemplateFormName(state.name.value)
    if (!nameResult.valid) {
      messager.warning(nameResult.message as string)
      return { ok: false, targetPeriod: null }
    }
    if (!state.document.value || typeof state.document.value !== 'object') {
      messager.warning('模板文档为空，请先编制模板内容')
      return { ok: false, targetPeriod: null }
    }
    // 结构自检（后端不变量镜像）：失败即时反馈，后端仍为最终权威
    const violation = firstKpiStructureViolationMessage(state.document.value)
    if (violation) {
      messager.warning(violation)
      return { ok: false, targetPeriod: null }
    }
    const targetPeriod = resolveSubmitPeriod(
      state.isCopy.value,
      state.input.value.period || null,
      state.targetPeriodValue.value,
      state.writableTargetPeriods.value
    )
    if (!targetPeriod) {
      messager.warning('请选择有效的目标生效周期')
      return { ok: false, targetPeriod: null }
    }
    return { ok: true, targetPeriod }
  }

  /** 提交（旧 handleSubmit :762-835） */
  async function submit(): Promise<void> {
    if (state.submitting.value) return
    if (state.replayPending.value) {
      // 只重放冻结命令（同 body/key，不再校验、不重读、不铸新键）
      await execute(state.replayPending.value)
      return
    }
    if (state.stalePending.value) {
      if (!state.staleReady.value) {
        messager.warning(state.staleLoadError.value || '最新状态尚未读取成功，请先重新读取')
        return
      }
      if (!state.staleConfirmed.value) {
        messager.warning('请先勾选已查看最新状态')
        return
      }
      if (!state.staleCommand.value || state.refreshedRootVersion() == null) {
        messager.warning('未找到原提交内容，请重新操作')
        return
      }
      // 显式重新确认：新命令只从捕获所有者重建（刷新 rootVersion + 新键）
      const command = rebuildStaleReconfirmCommand({
        owner: state.staleCommand.value,
        refreshedRootVersion: state.refreshedRootVersion() as number,
        key: deps.generateKey()
      })
      state.setCurrentRootVersion(state.refreshedRootVersion())
      await execute(command)
      return
    }
    if (state.input.value.presetMode) {
      await submitPreset()
      return
    }
    const validated = validateSubmit()
    if (!validated.ok) return
    const command = assembleTemplateCommand({
      operation:
        state.operation.value === 'edit'
          ? 'edit'
          : state.operation.value === 'copy'
            ? 'copy'
            : 'create',
      name: state.name.value,
      document: state.document.value as VFormDocument,
      targetPeriod: validated.targetPeriod,
      templateId: state.input.value.templateId ?? null,
      rootVersion: state.currentRootVersion(),
      key: deps.generateKey()
    })
    await execute(command)
  }

  /** 预设提交（旧 handlePresetSubmit :841-872） */
  async function submitPreset(): Promise<void> {
    const validated = validateSubmit()
    if (!validated.ok) return
    const command = assemblePresetCommand({
      operation:
        state.operation.value === 'preset-edit'
          ? 'preset-edit'
          : state.operation.value === 'preset-copy'
            ? 'preset-copy'
            : 'preset-create',
      name: state.name.value,
      document: state.document.value as VFormDocument,
      presetId: state.input.value.presetId ?? null,
      rootVersion: state.currentRootVersion(),
      key: deps.generateKey()
    })
    await execute(command)
  }

  /** stale 恢复入口（旧 handleStaleVersion :1047-1101） */
  function handleStaleVersion(command: TemplateDesignerCommand): void {
    state.replayPending.value = null
    state.staleRefreshSeq.value += 1
    state.stalePending.value = true
    state.staleReady.value = false
    state.staleConfirmed.value = false
    state.staleRefreshing.value = false
    state.staleNewRootVersion.value = null
    state.staleNewStatus.value = null
    state.staleLoadError.value = null
    state.staleCommand.value = null
    // stale 恢复身份来自被提交的命令，绝不用活动 props
    state.staleTemplateId.value = command.kind === 'preset' ? command.presetId : command.templateId
    state.stalePeriod.value = command.targetPeriod
    // 刷新 rootVersion 绑定到新所有者前先归零（旧 staleCommand.refreshedRootVersion=null）
    state.setRefreshedRootVersion(null)
    if (command.method !== 'PUT') {
      // B7（旧 :1066-1072）：create/copy（POST）不携带 expectedVersion，不可能
      // stale；保持编辑器可用，仅提示重新提交，绝不进入恢复态、绝不铸
      // staleCommand、绝不发详情 GET
      state.stalePending.value = false
      messager.warning('数据状态已变化，请重新提交')
      return
    }
    state.staleCommand.value = JSON.parse(JSON.stringify(command))
    // G1（旧 :1091-1100）：可见编辑器绑定原所有者——释放在途初始化的
    // loading、还原所有者名称，并用 getCommandDocument 还原完整提交文档
    // （B6：PUT 文档在 body.patch.templateDocument），随后自动重读权威详情
    state.loading.value = false
    state.name.value = command.name
    state.loadDocumentIntoStructure(getCommandDocument(state.staleCommand.value))
    void refreshStaleDetail()
  }

  /** 重新读取最新状态（旧 refreshStaleDetail :1107-1145） */
  async function refreshStaleDetail(): Promise<void> {
    const owner = state.staleCommand.value
    if (!owner) return
    const seq = (state.staleRefreshSeq.value += 1)
    state.staleRefreshing.value = true
    state.staleLoadError.value = null
    const id = owner.kind === 'preset' ? owner.presetId : owner.templateId
    // G2：详情读取范围只用所有者周期（旧 :1116-1119），绝不用活动 props 的
    // 周期——重开/切周期后的 live period 与这条 stale 命令无关
    const period = owner.targetPeriod
    try {
      const data =
        owner.kind === 'preset'
          ? await api.getTemplatePreset(id as string | number)
          : await api.getTemplate(id as string | number, {
              periodType: (period as TemplatePeriodRef).periodType,
              periodKey: (period as TemplatePeriodRef).periodKey
            })
      if (seq !== state.staleRefreshSeq.value || !state.stalePending.value) return
      // G2：rootVersion 缺失或为 0 一律内部错误（旧 :1126-1128 的
      // !detail.rootVersion），且绝不置 staleReady——0 是合法版本号之外的
      // 哨兵，不能当作已刷新成功
      if (!data.rootVersion) {
        state.staleRefreshing.value = false
        state.staleReady.value = false
        state.staleLoadError.value = '系统内部错误，请稍后重试'
        return
      }
      state.setRefreshedRootVersion(data.rootVersion)
      state.staleNewRootVersion.value = data.rootVersion
      state.staleNewStatus.value = data.status ?? null
      state.staleReady.value = true
      state.staleRefreshing.value = false
    } catch {
      if (seq !== state.staleRefreshSeq.value || !state.stalePending.value) return
      state.staleRefreshing.value = false
      state.staleReady.value = false
      state.staleLoadError.value = '最新状态读取失败，请重试'
    }
  }

  /** 放弃恢复（旧 abandonStaleRecovery :1151-1164） */
  function abandonStaleRecovery(): void {
    state.stalePending.value = false
    state.staleReady.value = false
    state.staleConfirmed.value = false
    state.staleRefreshing.value = false
    state.staleLoadError.value = null
    state.staleNewRootVersion.value = null
    state.staleNewStatus.value = null
    state.staleCommand.value = null
    state.staleTemplateId.value = null
    state.stalePeriod.value = null
    state.setRefreshedRootVersion(null)
  }

  return { submit, refreshStaleDetail, abandonStaleRecovery }
}
