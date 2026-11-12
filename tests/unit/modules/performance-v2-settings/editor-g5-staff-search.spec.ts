/**
 * T-0038 G5 员工考核配置编辑器 composable 单测（考核人远程搜索域）
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/employees/EmployeeConfigEditor.vue
 *   :1277-1298（searchStaff，seq 乱序保护）
 *   :1307-1316（rememberSelectedStaff，已选缓存）
 *   :733-753（staffOptionsView，合并去重）
 * 后端未启动（D19）：listStaffCandidates 以 vi.fn 注入，不依赖真实网络。
 */
import { describe, expect, it, vi } from 'vitest'
import { useStaffRemoteSearch } from '@/modules/performance-v2-settings/composables/useStaffRemoteSearch'
import type { StaffCandidatesData } from '@/api/performance-v2-settings'

/** 让一条已决/未决 promise 的 then 链在事件循环中走完 */
function flush(): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

function candidatesData(
  list: Array<{ staffId: number | string; staffName?: string }>
): StaffCandidatesData {
  return { list: list as StaffCandidatesData['list'], total: list.length }
}

function makeSearch(fetchCandidates: ReturnType<typeof vi.fn>) {
  return useStaffRemoteSearch({
    fetchCandidates: fetchCandidates as unknown as (params: {
      staffName: string
      pageSize: number
    }) => Promise<StaffCandidatesData>
  })
}

describe('T-0038 G5 useStaffRemoteSearch（旧 EmployeeConfigEditor.vue searchStaff/已选缓存/staffOptionsView）', () => {
  it('远程搜索：pageSize 固定 20，候选进入合并视图（旧 :1286）', async () => {
    const fetch = vi.fn().mockResolvedValue(
      candidatesData([
        { staffId: 1, staffName: '张三' },
        { staffId: 2, staffName: '李四' }
      ])
    )
    const search = makeSearch(fetch)

    search.search('张')
    await flush()

    expect(fetch).toHaveBeenCalledWith({ staffName: '张', pageSize: 20 })
    expect(search.staffOptionsView.value).toEqual([
      { staffId: 1, staffName: '张三' },
      { staffId: 2, staffName: '李四' }
    ])
    expect(search.staffSearchLoading.value).toBe(false)
  })

  it('seq 乱序保护：旧搜索的迟到响应绝不覆盖新搜索的候选列表（旧 :1289）', async () => {
    let releaseFirst: (data: StaffCandidatesData) => void = () => {}
    const first = new Promise<StaffCandidatesData>((resolve) => {
      releaseFirst = resolve
    })
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce(candidatesData([{ staffId: 9, staffName: '新结果' }]))
    const search = makeSearch(fetch)

    search.search('旧关键词')
    search.search('新关键词')
    await flush()
    // 新搜索结果已生效
    expect(search.staffOptionsView.value).toEqual([{ staffId: 9, staffName: '新结果' }])

    releaseFirst(candidatesData([{ staffId: 1, staffName: '旧结果' }]))
    await flush()
    // 迟到的旧响应被丢弃
    expect(search.staffOptionsView.value).toEqual([{ staffId: 9, staffName: '新结果' }])
  })

  it('空关键词清空候选；失败保留旧候选并结束 loading（旧 :1280-1282, :1292-1297）', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(candidatesData([{ staffId: 3, staffName: '王五' }]))
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(candidatesData([{ staffId: 4, staffName: '孙七' }]))
    const search = makeSearch(fetch)

    search.search('王')
    await flush()
    expect(search.staffOptionsView.value).toEqual([{ staffId: 3, staffName: '王五' }])

    // 失败：旧候选保持原样、仅结束 loading
    search.search('王')
    await flush()
    expect(search.staffOptionsView.value).toEqual([{ staffId: 3, staffName: '王五' }])
    expect(search.staffSearchLoading.value).toBe(false)

    // 空关键词：清空候选且不发起请求
    const callsBefore = fetch.mock.calls.length
    search.search('')
    expect(search.staffOptionsView.value).toEqual([])
    expect(fetch.mock.calls.length).toBe(callsBefore)

    search.search('孙')
    await flush()
    expect(search.staffOptionsView.value).toEqual([{ staffId: 4, staffName: '孙七' }])
  })

  it('已选缓存：首见姓名定格、可后补空姓名、绝不按姓名回填（旧 :1307-1316）', async () => {
    const fetch = vi.fn().mockResolvedValue(candidatesData([{ staffId: 5, staffName: '赵六' }]))
    const search = makeSearch(fetch)

    search.rememberSelectedStaff(5, '')
    expect(search.staffOptionsView.value).toEqual([{ staffId: 5, staffName: '' }])

    search.search('赵')
    await flush()
    // 候选命中后以候选姓名后补（仅在缓存姓名为空时）
    search.rememberSelectedStaff(5, '赵六')
    expect(search.staffOptionsView.value).toEqual([{ staffId: 5, staffName: '赵六' }])
    // 已有姓名不被覆盖
    search.rememberSelectedStaff(5, '别人')
    expect(search.staffOptionsView.value).toEqual([{ staffId: 5, staffName: '赵六' }])
    // 空 id 绝不入缓存
    search.rememberSelectedStaff('', '幽灵')
    search.rememberSelectedStaff(null, '幽灵')
    expect(search.staffOptionsView.value).toEqual([{ staffId: 5, staffName: '赵六' }])
    expect(search.candidateNameOf(999)).toBe('')
  })

  it('合并去重：候选在前、已提交缓存补后（旧 :733-753），搜索替换列表后已选行仍可见', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        candidatesData([
          { staffId: 5, staffName: '赵六' },
          { staffId: 7, staffName: '钱七' }
        ])
      )
      .mockResolvedValue(candidatesData([{ staffId: 7, staffName: '钱七' }]))
    const search = makeSearch(fetch)

    search.search('赵')
    await flush()
    search.rememberSelectedStaff(5, '赵六')

    // 新一轮搜索只剩钱七：赵六经缓存保持可见，钱七不重复
    search.search('钱')
    await flush()
    expect(search.staffOptionsView.value).toEqual([
      { staffId: 7, staffName: '钱七' },
      { staffId: 5, staffName: '赵六' }
    ])
  })

  it('reset：清空候选与已选缓存（动态路由重初始化用）', async () => {
    const fetch = vi.fn().mockResolvedValue(candidatesData([{ staffId: 1, staffName: '张三' }]))
    const search = makeSearch(fetch)
    search.search('张')
    await flush()
    search.rememberSelectedStaff(1, '张三')
    search.reset()
    expect(search.staffOptionsView.value).toEqual([])
    expect(search.staffSearchLoading.value).toBe(false)
  })
})
