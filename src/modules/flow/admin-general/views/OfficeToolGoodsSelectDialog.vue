<template>
  <!--
    办公用品物资选择弹窗（任务卡 T-0050）
    对照旧前端：GoodsInfoGrid.vue:1-51,54-59,114-121,178-247（查询/表格/勾选/分页）
  -->
  <el-dialog
    :model-value="visible"
    title="选择物资"
    width="860px"
    destroy-on-close
    class="office-tool-goods-dialog"
    @update:model-value="(val: boolean) => !val && closeDialog()"
  >
    <div class="filter-header-bar">
      <div class="filter-item keyword-filter">
        <span class="filter-label">物资名称：</span>
        <el-input
          v-model="keyword"
          placeholder="物资名称"
          clearable
          class="filter-input"
          @keyup.enter="handleSearch"
        />
      </div>
      <el-button type="primary" @click="handleSearch">查询</el-button>
      <el-button @click="handleReset">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="list" stripe border size="small" class="goods-table">
      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ row }">
          <el-checkbox :model-value="isChecked(row)" @change="toggleRow(row)" />
        </template>
      </el-table-column>
      <el-table-column prop="goodsName" label="物资名称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="price" label="单价" width="100" align="right" />
      <el-table-column prop="unit" label="单位" width="80" align="center" />
      <el-table-column prop="entrepotName" label="仓库名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="allNum" label="库存数量" width="100" align="right" />
    </el-table>

    <div class="pagination-footer-bar">
      <el-pagination
        v-model:current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next, jumper"
        size="small"
        @current-change="onPageChange"
      />
    </div>

    <template #footer>
      <el-button @click="closeDialog">取消</el-button>
      <el-button type="primary" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 办公用品物资选择弹窗（任务卡 T-0050）
 * 对照旧前端 GoodsInfoGrid.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - :54-59 查询参数 { goodsId:'', goodsName:'', pageNo:1, pageSize:10 }（接口契约零改动）
 * - :178-205 分页查询与已勾选回填、:212-228 勾选增删、:231-234 行点击上报
 * - :144-153 明细删除后同步勾选态（delId 监听，新实现由 removedGoodsId 驱动）
 * 勾选态跨页保持（旧 selectLists 生命周期），确定时由父级统一初始化 neckNum/note 并合并。
 */
import { ref, watch } from 'vue'
import { pageGoodsSelectorApi, type GoodsbaseItem } from '@/api/flow/admin-general'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 表格行删除的 goodsId，用于同步弹窗勾选态（旧 GoodsInfoGrid.vue:144-153 delId） */
    removedGoodsId?: number | string | null
  }>(),
  {
    removedGoodsId: null
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', items: GoodsbaseItem[]): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const list = ref<GoodsbaseItem[]>([])
const selected = ref<GoodsbaseItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)

/** 查询参数与旧 paramData 逐字一致（GoodsInfoGrid.vue:54-59） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageGoodsSelectorApi({
      goodsId: '',
      goodsName: keyword.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    list.value = res?.list || []
    total.value = Number(res?.total) || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function isChecked(row: GoodsbaseItem): boolean {
  return selected.value.some((it) => String(it.goodsId) === String(row.goodsId))
}

/** 勾选增删（旧 GoodsInfoGrid.vue:212-228 checkedChange） */
function toggleRow(row: GoodsbaseItem) {
  const idx = selected.value.findIndex((it) => String(it.goodsId) === String(row.goodsId))
  if (idx >= 0) {
    selected.value.splice(idx, 1)
  } else {
    selected.value.push(row)
  }
}

function handleSearch() {
  pageNo.value = 1
  void loadData()
}

function handleReset() {
  keyword.value = ''
  pageNo.value = 1
  void loadData()
}

function onPageChange(page: number) {
  pageNo.value = page
  void loadData()
}

function handleConfirm() {
  emit('confirm', selected.value)
  emit('update:visible', false)
}

function closeDialog() {
  emit('update:visible', false)
  emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    pageNo.value = 1
    void loadData()
  },
  // immediate：兼容以可见态直接挂载（旧 GoodsInfoGrid.vue:140-142,164-166 created→init→loadData）
  { immediate: true }
)

// 明细删除后同步勾选态（旧 GoodsInfoGrid.vue:144-153 delId 监听）
watch(
  () => props.removedGoodsId,
  (id) => {
    if (id === null || id === undefined || id === '') return
    selected.value = selected.value.filter((it) => String(it.goodsId) !== String(id))
    void loadData()
  }
)
</script>

<style scoped lang="scss">
.filter-header-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;

  .filter-label {
    font-size: var(--font-size-small);
    color: var(--text);
    white-space: nowrap;
  }
}

.keyword-filter {
  flex: 1;
  min-width: 220px;
}

.goods-table {
  width: 100%;
}

.pagination-footer-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
