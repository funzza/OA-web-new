/**
 * 履约出场审批 · 表单编排组合式函数（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue
 *  - 六状态量与动作栏：computed :403-448 / 模板按钮 :15-22
 *  - 明细增删：onAddService :675-691 / onDeleteItem :693-695
 *  - 小计与总计：input(detail) :831-858
 *  - 保存载荷 getUploadData：:737-767
 *  - 更新载荷 getUpdateDate：:770-777
 *  - 调度前先落库：doUpdate :779-789 → onFinishProc :603-632 → doFinishTask :633-640
 *
 * 职责边界：只负责表单状态、明细行维护、载荷组装与动作编排；
 * 流程公共能力复用 ../composables/useFinExpenseBase，禁止在此直调 axios。
 */

import { ref, reactive, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getPerformanceOfContractApi,
  savePerformanceOfContractApi,
  submitPerformanceOfContractApi,
  updatePerformanceOfContractApi,
  type PerformanceOfContractDetailItem as ApiDetailRow,
  type PerformanceOfContractSavePayload,
  type PerformanceOfContractUpdatePayload
} from '@/api/flow/fin-expense'
import { finishTaskApi, type FinishTaskPayload } from '@/api/flow/inst'
import { getProjectFormInfoApi } from '@/api/project/core'
import type { BuildProjectItem } from '@/api/project/build'
import type { UploadedFileItem } from '@/api/file'
import type { PerformanceOfContractDetailItem, PerformanceOfContractFormModel } from '../types'
import { PERFORMANCE_CAUSE_OPTIONS } from '../types'
import { floatAdd, formatDateDisplay, isRequiredEmpty } from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 业务实体键名（旧代码 res.data.performanceOfContract） */
const ENTITY_KEY = 'performanceOfContract'

/** 流程编码（旧 getUploadData :753 固定写死） */
const WF_CODE = 'PerformanceOfContract'

/**
 * 旧代码硬编码的「可编辑费用明细」用户白名单（旧 computed.editable :445-447）
 * `editable = currentUserId === 424209072271360`（数字比较）。
 * 属旧代码硬编码用户 ID 白名单，疑似问题已登记核对表，此处原样实现。
 */
const EDITABLE_USER_ID = '424209072271360'

/**
 * 后端明细行 → 表单明细行
 * 接口层 `PerformanceOfContractDetailItem` 带宽松索引签名且字段全可选，
 * 与模块层同名类型（字段必填）互不兼容；此处仅做类型桥接，行对象原样透传，
 * 不增删键，保证与旧代码 `items = res.data.performanceOfContract.details || []` 等价。
 */
function toFormDetails(rows: ApiDetailRow[] | undefined): PerformanceOfContractDetailItem[] {
  return Array.isArray(rows) ? rows : []
}

/** 表单明细行 → 接口层明细行（值原样透传） */
function toApiDetails(rows: PerformanceOfContractDetailItem[]): ApiDetailRow[] {
  return rows
}

/**
 * 明细行小计：七项费用经旧 util.floatAdd 逐层累加
 * 对照旧 input(detail) :831-839，保持 `.toFixed(2)` 字符串语义
 */
export function computeDetailSubtotal(detail: PerformanceOfContractDetailItem): string {
  return floatAdd(
    Number(detail.standard),
    floatAdd(
      Number(detail.airFee),
      floatAdd(
        Number(detail.trainFee),
        floatAdd(
          Number(detail.taxiFee),
          floatAdd(
            Number(detail.hotelFee),
            floatAdd(
              Number(detail.mealFee),
              floatAdd(Number(detail.oilFee), Number(detail.otherFee))
            )
          )
        )
      )
    )
  )
}

/**
 * 总计费用：逐行累加小计（旧 input(detail) :848-854）
 * 无明细行时旧代码保留数字 0，故返回值类型为 string | number
 */
export function computeTotalCost(items: PerformanceOfContractDetailItem[]): string | number {
  let tempTotal: string | number = 0
  items.forEach((item) => {
    tempTotal = floatAdd(Number(tempTotal), Number(item.subtotal))
  })
  return tempTotal
}

/**
 * 新建态表单初值（旧 data.form :292-363 的 value 字段）
 */
function createInitialForm(): PerformanceOfContractFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    projectId: '',
    projectName: '',
    cause: '',
    flowDate: '',
    totalCost: ''
  }
}

