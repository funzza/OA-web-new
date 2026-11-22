<script setup lang="ts">
/**
 * 流程类型管理主视图（/flow/flowCate）
 * 对照旧前端：src/views/flow/form/fm_config/fm_cate/Index.vue:1-377
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import CateEditDialog from '../components/CateEditDialog.vue'
import CateModSelectorDialog from '../components/CateModSelectorDialog.vue'
import {
  deleteFlowCateApi,
  deleteFlowCateBatchApi,
  disableFlowCateApi,
  disableFlowCateBatchApi,
  enableFlowCateApi,
  enableFlowCateBatchApi,
  pageFlowCateApi,
  type FlowCateItem
} from '@/api/flow/fmConfig'
import {
  DEFAULT_FLOW_CATE_QUERY,
  CATE_STATE_OPTIONS,
  resolveStateText,
  type BatchOptionType
} from '../types'
import { extractBatchIds, resolveCateIconClass } from '../composables/fmConfigPure'

const loading = ref(false)
const cateList = ref<FlowCateItem[]>([])
const total = ref(0)

/** 查询参数（默认值对照旧 Index.vue:92-99） */
const param = reactive({ ...DEFAULT_FLOW_CATE_QUERY })

/** 勾选行（对照旧 selectLists） */
const selectedRows = ref<FlowCateItem[]>([])

/** 弹窗状态 */
const modSelectorVisible = ref(false)
const cateEditVisible = ref(false)
const editingCate = ref<FlowCateItem | null>(null)

/** 分页加载列表 */
async function loadData(): Promise<void> {
  selectedRows.value = []
  loading.value = true
  try {
    const res = await pageFlowCateApi(param)
    cateList.value = res?.list || []
    total.value = Number(res?.total || 0)
  } catch {
    // 异常提示已由 http 拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 查询：重置到第 1 页 */
function onSearch(): void {
  param.pageNo = 1
  loadData()
}

/** 重置查询 */
function onReset(): void {
  Object.assign(param, DEFAULT_FLOW_CATE_QUERY)
  loadData()
}

/** 分页变更 */
function onPaginationChange(payload: { pageNo: number; pageSize: number }): void {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  loadData()
}

/** 行勾选切换 */
function onRowCheck(row: FlowCateItem): void {
  const index = selectedRows.value.findIndex((item) => item.wfCateId === row.wfCateId)
  if (index > -1) {
    selectedRows.value.splice(index, 1)
  } else {
    selectedRows.value.push(row)
  }
}

/** 行是否勾选 */
function isChecked(id?: number | string): boolean {
  return selectedRows.value.some((item) => item.wfCateId === id)
}

/** 新增入口：从流程类型库中添加 */
function onAddFromLib(): void {
  modSelectorVisible.value = true
}

/** 编辑 */
function onEdit(row: FlowCateItem): void {
  editingCate.value = row
  cateEditVisible.value = true
}

/** 弹窗保存后刷新 */
function onSaved(): void {
  selectedRows.value = []
  onReset()
}

/** 单行删除（对照旧 Index.vue:233-242，删除后保持当前页） */
async function onDelete(row: FlowCateItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`您确认删除【${row.cateName}】流程类型吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteFlowCateApi(row.wfCateId ?? '')
    ElMessage.success('删除成功！')
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 单行启用 / 停用（对照旧 Index.vue:331-349） */
async function onToggleEnable(row: FlowCateItem): Promise<void> {
  const isEnabled = Number(row.state) === 1
  const message = isEnabled
    ? `您确定停用【${row.cateName}】流程类型吗？`
    : `您确定启用【${row.cateName}】流程类型吗？`
  try {
    await ElMessageBox.confirm(message, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    if (isEnabled) {
      await disableFlowCateApi(row.wfCateId ?? '')
      ElMessage.success('已停用！')
    } else {
      await enableFlowCateApi(row.wfCateId ?? '')
      ElMessage.success('已启用！')
    }
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 批量操作（复刻旧 batchOption 与 checkBatchOption 前置校验） */
async function onBatch(type: BatchOptionType): Promise<void> {
  const check = extractBatchIds(selectedRows.value, 'wfCateId', type)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const confirmText =
    type === 1
      ? '您确认删除选中的信息吗？'
      : type === 2
        ? '您确认启用选中的信息吗？'
        : '您确认停用选中的信息吗？'
  try {
    await ElMessageBox.confirm(confirmText, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    if (type === 1) {
      await deleteFlowCateBatchApi(check.ids)
      ElMessage.success('删除成功！')
      param.pageNo = 1
    } else if (type === 2) {
      await enableFlowCateBatchApi(check.ids)
      ElMessage.success('启用成功！')
    } else {
      await disableFlowCateBatchApi(check.ids)
      ElMessage.success('停用成功！')
    }
    selectedRows.value = []
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="flow-cate-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar @search="onSearch" @reset="onReset">
      <el-form-item label="流程类型名称：">
        <el-input v-model="param.cateName" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="启用状态：">
        <el-select v-model="param.state" placeholder="请选择..." class="query-select">
          <el-option
            v-for="item in CATE_STATE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <!-- 数据表格 -->
    <OaTable
      :list="cateList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      empty-text="没有数据"
      @pagination-change="onPaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="onAddFromLib"
            >从流程类型库中添加</el-button
          >
          <el-button
            type="danger"
            plain
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="onBatch(1)"
          >
            批量删除
          </el-button>
          <el-button
            type="success"
            plain
            :icon="Check"
            :disabled="selectedRows.length === 0"
            @click="onBatch(2)"
          >
            批量启用
          </el-button>
          <el-button
            type="warning"
            plain
            :icon="Close"
            :disabled="selectedRows.length === 0"
            @click="onBatch(3)"
          >
            批量停用
          </el-button>
        </div>
      </template>

      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ row }">
          <el-checkbox :model-value="isChecked(row.wfCateId)" @change="onRowCheck(row)" />
        </template>
      </el-table-column>
      <el-table-column label="图标" width="70" align="center">
        <template #default="{ row }">
          <i
            v-if="resolveCateIconClass(row.cateIcon)"
            :class="resolveCateIconClass(row.cateIcon)"
          ></i>
          <span v-else class="icon-empty">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="cateName" label="类型名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="cateDesc" label="类型简介" min-width="160" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="80" align="center" />
      <el-table-column label="启用状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="Number(row.state) === 1 ? 'success' : 'danger'">
            {{ resolveStateText(row.state) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="danger" @click="onDelete(row)">删除</el-button>
            <el-button link type="primary" @click="onEdit(row)">编辑</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="onToggleEnable(row)"
            >
              停用
            </el-button>
            <el-button v-else link type="success" @click="onToggleEnable(row)">启用</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 从流程类型库中添加 -->
    <CateModSelectorDialog v-model="modSelectorVisible" @saved="onSaved" />

    <!-- 流程类型编辑 -->
    <CateEditDialog v-model="cateEditVisible" mode="cate" :cate="editingCate" @saved="onSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 140px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.icon-empty {
  color: var(--muted);
}

.row-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
</style>
