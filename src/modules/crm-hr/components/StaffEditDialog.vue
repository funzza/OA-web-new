<script setup lang="ts">
/**
 * 员工新增/编辑弹窗（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/StaffEdit.vue（三页签弹窗：信息编辑/填写兼职信息/流程规则组）
 * 落实 LI-093：① 日期控件统一 el-date-picker（旧 :89,105 使用未注册的 vue-datepicker-local）；
 *              ③ 选机构/选上级按「主表 | 兼职行索引」显式目标回填，杜绝状态串台。
 */
import { computed, reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { PartTimeRowModel, PickTarget, StaffFormModel } from '../types'
import { createPartTimeRow, createStaffForm } from '../composables/staffPure'
import { toDateInputValue } from '../composables/crmHrPure'
import type { CrmStaffItem, PostItem, StaffStateItem, StationItem } from '@/api/crm/hr'
import StaffInfoFormPane from './StaffInfoFormPane.vue'
import StaffPartTimePane from './StaffPartTimePane.vue'
import StaffRuleGroupTab from './StaffRuleGroupTab.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: CrmStaffItem | null
    stateList: StaffStateItem[]
    dutyList: PostItem[]
    stationList: StationItem[]
    partTimeStationList: Record<number, StationItem[]>
    selectedOrgId: number | string
  }>(),
  {
    editingRow: null,
    stateList: () => [],
    dutyList: () => [],
    stationList: () => [],
    partTimeStationList: () => ({}),
    selectedOrgId: ''
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', params: { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] }): void
  (e: 'post-change', index: number | undefined, postId: number | string): void
  (e: 'reload-part-time', rows: PartTimeRowModel[]): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改员工信息' : '新增员工信息'))

/** 表单（旧 StaffEdit.vue:295-346 formData） */
const form = reactive<StaffFormModel>(createStaffForm())

/** 兼职行（旧 :417-426 初始 1 行空白行；编辑时取行数据） */
const partTimeInfoList = ref<PartTimeRowModel[]>([createPartTimeRow()])

/** 当前页签 */
const activeTab = ref('info')

/** LI-093 ③：显式选择目标（主表 or 兼职行索引） */
const orgPickTarget = ref<PickTarget | null>(null)
const superiorPickTarget = ref<PickTarget | null>(null)
const orgDialogVisible = ref(false)
const superiorDialogVisible = ref(false)

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      activeTab.value = 'info'
      orgPickTarget.value = null
      superiorPickTarget.value = null
      if (props.editingRow) {
        const row = props.editingRow
        form.staffId = row.staffId ?? ''
        form.staffState = row.staffState ?? 1
        form.staffName = row.staffName ?? ''
        form.sex = (row.sex ?? '0') as number | string
        form.staffNo = row.staffNo ?? ''
        form.orgId = row.orgId ?? 0
        form.orgName = row.orgName ?? ''
        form.superiorId = row.superiorId ?? ''
        form.superior = row.superiorName ?? row.superior ?? ''
        form.postId = row.postId ?? ''
        form.stationId = row.stationId ?? ''
        form.company = row.company ?? ''
        form.project = row.project ?? ''
        form.birthday = toDateInputValue(row.birthday)
        form.birthdayMonth = row.birthdayMonth ?? ''
        form.age = row.age ?? ''
        form.officeDate = toDateInputValue(row.officeDate)
        form.mobile = row.mobile ?? ''
        form.email = row.email ?? ''
        form.emergency = row.emergency ?? ''
        form.emergencyPhone = row.emergencyPhone ?? ''
        form.province = row.province ?? ''
        form.county = row.county ?? ''
        form.address = row.address ?? ''
        form.idCard = row.idCard ?? ''
        form.jobLevel = (row.jobLevel ?? '') as number | string
        form.imageId = row.imageId ?? ''
        const partTime = Array.isArray(row.partTimeInfoList) ? row.partTimeInfoList : []
        partTimeInfoList.value =
          partTime.length > 0
            ? partTime.map((item) => ({ ...createPartTimeRow(), ...item }))
            : [createPartTimeRow()]
        // 旧 loadFormFieldData:541-556：编辑时预载主表与各兼职行的岗位下拉
        if (form.postId) {
          emit('post-change', undefined, form.postId)
        }
        emit('reload-part-time', partTimeInfoList.value)
      } else {
        Object.assign(form, createStaffForm())
        form.orgId = Number(props.selectedOrgId) > 0 ? props.selectedOrgId : 0
        partTimeInfoList.value = [createPartTimeRow()]
      }
    }
  },
  { immediate: true }
)

