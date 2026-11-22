<script setup lang="ts">
/**
 * 员工管理-详细信息面板（T-0022：/crm/staff 第二个页签）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue:26-283（详细信息表单 + 人员附件/工作经历/项目经历/教育经历子页签）
 */
import { computed, reactive } from 'vue'
import {
  MARITAL_STATUS_OPTIONS,
  POLITICAL_STATUS_OPTIONS,
  type EduFormModel,
  type ExperienceMode,
  type PrecvFormModel,
  type ProjectFormModel,
  type StaffDetailFormModel
} from '../types'
import StaffAttachmentPanel from './StaffAttachmentPanel.vue'
import StaffExperiencePanel from './StaffExperiencePanel.vue'
import StaffExperienceDialog from './StaffExperienceDialog.vue'
import type {
  StaffEducationItem,
  StaffFileAttachItem,
  StaffPrecvItem,
  StaffProjectItem
} from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    detailForm: StaffDetailFormModel
    detailLoading: boolean
    attachTypeItems: Array<{ keyValue?: string | number; valueName?: string }>
    usedAttachTypes: Array<{ keyValue: string; valueName: string }>
    attachs: StaffFileAttachItem[]
    precvs: StaffPrecvItem[]
    projects: StaffProjectItem[]
    educations: StaffEducationItem[]
    precvForm: PrecvFormModel
    projectForm: ProjectFormModel
    eduForm: EduFormModel
    educationItems: Array<{ keyValue?: string | number; valueName?: string }>
    experienceDialogVisible: boolean
    experienceMode: ExperienceMode
  }>(),
  {
    attachTypeItems: () => [],
    usedAttachTypes: () => [],
    attachs: () => [],
    precvs: () => [],
    projects: () => [],
    educations: () => [],
    educationItems: () => []
  }
)

const emit = defineEmits<{
  (e: 'save-detail'): void
  (e: 'add-types', keys: string[]): void
  (e: 'update-attachs', typeKey: string, items: StaffFileAttachItem[]): void
  (e: 'save-attachments'): void
  (e: 'experience-add', mode: ExperienceMode): void
  (e: 'experience-edit', mode: ExperienceMode, index: number): void
  (e: 'experience-delete', mode: ExperienceMode, index: number): void
  (e: 'experience-save', mode: ExperienceMode): void
  (e: 'experience-confirm'): void
  (e: 'update:experience-dialog-visible', val: boolean): void
}>()

const dialogVisible = computed({
  get: () => props.experienceDialogVisible,
  set: (val: boolean) => emit('update:experience-dialog-visible', val)
})

/**
 * 表单本地别名：props.detailForm 为父级 composable 的 reactive 对象，
 * reactive() 对既有代理返回同一对象，故此处别名与原状态共享同一份数据（父级重载后自动同步）
 */
const detailForm = reactive(props.detailForm)
</script>

