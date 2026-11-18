/**
 * 个人方案成员逐人转移弹窗状态机与命令编排（自 PersonalSchemeTransferDialog.vue 拆出）
 *
 * 目标选项经共享 models/template-scheme-options.ts 的分页状态机装载
 * （GET /schemes/personal 列表，无状态过滤，最多 10 页，超出即截断提示），
 * 提交经 models/scheme-membership-model.ts 处理逐员工返回结果与错误分流。
 */
import { computed, reactive, watch, type ComputedRef } from 'vue'
import { ElMessage } from 'element-plus'
import {
  generateIdempotencyKey,
  listPersonalSchemes,
  transferPersonalSchemeMembers
} from '@/api/performance-v2-settings'
import type { PeriodRef, TransferMembersBody } from '@/api/performance-v2-settings'
import {
  isFrozenError,
  isMissingResourceResult,
  isPermissionError,
  isResultQueryPeriodError,
  isStaleVersionError,
  messageOf,
  normalizeWriteError
} from '@/modules/performance-shared'
import { mapOptionPage, mergeOptionPage } from '../models/template-scheme-options'
import type { OptionState } from '../models/template-scheme-options'
import {
  buildTransferItems,
  buildTransferPayload,
  canSubmitTransfer,
  isTransportUnknown,
  summarizeTransferResults,
  targetOptionsForTransfer
} from '../models/scheme-membership-model'
import type {
  MemberRow,
  TransferOutcomeRow,
  TransferTargetOption
} from '../models/scheme-membership-model'
import { isPresentValue } from '../models/valueGuards'

/** 弹窗状态机（旧 createInitialTransferDialog :322-336，字段一一对应） */
export interface TransferDialogState {
  targetSchemeId: string | number | null
  targetOptions: TransferTargetOption[]
  optionsLoading: boolean
  optionsError: boolean
  optionsDataInvalid: boolean
  optionsLoaded: boolean
  optionsTruncated: boolean
  submitting: boolean
  result: {
    complete: boolean
    rows: TransferOutcomeRow[]
    movedCount: number
    alreadyCount: number
    failedCount: number
  } | null
  transportUnknown: boolean
}

/** 注入选项 */
export interface UsePersonalSchemeTransferOptions {
  visible: () => boolean
  schemeId: () => string | number | null
  period: () => PeriodRef
  selection: () => MemberRow[]
  onTransferred: () => void
}

/** usePersonalSchemeTransfer 返回面 */
export interface UsePersonalSchemeTransferReturn {
  dialog: TransferDialogState
  transferConfirmEnabled: ComputedRef<boolean>
  noTargetAvailable: ComputedRef<boolean>
  loadTargetOptions: () => void
  confirmTransfer: () => void
  handleClosed: () => void
}

function createInitialTransferDialog(): TransferDialogState {
  return {
    targetSchemeId: null,
    targetOptions: [],
    optionsLoading: false,
    optionsError: false,
    optionsDataInvalid: false,
    optionsLoaded: false,
    optionsTruncated: false,
    submitting: false,
    result: null,
    transportUnknown: false
  }
}

/** 目标选项装载的分页上限（旧 :472 MAX_PAGES = 10） */
const MAX_PAGES = 10

/**
 * 个人方案成员逐人转移弹窗 composable。
 */
