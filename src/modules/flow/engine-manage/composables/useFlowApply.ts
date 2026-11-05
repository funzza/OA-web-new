/**
 * 流程应用（/flow/apply）状态与业务逻辑 composable
 * 对照旧前端：
 * - src/views/flow/manage/apply/FlowGrid.vue:124-281（左侧流程列表：查询/重置/选中）
 * - src/views/flow/manage/apply/ProcAppGrid.vue:65-367（流程模板应用分页与增删改启停）
 * - src/views/flow/manage/apply/ProcAppEdit.vue:302-464（保存入参、路由方式校验与规则组联动）
 * - src/views/flow/manage/apply/ProcScheduGrid.vue:61-275（环节调度规则分页与增删改启停）
 * - src/store/modules/flow/manage/apply/index.js:22-90（接口动作与参数名）
 *
 * 文件职责：纯函数（校验/保存入参）、通用下拉加载、环节调度规则面板状态，
 * 以及流程应用编辑弹窗的两个子状态机（流程模板选择器、规则组模式）。
 * 左侧流程列表状态见 FlowApplyView.vue，流程模板应用面板状态见 ProcAppPanel.vue。
 *
 * LI-080 修复（审查重点）：
 * 1. 旧 ProcScheduEdit.vue:84-86 定义模块级 context.lock，:311-329 loadData 在
 *    selectedFlow/selectedProcMod 缺省时提前 return 却不释放锁 → 再次打开弹窗被锁死，
 *    环节下拉永久加载不出。本模块所有加载在选中缺省时直接早退（根本不加锁），
 *    弹窗数据加载使用组件实例内 loading ref + try/finally 释放（见 ProcScheduPanel.vue）。
 * 2. 旧 ProcScheduEdit.vue:376 调用未定义的 this.notification.warn 会抛错；
 *    本模块统一使用 ElMessage.warning。
 * 3. 旧 FlowGrid.vue:22 流程分类空选项绑定字符串 'null'（污染查询参数）；
 *    本模块空选项一律 null，选择器模式 state:1 用组件局部查询状态传入。
 */
import { computed, reactive, ref, watch, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { StaffItem } from '@/api/staff'
import {
  addFlowGroupApi,
  addFlowGroupStaffApi,
  addFlowGroupStaffByConditionApi,
  addProcAppApi,
  deleteTacheRuleApi,
  disableTacheRuleApi,
  enableTacheRuleApi,
  getFlowGroupApi,
  pageProcModApi,
  pageStationApi,
  pageTacheRuleApi,
  pageVirtualOrgApi,
  updateFlowGroupApi,
  updateProcAppApi,
  type FlowGroupItem,
  type FlowGroupSavePayload,
  type ProcAppItem,
  type ProcAppSavePayload,
  type ProcModItem,
  type ProcModPageParams,
  type StationItem,
  type TacheRuleItem,
  type TacheRulePageParams,
  type VirtualOrgItem,
  type WfInfoItem
} from '@/api/flow/engineManage'
import type { ProcAppFormModel } from '../types'

/** 确认弹窗统一配置（对齐旧 msg.confirm 警告样式） */
const confirmOptions = {
  type: 'warning' as const,
  confirmButtonText: '确定',
  cancelButtonText: '取消'
}

/** 统一确认弹窗：用户取消时返回 false（对齐旧 msg.confirm 回调语义） */
async function confirmAction(message: string): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, '提示', confirmOptions)
    return true
  } catch {
    return false
  }
}

// ===================== 流程应用表单校验与保存入参 =====================

/** 流程应用编辑弹窗表单模型（共享 ProcAppFormModel + 规则组模式联动标记） */
export interface ProcAppEditFormModel extends ProcAppFormModel {
  /** 规则组模式：新建时规则组基础信息是否已确认（旧 ProcAppEdit.vue:321 ruleGroupCreated） */
  ruleGroupReady?: boolean
  /** 规则组模式：编辑回填时已有规则组详情是否仍在加载（旧 :325-328） */
  ruleGroupLoading?: boolean
}

