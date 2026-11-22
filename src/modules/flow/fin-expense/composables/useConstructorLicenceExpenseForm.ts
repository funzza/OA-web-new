/**
 * 建造师证照费用审批 · 表单编排组合式函数（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue
 *  - 六状态量与动作栏显隐：:474-491（computed，收敛至 useFinExpenseBase）
 *  - 流程标题计算：:492-494（defWfTitle）
 *  - dateEnd 周期推导：:496-528（getDateEnd，渲染时回写 item.dateEnd）
 *  - 详情回填：:784-817（getDetail）
 *  - 按 licenceId / idCard 自动带出：:563-586（init）、:819-845、:846-871
 *  - 保存/提交载荷：:879-918（initformInfo）
 *  - 提交前校验：:991-1023（checkForm，顺序与文案不可变）
 *
 * 与旧代码的差异说明：
 *  1. 旧 init 直接把 wfId / tacheCode 写进 route.query（:569-571、:580-582），新前端同样
 *     以 Object.assign 写入 route.query（hash 模式下为普通对象，赋值不触发导航），
 *     以保证 useFlowState 的 isFormEdit 判定与旧行为一致；硬编码值原样保留。
 *  2. 旧 getDateEnd 在渲染时回写 item.dateEnd，导致载荷里的 dateEnd 实际是推导值；
 *     本实现不修改行数据，改为展示与组装载荷时统一推导（推导不出回退后端返回值）。
 *  3. 旧自动带出未格式化 dateStart（后端为毫秒时间戳，直接绑定日期控件会显示异常），
 *     此处统一 formatDateDisplay 为 YYYY-MM-DD，与详情态一致。
 *  4. 旧 totalAmount 累加用 `+=`（浮点误差），此处改用 addAmount 保持两位小数精度。
 *  5. 旧 getDetail :784-817 未格式化 form.applyDate，只读输入框直显毫秒时间戳
 *     （同目录其余 7 个表单均格式化）；按 D17.1 纯前端最小修复接纳 formatDateDisplay。
 */

import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getConstructorLicenceExpenseApi,
  getLicenceCostFlowByLicenceIdApi,
  getLicenceCostFlowByIdCardApi,
  saveConstructorLicenceExpenseApi,
  submitConstructorLicenceExpenseApi,
  type ConstructorLicenceCostEntity,
  type ConstructorLicenceCostFlowResponse,
  type ConstructorLicenceExpenseSavePayload,
  type ConstructorLicenceRecordItem as LicenceRecordRow
} from '@/api/flow/fin-expense'
import type { UploadedFileItem } from '@/api/file'
import type { ConstructorLicenceExpenseFormModel, ConstructorLicenceRecordItem } from '../types'
import {
  addAmount,
  computeLicenceDateEnd,
  formatDateDisplay,
  formatDateToTimeStamp,
  isRequiredEmpty,
  toPercent
} from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 流程编码（旧代码 :888 固定写死） */
const WF_CODE = 'constructorLicenceCost'

/**
 * 自动带出场景的流程模板 ID（旧代码 :569、:580 硬编码「时间紧张先写死」）
 * 疑似问题：硬编码流程 ID，已登记待主 Agent 上报 Owner
 */
const AUTO_FILL_WF_ID = '995253183455232'

/** 自动带出场景视为发起环节（旧代码直接改 route.query.tacheCode） */
const AUTO_FILL_TACHE_CODE = 'wfApply'

/**
 * 单行规范化：补两个仅用于展示的百分比字段，并把 dateStart 统一为 YYYY-MM-DD
 * （旧 getDetail :804-811 与 getLicenceCostDetailByLicenceId :837-842 合并）
 */
function normalizeRecord(item: LicenceRecordRow): ConstructorLicenceRecordItem {
  return {
    seqId: item.seqId,
    wfInstId: item.wfInstId,
    licenceId: item.licenceId,
    cateId: item.cateId,
    licenceNo: item.licenceNo,
    upCateName: item.upCateName ?? '',
    cateName: item.cateName ?? '',
    catePrice: item.catePrice ?? '',
    payMode: item.payMode ?? '',
    isCompany: item.isCompany ?? '',
    companyStandard: item.companyStandard ?? '',
    companyStandardPercent: toPercent(item.companyStandard),
    addItems: item.addItems ?? '',
    addItemsStandard: item.addItemsStandard ?? '',
    addItemsStandardPercent: toPercent(item.addItemsStandard),
    amount: item.amount ?? '',
    realAmount: item.realAmount ?? '',
    payRemark: item.payRemark ?? '',
    dateStart: formatDateDisplay(item.dateStart),
    // dateEnd：后端返回毫秒时间戳，与 dateStart 一样统一格式化为 YYYY-MM-DD，
    // 展示与组装载荷时再由 payMode + dateStart 推导（旧代码以推导值覆盖后端值）
    dateEnd: formatDateDisplay(item.dateEnd)
  }
}

