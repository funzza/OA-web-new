<script setup lang="ts">
/**
 * 法务台账表单分区二：案件进程与结果（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/LegalStanding.vue:202-273（案件进程/结案情况/财产保全/是否冻结/执行情况/备注）
 */
import { computed } from 'vue'
import { CASE_CLOSE_OPTIONS, YES_NO_SELECT_OPTIONS } from '../../constants'
import type { LegalFormModel } from '../../types'

const props = defineProps<{
  /** 表单模型（弹窗外壳持有的响应式对象） */
  form: LegalFormModel
  /** 只读态（旧 onDetail：isEdit=false） */
  readonly?: boolean
}>()

/**
 * 经 computed 包装表单对象：模板 v-model 写入直接作用于父组件响应式表单
 * （规避 vue/no-mutating-props 对 prop 直接改写的报错）
 */
const form = computed(() => props.form)
</script>

<template>
  <div class="legal-result-section">
    <el-row :gutter="12">
      <el-col :span="12">
        <el-form-item label="案件进程：">
          <el-input v-model="form.caseProceess" type="textarea" :rows="2" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="案件结案情况：">
          <el-select v-model="form.caseIsClose" placeholder="请选择" class="form-input">
            <el-option
              v-for="item in CASE_CLOSE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="财产保全情况：">
          <el-input v-model="form.propertyPreservation" type="textarea" :rows="2" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="是否冻结账户：">
          <el-select v-model="form.isFrozen" placeholder="请选择" class="form-input">
            <el-option
              v-for="item in YES_NO_SELECT_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="执行情况：">
          <el-select v-model="form.executive" placeholder="请选择" class="form-input">
            <el-option
              v-for="item in YES_NO_SELECT_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="24">
        <el-form-item label="备注：">
          <el-input v-model="form.remark" type="textarea" :rows="5" placeholder="" />
        </el-form-item>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.form-input {
  width: 100%;
}
</style>
