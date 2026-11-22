<script setup lang="ts">
/**
 * 流程信息模板管理主视图（/flow/flowInfoMod）
 * 对照旧前端：src/views/flow/form/fm_config/fm_info_mod/Index.vue:1-293
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import FlowInfoModEditDialog from '../components/FlowInfoModEditDialog.vue'
import {
  deleteFlowInfoModApi,
  disableFlowInfoModApi,
  enableFlowInfoModApi,
  listFlowCateModApi,
  pageFlowInfoModApi,
  type FlowCateModItem,
  type FlowInfoModItem
} from '@/api/flow/fmConfig'
import { DEFAULT_FLOW_INFO_MOD_QUERY, STATE_OPTIONS, resolveStateText } from '../types'

const loading = ref(false)
const flowModList = ref<FlowInfoModItem[]>([])
const total = ref(0)

/** 流程类型模板下拉（对照旧 Index.vue:188-190） */
const cateModList = ref<FlowCateModItem[]>([])

/** 查询参数（默认值对照旧 Index.vue:92-100） */
const param = reactive({ ...DEFAULT_FLOW_INFO_MOD_QUERY })

/** 弹窗状态 */
const flowModEditVisible = ref(false)
const editingFlowMod = ref<FlowInfoModItem | null>(null)

/** 分页加载列表 */
async function loadData(): Promise<void> {
  loading.value = true
  try {
    const res = await pageFlowInfoModApi(param)
    flowModList.value = res?.list || []
    total.value = Number(res?.total || 0)
  } catch {
    // 异常提示已由 http 拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 加载流程类型模板下拉 */
async function loadCateModList(): Promise<void> {
  try {
    const res = await listFlowCateModApi()
    cateModList.value = Array.isArray(res) ? res : []
  } catch {
    cateModList.value = []
  }
}

/** 查询：重置到第 1 页 */
function onSearch(): void {
  param.pageNo = 1
  loadData()
}

/** 重置查询 */
function onReset(): void {
  Object.assign(param, DEFAULT_FLOW_INFO_MOD_QUERY)
  loadData()
}

/** 分页变更 */
function onPaginationChange(payload: { pageNo: number; pageSize: number }): void {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  loadData()
}

/** 添加（对照旧 Index.vue:232-236，开编辑弹窗新增态） */
function onAdd(): void {
  editingFlowMod.value = null
  flowModEditVisible.value = true
}

/** 编辑（对照旧 Index.vue:276-279） */
function onEdit(row: FlowInfoModItem): void {
  editingFlowMod.value = row
  flowModEditVisible.value = true
}

/** 弹窗保存后刷新 */
function onSaved(): void {
  onReset()
}

/** 单行删除（对照旧 Index.vue:244-253，删除后重置回第 1 页） */
async function onDelete(row: FlowInfoModItem): Promise<void> {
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
    await deleteFlowInfoModApi(row.wfModId ?? '')
    ElMessage.success('删除成功！')
    onReset()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 单行启用 / 停用（对照旧 Index.vue:256-273） */
async function onToggleEnable(row: FlowInfoModItem): Promise<void> {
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
      await disableFlowInfoModApi(row.wfModId ?? '')
      ElMessage.success('已停用！')
    } else {
      await enableFlowInfoModApi(row.wfModId ?? '')
      ElMessage.success('已启用！')
    }
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

onMounted(() => {
  loadCateModList()
  loadData()
})
</script>

<template>
  <div class="flow-info-mod-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar @search="onSearch" @reset="onReset">
      <el-form-item label="流程名称：">
        <el-input v-model="param.wfName" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="流程类型：">
        <el-select v-model="param.cateModId" placeholder="请选择..." class="query-select">
          <el-option label="请选择..." :value="''" />
          <el-option
            v-for="item in cateModList"
            :key="String(item.cateModId)"
            :label="item.cateName"
            :value="item.cateModId ?? ''"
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
      :list="flowModList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      empty-text="没有数据"
      @pagination-change="onPaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="onAdd">添加</el-button>
        </div>
      </template>

      <el-table-column prop="wfName" label="流程名称" min-width="140" show-overflow-tooltip />
      <el-table-column
        prop="wfCateModName"
        label="流程类型"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column prop="createTime" label="创建日期" min-width="150" />
      <el-table-column prop="wfDesc" label="流程简介" min-width="160" show-overflow-tooltip />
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

    <!-- 流程信息模板编辑 -->
    <FlowInfoModEditDialog
      v-model="flowModEditVisible"
      :flow-mod="editingFlowMod"
      :cate-mod-list="cateModList"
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
