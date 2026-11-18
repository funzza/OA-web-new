/**
 * T-0022 API 契约与路由单测：人事档案域（crm-hr）
 * 对照后端 staff 模块各 Controller 与旧前端 store/router；路径、HTTP 方法、参数名、
 * 请求体形态（含后端原有拼写与裸 id 数组/裸 Long body）均与旧页面严格一致。
 * 共享纯函数与视图/组件行为单测已按职责拆分至 tests/unit/modules/crm-hr/ 下，
 * 公共辅助（mockAdapter/postBody/createUploadFileFixture）见 ./modules/crm-hr/crm-hr-spec-helpers.ts。
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import * as hrApi from '@/api/crm/hr'
import { crmHrRoutes } from '@/modules/crm-hr/routes'
import { mockAdapter, postBody } from './modules/crm-hr/crm-hr-spec-helpers'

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
