<script setup lang="ts">
/**
 * 物资出入库记录（T-0027，/drp/storeRecord）
 * 对照旧前端 src/views/drp/StoreRecord.vue（838 行）
 *
 * - 模式切换与查询条件：StoreRecordFilterBar（旧 :3-48）
 * - 左类别树 + 双模式台账表（列定义见 IN_STORE_RECORD_COLUMNS / OUT_STORE_RECORD_COLUMNS）
 * - 退货数量角标：num(returnNum) / neckNum(returnNum)，点击查看退货详情（旧 :70-73,86-89）
 * - 入库退货 / 出库退货编辑弹窗与退货信息详情弹窗（旧 :115-154）
 * - 删除：deleteinstore / deleteoutstore / deleteReturnOperation（旧 :721-767）
 *
 * LI-102 修复②：旧 :167 导入 VueDatepickerLocal 未注册，起止日期控件无法渲染；
 * 新仓统一使用 <el-date-picker value-format="YYYY-MM-DD">（见 StoreRecordFilterBar）。
 * LI-102 修复③：旧 :539,549,567 三处 window.open 直拼 ?token= ，改用 Blob 鉴权下载。
 * 旧缺陷：@cancel 绑定的 outUpdateCancel / inUpdateCancel 两个方法在旧代码中未定义，
 * 点击取消即抛错；新仓由 OaDialog 统一处理取消。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteInStoreApi,
  deleteInStoreReturnApi,
  deleteOutStoreApi,
  deleteOutStoreReturnApi,
  downloadInStoreRecordApi,
  downloadOutStoreByDepartmentApi,
  downloadOutStoreRecordApi,
  fetchGoodsTypeTreeApi,
  fetchInStoreReturnInfoApi,
  fetchOutStoreReturnInfoApi,
  pageInStoreRecordApi,
  pageOutStoreRecordApi,
  updateInStoreReturnApi,
  updateOutStoreReturnApi,
  type GoodsTypeNode,
  type InStoreReturnPayload,
  type OutStoreReturnPayload,
  type ReturnInfoItem
} from '@/api/drp-material'
import {
  buildStoreRecordQueryParams,
  createStoreRecordPageParams,
  formatGoodsTypeTree,
  formatReturnNumDisplay,
  isPageJumpOk,
  validateDateRange
} from '../composables/drpMaterialPure'
import {
  IN_STORE_RECORD_COLUMNS,
  OUT_STORE_RECORD_COLUMNS,
  type StoreRecordMode,
  type StoreRecordPageParams,
  type StoreRecordRow
} from '../types'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'
import StoreRecordFilterBar from '../components/StoreRecordFilterBar.vue'
import StoreRecordReturnDialog from '../components/StoreRecordReturnDialog.vue'
import StoreRecordReturnInfoDialog from '../components/StoreRecordReturnInfoDialog.vue'

const loading = ref(false)
const treeLoading = ref(false)
const treeData = ref<GoodsTypeNode[]>([])
const list = ref<StoreRecordRow[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')

const storeType = ref<StoreRecordMode>(1)
const param = ref<StoreRecordPageParams>(createStoreRecordPageParams())

const returnDialogVisible = ref(false)
const returnDialogRow = ref<StoreRecordRow | null>(null)
const returnInfoVisible = ref(false)
const returnInfoList = ref<ReturnInfoItem[]>([])

const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))
const isInMode = computed(() => storeType.value === 1)
const columns = computed(() =>
  isInMode.value ? IN_STORE_RECORD_COLUMNS : OUT_STORE_RECORD_COLUMNS
)

async function loadTree() {
  treeLoading.value = true
  try {
    const res = await fetchGoodsTypeTreeApi()
    const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
    treeData.value = formatGoodsTypeTree(subTypes, true)
  } catch {
    treeData.value = []
  } finally {
    treeLoading.value = false
  }
}

async function loadData() {
  loading.value = true
  try {
    const query = buildStoreRecordQueryParams(param.value)
    const res = isInMode.value
      ? await pageInStoreRecordApi(query)
      : await pageOutStoreRecordApi(query)
    list.value = Array.isArray(res?.list) ? (res.list as StoreRecordRow[]) : []
    total.value = Number(res?.total ?? 0)
    pages.value = Number(res?.pages ?? 1)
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
  param.value = createStoreRecordPageParams()
  toPage.value = ''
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

function onNodeClick(node: GoodsTypeNode) {
  param.value.typeId = node.typeId ?? 0
  param.value.cateName = node.cateName as string | undefined
  param.value.pageNo = 1
  toPage.value = ''
  void loadData()
}

function onModeUpdate(mode: StoreRecordMode) {
  storeType.value = mode
  param.value = createStoreRecordPageParams()
  toPage.value = ''
  void loadData()
}

function onFieldUpdate(key: string, value: unknown) {
  ;(param.value as Record<string, unknown>)[key] = value
}

function onStartTimeChange(value: string) {
  const check = validateDateRange(value, param.value.endTime)
  if (!check.valid) {
    param.value.startTime = ''
    ElMessage.warning(check.message)
  }
}

function onEndTimeChange(value: string) {
  const check = validateDateRange(param.value.startTime, value)
  if (!check.valid) {
    param.value.endTime = ''
    ElMessage.warning(check.message)
  }
}

async function onOutputAccount() {
  try {
    await downloadInStoreRecordApi(buildStoreRecordQueryParams(param.value))
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onOutOutputAccount() {
  try {
    await downloadOutStoreRecordApi(buildStoreRecordQueryParams(param.value))
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onOutputRecordByDepartment() {
  const startTime = param.value.startTime
  const endTime = param.value.endTime
  if (!startTime || !String(startTime).length || !endTime || !String(endTime).length) {
    ElMessage.warning('请先选择时间范围!')
    return
  }
  try {
    await downloadOutStoreByDepartmentApi({ startTime, endTime })
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

function onDelete(row: StoreRecordRow) {
  const id = isInMode.value ? row.inStoreId : row.outStoreId
  ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
    .then(async () => {
      try {
        if (isInMode.value) {
          await deleteInStoreApi(id as number | string)
        } else {
          await deleteOutStoreApi(id as number | string)
        }
        ElMessage.success('删除成功！')
        await loadData()
      } catch {
        // 错误提示由 http 统一拦截器弹出
      }
    })
    .catch(() => {
      // 取消删除
    })
}

function onReturnEdit(row: StoreRecordRow) {
  returnDialogRow.value = row
  returnDialogVisible.value = true
}

async function onReturnConfirm(payload: InStoreReturnPayload | OutStoreReturnPayload) {
  try {
    if (isInMode.value) {
      await updateInStoreReturnApi(payload as InStoreReturnPayload)
      ElMessage.success('修改入库记录成功!')
    } else {
      await updateOutStoreReturnApi(payload as OutStoreReturnPayload)
      ElMessage.success('修改出库记录成功!')
    }
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onShowReturnInfo(row: StoreRecordRow) {
  const ids = Array.isArray(row.returnIds) ? row.returnIds : []
  try {
    const res = isInMode.value
      ? await fetchInStoreReturnInfoApi(ids)
      : await fetchOutStoreReturnInfoApi(ids)
    returnInfoList.value = Array.isArray(res) ? res : []
    returnInfoVisible.value = true
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onDeleteReturn(row: ReturnInfoItem) {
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
    if (isInMode.value) {
      await deleteInStoreReturnApi(row.inStoreId as number | string)
    } else {
      await deleteOutStoreReturnApi(row.outStoreId as number | string)
    }
    ElMessage.success('删除成功！')
    returnInfoVisible.value = false
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 数量列文本与是否可点击查看退货详情（旧 :70-73 / :86-89） */
function numCell(row: StoreRecordRow): { text: string; clickable: boolean } {
  const base = isInMode.value ? row.num : row.neckNum
  const returnNum = row.returnNum
  const clickable = returnNum !== '' && returnNum !== null && returnNum !== undefined
  return { text: formatReturnNumDisplay(base, returnNum), clickable }
}