/**
 * 流程应用表单校验（对齐旧 ProcAppEdit.vue:302-342 onOk 校验分支）
 * @param form 流程应用表单模型
 * @returns 校验信息，空字符串表示通过
 */
export function validateProcAppForm(form: ProcAppEditFormModel): string {
  if (!form.modId && !form.procModId) {
    return '请选择流程模板！'
  }
  if (form.routingMode === 'org' && !form.orgId) {
    return '请选择处理机构'
  }
  if (form.routingMode === 'ruleGroup') {
    if (form.ruleGroupLoading) {
      return '规则组数据加载中，请稍候再试'
    }
    if (!form.ruleGroupReady && !form.flowGroupId) {
      return '请先配置规则组'
    }
  }
  return ''
}

/**
 * 构建流程应用保存入参（对齐旧 ProcAppEdit.vue:331-364）
 * 保存体：seqId/modId/wfId/orgId/orgName/flowGroupId/flowGroupName/appDesc/state（不含 routingMode）；
 * 默认模式 orgId=0、orgName=''（旧 :312-314），非规则组模式不下发 flowGroupId/flowGroupName。
 */
export function buildProcAppPayload(form: ProcAppEditFormModel): ProcAppSavePayload {
  const payload: ProcAppSavePayload = {
    modId: form.modId ?? form.procModId,
    wfId: form.wfId,
    orgId: 0,
    orgName: '',
    appDesc: form.appDesc,
    state: form.state
  }
  if (form.seqId) {
    payload.seqId = form.seqId
  }
  if (form.routingMode === 'org') {
    payload.orgId = form.orgId
    payload.orgName = form.orgName ?? ''
  } else if (form.routingMode === 'ruleGroup') {
    payload.flowGroupId = form.flowGroupId
    payload.flowGroupName = form.flowGroupName
    // 规则组模式 orgId 取规则组虚拟部门（后端 add/update 也会用 targetOrgId 覆盖 orgId）
    payload.orgId = form.orgId ?? 0
    payload.orgName = form.orgName ?? ''
  }
  return payload
}

// ===================== 通用下拉数据加载 =====================

/** 保存流程应用（无 seqId 走新增，有 seqId 走修改；对齐旧 ProcAppEdit.vue:368-380） */
export async function saveProcApp(payload: ProcAppSavePayload): Promise<void> {
  if (payload.seqId) {
    await updateProcAppApi(payload)
    ElMessage.success('修改成功！')
  } else {
    await addProcAppApi(payload)
    ElMessage.success('添加成功！')
  }
}

/** 流程模板选择器初始查询参数（LI-080 修复③：选择器模式 state:1 用局部状态传入，严禁改模块级常量） */
export function createProcModSelectorQuery(): ProcModPageParams {
  return { pageNo: 1, pageSize: 10, modName: '', state: 1, entId: '', deleteMark: 0 }
}

/** 分页加载流程模板候选（选择流程模板弹窗，对齐旧 ProcModGrid 选择器模式） */
export async function loadProcModCandidates(
  query: ProcModPageParams
): Promise<{ list: ProcModItem[]; total: number }> {
  const res = await pageProcModApi(query)
  return { list: res.list || [], total: res.total || 0 }
}

/** 加载岗位下拉选项（旧 ProcScheduEdit.vue:336-343 listAllStation 参数原样承接） */
export async function loadStationOptions(): Promise<StationItem[]> {
  const res = await pageStationApi({ pageNo: 1, pageSize: 999999, deleteMark: 0, state: 1 })
  return res.list || []
}

/** 加载虚拟部门下拉选项（旧 flowRuleGroup.js:63-67 virtualOrg.listAll 参数原样承接） */
export async function loadVirtualOrgOptions(): Promise<VirtualOrgItem[]> {
  const res = await pageVirtualOrgApi({ pageNo: 1, pageSize: 9999, isVirtual: 1 })
  return res.list || []
}

