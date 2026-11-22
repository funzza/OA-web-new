<script setup lang="ts">
/**
 * 流程委托新增弹窗（T-0021，/processEntrust/index）
 * 对照旧前端：src/views/processEntrust/Index.vue:81-140（双页签结构）、:157-179（formData）、
 *            :494-500（打开重置）、:597-627（提交）、src/views/processEntrust/UserGrid.vue:1-192
 * LI-090 落实点：
 *  - 全选改用 isAllWfSelected / toggleAllWfIds 纯函数，不再对无 setter 的 allChecked 计算属性赋值；
 *  - 「受托人」输入框 readonly，仅能通过受托人信息库选人回填 trusteeUserId 与 trusteeUserName；
 *  - 提交前同时校验 trusteeUserId、trusteeUserName、beginDate、endDate（结束不早于开始）与 wfIds 非空；
 *  - 选人分页器统一绑定 pageNo（旧 UserGrid.vue:30 误绑 param.pageNum 导致翻页失效）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import EntrustWfPicker from './EntrustWfPicker.vue'
import {
  addEntrustApi,
  listEntrustWfApi,
  pageEntrustTrusteeApi,
  type EntrustWfItem
} from '@/api/profile-entrust'
import type { StaffItem } from '@/api/staff'
import {
  buildEntrustStaffQuery,
  buildEntrustWfQuery,
  isDateRangeValid,
  toEntrustTimestamp,
  validateEntrustForm
} from '../composables/profileEntrustPure'
import { DEFAULT_ENTRUST_FORM, DEFAULT_ENTRUST_STAFF_QUERY, type EntrustFormModel } from '../types'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

/** 受托人行：在 StaffItem 基础上显式声明 userId（旧 Index.vue:419 取 row.userId） */
type TrusteeItem = StaffItem & { userId?: number | string }

/** 页签索引：0 委托信息 / 1 受托人信息库（对齐旧 Index.vue:83-139 的 b-tabs） */
const tabIndex = ref(0)
const saving = ref(false)

/** 委托表单（对齐旧 Index.vue:157-179 的 formData 默认值） */
const form = reactive<EntrustFormModel>({ ...DEFAULT_ENTRUST_FORM })

/** 可委托流程列表、已选 wfId 与快捷搜索关键词 */
const wfList = ref<EntrustWfItem[]>([])
const selectedWfIds = ref<Array<number | string>>([])
const wfKeyword = ref('')
const wfLoading = ref(false)

/** 受托人信息库查询参数（对齐旧 UserGrid.vue:51-58，pageSize 固定 5） */
const staffQuery = reactive({ ...DEFAULT_ENTRUST_STAFF_QUERY })
const staffLoading = ref(false)
const staffList = ref<TrusteeItem[]>([])
const staffTotal = ref(0)

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

async function loadWfList() {
  wfLoading.value = true
  try {
    const res = await listEntrustWfApi(buildEntrustWfQuery())
    wfList.value = Array.isArray(res) ? res : []
  } catch {
    wfList.value = []
  } finally {
    wfLoading.value = false
  }
}

async function loadStaffData() {
  staffLoading.value = true
  try {
    const res = await pageEntrustTrusteeApi(buildEntrustStaffQuery(staffQuery))
    staffList.value = (res.list || []) as TrusteeItem[]
    staffTotal.value = res.total || 0
  } finally {
    staffLoading.value = false
  }
}

/** 弹窗打开时重置表单与查询条件，并拉取可委托流程与受托人第 1 页（对齐旧 Index.vue:494-500） */
watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    resetDialogState()
  }
)

/** 兜底：若组件挂载时弹窗已处于打开状态（如测试直接以 modelValue=true 挂载），同样初始化 */
onMounted(() => {
  if (props.modelValue) resetDialogState()
})

/** 重置表单、已选流程、搜索词、受托人查询条件与页签，并重新拉取可委托流程与受托人分页 */
function resetDialogState() {
  Object.assign(form, DEFAULT_ENTRUST_FORM)
  Object.assign(staffQuery, DEFAULT_ENTRUST_STAFF_QUERY)
  selectedWfIds.value = []
  wfKeyword.value = ''
  tabIndex.value = 0
  void loadWfList()
  void loadStaffData()
}

/** 委托开始时间变化：结束时间非空且开始晚于结束时清空开始时间（对齐旧 Index.vue:268-277） */
watch(
  () => form.beginDate,
  (val) => {
    if (!form.endDate) return
    if (!isDateRangeValid(val, form.endDate)) {
      form.beginDate = ''
      ElMessage.warning('开始日期不能大于结束日期！')
    }
  }
)

/** 委托结束时间变化：开始时间非空且结束早于开始时清空结束时间（对齐旧 Index.vue:279-288） */
watch(
  () => form.endDate,
  (val) => {
    if (!form.beginDate) return
    if (!isDateRangeValid(form.beginDate, val)) {
      form.endDate = ''
      ElMessage.warning('结束日期不能小于开始日期！')
    }
  }
)

