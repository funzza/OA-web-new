<script setup lang="ts">
/**
 * 物资盘点与维护（T-0027，/drp/goodMaintain）
 * 对照旧前端 src/views/drp/GoodsMaintain.vue（355 行）
 *
 * - 左侧类别树 + 右侧查询（物资名称 / 余量查询）与查询/重置/导出/校正数据（旧 :11-27）
 * - 台账表列见 GOODS_LEDGER_COLUMNS（旧 :161-178）
 * - 分页：上一页/下一页 + 页码跳转（旧 :49-66）
 * - 物资盘点：POST /drp/goodsbase/update 仅传 goodsId/price/num/physical（旧 :282-295）
 * - 二维码：/dlfile/imgGoods/{goodsId}.jpg（旧 :322-327,203-207）
 * - 导出：GET /drp/goodsbase/outOutputGoods（LI-102③，旧 :329-337）
 * - 校正数据：GET /drp/goodsbase/correctionData（旧 :343-349）
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  correctGoodsbaseDataApi,
  downloadGoodsLedgerApi,
  fetchGoodsTypeTreeApi,
  pageGoodsbaseInfoApi,
  updateGoodsbaseCheckApi,
  type GoodsTypeNode,
  type GoodsbaseItem,
  type GoodsbaseSavePayload
} from '@/api/drp-material'
import {
  createGoodsbasePageParams,
  formatGoodsTypeTree,
  isPageJumpOk,
  resolvePageCount,
  resolvePrimaryId
} from '../composables/drpMaterialPure'
import { ALLOWANCE_OPTIONS, GOODS_LEDGER_COLUMNS, type GoodsLedgerPageParams } from '../types'
import { useAuthStore } from '@/stores/auth'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'
import GoodsEditDialog from '../components/GoodsEditDialog.vue'
import GoodsQrCodeDialog from '../components/GoodsQrCodeDialog.vue'

const authStore = useAuthStore()
const loading = ref(false)
const treeLoading = ref(false)
const treeData = ref<GoodsTypeNode[]>([])
const list = ref<GoodsbaseItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')
const param = ref<GoodsLedgerPageParams>(createGoodsbasePageParams())

const checkVisible = ref(false)
const checkRow = ref<GoodsbaseItem | null>(null)
const qrVisible = ref(false)
const qrGoodsId = ref<number | string>('')
const qrGoodsName = ref('')

const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))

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
  param.value = createGoodsbasePageParams()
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
  // 空串/null 均视为未选中，归一为 0（后端 null 序列化为 ""，严禁把 "" 当有效主键）
  param.value.typeId = resolvePrimaryId(node.typeId)
  param.value.cateName = node.cateName
  param.value.pageNo = 1
  toPage.value = ''
  void loadData()
}

function onCheck(row: GoodsbaseItem) {
  checkRow.value = row
  checkVisible.value = true
}

/**
 * 物资盘点确认（旧 GoodsMaintain.vue:282-295 onUpdate）
 * 弹窗回传为 GoodsbaseSavePayload（含表单全字段），此处按盘点 update 的
 * 4 字段契约（goodsId/price/num/physical）显式收敛为 GoodsbaseUpdatePayload，
 * 主键取自当前行，单价/数量/盘点数量取自弹窗回填值。
 */
async function onCheckConfirm(payload: GoodsbaseSavePayload) {
  const row = checkRow.value
  if (!row) return
  try {
    await updateGoodsbaseCheckApi({
      goodsId: resolvePrimaryId(row.goodsId),
      price: payload.price ?? '',
      num: payload.num ?? '',
      physical: payload.physical ?? ''
    })
    ElMessage.success('修改成功')
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

function onQrCode(row: GoodsbaseItem) {
  qrGoodsId.value = resolvePrimaryId(row.goodsId, '')
  qrGoodsName.value = String(row.goodsName ?? '')
  qrVisible.value = true
}

async function onOutputGoods() {
  try {
    await downloadGoodsLedgerApi({ ...param.value })
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onCorrectionData() {
  try {
    await ElMessageBox.confirm('您确认校正物资数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await correctGoodsbaseDataApi()
    ElMessage.success('数据修正成功！')
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

onMounted(() => {
  void loadTree()
  void loadData()
})
</script>

<template>
  <div class="goods-maintain-view">
    <div class="maintain-layout">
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
          <div class="filter-row">
            <div class="filter-item">
              <span class="filter-label">物资名称</span>
              <el-input v-model="param.goodsName" style="width: 180px" @keyup.enter="onSearch" />
            </div>
            <div class="filter-item">
              <span class="filter-label">余量查询</span>
              <el-select v-model="param.allowance" style="width: 160px">
                <el-option
                  v-for="item in ALLOWANCE_OPTIONS"
                  :key="item.value"
                  :label="item.text"
                  :value="item.value"
                />
              </el-select>
            </div>
            <div class="filter-actions">
              <el-button type="primary" @click="onSearch">查询</el-button>
              <el-button @click="onReset">重置</el-button>
              <el-button type="success" @click="onOutputGoods">导出</el-button>
              <el-button type="warning" @click="onCorrectionData">校正数据</el-button>
            </div>
          </div>
        </div>

        <div class="page-card">
          <el-table v-loading="loading" :data="list" border size="small">
            <el-table-column
              v-for="col in GOODS_LEDGER_COLUMNS"
              :key="col.key"
              :prop="col.key"
              :label="col.label"
              :sortable="col.sortable ? 'custom' : false"
              :min-width="col.key === 'operate' ? 120 : 100"
            >
              <template v-if="col.key === 'imgId'" #default="{ row }">
                <el-button link type="primary" size="small" @click="onQrCode(row)"
                  >二维码</el-button
                >
              </template>
              <template v-else-if="col.key === 'operate'" #default="{ row }">
                <el-button link type="primary" size="small" @click="onCheck(row)"
                  >物资盘点</el-button
                >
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

    <GoodsEditDialog
      v-model="checkVisible"
      mode="check"
      :row="checkRow"
      @confirm="onCheckConfirm"
    />

    <GoodsQrCodeDialog
      v-model="qrVisible"
      :goods-id="qrGoodsId"
      :goods-name="qrGoodsName"
      :token="authStore.token"
    />
  </div>
</template>

<style scoped lang="scss">
.maintain-layout {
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
  gap: 12px 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
}

.filter-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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

.qr-body {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
}

.qr-img {
  max-width: 100%;
}

.qr-empty {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
