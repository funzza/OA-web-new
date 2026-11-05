<script setup lang="ts">
/**
 * 流程模板应用弹窗——规则组模式内嵌表单（/flow/apply）
 * 从 ProcAppEditDialog.vue 拆出（D18 单文件 400 行门禁），对照旧前端：
 * - src/views/flow/manage/apply/ProcAppEdit.vue:36-47, 289-300, 432-560
 * - src/views/flow/manage/ruleGroup/RuleGroupInlineForm.vue:1-172（规则组名称/说明/虚拟部门）
 * - src/views/flow/manage/ruleGroup/RuleGroupStaffEdit.vue:319-383（员工添加与按条件批量添加）
 * 交互：groupName/targetOrgId 虚拟部门选择 + 员工添加（多选员工 / 按机构+岗位条件）；
 * 保存由父级触发，本组件通过 defineExpose 暴露就绪判断与规则组解析结果。
 */
import { ref, watch } from 'vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { OrgTreeNode } from '@/api/sys/org'
import type { StaffItem } from '@/api/staff'
import { useProcAppRuleGroup } from '../composables/useFlowApply'

const props = withDefaults(
  defineProps<{
    /** 当前业务流程 ID（规则组 wfId 默认当前流程） */
    wfId?: number | string | null
    /** 当前业务流程名称（只读展示） */
    wfName?: string
    /** 编辑模式：应用已绑定的规则组 ID；为空表示新建规则组 */
    groupId?: number | string | null
  }>(),
  { wfId: null, wfName: '', groupId: null }
)

const {
  ruleGroupForm,
  ruleGroupReady,
  existingGroupId,
  ruleGroupLoading,
  pendingStaff,
  pendingConditions,
  conditionOrg,
  virtualOrgOptions,
  stationOptions,
  loadOptions,
  handleConditionAdd,
  init,
  reset,
  resolveGroup
} = useProcAppRuleGroup()

// 挂载即加载虚拟部门与岗位下拉（旧 ProcAppEdit.vue loadFormFieldData 后的下拉加载）
loadOptions()

// 传入已有规则组 ID（编辑模式）时加载详情回填（旧 :628-643 getRuleGroup）
watch(
  () => props.groupId,
  (val) => {
    init(val ?? null)
  },
  { immediate: true }
)

// ===================== 员工与机构选择 =====================

const orgPickerVisible = ref(false)
const staffPickerVisible = ref(false)

/** 按条件添加：选择处理机构（旧 RuleGroupStaffEdit.vue:350-354 doNodeClickHandler） */
function onOrgConfirm(node: OrgTreeNode) {
  conditionOrg.orgId = node.orgId
  conditionOrg.orgName = node.fullName || node.shortName || ''
}

/** 多选员工确认：本地暂存，保存规则组时统一关联（旧 RuleGroupStaffEdit.vue:339-345） */
function onStaffConfirm(selection: StaffItem | StaffItem[]) {
  const list = Array.isArray(selection) ? selection : [selection]
  for (const item of list) {
    if (!pendingStaff.value.some((it) => it.staffId === item.staffId)) {
      pendingStaff.value.push(item)
    }
  }
}

/** 规则组基础信息是否已确认（名称 + 虚拟部门齐备） */
function isReady(): boolean {
  return ruleGroupReady.value
}

/** 已有规则组详情是否仍在加载 */
function isLoading(): boolean {
  return ruleGroupLoading.value
}

/** 是否已绑定/已创建规则组 */
function hasGroup(): boolean {
  return Boolean(existingGroupId.value)
}

/** 是否已暂存待关联的员工或部门条件 */
function hasPendingStaff(): boolean {
  return pendingStaff.value.length > 0 || pendingConditions.value.length > 0
}

/** 先建/改规则组并关联员工，返回规则组信息供父级写入保存体 */
async function resolve(): Promise<{
  groupId: number | string
  groupName: string
  orgId: number | string
}> {
  return resolveGroup(props.wfId ?? '')
}

defineExpose({ isReady, isLoading, hasGroup, hasPendingStaff, resolve, reset })
</script>

<template>
  <div class="rule-group-section">
    <el-form-item label="规则组名称：" required>
      <el-input
        v-model="ruleGroupForm.groupName"
        maxlength="50"
        placeholder="请输入规则组名称"
        class="rule-group-name-input"
        :disabled="hasGroup()"
      />
    </el-form-item>
    <el-form-item label="所属流程：">
      <el-input :model-value="wfName || String(wfId || '')" readonly />
    </el-form-item>
    <el-form-item label="虚拟部门：" required>
      <el-select
        v-model="ruleGroupForm.targetOrgId"
        placeholder="请选择规则组虚拟部门"
        class="rule-group-org-select"
        :disabled="hasGroup()"
      >
        <el-option
          v-for="item in virtualOrgOptions"
          :key="String(item.orgId)"
          :label="item.fullName || item.orgName"
          :value="item.orgId ?? ''"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="规则组人员：">
      <div class="staff-block">
        <div class="staff-actions">
          <el-button class="add-staff-btn" @click="staffPickerVisible = true">添加员工</el-button>
          <el-button class="condition-org-btn" @click="orgPickerVisible = true">选择机构</el-button>
          <el-select
            v-model="conditionOrg.stationId"
            placeholder="岗位（选填）"
            clearable
            class="condition-station"
          >
            <el-option
              v-for="item in stationOptions"
              :key="String(item.stationId)"
              :label="item.fullName || item.shortName || item.stationName"
              :value="item.stationId ?? ''"
            />
          </el-select>
          <el-button type="primary" class="condition-add-btn" @click="handleConditionAdd">
            按条件添加
          </el-button>
          <span v-if="conditionOrg.orgName" class="condition-org">
            机构：{{ conditionOrg.orgName }}
          </span>
        </div>
        <div v-if="pendingStaff.length" class="pending-text">
          待添加员工：{{ pendingStaff.map((it) => it.staffName).join('、') }}
          <el-button link type="danger" @click="pendingStaff = []">清空</el-button>
        </div>
        <div v-if="pendingConditions.length" class="pending-text">
          按条件：{{ pendingConditions.map((it) => it.orgName || '全部机构').join('；') }}
          <el-button link type="danger" @click="pendingConditions = []">清空</el-button>
        </div>
      </div>
    </el-form-item>

    <OaOrgSelectDialog v-model="orgPickerVisible" title="选择部门" @confirm="onOrgConfirm" />

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择员工"
      multiple
      :width="'760px'"
      @confirm="onStaffConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.staff-block {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 8px;
}

.staff-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.condition-station {
  width: 160px;
}

.condition-org {
  font-size: var(--font-size-mini);
  color: var(--blue);
}

.pending-text {
  font-size: var(--font-size-mini);
  color: var(--muted);
}
</style>
