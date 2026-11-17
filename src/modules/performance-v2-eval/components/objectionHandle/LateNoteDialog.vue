<template>
  <el-dialog
    :model-value="open"
    title="补录线下处理说明"
    width="560px"
    :close-on-click-modal="false"
    @close="onDialogClose"
  >
    <template v-if="row">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        class="page-alert"
        title="仅登记线下处理，不可更正锁定结果"
        description="该处理项已逾期未处理并锁定。此处只追加不可变的线下处理说明；不能维持/更正评分，也不能改变已锁定的结果。"
      ></el-alert>
      <el-descriptions :column="2" border size="small" class="dialog-brief">
        <el-descriptions-item label="员工">{{ employeeIdentityLabel(row) }}</el-descriptions-item>
        <el-descriptions-item label="处理项">{{
          itemStatusLabel(row.status)
        }}</el-descriptions-item>
      </el-descriptions>
      <el-form label-width="110px" size="small">
        <el-form-item label="线下处理说明" required>
          <el-input
            v-model="note"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="必填。登记后不可修改"
            :disabled="writeSubmitting"
          ></el-input>
        </el-form-item>
      </el-form>
    </template>
    <template #footer>
      <div class="dialog-footer">
        <el-button size="small" :disabled="writeSubmitting" @click="onCancelClick">取消</el-button>
        <el-button size="small" type="warning" :loading="writeSubmitting" @click="submitFromDialog"
          >登记说明</el-button
        >
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 补录线下处理说明对话框（T-0039，承接旧 ObjectionHandle.vue:264-301）。
 * 打开时说明清空等价旧 openLateDialog（VUE:571-575）；提交只上抛说明文本，
 * 命令构造/校验/确认归页面编排层。
 */
import { ref, watch } from 'vue'
import {
  employeeIdentityLabel,
  itemStatusLabel,
  type ParsedHandlingItemRow
} from '../../composables/objectionHandleModel'

const props = defineProps<{
  open: boolean
  row: ParsedHandlingItemRow | null
  writeSubmitting: boolean
}>()

const emit = defineEmits<{
  cancel: []
  submit: [note: string]
}>()

const note = ref('')
let draftRowKey: string | null = null
let preserveDraftOnNextOpen = false

function rowIdentityKey(row: ParsedHandlingItemRow | null): string | null {
  if (!row) return null
  return `${row.itemId}:${row.itemVersion}`
}

/** 打开不同处理项或显式取消后重置为空说明（旧 VUE:571-575）；同项提交报错重开时保留草稿。 */
watch(
  () => props.open,
  (open) => {
    if (!open) return
    const currentKey = rowIdentityKey(props.row)
    if (preserveDraftOnNextOpen && currentKey && currentKey === draftRowKey) {
      preserveDraftOnNextOpen = false
      return
    }
    preserveDraftOnNextOpen = false
    draftRowKey = currentKey
    note.value = ''
  }
)

function onCancelClick(): void {
  preserveDraftOnNextOpen = false
  draftRowKey = null
  note.value = ''
  emit('cancel')
}

function onDialogClose(): void {
  if (props.open) {
    preserveDraftOnNextOpen = false
    draftRowKey = null
  }
  emit('cancel')
}

function submitFromDialog(): void {
  draftRowKey = rowIdentityKey(props.row)
  preserveDraftOnNextOpen = true
  emit('submit', note.value)
}
</script>

<style scoped>
.page-alert {
  margin-bottom: 8px;
}
.dialog-brief {
  margin-bottom: 8px;
}
.dialog-footer {
  text-align: right;
}
</style>
