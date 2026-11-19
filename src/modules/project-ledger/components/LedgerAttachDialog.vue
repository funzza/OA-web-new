<script setup lang="ts">
/**
 * 台账附件管理弹窗（任务卡 T-0033，模块内共用）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - Account.vue:451-474,1022-1046（资金台账附件弹窗：查看 + 勾选批量删除）
 * - InvoicePay.vue:539-562,1260-1284（发票台账附件弹窗）
 * - EquipmentRental.vue:370-393,844-864（设备台账附件弹窗）
 * - MaterialPurchase.vue:398-416、LegalStanding.vue 附件弹窗（纯查看，无删除入口）
 * 结构先例：licence/components/LicenceAttachDialog.vue（T-0028）
 * 附件响应两种结构（FileInfo[] 与 [{ attInfo, seqId }]）经 normalizeLedgerAttachRows 归一化；
 * 批量删除传 fileId 集合（旧 seqIds 收集的即 item.fileId，后端按 attachId 删除）。
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import type { LedgerAttachEntry, LedgerAttachFile } from '@/api/project/ledgerTypes'
import { normalizeLedgerAttachRows } from '../composables/useProjectLedgerPure'
import { useLedgerFileActions } from '../composables/useLedgerFileActions'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 台账行 ID（各页附件查询参数值：accountId/invoiceId/equipmentId/sqlId） */
    rowId?: string | number
    title?: string
    /** 只读态（物资采购/法务）：隐藏勾选与删除，底部仅关闭 */
    readonly?: boolean
    /** 附件查询（各页接口封装后注入） */
    loadAttachs: (rowId: string | number) => Promise<Array<LedgerAttachFile | LedgerAttachEntry>>
    /** 附件批量删除（资金/发票/设备三页注入；不传则无删除能力） */
    removeAttachs?: (fileIds: Array<string | number>) => Promise<unknown>
  }>(),
  {
    rowId: '',
    title: '台账附件',
    readonly: false,
    loadAttachs: async () => [],
    removeAttachs: undefined
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const { preview, download } = useLedgerFileActions()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 附件列表（归一化后） */
const attachs = ref<ReturnType<typeof normalizeLedgerAttachRows>>([])
/** 勾选的附件 fileId（旧 seqIds） */
const selectedFileIds = ref<Array<string | number>>([])
const loading = ref(false)

async function reloadAttachs() {
  if (props.rowId === '' || props.rowId === null || props.rowId === undefined) return
  loading.value = true
  try {
    attachs.value = normalizeLedgerAttachRows(await props.loadAttachs(props.rowId))
  } finally {
    loading.value = false
  }
}

function handleSelectionChange(rows: unknown[]) {
  selectedFileIds.value = (rows as Array<{ fileId: string | number }>).map((row) => row.fileId)
}

/** 删除勾选附件（旧 deleteAttachFile(0)） */
async function handleDeleteChecked() {
  if (selectedFileIds.value.length === 0 || !props.removeAttachs) return
  try {
    await ElMessageBox.confirm('您确认要删除选中的数据?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await props.removeAttachs(selectedFileIds.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  selectedFileIds.value = []
  await reloadAttachs()
  emit('saved')
}

/**
 * 打开时全量重置（缺陷 5）
 * 旧实现仅重置 selectedFileIds，重开时 attachs 残留上一条记录的附件列表，
 * 且 reloadAttachs 为异步，旧列表会先渲染一帧。改为打开即清空附件列表与勾选，
 * 再重新加载。immediate 保持初始语义（挂载时 rowId 多为空，不会发请求）。
 */
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      attachs.value = []
      selectedFileIds.value = []
      void reloadAttachs()
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="props.title"
    width="720px"
    :confirm-text="props.readonly ? '我知道了' : '删除选中'"
    :show-cancel="!props.readonly"
    :confirm-loading="loading"
    @confirm="props.readonly ? (visible = false) : handleDeleteChecked()"
    @cancel="visible = false"
  >
    <OaTable
      :list="attachs"
      :loading="loading"
      :total="attachs.length"
      :show-pagination="false"
      row-key="fileId"
      @selection-change="handleSelectionChange"
    >
      <el-table-column v-if="!props.readonly" type="selection" width="45" reserve-selection />
      <el-table-column label="附件名称" min-width="260">
        <template #default="{ row }">
          <span class="attach-file-name" @click="preview(row.fileId)">{{ row.fileName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="preview(row.fileId)">预览</el-button>
          <el-button link type="primary" @click="download(row.fileId)">下载</el-button>
        </template>
      </el-table-column>
    </OaTable>
  </OaDialog>
</template>

<style scoped lang="scss">
.attach-file-name {
  color: var(--blue);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}
</style>
