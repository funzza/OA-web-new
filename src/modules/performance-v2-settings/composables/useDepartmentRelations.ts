/**
 * 部门考核设置互评关系数据流 composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :431-443（互评
 * 状态）与 :663-773（加载/保存/错误分流/重置）拆出（只读参照 76d3468 基准，
 * 行为零改动）；为守住单文件上限自 useDepartments 再拆一层。
 *
 * 行为要点：
 * - 懒加载（旧 :532-536）：首次切到互评 Tab 且 !relationLoaded 才请求；
 *   relationLoaded 由 resetRelationState（周期切换，旧 :556-568）复位。
 * - 保存（旧 :698-727）：buildMutualRelationBody（关系根 expectedVersion，
 *   绝不使用部门配置的 configRoot.version，旧 mutualRelationModel.js:8-9）
 *   + createRelationCommand（每逻辑动作一个幂等键，body 深拷贝）；版本回填
 *   口径 nextRelationVersionAfterSave（旧 :716-718）。
 * - 错误分流（旧 :728-756）：unknown → 命令悬挂（同键重放）；stale → 重载
 *   权威后经矩阵模板 ref showStaleDialog(提交时版本, 当前版本)；frozen/
 *   permission → writeBlockedCode/Message + 各自提示；其余 → error(message)。
 * - 参与方富化（旧 :685-697）：按 departments 名册回填 orgName，回退
 *   "部门 " + orgId。
 */
import { ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  isFrozenError,
  isPermissionError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  reasonOf
} from '@/modules/performance-shared'
import {
  generateIdempotencyKey,
  getMutualRelations,
  saveMutualRelations
} from '@/api/performance-v2-settings'
import {
  buildMutualRelationBody,
  createRelationCommand,
  nextRelationVersionAfterSave,
  parseMutualRelationEnvelope,
  type ParsedMutualRelationEnvelope,
  type RelationCommand,
  type RelationParticipant
} from '../models/mutual-relation-model'
import type { DirectoryRow } from '../models/department-config-tree'
import { asEnvelope, preservedResultOf } from './useDepartmentEditor'

/** 当前周期定位参数（CONFIG 页：取选中周期，hasValidPeriod 由调用方保证） */
export interface DepartmentPeriodPosition {
  periodType: string
  periodKey: string
}

/** 矩阵保存载荷（旧 :101 emit save 的 payload） */
export interface RelationSavePayload {
  participants: RelationParticipant[]
  matrix: boolean[][]
}

/** 矩阵面板需要暴露给页面的方法面（模板 ref 调用，旧 this.$refs.relationMatrix） */
export interface RelationMatrixExpose {
  showStaleDialog(previousVersion: unknown, currentVersion: unknown): void
}

/** 页面注入的共享状态与回调（全部由 useDepartments 持有） */
export interface DepartmentRelationsDeps {
  hasValidPeriod(): boolean
  currentPeriod(): DepartmentPeriodPosition
  departments: Ref<DirectoryRow[]>
  writeBlockedCode: Ref<string | null>
  writeBlockedMessage: Ref<string | null>
  /** 互评矩阵面板模板 ref（stale 分流后回调 showStaleDialog，旧 :736-740） */
  relationMatrixRef: Ref<RelationMatrixExpose | null>
}

