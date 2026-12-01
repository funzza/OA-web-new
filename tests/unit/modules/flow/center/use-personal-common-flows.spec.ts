import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import type { FlowCateWfGroup } from '@/api/flow/center'
import { createMemoryStorage, createSwLocalStorage, type SwStorageLike } from '@/core/storage'
import {
  DEFERRED_LEGACY_FLOW_PATHS,
  buildFlowDetailPath,
  buildFlowLaunchPath,
  buildLegacyOaHashUrl,
  isDeferredLegacyFlowPath,
  normalizeFlowBaseUrl
} from '@/modules/flow/center/utils/flowCenterPure'
import {
  filterPersonalCommonWorkflows,
  normalizeHallGroups,
  resolvePersonalCommonWorkflows,
  resolvePersonalFlowId
} from '@/modules/flow/center/utils/flowHallPure'
import {
  MAX_PERSONAL_RECENT_FLOWS,
  PERSONAL_COMMON_FLOW_KEY_PREFIX,
  buildPersonalCommonFlowStorageKey,
  parsePersonalCommonFlowStore,
  usePersonalCommonFlows
} from '@/modules/flow/center/composables/usePersonalCommonFlows'

function createThrowingStorage(): SwStorageLike {
  return {
    getItem() {
      throw new Error('storage read blocked')
    },
    setItem() {
      throw new Error('storage write blocked')
    },
    removeItem() {
      throw new Error('storage remove blocked')
    },
    key() {
      return null
    },
    length: 0
  }
}

describe('flowCenterPure 路径规范化与暂缓合同回跳工具', () => {
  it('normalizeFlowBaseUrl 兼容相对路径、前导 #、多重斜杠与空值', () => {
    expect(normalizeFlowBaseUrl('')).toBe('')
    expect(normalizeFlowBaseUrl('   ')).toBe('')
    expect(normalizeFlowBaseUrl(null)).toBe('')
    expect(normalizeFlowBaseUrl(undefined)).toBe('')
    expect(normalizeFlowBaseUrl('#')).toBe('')
    expect(normalizeFlowBaseUrl('###   ')).toBe('')
    expect(normalizeFlowBaseUrl('///')).toBe('')
    expect(normalizeFlowBaseUrl('?a=1')).toBe('')
    expect(normalizeFlowBaseUrl('flow/holiday')).toBe('/flow/holiday')
    expect(normalizeFlowBaseUrl('#/flow/holiday?a=1')).toBe('/flow/holiday?a=1')
    expect(normalizeFlowBaseUrl('##flow/holiday?a=1')).toBe('/flow/holiday?a=1')
    expect(normalizeFlowBaseUrl('///flow/holiday')).toBe('/flow/holiday')
    expect(normalizeFlowBaseUrl('  /flow/holiday?b=2  ')).toBe('/flow/holiday?b=2')
  })

  it('buildFlowLaunchPath 与 buildFlowDetailPath 自动兼容相对路径与前导 #', () => {
    expect(buildFlowLaunchPath('flow/holiday', 101, false)).toBe(
      '/flow/holiday?wfId=101&tacheCode=wfApply'
    )
    expect(buildFlowLaunchPath('#/flow/modApply?draft=1', 'm9', true)).toBe(
      '/flow/modApply?draft=1&wfModId=m9&tacheCode=wfApply'
    )
    expect(buildFlowLaunchPath('#', 101, false)).toBe('')

    expect(
      buildFlowDetailPath({
        baseUrl: '#/flow/holiday?from=todo',
        wfInstId: 1,
        procInstId: 2,
        tacheCode: 'audit',
        taskId: 3,
        isH: 0,
        userId: 4
      })
    ).toBe(
      '/flow/holiday?from=todo&wfInstId=1&procInstId=2&tacheCode=audit&taskId=3&isH=0&userId=4'
    )
    expect(buildFlowDetailPath({ baseUrl: '###' })).toBe('')
  })

  it('isDeferredLegacyFlowPath 精准匹配剩余 2 条暂缓合同路径，且已迁入的 3 条合同流程不再回跳旧版', () => {
    expect(DEFERRED_LEGACY_FLOW_PATHS.size).toBe(2)
    const deferredVariants = [
      'flow/projectMaterialPurchaseContractApply?wfId=1',
      '#/flow/contractApproval?wfId=3&tacheCode=wfApply'
    ]
    for (const candidate of deferredVariants) {
      expect(isDeferredLegacyFlowPath(candidate)).toBe(true)
    }

    // T-0099 与 T-0100 已迁入新版 OA，严禁再判为暂缓回跳旧版
    expect(isDeferredLegacyFlowPath('/flow/contractcachetapplynew')).toBe(false)
    expect(isDeferredLegacyFlowPath('/flow/ContractCachetApplyNew/')).toBe(false)
    expect(isDeferredLegacyFlowPath('#/flow/AlterationOfContract?wfId=2')).toBe(false)
    expect(isDeferredLegacyFlowPath('///flow/LaborSubcontract/')).toBe(false)
    expect(isDeferredLegacyFlowPath('/flow/laborsubcontract?wfId=304')).toBe(false)

    expect(isDeferredLegacyFlowPath('/flow/holiday')).toBe(false)
    expect(isDeferredLegacyFlowPath('/flow/contractapproval/sub')).toBe(false)
    expect(isDeferredLegacyFlowPath('')).toBe(false)
    expect(isDeferredLegacyFlowPath(null)).toBe(false)
  })

  it('buildLegacyOaHashUrl 仅拼接同域 /# 前缀且不硬编码协议或域名', () => {
    expect(buildLegacyOaHashUrl('/flow/contractApproval?wfId=101&tacheCode=wfApply')).toBe(
      '/#/flow/contractApproval?wfId=101&tacheCode=wfApply'
    )
    expect(buildLegacyOaHashUrl('flow/contractApproval')).toBe('/#/flow/contractApproval')
    expect(buildLegacyOaHashUrl('#/flow/contractApproval')).toBe('/#/flow/contractApproval')
    expect(buildLegacyOaHashUrl('   ')).toBe('')
  })
})

