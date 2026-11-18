<script setup lang="ts">
/**
 * 短信配置主视图
 * 对照旧前端：src/views/system/sms_setting/Sms.vue:1-429
 * LI-076：勾选与删除一律以主键 seqId 为唯一标识
 * （修复旧 Sms.vue:338-370 按 userId 维护选中态导致同一用户多条短信配置勾选冲突的 bug）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import SmsStaffSelectDialog from '../components/SmsStaffSelectDialog.vue'
import {
  addSmsUserApi,
  deleteSmsUserApi,
  getSmsTypeDictApi,
  pageSmsUserApi,
  type SmsUserItem
} from '@/api/system/entConfig'
import type { StaffItem } from '@/api/staff'
import { DEFAULT_SMS_QUERY } from '../types'
import {
  buildSmsAddPayload,
  checkSmsBatchOption,
  collectSmsSeqIds,
  createSmsFormModel,
  isSeqIdSelected,
  toggleSeqIdSelection,
  validateSmsForm,
  type SmsFormModel
} from '../composables/entConfigPure'

const query = reactive({ ...DEFAULT_SMS_QUERY })
const loading = ref(false)
const smsList = ref<SmsUserItem[]>([])
const total = ref(0)

/** LI-076：选中主键集合（seqId），翻页/查询时清空 */
const selectedSeqIds = ref<Array<number | string>>([])

/** 由选中主键反查当前页选中行，供批量删除校验与载荷使用 */
const selectedRows = computed<SmsUserItem[]>(() =>
  smsList.value.filter((row) => isSeqIdSelected(selectedSeqIds.value, row.seqId))
)

const smsTypeOptions = ref<Array<{ value: string | number; label: string }>>([])

const addDialogVisible = ref(false)
const addLoading = ref(false)
const smsForm = reactive<SmsFormModel>(createSmsFormModel())
const staffSelectVisible = ref(false)

/** 加载短信配置分页（旧 Sms.vue:245-263 pageSmsUser） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageSmsUserApi({
      pageNo: query.pageNo,
      pageSize: query.pageSize,
      userName: query.userName,
      smsType: query.smsType
    })
    smsList.value = res.list || []
    total.value = Number(res.total || 0)
  } catch {
    smsList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/** 短信类型字典（旧 Sms.vue:204-212 init，含「请选择」空值项） */
async function loadSmsTypeOptions() {
  try {
    const list = await getSmsTypeDictApi()
    smsTypeOptions.value = (list || []).map((item) => ({
      value: item.keyValue ?? '',
      label: item.valueName ?? ''
    }))
  } catch {
    smsTypeOptions.value = []
  }
}

/** LI-076：按 seqId 切换选中态，严禁按 userId */
function handleCheckChange(row: SmsUserItem) {
  selectedSeqIds.value = toggleSeqIdSelection(selectedSeqIds.value, row.seqId)
}

/** 查询：回第 1 页并清空选中（旧 Sms.vue:270-273 loadData） */
function handleSearch() {
  query.pageNo = 1
  selectedSeqIds.value = []
  loadData()
}

/** 重置：查询条件归位、回第 1 页并清空选中（旧 Sms.vue:265-269 reloadData） */
function handleReset() {
  Object.assign(query, DEFAULT_SMS_QUERY)
  selectedSeqIds.value = []
  loadData()
}

/** 翻页/换页容量：清空选中（旧 Sms.vue:275-278 getCurPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  selectedSeqIds.value = []
  loadData()
}

/** 添加：重置表单并打开弹窗（旧 Sms.vue:280-284 addSmsUser） */
function handleAdd() {
  Object.assign(smsForm, createSmsFormModel())
  addDialogVisible.value = true
}

/** 选人回填：userId 与 staffName（旧 Sms.vue:235-240 onRowClick） */
function handleStaffSelected(row: StaffItem) {
  smsForm.userId = toIdValue(row.userId)
  smsForm.staffName = row.staffName ?? ''
}

/** 员工行 userId 归一：仅保留数字与字符串，其余（null/undefined/空串）回退空串 */
function toIdValue(value: unknown): number | string | '' {
  return typeof value === 'number' || typeof value === 'string' ? value : ''
}

