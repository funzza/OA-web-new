<template>
  <div class="fin-expense-base-info">
    <el-row :gutter="16" class="base-info-row">
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">流程标题</label>
          <el-input :model-value="form.wfTitle" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="6">
        <div class="field-cell">
          <label class="field-label required">申请人</label>
          <el-input :model-value="form.applyManName" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="6">
        <div class="field-cell">
          <label class="field-label required">申请日期</label>
          <el-input :model-value="form.applyDate" readonly />
        </div>
      </el-col>
    </el-row>
    <el-row v-if="showOrg" :gutter="16" class="base-info-row">
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">{{ orgLabel }}</label>
          <el-input :model-value="form.orgName" readonly />
        </div>
      </el-col>
      <slot />
    </el-row>
    <slot v-else name="no-org" />
  </div>
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 申请人基础信息区（共享组件，T-0052）
 * 对照旧前端：fin_reimbursement 下 8 个表单顶部的
 * 「流程标题 / 申请人 / 申请日期 / 申请部门（或所在部门）」只读行。
 *
 * 默认渲染流程标题、申请人、申请日期；showOrg 控制是否渲染部门行，
 * orgLabel 用于对齐旧代码的部门标签差异（住宿费月结 / 酒店签单 / 私车公用 /
 * 建造师费用 / 履约出场为「所在部门」，费用审批单 / 建造师证照费用为
 * 「申请部门」，内转资金申请无部门行故传 showOrg=false），
 * 并通过默认插槽承接各表单额外的顶部字段（如费用审批单的"是否与项目关联"）。
 */

import type { FinExpenseFormBase } from '../../types'

withDefaults(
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
</script>

<style scoped lang="scss">
.base-info-row {
  margin-bottom: 8px;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.required::before {
      content: '*';
      color: var(--red);
      margin-right: 4px;
    }
  }
}
</style>
