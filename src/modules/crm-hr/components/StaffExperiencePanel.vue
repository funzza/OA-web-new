<script setup lang="ts">
/**
 * 员工管理-三类经历面板（T-0022：/crm/staff 详细信息页签）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue:185-279（工作经历/项目经历/教育经历三个子页签：表格 + 添加/保存）
 * 列顺序与日期格式（yyyy-MM-dd）逐条对齐旧 fields 定义；
 * 教育经历学历列展示字典反查的 educationName（旧 :965-970,1044-1051）。
 */
import { computed } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { formatDateSafe } from '../composables/crmHrPure'
import type { EduFormModel, ExperienceMode, PrecvFormModel, ProjectFormModel } from '../types'
import type { StaffEducationItem, StaffPrecvItem, StaffProjectItem } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    mode: ExperienceMode
    /** 页签标题 */
    label: string
    precvs: StaffPrecvItem[]
    projects: StaffProjectItem[]
    educations: StaffEducationItem[]
    precvForm: PrecvFormModel
    projectForm: ProjectFormModel
    eduForm: EduFormModel
    educationItems: Array<{ keyValue?: string | number; valueName?: string }>
    experienceDialogVisible: boolean
  }>(),
  {
    educationItems: () => []
  }
)

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', index: number): void
  (e: 'delete', index: number): void
  (e: 'save'): void
  (e: 'experience-confirm'): void
  (e: 'update:experience-dialog-visible', val: boolean): void
}>()

/** 当前模式的本地行数据 */
const rows = computed<Array<StaffPrecvItem | StaffProjectItem | StaffEducationItem>>(() => {
  if (props.mode === 'precv') {
    return props.precvs
  }
  if (props.mode === 'project') {
    return props.projects
  }
  return props.educations
})
</script>

<template>
  <div class="experience-panel">
    <div class="panel-toolbar">
      <span class="panel-title">{{ label }}</span>
      <div class="toolbar-actions">
        <el-button type="primary" plain size="small" :icon="Plus" @click="emit('add')"
          >添加</el-button
        >
        <el-button type="primary" size="small" @click="emit('save')">保存</el-button>
      </div>
    </div>

    <OaTable :list="rows" :total="rows.length" :show-pagination="false">
      <!-- 工作经历列（旧 :723-731） -->
      <template v-if="mode === 'precv'">
        <el-table-column
          prop="companyName"
          label="公司名称"
          min-width="160"
          show-overflow-tooltip
        />
        <el-table-column prop="post" label="职务" min-width="130" show-overflow-tooltip />
        <el-table-column label="开始日期" min-width="120" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.beginDate) }}
          </template>
        </el-table-column>
        <el-table-column label="结束日期" min-width="120" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.endDate) }}
          </template>
        </el-table-column>
      </template>
      <!-- 项目经历列（旧 :743-750） -->
      <template v-else-if="mode === 'project'">
        <el-table-column label="进场时间" min-width="120" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.beginDate) }}
          </template>
        </el-table-column>
        <el-table-column label="结束时间" min-width="120" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.endDate) }}
          </template>
        </el-table-column>
        <el-table-column prop="scale" label="项目类型/规模" min-width="150" show-overflow-tooltip />
        <el-table-column prop="post" label="职务" min-width="130" show-overflow-tooltip />
      </template>
      <!-- 教育经历列（旧 :754-762） -->
      <template v-else>
        <el-table-column prop="educationName" label="学历" min-width="110" show-overflow-tooltip />
        <el-table-column prop="mode" label="教育方式" min-width="110" show-overflow-tooltip />
        <el-table-column label="教育开始日期" min-width="130" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.beginDate) }}
          </template>
        </el-table-column>
        <el-table-column label="教育结束日期" min-width="130" align="center">
          <template #default="{ row }">
            {{ formatDateSafe(row.endDate) }}
          </template>
        </el-table-column>
        <el-table-column prop="school" label="毕业院校" min-width="140" show-overflow-tooltip />
        <el-table-column prop="major" label="专业" min-width="120" show-overflow-tooltip />
      </template>

      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ $index }">
          <el-button link type="primary" size="small" @click="emit('edit', $index)">编辑</el-button>
          <el-button link type="danger" size="small" @click="emit('delete', $index)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </OaTable>

    <slot name="dialog" />
  </div>
</template>

<style scoped lang="scss">
.experience-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .panel-title {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--text);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
