<template>
  <el-dialog
    :model-value="visible"
    title="选择证照清单"
    width="800px"
    destroy-on-close
    class="licence-list-grid"
    @update:model-value="onVisibleChange"
  >
    <!-- 待归还证照多选表格（旧 LicenceListGrid.vue:67-161） -->
    <el-table
      v-loading="loading"
      :data="item"
      row-key="licenceId"
      border
      size="small"
      @row-click="onRowClick"
    >
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox
            :model-value="Boolean(row.checked)"
            @change="checkedChange(row)"
            @click.stop
          />
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="姓名" width="110" />
      <el-table-column prop="cateName" label="证照类型" width="150" />
      <el-table-column prop="licenceNum" label="数量" width="100" align="right" />
      <el-table-column
        prop="professionalName"
        label="专业名词"
        min-width="200"
        show-overflow-tooltip
      />
    </el-table>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" @click="onOk">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 待归还证照清单多选弹窗（任务卡 T-0049 公共子组件 S3）
 * 对照旧前端 LicenceListGrid.vue（164 行）：
 * - 69-75（列定义）、93-95（wfInstId watch）、104-118（pagelicences）
 * - 122-139（多选 checkedChange/rowClicked）、141-155（onOk：无选中 toast 请选择证照清单！）
 * 接口：GET busi/licenceuse/listLendLicences（listLendLicencesApi）
 */

import { onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { listLendLicencesApi, type LicenceLendRow } from '@/api/flow/admin-seal-licence'

const props = withDefaults(
  defineProps<{
    visible: boolean
    wfInstId?: number | string
  }>(),
  {
    visible: false,
    wfInstId: ''
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'ok', rows: LicenceLendRow[]): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const item = ref<LicenceLendRow[]>([])

async function pagelicences() {
  loading.value = true
  try {
    const res = await listLendLicencesApi({ wfInstId: props.wfInstId as number | string })
    item.value = (res || []).map((row) => ({ ...row, checked: false }))
  } catch {
    item.value = []
  } finally {
    loading.value = false
  }
}

function checkedChange(row: LicenceLendRow) {
  row.checked = !row.checked
}

function onRowClick(row: LicenceLendRow) {
  checkedChange(row)
}

function onOk() {
  const selected = item.value.filter((row) => row.checked)
  if (selected.length >= 1) {
    emit('ok', selected)
  } else {
    ElMessage.warning('请选择证照清单！')
  }
}

function onCancel() {
  emit('cancel')
}

function onVisibleChange(val: boolean) {
  if (!val) {
    emit('cancel')
  }
}

watch(
  () => props.wfInstId,
  () => {
    if (props.visible) {
      pagelicences()
    }
  }
)

watch(
  () => props.visible,
  (val) => {
    if (val) {
      pagelicences()
    }
  }
)

onMounted(() => {
  if (props.visible) {
    pagelicences()
  }
})
</script>
