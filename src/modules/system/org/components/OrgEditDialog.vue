<script setup lang="ts">
/**
 * 机构新增/编辑弹窗（T-0014，落实 LI-071）
 * 对照旧前端：src/views/system/org/OrgEdit.vue（双页签表单 + 员工选择回填）
 * 保存动作由本弹窗统一收口（旧实现分散在 OrgTree/OrgGrid/OrgInfo 三处的 doOrgSaveHandler）
 * LI-071：upOrgId 归算增加 selectedOrg 判空，修复旧 OrgTree.vue:282 空指针
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { addOrgApi, updateOrgApi } from '@/api/sys/org'
import { pageStaffApi, type StaffItem } from '@/api/staff'
import { buildOrgPayload, resolveUpOrgId, validateOrgForm } from '../composables/orgPure'
import {
  COMPANY_TYPE_OPTIONS,
  ORG_SORT_DEFAULT,
  ORG_TYPE_OPTIONS,
  type OrgFormModel
} from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    /** 固定机构类型（>0 时禁用类型下拉）；-1 表示不固定 */
    fixedOrgType?: number
    /** 为空表示新增，否则为编辑回填 */
    orgRow?: Record<string, unknown> | null
    /** 当前选中机构（upOrgId 归算用） */
    selectedOrg?: Record<string, unknown> | null
    /** top 顶级 / sub 下属 / edit 编辑 */
    addType: 'top' | 'sub' | 'edit'
    /** 弹窗是否挂载到 body（对齐 UserEditDialog / RoleEditDialog 约定，默认 false 行内渲染） */
    appendToBody?: boolean
  }>(),
  { title: '机构编辑', fixedOrgType: -1, orgRow: null, selectedOrg: null, appendToBody: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

/** 页签：0 信息编辑 / 1 选择员工 */
const tabIndex = ref(0)
/** 员工回填目标：1 负责人 / 2 分管领导（旧 OrgEdit.vue:196 toUseType） */
const toUseType = ref(1)
const saving = ref(false)
const form = reactive<OrgFormModel>(createForm())

/** 新建表单默认值（旧 OrgEdit.vue:106-168 formData） */
function createForm(): OrgFormModel {
  return {
    shortName: '',
    fullName: '',
    orgType: props.fixedOrgType > 0 ? props.fixedOrgType : '1',
    orgDesc: '',
    orgManName: '',
    orgLeaderName: '',
    sort: ORG_SORT_DEFAULT,
    state: true,
    upOrgId: -1,
    type: ''
  }
}

/** 数值归一：数字字符串转数字，空值回落默认值（兼容 el-select 选项值匹配） */
function pickId(value: unknown, fallback: number | string): number | string {
  if (value === undefined || value === null || value === '') return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : (value as number | string)
}

/** 打开时重置表单：orgRow 回填或默认值（旧 OrgEdit.vue:244-271 loadFormFieldData） */
function resetForm() {
  const next = createForm()
  const row = props.orgRow
  if (row) {
    next.orgId = row.orgId as number | string
    next.upOrgId = pickId(row.upOrgId, -1)
    next.shortName = (row.shortName as string) ?? ''
    next.fullName = (row.fullName as string) ?? ''
    next.orgType = pickId(row.orgType, next.orgType)
    next.orgDesc = (row.orgDesc as string) ?? ''
    next.orgMan = row.orgMan as number | string | undefined
    next.orgManName = (row.orgManName as string) ?? ''
    next.orgLeader = row.orgLeader as number | string | undefined
    next.orgLeaderName = (row.orgLeaderName as string) ?? ''
    next.sort = pickId(row.sort, ORG_SORT_DEFAULT)
    next.state = Boolean(Number(row.state ?? 1))
    next.type = pickId(row.type, '')
  }
  Object.assign(form, next)
}

/** 排序输入桥接：表单 sort 允许字符串，el-input-number 需要 number */
const sortValue = computed<number>({
  get: () => {
    const num = Number(form.sort)
    return Number.isFinite(num) ? num : ORG_SORT_DEFAULT
  },
  set: (val: number | null | undefined) => {
    // 清空输入时落空串，交由 validateOrgForm 提示「无效的数字」
    form.sort = val === null || val === undefined ? '' : val
  }
})

watch(
  () => props.modelValue,
  (visible) => {
    // 打开时加载数据；关闭时回到信息编辑页签（旧 OrgEdit.vue:222-234）
    if (visible) resetForm()
    tabIndex.value = 0
  }
)

watch(
  () => props.fixedOrgType,
  (val) => {
    if (val > 0) {
      form.orgType = val
    }
  }
)

/* ------------------------------ Tab2 选择员工 ------------------------------ */

const staffQuery = reactive({ pageNo: 1, pageSize: 10, staffName: '' })
const staffList = ref<StaffItem[]>([])
const staffTotal = ref(0)
const staffLoading = ref(false)

async function loadStaff() {
  staffLoading.value = true
  try {
    const res = await pageStaffApi({
      pageNo: staffQuery.pageNo,
      pageSize: staffQuery.pageSize,
      staffName: staffQuery.staffName,
      state: 1,
      deleteMark: 0
    })
    staffList.value = res.list || []
    staffTotal.value = res.total || 0
  } catch {
    staffList.value = []
    staffTotal.value = 0
  } finally {
    staffLoading.value = false
  }
}

/** 切到选择员工页签时重新搜索（旧 StaffGrid 每次挂载均重新加载） */
watch(tabIndex, (val) => {
  if (val === 1) {
    staffQuery.pageNo = 1
    staffQuery.staffName = ''
    loadStaff()
  }
})

function onStaffSearch() {
  staffQuery.pageNo = 1
  loadStaff()
}

function onStaffPaginationChange(params: { pageNo: number; pageSize: number }) {
  staffQuery.pageNo = params.pageNo
  staffQuery.pageSize = params.pageSize
  loadStaff()
}

/** 行点击回填负责人/分管领导并切回信息页签（旧 OrgEdit.vue:335-345） */
function onStaffRowClick(row: unknown) {
  const staff = row as StaffItem
  if (toUseType.value === 1) {
    form.orgMan = staff.staffId
    form.orgManName = staff.staffName
  } else {
    form.orgLeader = staff.staffId
    form.orgLeaderName = staff.staffName
  }
  tabIndex.value = 0
}

/** 选择负责人/领导人：切到员工页签并记录回填目标（旧 OrgEdit.vue:351-354） */
function onPickStaff(useType: number) {
  toUseType.value = useType
  tabIndex.value = 1
}

/** 取消负责人/领导人：清空对应字段（旧 OrgEdit.vue:356-364） */
function onClearStaff(staffType: number) {
  if (staffType === 1) {
    form.orgMan = undefined
    form.orgManName = ''
  } else {
    form.orgLeader = undefined
    form.orgLeaderName = ''
  }
}

/* ------------------------------ 保存 ------------------------------ */

function handleClose() {
  emit('update:modelValue', false)
}

/** 确认保存：校验 → 构造载荷 → upOrgId 归算 → 新增/修改 */
async function handleConfirm() {
  const check = validateOrgForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const payload = buildOrgPayload(form)
  payload.upOrgId = resolveUpOrgId({
    addType: props.addType,
    selectedOrg: props.selectedOrg,
    upOrgId: form.upOrgId
  })
  const isEdit = payload.orgId !== undefined
  saving.value = true
  try {
    if (isEdit) {
      await updateOrgApi(payload)
    } else {
      await addOrgApi(payload)
    }
    ElMessage.success(isEdit ? '修改成功！' : '添加成功！')
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    ElMessage.error(isEdit ? '修改失败！' : '添加失败！')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="props.title"
    width="720px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-tabs v-model="tabIndex" class="org-edit-tabs">
      <el-tab-pane label="信息编辑" :name="0">
        <el-form label-width="90px" class="org-edit-form">
          <el-form-item label="全称：" required>
            <el-input v-model="form.fullName" placeholder="全称,必填" maxlength="100" />
          </el-form-item>
          <el-form-item label="简称：">
            <el-input v-model="form.shortName" placeholder="名称,选填" maxlength="50" />
          </el-form-item>
          <el-form-item label="类型：" required>
            <el-select
              v-model="form.orgType"
              :disabled="props.fixedOrgType > 0"
              placeholder="选择类型"
            >
              <el-option
                v-for="item in ORG_TYPE_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="负责人：">
            <div class="staff-field-row">
              <el-input v-model="form.orgManName" placeholder="请选择负责人" readonly />
              <el-button type="primary" @click="onPickStaff(1)">选择负责人</el-button>
              <el-button @click="onClearStaff(1)">取消</el-button>
            </div>
          </el-form-item>
          <el-form-item label="分管领导：">
            <div class="staff-field-row">
              <el-input v-model="form.orgLeaderName" placeholder="请选择分管领导" readonly />
              <el-button type="primary" @click="onPickStaff(2)">选择领导人</el-button>
              <el-button @click="onClearStaff(2)">取消</el-button>
            </div>
          </el-form-item>
          <el-form-item label="描述：">
            <el-input
              v-model="form.orgDesc"
              type="textarea"
              :rows="2"
              placeholder="描述信息,选填"
            />
          </el-form-item>
          <el-form-item label="公司类别：">
            <el-radio-group v-model="form.type">
              <el-radio v-for="item in COMPANY_TYPE_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="排序：" required>
            <el-input-number v-model="sortValue" :min="0" :precision="0" />
          </el-form-item>
        </el-form>
      </el-tab-pane>
      <el-tab-pane label="选择员工" :name="1">
        <div class="staff-search-bar">
          <el-input
            v-model="staffQuery.staffName"
            placeholder="员工姓名"
            clearable
            class="staff-search-input"
            @keyup.enter="onStaffSearch"
          />
          <el-button type="primary" :icon="Search" @click="onStaffSearch">搜索</el-button>
        </div>
        <OaTable
          v-if="tabIndex === 1"
          :list="staffList"
          :total="staffTotal"
          :loading="staffLoading"
          :page-no="staffQuery.pageNo"
          :page-size="staffQuery.pageSize"
          row-key="staffId"
          @pagination-change="onStaffPaginationChange"
          @row-click="onStaffRowClick"
        >
          <el-table-column prop="staffName" label="员工姓名" min-width="100" />
          <el-table-column
            prop="loginName"
            label="登录账号"
            min-width="120"
            show-overflow-tooltip
          />
          <el-table-column prop="orgName" label="机构" min-width="140" show-overflow-tooltip />
          <el-table-column prop="stationName" label="岗位" min-width="120" show-overflow-tooltip />
        </OaTable>
      </el-tab-pane>
    </el-tabs>
  </OaDialog>
</template>

<style scoped lang="scss">
.org-edit-form {
  max-width: 560px;
}

.staff-field-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;

  .el-input {
    flex: 1;
    min-width: 180px;
  }
}

.staff-search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;

  .staff-search-input {
    width: 200px;
  }
}
</style>
