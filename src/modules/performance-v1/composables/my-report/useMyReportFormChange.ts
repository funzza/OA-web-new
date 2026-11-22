/**
 * 我的绩效考核表——formChange 联动 composable（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:576-729`
 * （handleFormChange / calculateScoreCount / handleScoreChange）、
 * `:1113-1192`（clearFormField* / 前置行校验），行为零改动。
 *
 * 渲染层适配说明：旧页"置 undefined 清空"经 vendored setFormData 原样赋值；
 * 新渲染层 setFormData 走 JSON 快照（不支持 undefined 值），故单字段清空改用
 * setFieldValue（hasOwnProperty 守卫与 setFormData「只覆盖已存在键」语义一致）。
 */
import { ElMessage } from 'element-plus'
import { getCurrentInstance, onUnmounted, type Ref } from 'vue'
import type { EvaluationFormDataMap, EvaluationFormFieldValue } from '@/api/performance-v1'
import type { MyReportRendererApi } from './useMyReportBootstrap'
import {
  computeAllScoreTotal,
  computePrefixSubtotal,
  isEmployeeRecordField,
  isExplanationField,
  isInvalidScoreInput,
  mainTasksMaxIndexFromKeys,
  resolveScoreTarget,
  type ScoreTarget
} from './myReportScoreLinkage'
import {
  parseFieldIndex,
  previousSequentialField,
  resolvePlanFieldAction
} from './myReportPlanFields'

/** formChange 联动依赖（由页面注入） */
export interface MyReportFormChangeDeps {
  formLock: Ref<boolean>
  isWorkPlan: Ref<boolean>
  /** 已存数据（工作计划行序上限的扫描源，旧扫描 contentFormData） */
  contentFormData: Ref<EvaluationFormDataMap>
  employeeList: Ref<EvaluationFormDataMap>
  leaderList: Ref<EvaluationFormDataMap>
  getRenderer: () => MyReportRendererApi | null
}

/** 旧 showWarningMessage :1109-1111：warning toast 1500ms */
function warningToast(message: string): void {
  ElMessage.warning({ message, duration: 1500 })
}