/* ------------------------------ 选择目标（LI-093 ③） ------------------------------ */
function openOrgPicker(target: PickTarget) {
  orgPickTarget.value = target
  orgDialogVisible.value = true
}

function onOrgPicked(node: {
  orgId?: number | string
  orgName?: string
  fullName?: string
  shortName?: string
}) {
  const target = orgPickTarget.value
  if (!target) {
    return
  }
  const orgName = node.orgName ?? node.fullName ?? node.shortName ?? ''
  if (target.kind === 'main') {
    form.orgId = node.orgId ?? ''
    form.orgName = orgName
  } else {
    const row = partTimeInfoList.value[target.index]
    if (row) {
      row.orgId = node.orgId ?? ''
      row.orgName = orgName
    }
  }
  orgPickTarget.value = null
  orgDialogVisible.value = false
}

function openSuperiorPicker(target: PickTarget) {
  superiorPickTarget.value = target
  superiorDialogVisible.value = true
}

function onSuperiorPicked(row: unknown) {
  const target = superiorPickTarget.value
  if (!target) {
    return
  }
  const staff = row as { staffId: number | string; staffName?: string }
  if (target.kind === 'main') {
    form.superiorId = staff.staffId
    form.superior = staff.staffName ?? ''
  } else {
    const partRow = partTimeInfoList.value[target.index]
    if (partRow) {
      partRow.superiorId = staff.staffId
      partRow.superior = staff.staffName ?? ''
    }
  }
  superiorPickTarget.value = null
  superiorDialogVisible.value = false
}

/* ------------------------------ 兼职行操作 ------------------------------ */

function addPartTimeRow() {
  partTimeInfoList.value.push(createPartTimeRow())
  emit('reload-part-time', partTimeInfoList.value)
}

/** 删除兼职行：同步清理选择目标，并通知父级重建岗位下拉缓存（LI-093 ③） */
function removePartTimeRow(index: number) {
  partTimeInfoList.value.splice(index, 1)
  if (orgPickTarget.value && orgPickTarget.value.kind === 'partTime') {
    orgPickTarget.value = null
  }
  if (superiorPickTarget.value && superiorPickTarget.value.kind === 'partTime') {
    superiorPickTarget.value = null
  }
  emit('reload-part-time', partTimeInfoList.value)
}

function onPartTimePostChange(index: number, postId: number | string) {
  emit('post-change', index, postId)
}

function handleSubmit() {
  emit('submit', {
    form: { ...form },
    partTimeInfoList: partTimeInfoList.value.map((row) => ({ ...row }))
  })
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="900px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-tabs v-model="activeTab" class="staff-edit-tabs">
      <el-tab-pane label="信息编辑" name="info">
        <StaffInfoFormPane
          :form="form"
          :state-list="stateList"
          :duty-list="dutyList"
          :station-list="stationList"
          @pick-org="openOrgPicker({ kind: 'main' })"
          @pick-superior="openSuperiorPicker({ kind: 'main' })"
          @post-change="(postId: number | string) => emit('post-change', undefined, postId)"
        />
      </el-tab-pane>

      <el-tab-pane label="填写兼职信息" name="partTime">
        <StaffPartTimePane
          :rows="partTimeInfoList"
          :duty-list="dutyList"
          :part-time-station-list="partTimeStationList"
          @add="addPartTimeRow"
          @remove="removePartTimeRow"
          @pick-org="(index: number) => openOrgPicker({ kind: 'partTime', index })"
          @pick-superior="(index: number) => openSuperiorPicker({ kind: 'partTime', index })"
          @post-change="onPartTimePostChange"
        />
      </el-tab-pane>

      <el-tab-pane v-if="form.staffId" label="流程规则组" name="ruleGroup">
        <StaffRuleGroupTab :staff-id="form.staffId" />
      </el-tab-pane>
    </el-tabs>

    <OaOrgSelectDialog
      v-model="orgDialogVisible"
      title="选择机构"
      width="460px"
      :exclude-virtual="true"
      @confirm="onOrgPicked"
    />
    <OaStaffPickerDialog
      v-model="superiorDialogVisible"
      title="选择直接上级"
      :multiple="false"
      :show-org-tree="false"
      width="760px"
      @confirm="onSuperiorPicked"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-edit-tabs {
  :deep(.el-tabs__content) {
    padding-top: 8px;
  }
}
</style>
