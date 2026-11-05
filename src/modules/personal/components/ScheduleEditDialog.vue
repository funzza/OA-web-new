<script setup lang="ts">
/**
 * 个人日程新增/修改弹窗组件
 * 对照旧前端：src/views/personal/show/ScheduleEdit.vue:1-260
 * 落实 LI-068：
 * 1. 标题按 editData?.schId 动态切换为「修改日程 / 新增日程」
 * 2. watch 监听弹窗打开时初始化，严禁在 computed getter 中改状态
 * 3. 起止时间回填保留完整 YYYY-MM-DD HH:mm:ss，严禁截断时分秒
 */
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  saveScheduleApi,
  updateScheduleApi,
  getCustomDictValByKeyCodeApi,
  type DictValueItem
} from '@/api'
import { useAuthStore } from '@/stores/auth'
import type { PersonalScheduleForm } from '../types'
import {
  formatScheduleDateString,
  buildScheduleSaveOrUpdatePayload,
  isPositiveValue
} from '../utils/personalPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editData?: Partial<PersonalScheduleForm> | null
    appendToBody?: boolean
  }>(),
  {
    editData: null,
    appendToBody: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const authStore = useAuthStore()
const formRef = ref<FormInstance>()
const submitting = ref(false)
const schTypeList = ref<DictValueItem[]>([])

const isEdit = computed(() => Boolean(props.editData?.schId))
const dialogTitle = computed(() => (isEdit.value ? '修改日程' : '新增日程'))

const form = reactive<PersonalScheduleForm>({
  schId: undefined,
  schTitle: '',
  schRecord: '',
  startTime: '',
  endTime: '',
  schType: '',
  schToUser: '',
  schToUserName: '',
  importance: 1
})

const rules: FormRules = {
  schTitle: [
    { required: true, message: '日程标题不能为空', trigger: 'blur' },
    { max: 30, message: '日程标题最多30个字符', trigger: 'blur' }
  ],
  schRecord: [{ required: true, message: '日程内容不能为空', trigger: 'blur' }],
  startTime: [{ required: true, message: '开始时间不能为空', trigger: 'change' }],
  endTime: [{ required: true, message: '结束时间不能为空', trigger: 'change' }],
  schType: [
    {
      required: true,
      validator: (_rule, value, callback) => {
        if (!isPositiveValue(value)) {
          callback(new Error('日程类型不能为空'))
        } else {
          callback()
        }
      },
      trigger: 'change'
    }
  ]
}

async function loadDicts() {
  try {
    const res = await getCustomDictValByKeyCodeApi('schType')
    schTypeList.value = res || []
  } catch {
    schTypeList.value = []
  }
}

onMounted(() => {
  void loadDicts()
})

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      if (props.editData && props.editData.schId) {
        form.schId = props.editData.schId
        form.schTitle = props.editData.schTitle || ''
        form.schRecord = props.editData.schRecord || ''
        form.startTime = formatScheduleDateString(props.editData.startTime)
        form.endTime = formatScheduleDateString(props.editData.endTime)
        form.schType = props.editData.schType ?? ''
        form.schToUser = props.editData.schToUser ?? authStore.userInfo?.userId ?? ''
        form.schToUserName = props.editData.schToUserName ?? authStore.userInfo?.userName ?? ''
        form.importance = props.editData.importance ?? 1
      } else {
        form.schId = undefined
        form.schTitle = ''
        form.schRecord = ''
        form.startTime = ''
        form.endTime = ''
        form.schType = ''
        form.schToUser = authStore.userInfo?.userId ?? ''
        form.schToUserName = authStore.userInfo?.userName ?? ''
        form.importance = 1
      }
      formRef.value?.clearValidate()
    }
  },
  { immediate: true }
)

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()

  if (form.startTime && form.endTime) {
    const startMs = new Date(form.startTime).getTime()
    const endMs = new Date(form.endTime).getTime()
    if (startMs > endMs) {
      ElMessage.warning('开始时间不能晚于结束时间')
      return
    }
  }

  submitting.value = true
  try {
    const payload = buildScheduleSaveOrUpdatePayload(form, {
      userId: authStore.userInfo?.userId,
      userName: authStore.userInfo?.userName
    })

    if (form.schId) {
      await updateScheduleApi(payload)
      ElMessage.success('修改日程成功！')
    } else {
      await saveScheduleApi(payload)
      ElMessage.success('新增日程成功！')
    }
    emit('success')
    emit('update:modelValue', false)
  } finally {
    submitting.value = false
  }
}

function handleCancel() {
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="modelValue"
    :title="dialogTitle"
    width="560px"
    :append-to-body="appendToBody"
    :confirm-loading="submitting"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @cancel="handleCancel"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="100px"
      label-position="right"
      class="schedule-edit-form"
    >
      <el-form-item label="标题：" prop="schTitle">
        <el-input
          v-model="form.schTitle"
          maxlength="30"
          show-word-limit
          placeholder="请输入日程标题"
        />
      </el-form-item>
      <el-form-item label="内容：" prop="schRecord">
        <el-input v-model="form.schRecord" type="textarea" :rows="3" placeholder="请输入日程内容" />
      </el-form-item>
      <el-form-item label="开始时间：" prop="startTime">
        <el-date-picker
          v-model="form.startTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择开始时间"
          class="schedule-date-picker"
        />
      </el-form-item>
      <el-form-item label="结束时间：" prop="endTime">
        <el-date-picker
          v-model="form.endTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择结束时间"
          class="schedule-date-picker"
        />
      </el-form-item>
      <el-form-item label="日程类型：" prop="schType">
        <el-select v-model="form.schType" placeholder="请选择日程类型" class="schedule-type-select">
          <el-option
            v-for="item in schTypeList"
            :key="String(item.keyValue ?? item.valueId ?? '')"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="执行人：" prop="schToUserName">
        <el-input v-model="form.schToUserName" readonly disabled />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.schedule-edit-form {
  padding: 8px 16px 0 0;
}

.schedule-date-picker,
.schedule-type-select {
  width: 100%;
}
</style>
