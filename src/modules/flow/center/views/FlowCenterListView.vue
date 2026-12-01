<script setup lang="ts">
/**
 * 流程中心五合一列表页（D28 / T-0106：P0-5 列宽、全选/禁用提示、全页签标题搜索与 OaTable 异常态）
 * 承接：/flow/index(1) | /flow/dealed(2) | /flow/waitdeal(3) | /flow/search(4) | /flow/control(5)
 */

import { computed, onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import FlowCenterFilterBar from '../components/FlowCenterFilterBar.vue'
import FlowUrgeDialog from '../components/FlowUrgeDialog.vue'
import { useFlowCenterList } from '../composables/useFlowCenterList'
import {
  formatFlowCell,
  isFlowArchived,
  resolveFlowCenterMeta,
  resolveFlowStateTone
} from '../utils/flowCenterPure'

const {
  loading,
  loadError,
  currentType,
  param,
  updateParam,
  flowPage,
  cateLists,
  wfList,
  showAdvanced,
  taskIds,
  wfInstIds,
  insturgeTaskParam,
  showUrgeDialog,
  init,
  getList,
  handleIsH,
  onSearch,
  reloadData,
  setThisYear,
  changeWfCate,
  changeCurrPage,
  changePageSize,
  checkedTaskChange,
  isTaskChecked,
  toggleSelectAllTasks,
  checkedUrgeChange,
  isUrgeChecked,
  toggleSelectAllUrge,
  canUrgeRow,
  onBatchTask,
  openUrgeDialog,
  onFinishInsturgeTask,
  onOutput,
  rowClicked
} = useFlowCenterList()

const pageMeta = computed(() => resolveFlowCenterMeta(currentType.value))
const totalCount = computed<number>(() => Number(flowPage.value.total) || 0)
const showBatchToolbar = computed<boolean>(
  () => currentType.value === 3 || currentType.value === 4 || currentType.value === 5
)

const isAllTasksSelected = computed<boolean>(() => {
  const list = flowPage.value.list || []
  if (list.length === 0) return false
  return list.every((item) => item.taskId && taskIds.value.includes(item.taskId))
})

const isTasksIndeterminate = computed<boolean>(() => {
  const count = taskIds.value.length
  const total = (flowPage.value.list || []).length
  return count > 0 && count < total
})

const urgeableRows = computed(() =>
  (flowPage.value.list || []).filter(
    (row) => canUrgeRow(row) && row.wfInstId !== undefined && row.wfInstId !== null
  )
)

const isAllUrgeSelected = computed<boolean>(() => {
  if (urgeableRows.value.length === 0) return false
  return urgeableRows.value.every((row) => isUrgeChecked(row.wfInstId))
})

const isUrgeIndeterminate = computed<boolean>(() => {
  const selected = urgeableRows.value.filter((row) => isUrgeChecked(row.wfInstId)).length
  return selected > 0 && selected < urgeableRows.value.length
})

const urgeDisabledTooltip = computed<string>(() =>
  urgeableRows.value.length === 0
    ? '当前页无可催办流程（已归档或当前处理人为本人）'
    : '请先勾选未归档且非本人处理的流程'
)

function handleToggleAllTasks(val: boolean | string | number) {
  toggleSelectAllTasks(Boolean(val))
}

function handleToggleAllUrge(val: boolean | string | number) {
  toggleSelectAllUrge(Boolean(val))
}

onMounted(() => {
  init()
})
</script>

<template>
  <div class="flow-center-list-view">
    <!-- 轻量化页头与条数徽章 -->
    <header class="flow-list-header">
      <div class="header-main">
        <h2 class="header-title">{{ pageMeta.title }}</h2>
        <span class="header-subtitle">{{ pageMeta.subtitle }}</span>
      </div>
      <div class="header-badges">
        <span class="scope-chip">{{ param.thisYear ? '近一年数据' : '全部时间范围' }}</span>
        <span class="total-badge">
          共 <strong class="oa-num">{{ totalCount }}</strong> 条
        </span>
      </div>
    </header>

    <!-- 顶部筛选过滤栏 -->
    <FlowCenterFilterBar
      :type="currentType"
      :param="param"
      :cate-lists="cateLists"
      :wf-list="wfList"
      :show-advanced="showAdvanced"
      :loading="loading"
      @update:param="updateParam"
      @update:show-advanced="(val) => (showAdvanced = val)"
      @handle-is-h="handleIsH"
      @search="onSearch"
      @reset="reloadData"
      @toggle-year="setThisYear"
      @change-wf-cate="changeWfCate"
      @export="onOutput"
    />

    <!-- 标准 OaTable（含表头 nowrap、异常重试态与分页器） -->
    <OaTable
      class="flow-table"
      :list="flowPage.list || []"
      :total="totalCount"
      :loading="loading"
      :error="loadError"
      error-title="流程列表加载失败"
      :error-context-hint="pageMeta.title"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="wfInstId"
      empty-text="暂无相关流程记录"
      @update:page-no="changeCurrPage"
      @update:page-size="changePageSize"
      @retry="getList"
    >
      <template v-if="showBatchToolbar" #toolbar-left>
        <template v-if="currentType === 4 || currentType === 5">
          <el-tooltip
            :disabled="wfInstIds.length > 0"
            :content="urgeDisabledTooltip"
            placement="top"
          >
            <span class="toolbar-btn-tooltip-wrap">
              <el-button
                type="warning"
                plain
                :disabled="wfInstIds.length === 0"
                @click="openUrgeDialog"
              >
                催办
              </el-button>
            </span>
          </el-tooltip>
          <span v-if="wfInstIds.length > 0" class="selection-hint">
            已选 <strong class="oa-num">{{ wfInstIds.length }}</strong> 项
          </span>
        </template>

        <template v-else-if="currentType === 3">
          <el-button type="primary" :disabled="taskIds.length === 0" @click="onBatchTask(0)">
            批量审批
          </el-button>
          <el-button :disabled="taskIds.length === 0" @click="onBatchTask(1)"> 批量知晓 </el-button>
          <span v-if="taskIds.length > 0" class="selection-hint">
            已选 <strong class="oa-num">{{ taskIds.length }}</strong> 项待办
          </span>
        </template>
      </template>

      <!-- 待办事项勾选列 (type = 3) -->
      <el-table-column v-if="currentType === 3" width="48" align="center" class-name="col-checkbox">
        <template #header>
          <el-checkbox
            :model-value="isAllTasksSelected"
            :indeterminate="isTasksIndeterminate"
            aria-label="全选当前页待办"
            @change="handleToggleAllTasks"
          />
        </template>
        <template #default="{ row }">
          <el-checkbox
            :model-value="isTaskChecked(row.taskId)"
            @click.stop
            @change="() => checkedTaskChange(row)"
          />
        </template>
      </el-table-column>

      <!-- 流程查询/监控勾选列 (type = 4 || type = 5) -->
      <el-table-column
        v-else-if="currentType === 4 || currentType === 5"
        width="48"
        align="center"
        class-name="col-checkbox"
      >
        <template #header>
          <el-tooltip
            :disabled="urgeableRows.length > 0"
            content="当前页暂无可催办的流程"
            placement="top"
          >
            <span class="checkbox-tooltip-wrap">
              <el-checkbox
                :model-value="isAllUrgeSelected"
                :indeterminate="isUrgeIndeterminate"
                :disabled="urgeableRows.length === 0"
                aria-label="全选当前页可催办流程"
                @change="handleToggleAllUrge"
              />
            </span>
          </el-tooltip>
        </template>
        <template #default="{ row }">
          <el-tooltip
            :disabled="canUrgeRow(row)"
            content="已归档或当前处理人为本人，无需催办"
            placement="right"
          >
            <span class="checkbox-tooltip-wrap" @click.stop>
              <el-checkbox
                :model-value="isUrgeChecked(row.wfInstId)"
                :disabled="!canUrgeRow(row)"
                @change="() => checkedUrgeChange(row)"
              />
            </span>
          </el-tooltip>
        </template>
      </el-table-column>

      <!-- 2. entName：归属企业 -->
      <el-table-column label="归属企业" min-width="96" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'cell-empty': !row.entName }">{{ formatFlowCell(row.entName) }}</span>
        </template>
      </el-table-column>

      <!-- 3. wfCateName：流程类型 -->
      <el-table-column label="流程类型" min-width="96" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'cell-empty': !row.wfCateName }">
            {{ formatFlowCell(row.wfCateName) }}
          </span>
        </template>
      </el-table-column>

      <!-- 4. wfName：流程名称（纠偏旧前端误显 wfTitle 的重复列缺陷） -->
      <el-table-column label="流程名称" min-width="112" show-overflow-tooltip>
        <template #default="{ row }">
          <span
            class="flow-name-text"
            :class="{ 'text-danger': Boolean(row.backFlag) }"
            :title="Boolean(row.backFlag) ? '此流程有回退记录' : row.wfName || row.wfTitle || ''"
          >
            {{ formatFlowCell(row.wfName || row.wfTitle) }}
          </span>
        </template>
      </el-table-column>

      <!-- 5. wfTitle：流程标题 -->
      <el-table-column label="流程标题" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="flow-title-link" title="点我查看流程详情" @click="rowClicked(row)">
            {{ formatFlowCell(row.wfTitle) }}
          </span>
        </template>
      </el-table-column>

      <!-- 6. isH：是否归档 -->
      <el-table-column label="是否归档" width="92" align="center">
        <template #default="{ row }">
          <span class="archive-text" :class="{ 'is-archived': isFlowArchived(row.isH) }">
            {{ isFlowArchived(row.isH) ? '已归档' : '未归档' }}
          </span>
        </template>
      </el-table-column>

      <!-- 7. createMan：发起人 -->
      <el-table-column label="发起人" min-width="116" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'cell-empty': !row.createMan }">
            {{ formatFlowCell(row.createMan) }}
          </span>
        </template>
      </el-table-column>

      <!-- 8. createTime：发起时间 -->
      <el-table-column label="发起时间" width="148" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="cell-time oa-num" :class="{ 'cell-empty': !row.createTime }">
            {{ formatFlowCell(row.createTime) }}
          </span>
        </template>
      </el-table-column>

      <!-- 9. actName：当前节点 -->
      <el-table-column label="当前节点" min-width="104" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'cell-empty': !row.actName }">{{ formatFlowCell(row.actName) }}</span>
        </template>
      </el-table-column>

      <!-- 10. userName：当前处理人 -->
      <el-table-column label="当前处理人" min-width="116" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'cell-empty': !row.userName }">
            {{ formatFlowCell(row.userName) }}
          </span>
        </template>
      </el-table-column>

      <!-- 11. processStateName：流程状态 -->
      <el-table-column label="流程状态" width="96" align="center">
        <template #default="{ row }">
          <span
            v-if="row.processStateName"
            class="flow-state-tag"
            :class="`is-${resolveFlowStateTone(row)}`"
          >
            {{ row.processStateName }}
          </span>
          <span v-else class="cell-empty">—</span>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 催办流程弹窗 -->
    <FlowUrgeDialog
      v-model="showUrgeDialog"
      :urge-model="insturgeTaskParam"
      @confirm="onFinishInsturgeTask"
    />
  </div>
</template>

<style scoped lang="scss" src="../components/flow-center-list.scss"></style>
