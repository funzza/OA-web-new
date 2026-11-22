<script setup lang="ts">
/**
 * 物资入库（T-0027，/drp/goodsbaseadd）
 * 对照旧前端 src/views/drp/NewGoodsbaseAdd.vue（656 行）
 *
 * - 查询：物资名称 / 物资类别（叶子下拉）/ 库存量 / 所在仓库（字典 entrepot）/ 入库人（旧 :5-45）
 * - 工具栏：添加（旧 :52-54）
 * - 表格：商品名称/商品类别/单价/单位/余量/仓库名称/入库时间/入库人/备注/操作（旧 :237-248）
 * - 余量 <= 0 标红（旧 :60-63）
 * - 新增/修改弹窗：GoodsEditDialog（含图片上传，旧 :92-153）
 * - 删除：GET /drp/goodsbase/deleteGoodsbaseInfo（旧 :584-593）
 * - 入库：POST /drp/instore/save，storeType 固定 0（旧 :594-628）
 *
 * LI-102 修复②：旧 :132 使用 <vue-datepicker-local> 但未注册组件，入库时间控件
 * 无法渲染；新仓统一使用 <el-date-picker value-format="YYYY-MM-DD">。
 * 旧 :596 残留 debugger 语句，新仓不再携带。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteGoodsbaseInfoApi,
  fetchGoodsTypeTreeApi,
  fetchInStoreOperatorApi,
  pageGoodsbaseInfoApi,
  saveGoodsbaseApi,
  saveInStoreApi,
  updateGoodsbaseApi,
  type GoodsbaseItem,
  type GoodsbaseSavePayload,
  type GoodsOperatorItem,
  type InStoreSavePayload
} from '@/api/drp-material'
import {
  buildGoodsTypeLeafOptions,
  formatGoodsTypeTree,
  isPageJumpOk,
  isStockDanger,
  resolvePageCount
} from '../composables/drpMaterialPure'
import { IN_STOCK_OPTIONS, type GoodsInStorePageParams, type GoodsTypeSelectOption } from '../types'
import { useDict } from '@/components/dict/useDict'
import GoodsEditDialog from '../components/GoodsEditDialog.vue'
import InStoreDialog from '../components/InStoreDialog.vue'

const loading = ref(false)
const list = ref<GoodsbaseItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')

const typeOptions = ref<GoodsTypeSelectOption[]>([])
const operatorList = ref<GoodsOperatorItem[]>([])
const { items: entrepotDict } = useDict('custom', 'entrepot')

const param = ref<GoodsInStorePageParams>({
  goodsName: '',
  selectedType: '',
  inStock: '',
  entrepot: '',
  operator: '',
  typeId: 0,
  pageNo: 1,
  pageSize: 10
})

const dialogVisible = ref(false)
const dialogMode = ref<'add' | 'edit'>('add')
const currentRow = ref<GoodsbaseItem | null>(null)

const inStoreVisible = ref(false)
const inStoreDialog = ref<InstanceType<typeof InStoreDialog> | null>(null)

const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))
const entrepotOptions = computed<Array<{ keyValue: string | number; valueName: string }>>(() =>
  entrepotDict.value.map((item) => ({
    keyValue: item.keyValue ?? '',
    valueName: item.valueName ?? ''
  }))
)

async function loadTypeOptions() {
  try {
    const res = await fetchGoodsTypeTreeApi()
    const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
    typeOptions.value = buildGoodsTypeLeafOptions(formatGoodsTypeTree(subTypes, true))
  } catch {
    typeOptions.value = []
  }
}

async function loadOperators() {
  try {
    const res = await fetchInStoreOperatorApi()
    operatorList.value = Array.isArray(res) ? res : []
  } catch {
    operatorList.value = []
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageGoodsbaseInfoApi({ ...param.value })
    list.value = Array.isArray(res?.list) ? res.list : []
    total.value = resolvePageCount(res?.total, 0)
    pages.value = resolvePageCount(res?.pages, 1)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  param.value.pageNo = 1
  toPage.value = ''
  void loadData()
}

function onReset() {
  param.value = {
    goodsName: '',
    selectedType: '',
    inStock: '',
    entrepot: '',
    operator: '',
    typeId: 0,
    pageNo: 1,
    pageSize: 10
  }
  toPage.value = ''
  void loadTypeOptions()
  void loadData()
}
function onPageChange(page: number) {
  if (param.value.pageNo === page) return
  param.value.pageNo = page
  toPage.value = ''
  void loadData()
}

function goToCurrPage() {
  param.value.pageNo = Number(toPage.value)
  void loadData()
}

function onAdd() {
  dialogMode.value = 'add'
  currentRow.value = null
  dialogVisible.value = true
}

function onEdit(row: GoodsbaseItem) {
  dialogMode.value = 'edit'
  currentRow.value = row
  dialogVisible.value = true
}

/**
 * 入库时间转毫秒时间戳（旧 util.formatTimeStamp，NewGoodsbaseAdd.vue:547）
 * 空值（含后端 null 序列化出的空串）返回空串，避免把 undefined 提交给后端。
 */