/** 新增明细行初值（旧 onAddService :677-689，新增行 subtotal 为数字 0） */
function createDetailItem(): PerformanceOfContractDetailItem {
  return {
    name: '',
    standard: '',
    airFee: '',
    trainFee: '',
    taxiFee: '',
    hotelFee: '',
    mealFee: '',
    oilFee: '',
    otherFee: '',
    subtotal: 0,
    remark: ''
  }
}

export function usePerformanceOfContractForm() {
  const form = reactive<PerformanceOfContractFormModel>(createInitialForm())
  const items = ref<PerformanceOfContractDetailItem[]>([])
  const attaches = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)

  const base = useFinExpenseBase(form, { entityKey: ENTITY_KEY })
  const { actionController, route, opinion } = base

  /** 流程标题（旧 computed.defWfTitle :442-444，旧代码无下划线，原样保留） */
  const defWfTitle = computed(() => `${form.applyManName}履约出场审批`)

  /** 履约事由下拉选项（旧 data.causeList :366-370） */
  const causeOptions = PERFORMANCE_CAUSE_OPTIONS

  /**
   * 费用明细可编辑白名单（旧 computed.editable :445-447）
   * 旧代码写死单个用户 ID，此处用字符串比较兼容 number/string 两种 userId 类型
   */
  const editable = computed(() => String(base.authStore.userInfo?.userId) === EDITABLE_USER_ID)

  /**
   * 明细单元格可编辑态（旧模板 :121-178）
   * - 姓名列与增删按钮：`v-if='isFormEdit'`（申请人编辑态）
   * - 七项费用 / 小计 / 备注：`v-if='editable && isOprate'`（白名单用户审批态）
   * 二者互斥，故申请态下费用列为只读，需由白名单审批人补录（旧代码既定行为）
   */
  const detailBasicEditable = computed(() => base.flowState.value.isFormEdit)
  const detailFeeEditable = computed(() => editable.value && base.flowState.value.isOprate)

  /** 费用总计只读态（旧 :105 `:readonly="!editable || !isFormEdit"`） */
  const totalCostReadonly = computed(() => !editable.value || !base.flowState.value.isFormEdit)

  /** 额外「提交」按钮显隐（旧 :19 `v-if='editable && isOprate'`，与普通审批「提交」互斥） */
  const canDoUpdate = computed(() => editable.value && base.flowState.value.isOprate)

  /** 动作栏按钮显隐：当白名单审批人展示专属 `#extra-actions` 提交按钮时，隐藏壳层默认 `showFinishProc` 防止双「提交」按钮并存 */
  const shellActions = computed(() => ({
    ...base.shellActions.value,
    showFinishProc: base.shellActions.value.showFinishProc && !canDoUpdate.value
  }))

  /** 重算指定行小计并汇总总计（旧 input(detail) 入口） */
  function recalcRow(index: number): void {
    const row = items.value[index]
    if (!row) return
    row.subtotal = computeDetailSubtotal(row)
    form.totalCost = computeTotalCost(items.value)
  }

  /** 新增明细行（旧 onAddService :675-691） */
  function addDetailItem(): void {
    items.value.push(createDetailItem())
  }

  /**
   * 删除明细行（旧 onDeleteItem :693-695）
   * 旧代码仅 splice，不重算 totalCost（totalCost 只在 input(detail) 时更新），
   * 故删行后总计会保留旧值；该现象作为疑似问题登记，待 Owner 裁定是否修。
   */
  function deleteDetailItem(index: number): void {
    items.value.splice(index, 1)
  }

  /**
   * 详情回填（旧 getDetail :802-829）
   * wfBaseMsg 与 performanceOfContract 均按表单已声明键回填，明细行整体替换
   */
  async function init(): Promise<void> {
    base.resetFormState()
    items.value = []
    attaches.value = []
    const wfInstId = route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        const res = await getPerformanceOfContractApi(String(wfInstId))
        base.assignDetail(form, res, ENTITY_KEY)
        attaches.value = Array.isArray(res.attaches) ? res.attaches : []
        const details = res.performanceOfContract?.details
        items.value = toFormDetails(Array.isArray(details) ? details : undefined)
        form.applyDate = formatDateDisplay(form.applyDate)
        if (!isRequiredEmpty(form.projectId)) {
          try {
            const project = await getProjectFormInfoApi(form.projectId)
            if (project?.projectName) form.projectName = project.projectName
          } catch {
            // 回填失败时保留详情返回值，不阻断表单渲染
          }
        }
      } catch {
        ElMessage.error('获取履约出场审批详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
    }
  }

  /**
   * 组装保存/提交载荷（旧 getUploadData :737-767）
   * 旧代码未把 applyDate 拷入 formInfo，`new Date(this.formInfo.applyDate).getTime()` 为 NaN，
   * 经 JSON.stringify 序列化为 `applyDate: null`（后端 updateByPrimaryKeySelective 保留原库精确时间戳），
   * 此处显式置 `null` 严格对齐旧契约，避免将 `'YYYY-MM-DD'` 转为 `08:00:00` 覆盖原库时间。
   */
  function buildSavePayload(
    nextStaffId?: string | number | null
  ): PerformanceOfContractSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    return {
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value, { omit: ['isHide'] }),
      performanceOfContract: {
        wfInstId: form.wfInstId,
        wfCode: WF_CODE,
        projectId: form.projectId,
        cause: form.cause,
        flowDate: form.flowDate,
        details: toApiDetails(items.value),
        applyDate: null
      },
      attaches: attaches.value
    }
  }

  /** 调度前落库载荷（旧 getUpdateDate :770-777） */
  function buildUpdatePayload(): PerformanceOfContractUpdatePayload {
    return {
      wfInstId: form.wfInstId,
      totalCost: form.totalCost,
      detailList: toApiDetails(items.value)
    }
  }

  /**
   * 保存（旧 onSave :697-707）
   * 旧代码无任何业务校验（各字段未声明 rules，validateForm 恒为 true），
   * 故保存/提交均不拦截，红色星号仅作展示提示（与其余 7 个表单口径统一）。
   */
  const handleSave = () =>
    base.handleSave({
      buildPayload: () => buildSavePayload(),
      saveApi: savePerformanceOfContractApi
    })

  /** 提交（旧 onSubmit :709-735 → doSubmit :791-799） */
  const handleSubmit = () =>
    base.handleSubmit({
      buildPayload: (nextStaffId) => buildSavePayload(nextStaffId),
      submitApi: submitPerformanceOfContractApi
    })

  /**
   * 审批调度：
   * - 非白名单审批人（旧 :20 `v-else-if='isOprate'` → `onFinishProc` :603-632）：仅校验意见并调 `finishTask`；
   * - 白名单审批人（旧 :19 `v-if='editable && isOprate'` → `doUpdate` :779-789 → `onFinishProc`）：先调 `updatePerformanceOfContractApi` 落库明细与总计，再调 `finishTask`。
   */
  const runFinishWithOptionalUpdate = (shouldUpdate: boolean) =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value,
      onFinish: async (nextStaffId?: string | number | null) => {
        if (shouldUpdate) {
          await updatePerformanceOfContractApi(buildUpdatePayload())
        }
        const payload: FinishTaskPayload = {
          taskId: route.query.taskId as string,
          note: opinion.value
        }
        if (nextStaffId !== undefined && nextStaffId !== null) {
          payload.nextStaffId = nextStaffId
        }
        await finishTaskApi(payload)
      }
    })

  const handleFinishProc = () => runFinishWithOptionalUpdate(editable.value)

  /**
   * 额外「提交」按钮（旧 :19 `v-if='editable && isOprate'` → doUpdate :779-789）
   * 先调 `POST /performanceOfContract/update` 落库明细与总计，再走 `onFinishProc -> finishTask`。
   */
  const handleDoUpdate = () => runFinishWithOptionalUpdate(true)

  /** 选择关联项目（旧 onProjectOk :664-669） */
  function handleSelectProject(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    showProjectModal.value = false
  }

  /** 清空关联项目（旧 clearProject :670-673） */
  function clearProject() {
    form.projectId = ''
    form.projectName = ''
  }

  return {
    form,
    items,
    attaches,
    showProjectModal,
    defWfTitle,
    causeOptions,
    editable,
    detailBasicEditable,
    detailFeeEditable,
    totalCostReadonly,
    canDoUpdate,
    ...base,
    shellActions,
    init,
    buildSavePayload,
    buildUpdatePayload,
    recalcRow,
    addDetailItem,
    deleteDetailItem,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleDoUpdate,
    handleSelectProject,
    clearProject
  }
}
