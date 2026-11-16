<template>
  <el-dialog
    :model-value="visible"
    title="选择证照申请单"
    width="800px"
    destroy-on-close
    class="licence-apply-grid"
    @update:model-value="onVisibleChange"
  >
    <!-- 证照申请单选表格（旧 LicenceApplyGrid.vue:83-199） -->
    <el-table
      v-loading="loading"
      :data="item"
      row-key="wfInstId"
      border
      size="small"
      highlight-current-row
      @row-click="onRowClick"
    >
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="selectedWfInstId"
            :label="row.wfInstId ?? ''"
            @change="onSelect(row)"
            @click.stop
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="wfTitle" label="流程标题" min-width="260" show-overflow-tooltip />
      <el-table-column prop="applyManName" label="申请人" width="110" />
      <el-table-column prop="applyDate" label="申请日期" width="150" />
    </el-table>

    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="getCurPage"
      />
    </div>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedRow" @click="onOk">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 证照申请单选弹窗（任务卡 T-0049 公共子组件 S2）
 * 对照旧前端 LicenceApplyGrid.vue（201 行）：
 * - 91-96（列定义）、131-156（pagelicences：listLicenceuseByUser）
 * - 160-180（单选 checkedChange/rowClicked）、182-197（onOk 回传选中项）
 * 接口：POST busi/licenceuse/listLicenceuseByUser（listLicenceuseByUserApi）
 */

import { onMounted, ref, watch } from 'vue'
import { listLicenceuseByUserApi, type LicenceUseApplyRow } from '@/api/flow/admin-seal-licence'
import { formatDateDisplay } from '../../utils/date'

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
  (e: 'ok', row: LicenceUseApplyRow): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const item = ref<LicenceUseApplyRow[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)
const selectedWfInstId = ref<string | number>('')
const selectedRow = ref<LicenceUseApplyRow | null>(null)

async function pagelicences() {
  loading.value = true
  try {
    const res = await listLicenceuseByUserApi({ pageNo: pageNo.value, pageSize: pageSize.value })
    item.value = (res?.list || []).map((row) => ({
      ...row,
      // 申请日期格式化展示（旧页面直接透传后端值）
      applyDate: formatDateDisplay(row.applyDate)
    }))
    total.value = res?.total || 0
  } catch {
    item.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSelect(row: LicenceUseApplyRow) {
  selectedWfInstId.value = row.wfInstId ?? ''
  selectedRow.value = row
}

function onRowClick(row: LicenceUseApplyRow) {
  onSelect(row)
}

function getCurPage(curPage: number) {
  pageNo.value = curPage
  selectedWfInstId.value = ''
  selectedRow.value = null
  pagelicences()
}

function onOk() {
  if (selectedRow.value) {
    emit('ok', selectedRow.value)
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
  () => props.visible,
  (val) => {
    if (val) {
      pageNo.value = 1
      selectedWfInstId.value = ''
      selectedRow.value = null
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

<style scoped lang="scss">
.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
