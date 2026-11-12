<template>
  <div class="progress-management-view">
    <!-- 筛选区（旧 Index.vue :4-25） -->
    <div class="filter-card">
      <div class="filter-item">
        <span class="filter-label">部门：</span>
        <el-select v-model="queryForm.orgId" class="filter-select" @change="onOrgChange">
          <el-option
            v-for="item in orgList"
            :key="item.orgId"
            :label="item.orgName"
            :value="item.orgId!"
          />
        </el-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">是否完成考核：</span>
        <el-select v-model="queryForm.state" class="filter-select" @change="onStateChange">
          <el-option
            v-for="item in stateOptions"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </div>
      <div class="filter-actions">
        <el-button type="warning" @click="onReset">重置</el-button>
      </div>
    </div>

    <!-- 表格（旧 :27-40）：状态绿已完成/红未完成；查看按 enableNumber 禁用；催办永久禁用 -->
    <div class="table-card">
      <el-table :data="list" border :empty-text="loading ? '正在加载' : '没有数据'">
        <el-table-column prop="performanceEnableCount" label="需考核人数" />
        <el-table-column prop="examinerName" label="考核负责人" />
        <el-table-column label="状态">
          <template #default="{ row }">
            <span v-if="row.state" class="state-done">已完成</span>
            <span v-else class="state-undone">未完成</span>
          </template>
        </el-table-column>
        <el-table-column label="操作">
          <template #default="{ row }">
            <el-button
              type="primary"
              :disabled="Number(row.enableNumber) === 0"
              @click="detailView(row)"
            >
              查看
            </el-button>
            <el-button type="success" disabled title="催办功能暂未开发完成噢! 请耐心等待"
              >催办</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页（旧 :42-59）：el-pagination jumper 等价替代旧自定义跳页输入 -->
      <div class="pagination-bar">
        <el-pagination
          background
          layout="prev, pager, next, jumper"
          :total="total"
          :page-size="queryForm.pageSize"
          :current-page="queryForm.pageNo"
          prev-text="上页"
          next-text="下页"
          @current-change="onPageChange"
        />
        <span class="table-total">{{ queryForm.pageSize }}条/页 | 共 {{ total || 0 }} 条</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 报送进度管理（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/progressManagement/Index.vue（208 行，只读基准
 * 76d3468）。enableNumber 仅控制「查看」按钮禁用，不作列展示（旧怪异行为保留）；
 * 「催办」永久禁用 + title 提示（旧 :38 保留）；查看跳 progressDetail 经 query.param
 * 传整行 JSON（旧 :159-161 契约保留，长度风险上报）。纯逻辑抽至 progressPure.ts。
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getExaminer, listOrg } from '@/api/performance-v1'
import type { ExaminerProgressItem, OrgSimpleItem } from '@/api/performance-v1'
import { createProgressQueryForm } from '../composables/progressPure'

/** 进度行（enableNumber 由后端返回但旧页不作列展示，仅控制按钮，类型补位） */
type ExaminerRow = ExaminerProgressItem & { enableNumber?: number | string }

const router = useRouter()
const queryForm = reactive(createProgressQueryForm())
const list = ref<ExaminerRow[]>([])
const total = ref(0)
const orgList = ref<OrgSimpleItem[]>([])
const loading = ref(false)
const stateOptions = [
  { value: 0, text: '未完成' },
  { value: 1, text: '已完成' }
]

onMounted(() => {
  void loadList()
  void getOrgList()
})

/** 列表查询（旧 orgLoadData :194-201：POST /performance/progress/getExaminer） */
async function loadList(): Promise<void> {
  loading.value = true
  try {
    const res = await getExaminer(queryForm)
    list.value = res?.list ?? []
    total.value = Number(res?.total ?? 0)
  } finally {
    loading.value = false
  }
}

/** 部门下拉（旧 getOrgList :174-178：GET /sm/org/listOrg） */
async function getOrgList(): Promise<void> {
  orgList.value = (await listOrg()) || []
}

/** 部门变更即查（旧 orgOnChange :180-183，v-model 已写回值） */
function onOrgChange(): void {
  void loadList()
}

/** 状态变更即查（旧 stateOnChange :184-187） */
function onStateChange(): void {
  void loadList()
}

/** 重置恢复默认并重查（旧 orgReload :189-192） */
function onReset(): void {
  Object.assign(queryForm, createProgressQueryForm())
  void loadList()
}

function onPageChange(page: number): void {
  queryForm.pageNo = page
  void loadList()
}

/** 查看跳进度详情（旧 detailView :159-161：query 传整行 JSON，契约保留） */
function detailView(item: ExaminerRow): void {
  void router.push({ path: '/performance/progressDetail', query: { param: JSON.stringify(item) } })
}
</script>

<style scoped lang="scss">
.progress-management-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-card,
.table-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.filter-card {
  display: flex;
  align-items: center;
  gap: 24px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.filter-label {
  color: var(--text);
}

.filter-select {
  width: 200px;
}

.filter-actions {
  margin-left: auto;
}

/* 旧字面量 green/red 改语义令牌（差异说明 5） */
.state-done {
  color: var(--green);
}

.state-undone {
  color: var(--red);
}

.pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.table-total {
  color: var(--muted);
}
</style>
