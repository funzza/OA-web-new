<script setup lang="ts">
/**
 * 员工编辑弹窗-流程规则组页签（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/flow/manage/ruleGroup/StaffRuleGroupTab.vue（加入/移除规则组）
 * 复用 T-0019 已交付的 @/api/flow/engineManage（/flowGroup/*、/wf/list），只读 import 不修改。
 */
import { onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addFlowGroupStaffApi,
  listFlowGroupByStaffIdApi,
  listWfInfoApi,
  pageFlowGroupApi,
  removeFlowGroupStaffApi,
  type FlowGroupItem,
  type WfInfoItem
} from '@/api/flow/engineManage'

const props = defineProps<{
  staffId: number | string
}>()

const loading = ref(false)
const staffRuleGroups = ref<FlowGroupItem[]>([])
const joinDialogVisible = ref(false)
const wfOptions = ref<Array<{ value: number | string; label: string }>>([])
const groupOptions = ref<Array<{ value: number | string; label: string }>>([])
const joinWfId = ref<number | string>('')
const joinGroupId = ref<number | string>('')

async function loadStaffRuleGroups() {
  if (!props.staffId) {
    staffRuleGroups.value = []
    return
  }
  loading.value = true
  try {
    const res = await listFlowGroupByStaffIdApi({ staffId: props.staffId })
    staffRuleGroups.value = Array.isArray(res) ? res : []
  } catch {
    staffRuleGroups.value = []
  } finally {
    loading.value = false
  }
}

async function openJoinDialog() {
  joinWfId.value = ''
  joinGroupId.value = ''
  groupOptions.value = []
  try {
    const res = await listWfInfoApi()
    wfOptions.value = (Array.isArray(res) ? res : []).map((item: WfInfoItem) => ({
      value: item.wfId ?? '',
      label: item.wfName ?? ''
    }))
  } catch {
    wfOptions.value = []
  }
  joinDialogVisible.value = true
}

/** 流程类型切换：按 wfId 拉取规则组（旧 onWfTypeChange:88-93，pageSize 9999） */
async function handleWfChange(wfId: number | string) {
  joinGroupId.value = ''
  groupOptions.value = []
  if (!wfId) {
    return
  }
  try {
    const res = await pageFlowGroupApi({ pageNo: 1, pageSize: 9999, wfId })
    groupOptions.value = (res.list || []).map((item) => ({
      value: item.groupId ?? '',
      label: item.groupName ?? ''
    }))
  } catch {
    groupOptions.value = []
  }
}

/** 加入规则组（旧 onJoinRuleGroupOk:94-108：两项必选） */
async function handleJoinConfirm() {
  if (!joinWfId.value) {
    ElMessage.warning('请选择流程类型')
    return
  }
  if (!joinGroupId.value) {
    ElMessage.warning('请选择规则组')
    return
  }
  try {
    await addFlowGroupStaffApi({ groupId: joinGroupId.value, staffIds: [props.staffId] })
    ElMessage.success('加入规则组成功')
    joinDialogVisible.value = false
    loadStaffRuleGroups()
  } catch {
    ElMessage.error('加入规则组失败，该员工可能在此流程类型下已有归属')
  }
}

/** 移除规则组（旧 onLeaveRuleGroup:110-117） */
async function handleLeave(row: FlowGroupItem) {
  try {
    await ElMessageBox.confirm(`确认将该员工从规则组「${row.groupName}」中移除？`, '移除确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await removeFlowGroupStaffApi({
      groupId: row.groupId ?? '',
      staffIds: [props.staffId]
    })
    ElMessage.success('移除成功')
    loadStaffRuleGroups()
  } catch {
    ElMessage.error('移除失败')
  }
}

onMounted(() => {
  loadStaffRuleGroups()
})

// 组件复用时 staffId 变化需重新拉取，避免残留上一员工的规则组归属
watch(() => props.staffId, loadStaffRuleGroups)
</script>

<template>
  <div v-loading="loading" class="staff-rule-group-tab">
    <div class="tab-toolbar">
      <el-button type="primary" size="small" @click="openJoinDialog">加入规则组</el-button>
    </div>

    <el-table :data="staffRuleGroups" border size="small">
      <el-table-column prop="groupName" label="规则组名称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="wfName" label="流程类型" min-width="140" show-overflow-tooltip />
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          {{ String(row.state) === '1' ? '启用' : '停用' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="danger" size="small" @click="handleLeave(row)">移除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <span class="empty-tip">该员工未归属任何规则组</span>
      </template>
    </el-table>

    <el-dialog v-model="joinDialogVisible" title="加入规则组" width="480px" append-to-body>
      <el-form label-width="90px">
        <el-form-item label="流程类型：">
          <el-select
            v-model="joinWfId"
            placeholder="请选择流程类型"
            class="full-width"
            @change="handleWfChange"
          >
            <el-option
              v-for="item in wfOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="规则组：">
          <el-select v-model="joinGroupId" placeholder="请选择规则组" class="full-width">
            <el-option
              v-for="item in groupOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="joinDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="handleJoinConfirm">确定</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.staff-rule-group-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tab-toolbar {
  display: flex;
  justify-content: flex-end;
}

.empty-tip {
  color: var(--muted);
  font-size: var(--font-size-small);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.full-width {
  width: 100%;
}
</style>
