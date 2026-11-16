<template>
  <el-dialog
    title="确认驳回员工表单"
    :model-value="page.rejectModal.visible"
    width="480px"
    :close-on-click-modal="false"
    @update:model-value="page.rejectModal.visible = $event"
  >
    <p>
      仅当该员工已提交自评、且您尚未保存任何评分内容时可以驳回。驳回后员工需重新填报，请谨慎操作。
    </p>
    <el-input
      type="textarea"
      :rows="3"
      :model-value="page.rejectModal.reason"
      placeholder="请填写驳回原因（必填）"
      :disabled="!!page.unknownCommand"
      @update:model-value="page.rejectModal.reason = $event"
    ></el-input>
    <el-alert
      v-if="isRejectReplay"
      type="warning"
      :closable="false"
      show-icon
      title="上次驳回结果未知"
      class="page-alert"
    >
      <p class="frozen-hint">重试会再次提交刚才的驳回。</p>
    </el-alert>
    <template #footer>
      <span>
        <el-button @click="page.rejectModal.visible = false">取消</el-button>
        <el-button type="warning" :loading="page.rejecting" @click="page.confirmReject()">
          {{ isRejectReplay ? '重试驳回' : '确认驳回' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 考核人评分驳回弹窗（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` 模板驳回 el-dialog 段（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :389-419）：reason 必填；
 * unknownCommand 非 reject 时输入禁用；重放时文案「重试驳回」并回显冻结原因。
 * Element Plus 以 model-value/@update:model-value 承接旧 :visible.sync。
 */
import { computed } from 'vue'
import { injectEvaluatorScorePage } from '../../composables/useEvaluatorScore'

const page = injectEvaluatorScorePage()

const isRejectReplay = computed(
  () => Boolean(page.unknownCommand) && page.unknownCommand?.action === 'reject'
)
</script>

<style scoped lang="scss">
.page-alert {
  margin-top: 12px;
}
.frozen-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
</style>
