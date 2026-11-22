<script setup lang="ts">
/**
 * 流程类型模板管理主视图（/flow/flowCateMod）
 * 对照旧前端：src/views/flow/form/fm_config/fm_cate_mod/Index.vue:1-266
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import CateEditDialog from '../components/CateEditDialog.vue'
import {
  deleteFlowCateModApi,
  disableFlowCateModApi,
  enableFlowCateModApi,
  pageFlowCateModApi,
  type FlowCateModItem
} from '@/api/flow/fmConfig'
import { DEFAULT_FLOW_CATE_MOD_QUERY, STATE_OPTIONS, resolveStateText } from '../types'
import { resolveCateIconClass } from '../composables/fmConfigPure'

const loading = ref(false)
const cateModList = ref<FlowCateModItem[]>([])
const total = ref(0)

/** 查询参数（默认值对照旧 Index.vue:79-86） */
const param = reactive({ ...DEFAULT_FLOW_CATE_MOD_QUERY })

/** 弹窗状态 */
const cateEditVisible = ref(false)
const editingCateMod = ref<FlowCateModItem | null>(null)

/** 分页加载列表 */
async function loadData(): Promise<void> {
  loading.value = true
  try {
    const res = await pageFlowCateModApi(param)
    cateModList.value = res?.list || []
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
  Object.assign(param, DEFAULT_FLOW_CATE_MOD_QUERY)
  loadData()
}

/** 分页变更 */
function onPaginationChange(payload: { pageNo: number; pageSize: number }): void {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  loadData()
}

/** 添加（对照旧 Index.vue:206-209，开编辑弹窗新增态） */
function onAdd(): void {
  editingCateMod.value = null
  cateEditVisible.value = true
}

/** 编辑（对照旧 Index.vue:249-252） */
function onEdit(row: FlowCateModItem): void {
  editingCateMod.value = row
  cateEditVisible.value = true
}

/** 弹窗保存后刷新 */
function onSaved(): void {
  onReset()
}

/** 单行删除（对照旧 Index.vue:217-226，删除后保持当前页） */
async function onDelete(row: FlowCateModItem): Promise<void> {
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
    await deleteFlowCateModApi(row.cateModId ?? '')
    ElMessage.success('删除成功！')
    await loadData()
  } catch {
    // 异常提示已由 http 拦截器统一处理
  }
}

/** 单行启用 / 停用（对照旧 Index.vue:229-246） */
async function onToggleEnable(row: FlowCateModItem): Promise<void> {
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
      await disableFlowCateModApi(row.cateModId ?? '')
      ElMessage.success('已停用！')
    } else {
      await enableFlowCateModApi(row.cateModId ?? '')
      ElMessage.success('已启用！')
    }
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
  <div class="flow-cate-mod-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar @search="onSearch" @reset="onReset">
      <el-form-item label="流程类型名称：">
        <el-input v-model="param.cateName" placeholder="请输入.." clearable class="query-input" />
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
      :list="cateModList"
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

    <!-- 流程类型模板编辑 -->
    <CateEditDialog
      v-model="cateEditVisible"
      mode="cateMod"
      :cate="editingCateMod"
      @saved="onSaved"
    />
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