describe('usePersonalCommonFlows 本机个人常用持久化', () => {
  it('按 userId 与 isMod 建键隔离，空值兜底 guest 且 0 不误判为空', () => {
    expect(buildPersonalCommonFlowStorageKey(1001, false)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:1001:flow`
    )
    expect(buildPersonalCommonFlowStorageKey(' 2002 ', true)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:2002:mod`
    )
    expect(buildPersonalCommonFlowStorageKey(0, false)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:0:flow`
    )
    expect(buildPersonalCommonFlowStorageKey('', false)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:guest:flow`
    )
    expect(buildPersonalCommonFlowStorageKey(null, true)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:guest:mod`
    )
    expect(buildPersonalCommonFlowStorageKey(undefined, false)).toBe(
      `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:guest:flow`
    )
  })

  it('支持收藏/取消收藏、发起频次累加、20 条最近上限截断与清空最近保留收藏', () => {
    const backing = createMemoryStorage()
    let tick = 1000
    const common = usePersonalCommonFlows({
      getUserId: () => 88,
      getIsMod: () => false,
      getBacking: () => backing,
      now: () => {
        tick += 100
        return tick
      }
    })

    // 收藏与取消收藏（保持先后顺序，空白 ID 忽略）
    expect(common.toggleFavorite('   ')).toBe(false)
    expect(common.toggleFavorite('wf-b')).toBe(true)
    expect(common.toggleFavorite('wf-a')).toBe(true)
    expect(common.isFavorite('wf-b')).toBe(true)
    expect(common.favoriteIdSet.value.has('wf-a')).toBe(true)
    expect(common.store.value.favorites).toEqual(['wf-b', 'wf-a'])

    expect(common.toggleFavorite('wf-b')).toBe(false)
    expect(common.isFavorite('wf-b')).toBe(false)
    expect(common.store.value.favorites).toEqual(['wf-a'])

    // 连续记录超过 MAX_PERSONAL_RECENT_FLOWS (20) 条，按 lastUsedAt 降序截断
    for (let idx = 1; idx <= MAX_PERSONAL_RECENT_FLOWS + 3; idx++) {
      common.recordLaunch(`wf-${idx}`)
    }
    common.recordLaunch('wf-23')
    expect(common.hasRecentRecords.value).toBe(true)
    expect(common.store.value.recents).toHaveLength(MAX_PERSONAL_RECENT_FLOWS)
    expect(common.store.value.recents[0]).toMatchObject({ id: 'wf-23', count: 2 })
    // 最老的 wf-1/wf-2/wf-3 被截断淘汰
    expect(common.store.value.recents.some((r) => r.id === 'wf-1')).toBe(false)
    expect(common.store.value.recents.some((r) => r.id === 'wf-3')).toBe(false)
    expect(common.store.value.recents.some((r) => r.id === 'wf-4')).toBe(true)

    // 清空最近记录时必须完整保留收藏
    common.clearRecents()
    expect(common.hasRecentRecords.value).toBe(false)
    expect(common.store.value.recents).toEqual([])
    expect(common.store.value.favorites).toEqual(['wf-a'])

    // 退出登录清理 swStorage 前缀不会破坏本机个人常用键
    const sw = createSwLocalStorage('production', backing)
    sw.set('token', 'demo-token')
    sw.clearOwnPrefix()
    expect(sw.get('token')).toBeNull()
    common.reload()
    expect(common.store.value.favorites).toEqual(['wf-a'])
  })

  it('切换 userId 与 isMod 自动重载对应本机数据，互不串台', () => {
    const backing = createMemoryStorage()
    const userId = ref<number | string | null>(101)
    const isMod = ref(false)
    const common = usePersonalCommonFlows({
      getUserId: () => userId.value,
      getIsMod: () => isMod.value,
      getBacking: () => backing,
      now: () => 5000
    })

    common.toggleFavorite('10')
    common.recordLaunch('11')
    expect(common.store.value.favorites).toEqual(['10'])

    // 切换至另一用户
    userId.value = 202
    expect(common.store.value.favorites).toEqual([])
    expect(common.store.value.recents).toEqual([])
    common.toggleFavorite('20')

    // 切换至模板模式
    isMod.value = true
    expect(common.store.value.favorites).toEqual([])
    common.toggleFavorite('m-30')

    // 切回原用户与普通模式，原数据完好恢复
    isMod.value = false
    userId.value = 101
    expect(common.store.value.favorites).toEqual(['10'])
    expect(common.store.value.recents).toEqual([{ id: '11', count: 1, lastUsedAt: 5000 }])
  })

  it('损坏 JSON、非法字段与受限抛错存储均静默降级不抛异常', () => {
    expect(parsePersonalCommonFlowStore(null)).toEqual({ favorites: [], recents: [] })
    expect(parsePersonalCommonFlowStore('{bad-json')).toEqual({ favorites: [], recents: [] })
    expect(parsePersonalCommonFlowStore('[]')).toEqual({ favorites: [], recents: [] })

    const dirtyRaw = JSON.stringify({
      favorites: [' a ', '', 123, 'b', 'a'],
      recents: [
        { id: 'r1', count: 2.9, lastUsedAt: 300 },
        { id: 'r1', count: 5, lastUsedAt: 500 },
        { id: 'r2', count: 0, lastUsedAt: 400 },
        { id: 'r3', count: -1, lastUsedAt: 400 },
        { id: 'r4', count: 1, lastUsedAt: 'bad' },
        { id: '  ', count: 1, lastUsedAt: 200 }
      ]
    })
    expect(parsePersonalCommonFlowStore(dirtyRaw)).toEqual({
      favorites: ['a', 'b'],
      recents: [{ id: 'r1', count: 5, lastUsedAt: 500 }]
    })

    const throwingCommon = usePersonalCommonFlows({
      getUserId: () => 1,
      getIsMod: () => false,
      getBacking: () => createThrowingStorage()
    })
    expect(throwingCommon.store.value).toEqual({ favorites: [], recents: [] })
    expect(() => throwingCommon.toggleFavorite('101')).not.toThrow()
    expect(() => throwingCommon.recordLaunch('101')).not.toThrow()
    expect(() => throwingCommon.clearRecents()).not.toThrow()
    expect(() => throwingCommon.reload()).not.toThrow()
  })
})

describe('flowHallPure 个人常用视图归并与过滤', () => {
  it('resolvePersonalFlowId 按 wfId -> wfModId -> 规范化 baseUrl -> wfName 稳定回退', () => {
    expect(
      resolvePersonalFlowId({ wfId: 101, wfModId: 900, baseUrl: '/flow/a', wfName: 'A' })
    ).toBe('101')
    expect(resolvePersonalFlowId({ wfId: '', wfModId: 900, baseUrl: '/flow/a', wfName: 'A' })).toBe(
      '900'
    )
    expect(resolvePersonalFlowId({ wfModId: '', baseUrl: 'flow/holiday', wfName: '请假' })).toBe(
      '/flow/holiday'
    )
    expect(resolvePersonalFlowId({ baseUrl: '###', wfName: ' 临时流程 ' })).toBe('临时流程')
  })

  it('resolvePersonalCommonWorkflows 收藏按序置顶、最近按频次与时间降序补充，并与当前分组求交集', () => {
    const rawGroups: FlowCateWfGroup[] = [
      {
        wfCateId: 1,
        wfCate: { cateName: '行政办公' },
        wfInfos: [
          {
            wfId: 101,
            wfName: '公章使用申请',
            wfDesc: '印章申请',
            initial: 'GZSYSQ',
            baseUrl: '/flow/seal'
          },
          { wfId: 102, wfName: '合同审批', initial: 'HTSP', baseUrl: '/flow/contractApproval' }
        ]
      },
      {
        wfCateId: 2,
        wfCate: { cateName: '考勤请假' },
        wfInfos: [
          { wfId: 201, wfName: '请假申请', initial: 'QJSQ', baseUrl: '/flow/holiday' },
          { wfId: 202, wfName: '加班申请', initial: 'JBSQ', baseUrl: '/flow/overtime' }
        ]
      }
    ]
    const groups = normalizeHallGroups(rawGroups)
    expect(groups[0].items[0].flowId).toBe('101')
    expect(groups[0].items[0].isDeferredLegacy).toBe(false)
    expect(groups[0].items[1].isDeferredLegacy).toBe(true)

    const merged = resolvePersonalCommonWorkflows(groups, {
      // 999 已停用/无权限，应自动隐藏；收藏顺序 201 在 101 之前
      favorites: ['999', '201', '101'],
      recents: [
        { id: '101', count: 9, lastUsedAt: 9000 },
        { id: '202', count: 3, lastUsedAt: 2000 },
        { id: '102', count: 3, lastUsedAt: 4000 },
        { id: '888', count: 10, lastUsedAt: 9999 }
      ]
    })

    expect(
      merged.map((item) => ({
        flowId: item.flowId,
        isFavorite: item.isFavorite,
        source: item.source,
        recentCount: item.recentCount,
        lastUsedAt: item.lastUsedAt
      }))
    ).toEqual([
      { flowId: '201', isFavorite: true, source: 'favorite', recentCount: 0, lastUsedAt: 0 },
      { flowId: '101', isFavorite: true, source: 'favorite', recentCount: 9, lastUsedAt: 9000 },
      { flowId: '102', isFavorite: false, source: 'recent', recentCount: 3, lastUsedAt: 4000 },
      { flowId: '202', isFavorite: false, source: 'recent', recentCount: 3, lastUsedAt: 2000 }
    ])

    // filterPersonalCommonWorkflows 支持空串、名称、分类、描述与拼音首字母匹配
    expect(filterPersonalCommonWorkflows(merged, '  ')).toHaveLength(4)
    expect(filterPersonalCommonWorkflows(merged, '公章').map((e) => e.flowId)).toEqual(['101'])
    expect(filterPersonalCommonWorkflows(merged, '考勤').map((e) => e.flowId)).toEqual([
      '201',
      '202'
    ])
    expect(filterPersonalCommonWorkflows(merged, '印章').map((e) => e.flowId)).toEqual(['101'])
    expect(filterPersonalCommonWorkflows(merged, 'htsp').map((e) => e.flowId)).toEqual(['102'])
  })
})
