<script setup lang="ts">
/**
 * 成本预算四类字段区块（T-0032）
 * 对照旧 Edit.vue:482-590：人工费 / 机械费 / 材料费 / 其他费，各含合同图纸数量、变更数量、备注。
 */
import { useProjectFormContext } from '../../composables/useProjectForm'
import { COST_BUDGET_GROUPS } from '../../constants'

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })
const form = useProjectFormContext()
</script>

<template>
  <div class="project-form-section">
    <p class="project-section-title is-red">成本预算</p>
    <div v-for="group in COST_BUDGET_GROUPS" :key="group.key" class="budget-group">
      <p class="project-section-title">{{ group.title }}</p>
      <div class="project-form-grid">
        <div class="project-form-item is-third">
          <label class="project-form-label">合同图纸数量：</label>
          <div class="project-form-control">
            <el-input v-model="form[group.numKey]" type="number" :readonly="props.readonly" />
          </div>
        </div>
        <div class="project-form-item is-third">
          <label class="project-form-label">变更数量：</label>
          <div class="project-form-control">
            <el-input v-model="form[group.changeKey]" type="number" :readonly="props.readonly" />
          </div>
        </div>
        <div class="project-form-item is-third">
          <label class="project-form-label">备注：</label>
          <div class="project-form-control">
            <el-input
              v-model="form[group.remarkKey]"
              type="textarea"
              :rows="1"
              :readonly="props.readonly"
              maxlength="1000"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';

.budget-group + .budget-group {
  margin-top: 8px;
}
</style>
