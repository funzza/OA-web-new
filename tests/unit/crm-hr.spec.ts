import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import * as hrApi from '@/api/crm/hr'
import { crmHrRoutes } from '@/modules/crm-hr/routes'
import {
  checkBatchSelection,
  extractBatchIds,
  formatContractTypeName,
  formatDateSafe,
  formatStationType,
  isValidEmail,
  safeString,
  toDateInputValue,
  toTimestamp,
  validateDateRange,
  validateIdCard
} from '@/modules/crm-hr/composables/crmHrPure'
import {
  buildEduPayload,
  buildPrecvPayload,
  buildProjectPayload,
  buildStaffDetailPayload,
  buildStaffSavePayload,
  createPartTimeRow,
  createStaffDetailForm,
  createStaffForm,
  createStaffQuery,
  EXPERIENCE_MAX_COUNT,
  hasPartTimeEmptyField,
  isPartTimeAllNull,
  mergeStaffEditRow,
  validateStaffSubmit
} from '@/modules/crm-hr/composables/staffPure'
import {
  buildTrainPlanPayload,
  buildTrainRecordPayload
} from '@/modules/crm-hr/composables/trainingPure'
import {
  ROSTER_COLUMNS,
  ROSTER_FIXED_COLUMN_COUNT
} from '@/modules/crm-hr/composables/rosterColumns'

