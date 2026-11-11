<script setup lang="ts">
/**
 * 合同登记项目筛选栏（任务卡 T-0034）
 * 旧 ContractRegister.vue:5-145：项目名称关键字 + 高级筛选（项目经理/项目总工/承包责任人/
 * 省内外/项目归属地/中标年/工程状态/登记日期起止）。
 */
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { ProjectIndexForm } from '../types'
import { PROJECT_STATE_OPTIONS } from '../types'

const props = defineProps<{
  modelValue: ProjectIndexForm
  yearOptions: string[]
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: ProjectIndexForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
const showAdvanced = ref(false)

function onSearch() {
  if (form.startTime && form.endTime && form.startTime > form.endTime) {
    ElMessage.warning('开始时间不能晚于结束时间')
    form.startTime = ''
  }
  if (form.endTime && form.startTime && form.endTime < form.startTime) {
    ElMessage.warning('结束时间不能早于开始时间')
    form.endTime = ''
  }
  emit('search')
}

watch(
  () => form.startTime,
  (value) => {
    if (value && form.endTime && value > form.endTime) {
      ElMessage.warning('开始时间不能晚于结束时间')
      form.startTime = ''
    }
  }
)

watch(
  () => form.endTime,
  (value) => {
    if (value && form.startTime && value < form.startTime) {
      ElMessage.warning('结束时间不能早于开始时间')
      form.endTime = ''
    }
  }
)
</script>

<template>
  <div class="oa-search-bar card register-filter">
    <div class="filter-main">
      <el-input
        v-model="form.projectName"
        placeholder="输入项目名称关键字查询"
        clearable
        class="keyword-input"
        @keyup.enter="onSearch"
      />
      <el-button type="primary" @click="onSearch">查询</el-button>
      <el-button type="success" @click="showAdvanced = !showAdvanced">高级筛选</el-button>
    </div>
    <div v-show="showAdvanced" class="filter-advanced">
      <el-form label-width="96px" class="advanced-form">
        <el-form-item label="项目经理">
          <el-input v-model="form.manager" placeholder="请输入.." clearable />
        </el-form-item>
        <el-form-item label="项目总工">
          <el-input v-model="form.engineer" placeholder="请输入.." clearable />
        </el-form-item>
        <el-form-item label="承包责任人">
          <el-input v-model="form.contractor" placeholder="请输入.." clearable />
        </el-form-item>
        <el-form-item label="省内外">
          <el-select v-model="form.isProvince" placeholder="请选择" clearable>
            <el-option label="请选择" value="" />
            <el-option label="省内" value="1" />
            <el-option label="省外" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="项目归属地">
          <el-input v-model="form.areaName" placeholder="请输入.." clearable />
        </el-form-item>
        <el-form-item label="中标年">
          <el-select v-model="form.bidDate" placeholder="请选择" clearable>
            <el-option v-for="year in props.yearOptions" :key="year" :label="year" :value="year" />
          </el-select>
        </el-form-item>
        <el-form-item label="工程状态">
          <el-select v-model="form.projectState" placeholder="请选择" clearable>
            <el-option
              v-for="item in PROJECT_STATE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="登记日期">
          <el-date-picker
            v-model="form.startTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="开始时间"
            clearable
          />
        </el-form-item>
        <el-form-item label="至">
          <el-date-picker
            v-model="form.endTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="结束时间"
            clearable
          />
        </el-form-item>
      </el-form>
      <div class="advanced-actions">
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="warning" @click="emit('reset')">重置</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.register-filter {
  padding: 16px 20px;
}

.filter-main {
  display: flex;
  gap: 8px;
  align-items: center;
}

.keyword-input {
  max-width: 360px;
}

.filter-advanced {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.advanced-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px 16px;
}

.advanced-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
