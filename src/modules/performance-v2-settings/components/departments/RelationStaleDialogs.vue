<template>
  <el-dialog
    :model-value="staleVisible"
    title="互评关系已被更新"
    width="480px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="(value) => emit('update:staleVisible', value)"
  >
    <el-alert
      title="已加载服务器最新互评关系；原请求没有被自动重发"
      type="warning"
      :closable="false"
      show-icon
    ></el-alert>
    <dl class="stale-details">
      <dt>提交时版本</dt>
      <dd>{{ stalePreviousVersion }}</dd>
      <dt>当前版本</dt>
      <dd>{{ staleCurrentVersion }}</dd>
    </dl>
    <template #footer>
      <el-button @click="emit('update:staleVisible', false)">关闭</el-button>
      <el-button type="primary" @click="handleStaleRefresh">基于最新版本重新编辑</el-button>
    </template>
  </el-dialog>
  <el-dialog
    :model-value="unknownVisible"
    title="保存结果未知"
    width="480px"
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :show-close="false"
  >
    <el-alert
      title="网络中断，保存结果未知。请重试原请求或进行权威刷新。"
      type="error"
      :closable="false"
      show-icon
    ></el-alert>
    <template #footer>
      <el-button type="warning" :loading="saving" @click="emit('retry-unknown')"
        >重试原请求</el-button
      >
      <el-button type="primary" :loading="saving" @click="emit('refresh-unknown')"
        >权威刷新</el-button
      >
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 互评矩阵 stale / unknown 双弹窗（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/MutualRelationMatrix.vue`
 * :35-43 的两个弹窗拆出（只读参照 76d3468 基准，文案零改动），供矩阵面板
 * 挂载以守住单文件上限：
 * - stale 弹窗（旧 :35-39,103-104）：提示"已加载服务器最新互评关系；原请求
 *   没有被自动重发"，展示提交时/当前版本；"基于最新版本重新编辑"实际执行
 *   retry（重载权威并重建矩阵），文案与行为保持旧样原样承接。
 * - unknown 弹窗（旧 :40-43）：不可 esc/遮罩/关闭钮取消；"重试原请求"与
 *   "权威刷新"均以 saving 进入 loading。
 */
defineProps<{
  /** stale 弹窗可见性（v-model:staleVisible） */
  staleVisible: boolean
  /** 提交时版本（command.body.expectedVersion） */
  stalePreviousVersion: unknown
  /** 当前版本（重载后的权威 relationVersion） */
  staleCurrentVersion: unknown
  /** unknown 弹窗可见性（悬挂命令非 null） */
  unknownVisible: boolean
  /** 保存中（双弹窗按钮 loading） */
  saving: boolean
}>()

const emit = defineEmits<{
  (e: 'update:staleVisible', value: boolean): void
  (e: 'stale-refresh'): void
  (e: 'retry-unknown'): void
  (e: 'refresh-unknown'): void
}>()

function handleStaleRefresh(): void {
  emit('update:staleVisible', false)
  emit('stale-refresh')
}
</script>

<style scoped>
.stale-details {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  row-gap: 10px;
  margin: 18px 0 0;
}
.stale-details dt {
  color: var(--perf-neutral-text);
  font-weight: 400;
}
.stale-details dd {
  margin: 0;
}
</style>
