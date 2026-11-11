<script setup lang="ts">
/**
 * 管理费 / 费用明细 / 保证金字段区块（T-0032）
 * 对照旧 Edit.vue:253-349；费用/保证金默认值 '0' 见 useProjectCorePure.createProjectFormModel。
 */
import { useProjectFormContext } from '../../composables/useProjectForm'

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })
const form = useProjectFormContext()
</script>

<template>
  <div class="project-form-section">
    <p class="project-section-title">管理费</p>
    <div class="project-form-grid">
      <div class="project-form-item">
        <label class="project-form-label">公司管理费率(不含税金)：</label>
        <div class="project-form-control">
          <el-input v-model="form.manageRate" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">暂定管理费(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.manageFee" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">管理费收缴约定：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.feeAgreement"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
    </div>
    <p class="project-section-title">费用明细</p>
    <div class="project-form-grid">
      <div class="project-form-item">
        <label class="project-form-label">公司实验母体资质管理费率：</label>
        <div class="project-form-control">
          <el-input v-model="form.qualiManageRate" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">母体资质管理费(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.qualiManageFee" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">办外经证费率：</label>
        <div class="project-form-control">
          <el-input v-model="form.externalFee" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">应缴外经证费用(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.paidFee" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">其他：</label>
        <div class="project-form-control">
          <el-input v-model="form.otherInfo" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
    </div>
    <p class="project-section-title">保证金 / 保函</p>
    <div class="project-form-grid">
      <div class="project-form-item">
        <label class="project-form-label">投标保证金(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.bidBond" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">履约保证金(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.performanceDeposit" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">农民工工资保证金(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.wageDeposit" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">农民工权益保证金：</label>
        <div class="project-form-control">
          <el-input v-model="form.rightsDeposit" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">银行保函：</label>
        <div class="project-form-control">
          <el-input v-model="form.bankGuarantee" :readonly="props.readonly" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
