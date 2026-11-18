/**
 * 发布组编辑器提交管道（T-0038 G7 移植；useGroupEditor 的内部分解）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）提交与恢复段 :1533-1774：
 * - 提交前校验与字段映射（:1548-1570）、保存确认（:1572-1582）；
 * - doSave：每个新逻辑命令一个新幂等键，提交前冻结完整命令快照
 *   {mode/groupId/body 深拷贝/idempotencyKey}（:1596-1602）；unknown 结果
 *   保留冻结命令同参重放（:1631-1661）；
 * - applyEditorError 的 reason→字段映射逐分支保持旧行为（:1662-1700）；
 * - stale 恢复：草稿保留 + 刷新权威数据 + 被过滤隐藏组的「无过滤重载链」
 *   （:1721-1741），fresh 行才解锁（新权威版本仅在下次显式保存生效，
 *   :1753-1774）。
 * 状态由 useGroupEditor 创建并经 deps 注入，本文件只承载管道逻辑。
 */
import type { Ref } from 'vue'
import {
  isFrozenError,
  isPermissionError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  preservedResultOf,
  reasonOf
} from '@/modules/performance-shared'
import type {
  MemberCandidatesQuery,
  PublicationGroupCreateBody,
  PublicationGroupItem,
  PublicationGroupUpdateBody,
  PublisherCandidatesQuery
} from '@/api/performance-v2-settings'
import {
  buildCreatePayload,
  buildUpdatePayload,
  validateGroupForm,
  type GroupForm
} from '../models/publication-group-core'
import type { GroupListController } from './useGroupList'
import type { ListChecksView } from '../models/publication-group-core'
import { isPresentValue } from '../models/valueGuards'

/** 提示面（结构兼容 ElMessage，便于单测注入 spy） */
export interface EditorMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 确认框面（结构兼容 ElMessageBox.confirm） */
export type EditorConfirmBox = (
  message: string,
  title: string,
  options: {
    confirmButtonText: string
    cancelButtonText: string
    type: 'info' | 'warning' | 'success' | 'error'
  }
) => Promise<unknown>

/** 未知结果冻结命令快照（旧 :1596-1602） */
export interface UnknownGroupCommand {
  mode: 'create' | 'update'
  groupId: unknown
  body: PublicationGroupCreateBody
  idempotencyKey: string
}

/** 编辑器字段错误视图 */
export type GroupFieldErrors = {
  name?: string
  period?: string
  publishers?: string
  members?: string
}

/** 注入选项（类型载体归本文件，useGroupEditor 转发导入，避免循环依赖） */
export interface UseGroupEditorOptions {
  api: {
    listMemberCandidates: (params: MemberCandidatesQuery) => Promise<unknown>
    listPublisherCandidates: (params?: PublisherCandidatesQuery) => Promise<unknown>
    createPublicationGroup: (body: PublicationGroupCreateBody, key?: string) => Promise<unknown>
    updatePublicationGroup: (
      groupId: number | string,
      body: PublicationGroupUpdateBody,
      key?: string
    ) => Promise<unknown>
  }
  /** 当前选中周期（仅编辑器打开期间取值；打开守卫保证有效期） */
  getPeriod: () => { periodType: string; periodKey: string } | null
  /** 列表诊断（未分组预填姓名来源，旧 staffNameFromChecks :1381-1386） */
  getChecks: () => ListChecksView
  /** 列表面（stale 刷新链消费 statusFilter/pagination/items/listError/loadList） */
  list: GroupListController
  /** 保存成功/stale 关单后的列表重载（旧 self.loadList()） */
  onLoadList: () => void
  /** 幂等键注入（缺省走 api 层 generateIdempotencyKey） */
  generateIdempotencyKey?: () => string
  /** 提示注入（缺省 ElMessage） */
  message?: EditorMessager
  /** 确认框注入（缺省 ElMessageBox.confirm） */
  confirm?: EditorConfirmBox
}

/** 注入的状态与方法（useGroupEditor 创建） */
export interface GroupEditorSubmitDeps {
  mode: Ref<'create' | 'update'>
  row: Ref<PublicationGroupItem | null>
  draft: { name: string; enabled: boolean }
  saving: Ref<boolean>
  reloading: Ref<boolean>
  refreshFailed: Ref<boolean>
  errors: Ref<string[]>
  fieldErrors: Ref<GroupFieldErrors>
  stale: Ref<boolean>
  frozen: Ref<boolean>
  unknownCommand: Ref<UnknownGroupCommand | null>
  unknownResultPending: Ref<boolean>
  messager: EditorMessager
  confirmBox: EditorConfirmBox
  options: Pick<UseGroupEditorOptions, 'api' | 'getPeriod' | 'onLoadList'>
  list: GroupListController
  generateKey: () => string
  buildEditorForm: () => GroupForm
  closeEditor: () => void
}

