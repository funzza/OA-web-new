<script setup lang="ts">
/**
 * 规则组人员新增弹窗：单个/多选员工与按条件批量添加两种模式
 * 对照旧前端：src/views/flow/manage/ruleGroup/RuleGroupStaffEdit.vue:1-450
 * - addStaff 模式：旧自建员工表格 + OrgTree 筛选，新组件改用 OaStaffPickerDialog 多选
 * - addByOrg 模式：旧 b-tabs（选择部门/部门树），新组件改用 OaOrgSelectDialog + 岗位下拉
 * 接口契约：POST /flowGroup/addStaff {groupId, staffIds}；
 * POST /flowGroup/addStaffByCondition {groupId, orgId, stationId}。
 * 弹窗状态与编排收敛在本组件（useRuleGroup.ts 已达 D18 单文件 400 行门禁上限）。
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import {
  addFlowGroupStaffApi,
  addFlowGroupStaffByConditionApi,
  pageStationApi,
  type StationItem
} from '@/api/flow/engineManage'
import { ensureArray } from '@/core/utils/safeArray'
import type { StaffItem } from '@/api/staff'
import type { OrgTreeNode } from '@/api/sys/org'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    groupId?: number | string | null
  }>(),
  {
    groupId: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'added'): void
}>()

/** 批量添加结果提示（旧 RuleGroupStaffEdit.showAddResult 口径） */
interface BatchAddMessage {
  type: 'success' | 'warning' | 'error'
  message: string
}

/** 批量添加员工结果（后端 BatchAddResult） */
interface BatchAddResult {
  addedCount?: number
  skippedCount?: number
  conflictCount?: number
  conflictList?: string[]
}

/** 构建批量添加结果提示（对齐旧 RuleGroupStaffEdit.vue:399-425） */
function buildBatchAddMessage(result?: BatchAddResult | null): BatchAddMessage {
  const addedCount = Number(result?.addedCount ?? 0)
  const skippedCount = Number(result?.skippedCount ?? 0)
  const conflictCount = Number(result?.conflictCount ?? 0)
  const conflictList = ensureArray<string>(result?.conflictList)
  const reasonsText = conflictList.length > 0 ? '，跳过原因：' + conflictList.join('；') : ''
  if (addedCount === 0 && skippedCount === 0 && conflictCount === 0) {
    return { type: 'warning', message: '操作完成，未添加任何员工' }
  }
  if (addedCount === 0) {
    return {
      type: 'error',
      message: '未能添加任何员工，共跳过 ' + (skippedCount + conflictCount) + ' 名' + reasonsText
    }
  }
  if (skippedCount > 0 || conflictCount > 0) {
    return {
      type: 'warning',
      message:
        '成功添加 ' +
        addedCount +
        ' 名，跳过 ' +
        (skippedCount + conflictCount) +
        ' 名' +
        reasonsText
    }
  }
  return { type: 'success', message: '添加成功，共添加 ' + addedCount + ' 名员工' }
}

/** 展示批量添加结果提示 */
function showBatchAddResult(result?: BatchAddResult | null): void {
  const { type, message } = buildBatchAddMessage(result)
  if (type === 'success') ElMessage.success(message)
  else if (type === 'warning') ElMessage.warning(message)
  else ElMessage.error(message)
}

// ---------- 弹窗状态 ----------
const activeTab = ref<'staff' | 'condition'>('staff')
const staffPickerVisible = ref(false)
const selectedStaff = ref<StaffItem[]>([])
const orgPickerVisible = ref(false)
// 部门条件用两个普通 ref 承载，避免条件页签渲染时 conditionOrg 为空对象解构报错
const conditionOrgId = ref<number | string | null>(null)
const conditionOrgName = ref('')
const stationOptions = ref<Array<{ value: number | string; label: string }>>([])
const stationId = ref<number | string | undefined>(undefined)
const submitting = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 岗位下拉（旧 listAllStation：pageNo 1 / pageSize 9999 / deleteMark 0 / state 1） */
async function loadStationOptions() {
  const res = await pageStationApi({ pageNo: 1, pageSize: 9999, deleteMark: 0, state: 1 })
  stationOptions.value = (res.list || []).map((item: StationItem) => ({
    value: (item.stationId ?? '') as number | string,
    label: item.fullName || item.shortName || item.stationName || ''
  }))
}

