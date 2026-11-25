/**
 * 流程应用（/flow/apply）状态与业务逻辑 composable
 * 文件职责：环节调度规则面板状态，以及流程应用编辑弹窗的两个子状态机（流程模板选择器、规则组模式）；
 * 表单校验/载荷构造与通用下拉加载抽离至 procAppPure.ts 并在此重导出。
 *
 * LI-080 修复：
 * 1. 所有加载在选中缺省时直接早退不加锁，弹窗加载使用组件实例内 loading ref + try/finally 释放。
 * 2. 统一使用 ElMessage.warning 替代未定义通知方法。
 * 3. 流程分类空选项一律 null，选择器模式 state:1 用组件局部查询状态传入。
 */
import { computed, reactive, ref, watch, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { StaffItem } from '@/api/staff'
import {
  addFlowGroupApi,
  addFlowGroupStaffApi,
  addFlowGroupStaffByConditionApi,
  deleteTacheRuleApi,
  disableTacheRuleApi,
  enableTacheRuleApi,
  getFlowGroupApi,
  pageTacheRuleApi,
  updateFlowGroupApi,
  type FlowGroupSavePayload,
  type ProcAppItem,
  type ProcModItem,
  type StationItem,
  type TacheRuleItem,
  type TacheRulePageParams,
  type VirtualOrgItem,
  type WfInfoItem
} from '@/api/flow/engineManage'
import { normalizeEngineNumber } from './engineManagePure'
import {
  buildProcAppPayload,
  createProcModSelectorQuery,
  loadProcModCandidates,
  loadStationOptions,
  loadVirtualOrgOptions,
  saveProcApp,
  validateProcAppForm,
  type ProcAppEditFormModel
} from './procAppPure'

export {
  buildProcAppPayload,
  createProcModSelectorQuery,
  loadProcModCandidates,
  loadStationOptions,
  loadVirtualOrgOptions,
  saveProcApp,
  validateProcAppForm,
  type ProcAppEditFormModel
}

const confirmOptions = {
  type: 'warning' as const,
  confirmButtonText: '确定',
  cancelButtonText: '取消'
}

async function confirmAction(message: string): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, '提示', confirmOptions)
    return true
  } catch {
    return false
  }
}

// ===================== 流程模板选择器（ProcAppEditDialog 子状态机） =====================

/** 流程模板选择弹窗 */
export function useProcAppModPicker(form: ProcAppEditFormModel) {
  const visible = ref(false)
  /** 选择器查询参数（LI-080 修复③：state:1 为组件局部状态，严禁污染模块级常量） */
  const query = reactive(createProcModSelectorQuery())
  const list = ref<ProcModItem[]>([])
  const total = ref(0)
  const loading = ref(false)

  async function load() {
    loading.value = true
    try {
      const res = await loadProcModCandidates(query)
      list.value = res.list
      total.value = res.total
    } finally {
      loading.value = false
    }
  }

  function open() {
    query.pageNo = 1
    visible.value = true
    load()
  }

  function handlePagination(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    load()
  }

  /** 选中一行流程模板回填 */
  function handleRowClick(row: unknown) {
    const mod = row as ProcModItem
    form.modId = mod.modId
    form.modName = mod.modName ?? ''
    form.procModId = mod.modId ?? ''
    form.procModName = mod.modName ?? ''
    visible.value = false
  }

  return { visible, query, list, total, loading, open, load, handlePagination, handleRowClick }
}

// ===================== 规则组模式（ProcAppEditDialog 子状态机） =====================

/** 按条件待添加的部门/岗位 */
export interface PendingRuleGroupCondition {
  orgId: number | string
  orgName: string
  stationId?: number | string
}

/** 解析后的规则组信息（供父级写入流程应用保存体） */
export interface ResolvedRuleGroup {
  groupId: number | string
  groupName: string
  orgId: number | string
}

/**
 * 规则组模式状态与保存逻辑
 * 先建/改规则组并关联员工，再由父级把规则组信息写入流程应用表单并保存；
 * 字段对齐 src/views/flow/manage/ruleGroup/RuleGroupInlineForm.vue 与 RuleGroupStaffEdit.vue。
 */
