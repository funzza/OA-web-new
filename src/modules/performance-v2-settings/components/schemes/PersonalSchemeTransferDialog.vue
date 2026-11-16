<template>
  <el-dialog
    :model-value="visible"
    title="转移到其他方案"
    width="600px"
    :close-on-click-modal="false"
    @update:model-value="handleVisibleChange"
    @closed="handleClosed"
  >
    <!-- 确认阶段（旧 :173-233） -->
    <template v-if="!dialog.result && !dialog.transportUnknown">
      <p class="transfer-summary">
        将把已选 <strong>{{ selection.length }}</strong> 名员工从「{{
          schemeName
        }}」转移到另一个方案。 转移逐个员工生效并逐个返回结果，未成功的员工保留在当前方案。
      </p>
      <el-select
        v-model="dialog.targetSchemeId"
        placeholder="请选择目标方案"
        class="target-select"
        size="small"
        :loading="dialog.optionsLoading"
      >
        <el-option
          v-for="opt in dialog.targetOptions"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
          :disabled="opt.disabled"
        ></el-option>
      </el-select>
      <el-alert
        v-if="dialog.optionsLoading"
        title="正在加载目标方案..."
        type="info"
        :closable="false"
        class="transfer-dialog-alert"
      ></el-alert>
      <el-alert
        v-if="dialog.optionsError"
        title="目标方案加载失败，请重试"
        type="error"
        :closable="false"
        show-icon
        class="transfer-dialog-alert"
      >
        <el-button size="small" @click="loadTargetOptions">重试</el-button>
      </el-alert>
      <el-alert
        v-if="dialog.optionsTruncated"
        title="目标方案较多，仅显示已加载的前一部分"
        type="info"
        :closable="false"
        class="transfer-dialog-alert"
      ></el-alert>
      <el-alert
        v-if="dialog.optionsDataInvalid"
        title="目标方案列表数据异常，请刷新后重试"
        type="error"
        :closable="false"
        show-icon
        class="transfer-dialog-alert"
      ></el-alert>
      <el-alert
        v-else-if="noTargetAvailable"
        title="暂无可选的目标方案"
        type="info"
        :closable="false"
        class="transfer-dialog-alert"
      ></el-alert>
    </template>

    <!-- 传输结果未知阶段：绝不宣称成功，先引导核对（旧 :235-243） -->
    <template v-else-if="dialog.transportUnknown">
      <el-alert
        title="网络异常，本次转移结果未知，不能视为已转移。已为你刷新关联员工，请核对后重试。"
        type="warning"
        :closable="false"
        show-icon
      ></el-alert>
    </template>

    <!-- 逐人结果阶段（旧 :245-272） -->
    <template v-else>
      <el-alert
        v-if="dialog.result && !dialog.result.complete"
        title="后端结果与请求不一致，已为你刷新关联员工，请核对后再操作。"
        type="warning"
        :closable="false"
        show-icon
        class="transfer-dialog-alert"
      ></el-alert>
      <el-table
        :data="dialog.result ? dialog.result.rows : []"
        border
        size="small"
        max-height="320"
      >
        <el-table-column prop="nameDisplay" label="员工姓名" min-width="110"></el-table-column>
        <el-table-column label="结果" width="110">
          <template #default="{ row }">
            <el-tag v-if="row.outcome === 'MOVED'" type="success" size="small">已转移</el-tag>
            <el-tag v-else-if="row.outcome === 'ALREADY_ON_TARGET'" type="info" size="small"
              >已在目标方案</el-tag
            >
            <el-tag v-else-if="row.outcome === 'FAILED'" type="danger" size="small">未转移</el-tag>
            <el-tag v-else type="warning" size="small">结果缺失</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="220">
          <template #default="{ row }">{{ row.failureText || row.outcomeText }}</template>
        </el-table-column>
      </el-table>
      <p class="transfer-result-summary">
        成功转移 {{ dialog.result ? dialog.result.movedCount : 0 }} 人<template
          v-if="dialog.result && dialog.result.alreadyCount"
          >，{{ dialog.result.alreadyCount }} 人已在目标方案</template
        ><template v-if="dialog.result && dialog.result.failedCount"
          >，{{ dialog.result.failedCount }} 人未转移（仍保留在当前方案）</template
        >
      </p>
    </template>

    <template #footer>
      <template v-if="!dialog.result && !dialog.transportUnknown">
        <el-button @click="handleVisibleChange(false)">取消</el-button>
        <el-button
          type="primary"
          :loading="dialog.submitting"
          :disabled="!transferConfirmEnabled"
          @click="confirmTransfer"
        >
          确认转移
        </el-button>
      </template>
      <template v-else>
        <el-button type="primary" @click="handleVisibleChange(false)">关闭</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 个人方案成员逐人转移弹窗（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemeDetail.vue` :165-288
 * 的转移弹窗模板与 :322-336/:463-578 的弹窗状态机（只读参照基准 commit
 * 76d3468）拆出。目标选项经共享 models/template-scheme-options.ts 的分页
 * 状态机（mapOptionPage/mergeOptionPage）装载（GET /schemes/personal 列表，
 * 无状态过滤，最多 10 页，超出即截断提示），提交经
 * models/scheme-membership-model.ts（canSubmitTransfer/buildTransferItems/
 * buildTransferPayload/summarizeTransferResults/isTransportUnknown），语义
 * 零改动。
 *
 * 契约要点：目标值为该行 enabledVersionId（内容版本行 id，绝非根 id）；
 * 每个选中员工必须回显成员行 version 作为 expectedVersion；传输失败的业务
 * 结果未知 → 先安全刷新成员关系再考虑重试（旧 :349-357 注释）。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  listPersonalSchemes,
  transferPersonalSchemeMembers,
  generateIdempotencyKey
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
import { mapOptionPage, mergeOptionPage } from '../../models/template-scheme-options'
import type { OptionState } from '../../models/template-scheme-options'
import {
  buildTransferItems,
  buildTransferPayload,
  canSubmitTransfer,
  isTransportUnknown,
  summarizeTransferResults,
  targetOptionsForTransfer
} from '../../models/scheme-membership-model'
import type {
  MemberRow,
  TransferOutcomeRow,
  TransferTargetOption
} from '../../models/scheme-membership-model'

/** 弹窗状态机（旧 createInitialTransferDialog :322-336，字段一一对应） */
interface TransferDialogState {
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

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 源方案根 id（目标选项禁用标记用；面板关闭动画期间可为 null） */
  schemeId: string | number | null
  /** 源方案名（确认文案） */
  schemeName: string
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
  /** 选中的成员行（旧 memberSelection） */
  selection: MemberRow[]
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  /** 命令后成员关系可能已变化：面板刷新成员并上抛父层刷新 */
  (e: 'transferred'): void
}>()

const dialog = reactive<TransferDialogState>(createInitialTransferDialog())
/** 打开代际 token：弹窗重开/关闭后的迟到响应一律 no-op（旧 :474/:482 守卫） */
let loadToken = 0

/** 打开弹窗即重置并装载目标选项（旧 :463-467 openTransferDialog） */
watch(
  () => props.visible,
  function (visible) {
    if (visible) {
      Object.assign(dialog, createInitialTransferDialog())
      loadTargetOptions()
    }
  }
)

/** 目标选项装载（旧 :468-514 loadTargetOptions）：分页递归合并；冻结的
 * enabledVersionId 字段契约被破坏 → 整页不可信（optionsDataInvalid）。 */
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
    listPersonalSchemes({
      periodType: props.period.periodType,
      periodKey: props.period.periodKey,
      page: page,
      pageSize: state.pageSize
    }).then(
      function (pageData) {
        if (token !== loadToken) return
        // 新 api 已剥壳返回 data；共享 mapOptionPage 按 axios 封套契约校验，
        // 补一层封套后传入（字段校验语义不变）
        const mapped = mapOptionPage({ data: pageData })
        if (token !== loadToken) return
        if (!mapped.ok) {
          // 冻结的 enabledVersionId 字段契约被破坏：整页是异常态，
          // 绝不做静默过滤列表（旧 :484-489 注释）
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
        dialog.targetOptions = targetOptionsForTransfer(state, props.schemeId, props.selection)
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
  return canSubmitTransfer({ selection: props.selection, targetSchemeId: dialog.targetSchemeId }).ok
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
  const verdict = canSubmitTransfer({
    selection: props.selection,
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
  const built = buildTransferItems(props.selection)
  const payload = buildTransferPayload(props.period, dialog.targetSchemeId, built.items)
  dialog.submitting = true
  // 幂等键随每次提交生成（旧 :537）：失败后的重试是新的提交尝试
  transferPersonalSchemeMembers(
    payload as unknown as TransferMembersBody,
    generateIdempotencyKey()
  ).then(
    function (data) {
      dialog.submitting = false
      // 每个请求员工恰好一条关联结果，保留至操作者关闭弹窗（旧 :539-541）
      dialog.result = summarizeTransferResults(props.selection, data)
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
  // 新 http 通道的 rejection（BusinessError，原始 Result 挂 .raw）先经共享层
  // normalizeWriteError 归一化，再喂本模块谓词分流；判别口径见
  // performance-shared/resultEnvelope.ts（T-0043 单一来源）
  const result = normalizeWriteError(error)
  if (isTransportUnknown(result)) {
    // 未知结果：无 Result 本体的原始传输错误；绝不宣称任何员工已转移，一次
    // 安全刷新后由操作者核对再重试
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
  emit('transferred')
}

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/** 关闭动画结束复位（旧 :586-588 handleTransferDialogClosed） */
function handleClosed(): void {
  Object.assign(dialog, createInitialTransferDialog())
}
</script>

<style scoped>
.target-select {
  width: 100%;
}

.transfer-summary {
  margin: 0 0 12px;
  color: var(--text);
  line-height: 1.6;
}

.transfer-dialog-alert {
  margin-top: 12px;
}

.transfer-result-summary {
  margin: 12px 0 0;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
</style>
