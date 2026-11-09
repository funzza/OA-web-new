<script setup lang="ts">
/**
 * 培训记录新增/编辑弹窗（T-0022：/crm/training 右栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue:93-116（弹窗字段）、:155-194（recordData）、
 * :287-289（okActv）、:520-538,554-585（打开/回填/保存）
 * LI-094 ①：旧 onRecordOk:554-563 在 `let data` 声明前调用 validateForm(data) 抛 ReferenceError，
 * 培训记录新增/修改完全不可用；新实现先组装载荷再校验/提交，保存链路正常。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { toDateInputValue, validateDateRange } from '../composables/crmHrPure'
import { buildTrainRecordPayload } from '../composables/trainingPure'
import type { TrainRecordItem, TrainRecordSavePayload } from '@/api/crm/hr'
import type { TrainRecordFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: TrainRecordItem | null
  }>(),
  {
    editingRow: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: TrainRecordSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改培训记录' : '添加培训记录'))

/** 旧 recordData：5 个必填字段 */
function createForm() {
  return {
    seqId: '',
    trainName: '',
    beginDate: '',
    endDate: '',
    checkResult: '',
    appraisalResult: ''
  }
}

const form = reactive<TrainRecordFormModel>(createForm())

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      if (props.editingRow) {
        form.seqId = props.editingRow.seqId ?? ''
        form.trainName = props.editingRow.trainName ?? ''
        form.beginDate = toDateInputValue(props.editingRow.beginDate)
        form.endDate = toDateInputValue(props.editingRow.endDate)
        form.checkResult = props.editingRow.checkResult ?? ''
        form.appraisalResult = props.editingRow.appraisalResult ?? ''
      } else {
        Object.assign(form, createForm())
      }
    }
  },
  { immediate: true }
)

/** 旧 okActv = validateForm(recform)：5 个字段全部必填 */
const canSubmit = computed(() => {
  return (
    String(form.trainName ?? '').trim().length > 0 &&
    String(form.beginDate ?? '').length > 0 &&
    String(form.endDate ?? '').length > 0 &&
    String(form.checkResult ?? '').trim().length > 0 &&
    String(form.appraisalResult ?? '').trim().length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项')
    return
  }
  // 旧 Training.vue:388-420：开始时间不能大于结束时间
  const rangeCheck = validateDateRange(form.beginDate, form.endDate)
  if (!rangeCheck.isOk) {
    ElMessage.warning(rangeCheck.error)
    return
  }
  // 旧 Training.vue:569-571：日期提交时转 epoch 毫秒（经 trainingPure 统一转换）
  const payload: TrainRecordSavePayload = buildTrainRecordPayload(form)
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
    <el-form label-width="110px" class="train-record-form">
      <el-form-item label="培训活动名称：" required>
        <el-input
          v-model="form.trainName"
          maxlength="50"
          placeholder="请填写培训活动名称"
          show-word-limit
        />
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
      <el-form-item label="考核情况：" required>
        <el-input
          v-model="form.checkResult"
          maxlength="50"
          placeholder="请填写考核情况"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="考评情况：" required>
        <el-input
          v-model="form.appraisalResult"
          maxlength="50"
          placeholder="请填写考评情况"
          show-word-limit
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
