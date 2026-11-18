<template>
  <el-dialog
    :model-value="visible"
    title="新增工作日程"
    width="520px"
    class="schedule-create-dialog"
    destroy-on-close
    @update:model-value="emit('update:visible', $event)"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px" size="default">
      <el-form-item label="日程标题" prop="schTitle">
        <el-input
          v-model.trim="form.schTitle"
          placeholder="请输入日程标题"
          maxlength="30"
          clearable
        />
      </el-form-item>

      <el-form-item label="日程类型" prop="schType">
        <el-select
          v-model="form.schType"
          placeholder="请选择日程类型"
          class="w-full"
          :loading="dictLoading"
        >
          <el-option
            v-for="item in schTypeList"
            :key="String(item.valueId || item.keyValue || '')"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="开始时间" prop="startTime">
        <el-date-picker
          v-model="form.startTime"
          type="datetime"
          placeholder="选择开始时间"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DD HH:mm:ss"
          class="w-full"
        />
      </el-form-item>

      <el-form-item label="结束时间" prop="endTime">
        <el-date-picker
          v-model="form.endTime"
          type="datetime"
          placeholder="选择结束时间"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DD HH:mm:ss"
          class="w-full"
        />
      </el-form-item>

      <el-form-item label="日程内容" prop="schRecord">
        <el-input
          v-model="form.schRecord"
          type="textarea"
          :rows="3"
          placeholder="请输入日程详细说明"
        />
      </el-form-item>

      <el-form-item label="执行人">
        <el-input :model-value="authStore.userInfo?.userName ?? ''" readonly />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="emit('update:visible', false)">取 消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit"> 提 交 </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { getCustomDictValByKeyCodeApi, saveScheduleApi, type DictValueItem } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { buildSchedulePayload, getTimeOrderError, isPositiveValue } from '../composables/schedule'

const props = withDefaults(
  defineProps<{
    visible: boolean
  }>(),
  {
    visible: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'success'): void
}>()

const authStore = useAuthStore()
const formRef = ref<FormInstance>()
const schTypeList = ref<DictValueItem[]>([])
const dictLoading = ref<boolean>(false)
const submitting = ref<boolean>(false)

/** 新增工作日程表单 */
interface ScheduleCreateForm {
  schTitle: string
  schType: string
  startTime: string
  endTime: string
  schRecord: string
}

/** 新增态全量初始表单：弹窗重开的唯一权威重置来源（铁律⑤） */
function createInitialForm(): ScheduleCreateForm {
  return {
    schTitle: '',
    schType: '',
    startTime: '',
    endTime: '',
    schRecord: ''
  }
}

const form = reactive<ScheduleCreateForm>(createInitialForm())

const validateTimeOrder = (field: 'startTime' | 'endTime') => {
  return (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
    const message = getTimeOrderError(field, form.startTime, form.endTime)
    callback(message ? new Error(message) : undefined)
  }
}

const validateSchType = (_rule: unknown, value: unknown, callback: (error?: Error) => void) => {
  callback(isPositiveValue(value) ? undefined : new Error('日程类型不合法'))
}

const rules: FormRules = {
  schTitle: [{ required: true, message: '日程标题不能为空', trigger: 'blur' }],
  schType: [
    { required: true, message: '请选择日程类型', trigger: 'change' },
    { validator: validateSchType, trigger: 'change' }
  ],
  startTime: [
    { required: true, message: '请选择开始时间', trigger: 'change' },
    { validator: validateTimeOrder('startTime'), trigger: 'change' }
  ],
  endTime: [
    { required: true, message: '请选择结束时间', trigger: 'change' },
    { validator: validateTimeOrder('endTime'), trigger: 'change' }
  ],
  schRecord: [{ required: true, message: '日程内容不能为空', trigger: 'blur' }]
}

async function loadSchTypes(): Promise<void> {
  dictLoading.value = true
  try {
    const res = await getCustomDictValByKeyCodeApi('schType')
    schTypeList.value = res || []
  } catch {
    schTypeList.value = []
  } finally {
    dictLoading.value = false
  }
}

onMounted(() => {
  void loadSchTypes()
})

watch(
  () => props.visible,
  (val) => {
    if (val) {
      // 铁律⑤：重开时全量重置，严禁残留上一条记录的标题、类型与时间
      Object.assign(form, createInitialForm())
      formRef.value?.clearValidate()
      if (schTypeList.value.length === 0) {
        void loadSchTypes()
      }
    }
  }
)

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const payload = buildSchedulePayload(
      {
        schTitle: form.schTitle,
        schRecord: form.schRecord,
        startTime: form.startTime,
        endTime: form.endTime,
        schType: form.schType
      },
      {
        userId: authStore.userInfo?.userId,
        userName: authStore.userInfo?.userName
      }
    )

    await saveScheduleApi(payload)
    ElMessage.success('新增日程成功')
    emit('update:visible', false)
    emit('success')
  } catch {
    // 拦截器提示
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.w-full {
  width: 100%;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
