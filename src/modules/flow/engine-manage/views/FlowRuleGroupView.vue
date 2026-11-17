<script setup lang="ts">
/**
 * 流程规则组主视图（/flow/manage/ruleGroup）
 * 对照旧前端：src/views/flow/manage/ruleGroup/Index.vue:1-95
 * - 规则组页签：流程类型筛选 + 名称搜索 + 规则组表格 + 选中提示 + 员工列表，
 *   由共用组件 RuleGroupWorkspace 承载（/flow/apply 内嵌同款）
 * - 虚拟部门页签：旧 VirtualOrgGrid.vue + VirtualOrgEdit.vue（旧前端孤儿组件，
 *   按任务卡"读旧 RuleGroupGrid.vue 确认旧组织方式后定稿"收敛至本独立页面；
 *   其状态与编排因 D18 单文件 400 行门禁由本视图承载，校验函数复用 useRuleGroup）
 */
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Plus, Refresh } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import RuleGroupWorkspace from '../components/RuleGroupWorkspace.vue'
import { validateVirtualOrgForm } from '../composables/useRuleGroup'
import { getRuleGroupStateLabel, normalizeEngineNumber } from '../composables/engineManagePure'
import {
  addVirtualOrgApi,
  deleteVirtualOrgApi,
  pageVirtualOrgApi,
  updateVirtualOrgApi,
  type FlowGroupItem,
  type VirtualOrgItem,
  type VirtualOrgSavePayload
} from '@/api/flow/engineManage'
import type { OrgTreeNode } from '@/api/sys/org'
import type { VirtualOrgFormModel } from '../types'

/** 选中规则组（旧 Index.vue selectedRuleGroup，驱动"选中规则组：【name】"提示） */
const selectedGroup = ref<FlowGroupItem | null>(null)
/** 页签：规则组 / 虚拟部门 */
const activeTab = ref('group')

function handleGroupSelected(group: FlowGroupItem | null) {
  selectedGroup.value = group
}

// ===================== 虚拟部门页签（旧 VirtualOrgGrid.vue） =====================

const virtualOrgQuery = ref({ pageNo: 1, pageSize: 10 })
const virtualOrgLoading = ref(false)
const virtualOrgList = ref<VirtualOrgItem[]>([])
const virtualOrgTotal = ref(0)
const virtualOrgDialogVisible = ref(false)
const virtualOrgPickerVisible = ref(false)
const virtualOrgUpOrgName = ref('')
const virtualOrgForm = ref<VirtualOrgFormModel>({
  fullName: '',
  orgCode: '',
  upOrgId: undefined,
  orgType: 3,
  isVirtual: 1,
  state: 1
})

async function loadVirtualOrgData() {
  virtualOrgLoading.value = true
  try {
    // 旧 VirtualOrgGrid paramData：pageNo/pageSize/isVirtual
    const res = await pageVirtualOrgApi({
      pageNo: virtualOrgQuery.value.pageNo,
      pageSize: virtualOrgQuery.value.pageSize,
      isVirtual: 1
    })
    virtualOrgList.value = res.list || []
    virtualOrgTotal.value = res.total || 0
  } finally {
    virtualOrgLoading.value = false
  }
}

function resetVirtualOrgForm() {
  virtualOrgForm.value = {
    fullName: '',
    orgCode: '',
    upOrgId: undefined,
    orgType: 3,
    isVirtual: 1,
    state: 1
  }
  virtualOrgUpOrgName.value = ''
}

function openVirtualOrgDialog(row: VirtualOrgItem | null) {
  if (row) {
    virtualOrgForm.value = {
      orgId: row.orgId,
      fullName: row.fullName || '',
      orgCode: row.orgCode || '',
      upOrgId: row.upOrgId ?? undefined,
      orgType: 3,
      isVirtual: 1,
      state: normalizeEngineNumber(row.state, 1)
    }
    virtualOrgUpOrgName.value = row.upOrgFullName || ''
  } else {
    resetVirtualOrgForm()
  }
  virtualOrgDialogVisible.value = true
}

/** 构建虚拟部门保存入参（旧 VirtualOrgEdit onOk：orgType=3、isVirtual=1 固定值） */
function buildVirtualOrgPayload(form: VirtualOrgFormModel): VirtualOrgSavePayload {
  const payload: VirtualOrgSavePayload = {
    fullName: String(form.fullName ?? '').trim(),
    orgCode: String(form.orgCode ?? '').trim(),
    upOrgId: form.upOrgId ?? undefined,
    orgType: form.orgType ?? 3,
    isVirtual: form.isVirtual ?? 1,
    state: form.state ?? 1
  }
  if (form.orgId) payload.orgId = form.orgId
  return payload
}

async function submitVirtualOrgForm() {
  const error = validateVirtualOrgForm(virtualOrgForm.value)
  if (error) {
    ElMessage.warning(error)
    return
  }
  const payload = buildVirtualOrgPayload(virtualOrgForm.value)
  if (payload.orgId) {
    await updateVirtualOrgApi(payload)
    ElMessage.success('修改成功！')
  } else {
    await addVirtualOrgApi(payload)
    ElMessage.success('添加成功！')
  }
  virtualOrgDialogVisible.value = false
  loadVirtualOrgData()
}

