<script setup lang="ts">
/**
 * 假期录入新增/编辑弹窗（任务卡 T-0023，三类假期录入页共用）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - VacationEdit.vue:99-143,164-198,414-445（加班评优假：员工/类型/天数/有效截止日期/备注）
 * - ExpatriateVacationEdit.vue:77-104,127-157,369-396（外派调休假：员工/天数/备注，holType 固定 2）
 * - usedVacationEdit.vue:68-103,122-152,338-362（已休假期：员工/假期类型/已修天数/备注）
 *
 * LI-095 修复：有效截止日期改用 el-date-picker（旧 VacationEdit.vue:127 的 vue-datepicker-local
 * 未注册导致日期选不出值）；表单重置改用模块级默认模型（旧 this.formData 误用致 form 被置 undefined）。
 * 选人复用现有 OaStaffPickerDialog（旧三页弹窗 Tab2 内嵌 ValidStaffSelector → /staff/base/valid/page）。
 */
import { computed, ref } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { StaffItem } from '@/api/staff'
import type {
  HolidayRecordFormModel,
  ManuallyUsedVacationFormModel,
  VacationEntryKind,
  VacationRecordDialogMode
} from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 打开模式：新增 / 修改 */
    mode: VacationRecordDialogMode
    /** 页面类型：加班评优假 / 外派调休假 / 已休假期 */
    kind: VacationEntryKind
    /** 表单模型（父组件持有，弹窗直接修改） */
    form: HolidayRecordFormModel | ManuallyUsedVacationFormModel
    saving?: boolean
    /** 已休假期页的假期类型下拉选项（0 评优奖励假/1 加班调休假/2 年假/3 外派调休假） */
    holidayTypeOptions?: Array<{ value: number | string; label: string }>
  }>(),
  { saving: false, holidayTypeOptions: () => [] }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
  (e: 'staff-selected', staff: { staffId: number | string; staffName: string }): void
}>()

/** 加班评优假/外派调休假表单视图（holDay/cutOffDate 字段） */
const holidayForm = computed(() => props.form as HolidayRecordFormModel)
/** 已休假期表单视图（holidayDays/holidayType/note 字段） */
const usedForm = computed(() => props.form as ManuallyUsedVacationFormModel)

/** 弹窗标题（旧 VacationEdit.vue:236/364「新增假期录入/修改假期录入」；已休假期页取旧 :387 死代码意图文案） */
const dialogTitle = computed(() => {
  if (props.kind === 'used') {
    return props.mode === 'add' ? '新增已修假期记录' : '修改已修假期记录'
  }
  return props.mode === 'add' ? '新增假期录入' : '修改假期录入'
})

/** 编辑态禁用员工改选（旧 :365 lockSelectStaff） */
const staffLocked = computed(() => props.mode === 'edit')

const staffPickerVisible = ref(false)

/** el-input-number 仅接受数字：表单空值（undefined/''）转为 undefined，其余转数字 */
function toNumberOrUndefined(value: number | string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined
  const num = Number(value)
  return Number.isNaN(num) ? undefined : num
}

/** 选人回填（旧 onUserRowClick：写 staffId/staffName；经事件交由父组件更新表单，避免直接改 props） */
function handleStaffConfirm(selection: StaffItem | StaffItem[]) {
  const row = Array.isArray(selection) ? selection[0] : selection
  if (!row) return
  emit('staff-selected', { staffId: row.staffId, staffName: row.staffName ?? '' })
  staffPickerVisible.value = false
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="dialogTitle"
    width="560px"
    :confirm-loading="props.saving"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="emit('confirm')"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="110px" class="vacation-record-form">
      <el-form-item label="选择员工：" required>
        <div class="staff-picker">
          <el-input :model-value="props.form.staffName" readonly placeholder="请选择员工" />
          <el-button type="primary" :disabled="staffLocked" @click="staffPickerVisible = true">
            选择员工
          </el-button>
        </div>
      </el-form-item>

      <!-- 加班评优假录入：休假类型可选（0 评优奖励假 / 1 加班调休假，旧 VacationEdit.vue:240-244；必选校验见旧 checkData :454-457） -->
      <el-form-item v-if="props.kind === 'overtime'" label="休假类型：" required>
        <el-select v-model="holidayForm.holType" placeholder="请选择休假类型" class="type-select">
          <el-option label="评优奖励假" :value="0" />
          <el-option label="加班调休假" :value="1" />
        </el-select>
      </el-form-item>

      <!-- 已休假期录入：假期类型下拉（旧 usedVacationEdit.vue:198-204 硬编码选项） -->
      <el-form-item v-if="props.kind === 'used'" label="休假类型：" required>
        <el-select v-model="usedForm.holidayType" placeholder="请选择假期类型" class="type-select">
          <el-option
            v-for="item in props.holidayTypeOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <!-- 可休天数（加班评优假/外派调休假，旧 form.holDay） -->
      <el-form-item v-if="props.kind !== 'used'" label="可休天数：" required>
        <el-input-number
          :model-value="toNumberOrUndefined(holidayForm.holDay)"
          :min="0"
          :step="0.5"
          :precision="1"
          class="day-input"
          @update:model-value="(val) => (holidayForm.holDay = val ?? undefined)"
        />
      </el-form-item>

      <!-- 已修天数（已休假期录入，旧 form.holidayDays；标签沿用旧文案） -->
      <el-form-item v-if="props.kind === 'used'" label="已修天数：" required>
        <el-input-number
          :model-value="toNumberOrUndefined(usedForm.holidayDays)"
          :min="0"
          :step="0.5"
          :precision="1"
          class="day-input"
          @update:model-value="(val) => (usedForm.holidayDays = val ?? undefined)"
        />
      </el-form-item>

      <!-- 有效截止日期（仅加班评优假录入页有，旧 VacationEdit.vue:125-129；LI-095 换 el-date-picker） -->
      <el-form-item v-if="props.kind === 'overtime'" label="有效截止日期：" required>
        <el-date-picker
          v-model="holidayForm.cutOffDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择假期有效截止日期"
          class="date-input"
        />
      </el-form-item>

      <el-form-item label="备注：">
        <el-input
          v-if="props.kind === 'used'"
          v-model="usedForm.note"
          type="textarea"
          :rows="3"
          maxlength="200"
          placeholder="请输入备注"
        />
        <el-input
          v-else
          v-model="holidayForm.remark"
          type="textarea"
          :rows="3"
          maxlength="200"
          placeholder="请输入备注"
        />
      </el-form-item>
    </el-form>
  </OaDialog>

  <!-- 选人弹窗：复用通用组件，validOnly 对齐旧 ValidStaffSelector 的 /staff/base/valid/page -->
  <OaStaffPickerDialog
    v-model="staffPickerVisible"
    title="选择员工"
    :valid-only="true"
    width="860px"
    @confirm="handleStaffConfirm"
  />
</template>

<style scoped lang="scss">
.vacation-record-form {
  padding-top: 12px;
}

.staff-picker {
  display: flex;
  width: 100%;
  gap: 8px;
}

.type-select,
.date-input {
  width: 100%;
}

.day-input {
  width: 180px;
}
</style>
