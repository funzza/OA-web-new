<script setup lang="ts">
/**
 * 物资盘点及查询（T-0027，/drp/goodsSearch）
 * 对照旧前端 src/views/drp/GoodsSearch.vue（256 行）
 *
 * - 左侧类别树 + 物资名称查询 + 查询/重置（旧 :11-26）
 * - 台账表列见 GOODS_SEARCH_COLUMNS（旧 :145-156）
 * - 分页：上一页/下一页 + 页码跳转（旧 :39-56）
 * - 二维码：/dlfile/imgGoods/{goodsId}.jpg（旧 :173-177）
 * - 接口：GET /drp/goodsbase/info（旧 :191）
 *
 * 旧缺陷修复：GoodsSearch.vue:17-21 存在第二个无 v-model 的"物资名称"输入框
 * （死控件），:205-210 与 :227-232 重复定义同名 reloadData 方法，均在此清理。
 */
import { computed, onMounted, ref } from 'vue'
import {
  fetchGoodsTypeTreeApi,
  pageGoodsbaseInfoApi,
  type GoodsTypeNode,
  type GoodsbaseItem
} from '@/api/drp-material'
import {
  createGoodsbasePageParams,
  formatGoodsTypeTree,
  isPageJumpOk,
  resolvePageCount,
  resolvePrimaryId
} from '../composables/drpMaterialPure'
import { GOODS_SEARCH_COLUMNS, type GoodsLedgerPageParams } from '../types'
import { useAuthStore } from '@/stores/auth'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'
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
  void loadTree()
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

function onQrCode(row: GoodsbaseItem) {
  qrGoodsId.value = resolvePrimaryId(row.goodsId, '')
  qrGoodsName.value = String(row.goodsName ?? '')
  qrVisible.value = true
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
  void loadTree()
  void loadData()
})
</script>

<template>
  <div class="goods-search-view">
    <div class="search-layout">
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
              <el-input v-model="param.goodsName" style="width: 200px" @keyup.enter="onSearch" />
            </div>
            <div class="filter-actions">
              <el-button type="primary" @click="onSearch">查询</el-button>
              <el-button @click="onReset">重置</el-button>
            </div>
          </div>
        </div>

        <div class="page-card">
          <el-table v-loading="loading" :data="list" border size="small">
            <el-table-column
              v-for="col in GOODS_SEARCH_COLUMNS"
              :key="col.key"
              :prop="col.key"
              :label="col.label"
              :sortable="col.sortable ? 'custom' : false"
              :min-width="col.key === 'remark' ? 160 : 100"
            >
              <template v-if="col.key === 'entrepotDate'" #default="{ row }">
                {{ formatDate(row.entrepotDate) }}
              </template>
              <template v-else-if="col.key === 'imgId'" #default="{ row }">
                <el-button link type="primary" size="small" @click="onQrCode(row)"
                  >二维码</el-button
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

    <GoodsQrCodeDialog
      v-model="qrVisible"
      :goods-id="qrGoodsId"
      :goods-name="qrGoodsName"
      :token="authStore.token"
    />
  </div>
</template>

<style scoped lang="scss">
.search-layout {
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