/** 提交管道返回面（并入 useGroupEditor 门面） */
export interface GroupEditorSubmitPipeline {
  submitEditor(): void
  doSave(): Promise<unknown>
  replayUnknownResult(): Promise<unknown>
  refreshAfterStale(): Promise<unknown>
}

export function createGroupEditorSubmit(deps: GroupEditorSubmitDeps): GroupEditorSubmitPipeline {
  function findFreshRow(): PublicationGroupItem | null {
    const target = deps.row.value
    if (!target || !isPresentValue(target.groupId)) return null
    return (
      deps.list.items.find(function (item) {
        return isPresentValue(item.groupId) && String(item.groupId) === String(target.groupId)
      }) || null
    )
  }

  /** 校验失败 → 字段映射（旧 :1556-1569；映射键含保持旧行为的 C6 复用码） */
  function submitEditor(): void {
    if (
      deps.saving.value ||
      deps.stale.value ||
      deps.frozen.value ||
      deps.unknownResultPending.value
    )
      return
    const validation = validate(deps.buildEditorForm())
    if (!validation) return
    const isUpdate = deps.mode.value === 'update'
    deps
      .confirmBox(
        isUpdate
          ? '确认保存该发布组的新版本？后端将重新校验每位发布人的发布权限。'
          : '确认创建该发布组？后端将重新校验每位发布人的发布权限。',
        isUpdate ? '保存发布组' : '创建发布组',
        { confirmButtonText: '确认', cancelButtonText: '取消', type: 'info' }
      )
      .then(
        function () {
          doSave()
        },
        function () {
          // 用户取消
        }
      )
  }

  /** 即时校验与字段分流（旧 :1554-1570）。通过时返回 true。 */
  function validate(form: GroupForm): boolean {
    const validation = validateGroupForm(form)
    if (!validation.valid) {
      deps.errors.value = []
      deps.fieldErrors.value = {}
      validation.errors.forEach(function (error) {
        const reason = reasonOf(error) || (error && error.code)
        if (
          reason === 'PERF_PUBLISHER_REQUIRED' ||
          reason === 'PERF_PUBLISHER_PERMISSION_INVALID'
        ) {
          deps.fieldErrors.value.publishers = error.message
        } else if (
          reason === 'PERF_GROUP_MEMBER_REQUIRED' ||
          reason === 'PERF_STAFF_GROUP_DUPLICATE'
        ) {
          deps.fieldErrors.value.members = error.message
        } else {
          deps.fieldErrors.value.name = error.message
        }
      })
      return false
    }
    return true
  }

  function doSave(): Promise<unknown> {
    const isUpdate = deps.mode.value === 'update'
    const period = deps.options.getPeriod() as { periodType: string; periodKey: string }
    const idempotencyKey = deps.generateKey()
    // 每个新逻辑命令一个新幂等键；完整选择由编辑器 selections 给出（旧 :1588-1595）
    const body =
      isUpdate && deps.row.value
        ? buildUpdatePayload(deps.buildEditorForm(), period, deps.row.value.version as number)
        : buildCreatePayload(deps.buildEditorForm(), period)
    deps.unknownCommand.value = {
      mode: deps.mode.value,
      groupId: isUpdate && deps.row.value ? deps.row.value.groupId : null,
      body: JSON.parse(JSON.stringify(body)) as PublicationGroupCreateBody,
      idempotencyKey: idempotencyKey
    }
    deps.saving.value = true
    deps.errors.value = []
    deps.fieldErrors.value = {}
    deps.stale.value = false
    deps.frozen.value = false
    deps.unknownResultPending.value = false
    const request =
      isUpdate && deps.row.value
        ? deps.options.api.updatePublicationGroup(
            deps.row.value.groupId as number | string,
            body as PublicationGroupUpdateBody,
            idempotencyKey
          )
        : deps.options.api.createPublicationGroup(
            body as PublicationGroupCreateBody,
            idempotencyKey
          )
    return request.then(
      function () {
        deps.saving.value = false
        deps.unknownCommand.value = null
        deps.closeEditor()
        deps.options.onLoadList()
        deps.messager.success(isUpdate ? '发布组已更新' : '发布组已创建')
        return null
      },
      function (error) {
        deps.saving.value = false
        if (isUnknownResultError(preservedResultOf(error))) {
          // 未知结果：保留冻结命令供同参重放（旧 :1622-1626）
          deps.unknownResultPending.value = true
          return null
        }
        deps.unknownCommand.value = null
        applyEditorError(error)
        return null
      }
    )
  }

  /** 同 method/path/groupId/body/幂等键原样重放（旧 :1631-1661） */
  function replayUnknownResult(): Promise<unknown> {
    const cmd = deps.unknownCommand.value
    if (!cmd) return Promise.resolve()
    deps.saving.value = true
    deps.unknownResultPending.value = false
    deps.errors.value = []
    deps.fieldErrors.value = {}
    const request =
      cmd.mode === 'update'
        ? deps.options.api.updatePublicationGroup(
            cmd.groupId as number | string,
            // update 命令冻结的是 buildUpdatePayload 产物，含 expectedVersion
            cmd.body as PublicationGroupUpdateBody,
            cmd.idempotencyKey
          )
        : deps.options.api.createPublicationGroup(cmd.body, cmd.idempotencyKey)
    return request.then(
      function () {
        deps.saving.value = false
        deps.unknownCommand.value = null
        deps.closeEditor()
        deps.options.onLoadList()
        deps.messager.success(cmd.mode === 'update' ? '发布组已更新' : '发布组已创建')
        return null
      },
      function (error) {
        deps.saving.value = false
        if (isUnknownResultError(preservedResultOf(error))) {
          deps.unknownResultPending.value = true
          return null
        }
        deps.unknownCommand.value = null
        applyEditorError(error)
        return null
      }
    )
  }

  /** 稳定业务错误 → 字段/区域映射（旧 :1662-1700，逐分支一致） */
  function applyEditorError(error: unknown): void {
    const result = preservedResultOf(error)
    const code = reasonOf(result) || 'UNKNOWN'
    if (isStaleVersionError(result)) {
      deps.stale.value = true
      deps.errors.value = ['数据已被他人更新，请刷新权威数据后重新确认']
      return
    }
    if (isFrozenError(result)) {
      deps.frozen.value = true
      deps.errors.value = [messageOf(result)]
      return
    }
    if (isPermissionError(result)) {
      deps.errors.value = ['无权限执行该操作']
      return
    }
    switch (code) {
      case 'PERF_PUBLISHER_PERMISSION_INVALID':
        deps.fieldErrors.value.publishers = '存在发布人发布权限无效，后端已拒绝本次保存'
        break
      case 'PERF_STAFF_GROUP_DUPLICATE':
        deps.fieldErrors.value.members = '存在员工已属于同周期的其他发布组'
        break
      case 'PERF_GROUP_MEMBER_REQUIRED':
        deps.fieldErrors.value.members = '发布组至少需要一名员工成员'
        break
      case 'PERF_PERIOD_REQUIRED':
      case 'PERF_INVALID_PERIOD':
      case 'PERF_PERIOD_NOT_FOUND':
        deps.fieldErrors.value.period = messageOf(result)
        break
      default:
        deps.errors.value = [messageOf(result)]
    }
  }

  /**
   * PERF_STALE_VERSION 恢复：草稿保留，刷新权威数据（旧 :1702-1752）。
   * 被过滤隐藏的组触发无过滤重载链（旧 :1721-1741）。
   */
  function refreshAfterStale(): Promise<unknown> {
    const savedFilter = deps.list.statusFilter
    deps.reloading.value = true
    deps.refreshFailed.value = false
    return deps.list
      .loadList()
      .then(function () {
        if (deps.list.listError) {
          // 权威刷新失败：保持 stale 锁以便重试，绝不拿旧列表数据关单
          deps.reloading.value = false
          deps.refreshFailed.value = true
          deps.errors.value = ['刷新权威数据失败，请稍后重试']
          return null
        }
        if (deps.mode.value === 'update' && deps.row.value) {
          const fresh = findFreshRow()
          if (!fresh && savedFilter) {
            deps.list.statusFilter = ''
            deps.list.pagination.page = 1
            return deps.list.loadList().then(function () {
              if (deps.list.listError) {
                // 无过滤重载也失败：恢复用户过滤视图并报刷新失败
                deps.list.statusFilter = savedFilter
                deps.reloading.value = false
                deps.refreshFailed.value = true
                deps.errors.value = ['刷新权威数据失败，请稍后重试']
                return null
              }
              resolveFreshRowAfterStale(savedFilter)
              deps.reloading.value = false
              return null
            })
          }
          resolveFreshRowAfterStale(savedFilter)
        } else {
          deps.stale.value = false
        }
        deps.reloading.value = false
        return null
      })
      .catch(function () {
        deps.reloading.value = false
        deps.refreshFailed.value = true
        deps.errors.value = ['刷新权威数据失败，请稍后重试']
        return null
      })
  }

  /** 应用刷新后的权威行（或组已消失时关单，旧 :1754-1774） */
  function resolveFreshRowAfterStale(savedFilter: string): void {
    const fresh = findFreshRow()
    if (fresh) {
      // 草稿保留；新权威版本仅在下次显式保存（新命令新键）时生效
      deps.row.value = fresh
      deps.stale.value = false
      if (savedFilter) {
        deps.list.statusFilter = savedFilter
        deps.list.pagination.page = 1
        deps.list.loadList()
      }
    } else {
      deps.closeEditor()
      deps.messager.warning('该发布组已不在当前周期列表中')
    }
  }

  return { submitEditor, doSave, replayUnknownResult, refreshAfterStale }
}
