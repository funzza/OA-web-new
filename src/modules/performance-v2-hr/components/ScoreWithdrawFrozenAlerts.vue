<template>
  <div>
    <el-alert
      v-if="unknownActive"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert"
      title="上次评分撤回结果未知，已冻结"
    >
      <p class="frozen-hint">
        上次撤回结果未确认，重试不会重复撤回。在结果确认前，切换周期或修改内容不会另开一次撤回。
      </p>
      <el-button size="small" type="primary" plain :loading="executing" @click="emit('retry')">
        重试原命令
      </el-button>
    </el-alert>

    <el-alert
      v-if="reviewRequired"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert"
      :title="
        reviewRefreshFailed ? '刷新失败，页面保持冻结' : '撤回目标或预览已更新，请重新预览后再撤回'
      "
    >
      <p v-if="reviewRefreshInFlight" class="frozen-hint">
        正在重新读取撤回候选，完成后才能继续核对。
      </p>
      <p v-else-if="reviewRefreshFailed" class="frozen-hint">
        刷新未完成，无法核对新数据；请先重试刷新。
      </p>
      <p v-else class="frozen-hint">
        撤回候选已重新读取。请重新预览并确认后再撤回；这次会按新的操作处理。
      </p>
      <el-button
        size="small"
        type="primary"
        plain
        :disabled="!reviewConfirmEnabled"
        @click="emit('acknowledge')"
      >
        我已重新核对
      </el-button>
    </el-alert>
  </div>
</template>

<script setup lang="ts">
/**
 * 评分撤回冻结态警示条（T-0040）
 * 移植旧 ScoreWithdraw.vue:56-86：未知命令冻结条 + 「重新核对」冻结条。
 * unknownActive 由页面以 unknownCommand && !executeModal.visible 计算（旧 :57）。
 */
defineProps<{
  unknownActive: boolean
  reviewRequired: boolean
  reviewRefreshInFlight: boolean
  reviewRefreshFailed: boolean
  reviewConfirmEnabled: boolean
  executing: boolean
}>()

const emit = defineEmits<{
  (e: 'retry'): void
  (e: 'acknowledge'): void
}>()
</script>

<style scoped lang="scss">
.page-alert {
  margin-bottom: 15px;
}

.frozen-hint {
  margin: 5px 0 8px 0;
  font-size: var(--font-size-caption);
}
</style>
