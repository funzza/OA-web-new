/**
 * 部门考核设置编辑器提交管道 composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :830-993 的
 * 编辑器提交 / 写命令执行 / 错误分流 / 未知结果重放与权威刷新 / 陈旧版本
 * 复核管道拆出（只读参照 76d3468 基准，行为零改动）；编辑器可见性与草稿
 * 状态（editorVisible/editorMode/editorRow/editorDraft/editorSeedDraft）与
 * openEditor/closeEditor 留在 useDepartments（旧页面同域 data + methods）。
 *
 * 幂等键语义（旧 :859-864,941-944）：一次逻辑提交 createLogicalCommand 时
 * 生成一个键；保存结果未知（unknownCommand）时原样保留命令（含同一键）
 * 重试，权威刷新成功才丢弃。
 *
 * 错误分流（旧 :913-940 逐分支保持一致）：
 * - isUnknownResultError → unknownCommand=原命令 + ["网络中断，保存结果未知"]
 * - isStaleVersionError  → beginStaleReview（关编辑器 + reloadConfigOnly +
 *   打开"配置已被更新"弹窗，凭 latestRow 基于最新版本重新编辑）
 * - isFrozenError        → writeBlockedCode/Message + closeEditor + warning
 * - isPermissionError    → writeBlockedCode(缺省 PERF_FORBIDDEN) + closeEditor
 *   + error"当前账号没有此部门配置的保存权限"
 * - 其余                 → mapDepartmentValidationError 字段错误 + errors
 *
 * 链路适配（行为等价，两处）：
 * - api 层 http.request 成功时已剥壳返回 Result.data 本体（src/core/http/
 *   instance.ts:222-232），旧页面从完整信封取 envelope.data（旧 :875-877）；
 *   保存成功响应由本管道直接消费剥壳后的权威 item，权威回填行为一致。
 * - 新 http 链路把失败 rejection 包装为 BusinessError（原始 Result 挂在
 *   .raw，src/core/http/types.ts:35-45），而共享层 resultReasons 谓词按旧
 *   约定读取 rejection.data（旧 http.js:79 reject 的就是原始 Result 本体）；
 *   preservedResultOf() 以鸭子判定还原 .raw 再喂给谓词，网络级失败（raw=
 *   原始 axios error，code 为字符串）仍判为未知结果，保持同键重放保护。
 *   该适配为本模块私有胶水，未改动共享层与 core 层。
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  isFrozenError,
  isPermissionError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  reasonOf
} from '@/modules/performance-shared'
import {
  generateIdempotencyKey,
  saveDepartmentEvaluators,
  saveDepartmentParticipation
} from '@/api/performance-v2-settings'
import { cloneEvaluators, keyOf } from '../models/department-shared'
import {
  buildEvaluatorsBody,
  buildParticipationBody,
  createLogicalCommand,
  departmentSchemeSelectableValues,
  mapDepartmentValidationError,
  validateEvaluatorDraft,
  validateParticipationDraft,
  type DepartmentFieldErrors,
  type LogicalCommand,
  type ParticipationDraft
} from '../models/department-config-validate'
import {
  mergeDepartmentDirectory,
  type DepartmentConfigItem,
  type DepartmentSchemeRow,
  type DirectoryDetail,
  type DirectoryRow,
  type OrganizationNode
} from '../models/department-config-tree'

/** 编辑器模式（旧 editorMode，旧 :414） */
export type DepartmentEditorMode = 'participation' | 'evaluators'

/** 空字段错误（旧 :383-385 emptyFieldErrors） */
export function emptyFieldErrors(): DepartmentFieldErrors {
  return { organization: false, scheme: false, evaluators: false, evaluatorIds: [] }
}

/** 编辑器弹窗提交载荷（旧 :353-359 submit emit 的 payload） */
export interface EditorSubmitPayload {
  mode: DepartmentEditorMode
  row: DirectoryRow | null
  draft: ParticipationDraft | null
}

