<template>
  <el-dialog
    :model-value="visible"
    title="转移到其他方案"
    width="600px"
    append-to-body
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
 * 弹窗状态机与 API/错误分流编排抽入 composables/usePersonalSchemeTransfer.ts；
 * 本组件仅承接弹窗外壳、props/emits 接线与模板渲染。
 */
import type { PeriodRef } from '@/api/performance-v2-settings'
import type { MemberRow } from '../../models/scheme-membership-model'
import { usePersonalSchemeTransfer } from '../../composables/usePersonalSchemeTransfer'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 源方案根 id（目标选项禁用标记用；面板关闭动画期间可为 null） */
  schemeId: string | number | null
  /** 源方案名（确认文案） */
  schemeName?: string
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

const {
  dialog,
  transferConfirmEnabled,
  noTargetAvailable,
  loadTargetOptions,
  confirmTransfer,
  handleClosed
} = usePersonalSchemeTransfer({
  visible: () => props.visible,
  schemeId: () => props.schemeId,
  period: () => props.period,
  selection: () => props.selection,
  onTransferred: () => emit('transferred')
})

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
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