// ===================== 流程模板选择器（ProcAppEditDialog 子状态机） =====================

/** 流程模板选择弹窗（旧 ProcAppEdit.vue:678-694 onModInputSelect/onModRowClick） */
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

  /** 选中一行流程模板回填（旧 :683-694 onModRowClick） */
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

/** 按条件待添加的部门/岗位（旧 RuleGroupStaffEdit.vue:376-382） */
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
 * 规则组模式状态与保存逻辑（旧 ProcAppEdit.vue:36-47, 289-300, 432-560）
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
  /** 编辑模式：已有规则组 ID（旧 :126 existingGroupId） */
  const existingGroupId = ref<number | string | undefined>(undefined)
  /** 编辑模式：已有规则组详情是否仍在加载（旧 :325-328） */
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

  /** 编辑模式：加载已有规则组详情回填（旧 :628-643 getRuleGroup） */
  async function loadExistingRuleGroup(groupId: number | string) {
    ruleGroupLoading.value = true
    try {
      const data = await getFlowGroupApi(groupId)
      ruleGroupForm.groupName = data.groupName ?? ''
      ruleGroupForm.groupDesc = data.groupDesc ?? ''
      ruleGroupForm.targetOrgId = data.targetOrgId
      ruleGroupForm.state = data.state === undefined ? 1 : Number(data.state)
    } catch {
      ElMessage.warning('加载规则组数据失败')
    } finally {
      ruleGroupLoading.value = false
    }
  }

  /** 按条件添加：机构与岗位任一必填（旧 RuleGroupStaffEdit.vue:356-383 submitBatchOrg） */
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
   * 先建/改规则组并关联员工，返回规则组信息（对齐旧 ProcAppEdit.vue:349-560）
   * 关联员工顺序执行，避免并行竞争（旧 :466-529）。
   */
  async function resolveGroup(wfId: number | string): Promise<ResolvedRuleGroup> {
    let groupId = existingGroupId.value
    let orgId: number | string = 0
    if (groupId) {
      // 已有规则组：先更新基础信息（旧 :385-429 saveExistingRuleGroup）
      await updateFlowGroupApi({
        ...ruleGroupForm,
        groupId,
        wfId
      } as FlowGroupSavePayload)
      orgId = ruleGroupForm.targetOrgId ?? 0
    } else {
      // 新建规则组（旧 :453-464）
      const created = (await addFlowGroupApi({
        ...ruleGroupForm,
        wfId
      } as FlowGroupSavePayload)) as FlowGroupItem | null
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
   * 加载环节调度规则分页列表（对齐旧 ProcScheduGrid.vue:187-206 loadData）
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

  /** 分页事件（旧 ProcScheduGrid.vue:269-273 changeCurrPage） */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadRuleData()
  }

  /** 单行删除（对齐旧 :227-236 onDelete） */
  async function handleDelete(row: TacheRuleItem | Record<string, unknown>) {
    const rule = row as TacheRuleItem
    if (!(await confirmAction(`您确认移除【${rule.tacheName}】环节调度规则吗？`))) {
      return
    }
    await deleteTacheRuleApi(rule.ruleId as number | string)
    ElMessage.success('移除成功！')
    loadRuleData()
  }

  /** 单行启用/停用（对齐旧 :239-256 onEnable） */
  async function handleToggleState(row: TacheRuleItem | Record<string, unknown>) {
    const rule = row as TacheRuleItem
    const isEnabled = Number(rule.state) === 1
    const actionText = isEnabled ? '停用' : '启用'
    if (!(await confirmAction(`您确定${actionText}【${rule.tacheName}】环节调度规则吗？`))) {
      return
    }
    if (isEnabled) {
      await disableTacheRuleApi(rule.ruleId as number | string)
      ElMessage.success('已停用！')
    } else {
      await enableTacheRuleApi(rule.ruleId as number | string)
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
