<template>
  <el-dialog
    :model-value="flow.visible"
    title="发布组恢复"
    width="980px"
    append-to-body
    :close-on-click-modal="false"
    :before-close="onBeforeClose"
    @closed="flow.resetRecoveryState()"
  >
    <!-- 未知执行结果：命令冻结同参重放（旧 :470-481） -->
    <el-alert
      v-if="flow.unknownPending"
      title="恢复执行结果未知"
      type="warning"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <p>网络异常导致无法确认恢复是否已执行。原命令已冻结，请使用相同参数重试。</p>
      <el-button
        size="small"
        type="primary"
        :loading="flow.executing"
        @click="flow.replayRecoveryUnknown()"
      >
        使用相同参数重试
      </el-button>
    </el-alert>

    <!-- 成功执行结果：四项计数（旧 :483-498） -->
    <el-alert
      v-if="flow.result"
      title="发布组恢复已执行"
      type="success"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <p>
        已新建发布组 {{ flow.result.createdGroupCount }} 个，重绑配置
        {{ flow.result.affectedConfigCount }} 条、 待发布结果
        {{ flow.result.affectedResultCount }} 条、成员 {{ flow.result.affectedMemberCount }} 人。
      </p>
      <p>
        请通知原发布人进入「结果待发布」页面继续正常发布。恢复只重组目标期未发布关系，不发布成绩、不修改任何分数。
      </p>
      <el-button size="small" type="primary" @click="emit('goPublication')"
        >前往结果待发布</el-button
      >
    </el-alert>

    <!-- 弹窗级失败（发现/预览/执行映射错误，旧 :500-510） -->
    <el-alert
      v-if="flow.errorText && !flow.unknownPending"
      :title="flow.errorText"
      type="error"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <el-button v-if="flow.periodLoadFailed" size="small" @click="flow.retryRecoveryPeriods()"
        >重试</el-button
      >
    </el-alert>

    <!-- 草案校验错误（旧 :512-523） -->
    <el-alert
      v-if="flow.errors.length"
      type="error"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <ul class="error-list">
        <li v-for="(error, index) in flow.errors" :key="'re-' + index">{{ error }}</li>
      </ul>
    </el-alert>

    <!-- 第一步：目标期（旧 :525-545） -->
    <recovery-period-step
      v-model="flow.periodValue"
      :periods="flow.periods"
      :loading="flow.periodLoading"
      :disabled="flow.recoveryBusy"
      @change="flow.handleRecoveryPeriodChange()"
    ></recovery-period-step>

    <!-- 第二步：目标期完整分组草案（旧 :547-719） -->
    <template v-if="flow.hasRecoveryPeriod">
      <div
        v-if="flow.draftLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载目标期发布组..."
      ></div>
      <template v-else>
        <recovery-group-tabs
          :groups="flow.draft"
          :active-index="flow.activeGroupIdx"
          :locked="flow.recoveryLocked"
          @select="flow.selectRecoveryGroup($event)"
          @add="flow.addRecoveryGroup()"
          @remove="flow.removeRecoveryGroup()"
        ></recovery-group-tabs>

        <recovery-group-editor
          v-if="flow.activeGroup"
          :flow="flow"
          :group="flow.activeGroup"
          :locked="flow.recoveryLocked"
        ></recovery-group-editor>
        <div v-else class="state-block recovery-empty-draft">
          <el-empty description="目标期暂无发布组草案，请新增发布组并分配成员"></el-empty>
        </div>
      </template>
    </template>
    <div v-else class="state-block recovery-empty-draft">
      <el-empty description="请先选择恢复目标考核期"></el-empty>
    </div>

    <!-- 第三步：服务端预览与确认执行（旧 :721-792） -->
    <recovery-preview-panel
      :preview="flow.preview"
      :previewing="flow.previewing"
      :can-preview="flow.recoveryCanPreview"
      @generate="flow.requestRecoveryPreview()"
    ></recovery-preview-panel>

    <template #footer>
      <div class="dialog-footer">
        <el-button size="small" :disabled="flow.executing || flow.unknownPending" @click="onCancel"
          >取消</el-button
        >
        <el-button
          size="small"
          type="primary"
          :loading="flow.executing"
          :disabled="!flow.recoveryCanExecute"
          @click="flow.confirmRecoveryExecute()"
          >确认执行恢复</el-button
        >
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 发布组恢复弹窗（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:457-804 的弹窗编排：四类 alert、目标期三步区与
 * footer。恢复是独立管理动作（BE PR232 两条已合入路由），绝不复用普通编辑
 * 器状态，也不受选中周期 configWritable 门禁约束——资格由服务端
 * preview/execute 门禁裁定（旧 :457-461 注释口径）。目标步骤组件拆分见
 * RecoveryPeriodStep/RecoveryGroupTabs/RecoveryGroupEditor/RecoveryPreviewPanel。
 */
import { computed } from 'vue'
import type { RecoveryFlowController } from '../../composables/useRecoveryFlow'
import RecoveryPeriodStep from './RecoveryPeriodStep.vue'
import RecoveryGroupTabs from './RecoveryGroupTabs.vue'
import RecoveryGroupEditor from './RecoveryGroupEditor.vue'
import RecoveryPreviewPanel from './RecoveryPreviewPanel.vue'

const props = defineProps<{
  /** 恢复流程控制器（useRecoveryFlow reactive 门面） */
  flow: RecoveryFlowController
}>()

/**
 * 经 computed 包装控制器：模板 v-model（目标期下拉）写入直接作用于父组件
 * 持有的响应式门面（规避 vue/no-mutating-props 对 prop 直接改写的报错，
 * 同 T-0033 惯例）
 */
const flow = computed(() => props.flow)

const emit = defineEmits<{
  /** 「前往结果待发布」（路由属办理域，不在本卡；由视图原样 push） */
  (e: 'goPublication'): void
}>()

/** 关闭请求走恢复守卫（旧 :2378-2388）：拒绝时提示且不关闭 */
function onBeforeClose(): void {
  if (props.flow.handleRecoveryClose()) props.flow.closeRecoveryDialog()
}

function onCancel(): void {
  if (props.flow.handleRecoveryClose()) props.flow.closeRecoveryDialog()
}
</script>

<style scoped>
.editor-alert {
  margin-bottom: 12px;
}

.error-list {
  margin: 0;
  padding-left: 18px;
}

.state-block {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.recovery-empty-draft {
  min-height: 160px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