export function useProcAppRuleGroup() {
  /** 规则组基础信息表单（旧 RuleGroupInlineForm.vue 字段） */
  const ruleGroupForm = reactive({
    groupName: '',
    groupDesc: '',
    targetOrgId: undefined as number | string | undefined,
    state: 1
  })
  /** 新建模式：规则组基础信息是否已确认（名称 + 虚拟部门齐备，旧 :162 ruleGroupCreated） */
  const ruleGroupReady = computed(
    () => Boolean(ruleGroupForm.groupName.trim()) && Boolean(ruleGroupForm.targetOrgId)
  )
  /** 编辑模式：已有规则组 ID */
  const existingGroupId = ref<number | string | undefined>(undefined)
  /** 编辑模式：已有规则组详情是否仍在加载 */
  const ruleGroupLoading = ref(false)
  /** 待添加到规则组的员工（新建规则组时本地暂存，旧 RuleGroupStaffEdit.vue:339-345） */
  const pendingStaff = ref<StaffItem[]>([])
  /** 按条件待添加的部门/岗位 */
  const pendingConditions = ref<PendingRuleGroupCondition[]>([])
  /** 按条件添加的临时选择 */
  const conditionOrg = reactive({
    orgId: undefined as number | string | undefined,
    orgName: '',
    stationId: undefined as number | string | undefined
  })
  const virtualOrgOptions = ref<VirtualOrgItem[]>([])
  const stationOptions = ref<StationItem[]>([])

  /** 加载虚拟部门与岗位下拉 */
  async function loadOptions() {
    try {
      const [orgs, stations] = await Promise.all([loadVirtualOrgOptions(), loadStationOptions()])
      virtualOrgOptions.value = orgs
      stationOptions.value = stations
    } catch {
      virtualOrgOptions.value = []
      stationOptions.value = []
    }
  }

  /** 编辑模式：加载已有规则组详情回填 */
  async function loadExistingRuleGroup(groupId: number | string) {
    ruleGroupLoading.value = true
    try {
      const data = await getFlowGroupApi(groupId)
      ruleGroupForm.groupName = data.groupName ?? ''
      ruleGroupForm.groupDesc = data.groupDesc ?? ''
      ruleGroupForm.targetOrgId = data.targetOrgId
      ruleGroupForm.state = normalizeEngineNumber(data.state, 1)
    } catch {
      ElMessage.warning('加载规则组数据失败')
    } finally {
      ruleGroupLoading.value = false
    }
  }

  /** 按条件添加：机构与岗位任一必填 */
  function handleConditionAdd() {
    if (!conditionOrg.orgId && !conditionOrg.stationId) {
      ElMessage.warning('请选择机构或岗位')
      return
    }
    pendingConditions.value.push({
      orgId: conditionOrg.orgId ?? '',
      orgName: conditionOrg.orgName,
      stationId: conditionOrg.stationId
    })
    conditionOrg.orgId = undefined
    conditionOrg.orgName = ''
    conditionOrg.stationId = undefined
  }

  /** 重置规则组模式状态（弹窗打开/关闭时调用） */
  function reset() {
    Object.assign(ruleGroupForm, { groupName: '', groupDesc: '', targetOrgId: undefined, state: 1 })
    existingGroupId.value = undefined
    ruleGroupLoading.value = false
    pendingStaff.value = []
    pendingConditions.value = []
    conditionOrg.orgId = undefined
    conditionOrg.orgName = ''
    conditionOrg.stationId = undefined
  }

  /** 初始化：重置后按需加载已有规则组详情（编辑模式） */
  async function init(groupId: number | string | null) {
    reset()
    if (groupId) {
      existingGroupId.value = groupId
      await loadExistingRuleGroup(groupId)
    }
  }

  /**
   * 先建/改规则组并关联员工，返回规则组信息
   * 关联员工顺序执行，避免并行竞争。
   */
  async function resolveGroup(wfId: number | string): Promise<ResolvedRuleGroup> {
    let groupId = existingGroupId.value
    let orgId: number | string = 0
    if (groupId) {
      // 已有规则组：先更新基础信息
      await updateFlowGroupApi({
        ...ruleGroupForm,
        groupId,
        wfId
      } as FlowGroupSavePayload)
      orgId = ruleGroupForm.targetOrgId ?? 0
    } else {
      // 新建规则组
      const created = await addFlowGroupApi({
        ...ruleGroupForm,
        wfId
      } as FlowGroupSavePayload)
      groupId = created?.groupId
      if (!groupId) {
        throw new Error('规则组创建失败')
      }
      orgId = created?.targetOrgId ?? ruleGroupForm.targetOrgId ?? 0
      if (!orgId) {
        throw new Error('规则组虚拟部门信息缺失')
      }
    }

    for (const staff of pendingStaff.value) {
      await addFlowGroupStaffApi({ groupId, staffIds: [staff.staffId] })
    }
    for (const condition of pendingConditions.value) {
      await addFlowGroupStaffByConditionApi({
        groupId,
        orgId: condition.orgId || undefined,
        stationId: condition.stationId || undefined
      })
    }

    return { groupId, groupName: ruleGroupForm.groupName, orgId }
  }

  return {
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
  }
}

