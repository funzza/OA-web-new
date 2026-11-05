<script setup lang="ts">
/**
 * 环节调度规则面板（/flow/apply 调度规则配置页签）
 * 对照旧前端：src/views/flow/manage/apply/ProcScheduGrid.vue:1-276 与 ProcScheduEdit.vue:1-549
 * 列表列：环节名称 tacheName / 处理方式 / 启用状态 / 操作；
 * 编辑弹窗：流程环节（listWfTacheApi，必选）、处理方式 radio（默认 5 由申请人处理）、
 * 按 getTacheRuleAttach(ruleType) 显隐 岗位 / 机构 / 处理人、是否启用（默认 1）。
 *
 * LI-080 修复（审查重点）：
 * ① 旧 ProcScheduEdit.vue:84-86 模块级 context.lock + :311-329 选中缺省提前 return 不解锁
 *    → 永久死锁。本文件弹窗加载使用组件内 dialogLoading ref + try/finally 释放，
 *    选中缺省时直接早退（根本不加锁），反复开关弹窗均能正常加载环节下拉。
 * ② 旧 ProcScheduEdit.vue:376 this.notification.warn 未定义会抛错；统一 ElMessage.warning。
 */
import { reactive, ref, toRef, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import {
  addTacheRuleApi,
  listWfTacheApi,
  updateTacheRuleApi,
  type ProcAppItem,
  type StationItem,
  type TacheItem,
  type TacheRuleItem,
  type TacheRuleSavePayload,
  type WfInfoItem
} from '@/api/flow/engineManage'
import type { OrgTreeNode } from '@/api/sys/org'
import type { StaffItem } from '@/api/staff'
import { useProcScheduPanel, loadStationOptions } from '../composables/useFlowApply'
import {
  buildTacheRulePayload,
  getTacheRuleAttach,
  isNewTacheRule,
  validateTacheRuleForm
} from '../composables/engineManagePure'
import { DEFAULT_TACHE_RULE_TYPE, TACHE_RULE_TYPE_OPTIONS, type TacheRuleFormModel } from '../types'

const props = defineProps<{
  selectedFlow: WfInfoItem | null
  selectedProcApp: ProcAppItem | null
}>()

const emit = defineEmits<{
  (e: 'saved'): void
}>()

const { query, loading, ruleList, total, handlePaginationChange, handleDelete, handleToggleState } =
  useProcScheduPanel(toRef(props, 'selectedFlow'), toRef(props, 'selectedProcApp'))

// ===================== 编辑弹窗 =====================

const dialogVisible = ref(false)
const saveLoading = ref(false)
/** LI-080 修复①：弹窗数据加载锁改为组件内 loading ref（严禁模块级 context.lock） */
const dialogLoading = ref(false)
/** 当前编辑行（null 表示新增） */
const currentRule = ref<TacheRuleItem | null>(null)

const form = reactive<TacheRuleFormModel>({
  ruleId: undefined,
  seqId: undefined,
  appId: undefined,
  wfId: undefined,
  tacheId: '',
  ruleType: DEFAULT_TACHE_RULE_TYPE,
  orgId: undefined,
  orgName: '',
  stationId: undefined,
  staffId: undefined,
  staffName: '',
  provincePlace: '',
  state: 1
})

/** 环节下拉选项（listWfTacheApi 返回行） */
const tacheOptions = ref<TacheItem[]>([])
/** 岗位下拉选项（旧 ProcScheduEdit.vue:336-343 参数原样承接） */
const stationOptions = ref<StationItem[]>([])

const orgPickerVisible = ref(false)
const staffPickerVisible = ref(false)

/** 表单默认值（旧 ProcScheduEdit.vue:89-140 formData 默认值原样承接） */
function createRuleForm(): TacheRuleFormModel {
  return {
    ruleId: undefined,
    seqId: undefined,
    appId: props.selectedProcApp?.seqId,
    wfId: props.selectedFlow?.wfId,
    tacheId: '',
    ruleType: DEFAULT_TACHE_RULE_TYPE,
    orgId: undefined,
    orgName: '',
    stationId: undefined,
    staffId: undefined,
    staffName: '',
    provincePlace: '',
    state: 1
  }
}

watch(dialogVisible, (val) => {
  if (val) {
    openDialog()
  } else {
    Object.assign(form, createRuleForm())
  }
})

function openDialog() {
  Object.assign(form, createRuleForm())
  const editing = currentRule.value
  if (editing) {
    // 回填编辑数据（旧 ProcScheduEdit.vue:470-488 loadFormFieldData）
    form.ruleId = editing.ruleId
    form.seqId = editing.seqId
    form.appId = editing.appId ?? props.selectedProcApp?.seqId
    form.wfId = editing.wfId ?? props.selectedFlow?.wfId
    form.tacheId = editing.tacheId ?? ''
    form.ruleType =
      editing.ruleType === undefined ? DEFAULT_TACHE_RULE_TYPE : Number(editing.ruleType)
    form.orgId = editing.orgId
    form.orgName = editing.orgName ?? ''
    form.stationId = editing.stationId
    form.staffId = editing.staffId
    form.staffName = editing.staffName ?? ''
    form.state = editing.state === undefined ? 1 : Number(editing.state)
  }
  loadDialogData()
}

/**
 * 弹窗打开即加载环节与岗位下拉（旧 ProcScheduEdit.vue:311-347 loadData）
 * LI-080 修复①：选中缺省直接早退、不加锁；加载中置组件内 dialogLoading，finally 必释放，
 * 因此“打开 → 关闭 → 再打开”不会被旧模块级 context.lock 永久卡死。
 */
async function loadDialogData() {
  const appId = props.selectedProcApp?.seqId
  if (!appId) {
    ElMessage.warning('您尚未选择流程模板应用，请关闭编辑窗口重新打开！')
    return
  }
  dialogLoading.value = true
  try {
    const [taches, stations] = await Promise.all([listWfTacheApi(appId), loadStationOptions()])
    tacheOptions.value = Array.isArray(taches) ? taches : []
    stationOptions.value = stations
  } finally {
    dialogLoading.value = false
  }
}

function handleAdd() {
  currentRule.value = null
  dialogVisible.value = true
}

function handleEdit(row: TacheRuleItem | Record<string, unknown>) {
  currentRule.value = row as TacheRuleItem
  dialogVisible.value = true
}

/** 保存成功回调：重载列表并关闭弹窗（旧 ProcScheduGrid.vue:264-267） */
function handleSaved() {
  emit('saved')
  dialogVisible.value = false
}

function onOrgConfirm(node: OrgTreeNode) {
  form.orgId = node.orgId
  form.orgName = node.fullName || node.shortName || ''
}

function onStaffConfirm(staff: StaffItem | StaffItem[]) {
  const picked = Array.isArray(staff) ? staff[0] : staff
  if (!picked) {
    return
  }
  form.staffId = picked.staffId
  form.staffName = picked.staffName
}

/** 提交（对齐旧 ProcScheduEdit.vue:371-463 onOk：校验 → 清理 → 新增/修改） */
async function handleSubmit() {
  if (!props.selectedFlow || !props.selectedFlow.wfId) {
    // LI-080 修复②：旧代码此处调用未定义的 this.notification.warn，统一 ElMessage.warning
    ElMessage.warning('您尚未选择流程,请关闭编辑窗口重新打开！')
    return
  }

  const error = validateTacheRuleForm(form)
  if (error) {
    ElMessage.warning(error)
    return
  }

  const payload = buildTacheRulePayload(
    { ...form },
    { wfId: props.selectedFlow.wfId, appId: props.selectedProcApp?.seqId }
  ) as TacheRuleSavePayload

  saveLoading.value = true
  try {
    if (isNewTacheRule(form)) {
      await addTacheRuleApi(payload)
      ElMessage.success('添加成功！')
    } else {
      await updateTacheRuleApi(payload)
      ElMessage.success('修改成功！')
    }
    handleSaved()
  } finally {
    saveLoading.value = false
  }
}

/** 处理方式文案：优先后端返回 ruleTypeName，其次按 TACHE_RULE_TYPE_OPTIONS 映射 */
function resolveRuleTypeLabel(row: TacheRuleItem): string {
  if (row.ruleTypeName) {
    return row.ruleTypeName
  }
  const option = TACHE_RULE_TYPE_OPTIONS.find((it) => it.value === Number(row.ruleType))
  return option ? option.label : '-'
}
</script>

<template>
  <div class="proc-schedu-panel">
    <div class="current-app-tip">
      当前模板应用：【{{ (selectedProcApp && selectedProcApp.modName) || '未选中' }}】
    </div>

    <OaTable
      :list="ruleList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="ruleId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="success" :icon="Plus" @click="handleAdd">添加</el-button>
        </div>
      </template>

      <el-table-column prop="tacheName" label="环节名称" min-width="140" />
      <el-table-column label="处理方式" min-width="150">
        <template #default="{ row }">
          {{ resolveRuleTypeLabel(row) }}
        </template>
      </el-table-column>
      <el-table-column label="启用状态" min-width="90">
        <template #default="{ row }">
          <el-tag v-if="Number(row.state) === 0" type="danger" size="small">已停用</el-tag>
          <span v-else-if="Number(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="220" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="handleToggleState(row)"
            >
              停用
            </el-button>
            <el-button v-else link type="success" @click="handleToggleState(row)">启用</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 调度规则编辑弹窗（LI-080 修复落点） -->
    <OaDialog
      v-model="dialogVisible"
      title="调度规则"
      width="640px"
      :append-to-body="false"
      :confirm-loading="saveLoading"
      @confirm="handleSubmit"
      @cancel="dialogVisible = false"
    >
      <el-form v-loading="dialogLoading" label-width="110px" class="schedu-form">
        <el-form-item label="流程环节：" required>
          <el-select v-model="form.tacheId" placeholder="请选择流程环节">
            <el-option
              v-for="item in tacheOptions"
              :key="String(item.tacheId)"
              :label="item.tacheName"
              :value="item.tacheId ?? ''"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="处理方式：" required>
          <el-radio-group v-model="form.ruleType">
            <el-radio v-for="item in TACHE_RULE_TYPE_OPTIONS" :key="item.value" :value="item.value">
              {{ item.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item
          v-if="getTacheRuleAttach(form.ruleType) === 'station'"
          label="选择岗位："
          required
        >
          <el-select v-model="form.stationId" placeholder="请选择处理岗位">
            <el-option
              v-for="item in stationOptions"
              :key="String(item.stationId)"
              :label="item.fullName || item.shortName || item.stationName"
              :value="item.stationId ?? ''"
            />
          </el-select>
        </el-form-item>

        <el-form-item
          v-if="getTacheRuleAttach(form.ruleType) === 'org'"
          label="处理机构："
          required
        >
          <div class="picker-inline">
            <el-input
              :model-value="form.orgName"
              readonly
              placeholder="选择处理该环节任务的机构或部门"
            />
            <el-button type="primary" @click="orgPickerVisible = true">选择机构</el-button>
          </div>
        </el-form-item>

        <el-form-item
          v-if="getTacheRuleAttach(form.ruleType) === 'staff'"
          label="选择处理人："
          required
        >
          <div class="picker-inline">
            <el-input
              :model-value="form.staffName"
              readonly
              placeholder="选择处理该环节任务的企业员工"
            />
            <el-button type="primary" @click="staffPickerVisible = true">选择员工</el-button>
          </div>
        </el-form-item>

        <el-form-item label="是否启用：" required>
          <el-select v-model="form.state" placeholder="请选择是否启用...">
            <el-option :value="1" label="启用" />
            <el-option :value="0" label="停用" />
          </el-select>
        </el-form-item>
      </el-form>
    </OaDialog>

    <OaOrgSelectDialog v-model="orgPickerVisible" title="选择部门" @confirm="onOrgConfirm" />

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择员工"
      :multiple="false"
      :width="'760px'"
      @confirm="onStaffConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.current-app-tip {
  margin-bottom: 10px;
  font-size: var(--font-size-small);
  color: var(--red);
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.schedu-form {
  padding-top: 12px;
}

.picker-inline {
  display: flex;
  width: 100%;
  gap: 8px;

  .el-input {
    flex: 1;
  }
}
</style>