function toTimestamp(value: number | string | null | undefined): number | string {
  if (value === null || value === undefined || value === '') return ''
  const time = new Date(String(value)).getTime()
  return Number.isNaN(time) ? '' : time
}

async function onDialogConfirm(payload: GoodsbaseSavePayload) {
  // 旧 NewGoodsbaseAdd.vue:547 提交前统一将 entrepotDate 转为时间戳
  const dataInfo: GoodsbaseSavePayload = {
    ...payload,
    entrepotDate: toTimestamp(payload.entrepotDate)
  }
  try {
    if (dataInfo.goodsId) {
      await updateGoodsbaseApi(dataInfo)
      ElMessage.success('修改物资基本信息成功！')
    } else {
      // 旧 NewGoodsbaseAdd.vue:558 新增为单对象提交（后端 @RequestBody GoodsbaseDto）
      await saveGoodsbaseApi(dataInfo)
      ElMessage.success('添加物资基本信息成功！')
    }
    dialogVisible.value = false
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onDelete(row: GoodsbaseItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await deleteGoodsbaseInfoApi(row.goodsId ?? '')
    ElMessage.success('删除成功！')
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

function onInStore(row: GoodsbaseItem) {
  inStoreVisible.value = true
  inStoreDialog.value?.reset(row.goodsId ?? '')
}

async function onInStoreConfirm(payload: InStoreSavePayload) {
  try {
    await saveInStoreApi(payload)
    ElMessage.success('入库成功')
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

function formatDate(value: number | string | null | undefined): string {
  if (!value) return ''
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

onMounted(() => {
  void loadTypeOptions()
  void loadOperators()
  void loadData()
})
</script>

<template>
  <div class="goods-base-add-view">
    <div class="page-card">
      <div class="filter-row">
        <div class="filter-item">
          <span class="filter-label">物资名称:</span>
          <el-input v-model="param.goodsName" style="width: 160px" @keyup.enter="onSearch" />
        </div>
        <div class="filter-item">
          <span class="filter-label">物资类别:</span>
          <el-select v-model="param.selectedType" style="width: 160px" clearable>
            <el-option
              v-for="item in typeOptions"
              :key="String(item.value)"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">库存量:</span>
          <el-select v-model="param.inStock" style="width: 140px" clearable>
            <el-option
              v-for="item in IN_STOCK_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">所在仓库:</span>
          <el-select v-model="param.entrepot" style="width: 160px" clearable>
            <el-option
              v-for="item in entrepotOptions"
              :key="String(item.keyValue)"
              :label="item.valueName"
              :value="item.keyValue"
            />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">入库人:</span>
          <el-select v-model="param.operator" style="width: 160px" clearable>
            <el-option
              v-for="item in operatorList"
              :key="String(item.value)"
              :label="item.text ?? ''"
              :value="item.value ?? ''"
            />
          </el-select>
        </div>
        <div class="filter-actions">
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="onReset">重置</el-button>
        </div>
      </div>
    </div>

    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="success" @click="onAdd">添加</el-button>
      </div>

      <el-table v-loading="loading" :data="list" border size="small">
        <el-table-column prop="goodsName" label="商品名称" min-width="140" />
        <el-table-column prop="typeName" label="商品类别" min-width="120" />
        <el-table-column prop="price" label="单价" sortable="custom" min-width="90" />
        <el-table-column prop="unit" label="单位" min-width="70" />
        <el-table-column label="余量" min-width="80">
          <template #default="{ row }">
            <span :class="isStockDanger(row.allNum) ? 'num-danger' : ''">{{ row.allNum }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="entrepotName" label="仓库名称" min-width="120" />
        <el-table-column label="入库时间" min-width="120">
          <template #default="{ row }">{{ formatDate(row.entrepotDate) }}</template>
        </el-table-column>
        <el-table-column prop="userName" label="入库人" min-width="100" />
        <el-table-column prop="remark" label="备注" min-width="140" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="onEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="onDelete(row)">删除</el-button>
            <el-button link type="success" size="small" @click="onInStore(row)">入库</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          :current-page="Number(param.pageNo)"
          :page-size="Number(param.pageSize)"
          :total="total"
          layout="total, prev, pager, next"
          background
          @current-change="onPageChange"
        />
        <el-input v-model="toPage" style="width: 90px" placeholder="页码" />
        <el-button :disabled="!isGoOk" @click="goToCurrPage">跳转</el-button>
        <span class="total-text">{{ param.pageSize }}条/页 | 共 {{ total }} 条</span>
      </div>
    </div>

    <GoodsEditDialog
      v-model="dialogVisible"
      :mode="dialogMode"
      :row="currentRow"
      :entrepot-list="entrepotOptions"
      @confirm="onDialogConfirm"
    />

    <InStoreDialog
      ref="inStoreDialog"
      v-model="inStoreVisible"
      num-title="入库数量"
      @confirm="onInStoreConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.goods-base-add-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
}

.filter-actions {
  display: flex;
  gap: 8px;
}

.page-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.table-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.total-text {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.num-danger {
  color: var(--red);
  font-weight: 600;
}
</style>
