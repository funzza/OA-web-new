/**
 * T-0038 G5 员工考核配置编辑器 composable 单测（选项/组织树加载编排域）
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/employees/EmployeeConfigEditor.vue
 *   :1078-1101（loadOptions 编排）/:1088-1098（发布组 ENABLED 失败静默）
 *   /:1112-1124（组织树转换与失败/空态）
 * 后端未启动（D19）：api 一律 vi.mock 注入，不依赖真实网络。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/api/performance-v2-settings', () => ({
  listTemplates: vi.fn(),
  listPersonalSchemes: vi.fn(),
  listPublicationGroups: vi.fn(),
  getOrganizationTree: vi.fn()
}))

import {
  getOrganizationTree,
  listPersonalSchemes,
  listPublicationGroups,
  listTemplates
} from '@/api/performance-v2-settings'
import type { SchemePageData, TemplateListData } from '@/api/performance-v2-settings'
import { useEmployeeEditorOptions } from '@/modules/performance-v2-settings/composables/useEmployeeEditorOptions'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 选项分页信封（axios 风格封套，mapOptionPage 按冻结契约校验） */
function optionEnvelope(
  items: Array<{ id?: number; name?: string; enabledVersionId?: number | null }>
): TemplateListData & SchemePageData {
  return {
    items,
    total: items.length,
    data: { items, page: 1, pageSize: 100, total: items.length, hasNext: false }
  } as TemplateListData & SchemePageData
}

function flush(): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

describe('T-0038 G5 useEmployeeEditorOptions（旧 EmployeeConfigEditor.vue loadOptions :1078-1101）', () => {
  beforeEach(() => {
    vi.mocked(listTemplates).mockResolvedValue(optionEnvelope([]))
    vi.mocked(listPersonalSchemes).mockResolvedValue(optionEnvelope([]))
    vi.mocked(listPublicationGroups).mockResolvedValue({ items: [] })
    vi.mocked(getOrganizationTree).mockResolvedValue({ orgId: 1 })
  })

  it('loadAll 四路并发：模板/方案无状态过滤 page1/pageSize100，发布组 ENABLED+100（契约零改动）', async () => {
    const options = useEmployeeEditorOptions({
      period: () => PERIOD,
      savedTemplateId: () => null,
      savedSchemeId: () => null
    })
    options.loadAll()
    await flush()

    expect(listTemplates).toHaveBeenCalledWith({ ...PERIOD, page: 1, pageSize: 100 })
    expect(listPersonalSchemes).toHaveBeenCalledWith({ ...PERIOD, page: 1, pageSize: 100 })
    expect(listPublicationGroups).toHaveBeenCalledWith({
      ...PERIOD,
      status: 'ENABLED',
      pageSize: 100
    })
    expect(getOrganizationTree).toHaveBeenCalledTimes(1)
    expect(options.orgTreeLoaded.value).toBe(true)
    expect(options.orgTreeError.value).toBe(false)
  })

  it('模板/方案选项经冻结契约解析：enabledVersionId 行映射为选项，保留提示行依 savedId 生效', async () => {
    vi.mocked(listTemplates).mockResolvedValue(
      optionEnvelope([{ id: 1, name: '月度模板', enabledVersionId: 55 }])
    )
    vi.mocked(listPersonalSchemes).mockResolvedValue(
      optionEnvelope([{ id: 2, name: '销售方案', enabledVersionId: null }])
    )
    const options = useEmployeeEditorOptions({
      period: () => PERIOD,
      savedTemplateId: () => 55,
      savedSchemeId: () => 88
    })
    options.loadAll()
    await flush()

    expect(options.templateOptionView.value).toEqual([
      { key: 1, label: '月度模板', value: 55, selectable: true }
    ])
    // 已保存方案版本不在本期可选项中 → 列头保留禁用提示行（旧 :843-857）；
    // enabledVersionId=null 行照常映射为禁用"本期尚未启用"选项（哨兵值，绝不提交）
    expect(options.schemeOptionView.value).toEqual([
      {
        key: '__bound_scheme_notice__',
        label: '当前绑定方案版本 ID 88（本期不可选，需核对）',
        value: 88,
        selectable: false
      },
      { key: 2, label: '销售方案（本期尚未启用）', value: '__UNAVAILABLE_2__', selectable: false }
    ])
  })

  it('组织树：经共享层 toOrgCascaderTree 转换；失败置可重试错误行（旧 :1112-1124）', async () => {
    vi.mocked(getOrganizationTree).mockResolvedValue({
      orgId: 'o1',
      shortName: '工程部',
      fullName: '工程管理部',
      subOrgs: []
    })
    const options = useEmployeeEditorOptions({
      period: () => PERIOD,
      savedTemplateId: () => null,
      savedSchemeId: () => null
    })
    options.loadAll()
    await flush()
    // 空 subOrgs 不产出 children 键（共享层转换行为）
    expect(options.orgTreeOptions.value).toEqual([{ orgId: 'o1', orgName: '工程部' }])

    vi.mocked(getOrganizationTree).mockRejectedValueOnce(new Error('boom'))
    options.loadOrgTree()
    await flush()
    expect(options.orgTreeError.value).toBe(true)
    expect(options.orgTreeLoaded.value).toBe(true)
  })

  it('发布组失败静默不致命（旧 :1096-1098）；reset 复位全部选项状态', async () => {
    vi.mocked(listPublicationGroups).mockRejectedValueOnce(new Error('boom'))
    const options = useEmployeeEditorOptions({
      period: () => PERIOD,
      savedTemplateId: () => null,
      savedSchemeId: () => null
    })
    options.loadAll()
    await flush()
    expect(options.publisherGroupOptions.value).toEqual([])
    expect(options.orgTreeLoaded.value).toBe(true)

    options.loadAll()
    await flush()
    options.publisherGroupOptions.value = [{ groupId: 1, name: '一组' }]
    options.reset()
    expect(options.publisherGroupOptions.value).toEqual([])
    expect(options.orgTreeOptions.value).toEqual([])
    expect(options.orgTreeError.value).toBe(false)
    expect(options.orgTreeLoaded.value).toBe(false)
    expect(options.templateOptionState.value.loadedOnce).toBe(false)
    expect(options.schemeOptionState.value.loadedOnce).toBe(false)
  })
})