function handleStaffSearch() {
  staffQuery.pageNo = 1
  void loadStaffData()
}

function handleStaffReset() {
  Object.assign(staffQuery, DEFAULT_ENTRUST_STAFF_QUERY)
  void loadStaffData()
}

/** LI-090：翻页与每页条数统一回写 pageNo / pageSize 后重新拉取 */
function handleStaffPaginationChange(params: { pageNo: number; pageSize: number }) {
  staffQuery.pageNo = params.pageNo
  staffQuery.pageSize = params.pageSize
  void loadStaffData()
}

/**
 * 选择受托人：按行键 staffId 从已加载列表回查真实行
 * OaTable 插槽行类型为 DefaultRow（Record<PropertyKey, any>，缺 StaffItem 的 staffId/staffName
 * 必需属性），故不直接透传行对象，改以 row-key 回查 TrusteeItem[] 数据源，杜绝 as 强转
 * 回填 trusteeUserId 与 trusteeUserName 并切回委托信息页签（对齐旧 Index.vue:416-421）
 */
function selectTrustee(staffId: number | string) {
  const trustee = staffList.value.find((item) => String(item.staffId) === String(staffId))
  if (!trustee) return
  form.trusteeUserId = trustee.userId ?? ''
  form.trusteeUserName = trustee.staffName ?? ''
  tabIndex.value = 0
}

function handleClose() {
  emit('update:modelValue', false)
}

/** 保存：校验不通过仅提示且不关闭弹窗 */
async function handleConfirm() {
  const check = validateEntrustForm(form, selectedWfIds.value)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  saving.value = true
  try {
    await addEntrustApi({
      // 旧契约：新增提交时 beginDate / endDate 为毫秒时间戳（util.js:172-175）
      beginDate: toEntrustTimestamp(form.beginDate),
      endDate: toEntrustTimestamp(form.endDate),
      trusteeUserName: form.trusteeUserName,
      trusteeUserId: form.trusteeUserId as number | string,
      wfIds: selectedWfIds.value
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
  <!-- 弹窗经 ElDialog teleport 挂载到 body（OaDialog 默认 appendToBody: true），防止 SPA 切路由卸载时锁死 -->
  <OaDialog
    v-model="visible"
    title="设置委托"
    width="840px"
    confirm-text="保存"
    :confirm-loading="saving"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-tabs v-model="tabIndex" class="entrust-tabs">
      <el-tab-pane label="委托信息" :name="0">
        <el-form label-width="124px" class="entrust-form">
          <div class="entrust-date-row">
            <el-form-item label="委托开始时间：" required>
              <el-date-picker
                v-model="form.beginDate"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                placeholder="请选择开始时间"
                clearable
                class="entrust-date"
              />
            </el-form-item>

            <el-form-item label="委托结束时间：" required>
              <el-date-picker
                v-model="form.endDate"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                placeholder="请选择结束时间"
                clearable
                class="entrust-date"
              />
            </el-form-item>
          </div>

          <el-form-item label="受托人姓名：" required>
            <div class="trustee-picker">
              <!-- LI-090：受托人仅可通过选人弹窗回填，输入框只读 -->
              <el-input
                v-model="form.trusteeUserName"
                placeholder="请选择"
                readonly
                maxlength="50"
                class="trustee-input"
              />
              <el-button type="primary" plain @click="tabIndex = 1">选择受托人</el-button>
            </div>
          </el-form-item>

          <el-form-item label="委托流程：" required class="wf-form-item">
            <EntrustWfPicker
              v-model="selectedWfIds"
              v-model:keyword="wfKeyword"
              :wf-list="wfList"
              :loading="wfLoading"
            />
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="受托人信息库" :name="1">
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
          :page-sizes="[5, 10, 20]"
          density="compact"
          row-key="staffId"
          class="dialog-table"
          @pagination-change="handleStaffPaginationChange"
        >
          <el-table-column prop="staffName" label="姓名" min-width="140" show-overflow-tooltip />
          <el-table-column prop="orgName" label="机构" min-width="220" show-overflow-tooltip />
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="selectTrustee(row.staffId)">选择</el-button>
            </template>
          </el-table-column>
        </OaTable>
      </el-tab-pane>
    </el-tabs>
  </OaDialog>
</template>

<style scoped lang="scss">
.entrust-date-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}

.entrust-date {
  width: 100%;
}

.trustee-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.trustee-input {
  width: 220px;
}

.wf-form-item {
  margin-bottom: 0;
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

.dialog-table {
  padding: 12px 14px;
  box-shadow: none;

  :deep(.table-pagination) {
    justify-content: flex-end;
    overflow-x: auto;
  }

  :deep(.el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    row-gap: 8px;
    max-width: 100%;
  }
}

@media (max-width: 680px) {
  .entrust-date-row {
    grid-template-columns: 1fr;
  }
}
</style>
