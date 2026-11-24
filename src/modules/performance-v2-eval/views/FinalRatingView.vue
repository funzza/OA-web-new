<template>
  <div class="final-rating-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门最终评定</h4>
        <span v-if="page.hasValidPeriod" class="page-subtitle">{{ page.periodLabel }}</span>
      </div>
      <div v-if="page.state.canRead" class="period-selector">
        <HandlingPeriodTypeSwitch
          :active-type="page.activeHandlingType"
          :periods="page.periodDiscovery.items"
          :selected-period="page.selectedPeriod"
          :pending="page.handlingTypeBusy"
          :disabled="!!page.state.unknownCommand || page.state.savingDraft || page.state.submitting"
          :monthly-available="page.handlingTypeAvailable('MONTHLY')"
          :quarterly-available="page.handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="page.handlingTypeUnavailableText"
          @switch="page.onHandlingTypeSwitch"
          @period-change="page.switchHandlingPeriod"
        ></HandlingPeriodTypeSwitch>
      </div>
    </header>

    <div v-if="!page.state.canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门最终评定任务的权限">
        <template #extra>
          <el-button type="primary" @click="router.go(-1)">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="page.periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <el-alert
      v-else-if="page.periodDiscovery.error"
      :title="page.periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="page.retryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="page.noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可办理的最终评定周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!page.hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <el-alert
        v-if="page.state.unknownCommand && !page.state.submitModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次操作结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次操作结果未确认，重试不会重复执行。在结果确认前，切换周期或修改内容不会另开一次操作。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="page.state.savingDraft || page.state.submitting"
          @click="page.retryUnknownCommand"
          >重试原命令</el-button
        >
      </el-alert>

      <el-alert
        v-if="page.state.reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          page.reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '评定数据已被更新，请重新核对后再操作'
        "
      >
        <p v-if="page.reviewRefreshInFlight" class="frozen-hint">
          正在重新读取评定数据，完成后才能继续核对。
        </p>
        <p v-else-if="page.reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          评定数据已重新读取。请确认当前内容后再保存或提交；这次会按新的操作处理。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :disabled="!page.reviewConfirmEnabled"
          @click="page.acknowledgeReview"
          >我已重新核对</el-button
        >
      </el-alert>

      <div
        v-if="page.state.targetsLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载目标部门..."
      ></div>

      <el-alert
        v-else-if="page.state.targetsError"
        :title="page.state.targetsError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <!-- DEFECT-03（T-0057）：重试/刷新改指 retryLoadTargets（内部收敛未捕获拒绝） -->
        <el-button size="small" @click="page.retryLoadTargets">重试</el-button>
      </el-alert>

      <div v-else-if="page.state.targets.length === 0" class="state-block">
        <el-empty description="当前周期没有需要最终评定的目标部门">
          <p class="empty-hint">
            仅展示互评已关闭（MUTUAL_CLOSED）的目标部门，包括未评定与已生效部门。
          </p>
        </el-empty>
      </div>

      <FinalTargetsTable
        v-else
        :targets="page.state.targets"
        :targets-loading="page.state.targetsLoading"
        :unknown-command="page.state.unknownCommand"
        @refresh="page.retryLoadTargets"
        @open="page.openTargetDetailAction"
      ></FinalTargetsTable>
    </template>

    <!-- 详情抽屉：旧 Element UI Drawer 只消费 title 与 default 插槽，操作行必须留在 default body 内 -->
    <FinalRatingDrawer
      v-model:visible="page.state.drawerVisible"
      v-model:form-level-code="page.state.formLevelCode"
      v-model:form-comment="page.state.formComment"
      :drawer-title="page.drawerTitle"
      :loading="page.state.drawerLoading"
      :error="page.state.drawerError"
      :open-draft="page.state.openDraft"
      :is-target-read-only-form="page.isTargetReadOnlyForm"
      :saving-draft="page.state.savingDraft"
      :submitting="page.state.submitting"
      :review-required="page.state.reviewRequired"
      :unknown-command="page.state.unknownCommand"
      :can-save-draft-button="page.canSaveDraftButton"
      :can-submit-final-button="page.canSubmitFinalButton"
      :is-drawer-dirty="page.state.isDrawerDirty"
      @before-close="page.handleDrawerClose"
      @retry="page.reloadOpenDraft"
      @close="closeDrawerDirectly"
      @save="page.saveDraftAction"
      @submit="page.openSubmitModalAction"
      @input-changed="page.onFormInputChanged"
    ></FinalRatingDrawer>

    <FinalSubmitDialog
      v-model:visible="page.state.submitModal.visible"
      v-model:confirmed="page.state.submitModal.confirmed"
      :open-draft="page.state.openDraft"
      :period-label="page.periodLabel"
      :form-level-code="page.state.formLevelCode"
      :form-comment="page.state.formComment"
      :submitting="page.state.submitting"
      :unknown-action="page.state.unknownCommand ? page.state.unknownCommand.action : null"
      @cancel="page.state.submitModal.visible = false"
      @confirm="page.confirmSubmitAction"
    ></FinalSubmitDialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门最终评定视图（T-0039，路由 /performance/department/final）
 *
 * 对照旧 `src/views/performance/v2/finalRating/FinalRating.vue`（1095 行）
 * 重写：状态编排全部收口到 useFinalRating composable，模板仅做状态链渲染
 * （无权限 → 周期加载 → 周期错误 → 无周期 → 无权威周期 → 主体）。
 * 旧 Element UI 2.15.10 Drawer 只消费 title 与 default 插槽：操作行保留在
 * default body 内（核对表四-7）；硬编码色值改设计令牌（核对表六-5）。
 */
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import { useFinalRating } from '../composables/useFinalRating'
import FinalTargetsTable from '../components/finalRating/FinalTargetsTable.vue'
import FinalRatingDrawer from '../components/finalRating/FinalRatingDrawer.vue'
import FinalSubmitDialog from '../components/finalRating/FinalSubmitDialog.vue'

const router = useRouter()
// reactive 包装使顶层 computed 在模板中自动解包（page.hasValidPeriod 等）
const page = reactive(useFinalRating())

/** 页脚「关闭」按钮：旧模板直写 drawerVisible=false（不经 before-close 脏确认，但需复位草稿脏标记与请求序号） */
function closeDrawerDirectly() {
  page.state.draftRequestSeq += 1
  page.state.isDrawerDirty = false
  page.state.openDraft = null
  page.state.lastTarget = null
  page.state.drawerVisible = false
}

// 显式暴露页面响应式 API（与兄弟页 EvaluatorScoreView.vue 一致，供单测强类型读取 wrapper.vm.page）
defineExpose({ page })
</script>

<style scoped lang="scss">
.final-rating-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}

.page-subtitle {
  margin-left: 10px;
  font-size: var(--font-size-caption);
  color: var(--perf-neutral-text);
}

.period-selector {
  display: flex;
  align-items: center;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}

.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.frozen-hint {
  margin: 5px 0 8px 0;
  font-size: var(--font-size-caption);
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}
</style>
