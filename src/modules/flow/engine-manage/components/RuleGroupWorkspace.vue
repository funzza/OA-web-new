<script setup lang="ts">
/**
 * 规则组管理与规则组人员配置工作台
 * 供 /flow/manage/ruleGroup 独立页面（embedded=false）与 /flow/apply 内嵌规则组面板
 * （embedded=true）共用，对照旧前端：
 * - src/views/flow/manage/ruleGroup/RuleGroupGrid.vue（规则组分页与增删停启）
 * - src/views/flow/manage/ruleGroup/RuleGroupStaffGrid.vue（员工分页/移除/批量移除）
 * - src/views/flow/manage/apply/RuleGroupConfigPanel.vue（内嵌已绑定/未绑定两分支）
 * 虚拟部门管理页签为独立模式独有，由 FlowRuleGroupView.vue 承载（D18 行数门禁拆分）。
 */
import { computed } from 'vue'
import { Delete, Plus, Refresh, Search } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import RuleGroupStaffDialog from './RuleGroupStaffDialog.vue'
import { useRuleGroup } from '../composables/useRuleGroup'
import { getRuleGroupStateLabel } from '../composables/engineManagePure'
import type { FlowGroupItem } from '@/api/flow/engineManage'

const props = withDefaults(
  defineProps<{
    wfId?: number | string | null
    embedded?: boolean
    flowGroupId?: number | string | null
    flowGroupName?: string
    targetOrgId?: number | string | null
  }>(),
  {
    wfId: null,
    embedded: false,
    flowGroupId: null,
    flowGroupName: '',
    targetOrgId: null
  }
)

const emit = defineEmits<{
  (e: 'group-selected', group: FlowGroupItem | null): void
}>()

const {
  groupQuery,
  groupLoading,
  groupList,
  groupTotal,
  selectedGroup,
  staffQuery,
  staffLoading,
  staffList,
  staffTotal,
  staffSelectedIds,
  wfFilterOptions,
  virtualOrgOptions,
  groupDialogVisible,
  groupForm,
  staffDialogVisible,
  init,
  loadGroupData,
  onGroupRowClick,
  handleGroupSearch,
  handleGroupReset,
  handleGroupFilterChange,
  handleGroupPagination,
  handleStaffPagination,
  openGroupDialog,
  submitGroupForm,
  deleteGroupRow,
  stopGroupRow,
  startGroupRow,
  handleStaffSelectionChange,
  removeStaffRow,
  batchRemoveStaff,
  openStaffDialog,
  handleStaffAdded
} = useRuleGroup(props, {
  onGroupSelected: (group) => emit('group-selected', group)
})

/** 内嵌已绑定规则组：隐藏规则组表格，直接展示该组员工列表（旧 RuleGroupConfigPanel:11-16） */
const embeddedBound = computed(() => props.embedded && Boolean(props.flowGroupId))
/** 员工列表展示条件：选中规则组或内嵌已绑定 */
const showStaffTable = computed(() =>
  props.embedded ? Boolean(props.flowGroupId || selectedGroup.value) : Boolean(selectedGroup.value)
)
/** 员工弹窗所需规则组ID：选中规则组优先，否则取内嵌已绑定 */
const staffDialogGroupId = computed(() => selectedGroup.value?.groupId ?? props.flowGroupId ?? null)

init()
</script>

