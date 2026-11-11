<script setup lang="ts">
/**
 * 合同台账 V2 附件管理弹窗（任务卡 T-0034）
 * 旧 ContractTest.vue:805-857,1727-1749,1971-1984：
 * - 打开时 GET /project/contract/getContractAttach?contractId=
 * - 勾选后「删除选中」POST /project/contract/removeContract（attachId 数组）
 * - 附件支持预览/下载
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { getContractAttachApi, removeContractAttachApi } from '@/api/project/contract'
import type { ContractFileInfo } from '@/api/project/contract'
import { useProjectContractFiles } from '../composables/useProjectContractFiles'

const props = defineProps<{
  modelValue: boolean
  contractId?: string | number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'refresh'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const files = ref<ContractFileInfo[]>([])
const selectedIds = ref<Array<number | string>>([])
const loading = ref(false)
const { preview, download } = useProjectContractFiles()

async function loadFiles() {
  if (!props.contractId) return
  loading.value = true
  try {
    files.value = (await getContractAttachApi({ contractId: props.contractId })) ?? []
    selectedIds.value = []
  } catch {
    files.value = []
  } finally {
    loading.value = false
  }
}

function onSelectionChange(rows: ContractFileInfo[]) {
  selectedIds.value = rows.map((item) => item.fileId)
}

async function onDeleteSelected() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的附件')
    return
  }
  try {
    await ElMessageBox.confirm('您确认要删除选中的数据?', '提示', { type: 'warning' })
  } catch {
    return
  }
  await removeContractAttachApi(selectedIds.value)
  ElMessage.success('删除成功！')
  await loadFiles()
  emit('refresh')
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) void loadFiles()
  }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    title="合同台账附件"
    width="720px"
    confirm-text="删除选中"
    @confirm="onDeleteSelected"
  >
    <el-table
      v-loading="loading"
      :data="files"
      border
      max-height="360"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="46" />
      <el-table-column prop="fileName" label="附件名称" min-width="260" />
      <el-table-column label="操作" width="170">
        <template #default="{ row }">
          <el-button link type="primary" @click="preview(row.fileId)">预览</el-button>
          <el-button link type="primary" @click="download(row.fileId)">下载</el-button>
        </template>
      </el-table-column>
    </el-table>
  </OaDialog>
</template>
