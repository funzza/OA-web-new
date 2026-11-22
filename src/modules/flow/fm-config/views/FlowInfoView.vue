<script setup lang="ts">
/**
 * 流程信息管理主视图（/flow/flowInfo）
 * 对照旧前端：src/views/flow/form/fm_config/fm_info/Index.vue:1-421
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import FlowInfoEditDialog from '../components/FlowInfoEditDialog.vue'
import FlowModSelectorDialog from '../components/FlowModSelectorDialog.vue'
import {
  deleteFlowInfoApi,
  deleteFlowInfoBatchApi,
  disableFlowInfoApi,
  disableFlowInfoBatchApi,
  enableFlowInfoApi,
  enableFlowInfoBatchApi,
  listFlowCateApi,
  pageFlowInfoApi,
  type FlowCateItem,
  type FlowInfoItem
} from '@/api/flow/fmConfig'
import {
  DEFAULT_FLOW_INFO_QUERY,
  STATE_OPTIONS,
  resolveStateText,
  type BatchOptionType
} from '../types'
import { extractBatchIds } from '../composables/fmConfigPure'

const loading = ref(false)
const flowInfoList = ref<FlowInfoItem[]>([])
const total = ref(0)

/** 流程类型下拉（对照旧 Index.vue:199-201） */
const cateList = ref<FlowCateItem[]>([])

/** 查询参数（默认值对照旧 Index.vue:98-106） */
const param = reactive({ ...DEFAULT_FLOW_INFO_QUERY })

/** 勾选行（对照旧 selectLists） */
const selectedRows = ref<FlowInfoItem[]>([])

/** 弹窗状态 */
const modSelectorVisible = ref(false)
const flowInfoEditVisible = ref(false)
const editingFlowInfo = ref<FlowInfoItem | null>(null)

/** 分页加载列表 */
async function loadData(): Promise<void> {
  selectedRows.value = []
  loading.value = true
  try {
    const res = await pageFlowInfoApi(param)
    flowInfoList.value = res?.list || []
    total.value = Number(res?.total || 0)
  } catch {
    // 异常提示已由 http 拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 加载流程类型下拉 */
async function loadCateList(): Promise<void> {
  try {
    const res = await listFlowCateApi()
    cateList.value = Array.isArray(res) ? res : []
  } catch {
    cateList.value = []
  }
}

/** 查询：重置到第 1 页 */
function onSearch(): void {
  param.pageNo = 1
  loadData()
}

/** 重置查询 */
function onReset(): void {
  Object.assign(param, DEFAULT_FLOW_INFO_QUERY)
  loadData()
}

/** 分页变更 */
function onPaginationChange(payload: { pageNo: number; pageSize: number }): void {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  loadData()
}

/** 行勾选切换 */
function onRowCheck(row: FlowInfoItem): void {
  const index = selectedRows.value.findIndex((item) => item.wfId === row.wfId)
  if (index > -1) {
    selectedRows.value.splice(index, 1)
  } else {
    selectedRows.value.push(row)
  }
}

/** 行是否勾选 */
function isChecked(id?: number | string): boolean {
  return selectedRows.value.some((item) => item.wfId === id)
}

/** 添加入口：从流程信息模板库中添加（对照旧 Index.vue:242-244） */
function onAddFromLib(): void {
  modSelectorVisible.value = true
}

/** 编辑（对照旧 Index.vue:247-250） */
function onEdit(row: FlowInfoItem): void {
  editingFlowInfo.value = row
  flowInfoEditVisible.value = true
}

/** 弹窗保存后刷新 */
function onSaved(): void {
  selectedRows.value = []
  onReset()
}

/** 单行删除（对照旧 Index.vue:266-274，删除后重置回第 1 页） */
async function onDelete(row: FlowInfoItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`您确认删除【${row.wfName}】业务流程吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteFlowInfoApi(row.wfId ?? '')
    ElMessage.success('删除成功！')
    onReset()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 单行启用 / 停用（对照旧 Index.vue:371-387） */
async function onToggleEnable(row: FlowInfoItem): Promise<void> {
  const isEnabled = Number(row.state) === 1
  const message = isEnabled
    ? `您确定停用【${row.wfName}】业务流程吗？`
    : `您确定启用【${row.wfName}】业务流程吗？`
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
      await disableFlowInfoApi(row.wfId ?? '')
      ElMessage.success('已停用！')
    } else {
      await enableFlowInfoApi(row.wfId ?? '')
      ElMessage.success('已启用！')
    }
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 批量操作（复刻旧 batchOption 与 checkBatchOption 前置校验） */
async function onBatch(type: BatchOptionType): Promise<void> {
  const check = extractBatchIds(selectedRows.value, 'wfId', type)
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
      await deleteFlowInfoBatchApi(check.ids)
      ElMessage.success('删除成功！')
      onReset()
    } else if (type === 2) {
      await enableFlowInfoBatchApi(check.ids)
      ElMessage.success('启用成功！')
      selectedRows.value = []
      await loadData()
    } else {
      await disableFlowInfoBatchApi(check.ids)
      ElMessage.success('停用成功！')
      selectedRows.value = []
      await loadData()
    }
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

onMounted(() => {
  loadCateList()
  loadData()
})
</script>

<template>
  <div class="flow-info-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar @search="onSearch" @reset="onReset">
      <el-form-item label="流程名称：">
        <el-input v-model="param.wfName" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="流程类型：">
        <el-select v-model="param.wfCateId" placeholder="请选择..." class="query-select">
          <el-option label="请选择..." :value="''" />
          <el-option
            v-for="item in cateList"
            :key="String(item.wfCateId)"
            :label="item.cateName"
            :value="item.wfCateId ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="启用状态：">
        <el-select v-model="param.state" placeholder="请选择..." class="query-select">
          <el-option
            v-for="item in STATE_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <!-- 数据表格 -->
    <OaTable
      :list="flowInfoList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      empty-text="没有数据"
      @pagination-change="onPaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="onAddFromLib">添加</el-button>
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
          <el-checkbox :model-value="isChecked(row.wfId)" @change="onRowCheck(row)" />
        </template>
      </el-table-column>
      <el-table-column prop="wfName" label="流程名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="wfCateName" label="流程类型" min-width="120" show-overflow-tooltip />
      <el-table-column prop="createTime" label="创建日期" min-width="150" />
      <el-table-column prop="wfDesc" label="流程简介" min-width="160" show-overflow-tooltip />
      <el-table-column label="状态" width="100" align="center">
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

    <!-- 从流程信息模板库中添加 -->
    <FlowModSelectorDialog v-model="modSelectorVisible" @saved="onSaved" />

    <!-- 流程信息编辑 -->
    <FlowInfoEditDialog
      v-model="flowInfoEditVisible"
      :flow-info="editingFlowInfo"
      :cate-list="cateList"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 160px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
</style>
