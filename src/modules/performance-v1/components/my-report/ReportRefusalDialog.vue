<template>
  <el-dialog
    :model-value="visible"
    title="请填写驳回意见！"
    width="85%"
    append-to-body
    :show-close="false"
    :close-on-press-escape="true"
    @update:model-value="emit('update:visible', $event as boolean)"
  >
    <el-input
      :model-value="refusalNote"
      type="textarea"
      maxlength="256"
      :rows="2"
      placeholder="请输入您的驳回意见.."
      @update:model-value="emit('update:refusalNote', $event as string)"
    />
    <div class="refusal-actions">
      <el-button type="primary" @click="emit('update:visible', false)">取 消</el-button>
      <el-button type="warning" @click="emit('confirm')">确 定</el-button>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 领导驳回意见弹窗（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:100-105`：
 * 标题/showClose=false/ESC 关闭/maxlength=256/rows=2/placeholder 逐项一致；
 * 旧残留的 bootstrap-vue b-form-textarea 以 el-input type=textarea 等价承接；
 * textarea 直接双向绑定页面 refusalNote（驳回意见同时驱动顶部提示卡，
 * 旧 v-model 同源）。空意见校验与提交由页面 doRefusal 承接（旧 :552-574）。
 */
defineProps<{
  /** 弹窗显隐（旧 showRefusal） */
  visible: boolean
  /** 驳回意见（与页面顶部提示卡同源） */
  refusalNote: string | null | undefined
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:refusalNote', value: string): void
  (e: 'confirm'): void
}>()
</script>

<style scoped lang="scss">
.refusal-actions {
  margin-top: 12px;
  text-align: right;
}
</style>
