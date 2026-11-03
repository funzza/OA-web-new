<script setup lang="ts">
/**
 * 流程回退公共弹窗
 * 对照旧前端：src/views/flow/base/back_direct/BackDirect.vue:1-77
 * 修复点：修复旧代码先 emit 再发请求缺陷，在 backDirectApi 成功后触发 success
 */

import { ref, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { getRefundableActApi, backDirectApi, type RefundableActItem } from '@/api/flow/inst'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    taskId?: number | string | null
    appendToBody?: boolean
  }>(),
  {
    taskId: undefined,
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
  (e: 'cancel'): void
}>()

const toActInstId = ref<string | number>('')
const note = ref('')
const actList = ref<RefundableActItem[]>([])
const loadingActs = ref(false)
const submitting = ref(false)

const canConfirm = computed(() => {
  return Boolean(toActInstId.value && props.taskId)
})

async function loadRefundableActs() {
  if (!props.taskId) {
    actList.value = []
    return
  }
  loadingActs.value = true
  try {
    const list = await getRefundableActApi({ taskId: props.taskId })
    actList.value = Array.isArray(list) ? list : []
  } catch {
    actList.value = []
  } finally {
    loadingActs.value = false
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      toActInstId.value = ''
      note.value = ''
      loadRefundableActs()
    }
  },
  { immediate: true }
)

async function onConfirm() {
  if (!canConfirm.value) {
    ElMessage.warning('请选择退往节点')
    return
  }

  submitting.value = true
  try {
    await backDirectApi({
      taskId: props.taskId!,
      toActInstId: toActInstId.value,
      note: note.value
    })
    emit('update:modelValue', false)
    emit('success')
  } catch {
    // 异常由全局 http 拦截器处理
  } finally {
    submitting.value = false
  }
}

function onCancel() {
  emit('cancel')
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :append-to-body="props.appendToBody"
    title="回退流程"
    width="520px"
    confirm-text="确定"
    cancel-text="取消"
    :confirm-loading="submitting"
    @update:model-value="(val: boolean) => emit('update:modelValue', val)"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div v-loading="loadingActs" class="back-direct-form">
      <div class="form-item">
        <label for="back-to-act"> 回退节点：<span class="required">*</span> </label>
        <el-select id="back-to-act" v-model="toActInstId" placeholder="请选择" style="width: 100%">
          <el-option
            v-for="item in actList"
            :key="item.key"
            :label="item.label"
            :value="item.key"
          />
        </el-select>
      </div>

      <div class="form-item">
        <label for="back-note">回退原因：</label>
        <el-input
          id="back-note"
          v-model="note"
          type="textarea"
          :rows="3"
          placeholder="请输入回退原因"
        />
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.back-direct-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 6px;

  label {
    font-size: var(--font-size-small);
    color: var(--text);
  }
}

.required {
  color: var(--field-error-text);
}
</style>
