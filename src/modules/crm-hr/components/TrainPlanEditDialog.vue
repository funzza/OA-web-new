<script setup lang="ts">
/**
 * 培训安排新增/编辑弹窗（T-0022：/crm/training 左栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue:71-92（弹窗字段）、:126-154（formData）、
 * :280-286（okTrain 要求组织人非空）、:457-475（打开/回填）
 * T-0064（LI-094）：重开/切换记录先走 createInitialForm() 全量重置再回填，
 * 杜绝残留上一条记录的主键 ID 与字段；ID 回填走 toFormIdValue 显式空串守卫。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { TrainPlanItem, TrainPlanSavePayload } from '@/api/crm/hr'
import type { TrainPlanFormModel } from '../types'
import { toDateInputValue, validateDateRange } from '../composables/crmHrPure'
import { buildTrainPlanPayload, toFormIdValue } from '../composables/trainingPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: TrainPlanItem | null
    organizerOptions: Array<{ value: number | string; label: string }>
  }>(),
  {
    editingRow: null,
    organizerOptions: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: TrainPlanSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改培训安排' : '添加培训安排'))

/** 全量初始表单（LI-094：重开必须整体重置，严禁残留上一条记录 seqId/字段） */
function createInitialForm(): TrainPlanFormModel {
  return { seqId: '', trainName: '', orgMan: '', beginDate: '', endDate: '' }
}

const form = reactive<TrainPlanFormModel>(createInitialForm())

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 先全量重置为初始态，再按编辑行回填：新增无残留，切换记录不串值
    const initial = createInitialForm()
    if (props.editingRow) {
      initial.seqId = toFormIdValue(props.editingRow.seqId)
      initial.trainName = props.editingRow.trainName ?? ''
      initial.orgMan = toFormIdValue(props.editingRow.orgMan)
      initial.beginDate = toDateInputValue(props.editingRow.beginDate)
      initial.endDate = toDateInputValue(props.editingRow.endDate)
    }
    Object.assign(form, initial)
  },
  { immediate: true }
)

/** 旧 okTrain = validateForm(form) && orgMan != '' */
const canSubmit = computed(() => {
  return (
    String(form.trainName ?? '').trim().length > 0 &&
    String(form.orgMan ?? '').length > 0 &&
    String(form.beginDate ?? '').length > 0 &&
    String(form.endDate ?? '').length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项（组织人必须选择）')
    return
  }
  // 旧 Training.vue:388-420：开始时间不能大于结束时间
  const rangeCheck = validateDateRange(form.beginDate, form.endDate)
  if (!rangeCheck.isOk) {
    ElMessage.warning(rangeCheck.error)
    return
  }
  const payload: TrainPlanSavePayload = buildTrainPlanPayload(form)
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="560px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-form label-width="110px" class="train-plan-form">
      <el-form-item label="培训安排名称：" required>
        <el-input
          v-model="form.trainName"
          maxlength="50"
          placeholder="请填写培训安排名称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="组织人：" required>
        <el-select v-model="form.orgMan" placeholder="请选择组织人" class="full-width">
          <el-option
            v-for="item in organizerOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="开始时间：" required>
        <el-date-picker
          v-model="form.beginDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始时间"
          class="full-width"
        />
      </el-form-item>
      <el-form-item label="结束时间：" required>
        <el-date-picker
          v-model="form.endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束时间"
          class="full-width"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.full-width {
  width: 100%;
}
</style>