/** 新增保存（旧 Sms.vue:382-407 onOk：校验 → addSmsUserApi → 保存成功 → 重查） */
async function handleAddSubmit() {
  const result = validateSmsForm(smsForm)
  if (!result.isOk) {
    ElMessage.warning(result.error)
    return
  }
  addLoading.value = true
  try {
    await addSmsUserApi(buildSmsAddPayload(smsForm))
    ElMessage.success('保存成功！')
    addDialogVisible.value = false
    loadData()
  } catch {
    // 请求失败由拦截器统一提示，保持弹窗打开
  } finally {
    addLoading.value = false
  }
}

/** 单行删除（旧 Sms.vue:286-291,372-380 removeUser/confirmDelete） */
async function handleDelete(row: SmsUserItem) {
  const target = row
  try {
    await ElMessageBox.confirm('您确认要删除该短信配置人员?', '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteSmsUserApi([target.seqId])
    ElMessage.success('删除成功！')
    query.pageNo = 1
    loadData()
  } catch {
    // 请求失败由拦截器统一提示
  }
}

/** 批量删除（旧 Sms.vue:295-334 batchOption：空选拦截 → 确认 → deleteSmsUserApi） */
async function handleBatchDelete() {
  const check = checkSmsBatchOption(selectedRows.value)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  try {
    await ElMessageBox.confirm('您确认删除选中的信息吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteSmsUserApi(collectSmsSeqIds(selectedRows.value))
    ElMessage.success('删除成功！')
    query.pageNo = 1
    selectedSeqIds.value = []
    loadData()
  } catch {
    // 请求失败由拦截器统一提示
  }
}

onMounted(() => {
  loadSmsTypeOptions()
  loadData()
})
</script>

<template>
  <div class="system-sms-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="短信类型：">
        <el-select v-model="query.smsType" placeholder="请选择" class="query-select">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in smsTypeOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="姓名：">
        <el-input
          v-model="query.userName"
          placeholder="请输入姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <!-- 短信配置表格 -->
    <OaTable
      :list="smsList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            type="danger"
            :icon="Delete"
            :disabled="selectedSeqIds.length === 0"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
        </div>
      </template>

      <!-- LI-076：多选列以主键 seqId 为唯一标识，严禁按 userId 维护选中态 -->
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox
            :model-value="isSeqIdSelected(selectedSeqIds, row.seqId)"
            @change="handleCheckChange(row as SmsUserItem)"
          />
        </template>
      </el-table-column>
      <el-table-column prop="userName" label="姓名" min-width="120" />
      <el-table-column prop="smsTypeName" label="短信类型" min-width="140" />
      <el-table-column prop="orgName" label="部门" min-width="180" />
      <el-table-column label="操作" width="90" align="center">
        <template #default="{ row }">
          <el-button link type="danger" @click="handleDelete(row as SmsUserItem)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 新增短信人员弹窗 -->
    <OaDialog
      v-model="addDialogVisible"
      title="新增短信人员"
      width="520px"
      :confirm-loading="addLoading"
      @confirm="handleAddSubmit"
    >
      <el-form label-width="90px" class="sms-form">
        <el-form-item label="员工：" required>
          <div class="staff-picker">
            <el-input v-model="smsForm.staffName" readonly placeholder="请选择员工" />
            <el-button type="primary" @click="staffSelectVisible = true">选择员工</el-button>
          </div>
        </el-form-item>
        <el-form-item label="短信类型：" required>
          <el-select v-model="smsForm.smsType" placeholder="请选择短信类型" class="type-select">
            <el-option
              v-for="item in smsTypeOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </OaDialog>

    <!-- 选择员工弹窗 -->
    <SmsStaffSelectDialog v-model="staffSelectVisible" @selected="handleStaffSelected" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 160px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sms-form {
  padding-top: 12px;
}

.staff-picker {
  display: flex;
  width: 100%;
  gap: 8px;
}

.type-select {
  width: 100%;
}
</style>
