<script setup lang="ts">
/**
 * 投标人员 / 变更人员字段区块（T-0032）
 * 对照旧 Edit.vue:122-169；必填：投标项目经理、投标项目总工。
 */
import { useProjectFormContext } from '../../composables/useProjectForm'

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })
const form = useProjectFormContext()
</script>

<template>
  <div class="project-form-section">
    <p class="project-section-title">投标人员</p>
    <div class="project-form-grid">
      <div class="project-form-item">
        <label class="project-form-label is-required">投标项目经理：</label>
        <div class="project-form-control">
          <el-input v-model="form.manager" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">投标项目总工：</label>
        <div class="project-form-control">
          <el-input v-model="form.engineer" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">投标管理人员：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.leaderManager"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
          />
        </div>
      </div>
    </div>
    <p class="project-section-title">变更人员</p>
    <div class="project-form-grid">
      <div class="project-form-item">
        <label class="project-form-label">变更项目经理：</label>
        <div class="project-form-control">
          <el-input v-model="form.changeManager" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">变更项目总工：</label>
        <div class="project-form-control">
          <el-input v-model="form.changeEngineer" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">变更管理人员：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.changeLeaderManager"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
