<script setup lang="ts">
/**
 * 用户新增/编辑与员工选择双页签弹窗
 * OaDialog 默认 teleport 至 body；新增/编辑切换经 createInitialUserForm() 全量重置，杜绝上一条记录残留
 */
import { ref, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  addUserApi,
  updateUserApi,
  pageStaffApi,
  type SystemUserItem,
  type SaveUserPayload,
  type StaffItem,
  type StaffQueryParams
} from '@/api'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingUser?: SystemUserItem | null
  }>(),
  {
    editingUser: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const activeTab = ref('info')
const saveLoading = ref(false)

/** 账号类型选项 */
const userTypeOptions = [
  { value: 1, label: '系统管理员' },
  { value: 2, label: '管理员' },
  { value: 3, label: '普通用户' }
]

/**
 * 用户编辑表单初始模型（userType 默认 3、state 默认 1）
 * 弹窗重开必须全量重置，严禁残留上一条记录主键 ID 与员工回填值
 */
function createInitialUserForm(): SaveUserPayload {
  return {
    userId: undefined,
    staffId: '',
    userName: '',
    loginCode: '',
    userType: 3,
    state: 1
  }
}

/** 用户编辑表单数据 */
const form = reactive<SaveUserPayload>(createInitialUserForm())

/**
 * 枚举/数值字段归一
 * Jackson2Object 全局 null -> "" 防御：空串与 null 回退默认值，
 * 严禁裸 Number('') 变 0（会把账号类型错绑到不存在的 0 选项）
 */
function toEnumNumber(value: number | string | null | undefined, fallback: number): number {
  if (value === '' || value === null || value === undefined) return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/** 员工列表查询参数与状态 */
const staffLoading = ref(false)
const staffList = ref<StaffItem[]>([])
const staffTotal = ref(0)
const staffQuery = reactive<StaffQueryParams>({
  pageNo: 1,
  pageSize: 10,
  entId: '',
  staffName: '',
  state: 1,
  deleteMark: 0,
  valid: 0
})

/** 查询员工列表 */
async function loadStaffData() {
  staffLoading.value = true
  try {
    const res = await pageStaffApi(staffQuery)
    staffList.value = res.list || []
    staffTotal.value = res.total || 0
  } finally {
    staffLoading.value = false
  }
}

function handleStaffSearch() {
  staffQuery.pageNo = 1
  loadStaffData()
}

function handleStaffPagination(params: { pageNo: number; pageSize: number }) {
  staffQuery.pageNo = params.pageSize !== staffQuery.pageSize ? 1 : params.pageNo
  staffQuery.pageSize = params.pageSize
  loadStaffData()
}

/** 选中员工行回填（OaTable row-click 传出未知行，按员工契约收敛） */
function handleStaffRowClick(row: unknown) {
  const staff = row as StaffItem
  form.staffId = staff.staffId
  form.userName = staff.staffName
  activeTab.value = 'info'
}

/** 切换到员工选择页签 */
function switchToStaffTab() {
  activeTab.value = 'staff'
}

/** 监听页签切换：进入企业员工页签时自动加载员工分页数据 */
watch(activeTab, (tab) => {
  if (tab === 'staff') {
    handleStaffSearch()
  }
})

/** 监听弹窗显示与回显 */
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      activeTab.value = 'info'
      const editing = props.editingUser
      if (editing) {
        form.userId = editing.userId
        form.staffId = editing.staffId ?? ''
        form.userName = editing.userName || ''
        form.loginCode = editing.loginCode || ''
        form.userType = toEnumNumber(editing.userType, 3)
        form.state = toEnumNumber(editing.state, 1)
      } else {
        // 新增态全量重置，杜绝上一条记录残留
        Object.assign(form, createInitialUserForm())
      }
    } else {
      activeTab.value = 'info'
      staffQuery.staffName = ''
      staffList.value = []
      staffTotal.value = 0
    }
  },
  { immediate: true }
)

/** 提交保存 */
async function handleSubmit() {
  if (!form.userName || !String(form.userName).trim()) {
    ElMessage.warning('员工必选')
    return
  }
  if (!form.loginCode || !String(form.loginCode).trim()) {
    ElMessage.warning('登录账号不能为空')
    return
  }
  if (!form.staffId) {
    ElMessage.warning('请选择员工！')
    return
  }

  const payload: SaveUserPayload = {
    userId: form.userId,
    staffId: form.staffId,
    userName: form.userName.trim(),
    loginCode: form.loginCode.trim(),
    userType: form.userType,
    state: form.state ?? 1
  }

  saveLoading.value = true
  try {
    if (payload.userId) {
      await updateUserApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addUserApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    saveLoading.value = false
  }
}
function handleDialogUpdate(val: boolean) {
  emit('update:modelValue', val)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="用户编辑"
    :size="activeTab === 'staff' ? 'lg' : 'sm'"
    :confirm-loading="saveLoading"
    @update:model-value="handleDialogUpdate"
    @confirm="handleSubmit"
    @cancel="emit('update:modelValue', false)"
  >
    <el-tabs v-model="activeTab" class="user-edit-tabs">
      <el-tab-pane label="信息编辑" name="info">
        <el-form label-width="100px" class="user-form">
          <el-form-item label="选择员工：" required>
            <div class="staff-picker-input">
              <el-input
                v-model="form.userName"
                readonly
                placeholder="请选择员工"
                class="staff-input"
              />
              <el-button @click="switchToStaffTab">选择员工</el-button>
            </div>
          </el-form-item>

          <el-form-item label="登录账号：" required>
            <el-input v-model="form.loginCode" placeholder="设置登录账号，初始密码默认【000000】" />
          </el-form-item>

          <el-form-item label="账号类型：" required>
            <el-select
              v-model="form.userType"
              placeholder="请选择账号类型"
              class="user-type-select"
            >
              <el-option
                v-for="item in userTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="企业员工" name="staff">
        <div class="staff-search-wrapper">
          <el-input
            v-model="staffQuery.staffName"
            placeholder="员工名称"
            clearable
            class="staff-name-input"
            @keyup.enter="handleStaffSearch"
          >
            <template #append>
              <el-button :icon="Search" @click="handleStaffSearch">搜索</el-button>
            </template>
          </el-input>
        </div>

        <OaTable
          :list="staffList"
          :total="staffTotal"
          :loading="staffLoading"
          :page-no="staffQuery.pageNo"
          :page-size="staffQuery.pageSize"
          row-key="staffId"
          @row-click="handleStaffRowClick"
          @pagination-change="handleStaffPagination"
        >
          <el-table-column prop="staffName" label="员工姓名" min-width="120" />
          <el-table-column prop="stationName" label="岗位" min-width="120" />
          <el-table-column prop="mobile" label="移动电话" min-width="150">
            <template #default="{ row }">
              <OaSensitiveText :value="row.mobile" type="phone" />
            </template>
          </el-table-column>
          <el-table-column prop="orgName" label="机构" min-width="160" />
        </OaTable>
      </el-tab-pane>
    </el-tabs>
  </OaDialog>
</template>

<style scoped lang="scss">
.user-form {
  padding-top: 12px;
}

.staff-picker-input {
  display: flex;
  width: 100%;
  gap: 8px;
}

.staff-input {
  flex: 1;
}

.user-type-select {
  width: 100%;
}

.staff-search-wrapper {
  margin-bottom: 12px;
  display: flex;
  justify-content: flex-end;
}

.staff-name-input {
  width: 280px;
}
</style>
