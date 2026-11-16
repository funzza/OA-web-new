<script setup lang="ts">
/**
 * 流程中心五合一列表页
 * 承接：
 * - /flow/index: 我的请求 (type = 1)
 * - /flow/dealed: 已办事项 (type = 2)
 * - /flow/waitdeal: 待办事项 (type = 3)
 * - /flow/search: 流程查询 (type = 4)
 * - /flow/control: 流程监控 (type = 5)
 * 对照旧前端：src/views/flow/Index.vue:1-224, 277-729
 */

import { computed, onMounted } from 'vue'
import FlowCenterFilterBar from '../components/FlowCenterFilterBar.vue'
import FlowUrgeDialog from '../components/FlowUrgeDialog.vue'
import { useFlowCenterList } from '../composables/useFlowCenterList'

const {
  loading,
  currentType,
  param,
  updateParam,
  flowPage,
  cateLists,
  wfList,
  toPage,
  showAdvanced,
  taskIds,
  wfInstIds,
  insturgeTaskParam,
  showUrgeDialog,
  isGoOk,
  init,
  handleIsH,
  onSearch,
  reloadData,
  setThisYear,
  changeWfCate,
  changeCurrPage,
  goToCurrPage,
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
          <el-button type="danger" :disabled="wfInstIds.length === 0" @click="openUrgeDialog">
            催办
          </el-button>
        </template>

        <template v-else-if="currentType === 3">
          <el-button type="success" :disabled="taskIds.length === 0" @click="onBatchTask(0)">
            批量审批
          </el-button>
          <el-button type="danger" :disabled="taskIds.length === 0" @click="onBatchTask(1)">
            批量知晓
          </el-button>
        </template>
      </div>

      <!-- 表格内容 -->
      <el-table v-loading="loading" :data="flowPage.list || []" border stripe class="flow-table">
        <!-- 待办事项勾选列 (type = 3) -->
        <el-table-column
          v-if="currentType === 3"
          width="55"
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
          width="55"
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
        <el-table-column prop="entName" label="归属企业" min-width="120" show-overflow-tooltip />

        <!-- 3. wfCateName：流程类型 -->
        <el-table-column prop="wfCateName" label="流程类型" min-width="110" show-overflow-tooltip />

        <!-- 4. wfName：流程名称 -->
        <el-table-column label="流程名称" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span
              :class="{ 'text-danger': Boolean(row.backFlag) }"
              :title="Boolean(row.backFlag) ? '此流程有回退记录' : ''"
            >
              {{ row.wfTitle || row.wfName }}
            </span>
          </template>
        </el-table-column>

        <!-- 5. wfTitle：流程标题 -->
        <el-table-column label="流程标题" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="flow-title-link" title="点我查看流程详情" @click="rowClicked(row)">
              {{ row.wfTitle }}
            </span>
          </template>
        </el-table-column>

        <!-- 6. isH：是否归档 -->
        <el-table-column label="是否归档" width="95" align="center">
          <template #default="{ row }">
            <span>{{ Number(row.isH) === 1 ? '已归档' : '未归档' }}</span>
          </template>
        </el-table-column>

        <!-- 7. createMan：发起人 -->
        <el-table-column prop="createMan" label="发起人" min-width="100" show-overflow-tooltip />

        <!-- 8. createTime：发起时间 -->
        <el-table-column prop="createTime" label="发起时间" min-width="160" show-overflow-tooltip />

        <!-- 9. actName：当前节点 -->
        <el-table-column prop="actName" label="当前节点" min-width="120" show-overflow-tooltip />

        <!-- 10. userName：当前处理人 -->
        <el-table-column prop="userName" label="当前处理人" min-width="110" show-overflow-tooltip />

        <!-- 11. processStateName：流程状态 -->
        <el-table-column
          prop="processStateName"
          label="流程状态"
          min-width="110"
          show-overflow-tooltip
        />
      </el-table>

      <!-- 分页栏与页码跳转 -->
      <div class="flow-pagination-bar">
        <div class="pagination-left">
          <el-pagination
            :current-page="param.pageNo"
            :page-size="param.pageSize"
            :total="flowPage.total || 0"
            layout="prev, pager, next"
            background
            prev-text="上页"
            next-text="下页"
            @current-change="changeCurrPage"
          />

          <div class="page-jumper">
            <el-input
              v-model="toPage"
              type="number"
              placeholder="页码"
              class="to-page-input"
              @keyup.enter="goToCurrPage"
            />
            <el-button
              type="primary"
              :disabled="!isGoOk"
              :title="isGoOk ? `跳转至第${toPage}页` : '页码范围超出'"
              @click="goToCurrPage"
            >
              跳转
            </el-button>
          </div>
        </div>

        <div class="pagination-right">
          <span class="page-total-text">
            {{ param.pageSize }}条/页 | 共 {{ flowPage.total || 0 }} 条
          </span>
        </div>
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

<style scoped lang="scss">
.flow-center-list-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.table-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.table-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.flow-table {
  width: 100%;
}

.text-danger {
  color: var(--red);
  font-weight: 500;
}

.flow-title-link {
  color: var(--blue);
  cursor: pointer;
  transition: color 0.2s ease;

  &:hover {
    color: var(--blue-hover);
    text-decoration: underline;
  }
}

.flow-pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
  padding-top: 8px;
}

.pagination-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.page-jumper {
  display: flex;
  align-items: center;
  gap: 6px;
}

.to-page-input {
  width: 80px;
}

.pagination-right {
  display: flex;
  align-items: center;
}

.page-total-text {
  font-size: var(--font-size-caption);
  color: var(--muted);
}
</style>
