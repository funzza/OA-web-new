<script setup lang="ts">
/**
 * 项目说明字段区块（T-0032）
 * 对照旧 Edit.vue:648-678、Detail.vue:643-673。
 */
import { useProjectFormContext } from '../../composables/useProjectForm'

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })
const form = useProjectFormContext()
</script>

<template>
  <div class="project-form-section">
    <p class="project-section-title">项目说明</p>
    <div class="project-form-grid">
      <div class="project-form-item is-full">
        <label class="project-form-label">项目设立银行账户情况说明：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.accountStatement"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">网银开通情况：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.cyberBank"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">公司配发项目用章：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.projectSeal"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">项目备注说明：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.projectRemark"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