/** 陈旧版本复核弹窗状态（旧 :422-430 staleReview + :980 latestRow） */
export interface DepartmentStaleReviewState {
  visible: boolean
  orgId: unknown
  orgName: string
  mode: DepartmentEditorMode
  draft: ParticipationDraft | null
  previousVersion: unknown
  currentVersion: unknown
  latestRow: DirectoryRow | null
}

function emptyStaleReview(): DepartmentStaleReviewState {
  return {
    visible: false,
    orgId: null,
    orgName: '',
    mode: 'participation',
    draft: null,
    previousVersion: null,
    currentVersion: null,
    latestRow: null
  }
}

/** 把新 http 链路的失败 rejection 还原为旧语义的"保留失败对象"（见文件头适配说明） */
export function preservedResultOf(error: unknown): unknown {
  if (error && typeof error === 'object' && 'raw' in error) {
    return (error as { raw: unknown }).raw
  }
  return error
}

/**
 * api 层 http.request 成功时已剥壳返回 Result.data 本体（src/core/http/
 * instance.ts:222-232），而解析/校验层（parsePeriodDiscovery 等）契约期望
 * 完整 Result 信封；调用前包回一层，行为与旧信封链路等价。
 */
export function asEnvelope(payload: unknown): { data: unknown } {
  return { data: payload }
}

/** 页面注入的共享状态与回调（全部由 useDepartments 持有） */
export interface DepartmentEditorDeps {
  /** 当前选中周期（usePeriodDiscovery 的 selectedPeriod reactive） */
  selectedPeriod: { periodType: string | null; periodKey: string | null }
  schemes: Ref<DepartmentSchemeRow[]>
  departments: Ref<DirectoryRow[]>
  configItems: Ref<DepartmentConfigItem[]>
  organizationTree: Ref<OrganizationNode | OrganizationNode[] | null>
  detailByOrgId: Ref<Record<string, DirectoryDetail | null>>
  editorVisible: Ref<boolean>
  editorMode: Ref<DepartmentEditorMode>
  editorRow: Ref<DirectoryRow | null>
  editorDraft: Ref<ParticipationDraft | null>
  editorSaving: Ref<boolean>
  editorErrors: Ref<string[]>
  editorFieldErrors: Ref<DepartmentFieldErrors>
  unknownCommand: Ref<LogicalCommand<unknown> | null>
  schemeLoadError: Ref<string | null>
  writeBlockedCode: Ref<string | null>
  writeBlockedMessage: Ref<string | null>
  pageLoading: Ref<boolean>
  loadError: Ref<string | null>
  closeEditor(): void
  openEditor(
    row: DirectoryRow,
    mode: DepartmentEditorMode,
    seedDraft?: ParticipationDraft | null
  ): void
  reloadConfigOnly(): Promise<void>
  schemeName(schemeId: unknown): string
}

/** 编辑器提交管道返回面 */
export interface DepartmentEditorHandle {
  submitEditor(payload: EditorSubmitPayload): void
  retryUnknownCommand(): void
  refreshAfterUnknown(): Promise<boolean>
  staleReview: Ref<DepartmentStaleReviewState>
  staleDraftSummary: ComputedRef<string>
  reviewLatestAfterStale(): void
}