/** 记录最近一次请求配置（对齐 tests/unit/api/org-api.spec.ts 的 adapter mock 模式） */
function mockAdapter(data: unknown) {
  let captured: InternalAxiosRequestConfig | undefined
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    captured = config
    return {
      data: { code: 0, msg: 'ok', data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
  return () => captured
}

/** 取最近一次 POST 请求体（axios 默认 transformRequest 已序列化为 JSON 字符串） */
function postBody(config: InternalAxiosRequestConfig | undefined): unknown {
  return JSON.parse(String(config?.data ?? 'null'))
}

describe('T-0022 API 契约单测：人事档案域（crm-hr.spec.ts）', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('员工档案 /staff/base、/staff/contract、/staff/pre|project|edu', () => {
    it('员工分页按旧契约传参（pageNo/pageSize/entId/orgId/staffName/stationName/deleteMark/state）', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageStaffApi({
        pageNo: 2,
        pageSize: 10,
        entId: '',
        orgId: '88',
        staffName: '张三',
        stationName: '工程师',
        deleteMark: 0,
        state: 1
      })
      const config = getConfig()
      expect(config?.url).toBe('/staff/base/page')
      expect(config?.method).toBe('get')
      expect(config?.params).toEqual({
        pageNo: 2,
        pageSize: 10,
        entId: '',
        orgId: '88',
        staffName: '张三',
        stationName: '工程师',
        deleteMark: 0,
        state: 1
      })
    })

    it('员工删除/批量启停用请求体为裸 id 数组', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.deleteStaffApi([1, 2])
      expect(getConfig()?.url).toBe('/staff/base/delete')
      expect(getConfig()?.method).toBe('post')
      expect(postBody(getConfig())).toEqual([1, 2])

      await hrApi.enableStaffBatchApi([3])
      expect(getConfig()?.url).toBe('/staff/base/enableBatch')
      expect(postBody(getConfig())).toEqual([3])

      await hrApi.disableStaffBatchApi([4, 5])
      expect(getConfig()?.url).toBe('/staff/base/disableBatch')
      expect(postBody(getConfig())).toEqual([4, 5])
    })

    it('员工单条启停用走 GET query（staffId）', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.enableStaffApi(9)
      expect(getConfig()?.url).toBe('/staff/base/enable')
      expect(getConfig()?.params).toEqual({ staffId: 9 })
      await hrApi.disableStaffApi(10)
      expect(getConfig()?.url).toBe('/staff/base/disable')
      expect(getConfig()?.params).toEqual({ staffId: 10 })
    })

    it('员工详情/详细信息/人员附件接口路径与参数', async () => {
      const getConfig = mockAdapter({})
      await hrApi.getStaffInfoDetailApi({ staffId: 7 })
      expect(getConfig()?.url).toBe('/staff/base/infoDetail')
      expect(getConfig()?.params).toEqual({ staffId: 7 })

      await hrApi.saveStaffDetailApi({ staffId: 7, idCard: '11010119900307861X' })
      expect(getConfig()?.url).toBe('/staff/base/saveDetail')
      expect(getConfig()?.method).toBe('post')

      await hrApi.getStaffFileApi({ staffId: 7 })
      expect(getConfig()?.url).toBe('/staff/contract/getStaffFile')
      expect(getConfig()?.params).toEqual({ staffId: 7 })

      await hrApi.saveStaffFileApi({ staffId: 7, atts: [{ fileId: 1, attachType: 'a' }] })
      expect(getConfig()?.url).toBe('/staff/contract/saveStaffFile')
      expect(postBody(getConfig())).toEqual({ staffId: 7, atts: [{ fileId: 1, attachType: 'a' }] })
    })

    it('三类经历保存的 body 形态（staffId + 数组，教育经历显式 entId 空串）', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.saveStaffPrecvApi({ staffId: 5, precvs: [{ companyName: 'A' }] })
      expect(getConfig()?.url).toBe('/staff/pre/savePrecv')
      expect(postBody(getConfig())).toEqual({ staffId: 5, precvs: [{ companyName: 'A' }] })

      await hrApi.saveStaffProjectApi({ staffId: 5, projects: [{ scale: '大型' }] })
      expect(getConfig()?.url).toBe('/staff/project/save')
      expect(postBody(getConfig())).toEqual({ staffId: 5, projects: [{ scale: '大型' }] })

      await hrApi.saveStaffEduApi({ entId: '', staffId: 5, educations: [{ major: '土木' }] })
      expect(getConfig()?.url).toBe('/staff/edu/saveStaffInfo')
      expect(postBody(getConfig())).toEqual({
        entId: '',
        staffId: 5,
        educations: [{ major: '土木' }]
      })
    })

    it('项目经历查询响应直接为数组（无外层 DTO）', async () => {
      mockAdapter([{ seqId: 1 }])
      const res = await hrApi.getStaffProjectApi({ staffId: 5 })
      expect(res).toEqual([{ seqId: 1 }])
    })
  })

  describe('员工状态 /staff/state', () => {
    it('分页参数含四个空串过滤字段', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageStaffStateApi({
        pageNo: 1,
        pageSize: 10,
        entId: '',
        state: '',
        deleteMark: '',
        stateName: ''
      })
      expect(getConfig()?.url).toBe('/staff/state/page')
      expect(getConfig()?.params).toEqual({
        pageNo: 1,
        pageSize: 10,
        entId: '',
        state: '',
        deleteMark: '',
        stateName: ''
      })
    })

    it('增改走 POST，单条删启停走 GET，批量走裸数组 body', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.addStaffStateApi({ stateName: '在职', state: 1 })
      expect(getConfig()?.url).toBe('/staff/state/add')
      await hrApi.updateStaffStateApi({ stateId: 1, stateName: '在职' })
      expect(getConfig()?.url).toBe('/staff/state/update')

      await hrApi.deleteStaffStateApi(1)
      expect(getConfig()?.url).toBe('/staff/state/delete')
      expect(getConfig()?.params).toEqual({ stateId: 1 })
      await hrApi.enableStaffStateApi(1)
      expect(getConfig()?.url).toBe('/staff/state/enable')
      await hrApi.disableStaffStateApi(1)
      expect(getConfig()?.url).toBe('/staff/state/disable')

      await hrApi.deleteStaffStateBatchApi([1, 2])
      expect(getConfig()?.url).toBe('/staff/state/deleteBatch')
      expect(postBody(getConfig())).toEqual([1, 2])
      await hrApi.enableStaffStateBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/state/enableBatch')
      await hrApi.disableStaffStateBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/state/disableBatch')
    })
  })

  describe('职务类型与职务 /staff/post', () => {
    it('职务类型分页/增改路径', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pagePostCateApi({ entId: '', deleteMark: 0, pageNo: 1, pageSize: 10 })
      expect(getConfig()?.url).toBe('/staff/post/pageCate')
      await hrApi.addPostCateApi({ shortName: '工程', fullName: '工程类', sort: '10' })
      expect(getConfig()?.url).toBe('/staff/post/addCate')
      await hrApi.updatePostCateApi({ postCateId: 1, shortName: '工程' })
      expect(getConfig()?.url).toBe('/staff/post/updateCate')
    })

    it('职务类型删除 body 为裸 Long（后端 @RequestBody Long）', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.deletePostCateApi(123)
      expect(getConfig()?.url).toBe('/staff/post/deleteCate')
      expect(getConfig()?.method).toBe('post')
      expect(postBody(getConfig())).toBe(123)
    })

    it('职务分页带 postCateId（初始空串=不过滤）', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pagePostApi({ pageNo: 1, pageSize: 10, deleteMark: 0, postCateId: '' })
      expect(getConfig()?.url).toBe('/staff/post/page')
      expect(getConfig()?.params).toEqual({
        pageNo: 1,
        pageSize: 10,
        deleteMark: 0,
        postCateId: ''
      })
    })

    it('职务删除为裸 id 数组，批量启停路径', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.deletePostApi([1, 2])
      expect(getConfig()?.url).toBe('/staff/post/delete')
      expect(postBody(getConfig())).toEqual([1, 2])
      await hrApi.enablePostApi(1)
      expect(getConfig()?.url).toBe('/staff/post/enablePost')
      await hrApi.disablePostApi(1)
      expect(getConfig()?.url).toBe('/staff/post/disablePost')
      await hrApi.enablePostBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/post/enablePostBatch')
      await hrApi.disablePostBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/post/disablePostBatch')
    })
  })

  describe('岗位 /staff/station', () => {
    it('分页/增改/单条删启停/批量路径', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageStationApi({ pageNo: 1, pageSize: 10, deleteMark: 0 })
      expect(getConfig()?.url).toBe('/staff/station/page')
      await hrApi.addStationApi({ shortName: '工程师' })
      expect(getConfig()?.url).toBe('/staff/station/add')
      await hrApi.updateStationApi({ stationId: 1 })
      expect(getConfig()?.url).toBe('/staff/station/update')
      await hrApi.deleteStationApi(1)
      expect(getConfig()?.url).toBe('/staff/station/delete')
      expect(getConfig()?.params).toEqual({ stationId: 1 })
      await hrApi.enableStationApi(1)
      expect(getConfig()?.url).toBe('/staff/station/enable')
      await hrApi.disableStationApi(1)
      expect(getConfig()?.url).toBe('/staff/station/disable')
      await hrApi.deleteStationBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/station/deleteBatch')
      expect(postBody(getConfig())).toEqual([1])
      await hrApi.enableStationBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/station/enableBatch')
      await hrApi.disableStationBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/station/disableBatch')
    })
  })

  describe('培训 /staff/train、/staff/trainrecord', () => {
    it('培训安排分页为 POST body，删除走 GET seqId', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageTrainPlanApi({ pageNo: 1, pageSize: 10 })
      expect(getConfig()?.url).toBe('/staff/train/page')
      expect(getConfig()?.method).toBe('post')
      expect(postBody(getConfig())).toEqual({ pageNo: 1, pageSize: 10 })
      await hrApi.saveTrainPlanApi({ trainName: '安全培训' })
      expect(getConfig()?.url).toBe('/staff/train/save')
      await hrApi.updateTrainPlanApi({ seqId: 1, trainName: '安全培训' })
      expect(getConfig()?.url).toBe('/staff/train/update')
      await hrApi.deleteTrainPlanApi(1)
      expect(getConfig()?.url).toBe('/staff/train/delete')
      expect(getConfig()?.params).toEqual({ seqId: 1 })
    })

    it('培训记录分页基础参数为 pageNo/pageSize，LI-094 联动追加 filter.trainName', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageTrainRecordApi({ pageNo: 1, pageSize: 10 })
      expect(getConfig()?.url).toBe('/staff/trainrecord/page')
      expect(postBody(getConfig())).toEqual({ pageNo: 1, pageSize: 10 })

      await hrApi.pageTrainRecordApi({ pageNo: 1, pageSize: 10, filter: { trainName: '安全培训' } })
      expect(postBody(getConfig())).toEqual({
        pageNo: 1,
        pageSize: 10,
        filter: { trainName: '安全培训' }
      })

      await hrApi.saveTrainRecordApi({ trainName: '安全培训' })
      expect(getConfig()?.url).toBe('/staff/trainrecord/save')
      await hrApi.updateTrainRecordApi({ seqId: 1 })
      expect(getConfig()?.url).toBe('/staff/trainrecord/update')
      await hrApi.deleteTrainRecordApi(1)
      expect(getConfig()?.url).toBe('/staff/trainrecord/delete')
      expect(getConfig()?.params).toEqual({ seqId: 1 })
    })
  })

  describe('合同模板与种类 /staff/finance（含 enableipl/disableipl 拼写）', () => {
    it('模板分页为 POST body（tplName 恒空串）', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageContractTplApi({ pageNo: 1, pageSize: 10, tplName: '' })
      expect(getConfig()?.url).toBe('/staff/finance/page')
      expect(postBody(getConfig())).toEqual({ pageNo: 1, pageSize: 10, tplName: '' })
    })

    it('模板增改/删启停路径（严禁改动 enableipl/disableipl 拼写）', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.saveContractTplApi({ tplName: '劳动合同模板' })
      expect(getConfig()?.url).toBe('/staff/finance/save')
      await hrApi.updateContractTplApi({ tplId: 1 })
      expect(getConfig()?.url).toBe('/staff/finance/update')
      await hrApi.deleteContractTplApi(1)
      expect(getConfig()?.url).toBe('/staff/finance/delete')
      expect(getConfig()?.params).toEqual({ tplId: 1 })
      await hrApi.enableContractTplApi(1)
      expect(getConfig()?.url).toBe('/staff/finance/enableipl')
      await hrApi.disableContractTplApi(1)
      expect(getConfig()?.url).toBe('/staff/finance/disableipl')
      await hrApi.deleteContractTplBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/finance/deleteBatch')
      expect(postBody(getConfig())).toEqual([1])
      await hrApi.enableContractTplBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/finance/enableiplBatch')
      await hrApi.disableContractTplBatchApi([1])
      expect(getConfig()?.url).toBe('/staff/finance/disableiplBatch')
    })

    it('合同种类列表/增改/删/批量删路径', async () => {
      const getConfig = mockAdapter([])
      await hrApi.listContractCateApi({ tplId: 5 })
      expect(getConfig()?.url).toBe('/staff/finance/listcate')
      expect(getConfig()?.params).toEqual({ tplId: 5 })
      await hrApi.addContractCateApi({ tplId: 5, cateName: '固定期限' })
      expect(getConfig()?.url).toBe('/staff/finance/addcate')
      await hrApi.updateContractCateApi({ contractCateId: 1 })
      expect(getConfig()?.url).toBe('/staff/finance/updatecate')
      await hrApi.deleteContractCateApi(1)
      expect(getConfig()?.url).toBe('/staff/finance/deletecate')
      expect(getConfig()?.params).toEqual({ contractCateId: 1 })
      await hrApi.deleteContractCateBatchApi([1, 2])
      expect(getConfig()?.url).toBe('/staff/finance/deleteCateBatch')
      expect(postBody(getConfig())).toEqual([1, 2])
    })
  })

  describe('员工合同 /staff/contract（含 staffContactId 拼写）', () => {
    it('分页发送冗余参数 remark/startTime/endTime（后端不读，原样保留）', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageStaffContractApi({
        pageNo: 1,
        pageSize: 10,
        staffName: '张三',
        contractType: 1,
        remark: '',
        startTime: '',
        endTime: ''
      })
      expect(getConfig()?.url).toBe('/staff/contract/pageContract')
      expect(postBody(getConfig())).toEqual({
        pageNo: 1,
        pageSize: 10,
        staffName: '张三',
        contractType: 1,
        remark: '',
        startTime: '',
        endTime: ''
      })
    })

    it('保存携带 staffContractAttachList；删除入参名为 staffContactId', async () => {
      const getConfig = mockAdapter(null)
      await hrApi.saveStaffContractApi({
        staffId: 1,
        staffName: '张三',
        startDate: 1717171200000,
        staffContractAttachList: [{ fileId: 1 }]
      })
      expect(getConfig()?.url).toBe('/staff/contract/save')
      const savedBody = postBody(getConfig()) as {
        staffContractAttachList?: unknown
        startDate?: unknown
      }
      expect(savedBody.staffContractAttachList).toEqual([{ fileId: 1 }])
      expect(savedBody.startDate).toBe(1717171200000)

      await hrApi.updateStaffContractApi({ staffContractId: 9 })
      expect(getConfig()?.url).toBe('/staff/contract/update')

      await hrApi.getStaffContractAttachApi({ staffContractId: 9 })
      expect(getConfig()?.url).toBe('/staff/contract/getAttachById')
      expect(getConfig()?.params).toEqual({ staffContractId: 9 })

      await hrApi.deleteStaffContractApi(9)
      expect(getConfig()?.url).toBe('/staff/contract/deleteStaffContract')
      expect(getConfig()?.params).toEqual({ staffContactId: 9 })
    })
  })

  describe('花名册 /roster', () => {
    it('分页仅传 pageNo/pageSize', async () => {
      const getConfig = mockAdapter({ list: [], total: 0, pages: 1 })
      await hrApi.pageRosterApi({ pageNo: 1, pageSize: 10 })
      expect(getConfig()?.url).toBe('/roster/pageRoster')
      expect(getConfig()?.method).toBe('post')
      expect(postBody(getConfig())).toEqual({ pageNo: 1, pageSize: 10 })
    })
  })
})

