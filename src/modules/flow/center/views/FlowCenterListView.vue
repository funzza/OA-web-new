<script setup lang="ts">
/**
 * 流程中心五合一列表页（Wave 3：P1-3 & P2-4 视觉与契约精修）
 * 承接：/flow/index(1) | /flow/dealed(2) | /flow/waitdeal(3) | /flow/search(4) | /flow/control(5)
 * 对照旧前端：src/views/flow/Index.vue:1-224, 277-729
 */

import { computed, onMounted } from 'vue'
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
  canUrgeRow,
  onBatchTask,
  openUrgeDialog,
  onFinishInsturgeTask,
  onOutput,
  rowClicked
} = useFlowCenterList()

const pageMeta = computed(() => resolveFlowCenterMeta(currentType.value))
const totalCount = computed<number>(() => Number(flowPage.value.total) || 0)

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

function handleToggleAllTasks(val: boolean | string | number) {
  toggleSelectAllTasks(Boolean(val))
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

    <!-- 数据表格卡片容器 -->
    <div class="table-card card">
      <!-- 批量操作工具栏（仅在待办、查询、监控时出现） -->
      <div v-if="currentType === 3 || currentType === 4 || currentType === 5" class="table-toolbar">
        <template v-if="currentType === 4 || currentType === 5">
          <el-button
            type="warning"
            plain
            :disabled="wfInstIds.length === 0"
            @click="openUrgeDialog"
          >
            催办
          </el-button>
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
      </div>

      <!-- 表格内容（列宽适配 1280px 零横向截断，1680px 自适应舒展） -->
      <div class="table-body">
        <el-table v-loading="loading" :data="flowPage.list || []" border class="flow-table">
          <template #empty>
            <div class="flow-table-empty">
              <div class="empty-illustration" aria-hidden="true">
                <svg viewBox="0 0 64 52" fill="none" stroke="currentColor" stroke-width="1.6">
                  <rect x="8" y="8" width="48" height="36" rx="6" />
                  <line x1="8" y1="18" x2="56" y2="18" />
                  <line x1="18" y1="27" x2="36" y2="27" stroke-linecap="round" />
                  <line x1="18" y1="34" x2="46" y2="34" stroke-linecap="round" />
                </svg>
              </div>
              <span class="empty-title">暂无相关流程记录</span>
            </div>
          </template>

          <!-- 待办事项勾选列 (type = 3) -->
          <el-table-column
            v-if="currentType === 3"
            width="42"
            align="center"
            class-name="col-checkbox"
          >
            <template #header>
              <el-checkbox
                :model-value="isAllTasksSelected"
                :indeterminate="isTasksIndeterminate"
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
            width="42"
            align="center"
            class-name="col-checkbox"
          >
            <template #default="{ row }">
              <el-checkbox
                v-if="canUrgeRow(row)"
                :model-value="isUrgeChecked(row.wfInstId)"
                @click.stop
                @change="() => checkedUrgeChange(row)"
              />
            </template>
          </el-table-column>

          <!-- 2. entName：归属企业 -->
          <el-table-column label="归属企业" min-width="78" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'cell-empty': !row.entName }">{{ formatFlowCell(row.entName) }}</span>
            </template>
          </el-table-column>

          <!-- 3. wfCateName：流程类型 -->
          <el-table-column label="流程类型" min-width="84" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'cell-empty': !row.wfCateName }">
                {{ formatFlowCell(row.wfCateName) }}
              </span>
            </template>
          </el-table-column>

          <!-- 4. wfName：流程名称（纠偏旧前端误显 wfTitle 的重复列缺陷） -->
          <el-table-column label="流程名称" min-width="96" show-overflow-tooltip>
            <template #default="{ row }">
              <span
                class="flow-name-text"
                :class="{ 'text-danger': Boolean(row.backFlag) }"
                :title="
                  Boolean(row.backFlag) ? '此流程有回退记录' : row.wfName || row.wfTitle || ''
                "
              >
                {{ formatFlowCell(row.wfName || row.wfTitle) }}
              </span>
            </template>
          </el-table-column>

          <!-- 5. wfTitle：流程标题 -->
          <el-table-column label="流程标题" min-width="144" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="flow-title-link" title="点我查看流程详情" @click="rowClicked(row)">
                {{ formatFlowCell(row.wfTitle) }}
              </span>
            </template>
          </el-table-column>

          <!-- 6. isH：是否归档 -->
          <el-table-column label="是否归档" width="72" align="center">
            <template #default="{ row }">
              <span class="archive-text" :class="{ 'is-archived': isFlowArchived(row.isH) }">
                {{ isFlowArchived(row.isH) ? '已归档' : '未归档' }}
              </span>
            </template>
          </el-table-column>

          <!-- 7. createMan：发起人 -->
          <el-table-column label="发起人" min-width="72" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'cell-empty': !row.createMan }">
                {{ formatFlowCell(row.createMan) }}
              </span>
            </template>
          </el-table-column>

          <!-- 8. createTime：发起时间 -->
          <el-table-column label="发起时间" width="130" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="cell-time oa-num" :class="{ 'cell-empty': !row.createTime }">
                {{ formatFlowCell(row.createTime) }}
              </span>
            </template>
          </el-table-column>

          <!-- 9. actName：当前节点 -->
          <el-table-column label="当前节点" min-width="80" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'cell-empty': !row.actName }">{{ formatFlowCell(row.actName) }}</span>
            </template>
          </el-table-column>

          <!-- 10. userName：当前处理人 -->
          <el-table-column label="当前处理人" min-width="74" show-overflow-tooltip>
            <template #default="{ row }">
              <span :class="{ 'cell-empty': !row.userName }">
                {{ formatFlowCell(row.userName) }}
              </span>
            </template>
          </el-table-column>

          <!-- 11. processStateName：流程状态 -->
          <el-table-column label="流程状态" width="74" align="center">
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
        </el-table>
      </div>

      <!-- 标准 OaTable 风格分页栏 -->
      <div v-if="totalCount > 0" class="table-pagination">
        <el-pagination
          :current-page="param.pageNo"
          :page-size="param.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="totalCount"
          layout="total, sizes, prev, pager, next, jumper"
          background
          @current-change="changeCurrPage"
          @size-change="changePageSize"
        />
      </div>
    </div>

    <!-- 催办流程弹窗 -->
    <FlowUrgeDialog
      v-model="showUrgeDialog"
      :urge-model="insturgeTaskParam"
      @confirm="onFinishInsturgeTask"
    />
  </div>
</template>

<style scoped lang="scss" src="../components/flow-center-list.scss"></style>
