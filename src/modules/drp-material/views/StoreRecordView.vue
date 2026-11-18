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
 *
 * T-0066：状态编排抽离至 composables/useStoreRecord.ts（守 D18 单文件 400 行门禁），
 * 本文件仅保留模板装配；查询栏字段回写由 useStoreRecord 的 StoreRecordFilterField
 * 白名单收敛，彻底移除原先的索引签名敞口强转写法。
 */
import { onMounted } from 'vue'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'
import StoreRecordFilterBar from '../components/StoreRecordFilterBar.vue'
import StoreRecordReturnDialog from '../components/StoreRecordReturnDialog.vue'
import StoreRecordReturnInfoDialog from '../components/StoreRecordReturnInfoDialog.vue'
import { useStoreRecord } from '../composables/useStoreRecord'

const {
  loading,
  treeLoading,
  treeData,
  list,
  total,
  toPage,
  storeType,
  param,
  isGoOk,
  isInMode,
  columns,
  returnDialogVisible,
  returnDialogRow,
  returnInfoVisible,
  returnInfoList,
  loadTree,
  loadData,
  onSearch,
  onReset,
  onPageChange,
  goToCurrPage,
  onNodeClick,
  onModeUpdate,
  onFieldUpdate,
  onStartTimeChange,
  onEndTimeChange,
  onOutputAccount,
  onOutOutputAccount,
  onOutputRecordByDepartment,
  onDelete,
  onReturnEdit,
  onReturnConfirm,
  onShowReturnInfo,
  onDeleteReturn,
  numCell,
  formatDateTime
} = useStoreRecord()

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