export function createDepartmentRelations(deps: DepartmentRelationsDeps) {
  const relationLoading = ref(false)
  const relationLoadError = ref<string | null>(null)
  const relationPermissionDenied = ref(false)
  const relationParticipants = ref<RelationParticipant[]>([])
  const relationItems = ref<ParsedMutualRelationEnvelope['relations']>([])
  const relationCompleteness = ref<ParsedMutualRelationEnvelope['completeness'] | null>(null)
  const relationVersion = ref(0)
  const relationIsFirstCreate = ref(false)
  const relationSaving = ref(false)
  const relationUnknownCommand = ref<RelationCommand | null>(null)
  const relationLoaded = ref(false)

  /** 全量复位（旧 :556-568 resetRelationState） */
  function resetRelationState(): void {
    relationLoading.value = false
    relationLoadError.value = null
    relationPermissionDenied.value = false
    relationParticipants.value = []
    relationItems.value = []
    relationCompleteness.value = null
    relationVersion.value = 0
    relationIsFirstCreate.value = false
    relationSaving.value = false
    relationUnknownCommand.value = null
    relationLoaded.value = false
  }

  /** 加载完整互评关系矩阵（旧 :663-684 loadMutualRelations） */
  function loadMutualRelations(): Promise<void> {
    if (!deps.hasValidPeriod()) return Promise.resolve()
    relationLoading.value = true
    relationLoadError.value = null
    relationPermissionDenied.value = false
    const selectedPeriod = deps.currentPeriod()
    return getMutualRelations({
      periodType: selectedPeriod.periodType,
      periodKey: selectedPeriod.periodKey
    })
      .then(function (payload) {
        const data = parseMutualRelationEnvelope(asEnvelope(payload), selectedPeriod)
        relationParticipants.value = enrichRelationParticipants(data.participants)
        relationItems.value = data.relations
        relationCompleteness.value = data.completeness
        relationVersion.value = data.version
        relationIsFirstCreate.value = data.relationRoot === null
        relationLoading.value = false
        relationLoaded.value = true
      })
      .catch(function (error) {
        relationLoading.value = false
        const preserved = preservedResultOf(error)
        if (isPermissionError(preserved)) relationPermissionDenied.value = true
        else relationLoadError.value = messageOf(preserved)
      })
  }

  /** 参与方名册富化（旧 :685-697）：按 departments 名册回填 orgName */
  function enrichRelationParticipants(participants: RelationParticipant[]): RelationParticipant[] {
    const nameByOrgId: Record<string, string> = {}
    deps.departments.value.forEach(function (row) {
      nameByOrgId[String(row.orgId)] = row.orgName
    })
    return (participants || []).map(function (participant) {
      return {
        orgId: participant.orgId,
        orgName: nameByOrgId[String(participant.orgId)] || '部门 ' + String(participant.orgId)
      }
    })
  }

  /** 互评保存（旧 :698-707）：关系根版本 + 每逻辑动作一个幂等键 */
  function handleRelationSave(payload: RelationSavePayload): void {
    const position = deps.currentPeriod()
    const body = buildMutualRelationBody(
      position,
      payload.participants,
      payload.matrix,
      relationVersion.value
    )
    const command = createRelationCommand(body, generateIdempotencyKey())
    executeRelationCommand(command)
  }

  /** 保存执行（旧 :708-727 executeRelationCommand） */
  function executeRelationCommand(command: RelationCommand): Promise<void> {
    relationSaving.value = true
    return saveMutualRelations(
      command.body as unknown as Parameters<typeof saveMutualRelations>[0],
      command.idempotencyKey
    )
      .then(function (payload) {
        const data = parseMutualRelationEnvelope(asEnvelope(payload), deps.currentPeriod())
        relationParticipants.value = enrichRelationParticipants(data.participants)
        relationItems.value = data.relations || []
        relationCompleteness.value = data.completeness || null
        // 版本回填口径（旧 :716-718）：relationRoot.version 整数用之，否则 +1
        relationVersion.value = nextRelationVersionAfterSave(data, relationVersion.value)
        relationIsFirstCreate.value = false
        relationSaving.value = false
        relationUnknownCommand.value = null
        ElMessage.success('互评关系已保存')
      })
      .catch(function (error) {
        relationSaving.value = false
        handleRelationWriteError(error, command)
      })
  }

  /** 保存失败分流（旧 :728-756 handleRelationWriteError，分支顺序一致） */
  function handleRelationWriteError(error: unknown, command: RelationCommand): void {
    const preserved = preservedResultOf(error)
    if (isUnknownResultError(preserved)) {
      relationUnknownCommand.value = command
      return
    }
    relationUnknownCommand.value = null
    if (isStaleVersionError(preserved)) {
      loadMutualRelations().then(function () {
        const matrix = deps.relationMatrixRef.value
        if (matrix) matrix.showStaleDialog(command.body.expectedVersion, relationVersion.value)
      })
      return
    }
    if (isFrozenError(preserved)) {
      deps.writeBlockedCode.value = reasonOf(preserved)
      deps.writeBlockedMessage.value = messageOf(preserved)
      ElMessage.warning(messageOf(preserved))
      return
    }
    if (isPermissionError(preserved)) {
      deps.writeBlockedCode.value = reasonOf(preserved) || 'PERF_FORBIDDEN'
      deps.writeBlockedMessage.value = messageOf(preserved)
      ElMessage.error('当前账号没有互评关系的保存权限')
      return
    }
    ElMessage.error(messageOf(preserved))
  }

  /** 未知结果同键重放（旧 :757-760） */
  function retryRelationUnknown(): void {
    if (!relationUnknownCommand.value) return
    executeRelationCommand(relationUnknownCommand.value)
  }

  /** 未知结果权威刷新（旧 :761-773 refreshRelationUnknown） */
  function refreshRelationUnknown(): Promise<boolean> {
    if (!relationUnknownCommand.value || relationSaving.value) return Promise.resolve(false)
    relationSaving.value = true
    return loadMutualRelations()
      .then(function () {
        relationSaving.value = false
        relationUnknownCommand.value = null
        return true
      })
      .catch(function () {
        relationSaving.value = false
        return false
      })
  }

  return {
    relationLoading,
    relationLoadError,
    relationPermissionDenied,
    relationParticipants,
    relationItems,
    relationCompleteness,
    relationVersion,
    relationIsFirstCreate,
    relationSaving,
    relationUnknownCommand,
    relationLoaded,
    loadMutualRelations,
    handleRelationSave,
    retryRelationUnknown,
    refreshRelationUnknown,
    resetRelationState
  }
}

export type DepartmentRelationsHandle = ReturnType<typeof createDepartmentRelations>