export function usePersonalSchemeTransfer(
  options: UsePersonalSchemeTransferOptions
): UsePersonalSchemeTransferReturn {
  const dialog = reactive<TransferDialogState>(createInitialTransferDialog())
  /** 打开代际 token：弹窗重开/关闭后的迟到响应一律 no-op（旧 :474/:482 守卫） */
  let loadToken = 0

  /** 打开弹窗即重置并装载目标选项（旧 :463-467 openTransferDialog） */
  watch(options.visible, function (visible) {
    if (visible) {
      Object.assign(dialog, createInitialTransferDialog())
      loadTargetOptions()
    }
  })

  /** 目标选项装载（旧 :468-514 loadTargetOptions）：分页递归合并；冻结契约破坏 → optionsDataInvalid */
  function loadTargetOptions(): void {
    const token = ++loadToken
    const state: OptionState = {
      items: [],
      page: 0,
      pageSize: 100,
      total: 0,
      hasNext: false,
      loading: false,
      loadedOnce: false,
      loadError: false,
      dataInvalid: false
    }
    dialog.targetOptions = []
    dialog.optionsError = false
    dialog.optionsDataInvalid = false
    dialog.optionsLoaded = false
    dialog.optionsTruncated = false
    dialog.optionsLoading = true

    function loadPage(page: number): void {
      if (token !== loadToken) return
      const period = options.period()
      listPersonalSchemes({
        periodType: period.periodType,
        periodKey: period.periodKey,
        page: page,
        pageSize: state.pageSize
      }).then(
        function (pageData) {
          if (token !== loadToken) return
          // 新 api 已剥壳返回 data；共享 mapOptionPage 按 axios 封套契约校验，补一层封套后传入
          const mapped = mapOptionPage({ data: pageData })
          if (token !== loadToken) return
          if (!mapped.ok) {
            // 冻结的 enabledVersionId 字段契约被破坏：整页异常态，绝不静默过滤（旧 :484-489）
            dialog.optionsLoading = false
            dialog.optionsDataInvalid = true
            return
          }
          const merged = mergeOptionPage(state, mapped, page === 1)
          state.items = merged.items
          state.page = merged.page
          state.total = merged.total
          state.hasNext = merged.hasNext
          if (mapped.hasNext && page < MAX_PAGES) {
            loadPage(page + 1)
            return
          }
          dialog.optionsLoading = false
          dialog.optionsLoaded = true
          dialog.optionsTruncated = mapped.hasNext === true
          dialog.targetOptions = targetOptionsForTransfer(
            state,
            options.schemeId(),
            options.selection()
          )
        },
        function () {
          if (token !== loadToken) return
          dialog.optionsLoading = false
          // 普通读：公共拦截器已提示一次；弹窗保留可重试行内态（旧 :499-505）
          dialog.optionsError = true
        }
      )
    }

    loadPage(1)
  }

  /** 提交可用性（旧 :384-392 transferConfirmEnabled） */
  const transferConfirmEnabled = computed(() => {
    if (dialog.optionsLoading || dialog.optionsError || dialog.optionsDataInvalid) return false
    if (!dialog.targetSchemeId) return false
    return canSubmitTransfer({
      selection: options.selection(),
      targetSchemeId: dialog.targetSchemeId
    }).ok
  })

  /** 无可选目标（旧 :393-403 noTargetAvailable） */
  const noTargetAvailable = computed(() => {
    if (
      dialog.optionsLoading ||
      dialog.optionsError ||
      dialog.optionsDataInvalid ||
      !dialog.optionsLoaded
    ) {
      return false
    }
    for (let i = 0; i < dialog.targetOptions.length; i++) {
      if (!dialog.targetOptions[i].disabled) return false
    }
    return true
  })

  /** 确认转移（旧 :515-547 confirmTransfer）：前置校验 → 构造载荷 → 逐人结果 */
  function confirmTransfer(): void {
    const selection = options.selection()
    const verdict = canSubmitTransfer({
      selection,
      targetSchemeId: dialog.targetSchemeId
    })
    if (!verdict.ok) {
      if (verdict.reason === 'MISSING_VERSION') {
        ElMessage.warning('部分所选员工缺少版本信息，请刷新成员列表后重试')
      } else if (verdict.reason === 'SAME_TARGET') {
        ElMessage.warning('所选员工已绑定该目标方案，请另选目标')
      } else {
        ElMessage.warning('请先选择员工和目标方案')
      }
      return
    }
    const targetSchemeId = dialog.targetSchemeId
    if (!isPresentValue(targetSchemeId)) {
      ElMessage.warning('请先选择员工和目标方案')
      return
    }
    const built = buildTransferItems(selection)
    const payload = buildTransferPayload(options.period(), targetSchemeId, built.items)
    const body: TransferMembersBody = {
      period: payload.period,
      targetSchemeId,
      items: payload.items
    }
    dialog.submitting = true
    // 幂等键随每次提交生成（旧 :537）：失败后的重试是新的提交尝试
    transferPersonalSchemeMembers(body, generateIdempotencyKey()).then(
      function (data) {
        dialog.submitting = false
        // 每个请求员工恰好一条关联结果，保留至操作者关闭弹窗（旧 :539-541）
        dialog.result = summarizeTransferResults(options.selection(), data)
        refreshMembershipAfterCommand()
      },
      function (error: unknown) {
        dialog.submitting = false
        handleTransferError(error)
      }
    )
  }

  /** 转移错误分流（旧 :548-578 handleTransferError） */
  function handleTransferError(error: unknown): void {
    const result = normalizeWriteError(error)
    if (isTransportUnknown(result)) {
      dialog.transportUnknown = true
      refreshMembershipAfterCommand()
      return
    }
    if (isStaleVersionError(result)) {
      ElMessage.warning(messageOf(result, '成员信息已变化，请刷新后重试'))
      refreshMembershipAfterCommand()
      return
    }
    if (isFrozenError(result)) {
      ElMessage.error(messageOf(result))
      return
    }
    if (isPermissionError(result)) {
      ElMessage.error(messageOf(result, '您没有执行该转移的权限'))
      return
    }
    if (isResultQueryPeriodError(result)) {
      ElMessage.error(messageOf(result, '考核周期无效，请重新选择考核周期'))
      return
    }
    ElMessage.error(messageOf(result))
    if (isMissingResourceResult(result)) {
      refreshMembershipAfterCommand()
    }
  }

  /** 命令后的成员刷新（旧 :579-585 refreshMembershipAfterCommand） */
  function refreshMembershipAfterCommand(): void {
    options.onTransferred()
  }

  /** 关闭动画结束复位（旧 :586-588 handleTransferDialogClosed） */
  function handleClosed(): void {
    loadToken += 1
    Object.assign(dialog, createInitialTransferDialog())
  }

  return {
    dialog,
    transferConfirmEnabled,
    noTargetAvailable,
    loadTargetOptions,
    confirmTransfer,
    handleClosed
  }
}