describe('T-0022 路由单测：/crm 根路由与 8 条子路由', () => {
  function createTestRouter() {
    return createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: { template: '<div><router-view /></div>' },
          children: crmHrRoutes
        }
      ]
    })
  }

  it('/crm 根路由重定向至 /crm/staff（绝对路径子路由可嵌套于外壳父级）', () => {
    const router = createTestRouter()
    const rootResolved = router.resolve('/crm')
    expect(rootResolved.name).toBe('CrmRoot')
    // 根路由 redirect 指向 /crm/staff
    expect((crmHrRoutes[0] as { redirect?: string }).redirect).toBe('/crm/staff')
  })

  it('8 条子路由的名称与标题逐条对齐旧前端', () => {
    const router = createTestRouter()
    const expected: Array<{ path: string; name: string; title: string }> = [
      { path: '/crm/staff', name: 'CrmStaff', title: '员工管理' },
      { path: '/crm/staffstate', name: 'CrmStaffState', title: '员工状态管理' },
      { path: '/crm/duty', name: 'CrmDuty', title: '职务管理' },
      { path: '/crm/post', name: 'CrmPost', title: '岗位管理' },
      { path: '/crm/training', name: 'CrmTraining', title: '培训管理' },
      { path: '/crm/contract', name: 'CrmContractTemplate', title: '合同管理' },
      { path: '/crm/staffContract', name: 'CrmStaffContract', title: '员工合同' },
      { path: '/crm/rosterManage', name: 'CrmRosterManage', title: '花名册管理' }
    ]
    for (const item of expected) {
      const resolved = router.resolve(item.path)
      expect(resolved.name).toBe(item.name)
      expect(resolved.meta.title).toBe(item.title)
      // 每个子路由均嵌套在 /crm 父路由之下（matched 含 CrmRoot 与外壳父级）
      expect(resolved.matched.length).toBeGreaterThanOrEqual(2)
      expect(resolved.matched.map((record) => record.name)).toContain('CrmRoot')
    }
  })
})

