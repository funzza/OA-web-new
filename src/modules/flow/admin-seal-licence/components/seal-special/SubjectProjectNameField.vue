<script setup lang="ts">
/**
 * 检测业务报告出具审批：项目名称双模式控件（原生可搜索下拉 / 手动输入）
 * 对照旧前端：admin_office/ProjectCachetSubjectReport.vue:75-94,471-473,944-957
 * - 默认为下拉选择模式；「手动输入」按钮切文本输入、「下拉选择」按钮切回下拉，
 *   切换时由调用方清空 projectId/subjectId/projectName/subjectName
 * - 使用原生 el-select filterable + :filter-method 承接旧前端关键词筛选
 *   （搜索词过滤规则沿用父级 filterSubjectReportProjects：text.split(query).length > 1），
 *   彻底消除旧版双输入框叠加导致的占位符重叠乱码与下拉无法展开问题
 */
import { computed } from 'vue'
import type { SubjectReportProjectOption } from '../../types'

const props = withDefaults(
  defineProps<{
    projectId?: string | number
    projectName?: string
    searchQuery?: string
    projectOptions?: SubjectReportProjectOption[]
    placeholder?: string
    isFormEdit?: boolean
    manualMode?: boolean
  }>(),
  {
    projectId: '',
    projectName: '',
    searchQuery: '',
    projectOptions: () => [],
    placeholder: '请选择项目（支持输入关键词筛选）',
    isFormEdit: false,
    manualMode: false
  }
)

const emit = defineEmits<{
  (e: 'update:projectId', val: string | number): void
  (e: 'update:projectName', val: string): void
  (e: 'update:searchQuery', val: string): void
  (e: 'change', val: string | number): void
  (e: 'toggleManual'): void
  (e: 'toggleSelect'): void
}>()

const selectValue = computed<string | number | undefined>(() => {
  const raw = props.projectId
  return raw === '' || raw === null || raw === undefined ? undefined : raw
})

function handleFilter(query: string) {
  emit('update:searchQuery', query ?? '')
}

function onVisibleChange(visible: boolean) {
  if (!visible && props.searchQuery) {
    emit('update:searchQuery', '')
  }
}

function onSelectChange(val: string | number | null | undefined) {
  const next = (val ?? '') as string | number
  emit('update:projectId', next)
  emit('change', next)
  emit('update:searchQuery', '')
}
</script>

<template>
  <div class="subject-project-field">
    <!-- 手动输入模式 -->
    <el-input
      v-if="manualMode"
      :model-value="projectName"
      :readonly="!isFormEdit"
      placeholder="请输入项目名称"
      class="project-control"
      @update:model-value="(val) => emit('update:projectName', String(val ?? ''))"
    />
    <!-- 下拉选择模式：单一原生可筛选 el-select -->
    <el-select
      v-else
      :model-value="selectValue"
      :placeholder="placeholder"
      filterable
      :filter-method="handleFilter"
      clearable
      :disabled="!isFormEdit"
      class="project-control project-select"
      @update:model-value="onSelectChange"
      @visible-change="onVisibleChange"
    >
      <el-option
        v-for="opt in projectOptions"
        :key="String(opt.value)"
        :label="opt.text"
        :value="opt.value"
      />
    </el-select>
    <el-button
      v-if="!manualMode"
      plain
      :disabled="!isFormEdit"
      class="mode-toggle-btn"
      @click="emit('toggleManual')"
    >
      手动输入
    </el-button>
    <el-button
      v-else
      plain
      :disabled="!isFormEdit"
      class="mode-toggle-btn"
      @click="emit('toggleSelect')"
    >
      下拉选择
    </el-button>
  </div>
</template>

<style scoped lang="scss">
.subject-project-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  .project-control {
    flex: 1;
    min-width: 0;
  }

  .mode-toggle-btn {
    flex: none;
  }
}
</style>
