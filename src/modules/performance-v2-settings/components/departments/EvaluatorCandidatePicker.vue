<template>
  <div class="candidate-section">
    <div class="candidate-toolbar">
      <el-input
        v-model="candidateQuery.staffName"
        placeholder="搜索员工"
        clearable
        @keyup.enter="searchCandidates"
      ></el-input>
      <el-tooltip content="搜索" placement="top">
        <el-button :icon="Search" :loading="candidateLoading" @click="searchCandidates"></el-button>
      </el-tooltip>
    </div>
    <el-alert
      v-if="candidateError"
      :title="candidateError"
      type="error"
      :closable="false"
      class="candidate-error"
    ></el-alert>
    <el-table
      v-loading="candidateLoading"
      :data="candidates"
      size="small"
      height="220"
      empty-text="暂无可选员工"
    >
      <el-table-column prop="staffName" label="员工" min-width="130"></el-table-column>
      <el-table-column prop="orgName" label="组织" min-width="140"></el-table-column>
      <el-table-column prop="stationName" label="岗位" min-width="120"></el-table-column>
      <el-table-column label="" width="54" align="center">
        <template #default="scope">
          <el-tooltip :content="isSelected(scope.row.staffId) ? '已选择' : '添加'" placement="left">
            <el-button
              :icon="Plus"
              circle
              size="small"
              type="primary"
              :disabled="formDisabled || isSelected(scope.row.staffId)"
              @click="addCandidate(scope.row as CandidateRow)"
            ></el-button>
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      v-if="candidateTotal > 0"
      small
      layout="total, prev, pager, next"
      :current-page="candidateQuery.pageNo"
      :page-size="candidateQuery.pageSize"
      :total="candidateTotal"
      @current-change="changeCandidatePage"
    ></el-pagination>
  </div>
</template>

<script setup lang="ts">
/**
 * 编辑器考评人候选选择区（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/DepartmentConfigEditor.vue`
 * :121-173 候选区模板与 :225-232,296-332 候选态/加载/添加逻辑拆出（只读
 * 参照 76d3468 基准，零改动）：staffName 搜索回第一页、listStaffCandidates
 * 分页（pageNo/pageSize=8/staffName；state:1/deleteMark:0/valid:0/
 * hasUser:true 由 api 层固定注入）、错误文案"员工目录加载失败，请重试"、
 * 已选禁用、添加行携带 staffName/orgName/stationName 与 sortNo。
 *
 * 选中集合经 props.evaluators 传入（编辑器草稿的考评人列表，引用共享），
 * 添加直接 push 草稿列表并交由编辑器排序维护（旧 :322-331 行为一致）。
 */
import { reactive, ref } from 'vue'
import { Plus, Search } from '@element-plus/icons-vue'
import { listStaffCandidates, type StaffCandidate } from '@/api/performance-v2-settings'
import type { EvaluatorPerson } from '../../models/department-shared'
import { isPresentValue } from '../../models/valueGuards'

interface CandidateRow extends StaffCandidate {
  stationName?: string | null
}

const props = defineProps<{
  /** 表单禁用（saving/unknownResult/无写权限）时添加按钮禁用 */
  formDisabled: boolean
  /** 编辑器草稿的考评人列表（已选判定与 sortNo 序号来源） */
  evaluators: EvaluatorPerson[]
}>()

const emit = defineEmits<{
  /** 添加候选（装配行由编辑器 push 进草稿并接续排序维护） */
  (e: 'add', evaluator: EvaluatorPerson): void
}>()

const candidates = ref<CandidateRow[]>([])
const candidateTotal = ref(0)
const candidateLoading = ref(false)
const candidateError = ref<string | null>(null)
const candidateQuery = reactive({ pageNo: 1, pageSize: 8, staffName: '' })

/** 候选分页加载（旧 :296-308 loadCandidates） */
function loadCandidates(): void {
  candidateLoading.value = true
  candidateError.value = null
  listStaffCandidates({
    pageNo: candidateQuery.pageNo,
    pageSize: candidateQuery.pageSize,
    staffName: candidateQuery.staffName
  })
    .then(function (page) {
      candidates.value = (Array.isArray(page.list) ? page.list : []) as CandidateRow[]
      candidateTotal.value = Number(page.total) || 0
      candidateLoading.value = false
    })
    .catch(function () {
      candidateLoading.value = false
      candidateError.value = '员工目录加载失败，请重试'
    })
}

function searchCandidates(): void {
  candidateQuery.pageNo = 1
  loadCandidates()
}

function changeCandidatePage(page: number): void {
  candidateQuery.pageNo = page
  loadCandidates()
}

/** 编辑器初始化时复位错误与分页并刷新第一页（旧 :285-287：无条件加载） */
function resetAndLoad(): void {
  candidateError.value = null
  candidateQuery.pageNo = 1
  loadCandidates()
}

/** 懒加载入口（旧 :271-273 watch draft.enabled）：未加载过才拉第一页 */
function ensureLoaded(): void {
  if (candidates.value.length === 0) loadCandidates()
}

function isSelected(staffId: unknown): boolean {
  return props.evaluators.some(function (item) {
    return String(item.staffId) === String(staffId)
  })
}

/**
 * 添加候选（旧 :322-331）：staffId 必填 + 防重复；装配行后 emit 给编辑器
 * push 进草稿（旧为共享引用直接 push，此处经事件中转行为等价且合规）。
 */
function addCandidate(candidate: CandidateRow): void {
  if (!isPresentValue(candidate?.staffId) || isSelected(candidate.staffId)) {
    return
  }
  emit('add', {
    staffId: candidate.staffId,
    name: candidate.staffName || candidate.name || '',
    orgName: candidate.orgName || '',
    stationName: candidate.stationName || '',
    sortNo: props.evaluators.length + 1
  })
}

defineExpose({ resetAndLoad, ensureLoaded })
</script>

<style scoped>
.candidate-section {
  margin-top: 14px;
  border-top: 1px solid var(--line);
  padding-top: 14px;
}
.candidate-toolbar {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 40px;
  gap: 8px;
  margin-bottom: 10px;
}
.candidate-error {
  margin-bottom: 10px;
}
.candidate-section :deep(.el-pagination) {
  margin-top: 10px;
  text-align: right;
}
</style>
