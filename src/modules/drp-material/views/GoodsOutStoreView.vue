<script setup lang="ts">
/**
 * 物资出库（T-0027，/drp/outStore）
 * 对照旧前端 src/views/drp/GoodsOutStore.vue（210 行）
 *
 * - 工具栏：添加 / 保存（旧 :7-10）
 * - 领用部门必填（旧 :187-190）
 * - 表格：序号/物资名称/单价/单位/库存数量/领用数量(可编辑)/操作（旧 :99-108）
 * - 选物资弹窗：GoodsInfoGridPanel（旧 :44-46）
 * - 保存：POST /drp/outstore/save，体为 { receiver, receiverDept, lists }（旧 :184-204）
 *
 * 差异说明：旧 :106 备注列被注释、:35-37 备注插槽为死代码，故领用数量旁
 * 不展示备注列；旧 :146-152 onModRowClick 将 neckNum 置 0、note 置 ''，
 * 新仓在 mergeSelectedGoods 纯函数中等价实现。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { saveOutStoreApi, type GoodsbaseItem, type OutStoreGoodsItem } from '@/api/drp-material'
import { mergeSelectedGoods, validateOutStockNum } from '../composables/drpMaterialPure'
import GoodsInfoGridPanel from '../components/GoodsInfoGridPanel.vue'

const receiverDept = ref('')
const saveGoodsList = ref<OutStoreGoodsItem[]>([])
const selectGoodsList = ref<OutStoreGoodsItem[]>([])
const selectorVisible = ref(false)
const saving = ref(false)

const hasRows = computed(() => saveGoodsList.value.length > 0)

function onAdd() {
  selectorVisible.value = true
}

/** 物资选择器行点击：回传当前勾选集合（旧 :146-152 onModRowClick） */
function onRowClicked(_row: GoodsbaseItem, selected: GoodsbaseItem[]) {
  selectGoodsList.value = selected
}

/** 确定：去重合并入保存列表（旧 :154-171 onEditOk） */
function onSelectorConfirm() {
  saveGoodsList.value = mergeSelectedGoods(selectGoodsList.value, saveGoodsList.value)
  selectorVisible.value = false
}

function onDelete(index: number) {
  ElMessageBox.confirm('您确认删除该条数据吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
    .then(() => {
      saveGoodsList.value.splice(index, 1)
    })
    .catch(() => {
      // 取消删除
    })
}

async function onSave() {
  if (receiverDept.value === '') {
    ElMessage.error('请填写领用部门！')
    return
  }
  // 任务卡 §4.1.2：校验出库数量不超过当前库存
  const invalid = saveGoodsList.value.find((item) => {
    const check = validateOutStockNum(item.neckNum, item.allNum)
    return !check.valid
  })
  if (invalid) {
    ElMessage.error(validateOutStockNum(invalid.neckNum, invalid.allNum).message)
    return
  }
  saving.value = true
  try {
    await saveOutStoreApi({
      receiver: '',
      receiverDept: receiverDept.value,
      lists: saveGoodsList.value
    })
    ElMessage.success('保存成功！')
    saveGoodsList.value = []
    selectGoodsList.value = []
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="goods-out-store-view">
    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="primary" size="small" @click="onAdd">添加</el-button>
        <el-button
          type="primary"
          size="small"
          :disabled="!hasRows"
          :loading="saving"
          @click="onSave"
        >
          保存
        </el-button>
      </div>
    </div>

    <div class="page-card">
      <div class="dept-row">
        <span class="dept-label">领用部门</span>
        <el-input v-model="receiverDept" class="dept-input" placeholder="请输入领用部门" />
      </div>

      <el-table :data="saveGoodsList" border size="small">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="goodsName" label="物资名称" min-width="140" />
        <el-table-column prop="price" label="单价" min-width="90" />
        <el-table-column prop="unit" label="单位" min-width="70" />
        <el-table-column prop="allNum" label="库存数量" min-width="100" />
        <el-table-column label="领用数量" min-width="120">
          <template #default="{ row }">
            <el-input v-model="row.neckNum" type="number" size="small" class="neck-num-input" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="onDelete($index)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <OaDialog v-model="selectorVisible" title="选择物资" width="820px" @confirm="onSelectorConfirm">
      <GoodsInfoGridPanel :visible="selectorVisible" @row-clicked="onRowClicked" />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.goods-out-store-view {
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
}

.dept-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.dept-label {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
}

.dept-input {
  width: 240px;
  max-width: 100%;
}

.neck-num-input {
  min-width: 5rem;
}
</style>