async function deleteVirtualOrgRow(row: VirtualOrgItem) {
  try {
    await ElMessageBox.confirm(
      '您确认删除虚拟部门【' + (row.fullName || '未知') + '】吗？',
      '提示',
      {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      }
    )
  } catch {
    return
  }
  await deleteVirtualOrgApi((row.orgId ?? '') as number | string)
  ElMessage.success('删除成功！')
  loadVirtualOrgData()
}

function onUpOrgSelected(node: OrgTreeNode) {
  virtualOrgForm.value.upOrgId = node.orgId
  virtualOrgUpOrgName.value = node.fullName || node.shortName || node.displayName || ''
  virtualOrgPickerVisible.value = false
}

function clearUpOrg() {
  virtualOrgForm.value.upOrgId = undefined
  virtualOrgUpOrgName.value = ''
}

function handleVirtualOrgPagination(params: { pageNo: number; pageSize: number }) {
  virtualOrgQuery.value.pageNo = params.pageNo
  virtualOrgQuery.value.pageSize = params.pageSize
  loadVirtualOrgData()
}

// 旧 VirtualOrgGrid.vue created → loadData：进入页面即加载虚拟部门分页
onMounted(() => {
  loadVirtualOrgData()
})
</script>

<template>
  <div class="flow-rule-group-view">
    <el-tabs v-model="activeTab" class="rule-group-tabs">
      <!-- 规则组页签：筛选 + 规则组表格 + 员工列表 -->
      <el-tab-pane label="规则组" name="group">
        <!-- 选中规则组提示（旧 Index.vue:31-38） -->
        <div v-if="selectedGroup && selectedGroup.groupId" class="selected-group-tip">
          选中规则组：【{{ selectedGroup.groupName || '未知' }}】
        </div>
        <RuleGroupWorkspace @group-selected="handleGroupSelected" />
      </el-tab-pane>

      <!-- 虚拟部门页签 -->
      <el-tab-pane label="虚拟部门" name="virtualOrg">
        <div class="virtual-org-pane">
          <OaTable
            :list="virtualOrgList"
            :total="virtualOrgTotal"
            :loading="virtualOrgLoading"
            :page-no="virtualOrgQuery.pageNo"
            :page-size="virtualOrgQuery.pageSize"
            row-key="orgId"
            @pagination-change="handleVirtualOrgPagination"
          >
            <template #toolbar-left>
              <el-button type="primary" :icon="Plus" @click="openVirtualOrgDialog(null)"
                >添加</el-button
              >
              <el-button :icon="Refresh" @click="loadVirtualOrgData">刷新</el-button>
            </template>
            <el-table-column prop="fullName" label="部门名称" min-width="160" />
            <el-table-column prop="orgCode" label="部门编码" min-width="140" />
            <el-table-column prop="upOrgFullName" label="上级部门" min-width="160" />
            <el-table-column label="状态" min-width="80" align="center">
              <template #default="{ row }">
                <el-tag :type="Number(row.state) === 1 ? 'success' : 'info'">
                  {{ getRuleGroupStateLabel(row.state) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <div class="row-actions">
                  <el-button link type="primary" @click="openVirtualOrgDialog(row)">编辑</el-button>
                  <el-button link type="danger" @click="deleteVirtualOrgRow(row)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </OaTable>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 虚拟部门编辑弹窗（旧 VirtualOrgEdit.vue + constants.js VIRTUAL_ORG_FORM_FIELDS） -->
    <OaDialog
      v-model="virtualOrgDialogVisible"
      title="虚拟部门编辑"
      width="560px"
      @confirm="submitVirtualOrgForm"
    >
      <el-form label-width="110px" class="virtual-org-form">
        <el-form-item label="部门名称：" required>
          <el-input v-model="virtualOrgForm.fullName" maxlength="50" placeholder="请输入部门名称" />
        </el-form-item>
        <el-form-item label="部门编码：" required>
          <el-input v-model="virtualOrgForm.orgCode" maxlength="20" placeholder="请输入部门编码" />
        </el-form-item>
        <el-form-item label="上级部门：">
          <div class="org-picker-input">
            <el-input v-model="virtualOrgUpOrgName" readonly placeholder="请选择上级部门（选填）" />
            <el-button type="primary" @click="virtualOrgPickerVisible = true"
              >选择上级部门</el-button
            >
            <el-button v-if="virtualOrgForm.upOrgId" :icon="Delete" @click="clearUpOrg">
              取消
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="状态：">
          <el-select v-model="virtualOrgForm.state" class="dialog-select">
            <el-option :value="1" label="有效" />
            <el-option :value="0" label="无效" />
          </el-select>
        </el-form-item>
      </el-form>
    </OaDialog>

    <!-- 上级部门选择弹窗（旧 VirtualOrgEdit.vue:36 OrgTree 选部门，排除虚拟部门） -->
    <OaOrgSelectDialog
      v-model="virtualOrgPickerVisible"
      title="选择上级部门"
      :exclude-virtual="true"
      @confirm="onUpOrgSelected"
    />
  </div>
</template>

<style scoped lang="scss">
.rule-group-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 16px;
  }
}

.selected-group-tip {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.virtual-org-form {
  padding-top: 12px;
}

.org-picker-input {
  display: flex;
  width: 100%;
  gap: 8px;
}

.dialog-select {
  width: 100%;
}
</style>
