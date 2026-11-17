/**
 * 部门正式结果更正命令流程（T-0039 移植）
 *
 * 自旧 `OfficialResult.vue`（只读参照 76d3468 基准）更正动作半区改写：
 * 预览（A 类命令，禁带 Idempotency-Key）、执行（幂等键 + previewAuthority.ref）、
 * 输入变更弃预览权、未知传输结果冻结同键重放、版本陈旧族刷新并重开抽屉。
 *
 * 版本与路径铁律（旧 officialResultModel.js:3-9）：
 * - 路径 resultVersionId 唯一来源 = 列表行 deptResultVersion；
 * - expectedVersion 唯一来源 = preview.sourceVersions.deptPeriodVersion；
 * - previewAuthority = {ref}，streakVersion 与员工版本绝不当 expectedVersion。
 */
import { ElMessage } from 'element-plus'
import {
  executeCorrection,
  generateIdempotencyKey,
  previewCorrection
} from '@/api/performance-v2-eval'
import {
  messageOf,
  type PeriodDiscoveryState,
  type SelectedPeriodState
} from '@/modules/performance-shared'
import {
  findOfficialItem,
  parsePreviewEnvelope,
  type GradeOption,
  type OfficialItemRow,
  type ParsedPreview
} from './officialResultModel'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  isCorrectionStaleError,
  isUnknownOfficialResult,
  type PreviewRequestContext,
  type UnknownCorrectionCommand
} from './officialResultCommand'

/** 更正流程注入的主机面（createOfficialCorrectionActions 与子组件消费的页面状态子集） */
export interface OfficialCorrectionHost {
  openItem: OfficialItemRow | null
  canRead: boolean
  canCorrect: boolean
  canPreviewButton: boolean
  canExecuteButton: boolean
  preview: ParsedPreview | null
  previewRequest: PreviewRequestContext | null
  previewSeq: number
  previewing: boolean
  executing: boolean
  reviewRequired: boolean
  unknownCommand: UnknownCorrectionCommand | null
  officials: OfficialItemRow[]
  officialsError: string | null
  officialsLoading: boolean
  drawerVisible: boolean
  drawerLoading: boolean
  drawerError: string | null
  gradeOptions: GradeOption[]
  gradeOptionsError: string | null
  executeModal: { visible: boolean; confirmed: boolean }
  formLevelCode: string
  formComment: string
  formReason: string
  selectedPeriod: SelectedPeriodState
  hasValidPeriod: boolean
  loadOfficials(): Promise<{ items?: OfficialItemRow[] } | void>
  openOfficialItem(item: OfficialItemRow | null): Promise<OfficialItemRow | null>
  resetCorrectionContext(): void
  clearMissingOfficialTarget(): void
  abandonPreviewRequest(): void
  discardPreviewAuthority(): void
  isActivePreviewSeq(seq: number): boolean
  isPreviewRequestCurrent(requestContext: PreviewRequestContext | null): boolean
  setDrawerVisible(value: boolean): void
  setExecuteModalVisible(value: boolean): void
  setExecuteConfirmed(value: unknown): void
  setFormLevelCode(value: unknown): void
  setFormComment(value: unknown): void
  setFormReason(value: unknown): void
}

/** 编排层附加面：计算属性解包值与页面级方法 */
export interface OfficialPageExtras {
  periodDiscovery: PeriodDiscoveryState
  selectedPeriod: SelectedPeriodState
  periodReady: boolean
  noPeriodsAvailable: boolean
  selectedPeriodValue: string
  drawerTitle: string
  reviewRefreshInFlight: boolean
  reviewRefreshFailed: boolean
  reviewConfirmEnabled: boolean
  retryDiscovery(): void
  retryLoadOfficials(): void
  handlePeriodSelectChange(value: string): void
  formatPeriodLabel(period: unknown): string
  formatGradeOptionLabel(opt: GradeOption | null): string
  reloadOpenItem(): Promise<OfficialItemRow | null>
}

/** 页面编排返回对象类型（视图与子组件消费） */
export type OfficialResultPage = OfficialCorrectionHost &
  OfficialPageExtras &
  OfficialCorrectionActions

/** 更正动作集（注入页面编排返回对象） */
export type OfficialCorrectionActions = ReturnType<typeof createOfficialCorrectionActions>

/**
 * 更正流程动作工厂。宿主为 useOfficialResultPage 装配出的响应式页面对象，
 * 所有状态读写直接经宿主代理进行（对应旧组件 this 语义）。
 */