function formatDateTime(value: unknown): string {
  if (!value) return ''
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

onMounted(() => {
  void loadTree()
  void loadData()
})
</script>

<template>
  <div class="store-record-view">
    <div class="page-card">
      <StoreRecordFilterBar
        :mode="storeType"
        :param="param"
        @update:mode="onModeUpdate"
        @update:field="onFieldUpdate"
        @search="onSearch"
        @reset="onReset"
        @start-time-change="onStartTimeChange"
        @end-time-change="onEndTimeChange"
        @export-in="onOutputAccount"
        @export-out="onOutOutputAccount"
        @export-dept="onOutputRecordByDepartment"
      />
    </div>

    <div class="record-layout">
      <div class="tree-col">
        <DrpGoodsTypeTreePanel
          v-loading="treeLoading"
          :tree-data="treeData"
          caption="物资类别"
          height="560px"
          @node-click="onNodeClick"
        />
      </div>

      <div class="content-col">
        <div class="page-card">
          <el-table v-loading="loading" :data="list" border size="small">
            <el-table-column
              v-for="col in columns"
              :key="col.key"
              :prop="col.key"
              :label="col.label"
              :sortable="col.sortable ? 'custom' : false"
              :min-width="col.key === 'opertor' ? 170 : 100"
            >
              <template v-if="col.key === 'num' || col.key === 'neckNum'" #default="{ row }">
                <span
                  v-if="numCell(row).clickable"
                  class="return-link"
                  @click="onShowReturnInfo(row)"
                >
                  {{ numCell(row).text }}
                </span>
                <span v-else>{{ numCell(row).text }}</span>
              </template>
              <template
                v-else-if="col.key === 'entrepotDate' || col.key === 'outStoreTime'"
                #default="{ row }"
              >
                {{ formatDateTime(row[col.key]) }}
              </template>
              <template v-else-if="col.key === 'opertor'" #default="{ row }">
                <el-button link type="danger" size="small" @click="onDelete(row)">删除</el-button>
                <el-button link type="primary" size="small" @click="onReturnEdit(row)">
                  {{ isInMode ? '入库退货' : '出库退货' }}
                </el-button>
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
      </div>
    </div>

    <StoreRecordReturnDialog
      v-model="returnDialogVisible"
      :mode="isInMode ? 'in' : 'out'"
      :row="returnDialogRow"
      @confirm="onReturnConfirm"
    />

    <StoreRecordReturnInfoDialog
      v-model="returnInfoVisible"
      :list="returnInfoList"
      :mode="isInMode ? 'in' : 'out'"
      @delete="onDeleteReturn"
    />
  </div>
</template>

<style scoped lang="scss">
.store-record-view {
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

.record-layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.tree-col {
  flex: 0 0 260px;
}

.content-col {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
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

.return-link {
  color: var(--red);
  cursor: pointer;
  text-decoration: underline;
}
</style>
