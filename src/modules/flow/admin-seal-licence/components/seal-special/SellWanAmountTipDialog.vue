<script setup lang="ts">
/**
 * 南昌县合同用章：万元金额一次性提示弹窗
 * 对照旧前端：sell_manage/ProjectContractCachetApply.vue:251-258（b-modal）
 * 旧弹窗为 ok-only、居中、禁 Esc/禁点遮罩关闭，且由 hasShow* 守卫仅提示一次
 */
const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

function onClose() {
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="提示"
    width="360px"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    append-to-body
    @update:model-value="(val) => emit('update:modelValue', val)"
  >
    <span class="wan-tip-text">
      金额单位为<span class="wan-unit">万元</span>，您确定输入金额正确吗？
    </span>
    <template #footer>
      <el-button type="primary" @click="onClose">我知道了</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.wan-tip-text {
  font-size: var(--font-size-small);
  color: var(--text);
  line-height: var(--line-height-base);
}

.wan-unit {
  color: var(--red);
}
</style>