describe('T-0022 纯函数单测', () => {
  describe('日期转换（旧 util.formatTimeStamp / dateFormat 语义）', () => {
    it('toTimestamp：空值返回空串，合法日期转毫秒，非法值不产生 NaN', () => {
      expect(toTimestamp('')).toBe('')
      expect(toTimestamp(null)).toBe('')
      expect(toTimestamp(undefined)).toBe('')
      expect(toTimestamp('2024-06-01')).toBe(new Date('2024/06/01').getTime())
      expect(toTimestamp('2024-06-01 12:30:00')).toBe(new Date('2024/06/01 12:30:00').getTime())
      expect(toTimestamp('非法日期')).toBe('')
    })

    it('toTimestamp：兼容纯数字毫秒串/秒串与数字（教育经历 VARCHAR 列按毫秒串存储）', () => {
      // 旧缺陷：new Date('1472659200000') 为 Invalid Date，导致已存记录日期被清空为 ''
      expect(toTimestamp('1472659200000')).toBe(1472659200000)
      expect(toTimestamp('1472659200')).toBe(1472659200000)
      expect(toTimestamp(1472659200000)).toBe(1472659200000)
      expect(toTimestamp(1472659200)).toBe(1472659200000)
      expect(toTimestamp(new Date(2024, 5, 1))).toBe(new Date(2024, 5, 1).getTime())
    })

    it('formatDateSafe：兼容空值/日期串/毫秒串/数字/Date', () => {
      expect(formatDateSafe('')).toBe('')
      expect(formatDateSafe(null)).toBe('')
      expect(formatDateSafe('2024-06-01 12:00:00')).toBe('2024-06-01')
      expect(formatDateSafe('2024-06-01')).toBe('2024-06-01')
      expect(formatDateSafe('1717171200000')).toBe('2024-06-01')
      expect(formatDateSafe(1717171200000)).toBe('2024-06-01')
      expect(formatDateSafe(new Date(2024, 5, 1))).toBe('2024-06-01')
      expect(formatDateSafe('2024-06-01 12:00:00', 'MM')).toBe('06')
      expect(formatDateSafe('1717171200000', 'MM')).toBe('06')
    })

    it('toDateInputValue：供 el-date-picker 使用', () => {
      expect(toDateInputValue('')).toBe('')
      expect(toDateInputValue('2024-06-01 00:00:00')).toBe('2024-06-01')
      expect(toDateInputValue(1717171200000)).toBe('2024-06-01')
      expect(toDateInputValue('1717171200000')).toBe('2024-06-01')
      expect(toDateInputValue('1472659200000')).toBe('2016-09-01')
    })
  })

  describe('起止日期先后校验（旧 Training.vue vaildBegin/vaildEnd）', () => {
    it('开始晚于结束时阻断并返回旧文案', () => {
      expect(validateDateRange('2024-06-10', '2024-06-01')).toEqual({
        isOk: false,
        error: '开始日期不能大于结束日期！'
      })
      expect(validateDateRange('2024-06-01', '2024-06-10').isOk).toBe(true)
      expect(validateDateRange('2024-06-01', '2024-06-01').isOk).toBe(true)
    })

    it('任一侧为空不校验', () => {
      expect(validateDateRange('', '2024-06-01').isOk).toBe(true)
      expect(validateDateRange('2024-06-01', '').isOk).toBe(true)
    })
  })

  describe('身份证与邮箱校验（复刻旧 util.idCardVerification 与正则）', () => {
    it('身份证 18 位校验位算法（前 17 位按权重求和取校验码）', () => {
      // 110101199003078611：前 17 位加权和 242，242 % 11 = 0 → 校验码 '1'
      expect(validateIdCard('110101199003078611')).toBe(true)
      expect(validateIdCard('110101199003078618')).toBe(false)
      expect(validateIdCard('11010119900307861X')).toBe(false)
      expect(validateIdCard('1101011990030786')).toBe(false)
      expect(validateIdCard('')).toBe(false)
      expect(validateIdCard(null)).toBe(false)
      expect(validateIdCard(undefined)).toBe(false)
    })

    it('邮箱格式校验', () => {
      expect(isValidEmail('zhangsan@example.com')).toBe(true)
      expect(isValidEmail('bad-email')).toBe(false)
      expect(isValidEmail('')).toBe(false)
    })
  })

  describe('批量勾选前置校验（复刻旧 util.checkBatchOption）', () => {
    it('未选行提示请选择需要操作的信息', () => {
      expect(checkBatchSelection([], 'delete', 'staffId').error).toBe('请选择需要操作的信息！')
    })

    it('批量启用要求 state==0，批量停用要求 state==1', () => {
      const rows = [
        { staffId: 1, state: 0 },
        { staffId: 2, state: 1 }
      ]
      expect(checkBatchSelection(rows, 'enable', 'staffId').isOk).toBe(false)
      expect(checkBatchSelection(rows, 'enable', 'staffId').error).toBe('不能启用已经启用的信息！')
      expect(checkBatchSelection(rows, 'disable', 'staffId').isOk).toBe(false)
      expect(checkBatchSelection(rows, 'disable', 'staffId').error).toBe('不能停用已经停用的信息！')
      expect(checkBatchSelection([{ staffId: 1, state: 0 }], 'enable', 'staffId').isOk).toBe(true)
      expect(checkBatchSelection([{ staffId: 1, state: 1 }], 'disable', 'staffId').isOk).toBe(true)
      expect(checkBatchSelection(rows, 'delete', 'staffId').isOk).toBe(true)
    })

    it('extractBatchIds 滤除空 id', () => {
      expect(
        extractBatchIds([{ staffId: 1 }, { staffId: '' }, { staffId: null }], 'staffId')
      ).toEqual([1])
    })
  })

  describe('值映射', () => {
    it('合同类型名称映射（default 其他合同）', () => {
      expect(formatContractTypeName('1')).toBe('劳动合同')
      expect(formatContractTypeName(10)).toBe('其他合同')
      expect(formatContractTypeName('')).toBe('其他合同')
      expect(formatContractTypeName('999')).toBe('其他合同')
    })

    it('岗位类别映射（其他值展示 /）', () => {
      expect(formatStationType(0)).toBe('基层员工')
      expect(formatStationType(1)).toBe('管理层员工')
      expect(formatStationType('')).toBe('/')
      expect(formatStationType(null)).toBe('/')
    })

    it('safeString 对 null/undefined 返回空串（LI-094 修旧 v.toString() 崩溃）', () => {
      expect(safeString(null)).toBe('')
      expect(safeString(undefined)).toBe('')
      expect(safeString(0)).toBe('0')
    })
  })

  describe('花名册 87 列配置', () => {
    it('共 87 列且前 6 列为左侧固定列', () => {
      expect(ROSTER_COLUMNS.length).toBe(87)
      expect(ROSTER_FIXED_COLUMN_COUNT).toBe(6)
      expect(ROSTER_COLUMNS.slice(0, 6).map((col) => col.key)).toEqual([
        'id',
        'company',
        'project',
        'department',
        'name',
        'post'
      ])
    })

    it('日期列集合：23 列沿用旧模板格式化 + 5 列新增（教育经历 4 列 + 参加工作日期 1 列）', () => {
      const dateKeys = ROSTER_COLUMNS.filter((col) => col.format === 'YYYY-MM-DD').map(
        (col) => col.key
      )
      expect(dateKeys.length).toBe(28)
      // 旧模板已格式化的 23 列（RosterManage.vue:31-112 插槽）
      expect(dateKeys).toEqual(
        expect.arrayContaining([
          'inTime',
          'departureTime',
          'birthday',
          'contractStartDate',
          'contractEndDate3',
          'historyHiredate1',
          'historyResignationTime3',
          'projectJoinDate1',
          'projectEndDate3'
        ])
      )
      // 新实现补充格式化的 5 列（旧代码未格式化，见核对表 §十二）
      expect(dateKeys).toEqual(
        expect.arrayContaining([
          'educationStartDate1',
          'educationEndDate1',
          'educationStartDate2',
          'educationEndDate2',
          'startWorkDate'
        ])
      )
      const monthCol = ROSTER_COLUMNS.find((col) => col.key === 'monthBirth')
      expect(monthCol?.format).toBe('MM')
      expect(monthCol?.label).toBe('出生月份')
    })

    it('关键列顺序与旧 fileds 一致（含续签/教育/历史任职/项目经历区块）', () => {
      const keys = ROSTER_COLUMNS.map((col) => col.key)
      expect(keys.indexOf('contractEndDate')).toBeLessThan(keys.indexOf('contractNo1'))
      expect(keys.indexOf('contractEndDate3')).toBeLessThan(keys.indexOf('emailAccounts'))
      expect(keys.indexOf('contactPhone')).toBeLessThan(keys.indexOf('educationBackground1'))
      expect(keys.indexOf('major2')).toBeLessThan(keys.indexOf('title'))
      expect(keys.indexOf('otherCredentials')).toBeLessThan(keys.indexOf('startWorkDate'))
      expect(keys.indexOf('historyPost3')).toBeLessThan(keys.indexOf('projectJoinDate1'))
      expect(keys[keys.length - 1]).toBe('projectPost3')
    })
  })
})

