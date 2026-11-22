<script setup lang="ts">
/**
 * 加班评优假录入主视图（/crm/vacationedit）
 * 对照旧前端：src/views/crm/staff/VacationEdit.vue:1-538（基准 commit 87d191f7...）
 *
 * LI-095 修复：有效截止日期改用 el-date-picker（旧 :127 vue-datepicker-local 未注册）；
 * 保存/删除后刷新当前页列表（旧 this.formData 误用致表单被置 undefined）；
 * 导出改 Blob 下载（旧 :518 明文 token URL）；时长统一 0.5 倍数校验并保留旧 <30 上限。
 */
import { onMounted } from 'vue'
import { Plus, Download } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import VacationRecordFormDialog from '../components/VacationRecordFormDialog.vue'
import { useVacationRecordEntry } from '../composables/useVacationRecordEntry'
import {
  validateOvertimeQueryRange,
  validateOvertimeRecordForm
} from '../composables/crmAttendancePure'
import {
  buildHolidayRecordPayload,
  createHolidayRecordFormModel,
  formatCutOffDateDisplay,
  formatEditDate
} from '../composables/crmAttendancePure'
import {
  downloadOvertimeVacationRecordApi,
  pageOvertimeVacationRecordApi,
  removeHolidayRecordApi,
  saveHolidayRecordApi,
  type HolidayRecordItem
} from '@/api/crm/attendance'
import type { HolidayRecordFormModel } from '../types'

/** 初始查询参数（旧 paramData :152-162；startTime/endTime 为 UI 无绑定死参数，原样保留） */
const INITIAL_PARAMS = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  orgName: '',
  holType: '',
  beginDate: '',
  endDate: '',
  startTime: '',
  endTime: ''
}

const {
  params,
  list,
  total,
  loading,
  exporting,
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
  removeRow,
  exportData
} = useVacationRecordEntry<HolidayRecordFormModel, HolidayRecordItem, typeof INITIAL_PARAMS>({
  kind: 'overtime',
  initialParams: INITIAL_PARAMS,
  createForm: () => createHolidayRecordFormModel(),
  fetchPage: (queryParams) => pageOvertimeVacationRecordApi(queryParams),
  save: (formModel) => saveHolidayRecordApi(buildHolidayRecordPayload(formModel)),
  remove: (row) => removeHolidayRecordApi(row),
  download: (queryParams) => downloadOvertimeVacationRecordApi(queryParams),
  validateQuery: validateOvertimeQueryRange,
  durationUpperLimit: 30,
  // 旧 checkData（VacationEdit.vue:447-472）：员工/假期类型/天数/有效截止日期逐项拦截
  validate: (formModel) => validateOvertimeRecordForm(formModel, 30)
})

/** 休假类型展示：优先后端中文名，缺失时按 holType 映射（0 评优奖励假 / 1 加班调休假） */
function vacationTypeName(row: HolidayRecordItem): string {
  if (row.holidayType) return String(row.holidayType)
  if (row.holType === 0 || row.holType === '0') return '评优奖励假'
  if (row.holType === 1 || row.holType === '1') return '加班调休假'
  return ''
}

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

/**
 * 编辑回填前归一化有效截止日期（旧 VacationEdit.vue:496-505）
 * 旧页在列表拉取后即把每条记录 cutOffDate 归一化为 yyyy-MM-dd 字符串
 * （非 '' → util.formatTime(cutOffDate,'yyyy-MM-dd')；'' → util.formatTime(editDate,'yyyy') + '-12-31'），
 * 归一化后的记录随后才进入 updateCarMessage 同名键回填。
 * 弹窗日期控件 value-format='YYYY-MM-DD' 经 dayjs(val, 'YYYY-MM-DD') 解析
 * （element-plus time-picker/src/utils.mjs:35-36），仅接受该格式字符串：
 * 直接拷入后端毫秒时间戳或空串会解析失败、输入框渲染空白，故回填前必须归一。
 * 归一化规则与表格「有效截止日期」列同源（formatCutOffDateDisplay），仅本页
 * （加班评优假）存在该字段与口径，外派调休假/已休假期两页零影响；
 * 保存侧仍转毫秒时间戳（buildHolidayRecordPayload，与旧 :431 一致，语义不变）
 */
function openEditWithNormalizedCutOffDate(row: HolidayRecordItem): void {
  openEdit({
    ...row,
    cutOffDate: formatCutOffDateDisplay(row.cutOffDate, row.editDate)
  })
}

onMounted(fetchData)
</script>

<template>
  <div class="crm-vacation-edit-view">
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
      <el-form-item label="休假类型：">
        <el-select v-model="params.holType" placeholder="请选择" clearable class="query-select">
          <el-option label="评优奖励假" :value="0" />
          <el-option label="加班调休假" :value="1" />
        </el-select>
      </el-form-item>
      <el-form-item label="起始：">
        <el-date-picker
          v-model="params.beginDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="结束：">
        <el-date-picker
          v-model="params.endDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          class="query-date"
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
          <el-button :icon="Download" :loading="exporting" @click="exportData">导出</el-button>
        </div>
      </template>

      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="staffName" label="姓名" min-width="100" show-overflow-tooltip />
      <el-table-column prop="orgName" label="所属部门" min-width="150" show-overflow-tooltip />
      <el-table-column label="休假类型" min-width="110">
        <template #default="{ row }">{{ vacationTypeName(row) }}</template>
      </el-table-column>
      <el-table-column prop="holDay" label="休假天数(天)" min-width="110" align="right" />
      <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
      <el-table-column prop="editUser" label="编辑人" min-width="100" show-overflow-tooltip />
      <el-table-column label="编辑时间" min-width="160">
        <template #default="{ row }">{{ formatEditDate(row.editDate) }}</template>
      </el-table-column>
      <el-table-column label="有效截止日期" min-width="130">
        <!-- 旧 :499-503：cutOffDate 为空时取编辑当年的 12-31 -->
        <template #default="{ row }">
          {{ formatCutOffDateDisplay(row.cutOffDate, row.editDate) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEditWithNormalizedCutOffDate(row)">
            编辑
          </el-button>
          <el-button link type="danger" @click="removeRow(row)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <VacationRecordFormDialog
      v-model="dialogVisible"
      :mode="dialogMode"
      kind="overtime"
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
  gap: 8px;
}

.query-input,
.query-select {
  width: 150px;
}

.query-date,
:deep(.query-date.el-date-editor.el-input) {
  --el-date-editor-width: 150px;
  width: 150px;
}
</style>
