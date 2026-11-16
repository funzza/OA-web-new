<template>
  <el-dialog
    :model-value="visible"
    title="提示"
    width="420px"
    center
    destroy-on-close
    class="wan-amount-tip-dialog"
    @update:model-value="onVisibleChange"
  >
    <span
      >金额单位为<span class="amount-unit">{{ unit }}</span
      >，您确定输入金额正确吗？</span
    >
    <template #footer>
      <el-button type="primary" @click="confirm">我知道了</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 万元/元金额五位数提示弹窗（14 表单中 10 个表单共用）
 * 对照旧前端各表单 b-modal（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BailPayApply.vue:236-244（万元，:ok-only 无关闭）
 * - LetterOfGuaranteeApply.vue:631（单位为元）
 * - BidProject.vue:359-362、BailBackApply.vue:128、ProjectPayApply.vue:229-257、
 *   ProjectFundsApply.vue:262-282、FinMonthPlan.vue:188-203、
 *   ProjectContractApply.vue:343-355、AccountBusi.vue:243
 * 旧文案：金额单位为<红字>单位</红字>，您确定输入金额正确吗？
 */

withDefaults(
  defineProps<{
    visible: boolean
    /** 金额单位：万元（默认）或元 */
    unit?: string
  }>(),
  {
    unit: '万元'
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm'): void
}>()

function confirm() {
  emit('confirm')
  emit('update:visible', false)
}

function onVisibleChange(val: boolean) {
  emit('update:visible', val)
}
</script>

<style scoped lang="scss">
.amount-unit {
  color: var(--red);
  font-weight: 600;
  padding: 0 2px;
}
</style>