<template>
  <div class="rule-group-workspace">
    <!-- 内嵌已绑定规则组提示（旧 RuleGroupConfigPanel.vue:12） -->
    <div v-if="embeddedBound" class="embedded-group-tip">
      规则组：【{{ flowGroupName || '加载中...' }}】
    </div>

    <!-- 筛选栏（旧 Index.vue:6-22 流程类型 + 名称，仅独立模式） -->
    <OaSearchBar
      v-if="!embedded"
      :search-loading="groupLoading"
      @search="handleGroupSearch"
      @reset="handleGroupReset"
    >
      <el-form-item label="流程类型：">
        <el-select
          v-model="groupQuery.wfId"
          placeholder="请选择..."
          clearable
          class="query-select"
          @change="handleGroupFilterChange"
        >
          <el-option
            v-for="item in wfFilterOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="名称：">
        <el-input
          v-model="groupQuery.groupName"
          placeholder="规则组名称"
          clearable
          class="query-input"
          @keyup.enter="handleGroupSearch"
        >
          <template #prefix
            ><el-icon><Search /></el-icon
          ></template>
        </el-input>
      </el-form-item>
    </OaSearchBar>

    <!-- 规则组表格（旧 RuleGroupGrid.vue:23-38；内嵌已绑定规则组时隐藏） -->
    <OaTable
      v-if="!embeddedBound"
      :list="groupList"
      :total="groupTotal"
      :loading="groupLoading"
      :page-no="groupQuery.pageNo"
      :page-size="groupQuery.pageSize"
      row-key="groupId"
      @row-click="onGroupRowClick"
      @pagination-change="handleGroupPagination"
    >
      <template #toolbar-left>
        <el-button v-if="!embedded" type="primary" :icon="Plus" @click="openGroupDialog(null)">
          添加
        </el-button>
        <el-button :icon="Refresh" @click="loadGroupData">刷新</el-button>
      </template>
      <el-table-column prop="groupName" label="规则组名称" min-width="140" />
      <el-table-column prop="wfName" label="流程类型" min-width="130" />
      <el-table-column prop="targetOrgName" label="虚拟部门" min-width="140" />
      <el-table-column prop="staffCount" label="关联员工数" min-width="100" align="center" />
      <el-table-column label="状态" min-width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="Number(row.state) === 1 ? 'success' : 'info'">
            {{ getRuleGroupStateLabel(row.state) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="!embedded" label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="openGroupDialog(row)">编辑</el-button>
            <el-button link type="danger" @click="deleteGroupRow(row)">删除</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="stopGroupRow(row)"
            >
              停用
            </el-button>
            <el-button v-else link type="success" @click="startGroupRow(row)">启用</el-button>
            <el-button link type="primary" @click="onGroupRowClick(row)">查看员工</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 规则组员工表格（旧 Index.vue:31-38 + RuleGroupStaffGrid.vue） -->
    <OaTable
      v-if="showStaffTable"
      class="staff-table"
      :list="staffList"
      :total="staffTotal"
      :loading="staffLoading"
      :page-no="staffQuery.pageNo"
      :page-size="staffQuery.pageSize"
      row-key="staffId"
      @selection-change="handleStaffSelectionChange"
      @pagination-change="handleStaffPagination"
    >
      <template #toolbar-left>
        <el-button type="primary" :icon="Plus" @click="openStaffDialog">添加员工</el-button>
        <el-button
          type="danger"
          :icon="Delete"
          :disabled="!staffSelectedIds.length"
          @click="batchRemoveStaff"
        >
          批量移除
        </el-button>
      </template>
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="staffName" label="员工姓名" min-width="110" />
      <el-table-column prop="orgName" label="所属部门" min-width="140" />
      <el-table-column prop="stationName" label="岗位" min-width="120" />
      <el-table-column prop="dutyName" label="职务" min-width="120" />
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button link type="danger" @click="removeStaffRow(row)">移除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 规则组编辑弹窗（旧 RuleGroupEdit.vue + constants.js RULE_GROUP_FORM_FIELDS） -->
    <OaDialog
      v-model="groupDialogVisible"
      title="规则组编辑"
      width="560px"
      :append-to-body="false"
      @confirm="submitGroupForm"
    >
      <el-form label-width="110px" class="workspace-form">
        <el-form-item label="流程类型：" required>
          <el-select
            v-model="groupForm.wfId"
            placeholder="请选择流程类型..."
            clearable
            class="dialog-select"
          >
            <el-option
              v-for="item in wfFilterOptions.filter((o) => o.value !== '')"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="虚拟部门：" required>
          <el-select
            v-model="groupForm.targetOrgId"
            placeholder="请选择虚拟部门"
            clearable
            class="dialog-select"
          >
            <el-option
              v-for="item in virtualOrgOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="规则组名称：" required>
          <el-input v-model="groupForm.groupName" maxlength="50" placeholder="请输入规则组名称" />
        </el-form-item>
        <el-form-item label="规则组说明：">
          <el-input
            v-model="groupForm.groupDesc"
            type="textarea"
            :rows="4"
            maxlength="255"
            placeholder="规则组说明，选填"
          />
        </el-form-item>
        <el-form-item label="状态：">
          <el-select v-model="groupForm.state" class="dialog-select">
            <el-option :value="1" label="有效" />
            <el-option :value="0" label="停用" />
          </el-select>
        </el-form-item>
      </el-form>
    </OaDialog>

    <!-- 添加员工弹窗（旧 RuleGroupStaffEdit.vue 两种模式） -->
    <RuleGroupStaffDialog
      v-model="staffDialogVisible"
      :group-id="staffDialogGroupId"
      @added="handleStaffAdded"
    />
  </div>
</template>

<style scoped lang="scss">
.rule-group-workspace {
  :deep(.staff-table) {
    margin-top: 16px;
  }
}

.embedded-group-tip {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.query-input {
  width: 200px;
}

.query-select {
  width: 180px;
}

.dialog-select {
  width: 100%;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.workspace-form {
  padding-top: 12px;
}
</style>