<template>
  <div v-loading="detailLoading" class="staff-detail-panel">
    <div class="detail-card">
      <div class="panel-toolbar">
        <span class="panel-title">详细信息</span>
        <el-button type="primary" size="small" @click="emit('save-detail')">保存</el-button>
      </div>

      <el-form label-width="140px" class="detail-form">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="参加工作日期：">
              <el-input v-model="detailForm.startWorkDate" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="专业领域工作年限：">
              <el-input v-model="detailForm.professionWorkYear" maxlength="20" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="专业领域管理年限：">
              <el-input v-model="detailForm.professionManageYear" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="离职时间：">
              <el-date-picker
                v-model="detailForm.departureTime"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择离职时间"
                class="full-width"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="离职原因：">
              <el-input v-model="detailForm.departureReason" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="入职日期：">
              <el-date-picker
                v-model="detailForm.inTime"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择入职日期"
                class="full-width"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="工龄：">
              <el-input v-model="detailForm.workYear" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="身份证号码：">
              <el-input
                v-model="detailForm.idCard"
                maxlength="18"
                placeholder="身份证号码,必填"
                show-word-limit
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="身份证有效期：">
              <el-input v-model="detailForm.idTerm" maxlength="50" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="婚姻状况：">
              <el-select
                v-model="detailForm.maritalStatus"
                placeholder="婚姻状况,选填"
                class="full-width"
                clearable
              >
                <el-option
                  v-for="item in MARITAL_STATUS_OPTIONS"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="政治面貌：">
          <el-select
            v-model="detailForm.politicalStatus"
            placeholder="政治面貌,选填"
            class="full-width"
            clearable
          >
            <el-option
              v-for="item in POLITICAL_STATUS_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </div>

    <el-tabs class="detail-sub-tabs">
      <el-tab-pane label="人员附件">
        <StaffAttachmentPanel
          :attach-type-items="attachTypeItems"
          :used-attach-types="usedAttachTypes"
          :attachs="attachs"
          @add-types="(keys: string[]) => emit('add-types', keys)"
          @update-attachs="
            (typeKey: string, items: StaffFileAttachItem[]) =>
              emit('update-attachs', typeKey, items)
          "
          @save="emit('save-attachments')"
        />
      </el-tab-pane>

      <el-tab-pane label="工作经历">
        <StaffExperiencePanel
          mode="precv"
          label="工作经历"
          :precvs="precvs"
          :projects="projects"
          :educations="educations"
          :precv-form="precvForm"
          :project-form="projectForm"
          :edu-form="eduForm"
          :education-items="educationItems"
          :experience-dialog-visible="experienceDialogVisible && experienceMode === 'precv'"
          @add="emit('experience-add', 'precv')"
          @edit="(index: number) => emit('experience-edit', 'precv', index)"
          @delete="(index: number) => emit('experience-delete', 'precv', index)"
          @save="emit('experience-save', 'precv')"
          @experience-confirm="emit('experience-confirm')"
          @update:experience-dialog-visible="
            (val: boolean) => emit('update:experience-dialog-visible', val)
          "
        />
      </el-tab-pane>

      <el-tab-pane label="项目经历">
        <StaffExperiencePanel
          mode="project"
          label="项目经历"
          :precvs="precvs"
          :projects="projects"
          :educations="educations"
          :precv-form="precvForm"
          :project-form="projectForm"
          :edu-form="eduForm"
          :education-items="educationItems"
          :experience-dialog-visible="experienceDialogVisible && experienceMode === 'project'"
          @add="emit('experience-add', 'project')"
          @edit="(index: number) => emit('experience-edit', 'project', index)"
          @delete="(index: number) => emit('experience-delete', 'project', index)"
          @save="emit('experience-save', 'project')"
          @experience-confirm="emit('experience-confirm')"
          @update:experience-dialog-visible="
            (val: boolean) => emit('update:experience-dialog-visible', val)
          "
        />
      </el-tab-pane>

      <el-tab-pane label="教育经历">
        <StaffExperiencePanel
          mode="edu"
          label="教育经历"
          :precvs="precvs"
          :projects="projects"
          :educations="educations"
          :precv-form="precvForm"
          :project-form="projectForm"
          :edu-form="eduForm"
          :education-items="educationItems"
          :experience-dialog-visible="experienceDialogVisible && experienceMode === 'edu'"
          @add="emit('experience-add', 'edu')"
          @edit="(index: number) => emit('experience-edit', 'edu', index)"
          @delete="(index: number) => emit('experience-delete', 'edu', index)"
          @save="emit('experience-save', 'edu')"
          @experience-confirm="emit('experience-confirm')"
          @update:experience-dialog-visible="
            (val: boolean) => emit('update:experience-dialog-visible', val)
          "
        />
      </el-tab-pane>
    </el-tabs>

    <StaffExperienceDialog
      v-model="dialogVisible"
      :mode="experienceMode"
      :precv-form="precvForm"
      :project-form="projectForm"
      :edu-form="eduForm"
      :education-items="educationItems"
      @confirm="emit('experience-confirm')"
    />
  </div>
</template>

<style scoped lang="scss">
.staff-detail-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;

  .panel-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
  }
}

.detail-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }
}

.detail-sub-tabs {
  :deep(.el-tabs__content) {
    padding-top: 8px;
  }
}

.full-width {
  width: 100%;
}
</style>
