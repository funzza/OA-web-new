<script setup lang="ts">
/**
 * 流程模板应用新增/编辑弹窗（/flow/apply）
 * 对照旧前端：src/views/flow/manage/apply/ProcAppEdit.vue:1-703
 * - 路由方式：默认 default / 机构 org / 规则组 ruleGroup（旧 :156-160 routingModeOptions）
 * - 流程模板选择弹窗（旧 :678-694 onModInputSelect/onModRowClick，复用 pageProcModApi 分页）
 * - 机构选择（旧 :655-668 onOrgInputSelect/doNodeClickHandler，默认模式 orgId=0）
 * - 规则组模式内嵌表单拆至 ProcAppRuleGroupSection.vue（D18 行数门禁），
 *   本组件负责校验与“先建/改规则组再存应用”的编排（旧 :302-464, 349-560）
 * LI-080 修复③：流程模板选择器状态 state:1 以组件局部查询状态传入，严禁改模块级常量。
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import type { ProcAppItem } from '@/api/flow/engineManage'
import type { OrgTreeNode } from '@/api/sys/org'
import ProcAppRuleGroupSection from './ProcAppRuleGroupSection.vue'
import {
  buildProcAppPayload,
  saveProcApp,
  useProcAppModPicker,
  validateProcAppForm,
  type ProcAppEditFormModel
} from '../composables/useFlowApply'
import { normalizeEngineNumber } from '../composables/engineManagePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingApp?: ProcAppItem | null
    wfId?: number | string | null
    wfName?: string
    appendToBody?: boolean
  }>(),
  {
    editingApp: null,
    wfId: null,
    wfName: '',
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

/** 路由方式选项（旧 ProcAppEdit.vue:156-160） */
const routingModeOptions = [
  { value: 'default', label: '默认' },
  { value: 'org', label: '机构' },
  { value: 'ruleGroup', label: '规则组' }
]

/** 是否启用选项（旧 ProcAppEdit.vue:148-154） */
const stateOptions = [
  { value: 1, label: '启用' },
  { value: 0, label: '停用' }
]

/** 表单默认值（旧 ProcAppEdit.vue:79-125 formData 默认值原样承接） */
function createForm(): ProcAppEditFormModel {
  return {
    seqId: undefined,
    appId: undefined,
    wfId: props.wfId ?? '',
    procModId: '',
    procModName: '',
    modId: undefined,
    modName: '',
    orgId: 0,
    orgName: '',
    flowGroupId: undefined,
    flowGroupName: '',
    routingMode: 'default',
    appDesc: '',
    state: 1
  }
}

const form = reactive<ProcAppEditFormModel>(createForm())
const saveLoading = ref(false)
/** 编辑模式：应用已绑定的规则组 ID（传给规则组子表单加载详情） */
const editingGroupId = ref<number | string | null>(null)

// 流程模板选择弹窗子状态机（旧 :678-694 onModInputSelect/onModRowClick）
const {
  visible: modPickerVisible,
  query: modQuery,
  list: modList,
  total: modTotal,
  loading: modLoading,
  open: openModPicker,
  load: loadModList,
  handlePagination: handleModPagination,
  handleRowClick: handleModRowClick
} = useProcAppModPicker(form)

// 规则组模式子表单（D18 拆分）
const ruleGroupSection = ref<InstanceType<typeof ProcAppRuleGroupSection> | null>(null)

// ===================== 处理机构选择 =====================

const orgPickerVisible = ref(false)

function onOrgConfirm(node: OrgTreeNode) {
  form.orgId = node.orgId
  form.orgName = node.fullName || node.shortName || ''
}

// ===================== 弹窗打开/关闭与保存 =====================

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      openDialog()
    } else {
      resetDialog()
    }
  },
  { immediate: true }
)

/** 弹窗打开：重置表单与规则组状态、回显编辑数据（旧 watch editorModal + loadFormFieldData） */
function openDialog() {
  Object.assign(form, createForm())
  editingGroupId.value = null

  const app = props.editingApp
  if (!app) {
    return
  }
  // 回显编辑数据（旧 :606-652 loadFormFieldData）
  form.seqId = app.seqId
  form.appId = app.appId ?? app.seqId
  form.wfId = app.wfId ?? props.wfId ?? ''
  form.procModId = app.procModId ?? app.modId ?? ''
  form.procModName = app.procModName ?? app.modName ?? ''
  form.modId = app.modId ?? app.procModId
  form.modName = app.modName ?? app.procModName ?? ''
  form.orgId = app.orgId ?? 0
  form.orgName = app.orgName ?? ''
  form.flowGroupId = app.flowGroupId
  form.flowGroupName = app.flowGroupName ?? ''
  form.appDesc = app.appDesc ?? ''
  form.state = normalizeEngineNumber(app.state, 1)
  // 回显路由模式（旧 :622-648：虚拟机构或已绑规则组 → 规则组；无机构 → 默认；其余 → 机构）
  if (app.orgIsVirtual || app.flowGroupId) {
    form.routingMode = 'ruleGroup'
  } else if (!app.orgId || Number(app.orgId) === 0) {
    form.routingMode = 'default'
  } else {
    form.routingMode = 'org'
  }
  // 规则组模式：把已绑定规则组 ID 传给子表单加载详情（需在切到规则组模式前赋值，
  // 子表单挂载时经 watch immediate 读取）
  editingGroupId.value = form.routingMode === 'ruleGroup' ? (app.flowGroupId ?? null) : null
}

