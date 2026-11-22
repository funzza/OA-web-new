<template>
  <div class="fin-expense-base-info">
    <FlowFieldGrid :fields="baseFields" :model-value="gridModel" :is-form-edit="false">
      <template #field-wfTitle-readonly>
        <span>{{ displayWfTitle }}</span>
      </template>
    </FlowFieldGrid>
    <el-row v-if="showOrg && $slots.default" :gutter="16" class="base-extra-row">
      <slot />
    </el-row>
    <slot v-else-if="!showOrg" name="no-org" />
  </div>
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 申请人基础信息区（共享组件，T-0052 / W3-04 升级）
 * 对照旧前端：fin_reimbursement 下 8 个表单顶部的
 * 「流程标题 / 申请人 / 申请日期 / 申请部门（或所在部门）」只读行。
 *
 * W3-04 P1-4 / P2-2 升级：
 *  - 迁移至 FlowFieldGrid 统一只读灰底（.ro-val）与空值 `—` 展示，消除只读白框输入感；
 *  - 仅在只读展示层使用 formatDisplayWfTitle 清理新建态空段双下划线 `__`，
 *    严禁改动 form.wfTitle 及后端落库拼接契约（D17）；
 *  - 保留 showOrg / orgLabel / 默认插槽 / no-org 插槽，确保 8 张视图提交载荷与交互零变化。
 */

import { computed } from 'vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDisplayWfTitle } from '../../composables/finExpenseProgress'
import type { FinExpenseFormBase } from '../../types'

const props = withDefaults(
  defineProps<{
    /** 表单模型 */
    form: FinExpenseFormBase
    /** 是否展示申请部门行，默认 true */
    showOrg?: boolean
    /** 部门行标签，默认「申请部门」；旧代码用「所在部门」的表单传 '所在部门' */
    orgLabel?: string
  }>(),
  {
    showOrg: true,
    orgLabel: '申请部门'
  }
)

const baseFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true }
  ]
  if (props.showOrg) {
    fields.push({
      key: 'orgName',
      label: props.orgLabel,
      readonly: true,
      span: 2
    })
  }
  return fields
})

const gridModel = computed(() => ({
  wfTitle: props.form.wfTitle,
  applyManName: props.form.applyManName,
  applyDate: props.form.applyDate,
  orgName: props.form.orgName
}))

const displayWfTitle = computed(() => formatDisplayWfTitle(props.form.wfTitle))
</script>

<style scoped lang="scss">
.fin-expense-base-info {
  width: 100%;
}

.base-extra-row {
  margin-top: 16px;
}
</style>
