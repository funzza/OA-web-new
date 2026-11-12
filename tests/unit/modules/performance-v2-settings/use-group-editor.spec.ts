/**
 * useGroupEditor 单元测试（T-0038 G7）
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （基准 commit 76d3468）编辑器段 :1276-1774：打开预置、表单校验字段映射、
 * 未知结果冻结命令同键重放、stale 草稿保留 + 无过滤重载链（:1721-1741）、
 * 错误 reason→字段映射（:1662-1700）。rejection 以新 http 层 BusinessError
 * 形状（原始 Result 挂 .raw）注入并验证 preservedResultOf 归一化。
 * 不依赖真实后端（D19）。
 */
import { describe, expect, it, vi } from 'vitest'
import { useGroupEditor } from '@/modules/performance-v2-settings/composables/useGroupEditor'
import { useGroupList } from '@/modules/performance-v2-settings/composables/useGroupList'
import { parseListChecks } from '@/modules/performance-v2-settings/models/publication-group-core'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 组列表行（聚合 version 为 PUT expectedVersion 唯一来源） */
const GROUP_ROW = {
  groupId: 1,
  name: '甲组',
  version: 3,
  enabled: true,
  memberCount: 2,
  publishers: [
    { staffId: 9, name: '发布人九', publicationPermissionValid: true },
    { staffId: 10, name: '发布人十', publicationPermissionValid: false }
  ],
  members: [
    { staffId: 1, name: '张三' },
    { staffId: 2, name: '李四' }
  ]
}

/** 新 http 层 BusinessError 形状（原始 Result 挂 .raw） */
function businessError(reasonCode: string, message = '后端拒绝') {
  const raw = { code: -1, message: message, data: { reasonCode: reasonCode } }
  return { code: -1, message: message, raw: raw, name: 'BusinessError' }
}

interface EditorDepsOptions {
  rowHiddenOnFirstLoad?: boolean
}

function setup(options: EditorDepsOptions = {}) {
  let keySeq = 0
  let listCall = 0
  const rowHiddenOnFirstLoad = options.rowHiddenOnFirstLoad === true
  const api = {
    listMemberCandidates: vi.fn<(params?: unknown) => Promise<unknown>>(function () {
      return Promise.resolve({
        items: [{ staffId: 1, name: '张三', groups: [{ groupId: 2, name: '乙组' }] }],
        page: 1,
        pageSize: 20,
        total: 1,
        hasNext: false
      })
    }),
    listPublisherCandidates: vi.fn<(params?: unknown) => Promise<unknown>>(function () {
      return Promise.resolve({
        items: [{ staffId: 9, name: '发布人九' }],
        page: 1,
        pageSize: 20,
        total: 1,
        hasNext: false
      })
    }),
    createPublicationGroup: vi.fn<(body?: unknown, key?: string) => Promise<unknown>>(function () {
      return Promise.resolve({ groupId: 11 })
    }),
    updatePublicationGroup: vi.fn<
      (groupId?: unknown, body?: unknown, key?: string) => Promise<unknown>
    >(function () {
      return Promise.resolve({ groupId: 1 })
    })
  }
  const listPublicationGroups = vi.fn<(params?: unknown) => Promise<unknown>>(function () {
    listCall++
    const items = rowHiddenOnFirstLoad && listCall === 1 ? [] : [GROUP_ROW]
    return Promise.resolve({ items: items, total: items.length, hasNext: false, checks: {} })
  })
  const list = useGroupList({
    listPublicationGroups: listPublicationGroups as unknown as Parameters<
      typeof useGroupList
    >[0]['listPublicationGroups'],
    getPeriod: () => PERIOD
  })
  const messages: string[] = []
  const messager = {
    success: vi.fn(function (m: string) {
      messages.push(m)
    }),
    warning: vi.fn(),
    error: vi.fn()
  }
  const editor = useGroupEditor({
    api: api as unknown as Parameters<typeof useGroupEditor>[0]['api'],
    getPeriod: () => PERIOD,
    getChecks: () =>
      parseListChecks({ unassignedStaffCount: 1, unassignedStaff: [{ staffId: 7, name: '小七' }] }),
    list: list,
    onLoadList: function () {
      list.loadList()
    },
    generateIdempotencyKey: function () {
      keySeq++
      return 'KEY-' + keySeq
    },
    message: messager,
    confirm: () => Promise.resolve()
  })
  return {
    editor: editor,
    api: api,
    list: list,
    messager: messager,
    listPublicationGroups: listPublicationGroups
  }
}

