/**
 * 员工考核配置编辑器——选项/组织树加载编排 composable（T-0038 G5）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * （只读参照 76d3468 基准）的 loadOptions 编排（:1078-1101）等价改写：
 * - 模板/个人方案选项：复用前置分组交付的 useOptionList（无状态过滤、
 *   pageSize=100、服务端分页、请求 token 防串扰、DATA_INVALID 可重试、
 *   已保存绑定保留提示行——旧 :1133-1165/:1195-1243/:827-857）；
 * - 发布组选项：`listPublicationGroups({ periodType, periodKey, status:
 *   'ENABLED', pageSize: 100 })`，失败静默（非致命，旧 :1088-1098）；
 * - 组织树：`getOrganizationTree` → 共享层 toOrgCascaderTree，失败置可
 *   重试行内态、空树显示诚实空态（旧 :1112-1124）。
 *
 * 抽取依据：400 行门禁（D18）要求编辑器视图收敛为纯编排，选项加载是
 * 旧页面 loadOptions 的独立职责块（核对表差异 §3.6）。
 */
import { ref, type Ref } from 'vue'
import { toOrgCascaderTree } from '@/modules/performance-shared'
import type { OrgCascaderNode } from '@/modules/performance-shared'
import {
  getOrganizationTree,
  listPersonalSchemes,
  listPublicationGroups,
  listTemplates
} from '@/api/performance-v2-settings'
import { useOptionList } from './useOptionList'
import type { ComputedRef } from 'vue'
import type { MappedOption, OptionState } from '../models/template-scheme-options'
import type { UseOptionListReturn } from './useOptionList'

/** 周期参数 getter（页面保证守卫通过后调用） */
export type PeriodParamsGetter = () => { periodType: string; periodKey: string }

/** composable 注入项 */
export interface UseEmployeeEditorOptionsSpec {
  /** 当前周期参数（旧 this.period 的 { periodType, periodKey } 投影） */
  period: PeriodParamsGetter
  /** 已保存模板绑定值来源（旧 this.form.templateId，保留提示行用） */
  savedTemplateId: () => unknown
  /** 已保存方案绑定值来源（旧 this.form.personalSchemeId） */
  savedSchemeId: () => unknown
}

export interface UseEmployeeEditorOptionsReturn {
  /** 模板选项管道（useOptionList 完整返回面） */
  templateOptionList: UseOptionListReturn
  templateOptionState: Ref<OptionState>
  templateOptionView: ComputedRef<MappedOption[]>
  /** 个人方案选项管道 */
  schemeOptionList: UseOptionListReturn
  schemeOptionState: Ref<OptionState>
  schemeOptionView: ComputedRef<MappedOption[]>
  /** 发布组选项（ENABLED，旧 publisherGroupOptions） */
  publisherGroupOptions: Ref<Array<{ groupId: number | string; name: string }>>
  /** 组织树级联选项（旧 orgTreeOptions） */
  orgTreeOptions: Ref<OrgCascaderNode[]>
  /** 组织树读取失败（可重试行内态，旧 orgTreeError） */
  orgTreeError: Ref<boolean>
  /** 组织树已加载（旧 orgTreeLoaded） */
  orgTreeLoaded: Ref<boolean>
  /** 组织树重试（旧 :394 重试按钮 → loadOrgTree） */
  loadOrgTree(): void
  /** 全量加载（旧 loadOptions :1078-1101：模板/方案首屏 + 发布组 + 组织树） */
  loadAll(): void
  /** 整体重置（动态路由参数变化时由视图调用） */
  reset(): void
}

export function useEmployeeEditorOptions(
  spec: UseEmployeeEditorOptionsSpec
): UseEmployeeEditorOptionsReturn {
  // ===== 模板/个人方案分页选项（复用 useOptionList；api 层已剥壳返回分页 data，回包封套供 mapOptionPage 校验） =====
  const templateOptionList = useOptionList({
    fetchPage: (params) => listTemplates(params).then((data) => ({ data })),
    period: spec.period,
    savedId: spec.savedTemplateId,
    noticeKey: '__bound_template_notice__',
    noticeLabelPrefix: '当前绑定版本 ID '
  })
  const schemeOptionList = useOptionList({
    fetchPage: (params) => listPersonalSchemes(params).then((data) => ({ data })),
    period: spec.period,
    savedId: spec.savedSchemeId,
    noticeKey: '__bound_scheme_notice__',
    noticeLabelPrefix: '当前绑定方案版本 ID '
  })

  // ===== 发布组与组织树（旧 :1088-1098/:1112-1124） =====
  const publisherGroupOptions = ref<Array<{ groupId: number | string; name: string }>>([])
  const orgTreeOptions = ref<OrgCascaderNode[]>([])
  const orgTreeError = ref(false)
  const orgTreeLoaded = ref(false)

  /** 发布组选项（ENABLED，pageSize=100；失败静默非致命） */
  function loadPublisherGroups(): void {
    listPublicationGroups({ ...spec.period(), status: 'ENABLED', pageSize: 100 })
      .then((data) => {
        publisherGroupOptions.value = (data && data.items) || []
      })
      .catch(() => {
        // 选项加载失败非致命（旧 :1096-1098 静默）
      })
  }

  /** 组织树读取（共享层转换；失败置可重试行内态，绝不静默空白） */
  function loadOrgTree(): void {
    orgTreeError.value = false
    getOrganizationTree()
      .then((data) => {
        orgTreeOptions.value = toOrgCascaderTree(data)
        orgTreeLoaded.value = true
      })
      .catch(() => {
        // 普通读：全局拦截器已展示一次后端消息；页面持有可重试行内态（旧 :1118-1123）
        orgTreeError.value = true
        orgTreeLoaded.value = true
      })
  }

  /** 全量加载（旧 loadOptions：模板/方案各自加载第 1 页 + 发布组 + 组织树） */
  function loadAll(): void {
    templateOptionList.load(true)
    schemeOptionList.load(true)
    loadPublisherGroups()
    loadOrgTree()
  }

  /** 整体重置（动态路由参数变化时由视图调用） */
  function reset(): void {
    templateOptionList.reset()
    schemeOptionList.reset()
    publisherGroupOptions.value = []
    orgTreeOptions.value = []
    orgTreeError.value = false
    orgTreeLoaded.value = false
  }

  return {
    templateOptionList,
    templateOptionState: templateOptionList.state,
    templateOptionView: templateOptionList.optionsView,
    schemeOptionList,
    schemeOptionState: schemeOptionList.state,
    schemeOptionView: schemeOptionList.optionsView,
    publisherGroupOptions,
    orgTreeOptions,
    orgTreeError,
    orgTreeLoaded,
    loadOrgTree,
    loadAll,
    reset
  }
}
