<script setup lang="ts">
/**
 * V2 合同台账「合同签约备案信息」表单区（任务卡 T-0034）
 * 旧 ContractTest.vue:15-128：项目名称/台账登记人/备案日期/上次修改人/修改时间/成本费用归集/
 * 合同类别/合同名称/合同编号/签约方/签约方负责人/签约方负责人电话。
 */
import type { ContractEditForm } from '../types'
import { CONTRACT_BIG_CATEGORY_OPTIONS } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: ContractEditForm
    contractTypeOptions: Array<{ label: string; value: string }>
    readonly?: boolean
  }>(),
  { readonly: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractEditForm): void
  (e: 'select-project'): void
}>()

const form = props.modelValue
</script>

<template>
  <el-form label-width="170px" class="base-form">
    <el-form-item label="项目名称">
      <el-input
        v-model="form.projectName"
        readonly
        placeholder="点击选择项目"
        @click="!props.readonly && emit('select-project')"
      />
    </el-form-item>
    <el-form-item label="台账登记人">
      <el-input v-model="form.registerName" readonly />
    </el-form-item>
    <el-form-item label="备案日期">
      <el-input v-model="form.contractDate" readonly />
    </el-form-item>
    <el-form-item label="上次修改人">
      <el-input v-model="form.modifyByName" readonly />
    </el-form-item>
    <el-form-item label="上一次修改时间">
      <el-input v-model="form.modifyTime" readonly />
    </el-form-item>
    <el-form-item label="成本费用归集">
      <!-- 切换大类即清空子类别：字典按大类联动，严禁跨大类保留相同字典值的错配子类别；
           用显式 @change 而非 watch，避免无守卫 watch 在编辑初始回填时反向冲掉已选值 -->
      <el-select
        v-model="form.contractBigCategory"
        placeholder="请选择"
        :disabled="props.readonly"
        @change="form.contractCategory = ''"
      >
        <el-option
          v-for="item in CONTRACT_BIG_CATEGORY_OPTIONS"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同类别">
      <el-select
        v-model="form.contractCategory"
        placeholder="请选择合同类别"
        :disabled="props.readonly"
      >
        <el-option
          v-for="item in props.contractTypeOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同名称" required>
      <el-input v-model="form.contractName" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="合同编号" required>
      <el-input v-model="form.contractNo" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="签约方">
      <el-input v-model="form.signatory" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="签约方负责人">
      <el-input v-model="form.signatoryPrincipal" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="签约方负责人电话">
      <el-input v-model="form.signatoryPhone" :readonly="props.readonly" />
    </el-form-item>
  </el-form>
</template>

<style scoped lang="scss">
.base-form :deep(.el-form-item) {
  margin-bottom: 12px;
}
</style>
