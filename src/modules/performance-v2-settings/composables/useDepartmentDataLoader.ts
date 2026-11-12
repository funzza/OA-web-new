/**
 * 部门考核设置页面数据装载工厂（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :569-662 的
 * loadAvailableSchemes/loadPageData 与 :774-784 的 reloadConfigOnly 拆出
 * （只读参照 76d3468 基准，行为零改动）；为守住单文件上限自 useDepartments
 * 再拆一层。
 *
 * 行为要点（对照旧源码）：
 * - 三路并发（旧 :594-662）：getDepartmentConfig + getOrganizationTree +
 *   loadAvailableSchemes；无有效周期直接 resolve 不发请求。
 * - 方案分页（旧 :569-593）：status=ENABLED，pageSize=100，hasNext 且页码
 *   <100 才翻页；items 非数组或 enabledVersionId 契约破坏
 *   （mapDepartmentSchemeOptions !ok）即整页失败，绝不静默过滤选项。
 * - 树失败 fail-closed（旧 :610-636）：treeError 通用文案（不重复后端
 *   message），departments 清空，绝不把空树并成合法目录数据。
 * - N+1 组织详情（旧 :639-645）：逐 org getOrganizationDetail 保持契约
 *   原样，单点失败 → detail null（directoryUnknown，相关操作禁用）。
 * - 读失败分类（旧 :657-661）：权限拒绝 → readPermissionDenied 面板；其余
 *   → loadError=messageOf。
 * - reloadConfigOnly（旧 :774-784）：复用已缓存树与详情，仅重拉配置行。
 */
import type { Ref } from 'vue'
import { isPermissionError, messageOf } from '@/modules/performance-shared'
import {
  getDepartmentConfig,
  getOrganizationDetail,
  getOrganizationTree,
  listDepartmentSchemes,
  type SchemeQuery
} from '@/api/performance-v2-settings'
import {
  flattenOrganizationTree,
  mapDepartmentSchemeOptions,
  mergeDepartmentDirectory,
  parseDepartmentConfigResult,
  type DepartmentConfigItem,
  type DepartmentSchemeRow,
  type DirectoryDetail,
  type DirectoryRow,
  type OrganizationNode
} from '../models/department-config-tree'
import { asEnvelope, preservedResultOf } from './useDepartmentEditor'

/** 页面注入的共享状态（全部由 useDepartments 持有） */
export interface DepartmentDataLoaderDeps {
  hasValidPeriod(): boolean
  /** 当前周期定位（CONFIG 页：取选中周期，hasValidPeriod 时调用） */
  currentPeriod(): { periodType: string; periodKey: string }
  /** 周期请求参数（方案分页查询用，旧 :573 self.getPeriodParams()） */
  getPeriodParams(): { periodType: string | null; periodKey: string | null }
  pageLoading: Ref<boolean>
  loadError: Ref<string | null>
  treeError: Ref<string | null>
  schemeLoadError: Ref<string | null>
  readPermissionDenied: Ref<boolean>
  organizationTree: Ref<OrganizationNode | OrganizationNode[] | null>
  detailByOrgId: Ref<Record<string, DirectoryDetail | null>>
  configItems: Ref<DepartmentConfigItem[]>
  schemes: Ref<DepartmentSchemeRow[]>
  departments: Ref<DirectoryRow[]>
}

