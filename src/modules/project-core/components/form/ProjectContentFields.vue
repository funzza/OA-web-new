<script setup lang="ts">
/**
 * 项目内容 / 承包方信息字段区块（T-0032）
 * 对照旧 Edit.vue:170-252。
 */
import { useProjectFormContext } from '../../composables/useProjectForm'

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })
const form = useProjectFormContext()
</script>

<template>
  <div class="project-form-section">
    <p class="project-section-title">项目内容</p>
    <div class="project-form-grid">
      <div class="project-form-item is-full">
        <label class="project-form-label is-required">发包人：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.developer"
            type="textarea"
            :rows="1"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">合同签订日期：</label>
        <div class="project-form-control">
          <el-date-picker
            v-model="form.signDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择合同签订日期"
            :disabled="props.readonly"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label is-required">工程主要内容：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.projectContents"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">项目归属详细地址：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.address"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">施工合同变更情况：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.contractChange"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item is-full">
        <label class="project-form-label">项目专用重要条款：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.importantClause"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
    </div>
    <p class="project-section-title">承包方信息</p>
    <div class="project-form-grid">
      <div class="project-form-item is-full">
        <label class="project-form-label is-required">承包责任人：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.contractor"
            type="textarea"
            :rows="1"
            :readonly="props.readonly"
            maxlength="1000"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">承包人联系电话：</label>
        <div class="project-form-control">
          <el-input v-model="form.contractorPhone" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">承包合同签订日期：</label>
        <div class="project-form-control">
          <el-date-picker
            v-model="form.contractSignDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择承包合同签订日期"
            :disabled="props.readonly"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">承包合同总价(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.contractPrice" type="number" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">承包合同工期：</label>
        <div class="project-form-control">
          <el-input v-model="form.contractPeriod" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
