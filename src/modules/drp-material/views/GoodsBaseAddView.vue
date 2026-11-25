<script setup lang="ts">
/**
 * 物资入库（/drp/goodsbaseadd）
 * - 查询：物资名称 / 物资类别（叶子下拉）/ 库存量 / 所在仓库（字典 entrepot）/ 入库人（拆分至 GoodsBaseAddFilterBar）；
 * - 表格：商品名称/商品类别/单价/单位/余量（<= 0 标红）/仓库名称/入库时间/入库人/备注/操作；
 * - 新增/修改弹窗：GoodsEditDialog（含图片上传），删除 GET /drp/goodsbase/deleteGoodsbaseInfo，
 *   入库 POST /drp/instore/save（storeType 固定 0）；状态与动作收敛至 useGoodsBaseAdd。
 * - LI-102 修复②：入库时间统一经 GoodsEditDialog 使用 <el-date-picker value-format="YYYY-MM-DD">，
 *   替代旧版未注册日期控件；旧版残留 debugger 语句已清除。
 */
import { onMounted, ref } from 'vue'
import type { GoodsbaseItem } from '@/api/drp-material'
import { isStockDanger } from '../composables/drpMaterialPure'
import { useGoodsBaseAdd } from '../composables/useGoodsBaseAdd'
import GoodsBaseAddFilterBar from '../components/GoodsBaseAddFilterBar.vue'
import GoodsEditDialog from '../components/GoodsEditDialog.vue'
import InStoreDialog from '../components/InStoreDialog.vue'

const {
  loading,
  list,
  total,
  typeOptions,
  operatorList,
  entrepotOptions,
  param,
  dialogVisible,
  dialogMode,
  currentRow,
  inStoreVisible,
  onSearch,
  onReset,
  onPageChange,
  onAdd,
  onEdit,
  onDialogConfirm,
  onDelete,
  onInStoreConfirm,
  formatDate,
  init
} = useGoodsBaseAdd()

const inStoreDialog = ref<InstanceType<typeof InStoreDialog> | null>(null)

function onInStore(row: GoodsbaseItem) {
  inStoreVisible.value = true
  inStoreDialog.value?.reset(row.goodsId ?? '')
}

onMounted(init)
</script>

<template>
  <div class="goods-base-add-view">
    <GoodsBaseAddFilterBar
      v-model:param="param"
      :type-options="typeOptions"
      :entrepot-options="entrepotOptions"
      :operator-list="operatorList"
      @search="onSearch"
      @reset="onReset"
    />

    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="primary" @click="onAdd">添加</el-button>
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
            <el-button link type="primary" size="small" @click="onInStore(row)">入库</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="total > 0" class="table-pagination">
        <el-pagination
          :current-page="Number(param.pageNo)"
          :page-size="Number(param.pageSize)"
          :total="total"
          layout="total, prev, pager, next, jumper"
          background
          @current-change="onPageChange"
        />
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

.num-danger {
  color: var(--red);
  font-weight: 600;
}
</style>
