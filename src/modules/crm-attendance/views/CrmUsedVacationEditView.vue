<script setup lang="ts">
/**
 * 已休假期录入主视图（/crm/usedVacationEdit）
 * 对照旧前端：src/views/crm/staff/usedVacationEdit.vue:1-416（基准 commit 87d191f7...）
 *
 * LI-095 修复（本页为裁定修复重点）：
 * - 旧 :40/:43 将操作列作用域插槽 <template slot="operation"> 拼错为 <tempolate>，
 *   导致编辑/删除按钮完全不渲染；新实现为标准 el-table 操作列；
 * - 旧 :357 保存后执行 this.form = util.deepCopy(this.formData)（this.formData 未定义，
 *   form 被置 undefined）且无有效列表刷新；新实现保存/删除后刷新当前页列表；
 * - 假期类型下拉保留旧硬编码 4 项（0 评优奖励假/1 加班调休假/2 年假/3 外派调休假，:198-204）。
 */
import { onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import VacationRecordFormDialog from '../components/VacationRecordFormDialog.vue'
import { useVacationRecordEntry } from '../composables/useVacationRecordEntry'
import {
  buildManuallyUsedVacationPayload,
  createManuallyUsedVacationFormModel,
  validateManuallyUsedVacationForm
} from '../composables/crmAttendancePure'
import {
  pageManuallyUsedVacationApi,
  removeManuallyUsedVacationApi,
  saveManuallyUsedVacationApi,
  type ManuallyUsedVacationItem
} from '@/api/crm/attendance'
import type { ManuallyUsedVacationFormModel } from '../types'

/** 假期类型选项（旧 usedVacationEdit.vue:198-204 硬编码；与后端 ManuallyUsedVacationMapper.xml:22-27 CASE 一致） */
const HOLIDAY_TYPE_OPTIONS = [
  { value: 0, label: '评优奖励假' },
  { value: 1, label: '加班调休假' },
  { value: 2, label: '年假' },
  { value: 3, label: '外派调休假' }
]

/** 初始查询参数（旧 paramDate :114-120） */
const INITIAL_PARAMS = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  orgName: '',
  holidayType: ''
}

const {
  params,
  list,
  total,
  loading,
  dialogVisible,
  dialogMode,
  dialogSaving,
  form,
  search,
  reset,
  changePage,
  fetchData,
  openAdd,
  openEdit,
  confirmSave,
  removeRow
} = useVacationRecordEntry<
  ManuallyUsedVacationFormModel,
  ManuallyUsedVacationItem,
  typeof INITIAL_PARAMS
>({
  kind: 'used',
  initialParams: INITIAL_PARAMS,
  createForm: () => createManuallyUsedVacationFormModel(),
  fetchPage: (queryParams) => pageManuallyUsedVacationApi(queryParams),
  save: (formModel) => saveManuallyUsedVacationApi(buildManuallyUsedVacationPayload(formModel)),
  remove: (row) => removeManuallyUsedVacationApi(row),
  validate: (formModel) => validateManuallyUsedVacationForm(formModel)
})

/** OaTable 分页变化（含页码与页容量） */
function handlePaginationChange(next: { pageNo: number; pageSize: number }) {
  if (next.pageSize !== params.pageSize) {
    params.pageSize = next.pageSize
    params.pageNo = 1
    fetchData()
    return
  }
  changePage(next.pageNo)
}

/** 选人回填（弹窗经 staff-selected 事件交回，避免子组件直改 props） */
function handleStaffSelected(staff: { staffId: number | string; staffName: string }) {
  form.value.staffId = staff.staffId
  form.value.staffName = staff.staffName
}

onMounted(fetchData)

/** 休假类型名称回显（优先后端 holidayTypeName，缺失时按选项映射） */
function holidayTypeName(row: ManuallyUsedVacationItem): string {
  if (row.holidayTypeName) return String(row.holidayTypeName)
  const matched = HOLIDAY_TYPE_OPTIONS.find(
    (item) => String(item.value) === String(row.holidayType)
  )
  return matched ? matched.label : String(row.holidayType ?? '')
}
</script>

<template>
  <div class="crm-used-vacation-edit-view">
    <OaSearchBar :search-loading="loading" @search="search" @reset="reset">
      <el-form-item label="姓名：">
        <el-input
          v-model="params.staffName"
          placeholder="请输入姓名"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="部门：">
        <el-input
          v-model="params.orgName"
          placeholder="请输入部门名称"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="假期类型：">
        <el-select
          v-model="params.holidayType"
          placeholder="请选择假期类型"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in HOLIDAY_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="params.pageNo"
      :page-size="params.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="openAdd">添加</el-button>
        </div>
      </template>

      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="orgName" label="部门" min-width="150" show-overflow-tooltip />
      <el-table-column prop="staffName" label="姓名" min-width="100" show-overflow-tooltip />
      <el-table-column label="休假类型" min-width="120">
        <template #default="{ row }">{{ holidayTypeName(row) }}</template>
      </el-table-column>
      <!-- 列标签"已修天数"沿用旧 :195 文案 -->
      <el-table-column prop="holidayDays" label="已修天数" min-width="100" align="right" />
      <el-table-column prop="note" label="备注" min-width="160" show-overflow-tooltip />
      <!-- LI-095：操作列正常渲染（旧 <tempolate> 拼错致按钮消失） -->
      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="removeRow(row)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <VacationRecordFormDialog
      v-model="dialogVisible"
      :mode="dialogMode"
      kind="used"
      :form="form"
      :saving="dialogSaving"
      :holiday-type-options="HOLIDAY_TYPE_OPTIONS"
      @confirm="confirmSave"
      @staff-selected="handleStaffSelected"
    />
  </div>
</template>

<style scoped lang="scss">
.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.query-input {
  width: 180px;
}

.query-select {
  width: 200px;
}
</style>
