/**
 * 财务费用与专项审批流程表单 · 公共组合式函数（T-0052）
 * 依据：docs/tasks/T-0052.md §2.2 第 5 条（主 Agent 统筹收口）
 *
 * 8 个表单的流程状态机、动作栏显隐、详情回填、wfBaseMsg 组装、
 * 审批日志加载与保存/提交接线完全同构，故抽离本文件统一收口；
 * 各表单只保留自己的字段模型、业务校验与载荷组装。
 *
 * 对照旧前端：fin_reimbursement 下 8 个 .vue 的 computed 六状态量
 * （isH / isFormEdit / isOprate / isCancel / isRecall / isAdmin）与
 * methods（init / getDetail / initformInfo / onSave / onSubmit /
 * onFinishProc / onBackDirect / onRecallProc / onCancelProc / onFormPrint）。
 */

import { computed, ref, type ComputedRef } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFlowState, resolveFlowActions } from '@/flow'
import type { FlowActionVisibility } from '@/flow'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope } from '@/api/flow/fin-expense'
import type { FinExpenseFormBase } from '../types'
import { getNowDate, readSavedWfInstId } from '../utils/finExpensePure'

/** useFinExpenseBase 配置项 */
export interface UseFinExpenseBaseOptions {
  /**
   * 详情响应中业务实体的键名（如 'hotelExpenseExtend'）。
   * 缺省表示详情响应为扁平 DTO（内转资金申请：实体字段与 wfBaseMsg 同级）。
   */
  entityKey?: string
  /** 是否展示打印按钮；旧代码 8 个表单打印按钮均常驻，默认 true */
  canPrint?: boolean
  /**
   * 派生路由查询覆盖项（如证照费用按 licenceId/idCard 自动带出时注入 wfId/tacheCode，
   * 避免原地 Object.assign 篡改 route.query）
   */
  queryOverride?: ComputedRef<LocationQueryRaw>
}

/** 保存动作配置 */
export interface FinExpenseSaveOptions<TPayload> {
  /** 保存前校验，返回 false 时中断 */
  validate?: () => boolean
  /** 组装保存/提交载荷 */
  buildPayload: () => TPayload
  /** 保存接口 */
  saveApi: (payload: TPayload) => Promise<unknown>
  /**
   * 保存成功附加回调（wfInstId 回写已由本 base 的 handleSave 统一处理，
   * 兼容后端裸数字响应；此处仅用于各表单的额外副作用，默认无）。
   */
  onSaved?: (res: unknown) => void
}

/** 提交动作配置 */
export interface FinExpenseSubmitOptions<TPayload> {
  /** 提交前校验，返回 false 时中断 */
  validate?: () => boolean
  /** 组装载荷；nextStaffId 为选人弹窗回传的下一步处理人 */
  buildPayload: (nextStaffId?: string | number | null) => TPayload
  /** 提交接口 */
  submitApi: (payload: TPayload) => Promise<unknown>
}

/**
 * 纯函数：把详情响应回填到表单
 * 仅覆盖表单已声明的键（对齐旧代码 `for...of Object.entries` + `hasOwnProperty` 语义）。
 * @param form 表单响应式对象
 * @param res 详情响应（http 层已剥掉 code/data 外层，即旧代码的 res.data）
 * @param entityKey 业务实体键名；缺省时按扁平 DTO 处理
 */
export function assignFinExpenseDetail<
  TForm extends FinExpenseFormBase,
  TDetail extends FinExpenseDetailEnvelope = FinExpenseDetailEnvelope
>(form: TForm, res: TDetail | null | undefined, entityKey?: string): void {
  if (!res) return

  const wfBaseMsg = res.wfBaseMsg
  if (wfBaseMsg && typeof wfBaseMsg === 'object') {
    for (const [key, value] of Object.entries(wfBaseMsg)) {
      if (key in form) Reflect.set(form, key, value)
    }
  }

  const rawEntity: unknown = entityKey ? Reflect.get(res, entityKey) : res
  if (rawEntity && typeof rawEntity === 'object') {
    for (const [key, value] of Object.entries(rawEntity)) {
      if (key in form) Reflect.set(form, key, value)
    }
  }
}

/** 组装 wfBaseMsg 的可选配置 */
export interface BuildWfBaseMsgOptions {
  /**
   * 需从 wfBaseMsg 中剔除的键，用于对齐旧代码各表单的差异：
   * - 内转资金申请：旧代码只发 { wfId, wfTitle, importance, nextStaffId }；
   * - 费用审批单 / 履约出场：旧代码不发 isHide；
   * - 其余 5 个表单：发全 6 项。
   * 后端 WfBaseMsg 虽声明 6 个字段，但 doSave 只读取 wfId/wfTitle/importance/nextStaffId，
   * 故剔除属"保持旧请求形状"，不影响后端行为。
   */
  omit?: Array<'wfInstId' | 'isHide'>
}

