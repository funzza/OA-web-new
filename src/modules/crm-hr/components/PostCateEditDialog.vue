<script setup lang="ts">
/**
 * 职务类型新增/编辑弹窗（T-0022：/crm/duty 左栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue:90-103（弹窗字段）、:127-155（typeData）、:550-565（打开/回填）
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { PostCateItem, PostCateSavePayload } from '@/api/crm/hr'
import type { PostCateFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: PostCateItem | null
  }>(),
  {
    editingRow: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: PostCateSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '编辑职务类型' : '添加职务类型'))

/** 旧 typeData：sort 默认 '10' */
function createInitialForm() {
  return { postCateId: '', shortName: '', fullName: '', sort: 10 }
}

/**
 * Jackson2Object 空串防御：后端全局把 null 序列化为 ''，
 * 严禁裸写 Number('')（会得 0）或仅用 ??（'' 不触发 ??）
 */
function toSortNumber(value: number | string | undefined): number {
  return value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : 10
}

const form = reactive<PostCateFormModel>(createInitialForm())

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 铁律5：弹窗重开先全量重置，杜绝残留上一条记录主键 ID
    Object.assign(form, createInitialForm())
    if (props.editingRow) {
      form.postCateId = props.editingRow.postCateId ?? ''
      form.shortName = props.editingRow.shortName ?? ''
      form.fullName = props.editingRow.fullName ?? ''
      form.sort = toSortNumber(props.editingRow.sort)
    }
  },
  { immediate: true }
)

/** 旧 okDutyType = validateForm(typeForm)：简称/全称/排序必填 */
const canSubmit = computed(() => {
  return (
    String(form.shortName ?? '').trim().length > 0 &&
    String(form.fullName ?? '').trim().length > 0 &&
    String(form.sort ?? '').trim().length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项')
    return
  }
  const payload: PostCateSavePayload = {
    postCateId: form.postCateId,
    entId: '',
    shortName: form.shortName,
    fullName: form.fullName,
    sort: form.sort
  }
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="520px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-form label-width="100px" class="post-cate-form">
      <el-form-item label="简称：" required>
        <el-input
          v-model="form.shortName"
          maxlength="20"
          placeholder="请填写类型简称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="全称：" required>
        <el-input
          v-model="form.fullName"
          maxlength="30"
          placeholder="请填写类型全称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="form.sort" :controls="false" class="full-width" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.post-cate-form {
  :deep(.el-input-number) {
    width: 100%;
  }
}

.full-width {
  width: 100%;
}
</style>
