/**
 * 流程中心纯函数与缓存逻辑单元测试
 * 覆盖：
 * - resolveFlowCenterType (含带 query.type 与无 query.type 兜底，LI-065)
 * - buildFlowLaunchPath (/flow/new 与 /flow/newmod，含带 '?' 与不带 '?' 的 baseUrl)
 * - buildFlowDetailPath (各种参数组合与 baseUrl 拼接)
 * - buildBatchFinishPayload (LI-063)
 * - resolveExportFromFlag
 * - validateDateRange
 * - useFlowCenterCache 读写与隔离
 */

import { describe, it, expect } from 'vitest'
import {
  resolveFlowCenterType,
  buildFlowLaunchPath,
  buildFlowDetailPath,
  buildBatchFinishPayload,
  resolveExportFromFlag,
  validateDateRange
} from '@/modules/flow/center/utils/flowCenterPure'
import { useFlowCenterCache } from '@/modules/flow/center/composables/useFlowCenterCache'
import { createSwLocalStorage, createMemoryStorage } from '@/core/storage'

describe('flowCenterPure 纯函数测试', () => {
  describe('resolveFlowCenterType (修复 LI-065)', () => {
    it('当传入有效 query.type (1~5) 时优先返回该类型', () => {
      expect(resolveFlowCenterType('/flow/waitdeal', 1)).toBe(1)
      expect(resolveFlowCenterType('/flow/index', '2')).toBe(2)
      expect(resolveFlowCenterType('/flow/dealed', 3)).toBe(3)
      expect(resolveFlowCenterType('/flow/waitdeal', '4')).toBe(4)
      expect(resolveFlowCenterType('/flow/index', 5)).toBe(5)
    })

    it('当未传有效 query.type 时根据路由 path 正确兜底映射', () => {
      expect(resolveFlowCenterType('/flow/index')).toBe(1)
      expect(resolveFlowCenterType('/flow/dealed')).toBe(2)
      expect(resolveFlowCenterType('/flow/waitdeal')).toBe(3)
      expect(resolveFlowCenterType('/flow/search')).toBe(4)
      expect(resolveFlowCenterType('/flow/control')).toBe(5)
    })

    it('当 URL 携带 hash、大小写或前后空格时能规范化映射', () => {
      expect(resolveFlowCenterType('#/flow/INDEX?foo=bar')).toBe(1)
      expect(resolveFlowCenterType('  /flow/WaitDeal/  ')).toBe(3)
      expect(resolveFlowCenterType('/flow/Dealed')).toBe(2)
      expect(resolveFlowCenterType('/flow/Control')).toBe(5)
    })

    it('未知路径兜底为 4（流程查询）', () => {
      expect(resolveFlowCenterType('/flow/unknown')).toBe(4)
      expect(resolveFlowCenterType('')).toBe(4)
      expect(resolveFlowCenterType('/flow/waitdeal', 99)).toBe(3)
    })
  })

  describe('buildFlowLaunchPath 发起流程 URL 拼接', () => {
    it('/flow/new 模式下拼接 wfId 与 tacheCode', () => {
      // 不含 ? 的 baseUrl
      expect(buildFlowLaunchPath('/flow/holiday', 101, false)).toBe(
        '/flow/holiday?wfId=101&tacheCode=wfApply'
      )
      // 含 ? 的 baseUrl
      expect(buildFlowLaunchPath('/flow/holiday?type=test', 101, false)).toBe(
        '/flow/holiday?type=test&wfId=101&tacheCode=wfApply'
      )
    })

    it('/flow/newmod 模式下拼接 wfModId 与 tacheCode', () => {
      // 不含 ? 的 baseUrl
      expect(buildFlowLaunchPath('/flow/modApply', 'm202', true)).toBe(
        '/flow/modApply?wfModId=m202&tacheCode=wfApply'
      )
      // 含 ? 的 baseUrl
      expect(buildFlowLaunchPath('/flow/modApply?draft=1', 'm202', true)).toBe(
        '/flow/modApply?draft=1&wfModId=m202&tacheCode=wfApply'
      )
    })

    it('baseUrl 为空或空白字符串时安全返回空串，避免拼出孤立查询串', () => {
      expect(buildFlowLaunchPath('', 101, false)).toBe('')
      expect(buildFlowLaunchPath('   ', 'm202', true)).toBe('')
    })
  })

  describe('buildFlowDetailPath 流程详情 URL 拼接', () => {
    it('正确组装 6 个查询参数并适配 baseUrl 的问号', () => {
      const row = {
        baseUrl: '/flow/holiday',
        wfInstId: 1001,
        procInstId: 2002,
        tacheCode: 'audit',
        taskId: 3003,
        isH: 0,
        userId: 4004
      }
      expect(buildFlowDetailPath(row)).toBe(
        '/flow/holiday?wfInstId=1001&procInstId=2002&tacheCode=audit&taskId=3003&isH=0&userId=4004'
      )

      // 带已有 query 的 baseUrl
      const rowWithQuery = {
        ...row,
        baseUrl: '/flow/holiday?from=list'
      }
      expect(buildFlowDetailPath(rowWithQuery)).toBe(
        '/flow/holiday?from=list&wfInstId=1001&procInstId=2002&tacheCode=audit&taskId=3003&isH=0&userId=4004'
      )
    })

    it('当部分字段缺失或为空时安全回退为空串，不产出 undefined 字面量', () => {
      const row = {
        baseUrl: '/flow/holiday'
      }
      expect(buildFlowDetailPath(row)).toBe(
        '/flow/holiday?wfInstId=&procInstId=&tacheCode=&taskId=&isH=&userId='
      )
      expect(buildFlowDetailPath({})).toBe('')
    })
  })

  describe('buildBatchFinishPayload 批量审批参数构造 (修复 LI-063)', () => {
    it('正确将 taskIds 映射为单个请求体数组', () => {
      const taskIds = [11, 22, 33]
      const result = buildBatchFinishPayload(taskIds, '同意审批')
      expect(result).toEqual([
        { taskId: 11, note: '同意审批' },
        { taskId: 22, note: '同意审批' },
        { taskId: 33, note: '同意审批' }
      ])
    })

    it('空列表返回空数组', () => {
      expect(buildBatchFinishPayload([], '知晓')).toEqual([])
    })
  })

  describe('resolveExportFromFlag 导出来源映射', () => {
    it('对齐旧 Index.vue:448-457 的 fromFlag 映射规则', () => {
      expect(resolveExportFromFlag(1)).toBe(1) // 我的请求 -> 1
      expect(resolveExportFromFlag(2)).toBe(3) // 已办 -> 3
      expect(resolveExportFromFlag(3)).toBe(2) // 待办 -> 2
      expect(resolveExportFromFlag(4)).toBe(4) // 流程查询 -> 4
      expect(resolveExportFromFlag(5)).toBe(4) // 流程监控 -> 4
    })
  })

  describe('validateDateRange 日期范围校验', () => {
    it('开始时间早于或等于结束时间校验通过', () => {
      expect(validateDateRange('2026-01-01', '2026-01-02')).toEqual({ valid: true })
      expect(validateDateRange('2026-05-01', '2026-05-01')).toEqual({ valid: true })
    })

    it('开始时间晚于结束时间返回错误', () => {
      const res = validateDateRange('2026-02-10', '2026-02-01')
      expect(res.valid).toBe(false)
      expect(res.message).toBe('开始时间不能晚于结束时间')
    })

    it('任一日期为空时校验通过', () => {
      expect(validateDateRange('', '2026-05-01')).toEqual({ valid: true })
      expect(validateDateRange('2026-05-01', undefined)).toEqual({ valid: true })
    })
  })
})

