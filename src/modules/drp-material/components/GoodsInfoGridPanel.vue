<script setup lang="ts">
/**
 * 共享物资选择器面板（T-0027）
 * 对照旧前端 src/views/drp/list/GoodsInfoGrid.vue（250 行）
 * - 查询：物资名称（旧 :10）
 * - 列表：勾选 / 物资名称 / 单价 / 单位 / 仓库名称 / 库存数量（旧 :114-121）
 * - 分页：上一页/下一页 + 页码跳转（旧 :33-47）
 * - 行点击回传当前勾选集合（旧 :231-234 rowClicked）
 * 供物资出库页（GoodsOutStore.vue:45）与材料分解表选子材料复用。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { pageGoodsSelectorApi, type GoodsbaseItem } from '@/api/drp-material'
import { isPageJumpOk, resolvePageCount } from '../composables/drpMaterialPure'
import { GOODS_SELECTOR_COLUMNS } from '../types'

const props = withDefaults(
  defineProps<{
    /** 删除后需同步移除勾选的外部物资 id（旧 delId） */
    delId?: number | string
    /** 保存成功后重置勾选（旧 saveState） */
    saveState?: boolean
    /** 弹窗显隐（旧 isEdit，用于重新加载） */
    visible?: boolean
    /** 是否多选（默认 true，出库与分解表选材均为多选） */
    multiple?: boolean
  }>(),
  {
    delId: 0,
    saveState: false,
    visible: false,
    multiple: true
  }
)

const emit = defineEmits<{
  (e: 'row-clicked', row: GoodsbaseItem, selected: GoodsbaseItem[]): void
}>()

const loading = ref(false)
const list = ref<GoodsbaseItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')
const selectLists = ref<GoodsbaseItem[]>([])
const goodsName = ref('')

const param = ref({ goodsId: '', goodsName: '', pageNo: 1, pageSize: 10 })
const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))

async function loadData() {
  loading.value = true
  try {
    const res = await pageGoodsSelectorApi({ ...param.value })
    const rows = Array.isArray(res?.list) ? res.list : []
    if (selectLists.value.length) {
      rows.forEach((item) => {
        const hit = selectLists.value.find((it) => String(it.goodsId) === String(item.goodsId))
        item.checked = Boolean(hit)
      })
    } else {
      rows.forEach((item) => {
        item.checked = false
      })
    }
    list.value = rows
    total.value = resolvePageCount(res?.total, 0)
    pages.value = resolvePageCount(res?.pages, 1)
  } catch {
    list.value = []
    total.value = 0
    pages.value = 1
  } finally {
    loading.value = false
  }
}

function onSearch() {
  // 旧 GoodsInfoGrid.vue:176 onSearch 中执行 this.param.goodsName = this.goodsName
  param.value.goodsName = goodsName.value
  param.value.pageNo = 1
  toPage.value = ''
  void loadData()
}

function onReset() {
  param.value = { goodsId: '', goodsName: '', pageNo: 1, pageSize: 10 }
  goodsName.value = ''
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

function toggleChecked(row: GoodsbaseItem) {
  // 勾选态由 v-model 写入 row.checked，此处仅同步维护待回传的勾选集合
  const idx = selectLists.value.findIndex((it) => String(it.goodsId) === String(row.goodsId))
  if (idx > -1) {
    selectLists.value.splice(idx, 1)
  } else {
    selectLists.value.push(row)
  }
}

function onRowClick(row: GoodsbaseItem) {
  emit('row-clicked', row, [...selectLists.value])
}

onMounted(() => {
  void loadData()
})

watch(
  () => props.delId,
  (val) => {
    if (val && Number(val) !== 0) {
      selectLists.value = selectLists.value.filter((item) => String(item.goodsId) !== String(val))
      void loadData()
    }
  }
)

watch(
  () => props.saveState,
  (val) => {
    if (val) {
      selectLists.value = []
      void loadData()
    }
  }
)

watch(
  () => props.visible,
  (val) => {
    if (val) void loadData()
  }
)
</script>

<template>
  <div class="goods-info-grid">
    <div class="grid-toolbar">
      <span class="toolbar-label">物资名称：</span>
      <el-input v-model="goodsName" style="width: 200px" @keyup.enter="onSearch" />
      <el-button type="primary" size="small" @click="onSearch">查询</el-button>
      <el-button size="small" @click="onReset">重置</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="list"
      border
      stripe
      size="small"
      row-key="goodsId"
      @row-click="onRowClick"
    >
      <el-table-column v-if="multiple" label="勾选" width="56" align="center">
        <template #default="{ row }">
          <el-checkbox v-model="row.checked" @change="toggleChecked(row)" />
        </template>
      </el-table-column>
      <template v-for="col in GOODS_SELECTOR_COLUMNS" :key="col.key">
        <el-table-column
          v-if="col.key !== 'goodsId'"
          :prop="col.key"
          :label="col.label"
          :min-width="col.key === 'goodsName' ? 160 : 100"
        />
      </template>
    </el-table>

    <div class="grid-pagination">
      <el-pagination
        :current-page="param.pageNo"
        :page-size="param.pageSize"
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
</template>

<style scoped lang="scss">
.goods-info-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.grid-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.toolbar-label {
  font-size: var(--font-size-small);
  color: var(--text);
}

.grid-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.total-text {
  font-size: var(--font-size-mini);
  color: var(--muted);
}
</style>