export function useConstructorLicenceExpenseForm() {
  // 12 个基类字段 + 证照费用专属字段，全部赋初值（旧 data.form :297-431）
  const form = reactive<ConstructorLicenceExpenseFormModel>({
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
    ownerName: '',
    constructorOrg: '',
    idCard: '',
    totalAmount: '',
    bank: '',
    bankAccount: '',
    remark: '',
    projectId: '',
    projectName: ''
  })

  /** 证照计费明细行（旧 licenceRecords :432） */
  const licenceRecords = ref<ConstructorLicenceRecordItem[]>([])
  const attaches = ref<UploadedFileItem[]>([])
  /** 是否处于按证照/身份证自动带出态（旧 autoFill :434，控制持有人字段只读） */
  const autoFill = ref(false)

  // 流程公共六状态、动作栏、详情回填与保存/提交接线
  // 自动带出场景通过 queryOverride 派生 wfId/tacheCode，严禁 Object.assign 原地篡改 route.query
  const base = useFinExpenseBase(form, {
    queryOverride: computed(() =>
      autoFill.value ? { wfId: AUTO_FILL_WF_ID, tacheCode: AUTO_FILL_TACHE_CODE } : {}
    )
  })

  /** 流程标题（旧 computed.defWfTitle :492-494；旧代码标题即写「建造师费用审批申请表」，原样保持） */
  const defWfTitle = computed(
    () =>
      `${form.applyManName}_建造师费用审批申请表_${form.constructorOrg}_${form.ownerName}_${form.totalAmount}元`
  )

  // 新建/编辑态随申请人同步表单标题；查看/审批/归档态保留后端 wfBaseMsg.wfTitle
  watch(
    defWfTitle,
    (val) => {
      if (!base.route.query.wfInstId || base.flowState.value.isFormEdit || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  /** 明细行规范化（详情态与自动带出态共用） */
  function normalizeRecords(
    records: LicenceRecordRow[] | undefined
  ): ConstructorLicenceRecordItem[] {
    return (records || []).map((item) => normalizeRecord(item))
  }

  /** 合计金额累加（旧 :835-842、:861-868：先置 0 再逐行累加 realAmount） */
  function recalcTotalAmount(): void {
    let total = 0
    licenceRecords.value.forEach((item) => {
      total = addAmount(total, item.realAmount)
    })
    form.totalAmount = total
  }

  /** 把 ownerInfoDto 的已声明键回填表单（旧 :829-833、:855-859） */
  function applyOwnerInfo(owner: ConstructorLicenceCostEntity | undefined): void {
    if (!owner) return
    for (const [key, value] of Object.entries(owner)) {
      if (key in form) Reflect.set(form, key, value)
    }
  }

  /** 详情回填（旧 getDetail :784-817；注意旧代码 totalAmount 累加被注释掉，合计取实体值） */
  async function loadDetail(wfInstId: number | string): Promise<void> {
    const res = await getConstructorLicenceExpenseApi(wfInstId)
    base.assignDetail(form, res, 'constructorLicenceCostExtend')
    // 旧 getDetail :784-817 只格式化明细行 dateStart，未格式化 applyDate，
    // 只读输入框会直显毫秒时间戳（同目录其余 7 个表单均格式化 applyDate）；
    // 按 D17.1「消除错显的纯前端最小修复」接纳，不改变业务规则。
    form.applyDate = formatDateDisplay(form.applyDate)
    licenceRecords.value = normalizeRecords(res?.records)
    attaches.value = Array.isArray(res?.attaches) ? res.attaches : []
  }

  /** 按 licenceId / idCard 自动带出（旧 :819-871） */
  function applyCostFlow(res: ConstructorLicenceCostFlowResponse | null): void {
    applyOwnerInfo(res?.ownerInfoDto)
    licenceRecords.value = normalizeRecords(res?.records)
    attaches.value = Array.isArray(res?.attaches) ? res.attaches : []
    recalcTotalAmount()
  }

  /**
   * 提交前校验（旧 checkForm :991-1023，顺序与文案不可变）
   * 说明：旧代码还有一段被注释掉的银行账号 Luhn 校验（:1009-1012），未启用
   */
  function checkForm(): boolean {
    const emptyIndex = licenceRecords.value.findIndex((item) => isRequiredEmpty(item.dateStart))
    if (emptyIndex >= 0) {
      ElMessage.warning('请填写证照计费时间！')
      return false
    }
    if (form.bank !== '' && form.bankAccount === '') {
      ElMessage.warning('请填写银行卡账号！')
      return false
    }
    if (form.bankAccount !== '' && form.bank === '') {
      ElMessage.warning('请填写开户银行！')
      return false
    }
    return true
  }

  /** 初始化（旧 init :547-592，含 licenceId / idCard 自动带出分支） */
  async function init(): Promise<void> {
    base.resetFormState()
    licenceRecords.value = []
    attaches.value = []
    autoFill.value = false

    const query = base.route.query
    const wfInstId = query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        await loadDetail(String(wfInstId))
      } catch {
        ElMessage.error('获取建造师证照费用详情失败')
      }
    } else {
      base.initNewForm()

      // 从证照计费页面跳转过来（旧代码注释：时间紧张先直接写死）
      const licenceId = query.licenceId
      if (licenceId) {
        form.wfId = AUTO_FILL_WF_ID
        autoFill.value = true
        try {
          const res = await getLicenceCostFlowByLicenceIdApi(String(licenceId))
          applyCostFlow(res)
        } catch {
          ElMessage.error('获取证照计费明细失败')
        }
      }

      const idCard = query.idCard
      if (idCard) {
        form.wfId = AUTO_FILL_WF_ID
        autoFill.value = true
        try {
          const res = await getLicenceCostFlowByIdCardApi(String(idCard))
          applyCostFlow(res)
        } catch {
          ElMessage.error('获取证照计费明细失败')
        }
      }

      form.wfTitle = defWfTitle.value
    }
    await base.loadTaskLog()
  }

  /**
   * 解析明细行计费结束时间：payMode 与 dateStart 均非空时按周期推导，
   * 推导不出时回退后端返回值（旧 getDateEnd :496-528 渲染时回写 item.dateEnd 的等价实现）
   */
  function resolveDateEnd(item: ConstructorLicenceRecordItem): number | string {
    return computeLicenceDateEnd(item.payMode, item.dateStart) ?? item.dateEnd
  }

  /** 明细行计费结束时间展示值（YYYY-MM-DD，旧 util.formatTime(new Date(dateEnd), 'yyyy-MM-dd')） */
  function getDateEndDisplay(item: ConstructorLicenceRecordItem): string {
    return formatDateDisplay(resolveDateEnd(item))
  }

  /**
   * 组装提交用明细行（旧 initformInfo :890-899）
   * 逐个取值而非整体展开，确保两个仅用于展示的百分比字段被剔除；
   * dateStart / dateEnd 统一经 formatDateToTimeStamp 转毫秒时间戳。
   */
  function buildSubmitRecords(): LicenceRecordRow[] {
    return licenceRecords.value.map((item) => {
      const row: LicenceRecordRow = {
        upCateName: item.upCateName,
        cateName: item.cateName,
        catePrice: item.catePrice,
        payMode: item.payMode,
        isCompany: item.isCompany,
        companyStandard: item.companyStandard,
        addItems: item.addItems,
        addItemsStandard: item.addItemsStandard,
        amount: item.amount,
        realAmount: item.realAmount,
        payRemark: item.payRemark,
        dateStart: formatDateToTimeStamp(item.dateStart),
        dateEnd: formatDateToTimeStamp(resolveDateEnd(item))
      }
      if (item.seqId !== undefined) row.seqId = item.seqId
      if (item.wfInstId !== undefined) row.wfInstId = item.wfInstId
      if (item.licenceId !== undefined) row.licenceId = item.licenceId
      if (item.cateId !== undefined) row.cateId = item.cateId
      if (item.licenceNo !== undefined) row.licenceNo = item.licenceNo
      return row
    })
  }
  /** 组装保存/提交载荷（旧 initformInfo :879-918） */
  function buildPayload(
    nextStaffId?: number | string | null
  ): ConstructorLicenceExpenseSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    const entity: ConstructorLicenceCostEntity = { ...form, wfCode: WF_CODE }
    delete entity.applyDate
    return {
      constructorLicenceCostExtend: entity,
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value),
      records: buildSubmitRecords(),
      attaches: attaches.value
    }
  }

  /** 保存（旧 onSave :920-940） */
  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveConstructorLicenceExpenseApi
    })

  /** 提交（旧 onSubmit :943-974：checkForm → 检查选人 → doSubmit） */
  const handleSubmit = () =>
    base.handleSubmit({
      validate: checkForm,
      buildPayload,
      submitApi: submitConstructorLicenceExpenseApi
    })

  return {
    form,
    licenceRecords,
    attaches,
    autoFill,
    route: base.route,
    router: base.router,
    authStore: base.authStore,
    flowState: base.flowState,
    shellActions: base.shellActions,
    actionController: base.actionController,
    opinion: base.opinion,
    switchType: base.switchType,
    taskLogList: base.taskLogList,
    defWfTitle,
    getDateEndDisplay,
    checkForm,
    buildPayload,
    init,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
