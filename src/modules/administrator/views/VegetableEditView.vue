<script setup lang="ts">
/**
 * 菜系添加主视图（T-0026，/administrator/vegeTables）
 * 对照旧前端：src/views/adminitstrator/vegetableEdit.vue:1-309
 *
 * LI-101-③ 落实：
 * - 旧 :80 使用未注册组件 vue-datepicker-local，新实现统一 el-date-picker；
 * - 旧 :251-255 onSearch 不重置 pageNo，新实现查询时 pageNo = 1。
 *
 * 行为差异（已在核对表登记）：
 * - 旧 :217-220 updateData() 忽略入参，编辑态依赖 @row-clicked 另行回填表单；
 *   新实现「编辑」按钮直接携带行数据打开弹窗（纯前端 UX 缺陷，按 D17 修好）。
 * - 旧 :8 菜名输入框无 v-model（死控件），且参数名 vageTableName 与后端读取的
 *   vegetablesName 不一致、AdminVegetablesMapper.xml:24-26 名称条件亦被注释，
 *   菜名筛选实际不生效；按「接口契约零改动」保留旧键名与旧行为，疑似问题已上报。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  deleteVegetablesApi,
  fetchVegetablesPageApi,
  type AdminVegetablesItem
} from '@/api/administrator'
import {
  assignSerialNumbers,
  buildVegetablesQuery,
  formatVegetablesDate
} from '../composables/administratorPure'
import { DEFAULT_VEGETABLES_QUERY } from '../types'
import VegetableEditDialog from '../components/VegetableEditDialog.vue'

/** 菜名关键词（旧版该输入框无 v-model，为死控件；此处绑定旧键名 vageTableName） */
const vegetablesName = ref('')
/** 起止日期（旧 :13,18 为 type="date" 原生输入；LI-101-③ 改 el-date-picker） */
const startTime = ref('')
const endTime = ref('')

/** 查询参数（对齐旧 :96-102 的 paramData，pageSize 固定 10） */
const query = reactive({ ...DEFAULT_VEGETABLES_QUERY })

const loading = ref(false)
const vegetableList = ref<AdminVegetablesItem[]>([])
const total = ref(0)

/** 弹窗状态 */
const dialogVisible = ref(false)
const currentRow = ref<AdminVegetablesItem | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await fetchVegetablesPageApi(buildVegetablesQuery(query))
    vegetableList.value = assignSerialNumbers(res?.list)
    total.value = res?.total ?? 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（LI-101-③，旧版不重置 pageNo） */
function handleSearch() {
  query.pageNo = 1
  // LI-105：vageTableName 为旧前端原始拼写，vegetablesName 为后端实际读取键名，二者同时传递
  query.vageTableName = vegetablesName.value
  query.vegetablesName = vegetablesName.value
  query.startTime = startTime.value
  query.endTime = endTime.value
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :256-260 onReset） */
function handleReset() {
  vegetablesName.value = ''
  startTime.value = ''
  endTime.value = ''
  Object.assign(query, DEFAULT_VEGETABLES_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 新增（对齐旧 :213-216 addVegetables） */
function handleAdd() {
  currentRow.value = null
  dialogVisible.value = true
}

/** 编辑：直接携带行数据（旧版 updateData 忽略入参，差异已在核对表登记） */
function handleEdit(row: AdminVegetablesItem) {
  currentRow.value = row
  dialogVisible.value = true
}

/** 删除（对齐旧 :297-306 onDelete，确认文案「您确认删除该条信息吗？」） */
async function handleDelete(row: AdminVegetablesItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteVegetablesApi(row.vegetablesId ?? '')
  ElMessage.success('删除成功！')
  void loadData()
}

onMounted(loadData)
</script>

<template>
  <div class="vegetable-edit-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="菜名：">
        <el-input
          v-model="vegetablesName"
          placeholder="请输入菜名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="起：">
        <el-date-picker
          v-model="startTime"
          type="date"
          placeholder="请选择起始日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="endTime"
          type="date"
          placeholder="请选择结束日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="vegetableList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="vegetablesId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <el-button type="primary" @click="handleAdd">添加</el-button>
      </template>
      <el-table-column prop="serialNumber" label="序号" width="70" align="center" />
      <el-table-column prop="vegetablesName1" label="菜系1" min-width="120" show-overflow-tooltip />
      <el-table-column prop="vegetablesName2" label="菜系2" min-width="120" show-overflow-tooltip />
      <el-table-column prop="vegetablesName3" label="菜系3" min-width="120" show-overflow-tooltip />
      <el-table-column label="日期" min-width="130">
        <template #default="{ row }">
          <span>{{ formatVegetablesDate(row.vegetablesDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column label="操作" width="160" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <VegetableEditDialog v-model="dialogVisible" :vegetable="currentRow" @saved="loadData()" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-date {
  width: 180px;
}
</style>
