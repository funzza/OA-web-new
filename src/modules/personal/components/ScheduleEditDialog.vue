<script setup lang="ts">
/**
 * 个人日程新增/修改弹窗组件
 * 对照旧前端：src/views/personal/show/ScheduleEdit.vue:1-260
 * 落实 LI-068：
 * 1. 标题按 editData?.schId 动态切换为「修改日程 / 新增日程」
 * 2. watch 监听弹窗打开时初始化，严禁在 computed getter 中改状态
 * 3. 起止时间回填保留完整 YYYY-MM-DD HH:mm:ss，严禁截断时分秒
 * 4. 重开经 createInitialForm() 全量重置，严禁残留上一条记录的主键与字段（铁律⑤）
 * 5. 弹窗挂载 body：依赖 OaDialog 的 append-to-body 默认 true，严禁内联挂载（铁律②）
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
  }>(),
  {
    editData: null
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

/** 新增态全量初始表单：执行人默认带入当前登录用户（旧 ScheduleEdit.vue:180-181） */
function createInitialForm(): PersonalScheduleForm {
  return {
    schId: undefined,
    schTitle: '',
    schRecord: '',
    startTime: '',
    endTime: '',
    schType: '',
    schToUser: authStore.userInfo?.userId ?? '',
    schToUserName: authStore.userInfo?.userName ?? '',
    importance: 1
  }
}

/**
 * 编辑态表单：以新增态为底全量覆盖，严禁残留新增态字段
 * 起止时间经 formatScheduleDateString 保留完整时分秒（LI-068）
 * importance 做空串非空守卫：后端 Jackson2Object 把 null 序列化为 ""，?? 不拦截空串（铁律④）
 */
function createEditForm(editData: Partial<PersonalScheduleForm>): PersonalScheduleForm {
  const base = createInitialForm()
  base.schId = editData.schId
  base.schTitle = editData.schTitle || ''
  base.schRecord = editData.schRecord || ''
  base.startTime = formatScheduleDateString(editData.startTime)
  base.endTime = formatScheduleDateString(editData.endTime)
  base.schType = editData.schType ?? ''
  base.schToUser = editData.schToUser ?? base.schToUser
  base.schToUserName = editData.schToUserName ?? base.schToUserName
  base.importance =
    editData.importance !== '' && editData.importance !== null && editData.importance !== undefined
      ? editData.importance
      : 1
  return base
}

const form = reactive<PersonalScheduleForm>(createInitialForm())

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
    if (!val) return
    // 铁律⑤：每次打开都以 createInitialForm() 为底全量重置，编辑态再整体覆盖
    const next =
      props.editData && props.editData.schId ? createEditForm(props.editData) : createInitialForm()
    Object.assign(form, next)
    formRef.value?.clearValidate()
  },
  { immediate: true }
)

async function handleSubmit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  if (form.startTime && form.endTime) {
    const startMs = new Date(form.startTime).getTime()
    const endMs = new Date(form.endTime).getTime()
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && startMs > endMs) {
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
  } catch {
    // 接口失败由全局拦截器提示，仅收敛 loading 态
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
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="结束时间：" prop="endTime">
        <el-date-picker
          v-model="form.endTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择结束时间"
          class="schedule-date-picker"
          style="width: 100%"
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
  --el-date-editor-width: 100%;

  :deep(.schedule-date-picker.el-date-editor),
  :deep(.schedule-date-picker .el-input__wrapper) {
    width: 100%;
    box-sizing: border-box;
  }
}

.schedule-date-picker,
.schedule-type-select {
  width: 100%;
}
</style>