/**
 * 财务费用类流程表单公共编排
 * @param form 表单响应式对象（由各 composable 创建并传入）
 * @param options 配置项
 */
export function useFinExpenseBase<TForm extends FinExpenseFormBase>(
  form: TForm,
  options: UseFinExpenseBaseOptions = {}
) {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const taskLogList = ref<FlowTaskLogItem[]>([])

  // 记录表单初始快照，供路由参数切换重跑 init() 时完整重置全量字段
  const initialFormSnapshot: Array<[string, unknown]> = Object.entries(form).map(([k, v]) => [
    k,
    Array.isArray(v) ? [...v] : v
  ])

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  // 流程公共 6 状态量（D15：原样承接，不设独立"草稿"态）
  const flowState = useFlowState({
    query: computed(() =>
      options.queryOverride?.value
        ? { ...route.query, ...options.queryOverride.value }
        : route.query
    ),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  // 动作栏按钮显隐（打印常驻，其余按六状态量派生）
  const shellActions = computed<FlowActionVisibility>(() =>
    resolveFlowActions(flowState.value, { canPrint: options.canPrint ?? true })
  )

  /** 重置表单与公共状态到初始空白态（防止同路由切换参数时残留上一单 wfInstId 或业务字段） */
  function resetFormState(): void {
    for (const [key, value] of initialFormSnapshot) {
      Reflect.set(form, key, Array.isArray(value) ? [...value] : value)
    }
    opinion.value = ''
    switchType.value = 1
    taskLogList.value = []
  }

  /** 新建态初始化：先重置全量字段，再写入流程模板 ID、申请人、部门与申请日期 */
  function initNewForm(): void {
    resetFormState()
    form.wfId = (route.query.wfId as string) || ''
    form.applyDate = getNowDate()
    form.applyMan = authStore.userInfo?.userId || ''
    form.applyManName = authStore.userInfo?.userName || ''
    form.orgName = authStore.userInfo?.orgName || ''
    form.orgId = authStore.userInfo?.orgId || ''
    form.entId = authStore.userInfo?.entId || ''
  }

  /** 组装 wfBaseMsg（旧 initformInfo 中的六项，可按旧代码差异剔除） */
  function buildWfBaseMsg(wfTitle?: string, opts?: BuildWfBaseMsgOptions): WfBaseMsgPayload {
    const base: WfBaseMsgPayload = {
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: wfTitle ?? form.wfTitle,
      importance: form.importance,
      isHide: form.isHide,
      nextStaffId: form.nextStaffId
    }
    const omit = opts?.omit
    if (omit && omit.length > 0) {
      for (const key of omit) {
        delete base[key]
      }
    }
    return base
  }

  /** 加载审批记录（procInstId 存在时） */
  async function loadTaskLog(): Promise<void> {
    const procInstId = route.query.procInstId
    if (!procInstId) {
      taskLogList.value = []
      return
    }
    try {
      const res = await pageProcTaskLogApi({
        procInstId: String(procInstId),
        pageNo: 1,
        pageSize: 100
      })
      taskLogList.value = res.list || []
    } catch {
      taskLogList.value = []
    }
  }

  /** 保存（校验 → 保存接口 → 回写 wfInstId） */
  function handleSave<TPayload>(opts: FinExpenseSaveOptions<TPayload>) {
    return actionController.saveProcess({
      validate: opts.validate,
      onSave: async () => {
        const res = await opts.saveApi(opts.buildPayload())
        // T-0060 修复：后端 save/submit 返回裸 wfInstId（Result.success(Long)），
        // 统一在此回写 form.wfInstId，保证保存后「撤销 / 再次保存」携带正确实例 ID
        // （修复前各表单按 { wfInstId } 对象形状读取，回写恒为空致撤销报
        // 「业务流程实例ID不能为空」；真机写库闭环实测暴露）
        const savedId = readSavedWfInstId(res)
        if (savedId !== '') form.wfInstId = savedId
        opts.onSaved?.(res)
        return res
      }
    })
  }

  /** 提交（校验 → 检查选人 → 提交接口） */
  function handleSubmit<TPayload>(opts: FinExpenseSubmitOptions<TPayload>) {
    return actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: opts.validate,
      onSubmit: async (staffId) => {
        await opts.submitApi(opts.buildPayload(staffId))
      }
    })
  }

  /** 审批调度（意见必填 → 检查选人 → finishTask） */
  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value
    })

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => actionController.printProcess()

  return {
    route,
    router,
    authStore,
    switchType,
    opinion,
    taskLogList,
    actionController,
    flowState,
    shellActions,
    resetFormState,
    initNewForm,
    assignDetail: assignFinExpenseDetail,
    buildWfBaseMsg,
    loadTaskLog,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
