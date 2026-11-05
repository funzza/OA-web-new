<script setup lang="ts">
/**
 * 流程模板应用面板（/flow/apply 流程模板配置页签）
 * 对照旧前端：src/views/flow/manage/apply/ProcAppGrid.vue:1-369
 * 表格列：勾选 / 模板名称 modName / 路由方式 / 机构名称 orgName / 模板描述 appDesc / 启用状态 / 操作；
 * 工具栏：添加、批量删除（idName 'seqId' + /process/app/deleteBatch）；
 * 行操作：调度规则、规则组、编辑、删除、启用/停用。
 */
import { reactive, ref, watch } from 'vue'
import { Plus, Delete } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import ProcAppEditDialog from './ProcAppEditDialog.vue'
import {
  checkEngineBatchOption,
  ENGINE_BATCH_META,
  resolveRoutingModeLabel
} from '../composables/engineManagePure'
import {
  deleteProcAppApi,
  deleteProcAppBatchApi,
  disableProcAppApi,
  enableProcAppApi,
  pageProcAppApi,
  type ProcAppItem,
  type ProcAppPageParams,
  type WfInfoItem
} from '@/api/flow/engineManage'

const props = defineProps<{
  selectedFlow: WfInfoItem | null
}>()

const emit = defineEmits<{
  (e: 'config-schedu', row: ProcAppItem): void
  (e: 'config-rulegroup', row: ProcAppItem): void
}>()

/** 确认弹窗统一配置（对齐旧 msg.confirm 警告样式） */
const confirmOptions = {
  type: 'warning' as const,
  confirmButtonText: '确定',
  cancelButtonText: '取消'
}

/** 统一确认弹窗：用户取消时返回 false */
async function confirmAction(message: string): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, '提示', confirmOptions)
    return true
  } catch {
    return false
  }
}

/** 分页初始参数（旧 ProcAppGrid.vue:65-71 paramData + state 契约补充项） */
const initialQuery: ProcAppPageParams = {
  modName: '',
  entId: '',
  state: null,
  pageNo: 1,
  pageSize: 10,
  wfId: undefined
}

const query = reactive<ProcAppPageParams>({ ...initialQuery })
const loading = ref(false)
const appList = ref<ProcAppItem[]>([])
const total = ref(0)
const selectedRows = ref<ProcAppItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
/** 弹窗状态与当前编辑行（null 表示新增） */
const dialogVisible = ref(false)
const currentApp = ref<ProcAppItem | null>(null)

/**
 * 加载流程应用分页列表（对齐旧 ProcAppGrid.vue:188-202 loadData）
 * 选中缺省直接早退（不加任何锁，LI-080 修复①同口径）。
 */
async function loadAppData() {
  if (!props.selectedFlow || !props.selectedFlow.wfId) {
    appList.value = []
    total.value = 0
    return
  }
  loading.value = true
  selectedRows.value = []
  tableRef.value?.clearSelection()
  try {
    const res = await pageProcAppApi({
      pageNo: query.pageNo,
      pageSize: query.pageSize,
      wfId: props.selectedFlow.wfId,
      modName: query.modName,
      entId: '',
      state: query.state
    })
    appList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

// 旧 ProcAppGrid.vue:162-168 watch selectedFlow：切换流程即重载
watch(
  () => props.selectedFlow,
  () => {
    query.pageNo = 1
    loadAppData()
  },
  { immediate: true }
)

/** 分页事件（旧 ProcAppGrid.vue:344-347 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  loadAppData()
}

/** 多选变更 */
function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as ProcAppItem[]
}

/** 打开新增弹窗（旧 :210-213 onAdd） */
function handleAdd() {
  currentApp.value = null
  dialogVisible.value = true
}

/** 打开编辑弹窗并回填行数据（旧 :216-219 onUpdate） */
function handleEdit(row: ProcAppItem | Record<string, unknown>) {
  currentApp.value = row as ProcAppItem
  dialogVisible.value = true
}

/** 弹窗保存完成回调：重载当前查询（旧 :339-342 doProcAppSaveAfter） */
function handleSaved() {
  loadAppData()
}

/** 批量删除（对齐旧 :235-275 batchOption：仅删除一种批量操作） */
async function handleBatchDelete() {
  const check = checkEngineBatchOption({ lists: selectedRows.value, type: 1, idName: 'seqId' })
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  if (!(await confirmAction(ENGINE_BATCH_META[1].confirmMsg))) {
    return
  }
  await deleteProcAppBatchApi(check.ids)
  ElMessage.success(ENGINE_BATCH_META[1].successMsg)
  selectedRows.value = []
  tableRef.value?.clearSelection()
  query.pageNo = 1
  loadAppData()
}

/** 单行删除（旧 :222-231 onDelete，确认文案按任务卡口径） */
async function handleDelete(row: ProcAppItem | Record<string, unknown>) {
  const app = row as ProcAppItem
  if (!(await confirmAction('您确认删除选中的信息吗？'))) {
    return
  }
  await deleteProcAppApi(app.seqId as number | string)
  ElMessage.success('删除成功！')
  loadAppData()
}

/** 单行启用/停用（对齐旧 :314-331 onEnable） */
async function handleToggleState(row: ProcAppItem | Record<string, unknown>) {
  const app = row as ProcAppItem
  const isEnabled = Number(app.state) === 1
  const actionText = isEnabled ? '停用' : '启用'
  if (!(await confirmAction(`您确定${actionText}【${app.modName}】模板吗？`))) {
    return
  }
  if (isEnabled) {
    await disableProcAppApi(app.seqId as number | string)
    ElMessage.success('已停用！')
  } else {
    await enableProcAppApi(app.seqId as number | string)
    ElMessage.success('已启用！')
  }
  loadAppData()
}
</script>

<template>
  <div class="proc-app-panel">
    <div class="current-flow-tip">
      当前流程：【{{ (selectedFlow && selectedFlow.wfName) || '未选中' }}】
    </div>

    <OaTable
      ref="tableRef"
      :list="appList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="success" :icon="Plus" @click="handleAdd">添加</el-button>
          <!-- 不置 disabled：空选择时走 checkEngineBatchOption 拦截并提示“请选择需要操作的信息！” -->
          <el-button type="danger" :icon="Delete" @click="handleBatchDelete">批量删除</el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="modName" label="模板名称" min-width="140" />
      <el-table-column label="路由方式" min-width="90">
        <template #default="{ row }">
          <el-tag size="small" effect="plain">{{ resolveRoutingModeLabel(row) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="机构名称" min-width="140" />
      <el-table-column prop="appDesc" label="模板描述" min-width="160" show-overflow-tooltip />
      <el-table-column label="启用状态" min-width="90">
        <template #default="{ row }">
          <el-tag v-if="Number(row.state) === 0" type="danger" size="small">已停用</el-tag>
          <span v-else-if="Number(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="300" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button link type="primary" @click="emit('config-schedu', row)">调度规则</el-button>
            <el-button link type="success" @click="emit('config-rulegroup', row)">规则组</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="handleToggleState(row)"
            >
              停用
            </el-button>
            <el-button v-else link type="success" @click="handleToggleState(row)">启用</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <ProcAppEditDialog
      v-model="dialogVisible"
      :editing-app="currentApp"
      :wf-id="selectedFlow ? selectedFlow.wfId : null"
      :wf-name="selectedFlow ? selectedFlow.wfName : ''"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.current-flow-tip {
  margin-bottom: 10px;
  font-size: var(--font-size-small);
  color: var(--red);
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