export function createOfficialCorrectionActions(page: OfficialCorrectionHost) {
  /**
   * 重拉列表后按 orgId 重开抽屉条目；找不到该部门则全量重置
   * （旧 refreshOfficialsAndOpenItem，:698-712）。
   */
  function refreshOfficialsAndOpenItem(orgId: number | null): Promise<unknown> {
    const targetOrgId = orgId != null ? orgId : page.openItem && page.openItem.orgId
    return page.loadOfficials().then(function (
      parsed: { items?: OfficialItemRow[] } | void
    ): unknown {
      if (targetOrgId != null) {
        const updated = findOfficialItem(parsed && parsed.items, targetOrgId)
        if (updated) {
          return page.openOfficialItem(updated)
        }
        page.clearMissingOfficialTarget()
      }
      return parsed
    })
  }

  /**
   * 版本陈旧族统一恢复（旧 handleStaleCorrection，:713-724）：清未知命令与
   * 确认框、弃预览权、reviewRequired=true、warning 提示后刷新并重开。
   */
  function handleStaleCorrection(error: unknown, orgId: number | null): Promise<unknown> {
    page.unknownCommand = null
    page.executeModal = {
      visible: false,
      confirmed: false
    }
    page.abandonPreviewRequest()
    page.reviewRequired = true
    ElMessage.warning(messageOf(error, '正式结果或预览已过期，请刷新后重新预览'))
    return refreshOfficialsAndOpenItem(orgId)
  }

  /** 任一更正输入变化即弃预览授权（旧 onCorrectionInputChanged，:725-727） */
  function onCorrectionInputChanged() {
    page.abandonPreviewRequest()
  }

  /** 预览更正（旧 previewAction，:728-779）。预览为 A 类命令，绝不带幂等键。 */
  function previewAction(): Promise<unknown> | undefined {
    const item = page.openItem
    if (!item || !page.canPreviewButton) return
    if (page.unknownCommand) return

    let body: ReturnType<typeof buildPreviewBody>
    try {
      body = buildPreviewBody(
        page.selectedPeriod,
        page.formLevelCode,
        page.formComment,
        page.formReason
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return
    }

    const requestContext = buildPreviewRequestContext(page.selectedPeriod, item, body.commandDraft)
    page.previewSeq += 1
    const previewSeq = page.previewSeq
    page.preview = null
    page.previewRequest = requestContext
    page.previewing = true
    return previewCorrection(item.orgId, item.deptResultVersion, body)
      .then((envelope) => {
        if (!page.isActivePreviewSeq(previewSeq)) {
          return null
        }
        if (!page.isPreviewRequestCurrent(requestContext)) {
          page.previewing = false
          page.discardPreviewAuthority()
          return null
        }
        const parsed = parsePreviewEnvelope(envelope)
        page.preview = parsed
        page.previewRequest = requestContext
        page.previewing = false
        if (!parsed.executable) {
          ElMessage.warning('预览不可执行，不能提交更正')
        }
        return parsed
      })
      .catch((error: unknown) => {
        if (!page.isActivePreviewSeq(previewSeq)) {
          return null
        }
        page.previewing = false
        page.discardPreviewAuthority()
        if (isCorrectionStaleError(error)) {
          return handleStaleCorrection(error, requestContext ? requestContext.orgId : null)
        }
        ElMessage.error(messageOf(error))
        return null
      })
  }

  /** 打开执行确认框（旧 openExecuteModalAction，:780-784） */
  function openExecuteModalAction() {
    if (!page.canExecuteButton) return
    page.executeModal.confirmed = false
    page.executeModal.visible = true
  }

  /**
   * 确认执行（旧 confirmExecuteAction，:785-844）。正常路径以新幂等键发送；
   * 未知传输结果冻结 unknownCommand{action,method,path,orgId,resultVersionId,
   * body,key}，仅允许同键重放。
   */
  function confirmExecuteAction(): Promise<unknown> | undefined {
    let body: ReturnType<typeof buildExecuteBody>
    let key: string
    let targetOrgId: number | null
    let resultVersionId: number | null

    if (page.unknownCommand && page.unknownCommand.action !== 'execute') return

    if (page.unknownCommand && page.unknownCommand.action === 'execute') {
      body = page.unknownCommand.body
      key = page.unknownCommand.key
      targetOrgId = page.unknownCommand.orgId
      resultVersionId = page.unknownCommand.resultVersionId
    } else {
      const item = page.openItem
      if (!item || !page.canExecuteButton) return
      try {
        body = buildExecuteBody(
          page.selectedPeriod,
          page.formLevelCode,
          page.formComment,
          page.formReason,
          page.preview
        )
      } catch (error) {
        ElMessage.error(messageOf(error))
        return
      }
      key = generateIdempotencyKey()
      targetOrgId = item.orgId
      resultVersionId = item.deptResultVersion
    }

    if (targetOrgId == null || resultVersionId == null) return

    page.executing = true
    return executeCorrection(targetOrgId, resultVersionId, body, key)
      .then(() => {
        page.executing = false
        page.unknownCommand = null
        page.executeModal.visible = false
        page.discardPreviewAuthority()
        ElMessage.success('部门正式结果更正已生效')
        return refreshOfficialsAndOpenItem(targetOrgId)
      })
      .catch((error: unknown) => {
        page.executing = false

        // 新 core 传输/HTTP 失败 reject 为 BusinessError{code,raw=axios错误}，
        // 须经 preservedResultOf 解 raw 后按旧语义判业务结果未知（复核修正项）
        if (isUnknownOfficialResult(error)) {
          const frozen: UnknownCorrectionCommand = {
            action: 'execute',
            method: 'POST',
            path:
              '/departments/' + targetOrgId + '/final-results/' + resultVersionId + '/correction',
            orgId: targetOrgId,
            resultVersionId: resultVersionId,
            body: body,
            key: key
          }
          page.unknownCommand = frozen
          return
        }

        if (isCorrectionStaleError(error)) {
          return handleStaleCorrection(error, targetOrgId)
        }

        ElMessage.error(messageOf(error))
      })
  }

  /** 重试未知命令（旧 retryUnknownCommand，:846-851）：重开确认框后同键重放 */
  function retryUnknownCommand(): Promise<unknown> | undefined {
    const cmd = page.unknownCommand
    if (!cmd || cmd.action !== 'execute') return
    page.executeModal.visible = true
    return confirmExecuteAction()
  }

  /** 我已重新核对（旧 acknowledgeReview，:852-856） */
  function acknowledgeReview() {
    page.reviewRequired = false
    page.discardPreviewAuthority()
    ElMessage.info('核对完成，请重新预览后再执行更正')
  }

  return {
    onCorrectionInputChanged,
    previewAction,
    openExecuteModalAction,
    confirmExecuteAction,
    retryUnknownCommand,
    acknowledgeReview,
    handleStaleCorrection,
    refreshOfficialsAndOpenItem
  }
}
