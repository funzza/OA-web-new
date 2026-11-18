<script setup lang="ts">
/**
 * 外派调休假录入主视图（/crm/expatriateVacationEdit）
 * 对照旧前端：src/views/crm/staff/ExpatriateVacationEdit.vue:1-424（基准 commit 87d191f7...）
 *
 * 说明：假期类型 holType 硬编码 2（旧表单默认值 :127-157，页面无类型下拉）；
 * 天数默认 3；删除确认与成功提示沿用旧文案；工具栏人数统计改用分页总数
 * （旧 :40 显示当前页条数 records.length，此处按 total 展示并在核对表登记）。
 */
import { onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import VacationRecordFormDialog from '../components/VacationRecordFormDialog.vue'
import { useVacationRecordEntry } from '../composables/useVacationRecordEntry'
import {
  buildHolidayRecordPayload,
  createHolidayRecordFormModel,
  formatEditDate,
  toSafeNumber,
  validateHolidayRecordForm
} from '../composables/crmAttendancePure'
import {
  pageExpatriateVacationRecordApi,
  removeHolidayRecordApi,
  saveHolidayRecordApi,
  type HolidayRecordItem
} from '@/api/crm/attendance'
import type { HolidayRecordFormModel } from '../types'

/** 初始查询参数（旧 paramData :116-125；holType/startTime/endTime 为死参数，原样保留） */
const INITIAL_PARAMS = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  orgName: '',
  holDay: '',
  holType: '',
  startTime: '',
  endTime: ''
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
} = useVacationRecordEntry<HolidayRecordFormModel, HolidayRecordItem, typeof INITIAL_PARAMS>({
  kind: 'expatriate',
  initialParams: INITIAL_PARAMS,
  // 天数默认 3、假期类型固定 2（旧 formData :127-157）
  createForm: () => createHolidayRecordFormModel({ holType: 2, holDay: 3 }),
  fetchPage: (queryParams) => pageExpatriateVacationRecordApi(queryParams),
  save: (formModel) =>
    saveHolidayRecordApi(buildHolidayRecordPayload({ ...formModel, holType: 2 })),
  remove: (row) => removeHolidayRecordApi(row),
  validate: (formModel) => validateHolidayRecordForm(formModel)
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

/** 休假天数负数标红（旧 :44-46 slot：holDay<0 时红色；空串防御避免 Number("")===0 误判） */
function dayClass(row: HolidayRecordItem): string {
  return toSafeNumber(row.holDay) < 0 ? 'day-negative' : ''
}
</script>

<template>
  <div class="crm-expatriate-vacation-edit-view">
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
      <el-form-item label="休假天数：">
        <el-input
          v-model="params.holDay"
          placeholder="请输入休假天数"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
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
          <span class="staff-count">外派调休休人数：{{ total }}</span>
        </div>
      </template>

      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="staffName" label="姓名" min-width="100" show-overflow-tooltip />
      <!-- 旧列标签为"所属项目"（:211），数据实为部门全称，标签沿用旧文案 -->
      <el-table-column prop="orgName" label="所属项目" min-width="150" show-overflow-tooltip />
      <el-table-column label="休假天数(天)" min-width="110" align="right">
        <template #default="{ row }">
          <span :class="dayClass(row)">{{ row.holDay }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
      <el-table-column prop="editUser" label="编辑人" min-width="100" show-overflow-tooltip />
      <el-table-column label="编辑时间" min-width="160">
        <template #default="{ row }">{{ formatEditDate(row.editDate) }}</template>
      </el-table-column>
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
      kind="expatriate"
      :form="form"
      :saving="dialogSaving"
      @confirm="confirmSave"
      @staff-selected="handleStaffSelected"
    />
  </div>
</template>

<style scoped lang="scss">
.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.staff-count {
  font-size: var(--font-size-small);
  color: var(--muted);
}

/* 旧 :44-46：休假天数为负时红色展示 */
.day-negative {
  color: var(--red);
  font-weight: 600;
}

.query-input {
  width: 180px;
}
</style>