function resetDialog() {
  Object.assign(form, createForm())
  editingGroupId.value = null
}

async function handleSubmit() {
  const section = ruleGroupSection.value
  const error = validateProcAppForm({
    ...form,
    ruleGroupReady: section ? section.isReady() : false,
    ruleGroupLoading: section ? section.isLoading() : false
  })
  if (error) {
    ElMessage.warning(error)
    return
  }
  // 新建规则组必须至少关联一名员工或一个部门条件（旧 :443-446）
  if (
    form.routingMode === 'ruleGroup' &&
    section &&
    !section.hasGroup() &&
    !section.hasPendingStaff()
  ) {
    ElMessage.warning('请至少添加一名员工或选择一个部门')
    return
  }

  saveLoading.value = true
  try {
    if (form.routingMode === 'ruleGroup' && section) {
      // 先建/改规则组并关联员工，再把规则组信息写入保存体（旧 :349-560）
      const resolved = await section.resolve()
      form.flowGroupId = resolved.groupId
      form.flowGroupName = resolved.groupName
      form.orgId = resolved.orgId
    }
    await saveProcApp(buildProcAppPayload({ ...form }))
    emit('saved')
    emit('update:modelValue', false)
  } catch (err) {
    ElMessage.warning(err instanceof Error ? err.message : '保存失败，请稍候再试')
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="modelValue"
    title="流程模板应用"
    width="760px"
    :append-to-body="appendToBody"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="100px" class="app-form">
      <el-form-item label="流程模板：" required>
        <div class="picker-inline">
          <el-input :model-value="form.modName" readonly placeholder="请选择流程模板" />
          <el-button type="primary" @click="openModPicker">选择流程模板</el-button>
        </div>
      </el-form-item>

      <el-form-item label="路由方式：" required>
        <el-radio-group v-model="form.routingMode">
          <el-radio v-for="item in routingModeOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="form.routingMode === 'org'" label="处理机构：" required>
        <div class="picker-inline">
          <el-input :model-value="form.orgName" readonly placeholder="请选择机构" />
          <el-button type="primary" @click="orgPickerVisible = true">选择机构</el-button>
        </div>
      </el-form-item>

      <!-- 规则组模式内嵌表单（D18 拆分至 ProcAppRuleGroupSection.vue） -->
      <ProcAppRuleGroupSection
        v-if="form.routingMode === 'ruleGroup'"
        ref="ruleGroupSection"
        class="rule-group-section"
        :wf-id="form.wfId"
        :wf-name="wfName"
        :group-id="editingGroupId"
      />

      <el-form-item label="模板描述：">
        <el-input
          v-model="form.appDesc"
          type="textarea"
          :rows="3"
          maxlength="256"
          placeholder="模板应用说明,选填"
        />
      </el-form-item>

      <el-form-item label="是否启用：" required>
        <el-select v-model="form.state" placeholder="请选择是否启用...">
          <el-option
            v-for="item in stateOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </el-form>
  </OaDialog>

  <!-- 选择流程模板弹窗（旧 ProcAppEdit.vue:59 + ProcModGrid 选择器模式） -->
  <OaDialog
    v-model="modPickerVisible"
    title="选择流程模板"
    width="720px"
    confirm-text="关闭"
    @confirm="modPickerVisible = false"
  >
    <div class="mod-picker-search">
      <el-input
        v-model="modQuery.modName"
        placeholder="模板名称"
        clearable
        class="mod-name-input"
        @keyup.enter="loadModList"
      />
      <el-button type="primary" @click="loadModList">查询</el-button>
    </div>
    <OaTable
      :list="modList"
      :total="modTotal"
      :loading="modLoading"
      :page-no="modQuery.pageNo"
      :page-size="modQuery.pageSize"
      row-key="modId"
      @row-click="handleModRowClick"
      @pagination-change="handleModPagination"
    >
      <el-table-column prop="modName" label="模板名称" min-width="160" />
      <el-table-column label="状态" min-width="90">
        <template #default="{ row }">{{ Number(row.state) === 1 ? '已启用' : '已停用' }}</template>
      </el-table-column>
    </OaTable>
  </OaDialog>

  <OaOrgSelectDialog v-model="orgPickerVisible" title="选择部门" @confirm="onOrgConfirm" />
</template>

<style scoped lang="scss">
.app-form {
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

.rule-group-section {
  display: block;
}

.mod-picker-search {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.mod-name-input {
  width: 240px;
}
</style>
