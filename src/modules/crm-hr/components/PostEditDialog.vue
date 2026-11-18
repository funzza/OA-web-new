<script setup lang="ts">
/**
 * 职务新增/编辑弹窗（T-0022：/crm/duty 右栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue:105-118（弹窗字段）、:156-187（postData）、:616-646（打开/回填）
 * 说明：职务归属类型由左栏选中行决定（旧 :688 新增时补 postCateId），弹窗内无类型下拉。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { PostItem, PostSavePayload } from '@/api/crm/hr'
import type { PostFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: PostItem | null
  }>(),
  {
    editingRow: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: PostSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改职务' : '添加职务'))

/** 旧 postData：sort 默认 '10' */
function createInitialForm() {
  return { postId: '', shortName: '', fullName: '', sort: 10 }
}

/**
 * Jackson2Object 空串防御：后端全局把 null 序列化为 ''，
 * 严禁裸写 Number('')（会得 0）或仅用 ??（'' 不触发 ??）
 */
function toSortNumber(value: number | string | undefined): number {
  return value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : 10
}

const form = reactive<PostFormModel>(createInitialForm())

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 铁律5：弹窗重开先全量重置，杜绝残留上一条记录主键 ID
    Object.assign(form, createInitialForm())
    if (props.editingRow) {
      form.postId = props.editingRow.postId ?? ''
      form.shortName = props.editingRow.shortName ?? ''
      form.fullName = props.editingRow.fullName ?? ''
      form.sort = toSortNumber(props.editingRow.sort)
    }
  },
  { immediate: true }
)

/** 旧 okDuty = validateForm(postForm)：简称/全称/排序必填 */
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
  const payload: PostSavePayload = {
    postId: form.postId,
    postCateId: props.editingRow?.postCateId ?? '',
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
    <el-form label-width="100px" class="post-form">
      <el-form-item label="职务简称：" required>
        <el-input
          v-model="form.shortName"
          maxlength="20"
          placeholder="请填写职务简称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="职务全称：" required>
        <el-input
          v-model="form.fullName"
          maxlength="30"
          placeholder="请填写职务全称"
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
.post-form {
  :deep(.el-input-number) {
    width: 100%;
  }
}

.full-width {
  width: 100%;
}
</style>