export function createDepartmentDataLoader(deps: DepartmentDataLoaderDeps) {
  /** 部门方案分页加载（旧 :569-593 loadAvailableSchemes） */
  function loadAvailableSchemes(): Promise<DepartmentSchemeRow[]> {
    const collected: DepartmentSchemeRow[] = []
    function loadPage(page: number): Promise<DepartmentSchemeRow[]> {
      const params = Object.assign({}, deps.getPeriodParams(), {
        status: 'ENABLED',
        page: page,
        pageSize: 100
      }) as SchemeQuery
      return listDepartmentSchemes(params).then(function (data) {
        const pageData = data as { items?: unknown; hasNext?: unknown } | null
        if (!pageData || !Array.isArray(pageData.items)) throw new Error('部门方案响应无效')
        // 行身份契约（根 schemeId vs 可提交 enabledVersionId）：任一字段破坏
        // 即整页数据异常，绝不静默过滤选项列表（旧 :581-586）
        const rows = pageData.items as DepartmentSchemeRow[]
        if (!mapDepartmentSchemeOptions(rows).ok) {
          throw new Error('部门方案响应缺少已启用版本标识')
        }
        collected.push(...rows)
        if (pageData.hasNext === true && page < 100) return loadPage(page + 1)
        return collected
      })
    }
    return loadPage(1)
  }

  /** 页面三路并发加载（旧 :594-662 loadPageData） */
  function loadPageData(): Promise<void> {
    if (!deps.hasValidPeriod()) return Promise.resolve()
    deps.pageLoading.value = true
    deps.loadError.value = null
    deps.readPermissionDenied.value = false
    deps.treeError.value = null
    deps.schemeLoadError.value = null

    const selectedPeriod = deps.currentPeriod()
    const schemesPromise = loadAvailableSchemes().catch(function () {
      deps.schemeLoadError.value = '部门方案加载失败'
      return [] as DepartmentSchemeRow[]
    })
    // 普通目录读：全局拦截器只展示一次后端 message；页面保持通用 fail-closed
    // 文案 + 重试入口，绝不把空树并成合法目录数据（旧 :610-618 注释口径）
    const treePromise = getOrganizationTree().catch(function () {
      deps.treeError.value = '组织架构加载失败，请重试'
      return null
    })

    return Promise.all([
      getDepartmentConfig({
        periodType: selectedPeriod.periodType,
        periodKey: selectedPeriod.periodKey
      }),
      treePromise,
      schemesPromise
    ])
      .then(function (results) {
        const tree = results[1] as OrganizationNode | OrganizationNode[] | null
        const schemeRows = results[2]
        if (tree === null) {
          // 目录读取失败：fail closed，无残留行、无伪造空目录（旧 :629-636）
          deps.departments.value = []
          deps.pageLoading.value = false
          return
        }
        const configRows = parseDepartmentConfigResult(asEnvelope(results[0]), selectedPeriod)
        const directoryRows = flattenOrganizationTree(tree)
        // 逐 org 详情（N+1 保持契约原样）：单点失败 → detail null（不可配置）
        return Promise.all(
          directoryRows.map(function (row) {
            return getOrganizationDetail(row.orgId)
              .then(function (detail) {
                return { orgId: row.orgId, detail: detail }
              })
              .catch(function () {
                return { orgId: row.orgId, detail: null }
              })
          })
        ).then(function (details) {
          const nextDetailByOrgId: Record<string, DirectoryDetail | null> = {}
          details.forEach(function (result) {
            nextDetailByOrgId[String(result.orgId)] = result.detail
          })
          deps.organizationTree.value = tree
          deps.detailByOrgId.value = nextDetailByOrgId
          deps.configItems.value = configRows
          deps.schemes.value = schemeRows
          // 状态侧允许 null 值（详情加载失败的行），模型入参签名收紧为非空值类型
          deps.departments.value = mergeDepartmentDirectory(
            tree,
            nextDetailByOrgId as unknown as Record<string, DirectoryDetail>,
            configRows
          )
          deps.pageLoading.value = false
        })
      })
      .catch(function (error) {
        deps.pageLoading.value = false
        const preserved = preservedResultOf(error)
        if (isPermissionError(preserved)) deps.readPermissionDenied.value = true
        else deps.loadError.value = messageOf(preserved)
      })
  }

  /** 仅重载配置（旧 :774-784 reloadConfigOnly：复用树与详情缓存） */
  function reloadConfigOnly(): Promise<void> {
    const selectedPeriod = deps.currentPeriod()
    return getDepartmentConfig({
      periodType: selectedPeriod.periodType,
      periodKey: selectedPeriod.periodKey
    }).then(function (payload) {
      deps.configItems.value = parseDepartmentConfigResult(asEnvelope(payload), selectedPeriod)
      deps.departments.value = mergeDepartmentDirectory(
        deps.organizationTree.value,
        // 同上：null 值状态与收紧签名的边界 cast
        deps.detailByOrgId.value as unknown as Record<string, DirectoryDetail>,
        deps.configItems.value
      )
    })
  }

  return {
    loadAvailableSchemes,
    loadPageData,
    reloadConfigOnly
  }
}

export type DepartmentDataLoaderHandle = ReturnType<typeof createDepartmentDataLoader>