describe('useFlowCenterCache 缓存隔离与读写测试', () => {
  it('不同 type 的查询参数与分页数据相互隔离存储', () => {
    const memory = createMemoryStorage()
    const customStorage = createSwLocalStorage('test_env', memory)
    const cache = useFlowCenterCache(customStorage)

    // type 1 (我的请求) 存入参数
    cache.saveFlowPageQueryParams({ wfTitle: '休假申请', pageNo: 1, pageSize: 10 }, 1)

    // type 3 (待办) 存入参数
    cache.saveFlowPageQueryParams({ wfTitle: '报销审批', pageNo: 2, pageSize: 20 }, 3)

    // 读取验证隔离性
    const q1 = cache.getFlowPageQueryCache(1)
    const q3 = cache.getFlowPageQueryCache(3)
    const q2 = cache.getFlowPageQueryCache(2)

    expect(q1.wfTitle).toBe('休假申请')
    expect(q1.pageSize).toBe(10)
    expect(q3.wfTitle).toBe('报销审批')
    expect(q3.pageSize).toBe(20)
    expect(q2).toEqual({})

    // 分页数据缓存测试
    cache.updateFlowPageDataCache(
      { list: [{ taskId: 99, wfTitle: '待办项' }], total: 1, pages: 1 },
      3
    )
    const page3 = cache.getFlowPageDataCache(3)
    expect(page3.total).toBe(1)
    expect(page3.list.length).toBe(1)
    expect(page3.list[0].taskId).toBe(99)

    // 未存数据的 type 返回默认空结构
    const page1 = cache.getFlowPageDataCache(1)
    expect(page1.total).toBe(0)
    expect(page1.list).toEqual([])
  })

  it('updateFlowPageQueryCache 支持单个键局部增量更新', () => {
    const memory = createMemoryStorage()
    const customStorage = createSwLocalStorage('test_env', memory)
    const cache = useFlowCenterCache(customStorage)

    cache.updateFlowPageQueryCache('wfCateId', 5, 4)
    expect(cache.getFlowPageQueryCache(4)).toEqual({ wfCateId: 5 })

    cache.updateFlowPageQueryCache('pageNo', 3, 4)
    expect(cache.getFlowPageQueryCache(4)).toEqual({ wfCateId: 5, pageNo: 3 })
  })
})