describe('T-0038 G7 useGroupEditor（对照旧 PublicationGroups.vue 编辑器段 :1276-1774）', function () {
  it('openCreate：默认草稿 + 未分组预填姓名来自 checks（旧 :1277-1290/:1381-1386）', async function () {
    const { editor, api } = setup()
    editor.openCreate(7)
    expect(editor.mode).toBe('create')
    expect(editor.visible).toBe(true)
    expect(editor.draft.name).toBe('')
    expect(editor.draft.enabled).toBe(true)
    const selectionKeys = Object.keys(editor.memberSelection)
    expect(selectionKeys).toEqual(['7'])
    expect(editor.memberSelection['7'].name).toBe('小七')
    // 两路候选首页加载（成员带周期双键、发布人无周期键）
    await Promise.resolve()
    await Promise.resolve()
    expect(api.listMemberCandidates).toHaveBeenCalledWith(
      expect.objectContaining({
        periodType: 'MONTHLY',
        periodKey: '2026-08',
        page: 1,
        pageSize: 20
      })
    )
    expect(api.listPublisherCandidates).toHaveBeenCalledWith({ page: 1, pageSize: 20 })
  })

  it('openUpdate：预置权威发布人（含失效事实）与成员；enabled!==false（旧 :1291-1316）', async function () {
    const { editor } = setup()
    editor.openUpdate({ ...GROUP_ROW, enabled: false } as never)
    expect(editor.mode).toBe('update')
    expect(editor.draft.name).toBe('甲组')
    expect(editor.draft.enabled).toBe(false)
    expect(editor.publisherSelection['9'].publicationPermissionValid).toBe(true)
    expect(editor.publisherSelection['10'].publicationPermissionValid).toBe(false)
    expect(editor.selectedPublisherCount).toBe(2)
    expect(editor.invalidConfiguredPublishers).toHaveLength(1)
    expect(
      editor.selectedMemberRows.map(function (m) {
        return m.staffId
      })
    ).toEqual([1, 2])
  })

  it('submitEditor 校验字段映射：缺发布人归 publishers、缺成员归 members（旧 :1559-1568）', function () {
    const { editor } = setup()
    editor.openCreate(null)
    editor.draft.name = '测试组'
    editor.submitEditor()
    expect(editor.fieldErrors.publishers).toBe('至少选择一名发布人')
    expect(editor.fieldErrors.members).toBe('发布组至少需要一名员工成员')
    // 补齐发布人与成员后校验通过并进入确认框 → doSave
    editor.togglePublisher({ staffId: 9, name: '九' })
    editor.toggleMember({ staffId: 1, name: '张三' })
    editor.submitEditor()
  })

  it('submitEditor：组名缺失归 name 字段（旧 :1559-1568）', function () {
    const { editor, api } = setup()
    editor.openCreate(null)
    editor.togglePublisher({ staffId: 9, name: '九' })
    editor.toggleMember({ staffId: 1, name: '张三' })
    editor.submitEditor()
    expect(editor.fieldErrors.name).toBe('请填写发布组名称')
    expect(api.createPublicationGroup).not.toHaveBeenCalled()
  })

  it('doSave 创建：完整配置无 expectedVersion + 每命令新幂等键 + 命令快照深拷贝（旧 :1584-1612）', async function () {
    const { editor, api, messager } = setup()
    editor.openCreate(null)
    editor.draft.name = '  新组  '
    editor.togglePublisher({ staffId: 9, name: '九' })
    editor.toggleMember({ staffId: 1, name: '张三' })
    await editor.doSave()
    expect(api.createPublicationGroup).toHaveBeenCalledTimes(1)
    const args = api.createPublicationGroup.mock.calls[0]
    const body = args[0] as Record<string, unknown>
    expect(body).toEqual({
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
      name: '新组', // buildCreatePayload trim
      publisherIds: [9],
      staffIds: [1],
      enabled: true
    })
    expect(Object.prototype.hasOwnProperty.call(body, 'expectedVersion')).toBe(false)
    expect(args[1]).toBe('KEY-1')
    expect(editor.unknownCommand).toBeNull()
    expect(editor.visible).toBe(false)
    expect(messager.success).toHaveBeenCalledWith('发布组已创建')
  })

  it('doSave 更新：expectedVersion 来自列表行聚合 version（旧 :1594-1595/模型 :122-126）', async function () {
    const { editor, api } = setup()
    editor.openUpdate(GROUP_ROW as never)
    await editor.doSave()
    const body = api.updatePublicationGroup.mock.calls[0][1] as Record<string, unknown>
    expect(body.expectedVersion).toBe(3)
    expect(api.updatePublicationGroup.mock.calls[0][0]).toBe(1)
  })

  it('未知传输失败：冻结命令同键同载荷重放（旧 :1620-1629/:1631-1661）', async function () {
    const { editor, api, messager } = setup()
    editor.openCreate(null)
    editor.draft.name = '新组'
    editor.togglePublisher({ staffId: 9, name: '九' })
    editor.toggleMember({ staffId: 1, name: '张三' })
    api.createPublicationGroup.mockImplementationOnce(function () {
      // 传输失败无数值 code → 业务结果未知
      return Promise.reject({ message: '网络请求超时！' })
    })
    await editor.doSave()
    expect(editor.unknownResultPending).toBe(true)
    const frozen = editor.unknownCommand
    expect(frozen).toBeTruthy()
    expect(frozen?.mode).toBe('create')
    expect(frozen?.idempotencyKey).toBe('KEY-1')
    expect((frozen?.body as Record<string, unknown>).name).toBe('新组')
    // 同键同载荷重放成功
    await editor.replayUnknownResult()
    expect(api.createPublicationGroup).toHaveBeenLastCalledWith(frozen?.body, 'KEY-1')
    expect(editor.unknownResultPending).toBe(false)
    expect(editor.unknownCommand).toBeNull()
    expect(editor.visible).toBe(false)
    expect(messager.success).toHaveBeenCalledWith('发布组已创建')
  })

  it('stale：草稿保留 + 刷新权威数据解除锁定（旧 :1666-1670/:1702-1774）', async function () {
    const { editor, api } = setup()
    editor.openUpdate(GROUP_ROW as never)
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_STALE_VERSION'))
    })
    await editor.doSave()
    expect(editor.stale).toBe(true)
    expect(editor.editorLocked).toBe(true)
    // draft 保留（row.name 未变，改一个值验证）
    editor.draft.name = '甲组-草稿'
    await editor.refreshAfterStale()
    expect(editor.stale).toBe(false)
    expect(editor.draft.name).toBe('甲组-草稿') // 草稿保留
    expect(editor.row?.version).toBe(3) // 权威行已更新
    expect(editor.editorLocked).toBe(false)
  })

  it('stale 组被状态过滤隐藏：清过滤无过滤重载 → 恢复原过滤视图（旧 :1721-1741）', async function () {
    const { editor, list, listPublicationGroups } = setup({ rowHiddenOnFirstLoad: true })
    editor.openUpdate(GROUP_ROW as never)
    editor.stale = true
    list.statusFilter = 'DISABLED'
    list.pagination.page = 2
    await editor.refreshAfterStale()
    // 第一次带过滤（无 fresh）→ 清过滤回第 1 页无过滤重载（fresh 命中）→ 恢复原过滤并重载
    expect(list.statusFilter).toBe('DISABLED')
    expect(list.pagination.page).toBe(1)
    const calls = listPublicationGroups.mock.calls
    expect(calls[1][0]).not.toHaveProperty('status')
    expect(calls[2][0]).toHaveProperty('status', 'DISABLED')
    expect(editor.stale).toBe(false)
  })

  it('stale 无过滤重载也失败：保持 stale 锁 + 恢复过滤 + 报刷新失败（旧 :1726-1737）', async function () {
    const { editor, list, listPublicationGroups } = setup({ rowHiddenOnFirstLoad: true })
    editor.openUpdate(GROUP_ROW as never)
    editor.stale = true
    list.statusFilter = 'DISABLED'
    listPublicationGroups.mockImplementationOnce(function () {
      return Promise.resolve({ items: [], total: 0, hasNext: false, checks: {} })
    })
    listPublicationGroups.mockImplementationOnce(function () {
      return Promise.reject({ code: -1, message: '服务不可用', data: {} })
    })
    await editor.refreshAfterStale()
    expect(list.statusFilter).toBe('DISABLED') // 原过滤视图恢复
    expect(editor.stale).toBe(true) // 锁保持
    expect(editor.refreshFailed).toBe(true)
    expect(editor.errors).toEqual(['刷新权威数据失败，请稍后重试'])
    expect(editor.editorLocked).toBe(true)
  })

  it('错误映射：frozen/权限/默认分支（旧 :1673-1699）', async function () {
    const { editor, api } = setup()
    editor.openUpdate(GROUP_ROW as never)
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_PERIOD_FROZEN', '周期已冻结'))
    })
    await editor.doSave()
    expect(editor.frozen).toBe(true)
    expect(editor.errors).toEqual(['周期已冻结'])
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_FORBIDDEN'))
    })
    await editor.doSave()
    expect(editor.errors).toEqual(['无权限执行该操作'])
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_SOMETHING_ELSE', '其他失败'))
    })
    await editor.doSave()
    expect(editor.errors).toEqual(['其他失败'])
  })

  it('错误映射：发布权限无效/成员重复/周期类归字段（旧 :1683-1696）', async function () {
    const { editor, api } = setup()
    editor.openUpdate(GROUP_ROW as never)
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_PUBLISHER_PERMISSION_INVALID'))
    })
    await editor.doSave()
    expect(editor.fieldErrors.publishers).toBe('存在发布人发布权限无效，后端已拒绝本次保存')
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_STAFF_GROUP_DUPLICATE'))
    })
    await editor.doSave()
    expect(editor.fieldErrors.members).toBe('存在员工已属于同周期的其他发布组')
    api.updatePublicationGroup.mockImplementationOnce(function () {
      return Promise.reject(businessError('PERF_INVALID_PERIOD', '周期无效'))
    })
    await editor.doSave()
    expect(editor.fieldErrors.period).toBe('周期无效')
  })

  it('关闭守卫：unknown 未决/保存中拒绝关闭（旧 :1335-1346）', function () {
    const { editor, messager } = setup()
    editor.openCreate(null)
    editor.unknownResultPending = true
    expect(editor.handleEditorClose()).toBe(false)
    expect(messager.warning).toHaveBeenCalledWith('保存结果未确认，请先使用相同参数重试')
    editor.unknownResultPending = false
    editor.saving = true
    expect(editor.handleEditorClose()).toBe(false)
    expect(messager.warning).toHaveBeenCalledWith('正在保存，请稍候')
    editor.saving = false
    expect(editor.handleEditorClose()).toBe(true)
  })

  it('关闭动画复位：unknown 命令存续时不清 pending（旧 :1347-1379）', function () {
    const { editor } = setup()
    editor.openCreate(null)
    editor.unknownResultPending = true
    editor.unknownCommand = {
      mode: 'create',
      groupId: null,
      body: {
        effectiveFromPeriod: PERIOD,
        name: 'x',
        publisherIds: [],
        staffIds: [],
        enabled: true
      },
      idempotencyKey: 'K'
    }
    editor.resetEditorState()
    expect(editor.unknownResultPending).toBe(true) // 命令未解决，状态存续
    editor.unknownCommand = null
    editor.resetEditorState()
    expect(editor.unknownResultPending).toBe(false)
  })
})
