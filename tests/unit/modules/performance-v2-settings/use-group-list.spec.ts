/**
 * useGroupList 单元测试（T-0038 G7）
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （基准 commit 76d3468）列表段 :1237-1275、周期切换重置 :1214-1220、
 * 当前页组行解析 :1199-1203 与重复入组展开 :1030-1035。不依赖真实后端（D19）。
 */
import { describe, expect, it, vi } from 'vitest'
import { useGroupList } from '@/modules/performance-v2-settings/composables/useGroupList'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

function makeDeps() {
  const listPublicationGroups = vi.fn<Parameters<typeof useGroupList>[0]['listPublicationGroups']>(
    function () {
      return Promise.resolve({
        items: [
          {
            groupId: 1,
            name: '甲组',
            version: 3,
            memberCount: 2,
            publishers: [{ staffId: 9, name: '发布人九', publicationPermissionValid: false }],
            members: [{ staffId: 1, name: '张三' }]
          },
          { groupId: 2, name: '乙组', version: 1, memberCount: 1, publishers: [], members: [] }
        ],
        total: 2,
        hasNext: false,
        checks: {
          unassignedStaffCount: 1,
          unassignedStaff: [{ staffId: 7, name: '小七' }],
          duplicateMemberStaffIds: [1],
          duplicateMemberships: [
            {
              staffId: 1,
              name: '张三',
              groups: [
                { groupId: 1, name: '甲组' },
                { groupId: 99, name: '不在页' }
              ]
            }
          ]
        }
      })
    }
  )
  const deps = {
    listPublicationGroups: listPublicationGroups,
    getPeriod: (): { periodType: string; periodKey: string } | null => PERIOD
  }
  return { deps: deps, listPublicationGroups: listPublicationGroups }
}

describe('T-0038 G7 useGroupList（对照旧 PublicationGroups.vue 列表段 :1237-1275）', function () {
  it('无有效周期 fail closed 不发请求（旧 :1240）', async function () {
    const { deps, listPublicationGroups } = makeDeps()
    deps.getPeriod = () => null
    const list = useGroupList(deps)
    await list.loadList()
    expect(listPublicationGroups).not.toHaveBeenCalled()
    expect(list.listLoading).toBe(false)
  })

  it('请求参数：周期双键+分页；状态过滤非空才携带（旧 :1244-1250）', async function () {
    const { deps, listPublicationGroups } = makeDeps()
    const list = useGroupList(deps)
    await list.loadList()
    expect(listPublicationGroups).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 1,
      pageSize: 10
    })
    list.statusFilter = 'FROZEN'
    await list.loadList()
    expect(listPublicationGroups).toHaveBeenLastCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 1,
      pageSize: 10,
      status: 'FROZEN'
    })
  })

  it('成功装配 items/total/hasNext/checks（旧 :1252-1258）', async function () {
    const { deps } = makeDeps()
    const list = useGroupList(deps)
    await list.loadList()
    expect(list.items).toHaveLength(2)
    expect(list.pagination.total).toBe(2)
    expect(list.pagination.hasNext).toBe(false)
    expect(list.checks.unassignedStaffCount).toBe(1)
    expect(list.checks.duplicateMemberStaffIds).toEqual([1])
    expect(list.listLoading).toBe(false)
    expect(list.listError).toBeNull()
  })

  it('错误分流：权限失败固定文案，其余 messageOf（旧 :1259-1266）', async function () {
    const { deps, listPublicationGroups } = makeDeps()
    const list = useGroupList(deps)
    listPublicationGroups.mockImplementationOnce(function () {
      return Promise.reject({ code: -1, message: 'x', data: { reasonCode: 'PERF_FORBIDDEN' } })
    })
    await list.loadList()
    expect(list.listError).toBe('无权限读取发布组配置')
    listPublicationGroups.mockImplementationOnce(function () {
      return Promise.reject({ code: -1, message: '服务不可用', data: {} })
    })
    await list.loadList()
    expect(list.listError).toBe('服务不可用')
  })

  it('状态过滤变化回第 1 页重载；翻页设置页码重载（旧 :1268-1275）', async function () {
    const { deps, listPublicationGroups } = makeDeps()
    const list = useGroupList(deps)
    list.pagination.page = 4
    list.statusFilter = 'ENABLED'
    list.handleStatusFilterChange()
    expect(list.pagination.page).toBe(1)
    await Promise.resolve()
    expect(listPublicationGroups).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, status: 'ENABLED' })
    )
    list.handlePageChange(3)
    expect(list.pagination.page).toBe(3)
    await Promise.resolve()
    expect(listPublicationGroups).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3 }))
  })

  it('周期切换重置：清过滤回第 1 页并重载（旧 onPeriodChanged :1214-1220，候选问题 C8 保持旧行为）', async function () {
    const { deps, listPublicationGroups } = makeDeps()
    const list = useGroupList(deps)
    list.statusFilter = 'DISABLED'
    list.pagination.page = 5
    list.resetForPeriodChange()
    expect(list.statusFilter).toBe('')
    expect(list.pagination.page).toBe(1)
    await Promise.resolve()
    expect(listPublicationGroups).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, periodKey: '2026-08' })
    )
  })

  it('groupRowOnPage 按 String(groupId) 匹配；重复入组行展开且页外组 row=null（旧 :1199-1203/:1030-1035）', async function () {
    const { deps } = makeDeps()
    const list = useGroupList(deps)
    await list.loadList()
    expect(list.groupRowOnPage('1')).toBeTruthy()
    expect(list.groupRowOnPage(99)).toBeNull()
    const rows = list.duplicateMembershipRows
    expect(rows).toHaveLength(2)
    expect(rows[0].row).toBeTruthy()
    expect(rows[1].group.groupId).toBe(99)
    expect(rows[1].row).toBeNull()
  })
})
