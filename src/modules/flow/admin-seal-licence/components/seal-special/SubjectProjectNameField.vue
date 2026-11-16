<script setup lang="ts">
/**
 * 检测业务报告出具审批：项目名称双模式控件（下拉选择 / 手动输入）
 * 对照旧前端：admin_office/ProjectCachetSubjectReport.vue:75-94,471-473,944-957
 * - 默认为下拉选择模式；「手动输入」按钮切文本输入、「下拉选择」按钮切回下拉，
 *   切换时由调用方清空 projectId/subjectId/projectName/subjectName
 * - 下拉模式下以搜索输入框叠加项目下拉（旧 :81-83 的 input + select 叠加实现），
 *   搜索词过滤规则为 text.split(query).length > 1（旧 filterOptions :460-470）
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
    placeholder: '输入关键词筛选   点击右侧箭头展开项目列表',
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

function onSelectChange(val: string | number | null | undefined) {
  const next = (val ?? '') as string | number
  emit('update:projectId', next)
  emit('change', next)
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
      @update:model-value="(val) => emit('update:projectName', String(val ?? ''))"
    />
    <!-- 下拉选择模式：搜索输入框叠加项目下拉 -->
    <div v-else class="project-search-select">
      <el-select
        :model-value="selectValue"
        placeholder="请选择项目"
        clearable
        class="project-select"
        @update:model-value="onSelectChange"
      >
        <el-option
          v-for="opt in projectOptions"
          :key="String(opt.value)"
          :label="opt.text"
          :value="opt.value"
        />
      </el-select>
      <el-input
        :model-value="searchQuery"
        :placeholder="placeholder"
        class="search-overlay-input"
        @update:model-value="(val) => emit('update:searchQuery', String(val ?? ''))"
      />
    </div>
    <el-button v-if="!manualMode" :disabled="!isFormEdit" @click="emit('toggleManual')">
      手动输入
    </el-button>
    <el-button v-else :disabled="!isFormEdit" @click="emit('toggleSelect')">下拉选择</el-button>
  </div>
</template>

<style scoped lang="scss">
.subject-project-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  .project-search-select {
    position: relative;
    flex: 1;
    min-width: 0;

    .project-select {
      width: 100%;
    }

    /* 搜索输入框叠加在下拉左侧（旧 :81-83 同款叠加实现），仅承载搜索词与提示文案 */
    .search-overlay-input {
      position: absolute;
      left: 0;
      top: 0;
      width: calc(100% - 40px);

      :deep(.el-input__wrapper) {
        box-shadow: none;
        background-color: transparent;
      }
    }
  }
}
</style>
