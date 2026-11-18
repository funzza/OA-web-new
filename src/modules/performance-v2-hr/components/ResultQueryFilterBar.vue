<template>
  <div class="filter-bar">
    <div class="filter-item">
      <span class="filter-label">部门</span>
      <el-cascader
        :model-value="org"
        :options="cascaderOptions"
        :props="orgCascaderProps"
        :disabled="disabled"
        size="small"
        clearable
        placeholder="全部部门"
        class="filter-org"
        @update:model-value="emit('update:org', $event as number | string | null)"
        @change="emit('org-change', $event as number | string | null)"
      />
    </div>
    <div class="filter-item">
      <span class="filter-label">员工</span>
      <el-autocomplete
        :model-value="staffText"
        :fetch-suggestions="fetchStaffCandidates"
        value-key="staffName"
        :disabled="disabled"
        size="small"
        placeholder="输入姓名选择员工"
        class="filter-staff"
        @update:model-value="emit('update:staffText', $event as string)"
        @select="emit('staff-select', $event)"
        @input="emit('staff-input', $event as string)"
      />
    </div>
    <div class="filter-item">
      <span class="filter-label">结果状态</span>
      <el-select
        :model-value="status"
        :disabled="disabled"
        size="small"
        clearable
        placeholder="全部状态"
        class="filter-status"
        @update:model-value="emit('update:status', $event)"
        @change="emit('filter-change')"
      >
        <el-option
          v-for="option in statusOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </el-select>
    </div>
    <div class="filter-item">
      <span class="filter-label">个人等级</span>
      <el-input
        :model-value="grade"
        :disabled="disabled"
        size="small"
        clearable
        placeholder="输入等级精确筛选，如 B"
        class="filter-grade"
        @update:model-value="emit('update:grade', $event)"
        @change="emit('grade-commit', $event)"
      />
    </div>
    <div class="filter-item">
      <span class="filter-label">总分排序</span>
      <el-select
        :model-value="sort"
        :disabled="disabled"
        size="small"
        class="filter-sort"
        @update:model-value="emit('update:sort', $event)"
        @change="emit('filter-change')"
      >
        <el-option
          v-for="option in sortOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </el-select>
    </div>
    <el-button size="small" class="filter-reset" @click="emit('reset')">重置筛选</el-button>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核结果查询筛选栏（T-0040，自旧 ResultQuery.vue :100-178 拆出）
 *
 * 五个筛选控件与重置按钮（旧 :100-178）：部门级联（值即 orgId，非法值由
 * 父级 handleOrgFilterChange 清空）、员工联想（选中才置 staffId，清空即清
 * 筛选）、结果状态（选项剔除 INVALIDATED）、个人等级（精确文本，trim 后
 * 空则整个参数不发）、总分排序（DEFAULT 省略 sort 参数）。所有变更统一由
 * 父级回第 1 页重查。
 */
import { computed } from 'vue'
import type { CascaderOption, CascaderProps } from 'element-plus'
import type { OrgCascaderNode } from '@/modules/performance-shared/orgCascaderTree'
import type { ResultQuerySort } from '@/api/performance-v2-hr/result-query'
import type { ResultQueryStaffSuggestion } from '../composables/useResultQuery'

const props = defineProps<{
  /** 部门筛选值（orgId） */
  org: number | string | null
  /** 员工联想输入文本 */
  staffText: string
  /** 结果状态筛选值 */
  status: string
  /** 个人等级筛选文本 */
  grade: string
  /** 总分排序值 */
  sort: string
  /** 部门级联树选项 */
  orgTreeOptions: OrgCascaderNode[]
  /** 部门级联 props（checkStrictly + emitPath:false，值即 orgId） */
  orgCascaderProps: CascaderProps
  /** 结果状态选项（剔除 INVALIDATED） */
  statusOptions: Array<{ value: string; label: string }>
  /** 总分排序选项 */
  sortOptions: Array<{ value: ResultQuerySort; label: string }>
  /** 列表加载中禁用全部筛选 */
  disabled: boolean
  /** 员工联想请求函数 */
  fetchStaffCandidates: (
    queryString: string,
    cb: (results: ResultQueryStaffSuggestion[]) => void
  ) => void
}>()

function mapCascaderOptions(nodes: OrgCascaderNode[]): CascaderOption[] {
  return nodes.map((node) => ({
    orgId: node.orgId,
    orgName: node.orgName,
    ...(node.children ? { children: mapCascaderOptions(node.children) } : {})
  }))
}

const cascaderOptions = computed<CascaderOption[]>(() =>
  mapCascaderOptions(props.orgTreeOptions || [])
)

const emit = defineEmits<{
  'update:org': [value: number | string | null]
  'update:staffText': [value: string]
  'update:status': [value: string]
  'update:grade': [value: string]
  'update:sort': [value: string]
  /** 部门级联 change（父级校验正整数，非法清空） */
  'org-change': [orgId: number | string | null]
  /** 通用筛选变更（状态/排序，父级回第 1 页重查） */
  'filter-change': []
  /** 等级提交（父级 normalize 后回写并重查） */
  'grade-commit': [value: string]
  /** 员工联想选中（父级置 staffFilterId） */
  'staff-select': [item: unknown]
  /** 员工输入变化（父级清空输入即清筛选） */
  'staff-input': [value: string]
  /** 重置筛选 */
  reset: []
}>()
</script>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-label {
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
  white-space: nowrap;
}

.filter-org {
  width: 200px;
}

.filter-staff {
  width: 180px;
}

.filter-status {
  width: 170px;
}

.filter-grade {
  width: 170px;
}

.filter-sort {
  width: 180px;
}
</style>
