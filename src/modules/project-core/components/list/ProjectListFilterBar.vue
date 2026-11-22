<script setup lang="ts">
/**
 * 项目查询/维护筛选栏（T-0032）
 * 对照旧 Index.vue:8-156、ProjectDetail.vue:8-147。
 */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useDict } from '@/components/dict/useDict'
import { PROVINCE_SCOPE_OPTIONS, PROJECT_STATE_OPTIONS } from '../../constants'
import type { ProjectListFilterModel } from '../../types'

const props = withDefaults(defineProps<{ showCate?: boolean }>(), { showCate: true })
const model = defineModel<ProjectListFilterModel>({ required: true })
const selectedCates = defineModel<Array<string | number>>('selectedCates', { default: () => [] })
const emit = defineEmits<{ (e: 'search'): void; (e: 'reset'): void }>()

const { items: projectCateItems } = useDict('custom', () => 'projectProperty')
const showAdvanced = ref(false)

const yearOptions = computed(() => {
  const currentYear = new Date().getFullYear()
  const options: Array<{ label: string; value: string }> = [{ label: '请选择', value: '' }]
  for (let year = currentYear; year >= 1999; year -= 1)
    options.push({ label: `${year}年`, value: `${year}年` })
  return options
})

const cateOptions = computed(() =>
  projectCateItems.value.map((item) => ({
    label: String(item.valueName ?? ''),
    value: String(item.keyValue ?? '')
  }))
)

function onStartChange(value: string | null): void {
  const next = value ?? ''
  model.value.startTime = next
  if (next && model.value.endTime && next > model.value.endTime) {
    model.value.startTime = ''
    ElMessage.warning('开始时间不能晚于结束时间')
  }
}

function onEndChange(value: string | null): void {
  const next = value ?? ''
  model.value.endTime = next
  if (next && model.value.startTime && next < model.value.startTime) {
    model.value.endTime = ''
    ElMessage.warning('结束时间不能早于开始时间')
  }
}
</script>

<template>
  <div class="project-list-filter card">
    <div class="filter-main">
      <el-input
        v-model="model.projectName"
        placeholder="输入项目名称关键字查询"
        clearable
        class="filter-name"
        @keyup.enter="emit('search')"
      />
      <el-button type="primary" @click="emit('search')">查询</el-button>
      <el-button @click="emit('reset')">重置</el-button>
      <el-button type="success" plain @click="showAdvanced = !showAdvanced">{{
        showAdvanced ? '收起筛选' : '高级筛选'
      }}</el-button>
    </div>
    <div v-show="showAdvanced" class="filter-advanced">
      <el-form-item v-if="props.showCate" label="项目性质/技术等级：" class="filter-item is-wide">
        <el-select
          v-model="selectedCates"
          multiple
          filterable
          clearable
          collapse-tags
          placeholder="请选择"
        >
          <el-option
            v-for="item in cateOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="项目经理：" class="filter-item"
        ><el-input v-model="model.manager" placeholder="请输入" clearable
      /></el-form-item>
      <el-form-item label="项目总工：" class="filter-item"
        ><el-input v-model="model.engineer" placeholder="请输入" clearable
      /></el-form-item>
      <el-form-item label="承包责任人：" class="filter-item"
        ><el-input v-model="model.contractor" placeholder="请输入" clearable
      /></el-form-item>
      <el-form-item label="省内外：" class="filter-item">
        <el-select v-model="model.isProvince" placeholder="请选择">
          <el-option
            v-for="item in PROVINCE_SCOPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="项目归属地：" class="filter-item"
        ><el-input v-model="model.areaName" placeholder="请输入" clearable
      /></el-form-item>
      <el-form-item label="中标年：" class="filter-item">
        <el-select v-model="model.bidDate" placeholder="请选择">
          <el-option
            v-for="item in yearOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="工程状态：" class="filter-item">
        <el-select v-model="model.projectState" placeholder="请选择">
          <el-option
            v-for="item in PROJECT_STATE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="登记日期：" class="filter-item">
        <el-date-picker
          :model-value="model.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始时间"
          @update:model-value="onStartChange"
        />
      </el-form-item>
      <el-form-item label="至：" class="filter-item">
        <el-date-picker
          :model-value="model.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束时间"
          @update:model-value="onEndChange"
        />
      </el-form-item>
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-list-filter {
  margin-bottom: 16px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.filter-main {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.filter-name {
  width: 360px;
  max-width: 100%;
}

.filter-advanced {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.filter-item {
  width: calc(33.33% - 11px);
  margin: 0;
}

.filter-item :deep(.el-form-item__label) {
  width: 140px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.filter-item :deep(.el-form-item__content) {
  flex: 1;
  min-width: 0;
}

.filter-item.is-wide {
  width: calc(66.66% - 8px);
}

.filter-item :deep(.el-input),
.filter-item :deep(.el-select),
.filter-item :deep(.el-date-editor) {
  width: 100%;
}
</style>
