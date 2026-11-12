/**
 * 员工考核配置编辑器——保存链路 composable（T-0038 G5）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * （只读参照 76d3468 基准）的 doSave 保存域职责等价改写（旧 :1402-1456）：
 *
 * 幂等键语义（契约零改动）：
 * - 每个逻辑命令一钥：currentIdempotencyKey 为空时才 generateIdempotencyKey()，
 *   同键跨重试保持（重放未知结果时服务端按同键去重）；
 * - 保存成功：键立即清空（下一条命令取新键），并以返回聚合替换本地权威
 *   详情与版本号；
 * - 版本过期（stale）与结果未知（unknown）：键**不清空**——同键重放的职责
 *   归 reloadDetail 统一清（旧 :1028-1034）；
 * - 冻结与其他失败（含校验失败）：键清空，允许以新键重试。
 *
 * 失败分类复用 @/modules/performance-shared 的 isStaleVersionError /
 * isUnknownResultError；冻结与其他失败在同一分支收口（旧 :1447-1454 两个
 * 分支效果一致）；失败文案复用模型层 employeeConfigFailureText
 * （PERF_STAFF_NOT_FOUND 引导文案在模型层承接）。
 * 保存前的跨类型拦截与校验、差异化确认文案在视图层（旧 handleSave
 * :1361-1400），本 composable 只承载 doSave 及其状态。
 */
import { ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { isStaleVersionError, isUnknownResultError } from '@/modules/performance-shared'
import {
  generateIdempotencyKey,
  type EmployeeConfigAggregate,
  type EmployeeConfigSaveBody
} from '@/api/performance-v2-settings'
import { employeeConfigFailureText } from '../models/employee-config-display'

/** composable 注入项 */
export interface UseEmployeeConfigSaveOptions {
  /** PUT /employee-configs/{staffId}（页面注入 api 模块函数；键由本层显式传入） */
  saveApi: (
    staffId: string,
    body: EmployeeConfigSaveBody,
    idempotencyKey: string
  ) => Promise<EmployeeConfigAggregate>
  /** 当前路由员工 id */
  staffId: () => string
  /** 保存成功且返回聚合非空时回调（页面以权威结果替换本地 config，旧 :1430-1435） */
  onSuccess?: (data: EmployeeConfigAggregate) => void
}

export function useEmployeeConfigSave(options: UseEmployeeConfigSaveOptions): {
  saving: Ref<boolean>
  saveError: Ref<string | null>
  staleVersion: Ref<boolean>
  unknownResult: Ref<boolean>
  doSave(payload: EmployeeConfigSaveBody): Promise<void>
  /** 清保存错误/版本过期/结果未知/幂等键（旧 reloadDetail :1028-1034 语义） */
  resetTransient(): void
  /** 仅清版本过期与结果未知标志（旧 loadDetail 起始 :939-940 语义） */
  clearRecoveryFlags(): void
  /** 整体重置（动态路由参数变化时由视图调用） */
  reset(): void
} {
  const saving = ref(false)
  const saveError = ref<string | null>(null)
  const staleVersion = ref(false)
  const unknownResult = ref(false)
  /** 当前逻辑命令的幂等键（每逻辑命令一钥，旧 :565/:1419-1422） */
  let currentIdempotencyKey: string | null = null

  /**
   * 执行保存（旧 doSave :1402-1456；跨类型与校验拦截在视图 handleSave）。
   */
  function doSave(payload: EmployeeConfigSaveBody): Promise<void> {
    saving.value = true
    saveError.value = null

    // 为本逻辑命令生成幂等键；已有键（重试/重放）保持不变
    if (!currentIdempotencyKey) {
      currentIdempotencyKey = generateIdempotencyKey()
    }
    const key = currentIdempotencyKey

    return options
      .saveApi(options.staffId(), payload, key)
      .then((data) => {
        saving.value = false
        // 成功：逻辑命令完结，键立即清空；以权威返回替换本地详情/版本
        currentIdempotencyKey = null
        if (data) {
          if (options.onSuccess) options.onSuccess(data)
          ElMessage.success('保存成功')
        }
      })
      .catch((error: unknown) => {
        saving.value = false
        if (isStaleVersionError(error)) {
          // 版本过期：要求对账重读；键保留（旧实现同样不清键，统一交
          // reloadDetail 清理，旧 :1439-1442）
          staleVersion.value = true
          saveError.value = null
        } else if (isUnknownResultError(error)) {
          // 结果未知：保留不可变逻辑命令（同键），严禁立即重试
          unknownResult.value = true
          saveError.value = null
        } else {
          // 冻结与其他失败（含校验失败）：展示失败文案并允许新键重试
          saveError.value = employeeConfigFailureText(error)
          currentIdempotencyKey = null
        }
      })
  }

  /** 清保存错误/版本过期/结果未知/幂等键（旧 reloadDetail 语义） */
  function resetTransient(): void {
    saveError.value = null
    staleVersion.value = false
    unknownResult.value = false
    currentIdempotencyKey = null
  }

  /** 仅清版本过期与结果未知标志（旧 loadDetail 起始语义，:939-940） */
  function clearRecoveryFlags(): void {
    staleVersion.value = false
    unknownResult.value = false
  }

  /** 整体重置（动态路由参数变化时由视图调用） */
  function reset(): void {
    saving.value = false
    resetTransient()
  }

  return {
    saving,
    saveError,
    staleVersion,
    unknownResult,
    doSave,
    resetTransient,
    clearRecoveryFlags,
    reset
  }
}
