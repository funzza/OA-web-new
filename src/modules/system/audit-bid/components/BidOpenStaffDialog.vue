<script setup lang="ts">
/**
 * 开标人员新增弹窗（T-0017，/system/bidopen）
 * 对照旧前端：src/views/system/bid_open_user/BidOpen.vue:73-100,110-128,232-240,282-286,382-407
 * 与 src/views/processEntrust/UserGrid.vue:51-58,107-113,145-190（员工信息库分页选择）
 * LI-078：弹窗内员工分页统一绑定 pageNo（修复旧 UserGrid.vue:30 误绑 pageNum 导致翻页页码错位）
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { addBidOpenManApi, pageBidOpenStaffApi } from '@/api/system/auditBid'
import { buildBidOpenStaffQuery, validateBidOpenStaffForm } from '../composables/auditBidPure'
import {
  DEFAULT_BID_OPEN_STAFF_QUERY,
  IS_HEAD_ORG_FORM_OPTIONS,
  type BidOpenStaffFormModel
} from '../types'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

/** 员工信息库分页行类型（接口层未单独导出行类型，按分页接口返回类型推导） */
type BidOpenStaffItem = Awaited<ReturnType<typeof pageBidOpenStaffApi>>['list'][number]

const saving = ref(false)
/** 页签索引：0 员工信息 / 1 开标人员信息库 */
const tabIndex = ref(0)

/** 表单模型（对齐旧 BidOpen.vue:110-128 的 postData 默认值） */
const form = reactive<BidOpenStaffFormModel>({
  staffId: '',
  staffName: '',
  isHeadOrg: '1'
})

/** 员工信息库查询参数（对齐旧 UserGrid.vue:51-58 的 paramData，pageSize 为 5） */
const staffQuery = reactive({ ...DEFAULT_BID_OPEN_STAFF_QUERY })
const staffLoading = ref(false)
const staffList = ref<BidOpenStaffItem[]>([])
const staffTotal = ref(0)

async function loadStaffData() {
  staffLoading.value = true
  try {
    const res = await pageBidOpenStaffApi(buildBidOpenStaffQuery(staffQuery))
    staffList.value = res.list || []
    staffTotal.value = res.total || 0
  } finally {
    staffLoading.value = false
  }
}

/** 弹窗打开时重置表单与员工查询条件，并拉取员工分页第 1 页 */
watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    Object.assign(form, { staffId: '', staffName: '', isHeadOrg: '1' })
    Object.assign(staffQuery, DEFAULT_BID_OPEN_STAFF_QUERY)
    tabIndex.value = 0
    void loadStaffData()
  }
)

/** 员工信息库查询：回第 1 页 */
function handleStaffSearch() {
  staffQuery.pageNo = 1
  void loadStaffData()
}

/** 员工信息库重置：恢复初始查询条件并回第 1 页 */
function handleStaffReset() {
  Object.assign(staffQuery, DEFAULT_BID_OPEN_STAFF_QUERY)
  void loadStaffData()
}

/** LI-078：翻页与每页条数变更统一回写 staffQuery.pageNo / pageSize 后重新拉取 */
function handleStaffPaginationChange(params: { pageNo: number; pageSize: number }) {
  staffQuery.pageNo = params.pageNo
  staffQuery.pageSize = params.pageSize
  void loadStaffData()
}

/** 选择员工：回填表单并切回「员工信息」页签（对齐旧 BidOpen.vue:235-240） */
function selectStaff(row: BidOpenStaffItem | Record<string, unknown>) {
  const staff = row as BidOpenStaffItem
  form.staffId = staff.staffId
  form.staffName = staff.staffName
  tabIndex.value = 0
}

function handleClose() {
  emit('update:modelValue', false)
}

/** 保存：校验不通过仅提示且不关闭弹窗 */
async function handleConfirm() {
  const check = validateBidOpenStaffForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  saving.value = true
  try {
    await addBidOpenManApi({
      staffId: form.staffId,
      staffName: form.staffName,
      isHeadOrg: form.isHeadOrg
    })
    ElMessage.success('保存成功！')
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <!-- append-to-body=false：弹窗随组件内联挂载（对齐 role-auth 各弹窗约定，保证作用域样式与内嵌表格可被查询） -->
  <OaDialog
    :model-value="props.modelValue"
    title="新增开标人员"
    width="760px"
    confirm-text="保存"
    :confirm-loading="saving"
    :append-to-body="false"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-tabs v-model="tabIndex" class="staff-tabs">
      <el-tab-pane label="员工信息" :name="0">
        <el-form label-width="100px" class="staff-form">
          <el-form-item label="开标人员：" required>
            <div class="staff-picker">
              <el-input v-model="form.staffName" placeholder="请选择" maxlength="50" />
              <el-button type="primary" @click="tabIndex = 1">选择开标人员</el-button>
            </div>
          </el-form-item>
          <el-form-item label="是否总公司：" required>
            <el-select v-model="form.isHeadOrg" placeholder="请选择" class="head-org-select">
              <el-option
                v-for="item in IS_HEAD_ORG_FORM_OPTIONS"
                :key="String(item.value)"
                :label="item.text"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="开标人员信息库" :name="1">
        <div class="staff-toolbar">
          <el-input
            v-model="staffQuery.staffName"
            placeholder="请输入姓名"
            clearable
            class="staff-search-input"
            @keyup.enter="handleStaffSearch"
          />
          <el-button type="primary" @click="handleStaffSearch">查询</el-button>
          <el-button @click="handleStaffReset">重置</el-button>
        </div>
        <OaTable
          :list="staffList"
          :total="staffTotal"
          :loading="staffLoading"
          :page-no="staffQuery.pageNo"
          :page-size="staffQuery.pageSize"
          row-key="staffId"
          @pagination-change="handleStaffPaginationChange"
        >
          <el-table-column label="姓名" min-width="160">
            <template #default="{ row }">
              <div class="staff-name-cell">
                <span class="staff-name">{{ row.staffName }}</span>
                <el-button link type="primary" @click="selectStaff(row)">选择</el-button>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="orgName" label="机构" min-width="200" show-overflow-tooltip />
        </OaTable>
      </el-tab-pane>
    </el-tabs>
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.head-org-select {
  width: 200px;
}

.staff-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.staff-search-input {
  width: 200px;
}

.staff-name-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.staff-name {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