// ===================== 环节调度规则面板 =====================

/** 环节调度规则分页参数（Lead 已核实契约：{pageNo,pageSize,appId,wfId}，后端强制 appId） */
const initialRuleQuery: TacheRulePageParams = {
  pageNo: 1,
  pageSize: 10,
  wfId: undefined,
  appId: undefined
}

/** 环节调度规则面板（旧 ProcScheduGrid.vue） */
export function useProcScheduPanel(
  selectedFlow: Ref<WfInfoItem | null>,
  selectedProcApp: Ref<ProcAppItem | null>
) {
  const query = reactive<TacheRulePageParams>({ ...initialRuleQuery })
  const loading = ref(false)
  const ruleList = ref<TacheRuleItem[]>([])
  const total = ref(0)

  /**
   * 加载环节调度规则分页列表
   * LI-080 修复①：选中缺省时直接早退、根本不加锁。旧 ProcScheduEdit.vue:311-329 的模块级
   * context.lock 在此分支提前 return 不释放 → 永久死锁，本实现已移除该模式。
   */
  async function loadRuleData() {
    if (!selectedProcApp.value || !selectedProcApp.value.seqId) {
      ruleList.value = []
      total.value = 0
      return
    }
    loading.value = true
    try {
      const res = await pageTacheRuleApi({
        pageNo: query.pageNo,
        pageSize: query.pageSize,
        appId: selectedProcApp.value.seqId,
        wfId: selectedFlow.value?.wfId
      })
      ruleList.value = res.list || []
      total.value = res.total || 0
    } finally {
      loading.value = false
    }
  }

  // 旧 ProcScheduGrid.vue:159-165 watch selectedProcMod：切换模板应用即重载
  watch(
    [selectedProcApp, selectedFlow],
    () => {
      query.pageNo = 1
      loadRuleData()
    },
    { immediate: true }
  )

  /** 分页事件 */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadRuleData()
  }

  /** 单行删除 */
  async function handleDelete(rule: TacheRuleItem) {
    if (!(await confirmAction(`您确认移除【${rule.tacheName}】环节调度规则吗？`))) {
      return
    }
    await deleteTacheRuleApi(rule.ruleId ?? '')
    ElMessage.success('移除成功！')
    loadRuleData()
  }

  /** 单行启用/停用 */
  async function handleToggleState(rule: TacheRuleItem) {
    const isEnabled = Number(rule.state) === 1
    const actionText = isEnabled ? '停用' : '启用'
    if (!(await confirmAction(`您确定${actionText}【${rule.tacheName}】环节调度规则吗？`))) {
      return
    }
    if (isEnabled) {
      await disableTacheRuleApi(rule.ruleId ?? '')
      ElMessage.success('已停用！')
    } else {
      await enableTacheRuleApi(rule.ruleId ?? '')
      ElMessage.success('已启用！')
    }
    loadRuleData()
  }

  return {
    query,
    loading,
    ruleList,
    total,
    loadRuleData,
    handlePaginationChange,
    handleDelete,
    handleToggleState
  }
}
