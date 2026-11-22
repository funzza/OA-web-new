<script setup lang="ts">
/**
 * 物资采购结算单主视图（T-0033，/project/materialPurchase）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/MaterialPurchase.vue:199-346（列表态）、:949-984（分页查询）、
 *   :1083-1122（单行/批量删除）
 * LI-112①：旧 :1091 批量删除误调 POST /project/goods/delGoodsPur（后端无该映射，404），
 * 新仓单行/批量统一 delGoodsPurApi → POST /project/goosPur/delGoodsPur；
 * LI-112④：旧 :761、:1012 残留 debugger 不迁移；旧导出/下载模板/导入按钮本已注释，不迁移。
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { delGoodsPurApi, getGoodsPurAttachApi, pageGoodsPurApi } from '@/api/project/ledger'
import type { GoodsPurItem } from '@/api/project/ledgerTypes'
import { DEFAULT_GOODS_PUR_QUERY } from '../types'
import MaterialPurchaseEditDialog from '../components/material-purchase/MaterialPurchaseEditDialog.vue'
import LedgerAttachDialog from '../components/LedgerAttachDialog.vue'
import { isLedgerDraftState } from '../composables/ledgerFormPure'
import { formatDateSafe } from '../composables/useProjectLedgerPure'

const router = useRouter()

/** 筛选条件（旧 accountParam 的 UI 绑定字段） */
const search = reactive({
  projectName: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 MaterialPurchase.vue:428-435 的 paramData，seqId 为冗余字段） */
const page = reactive({ ...DEFAULT_GOODS_PUR_QUERY })

const loading = ref(false)
const goodsPurList = ref<GoodsPurItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 新增/编辑/详情弹窗 */
const dialogVisible = ref(false)
const editingGoodsPur = ref<GoodsPurItem | null>(null)
const detailReadonly = ref(false)

/** 附件弹窗（旧附件弹窗为纯查看，无删除入口） */
const attachDialogVisible = ref(false)
const attachRowId = ref<string | number>('')

function buildQuery() {
  return {
    ...page,
    projectName: search.projectName,
    startTime: search.startTime,
    endTime: search.endTime
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageGoodsPurApi(buildQuery())
    goodsPurList.value = res.list || []
    total.value = res.total || 0
    selectedIds.value = []
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(search, { projectName: '', startTime: '', endTime: '' })
  Object.assign(page, DEFAULT_GOODS_PUR_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as GoodsPurItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingGoodsPur.value = null
  detailReadonly.value = false
  dialogVisible.value = true
}

function handleEdit(row: GoodsPurItem) {
  editingGoodsPur.value = row
  detailReadonly.value = false
  dialogVisible.value = true
}

/** 详情（旧 onDetail：isEdit=false 只读态） */
function handleDetail(row: GoodsPurItem) {
  editingGoodsPur.value = row
  detailReadonly.value = true
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete：确认文案「确定要删除选择的数据吗？」） */
async function handleDelete(row: GoodsPurItem) {
  try {
    await ElMessageBox.confirm('确定要删除选择的数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delGoodsPurApi([row.seqId ?? ''])
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/** 批量删除（LI-112①：旧误调 /project/goods/delGoodsPur，新仓统一正确路径） */
async function handleBatchDelete() {
  if (selectedIds.value.length === 0) return
  try {
    await ElMessageBox.confirm('确定要删除选择的数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delGoodsPurApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/** 附件弹窗（旧 onAddAttach：getGoodsPurAttach 纯查看） */
function handleAttach(row: GoodsPurItem) {
  attachRowId.value = row.seqId ?? ''
  attachDialogVisible.value = true
}

function onScan(projectId: string | number | undefined) {
  if (projectId === '' || projectId === null || projectId === undefined) return
  void router.push({
    path: '/project/detail',
    query: { projectId: String(projectId), isScan: '1' }
  })
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="material-purchase-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="项目名称：">
        <el-input
          v-model="search.projectName"
          placeholder="项目名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="登记日期：">
        <el-date-picker
          v-model="search.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="search.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束日期"
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="goodsPurList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNo"
      :page-size="page.pageSize"
      :page-sizes="[10]"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">新增</el-button>
          <el-button type="danger" :disabled="selectedIds.length === 0" @click="handleBatchDelete">
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="45" reserve-selection />
      <el-table-column label="序号" width="70" align="center">
        <template #default="{ row, $index }">
          <el-button link type="primary" @click="handleDetail(row)">
            {{ (page.pageNo - 1) * page.pageSize + $index + 1 }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <!--
              缺陷 4：后端新增保存不给 isState 赋值，库表 NULL 经 Jackson2Object
              全局 null -> "" 序列化为 isState: ""；旧前端 isState == 0 因
              "" == 0 松散比较为真而正常显示，原 String(row.isState ?? 0) === '0'
              得 "" 判否致按钮消失。改用 isLedgerDraftState 显式判空。
            -->
            <el-button
              v-if="isLedgerDraftState(row.isState)"
              link
              type="primary"
              @click="handleEdit(row)"
            >
              修改
            </el-button>
            <el-button
              v-if="isLedgerDraftState(row.isState)"
              link
              type="danger"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
            <el-button link type="primary" @click="handleAttach(row)">附件</el-button>
            <el-button link type="primary" @click="handleDetail(row)">详情</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column prop="partyA" label="甲方" min-width="100" show-overflow-tooltip />
      <el-table-column prop="contractNo" label="合同编号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="partyB" label="乙方" min-width="100" show-overflow-tooltip />
      <el-table-column prop="invoiceNo" label="发票号码" min-width="110" show-overflow-tooltip />
      <el-table-column prop="deductions" label="扣款" min-width="90" />
      <el-table-column prop="total" label="合计" min-width="90" />
      <el-table-column prop="monthSupplyMoney" label="本月供应合计金额" min-width="130" />
      <el-table-column prop="totalSupplyMoney" label="累计供应合计金额" min-width="130" />
      <el-table-column prop="overMoney" label="截止本次结算已付金额" min-width="140" />
      <el-table-column prop="oweMoney" label="截止本次结算欠付金额" min-width="140" />
      <el-table-column prop="invoiceMoney" label="截止本次结算发票到位金额" min-width="150" />
      <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
      <el-table-column prop="registerName" label="登记人" min-width="100" />
      <el-table-column label="登记日期" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.registerTime) }}</template>
      </el-table-column>
    </OaTable>

    <MaterialPurchaseEditDialog
      v-model="dialogVisible"
      :goods-pur="editingGoodsPur"
      :readonly="detailReadonly"
      @saved="loadData"
    />

    <LedgerAttachDialog
      v-model="attachDialogVisible"
      title="结算单台账附件"
      :row-id="attachRowId"
      readonly
      :load-attachs="getGoodsPurAttachApi"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.query-date {
  width: 170px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
