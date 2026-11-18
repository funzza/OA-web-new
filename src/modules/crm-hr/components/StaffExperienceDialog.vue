<script setup lang="ts">
/**
 * 员工管理-三类经历弹窗（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue:287-410（工作经历/项目经历/教育经历三个弹窗）
 * 落实 LI-093 ④：三个弹窗各自绑定自身表单与确定处理（旧 :288,329 的 :okDisabled 误绑教育表单 okEdu）。
 */
import { computed, reactive } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { toOptionNumber } from '../composables/crmHrPure'
import type { EduFormModel, ExperienceMode, PrecvFormModel, ProjectFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    mode: ExperienceMode
    precvForm: PrecvFormModel
    projectForm: ProjectFormModel
    eduForm: EduFormModel
    /** 学历字典选项（教育经历下拉） */
    educationItems: Array<{ keyValue?: string | number; valueName?: string }>
  }>(),
  {
    educationItems: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => {
  if (props.mode === 'precv') {
    return '工作经历'
  }
  if (props.mode === 'project') {
    return '项目经历'
  }
  return '教育经历'
})

/**
 * 表单本地别名：三个表单均为父级 composable 的 reactive 对象，
 * reactive() 对既有代理返回同一对象，别名与原状态共享数据（父级打开弹窗前的重置自动生效）
 */
const precvForm = reactive(props.precvForm)
const projectForm = reactive(props.projectForm)
const eduForm = reactive(props.eduForm)
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="560px"
    @confirm="emit('confirm')"
    @cancel="visible = false"
  >
    <!-- 工作经历（旧 :460-489 fromPrecv：公司名称/职务/开始日期/结束日期均必填） -->
    <el-form v-if="mode === 'precv'" label-width="110px" class="experience-form">
      <el-form-item label="公司名称：" required>
        <el-input
          v-model="precvForm.companyName"
          maxlength="20"
          placeholder="请输入公司名称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="职务：" required>
        <el-input
          v-model="precvForm.post"
          maxlength="20"
          placeholder="请输入职务"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="开始日期：" required>
        <el-date-picker
          v-model="precvForm.beginDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="结束日期：" required>
        <el-date-picker
          v-model="precvForm.endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束日期"
          class="full-width"
        />
      </el-form-item>
    </el-form>

    <!-- 项目经历（旧 :536-566 formProjectData：进场/出场时间必填，类型规模与职务选填） -->
    <el-form v-else-if="mode === 'project'" label-width="110px" class="experience-form">
      <el-form-item label="进场时间：" required>
        <el-date-picker
          v-model="projectForm.beginDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="出场时间：" required>
        <el-date-picker
          v-model="projectForm.endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="项目类型/规模：">
        <el-input v-model="projectForm.scale" maxlength="30" />
      </el-form-item>
      <el-form-item label="职务：">
        <el-input v-model="projectForm.post" maxlength="20" />
      </el-form-item>
    </el-form>

    <!-- 教育经历（旧 :493-535 formEducation：学历/教育方式/起止日期/专业必填，毕业院校选填） -->
    <el-form v-else label-width="110px" class="experience-form">
      <el-form-item label="学历：" required>
        <el-select v-model="eduForm.education" placeholder="请选择学历" class="full-width">
          <el-option
            v-for="item in educationItems"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="toOptionNumber(item.keyValue, '')"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="教育方式：" required>
        <el-input v-model="eduForm.mode" maxlength="30" />
      </el-form-item>
      <el-form-item label="教育开始日期：" required>
        <el-date-picker
          v-model="eduForm.beginDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择教育开始日期"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="教育结束日期：" required>
        <el-date-picker
          v-model="eduForm.endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择教育结束日期"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="毕业院校：">
        <el-input v-model="eduForm.school" maxlength="30" />
      </el-form-item>
      <el-form-item label="专业：" required>
        <el-input v-model="eduForm.major" maxlength="20" placeholder="请输入专业" show-word-limit />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.experience-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }
}

.full-width {
  width: 100%;
}
</style>
