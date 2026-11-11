<script setup lang="ts">
/**
 * 合同台账项目索引筛选栏（任务卡 T-0034）
 * 旧 ContractIndex.vue:5-113：项目名称关键字 + 高级筛选（工程类别多选/项目经理/中标年/工程状态/中标日期起止）
 * 起止日期联动校验见旧 :334-351。
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Refresh, ArrowDown } from '@element-plus/icons-vue'
import type { ProjectIndexForm } from '../types'
import { PROJECT_STATE_OPTIONS } from '../types'

const props = defineProps<{
  modelValue: ProjectIndexForm
  cateOptions: Array<{ label: string; value: string }>
  yearOptions: string[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: ProjectIndexForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
const showAdvanced = ref(false)

const cateValues = computed<string[]>({
  get: () => (form.projectCates ? form.projectCates.split(',') : []),
  set: (values: string[]) => {
    form.projectCates = values.join(',')
    emit('update:modelValue', form)
  }
})

function validateDateRange() {
  if (form.startTime && form.endTime && form.startTime > form.endTime) {
    ElMessage.warning('开始时间不能晚于结束时间')
    form.startTime = ''
  }
  if (form.endTime && form.startTime && form.endTime < form.startTime) {
    ElMessage.warning('结束时间不能早于开始时间')
    form.endTime = ''
  }
}

function onSearch() {
  validateDateRange()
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

function onReset() {
  emit('reset')
}
</script>

<template>
  <div class="oa-search-bar card project-filter">
    <div class="filter-main">
      <el-input
        v-model="form.projectName"
        placeholder="输入项目名称关键字查询"
        clearable
        class="keyword-input"
        @keyup.enter="onSearch"
      />
      <el-button type="primary" @click="onSearch">
        <el-icon><Search /></el-icon>
        <span>查询</span>
      </el-button>
      <el-button type="success" @click="showAdvanced = !showAdvanced">
        <el-icon><ArrowDown /></el-icon>
        <span>高级筛选</span>
      </el-button>
    </div>
    <div v-show="showAdvanced" class="filter-advanced">
      <el-form label-width="96px" class="advanced-form">
        <el-form-item label="工程类别">
          <el-select v-model="cateValues" multiple placeholder="请选择" class="wide-select">
            <el-option
              v-for="item in props.cateOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="项目经理">
          <el-input v-model="form.manager" placeholder="请输入.." clearable />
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
        <el-form-item label="中标日期起">
          <el-date-picker
            v-model="form.startTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择开始时间"
            clearable
          />
        </el-form-item>
        <el-form-item label="至">
          <el-date-picker
            v-model="form.endTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择结束时间"
            clearable
          />
        </el-form-item>
      </el-form>
      <div class="advanced-actions">
        <el-button type="primary" @click="onSearch">
          <el-icon><Search /></el-icon>
          <span>查询</span>
        </el-button>
        <el-button type="warning" @click="onReset">
          <el-icon><Refresh /></el-icon>
          <span>重置</span>
        </el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-filter {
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

.wide-select {
  width: 100%;
}

.advanced-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
