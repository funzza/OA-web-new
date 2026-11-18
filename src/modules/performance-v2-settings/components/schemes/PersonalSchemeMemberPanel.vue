<template>
  <div class="member-panel">
    <h4 class="section-title">
      关联员工
      <span class="member-period-hint">成员按所选考核周期的当前绑定展示</span>
    </h4>

    <!-- 成员读取被拒绝（业务身份拒绝，旧 :64-70） -->
    <el-result
      v-if="membersDenied"
      icon="warning"
      title="无查看权限"
      sub-title="您没有查看该方案关联员工的权限"
    ></el-result>

    <!-- 成员读取失败（可重试行内态，旧 :73-81） -->
    <el-alert
      v-else-if="membersError"
      :title="membersError"
      type="error"
      :closable="false"
      show-icon
    >
      <el-button size="small" @click="loadMembers">重试</el-button>
    </el-alert>

    <!-- 成员加载中（旧 :84） -->
    <div
      v-else-if="membersLoading"
      v-loading="true"
      class="members-state"
      element-loading-text="加载关联员工..."
    ></div>

    <!-- 显式空成员（旧 :87-91） -->
    <el-empty
      v-else-if="members.length === 0"
      description="当前考核周期内暂无关联员工"
      :image-size="60"
    ></el-empty>

    <!-- 成员表（旧 :94-125） -->
    <template v-else>
      <el-table :data="members" border size="small" @selection-change="handleMemberSelectionChange">
        <el-table-column
          v-if="canTransferStaff && !isHistoricalVersion"
          type="selection"
          width="42"
          :selectable="memberSelectable"
        ></el-table-column>
        <el-table-column label="员工姓名" min-width="120">
          <template #default="{ row }">
            <span v-if="!row.nameUnresolved">{{ row.staffName }}</span>
            <el-tag v-else size="small" type="info">未解析姓名</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="orgDisplay" label="所属部门" min-width="120"></el-table-column>
        <el-table-column prop="statusText" label="配置状态" width="90"></el-table-column>
      </el-table>
      <div v-if="canTransferStaff && !isHistoricalVersion" class="member-actions">
        <span class="member-selection-info">已选 {{ memberSelection.length }} 人</span>
        <el-button
          type="primary"
          size="small"
          :disabled="memberSelection.length === 0"
          @click="transferVisible = true"
        >
          转移到其他方案
        </el-button>
      </div>
    </template>

    <!-- 逐人转移弹窗（旧 :165-288 → PersonalSchemeTransferDialog） -->
    <PersonalSchemeTransferDialog
      v-model:visible="transferVisible"
      :scheme-id="schemeId"
      :scheme-name="schemeName"
      :period="period"
      :selection="memberSelection"
      @transferred="refreshMembershipAfterCommand"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 个人方案关联员工面板（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemeDetail.vue` :58-125
 * 的成员投影区块与 :430-462 的成员读取（只读参照基准 commit 76d3468）拆出：
 * 一次批量投影读（GET /schemes/personal/{schemeId}/members），严禁逐员工
 * member/detail 请求（旧 :353-356 注释）。行映射复用共享模型
 * models/scheme-membership-model.ts（mapMemberRows），逐人转移弹窗拆入
 * PersonalSchemeTransferDialog.vue。
 *
 * 权限（旧 :405-409 created）：转移写命令重入员工配置聚合，其授权为员工
 * 配置保存权限 perf:empcfg:save，与本页方案读写授权（perf:scheme:*）分开
 * 判定。
 */
import { onMounted, ref, watch } from 'vue'
import { listPersonalSchemeMembers } from '@/api/performance-v2-settings'
import type { PeriodRef } from '@/api/performance-v2-settings'
import { usePermission } from '@/core/permission'
import { isPermissionError, normalizeWriteError } from '@/modules/performance-shared'
import { mapMemberRows } from '../../models/scheme-membership-model'
import type { MemberRow } from '../../models/scheme-membership-model'
import PersonalSchemeTransferDialog from './PersonalSchemeTransferDialog.vue'

const props = defineProps<{
  /** 方案根 id（列表行 schemeId；抽屉关闭动画期间可为 null，不发起读取） */
  schemeId: string | number | null
  /** 方案名（转移弹窗确认文案） */
  schemeName?: string
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
  /** 历史版本只读态（历史版本禁止选择与转移，旧 :102/:116） */
  isHistoricalVersion: boolean
}>()

const emit = defineEmits<{
  /** 成员变化后上抛（旧 :579-585 refreshMembershipAfterCommand 的 $emit('refresh')） */
  (e: 'refresh'): void
}>()

/** 转移命令授权 = 员工配置保存权限（旧 :409 checkCurrActionAuthed('perf:empcfg:save')） */
const { hasPermission } = usePermission()
const canTransferStaff = hasPermission('perf:empcfg:save')

const members = ref<MemberRow[]>([])
const membersLoading = ref(false)
const membersError = ref<string | null>(null)
const membersDenied = ref(false)
const memberSelection = ref<MemberRow[]>([])
const transferVisible = ref(false)
/** 单调请求序号，防止上一方案/周期的迟到成员响应覆盖当前展示 */
let loadSeq = 0

/**
 * 成员读取（旧 :430-455 loadMembers）：周期双键缺失直接不发；权限拒绝转入
 * 显式无权限态；其余失败保留可重试行内态（后端 message 已由拦截器提示一次）。
 */
function loadMembers(): void {
  if (props.schemeId === null || props.schemeId === undefined || props.schemeId === '') return
  if (!props.period || !props.period.periodType || !props.period.periodKey) return
  const seq = ++loadSeq
  membersLoading.value = true
  membersError.value = null
  membersDenied.value = false
  listPersonalSchemeMembers(props.schemeId, {
    periodType: props.period.periodType,
    periodKey: props.period.periodKey
  }).then(
    function (data) {
      if (seq !== loadSeq) return
      members.value = mapMemberRows(data.items)
      membersLoading.value = false
      memberSelection.value = []
    },
    function (error: unknown) {
      if (seq !== loadSeq) return
      membersLoading.value = false
      memberSelection.value = []
      if (isPermissionError(normalizeWriteError(error))) {
        membersDenied.value = true
        return
      }
      membersError.value = '关联员工加载失败，请重试'
    }
  )
}

watch(
  [() => props.schemeId, () => props.period?.periodType, () => props.period?.periodKey],
  function () {
    loadMembers()
  }
)

/** 勾选变化（旧 :456-458） */
function handleMemberSelectionChange(selection: MemberRow[]): void {
  memberSelection.value = selection || []
}

/** 无并发标识（version 非数字）的行不可选——不可安全转移（旧 :459-462） */
function memberSelectable(row: MemberRow): boolean {
  return typeof row.version === 'number'
}

/** 命令后的成员刷新（旧 :579-585 refreshMembershipAfterCommand）：一次批量
 * 投影读 + 上抛父层列表 associatedCount 刷新，绝不逐行请求。 */
function refreshMembershipAfterCommand(): void {
  loadMembers()
  emit('refresh')
}

onMounted(function () {
  // 等价旧 created :410-411 的 loadMembers（详情读取归抽屉组件）
  loadMembers()
})
</script>

<style scoped>
.section-title {
  margin-top: 16px;
}

.member-period-hint {
  margin-left: 8px;
  color: var(--muted);
  font-size: var(--font-size-mini);
  font-weight: normal;
}

.members-state {
  min-height: 120px;
}

.member-actions {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.member-selection-info {
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
}
</style>