export function useMyReportFormChange(deps: MyReportFormChangeDeps) {
  let disposed = false
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>()
  if (getCurrentInstance()) {
    onUnmounted(() => {
      disposed = true
      pendingTimers.forEach((timer) => clearTimeout(timer))
      pendingTimers.clear()
    })
  }
  /**
   * 旧 handleFormChange :576-729 入口：formLock 锁定即忽略；
   * 工作计划表走行序分派，指标评分表走六前缀分数联动。
   */
  function handleFormChange(fieldName: string, newValue: unknown): void {
    if (deps.formLock.value) {
      return
    }
    if (deps.isWorkPlan.value) {
      handlePlanFormChange(fieldName, newValue)
      return
    }
    if (isEmployeeRecordField(fieldName)) {
      deps.employeeList.value[fieldName] = newValue as EvaluationFormFieldValue
    } else if (isExplanationField(fieldName)) {
      return
    }
    if (!deps.formLock.value) {
      const target = resolveScoreTarget(fieldName)
      if (target) {
        handleScoreChange(fieldName, newValue, target)
      }
    }
  }

  /** 旧 handleScoreChange :695-709：非法清空；合法翻转 formLock 后异步计算 */
  function handleScoreChange(fieldName: string, newValue: unknown, target: ScoreTarget): void {
    const renderer = deps.getRenderer()
    if (!renderer) return
    const patch: EvaluationFormDataMap = {}
    if (isInvalidScoreInput(newValue)) {
      warningToast('考核分数应为有效数字，请检查!')
      deps.employeeList.value[fieldName] = ''
      patch[fieldName] = ''
      renderer.setFormData(patch)
      return
    }
    deps.formLock.value = !deps.formLock.value
    recalculateScore(renderer, target, patch).catch(() => {
      // 与旧一致：渲染层校验未通过时 getFormData 不 resolve，
      // formLock 保持锁定、本次不回写（旧 :637 包裹 Promise 同形）
    })
  }

  /**
   * 旧 calculateScoreCount :635-693：小计 → 写 list/patch → 合计回写
   * *_all_score_total → setFormData → formLock 解锁。
   */
  async function recalculateScore(
    renderer: MyReportRendererApi,
    target: ScoreTarget,
    patch: EvaluationFormDataMap
  ): Promise<void> {
    // 旧无参 getFormData：el-form 校验通过才继续
    const formValues = (await renderer.getFormData(true)) as EvaluationFormDataMap
    const subtotal = computePrefixSubtotal(formValues, target)
    patch[target.totalField] = subtotal
    const list = target.role === 'employee' ? deps.employeeList.value : deps.leaderList.value
    list[target.totalField] = subtotal
    const allField =
      target.role === 'employee' ? 'employee_all_score_total' : 'leader_all_score_total'
    const allCount = computeAllScoreTotal(list, target.role)
    list[allField] = allCount
    patch[allField] = allCount
    renderer.setFormData(patch)
    deps.formLock.value = !deps.formLock.value
  }

  /** 旧 :583-622 工作计划分支：12 组前缀分派 + 行序/前置行校验 */
  function handlePlanFormChange(fieldName: string, newValue: unknown): void {
    const renderer = deps.getRenderer()
    if (!renderer) return
    const action = resolvePlanFieldAction(fieldName)
    if (!action) return
    const mainTasksMaxIndex = mainTasksMaxIndexFromKeys(Object.keys(deps.contentFormData.value))

    if (action.kind === 'completionStatus') {
      handleCompletionStatusField(renderer, fieldName, mainTasksMaxIndex, newValue)
      // 旧 :608-609 该分支 return，不写 employeeList
      return
    }
    if (action.kind === 'sequential') {
      handleSequentialField(renderer, fieldName, newValue)
    } else {
      handlePreFieldCheck(renderer, fieldName, action.preCheckPrefix)
    }
    deps.employeeList.value[fieldName] = newValue as EvaluationFormFieldValue
  }

  /** 旧 handleCompletionStatusField :1135-1148：超出已填行数则警告并清空 */
  function handleCompletionStatusField(
    renderer: MyReportRendererApi,
    fieldName: string,
    mainTasksMaxIndex: number,
    newValue: unknown
  ): void {
    const taskIndex = parseFieldIndex(fieldName)
    if (Number(taskIndex) <= Number(mainTasksMaxIndex)) {
      deps.employeeList.value[fieldName] = newValue as EvaluationFormFieldValue
    } else {
      warningToast('请汇报计划内的工作，如有其他事项，请填写在"临时增项工作中"')
      clearFormField(renderer, fieldName, '')
    }
  }

  /** 旧 handleSequentialField :1150-1174：前一行未填则警告并置 undefined 清空 */
  function handleSequentialField(
    renderer: MyReportRendererApi,
    fieldName: string,
    newValue: unknown
  ): void {
    const preFieldName = previousSequentialField(fieldName)
    if (preFieldName === null) {
      // 首行免校验（旧 :1155-1158）
      deps.employeeList.value[fieldName] = newValue as EvaluationFormFieldValue
      return
    }
    void renderer.getFormData(true).then((formData) => {
      if (disposed) return
      if (
        formData[preFieldName] == undefined &&
        deps.employeeList.value[preFieldName] == undefined
      ) {
        warningToast('请按次序填报工作内容')
        clearFormField(renderer, fieldName, undefined)
      }
    })
  }

  /** 旧 handlePreFieldCheck :1176-1192：对应"主要工作内容"行未填则警告并清空 */
  function handlePreFieldCheck(
    renderer: MyReportRendererApi,
    fieldName: string,
    mainTasksPrefix: string
  ): void {
    const index = parseFieldIndex(fieldName)
    const mainTasksFieldName = mainTasksPrefix + index
    void renderer.getFormData(true).then((formData) => {
      if (disposed) return
      if (
        formData[mainTasksFieldName] == undefined &&
        deps.employeeList.value[mainTasksFieldName] == undefined
      ) {
        warningToast('请检查是否填报了"主要工作内容"')
        clearFormField(renderer, fieldName, undefined)
      }
    })
  }

  /**
   * 旧 clearFormField :1113-1122（清 ''）与 :1163-1172 / :1181-1191 内联
   * （置 undefined）：getFormData 通过后翻转 formLock，setTimeout(0) 回写再解锁。
   * 回写经 setFieldValue 单字段改写（渲染层 setFormData JSON 快照不支持
   * undefined，见文件头适配说明）。
   */
  function clearFormField(
    renderer: MyReportRendererApi,
    fieldName: string,
    clearValue: '' | undefined
  ): void {
    void renderer.getFormData(true).then(() => {
      if (disposed) return
      deps.formLock.value = !deps.formLock.value
      const timer = setTimeout(() => {
        pendingTimers.delete(timer)
        if (disposed) return
        renderer.setFieldValue(fieldName, clearValue)
        deps.formLock.value = !deps.formLock.value
      }, 0)
      pendingTimers.add(timer)
    })
  }

  return { handleFormChange }
}