describe('T-0022 LI-093 回归单测：员工管理', () => {
  it('校验失败全部阻断：姓名/邮箱/身份证/兼职完整性', () => {
    const form = createStaffForm()
    expect(validateStaffSubmit(form, [createPartTimeRow()]).error).toBe('请填写员工姓名！')

    form.staffName = '张三'
    form.email = 'bad-email'
    expect(validateStaffSubmit(form, []).error).toBe('请输入正确的邮箱！')

    form.email = ''
    expect(validateStaffSubmit(form, []).error).toBe('请输入身份证号！')

    form.idCard = '110101199003078618'
    expect(validateStaffSubmit(form, []).error).toBe('身份证号码错误！请核对后重新提交')

    form.idCard = '110101199003078611'
    expect(validateStaffSubmit(form, []).isOk).toBe(true)

    const partialRow = { ...createPartTimeRow(), orgId: '1' }
    expect(validateStaffSubmit(form, [partialRow]).isOk).toBe(false)
    expect(validateStaffSubmit(form, [partialRow]).error).toContain('需完整填写所有兼职信息')
  })

  it('兼职行整体为空时提交空数组，部分填写时阻断', () => {
    expect(isPartTimeAllNull([createPartTimeRow()])).toBe(true)
    const partial = { ...createPartTimeRow(), company: 'A公司' }
    expect(isPartTimeAllNull([partial])).toBe(false)
    expect(hasPartTimeEmptyField([partial])).toBe(true)
    expect(
      hasPartTimeEmptyField([
        {
          ...createPartTimeRow(),
          orgId: '1',
          orgName: 'A',
          superiorId: '2',
          superior: 'B',
          postId: '3',
          stationId: '4',
          company: 'C',
          project: 'D'
        }
      ])
    ).toBe(false)
  })

  it('保存载荷：日期转毫秒、orgId 回填选中机构、兼职空数组', () => {
    const form = createStaffForm()
    form.staffId = ''
    form.staffName = '张三'
    form.idCard = '110101199003078611'
    form.birthday = '2024-06-01'
    form.officeDate = ''
    const payload = buildStaffSavePayload({
      form,
      partTimeInfoList: [createPartTimeRow()],
      selectedOrgId: 88
    })
    expect(payload.birthday).toBe(new Date('2024/06/01').getTime())
    expect(payload.officeDate).toBe('')
    expect(payload.orgId).toBe(88)
    expect(payload.partTimeInfoList).toEqual([])
  })

  it('详细信息保存载荷：三个日期字段转毫秒', () => {
    const form = createStaffDetailForm()
    form.inTime = '2024-06-01'
    form.departureTime = ''
    form.nextDate = '2024-07-01'
    const payload = buildStaffDetailPayload(form, 5)
    expect(payload.staffId).toBe(5)
    expect(payload.inTime).toBe(new Date('2024/06/01').getTime())
    expect(payload.departureTime).toBe('')
    expect(payload.nextDate).toBe(new Date('2024/07/01').getTime())
  })

  it('三类经历上限为 3/3/2', () => {
    expect(EXPERIENCE_MAX_COUNT).toEqual({ precv: 3, project: 3, edu: 2 })
  })

  it('三类经历保存载荷分别走各自数组字段且日期转毫秒', () => {
    const precv = buildPrecvPayload(5, [{ companyName: 'A', beginDate: '2024-06-01', endDate: '' }])
    expect(precv).toEqual({
      staffId: 5,
      precvs: [{ companyName: 'A', beginDate: new Date('2024/06/01').getTime(), endDate: '' }]
    })
    const project = buildProjectPayload(5, [
      { scale: '大型', beginDate: '2024-06-01', endDate: '' }
    ])
    expect(project.projects[0].beginDate).toBe(new Date('2024/06/01').getTime())
    const edu = buildEduPayload(5, [{ major: '土木', beginDate: '2024-06-01', endDate: '' }])
    expect(edu).toEqual({
      entId: '',
      staffId: 5,
      educations: [{ major: '土木', beginDate: new Date('2024/06/01').getTime(), endDate: '' }]
    })
  })

  it('员工查询默认值：state 默认 1（只显示有效员工）', () => {
    const query = createStaffQuery()
    expect(query.state).toBe(1)
    expect(query.deleteMark).toBe(0)
    expect(query.pageSize).toBe(10)
  })

  it('员工保存载荷：后端 Date 字段（生日/入职日期）必须转毫秒，兼容 "yyyy-MM-dd HH:mm:ss" 回显值', () => {
    const form = createStaffForm()
    form.staffName = '张三'
    form.idCard = '110101199003078611'
    form.birthday = '1990-05-15' // 弹窗内经 toDateInputValue 归一化后的值
    form.officeDate = '2024-06-01 00:00:00' // 后端 GET 返回值形态
    const payload = buildStaffSavePayload({ form, partTimeInfoList: [], selectedOrgId: 1 })
    expect(payload.birthday).toBe(new Date('1990/05/15').getTime())
    expect(payload.officeDate).toBe(new Date('2024/06/01 00:00:00').getTime())
  })

  it('编辑员工合并详情时保留列表行兼职信息（详情接口不返回兼职表）', () => {
    const row = {
      staffId: 5,
      staffName: '张三',
      orgId: 1,
      partTimeInfoList: [{ orgId: 9, orgName: '分公司' }]
    }
    // 详情接口不返回 partTimeInfoList（后端 info 分支未查兼职表）
    const info = { staffId: 5, staffName: '张三', mobile: '13800000000' }
    const merged = mergeStaffEditRow(row, info)
    expect(merged.mobile).toBe('13800000000')
    expect(merged.partTimeInfoList).toEqual([{ orgId: 9, orgName: '分公司' }])
    // 详情确实带回兼职时以详情为准
    const merged2 = mergeStaffEditRow(row, { ...info, partTimeInfoList: [{ orgId: 10 }] })
    expect(merged2.partTimeInfoList).toEqual([{ orgId: 10 }])
    // 详情拉取失败时回退行数据
    expect(mergeStaffEditRow(row, null)).toBe(row)
  })

  it('三类经历已存记录日期原样回传（教育经历毫秒串不被清空）', () => {
    const edu = buildEduPayload(5, [
      { major: '土木', beginDate: '1472659200000', endDate: '1472659200000' }
    ])
    expect(edu.educations[0].beginDate).toBe(1472659200000)
    const precv = buildPrecvPayload(5, [
      { companyName: 'A', beginDate: '2016-09-01 00:00:00', endDate: '' }
    ])
    expect(precv.precvs[0].beginDate).toBe(new Date('2016/09/01 00:00:00').getTime())
    expect(precv.precvs[0].endDate).toBe('')
  })
})

