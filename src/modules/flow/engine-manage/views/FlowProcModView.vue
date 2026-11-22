<script setup lang="ts">
/**
 * 流程模板管理主视图（/flow/procmod，含流程图绘制页签）
 * 对照旧前端 src/views/flow/manage/mod/Index.vue:1-389（双卡片 switchType 1/2 切换）。
 * 接口契约（已核实）：/process/mod/page 参数 modName；单行删除/启停参数 modId；
 * 批量请求体为 ID 数组；模板保存体无 isUseRuleGroup / memo。
 */
import { onMounted, ref } from 'vue'
import { Check, Close, Delete, Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import ProcModEditDialog from '../components/ProcModEditDialog.vue'
import WfDiagramDesigner from '../components/WfDiagramDesigner.vue'
import { getTacheGridStateLabel } from '../composables/engineManagePure'
import { useProcModManage } from '../composables/useProcModManage'

const {
  query,
  stateOptions,
  loading,
  modList,
  total,
  selectedRows,
  tableRef,
  dialogVisible,
  editingMod,
  loadModList,
  handleSearch,
  handleReset,
  handlePaginationChange,
  handleSelectionChange,
  handleAdd,
  handleEdit,
  handleSaved,
  handleBatchOption,
  handleDelete,
  handleToggleEnable
} = useProcModManage()

/** 页签：list 流程模板 / draw 流程绘制（对齐旧 switchType 1/2） */
const activeTab = ref('list')
/** 当前绘制目标，仅携带 modId 与 modName（对齐旧 modInfo 传参） */
const drawTarget = ref<{ modId?: number | string; modName?: string } | null>(null)

onMounted(() => {
  loadModList()
})

/** 点击“绘制流程”：带入该行并切换到绘制页签（对齐旧 Index.vue:359-362 onDrawFlow） */
function handleDrawFlow(row: { modId?: number | string; modName?: string }) {
  drawTarget.value = { modId: row.modId, modName: row.modName }
  activeTab.value = 'draw'
}

/** 流程绘制保存后回到列表页签（对齐旧 Index.vue:365-368 doProcModFlowSaveAfter） */
function handleDrawSaved() {
  activeTab.value = 'list'
  drawTarget.value = null
}
</script>

<template>
  <div class="flow-procmod-view">
    <el-tabs v-model="activeTab" class="procmod-tabs">
      <el-tab-pane label="流程模板" name="list">
        <!-- 查询过滤栏 -->
        <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
          <el-form-item label="模板名称：">
            <el-input
              v-model="query.modName"
              placeholder="请输入模板名称"
              clearable
              class="query-input"
              @keyup.enter="handleSearch"
            />
          </el-form-item>

          <el-form-item label="启用状态：">
            <el-select v-model="query.state" placeholder="请选择..." clearable class="query-select">
              <el-option
                v-for="item in stateOptions"
                :key="String(item.value)"
                :label="item.label"
                :value="item.value ?? ''"
              />
            </el-select>
          </el-form-item>
        </OaSearchBar>

        <!-- 模板列表 -->
        <OaTable
          ref="tableRef"
          :list="modList"
          :total="total"
          :loading="loading"
          :page-no="query.pageNo"
          :page-size="query.pageSize"
          row-key="modId"
          @selection-change="handleSelectionChange"
          @pagination-change="handlePaginationChange"
        >
          <template #toolbar-left>
            <div class="toolbar-actions">
              <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
              <el-button
                type="danger"
                plain
                :icon="Delete"
                :disabled="selectedRows.length === 0"
                @click="handleBatchOption(1)"
              >
                批量删除
              </el-button>
              <el-button
                type="primary"
                plain
                :icon="Check"
                :disabled="selectedRows.length === 0"
                @click="handleBatchOption(2)"
              >
                批量启用
              </el-button>
              <el-button
                type="warning"
                plain
                :icon="Close"
                :disabled="selectedRows.length === 0"
                @click="handleBatchOption(3)"
              >
                批量停用
              </el-button>
            </div>
          </template>

          <el-table-column type="selection" width="50" align="center" />
          <el-table-column prop="modName" label="模板名称" min-width="160" show-overflow-tooltip />
          <el-table-column prop="modDesc" label="模板描述" min-width="220" show-overflow-tooltip />
          <el-table-column prop="state" label="启用状态" min-width="100">
            <template #default="{ row }">
              <el-tag v-if="Number(row.state) === 0" type="danger">
                {{ getTacheGridStateLabel(row.state) }}
              </el-tag>
              <span v-else>{{ getTacheGridStateLabel(row.state) }}</span>
            </template>
          </el-table-column>

          <el-table-column label="操作" min-width="260" fixed="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
                <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
                <el-button
                  v-if="Number(row.state) === 1"
                  link
                  type="warning"
                  @click="handleToggleEnable(row)"
                >
                  停用
                </el-button>
                <el-button
                  v-else-if="Number(row.state) === 0"
                  link
                  type="success"
                  @click="handleToggleEnable(row)"
                >
                  启用
                </el-button>
                <el-button link type="primary" @click="handleDrawFlow(row)">绘制流程</el-button>
              </div>
            </template>
          </el-table-column>
        </OaTable>
      </el-tab-pane>

      <!-- 流程绘制页签：未选择模板时禁用（对齐旧“流程绘制”按钮在列表页禁用） -->
      <el-tab-pane label="流程绘制" name="draw" :disabled="!drawTarget">
        <WfDiagramDesigner v-if="drawTarget" :process-mod="drawTarget" @saved="handleDrawSaved" />
        <div v-else class="draw-placeholder card">
          <p class="placeholder-text">
            请在「流程模板」页签选择一条模板，点击操作列「绘制流程」进入。
          </p>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 模板新增/编辑弹窗 -->
    <ProcModEditDialog v-model="dialogVisible" :editing-mod="editingMod" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.flow-procmod-view {
  width: 100%;
}

.query-input {
  width: 200px;
}

.query-select {
  width: 150px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.draw-placeholder {
  padding: 48px 24px;
  text-align: center;
}

.placeholder-text {
  margin: 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