export function useDepartmentEditor(deps: DepartmentEditorDeps): DepartmentEditorHandle {
  /** 陈旧版本复核弹窗（旧 :422-430） */
  const staleReview = ref<DepartmentStaleReviewState>(emptyStaleReview())

  /** 权威行回填（旧 :893-912 applyAuthoritativeItem） */
  function applyAuthoritativeItem(item: unknown): void {
    const record = item as DepartmentConfigItem | null | undefined
    if (!record || record.orgId === null || record.orgId === undefined) {
      throw new Error('missing item')
    }
    const next: DepartmentConfigItem[] = []
    let replaced = false
    deps.configItems.value.forEach(function (existing) {
      if (keyOf(existing.orgId) === keyOf(record.orgId)) {
        next.push(record)
        replaced = true
      } else {
        next.push(existing)
      }
    })
    if (!replaced) next.push(record)
    deps.configItems.value = next
    deps.departments.value = mergeDepartmentDirectory(
      deps.organizationTree.value,
      // 状态侧允许 null 值（详情加载失败的行），模型入参签名收紧为非空值类型
      deps.detailByOrgId.value as unknown as Record<string, DirectoryDetail>,
      deps.configItems.value
    )
  }

  /** 写失败分流（旧 :913-940 handleWriteError，分支顺序保持一致） */
  function handleWriteError(
    error: unknown,
    command: LogicalCommand<unknown>,
    attemptedDraft: ParticipationDraft | null
  ): void {
    const preserved = preservedResultOf(error)
    if (isUnknownResultError(preserved)) {
      deps.unknownCommand.value = command
      deps.editorErrors.value = ['网络中断，保存结果未知']
      return
    }
    deps.unknownCommand.value = null
    if (isStaleVersionError(preserved)) {
      beginStaleReview(command, attemptedDraft)
      return
    }
    if (isFrozenError(preserved)) {
      deps.writeBlockedCode.value = reasonOf(preserved)
      deps.writeBlockedMessage.value = messageOf(preserved)
      deps.closeEditor()
      ElMessage.warning(messageOf(preserved))
      return
    }
    if (isPermissionError(preserved)) {
      deps.writeBlockedCode.value = reasonOf(preserved) || 'PERF_FORBIDDEN'
      deps.writeBlockedMessage.value = messageOf(preserved)
      deps.closeEditor()
      ElMessage.error('当前账号没有此部门配置的保存权限')
      return
    }
    deps.editorFieldErrors.value = mapDepartmentValidationError(
      preserved as Parameters<typeof mapDepartmentValidationError>[0],
      attemptedDraft && attemptedDraft.evaluators
    )
    deps.editorErrors.value = [messageOf(preserved)]
  }

  /** 写命令执行（旧 :866-892 executeCommand） */
  function executeCommand(
    command: LogicalCommand<unknown>,
    attemptedDraft: ParticipationDraft | null
  ): Promise<void> {
    deps.editorSaving.value = true
    deps.editorErrors.value = []
    const request =
      command.kind === 'participation'
        ? saveDepartmentParticipation(
            command.orgId as number | string,
            command.body as Parameters<typeof saveDepartmentParticipation>[1],
            command.idempotencyKey
          )
        : saveDepartmentEvaluators(
            command.orgId as number | string,
            command.body as Parameters<typeof saveDepartmentEvaluators>[1],
            command.idempotencyKey
          )
    return request
      .then(function (payload) {
        try {
          // api 层已剥壳：payload 即权威配置行（旧 :875-877 envelope.data）
          applyAuthoritativeItem(payload)
        } catch {
          deps.editorSaving.value = false
          deps.unknownCommand.value = command
          deps.editorErrors.value = ['保存已返回，但响应无法确认；只能重试原请求或刷新']
          return
        }
        deps.editorSaving.value = false
        deps.unknownCommand.value = null
        deps.closeEditor()
        ElMessage.success('部门配置已保存')
      })
      .catch(function (error) {
        deps.editorSaving.value = false
        handleWriteError(error, command, attemptedDraft || deps.editorDraft.value)
      })
  }

  /** 编辑器提交入口（旧 :830-864 submitEditor，校验白名单=enabledVersionId） */
  function submitEditor(payload: EditorSubmitPayload): void {
    let validation
    if (payload.mode === 'participation') {
      validation = validateParticipationDraft(
        payload.row,
        payload.draft,
        deps.departments.value,
        departmentSchemeSelectableValues(deps.schemes.value)
      )
    } else {
      validation = validateEvaluatorDraft(
        payload.row,
        payload.draft ? payload.draft.evaluators : null
      )
    }
    if (!validation.valid) {
      deps.editorErrors.value = validation.errors
      return
    }
    if (
      payload.mode === 'participation' &&
      payload.draft &&
      payload.draft.enabled === true &&
      deps.schemeLoadError.value
    ) {
      deps.editorErrors.value = ['部门方案不可用，无法保存参与配置']
      return
    }
    const period = {
      periodType: deps.selectedPeriod.periodType as string,
      periodKey: deps.selectedPeriod.periodKey as string
    }
    const row = payload.row as NonNullable<EditorSubmitPayload['row']>
    const draft = payload.draft as ParticipationDraft
    const body =
      payload.mode === 'participation'
        ? buildParticipationBody(period, row, draft)
        : buildEvaluatorsBody(period, row, draft ? draft.evaluators : null)
    const command = createLogicalCommand(payload.mode, row.orgId, body, generateIdempotencyKey())
    executeCommand(command, payload.draft)
  }

  /** 未知结果同键重试（旧 :941-944 retryUnknownCommand） */
  function retryUnknownCommand(): void {
    const command = deps.unknownCommand.value
    if (!command) return
    executeCommand(command, deps.editorDraft.value)
  }

  /** 未知结果权威刷新（旧 :945-963 refreshAfterUnknown） */
  function refreshAfterUnknown(): Promise<boolean> {
    if (!deps.unknownCommand.value || deps.editorSaving.value) return Promise.resolve(false)
    deps.editorSaving.value = true
    deps.pageLoading.value = true
    return deps
      .reloadConfigOnly()
      .then(function () {
        deps.pageLoading.value = false
        deps.loadError.value = null
        deps.unknownCommand.value = null
        deps.closeEditor()
        return true
      })
      .catch(function (error) {
        deps.pageLoading.value = false
        deps.editorSaving.value = false
        deps.loadError.value = messageOf(preservedResultOf(error))
        deps.editorErrors.value = ['刷新失败，保存结果仍未知；原请求已保留，可继续重试或刷新']
        return false
      })
  }

  /** 陈旧版本复核（旧 :964-985 beginStaleReview） */
  function beginStaleReview(
    command: LogicalCommand<unknown>,
    attemptedDraft: ParticipationDraft | null
  ): void {
    const originalRow = deps.editorRow.value
    deps.editorVisible.value = false
    deps
      .reloadConfigOnly()
      .then(function () {
        const latest =
          deps.departments.value.find(function (row) {
            return keyOf(row.orgId) === keyOf(command.orgId)
          }) || null
        staleReview.value = {
          visible: true,
          orgId: command.orgId,
          orgName: latest ? latest.orgName : originalRow ? originalRow.orgName : '',
          mode: command.kind as DepartmentEditorMode,
          draft: attemptedDraft,
          previousVersion: (command.body as { expectedVersion?: unknown }).expectedVersion,
          currentVersion: latest ? latest.expectedVersion : '-',
          latestRow: latest
        }
      })
      .catch(function (error) {
        deps.loadError.value = messageOf(preservedResultOf(error))
      })
  }

  /** 基于最新版本重新编辑（旧 :986-993 reviewLatestAfterStale） */
  function reviewLatestAfterStale(): void {
    const review = staleReview.value
    const row =
      review.latestRow ||
      deps.departments.value.find(function (item) {
        return keyOf(item.orgId) === keyOf(review.orgId)
      }) ||
      null
    review.visible = false
    if (row) deps.openEditor(row, review.mode, review.draft)
  }

  /** "原修改"摘要（旧 :497-508 staleDraftSummary） */
  const staleDraftSummary = computed(function (): string {
    const draft = staleReview.value.draft
    if (!draft) return '-'
    if (staleReview.value.mode === 'evaluators') {
      const names = cloneEvaluators(draft.evaluators).map(function (item) {
        return item.name || '员工 ' + String(item.staffId)
      })
      return names.join('、') || '未选择考评人'
    }
    return (
      (draft.enabled ? '参与' : '不参与') +
      '；方案 ' +
      (draft.schemeId === null || draft.schemeId === undefined
        ? '未选择'
        : deps.schemeName(draft.schemeId)) +
      '；考评人 ' +
      cloneEvaluators(draft.evaluators).length +
      ' 人'
    )
  })

  return {
    submitEditor,
    retryUnknownCommand,
    refreshAfterUnknown,
    staleReview,
    staleDraftSummary,
    reviewLatestAfterStale
  }
}
