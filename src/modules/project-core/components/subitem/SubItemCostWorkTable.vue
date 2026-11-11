<script setup lang="ts">
/**
 * 分项管理 - 成本/工作量清单（T-0032）
 * 对照旧 manageSubItem/CostAndWorkTable.vue:1-669：Excel 上传、查询、添加、行内编辑/完成/取消/删除、展开明细、分页。
 * LI-111④：上传统一 uploadProjectCostExcelApi，保存/删除走 API 层，无手写 XHR / 硬编码登录跳转。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteProjectCostRowApi,
  pageProjectCostWorkApi,
  saveProjectCostRowApi,
  uploadProjectCostExcelApi
} from '@/api/project/core'
import { normalizePageResult } from '../../composables/useProjectCorePure'
import type { ProjectCostWorkRow } from '@/api/project/coreTypes'
import type { ProjectNormalizedPage } from '../../types'
import SubItemCostExpandDetail from './SubItemCostExpandDetail.vue'

const props = withDefaults(defineProps<{ projectId?: string; readonly?: boolean }>(), {
  projectId: '',
  readonly: false
})
const columns: Array<{ key: string; label: string; width?: number }> = [
  { key: 'chapterCategory', label: '章节类目', width: 220 },
  { key: 'subItemCode', label: '子目编号', width: 110 },
  { key: 'subItemDescription', label: '子目名称', width: 300 },
  { key: 'unitTotal', label: '单位', width: 80 },
  { key: 'quantityTotal', label: '数量', width: 90 },
  { key: 'unitPriceTotal', label: '单价', width: 90 },
  { key: 'totalAmountTotal', label: '合价', width: 100 },
  { key: 'completedValueInternal', label: '内部完成产值', width: 130 },
  { key: 'approvedValueInternal', label: '内部批复产值', width: 130 },
  { key: 'completedValueOwner', label: '业主完成产值', width: 130 },
  { key: 'approvedValueOwner', label: '业主批复产值', width: 130 }
]
const searchForm = reactive({ chapterCategory: '', subItemDescription: '' })
const params = reactive({ pageNo: 1, pageSize: 10 })
const rows = ref<ProjectCostWorkRow[]>([])
const tablePage = reactive<ProjectNormalizedPage<ProjectCostWorkRow>>({
  list: [],
  total: 0,
  pageNo: 1,
  pageSize: 10,
  pages: 0
})
const loading = ref(false)
const uploading = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const tempRow = ref<ProjectCostWorkRow | null>(null)
const addRowIndex = ref(0)

async function getData(): Promise<void> {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await pageProjectCostWorkApi({
      pageNo: params.pageNo,
      pageSize: params.pageSize,
      projectId: props.projectId,
      chapterCategory: searchForm.chapterCategory,
      subItemDescription: searchForm.subItemDescription
    })
    const normalized = normalizePageResult<ProjectCostWorkRow>(res)
    rows.value = normalized.list
    Object.assign(tablePage, normalized)
  } finally {
    loading.value = false
  }
}

function handleSearch(): void {
  params.pageNo = 1
  void getData()
}

function handleReset(): void {
  params.pageNo = 1
  searchForm.chapterCategory = ''
  searchForm.subItemDescription = ''
  void getData()
}

function addRow(): void {
  const row: ProjectCostWorkRow = {
    seqId: `temp${addRowIndex.value}`,
    projectId: props.projectId,
    chapterCategory: '',
    subItemCode: '',
    subItemDescription: '',
    unitTotal: '',
    quantityTotal: '',
    unitPriceTotal: '',
    totalAmountTotal: '',
    completedValueInternal: '',
    approvedValueInternal: '',
    completedValueOwner: '',
    approvedValueOwner: '',
    materialName: '',
    unitMaterial: '',
    quantityMaterial: '',
    preTaxUnitPriceMaterial: '',
    totalAmountMaterial: '',
    laborSequenceNumber: '',
    laborWorkDescription: '',
    unitLabor: '',
    quantityLabor: '',
    preTaxUnitPriceLabor: '',
    totalAmountLabor: '',
    machineSequenceNumber: '',
    machineWorkDescription: '',
    unitMachine: '',
    quantityMachine: '',
    preTaxUnitPriceMachine: '',
    totalAmountMachine: '',
    editing: true
  }
  addRowIndex.value += 1
  tempRow.value = { ...row }
  rows.value = [...rows.value, row]
}

function toggleEdit(row: ProjectCostWorkRow): void {
  tempRow.value = { ...row }
  rows.value.forEach((item) => {
    item.editing = false
  })
  row.editing = true
}

async function saveEdit(row: ProjectCostWorkRow): Promise<void> {
  try {
    await ElMessageBox.confirm('请确认需要保存您本次编辑的数据么？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  const payload = { ...row, projectId: props.projectId }
  if (typeof payload.seqId === 'string' && Number.isNaN(Number(payload.seqId))) payload.seqId = ''
  await saveProjectCostRowApi(payload)
  ElMessage.success({ message: '保存成功', duration: 1500 })
  row.editing = false
  await getData()
}

function cancelEdit(row: ProjectCostWorkRow): void {
  if (typeof row.seqId === 'string' && Number.isNaN(Number(row.seqId))) {
    rows.value = rows.value.filter(
      (item) => !(typeof item.seqId === 'string' && Number.isNaN(Number(item.seqId)))
    )
    return
  }
  if (tempRow.value) Object.assign(row, tempRow.value)
  row.editing = false
}

async function deleteRow(row: ProjectCostWorkRow): Promise<void> {
  try {
    await ElMessageBox.confirm('请确认是否需要删除该条数据', '提醒', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (typeof row.seqId === 'string' && Number.isNaN(Number(row.seqId))) {
    ElMessage.success({ message: '删除成功', duration: 1500 })
    await getData()
    return
  }
  await deleteProjectCostRowApi(row.seqId ?? '')
  ElMessage.success({ message: '删除成功', duration: 1500 })
  await getData()
}

function triggerUpload(): void {
  fileInputRef.value?.click()
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!/\.(xlsx|xls)$/i.test(file.name)) {
    ElMessage.error('仅支持提交excel文件进行解析！')
    input.value = ''
    return
  }
  uploading.value = true
  try {
    await uploadProjectCostExcelApi(file, props.projectId)
    ElMessage.success({ message: '提交成功！', duration: 800 })
    await getData()
  } finally {
    uploading.value = false
    input.value = ''
  }
}

function onPageChange(pageNo: number): void {
  params.pageNo = pageNo
  void getData()
}

onMounted(() => {
  void getData()
})
</script>

<template>
  <div class="subitem-cost-work">
    <div class="cost-toolbar">
      <div>
        <input
          ref="fileInputRef"
          type="file"
          class="hidden-file"
          accept=".xlsx,.xls"
          @change="onFileChange"
        />
        <el-button v-if="!props.readonly" type="primary" :loading="uploading" @click="triggerUpload"
          >选择 Excel 导入</el-button
        >
      </div>
      <div class="cost-search">
        <el-input
          v-model="searchForm.chapterCategory"
          placeholder="请输入章节类目"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-input
          v-model="searchForm.subItemDescription"
          placeholder="请输入子目名称"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </div>
    </div>
    <div class="cost-table-toolbar">
      <el-button v-if="!props.readonly" type="primary" @click="addRow">添加</el-button>
    </div>
    <el-table v-loading="loading" :data="rows" row-key="seqId" border stripe empty-text="没有数据">
      <el-table-column v-if="!props.readonly" label="操作" width="150" fixed="left">
        <template #default="{ row }">
          <el-button v-if="!row.editing" type="primary" link size="small" @click="toggleEdit(row)"
            >编辑</el-button
          >
          <el-button v-if="row.editing" type="success" link size="small" @click="saveEdit(row)"
            >完成</el-button
          >
          <el-button v-if="row.editing" link size="small" @click="cancelEdit(row)">取消</el-button>
          <el-button type="danger" link size="small" @click="deleteRow(row)">删除</el-button>
        </template>
      </el-table-column>
      <el-table-column
        v-for="column in columns"
        :key="column.key"
        :label="column.label"
        :width="column.width"
      >
        <template #default="{ row }"
          ><el-input v-if="row.editing" v-model="row[column.key]" size="small" /><span v-else>{{
            row[column.key]
          }}</span></template
        >
      </el-table-column>
      <el-table-column type="expand" label="详细信息" width="110">
        <template #default="{ row }">
          <SubItemCostExpandDetail
            :row="row"
            :editing="Boolean(row.editing)"
            @update:field="(key: string, value: string) => (row[key] = value)"
          />
        </template>
      </el-table-column>
    </el-table>
    <div class="cost-pagination">
      <el-pagination
        :current-page="tablePage.pageNo"
        :page-size="tablePage.pageSize"
        :total="tablePage.total"
        layout="prev, pager, next, jumper, total"
        prev-text="上页"
        next-text="下页"
        @current-change="onPageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.cost-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.cost-search {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.cost-search :deep(.el-input) {
  width: 190px;
}
.hidden-file {
  display: none;
}
.cost-table-toolbar {
  margin-bottom: 8px;
}
.cost-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