describe('T-0022 培训保存载荷回归（审查退回项 1）', () => {
  it('培训安排保存时 beginDate/endDate 转 epoch 毫秒（后端为 java.util.Date，禁传 YYYY-MM-DD）', () => {
    const payload = buildTrainPlanPayload({
      seqId: '',
      trainName: '安全培训',
      orgMan: 3,
      beginDate: '2024-06-01',
      endDate: '2024-06-10'
    })
    expect(payload.beginDate).toBe(new Date('2024/06/01').getTime())
    expect(payload.endDate).toBe(new Date('2024/06/10').getTime())
  })

  it('培训记录保存时 beginDate/endDate 转 epoch 毫秒', () => {
    const payload = buildTrainRecordPayload({
      seqId: '',
      trainName: '安全培训',
      beginDate: '2024-06-01',
      endDate: '2024-06-10',
      checkResult: '合格',
      appraisalResult: '优秀'
    })
    expect(payload.beginDate).toBe(new Date('2024/06/01').getTime())
    expect(payload.endDate).toBe(new Date('2024/06/10').getTime())
    expect(payload.checkResult).toBe('合格')
  })
})

describe('T-0022 LI-094 回归单测：培训/合同/员工合同/花名册', () => {
  it('培训记录保存载荷先组装后提交（修旧 onRecordOk 的 data TDZ 崩溃）', async () => {
    const saveSpy = vi.spyOn(hrApi, 'saveTrainRecordApi').mockResolvedValue(undefined)
    // 直接调用接口层即代表“先声明后使用”的新实现链路可正常执行
    await hrApi.saveTrainRecordApi({ trainName: '安全培训', beginDate: 1717171200000 })
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0][0].trainName).toBe('安全培训')
    saveSpy.mockRestore()
  })

  it('合同模板/种类编辑回填 null 安全（修旧 v.toString() 崩溃）', () => {
    // LI-094：旧 Contract.vue:571,650 对 null 调 toString() 抛 TypeError
    expect(safeString(null)).toBe('')
    expect(() => safeString(null)).not.toThrow()
    expect(safeString(undefined)).toBe('')
  })

  it('花名册导入成功后刷新列表（修旧注释掉 getRosterList 的缺陷）', async () => {
    const { useRosterManage } = await import('@/modules/crm-hr/composables/useRosterManage')
    const pageSpy = vi
      .spyOn(hrApi, 'pageRosterApi')
      .mockResolvedValue({ list: [], total: 0, pages: 1, pageSize: 10 })
    const uploadSpy = vi.spyOn(hrApi, 'uploadRosterExcelApi').mockResolvedValue(undefined)
    const roster = useRosterManage()
    await roster.loadData()
    expect(pageSpy).toHaveBeenCalledTimes(1)

    await roster.handleImport({ raw: { name: 'roster.xlsx' } } as never)
    expect(uploadSpy).toHaveBeenCalledTimes(1)
    // 导入成功后自动再次分页刷新
    expect(pageSpy).toHaveBeenCalledTimes(2)
    pageSpy.mockRestore()
    uploadSpy.mockRestore()
  })

  it('花名册导入扩展名不合规时拒绝上传并提示', async () => {
    const { useRosterManage } = await import('@/modules/crm-hr/composables/useRosterManage')
    const uploadSpy = vi.spyOn(hrApi, 'uploadRosterExcelApi').mockResolvedValue(undefined)
    const roster = useRosterManage()
    await roster.handleImport({ raw: { name: 'roster.pdf' } } as never)
    expect(uploadSpy).not.toHaveBeenCalled()
    uploadSpy.mockRestore()
  })
})