function onStaffPickerConfirm(selection: StaffItem | StaffItem[]) {
  selectedStaff.value = Array.isArray(selection) ? selection : [selection]
  staffPickerVisible.value = false
}

function onOrgPickerConfirm(node: OrgTreeNode) {
  conditionOrgId.value = node.orgId
  conditionOrgName.value = node.fullName || node.shortName || node.displayName || ''
  orgPickerVisible.value = false
}

function reset() {
  activeTab.value = 'staff'
  staffPickerVisible.value = false
  selectedStaff.value = []
  orgPickerVisible.value = false
  conditionOrgId.value = null
  conditionOrgName.value = ''
  stationId.value = undefined
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) loadStationOptions()
    else reset()
  }
)

/** 确定：按当前页签提交，成功后通知父组件刷新并关闭 */
async function onConfirm() {
  if (props.groupId === null || props.groupId === undefined || props.groupId === '') return
  submitting.value = true
  try {
    if (activeTab.value === 'staff') {
      if (!selectedStaff.value.length) {
        ElMessage.warning('请选择要添加的员工')
        return
      }
      const result = await addFlowGroupStaffApi({
        groupId: props.groupId as number | string,
        staffIds: selectedStaff.value.map((item) => item.staffId)
      })
      showBatchAddResult(result as BatchAddResult | null)
    } else {
      if (!conditionOrgId.value) {
        ElMessage.warning('请选择部门')
        return
      }
      const result = await addFlowGroupStaffByConditionApi({
        groupId: props.groupId as number | string,
        orgId: conditionOrgId.value,
        stationId: stationId.value
      })
      showBatchAddResult(result as BatchAddResult | null)
    }
    emit('added')
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="添加员工"
    width="640px"
    :confirm-loading="submitting"
    @confirm="onConfirm"
  >
    <el-tabs v-model="activeTab" class="staff-dialog-tabs">
      <!-- 模式一：单个/多选员工（旧 RuleGroupStaffEdit addStaff 模式） -->
      <el-tab-pane label="选择员工" name="staff">
        <div class="staff-picker-entry">
          <el-button type="primary" @click="staffPickerVisible = true">选择员工</el-button>
          <span class="selected-tip">
            已选 {{ selectedStaff.length }} 名员工：<span class="selected-names">{{
              selectedStaff.map((item) => item.staffName).join('、')
            }}</span>
          </span>
        </div>
      </el-tab-pane>

      <!-- 模式二：按部门/岗位条件批量添加（旧 RuleGroupStaffEdit addByOrg 模式） -->
      <el-tab-pane label="按条件批量添加" name="condition">
        <el-form label-width="90px" class="condition-form">
          <el-form-item label="选择部门：" required>
            <div class="org-picker-input">
              <el-input v-model="conditionOrgName" readonly placeholder="请选择部门" />
              <el-button type="primary" @click="orgPickerVisible = true">选择部门</el-button>
            </div>
          </el-form-item>
          <el-form-item label="岗位：">
            <el-select
              v-model="stationId"
              placeholder="请选择岗位（选填，不选则添加该部门全部员工）"
              clearable
              class="dialog-select"
            >
              <el-option
                v-for="item in stationOptions"
                :key="String(item.value)"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </el-tab-pane>
    </el-tabs>
  </OaDialog>

  <!-- 员工多选弹窗（OaStaffPickerDialog multiple，validOnly 对齐旧 pageValidStaff） -->
  <OaStaffPickerDialog
    v-model="staffPickerVisible"
    title="选择员工"
    multiple
    :valid-only="true"
    width="920px"
    @confirm="onStaffPickerConfirm"
  />

  <!-- 部门选择弹窗（excludeVirtual 对齐旧 OrgTree :exclude-virtual="true"） -->
  <OaOrgSelectDialog
    v-model="orgPickerVisible"
    title="选择部门"
    :exclude-virtual="true"
    @confirm="onOrgPickerConfirm"
  />
</template>

<style scoped lang="scss">
.staff-dialog-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 16px;
  }
}

.staff-picker-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0 4px;
}

.selected-tip {
  font-size: var(--font-size-small);
  color: var(--text);

  .selected-names {
    color: var(--blue);
    word-break: break-all;
  }
}

.org-picker-input {
  display: flex;
  width: 100%;
  gap: 8px;
}

.dialog-select {
  width: 100%;
}

.condition-form {
  padding-top: 8px;
}
</style>
