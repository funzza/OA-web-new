import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  BusinessError,
  extractOaFailedResult,
  extractOaFailureReason,
  isOaFailedResult
} from '@/core/http'
import { swStorage } from '@/core/storage'
import {
  asDirtyBackendPayload,
  captureLastApiPayload,
  createApiResultMock,
  createAxiosResponseMock,
  createBusinessErrorMock,
  createEmptyPageInfoMock,
  createFlowActionVisibilityMock,
  createFlowFormApiMock,
  createFlowStateMock,
  createFlowSubmitPayloadMock,
  createFlowTaskLogItemMock,
  createFormInstanceStub,
  createMockLoginTokenData,
  createMockMenuNode,
  createMockNavData,
  createMockPageResult,
  createMockRouteLoaded,
  createMockUserInfo,
  createOaEmptyResultMock,
  createPageInfoMock,
  createRefundableActItemMock,
  createTableInstanceStub,
  createTestRouterWithSpy,
  createTreeInstanceStub,
  createUploadedFileItemMock,
  createUploadFileStub,
  createUploadRawFileStub,
  createWfBaseMsgMock,
  installCanvas2dContextMock,
  installLodopMock,
  installMatchMediaMock,
  installObjectUrlMock,
  installResizeObserverMock,
  mockElMessage,
  mockElMessageBoxAlert,
  mockElMessageBoxConfirm,
  setupTestPiniaWithAuth
} from '../../helpers'

describe('tests/helpers 强类型桩工厂与 OaFailedResult 守卫验证 (test-helpers.spec.ts)', () => {
  afterEach(() => {
    swStorage.clearOwnPrefix()
    vi.restoreAllMocks()
  })

  describe('api-mocks 通用分页、响应信封与异常桩', () => {
    it('createMockPageResult / createPageInfoMock / createEmptyPageInfoMock 计算分页字段一致', () => {
      const page1 = createMockPageResult([{ id: 1 }, { id: 2 }], { total: 25, pageSize: 10 })
      expect(page1.list).toHaveLength(2)
      expect(page1.pages).toBe(3)
      expect(page1.pageNum).toBe(1)
      expect(page1.pageNo).toBe(1)

      const page2 = createPageInfoMock([{ id: 3 }])
      expect(page2.total).toBe(1)
      expect(page2.pages).toBe(1)

      const empty = createEmptyPageInfoMock<{ id: number }>(20)
      expect(empty).toEqual({
        list: [],
        total: 0,
        pageSize: 20,
        pages: 0,
        pageNum: 1,
        pageNo: 1
      })
    })

    it('createApiResultMock / createOaEmptyResultMock / createBusinessErrorMock / createUploadedFileItemMock', () => {
      const apiRes = createApiResultMock({ ok: true })
      expect(apiRes.code).toBe(0)
      expect(apiRes.data.ok).toBe(true)

      expect(createOaEmptyResultMock()).toBe('')
      expect(createOaEmptyResultMock(null)).toBeNull()
      expect(createOaEmptyResultMock(undefined)).toBeUndefined()

      const bizErr = createBusinessErrorMock(1002, '审批冲突', {
        code: 1002,
        message: '审批冲突',
        data: { reasonCode: 'CONFLICT' }
      })
      expect(bizErr).toBeInstanceOf(BusinessError)
      expect(bizErr.code).toBe(1002)

      const fileItem = createUploadedFileItemMock({ fileName: 'contract.docx', fileType: 'docx' })
      expect(fileItem.fileName).toBe('contract.docx')
      expect(fileItem.fileType).toBe('docx')
    })

    it('createAxiosResponseMock / captureLastApiPayload / asDirtyBackendPayload', () => {
      const axiosRes = createAxiosResponseMock(
        { id: 9 },
        {
          status: 201,
          headers: { 'x-trace': 't-1' },
          config: { url: '/demo' }
        }
      )
      expect(axiosRes.status).toBe(201)
      expect(axiosRes.config.url).toBe('/demo')
      expect(axiosRes.headers['x-trace']).toBe('t-1')

      const submitSpy = vi.fn((payload: { title: string; amount: number }) => payload.amount)
      expect(() => captureLastApiPayload(submitSpy)).toThrow()

      submitSpy({ title: '第一笔', amount: 100 })
      submitSpy({ title: '第二笔', amount: 250 })
      expect(captureLastApiPayload(submitSpy).title).toBe('第二笔')
      expect(captureLastApiPayload(submitSpy, 0).amount).toBe(100)
      expect(() => captureLastApiPayload(submitSpy, 5)).toThrow()

      const dirtyNum = asDirtyBackendPayload<number>('')
      expect(dirtyNum).toBe('')
    })
  })

  describe('OaFailedResult 类型守卫与提取器（BD-002 / Jackson2Object 空串防御）', () => {
    it('识别 preserveResultError BusinessError.raw、localGuardError.data 与裸失败信封', () => {
      type EvalReason = 'VERSION_CONFLICT' | 'LOCKED'
      const rawConflict = {
        code: 409,
        message: '版本已过期',
        data: { reasonCode: 'VERSION_CONFLICT', currentVersion: 3, details: ['r1'] }
      }
      const wrappedErr = new BusinessError(409, '版本已过期', rawConflict)
      expect(isOaFailedResult(wrappedErr)).toBe(false)
      expect(extractOaFailedResult<EvalReason>(wrappedErr)).toEqual(rawConflict)
      expect(extractOaFailureReason<EvalReason>(wrappedErr)).toBe('VERSION_CONFLICT')

      const localGuardErr = {
        code: 400,
        message: '本地状态已锁定',
        data: { reasonCode: 'LOCKED' }
      }
      expect(isOaFailedResult<EvalReason>(localGuardErr)).toBe(true)
      expect(extractOaFailureReason<EvalReason>(localGuardErr)).toBe('LOCKED')
    })

    it('防御 Jackson2Object data: "" 空串、脏子字段、成功响应与纯网络错误', () => {
      const emptyStrDataEnvelope = { code: 500, msg: '系统繁忙', data: '' }
      expect(isOaFailedResult(emptyStrDataEnvelope)).toBe(true)
      expect(extractOaFailedResult(emptyStrDataEnvelope)).toEqual(emptyStrDataEnvelope)
      expect(extractOaFailureReason(emptyStrDataEnvelope)).toBeNull()

      const dirtyInner = new BusinessError(422, '参数不完整', {
        code: 422,
        message: '参数不完整',
        data: { reasonCode: '', currentVersion: '' }
      })
      const normalized = extractOaFailedResult(dirtyInner)
      expect(normalized?.code).toBe(422)
      expect(extractOaFailureReason(dirtyInner)).toBeNull()

      expect(isOaFailedResult({ code: 0, data: { ok: 1 } })).toBe(false)
      expect(extractOaFailedResult({ code: 0, data: '' })).toBeNull()
      expect(extractOaFailedResult(new Error('Network timeout'))).toBeNull()
      expect(extractOaFailedResult(null)).toBeNull()
    })
  })

  describe('element-plus 桩工厂', () => {
    it('mockElMessage / mockElMessageBoxConfirm / mockElMessageBoxAlert', async () => {
      const msgSpies = mockElMessage()
      const handler = ElMessage.success('保存成功')
      handler.close()
      expect(msgSpies.success).toHaveBeenCalledWith('保存成功')

      const confirmSpy = mockElMessageBoxConfirm('confirm')
      const confirmData = await ElMessageBox.confirm('确认提交？')
      expect(confirmData.action).toBe('confirm')
      expect(confirmSpy).toHaveBeenCalledTimes(1)

      mockElMessageBoxConfirm('cancel')
      await expect(ElMessageBox.confirm('确认删除？')).rejects.toBe('cancel')

      const alertSpy = mockElMessageBoxAlert()
      const alertData = await ElMessageBox.alert('提示内容')
      expect(alertData.action).toBe('confirm')
      expect(alertSpy).toHaveBeenCalledTimes(1)
    })

    it('createFormInstanceStub / createTableInstanceStub / createTreeInstanceStub / Upload 桩', async () => {
      const validForm = createFormInstanceStub({ valid: true })
      expect(await validForm.validate()).toBe(true)

      const invalidForm = createFormInstanceStub({ valid: false })
      await expect(invalidForm.validate()).rejects.toBe(false)

      const rowA = { id: 1 }
      const rowB = { id: 2 }
      const tableStub = createTableInstanceStub([rowA])
      expect(tableStub.getSelectionRows()).toEqual([rowA])
      tableStub.toggleRowSelection(rowB, true)
      expect(tableStub.getSelectionRows()).toEqual([rowA, rowB])
      tableStub.clearSelection()
      expect(tableStub.getSelectionRows()).toEqual([])

      const node = createMockMenuNode({ menuId: 11, menuName: '角色管理' })
      const treeStub = createTreeInstanceStub({ checkedNodes: [node], checkedKeys: [11] })
      expect(treeStub.getCheckedNodes()).toEqual([node])
      treeStub.setCheckedKeys([11, 12])
      expect(treeStub.getCheckedKeys()).toEqual([11, 12])

      const rawFile = createUploadRawFileStub({ name: 'report.xlsx', uid: 7 })
      expect(rawFile.uid).toBe(7)
      const uploadFile = createUploadFileStub({ name: 'report.xlsx', status: 'success', uid: 7 })
      expect(uploadFile.percentage).toBe(100)
      expect(uploadFile.raw?.name).toBe('report.xlsx')
    })
  })

  describe('router-pinia 桩工厂', () => {
    it('setupTestPiniaWithAuth / createMockRouteLoaded / createTestRouterWithSpy', async () => {
      const menu = createMockMenuNode({ menuId: 2, menuUrl: '/sys/user' })
      const { authStore } = setupTestPiniaWithAuth({
        user: { userId: 88, userName: '审核员' },
        menus: [menu],
        permissions: ['sys:user:list']
      })
      expect(authStore.isLogend).toBe(true)
      expect(authStore.userInfo?.userId).toBe(88)
      expect(authStore.permissions).toEqual(['sys:user:list'])
      expect(createMockNavData({ menus: [menu] }).menus).toHaveLength(1)
      expect(createMockLoginTokenData().token).toBe('mock-session-token')
      expect(createMockUserInfo().loginCode).toBe('test_staff')

      const anon = setupTestPiniaWithAuth({ token: null })
      expect(anon.authStore.isLogend).toBe(false)
      expect(anon.authStore.userInfo).toBeNull()

      const routeSnapshot = createMockRouteLoaded({ path: '/flow/apply', query: { wfInstId: '9' } })
      expect(routeSnapshot.path).toBe('/flow/apply')
      expect(routeSnapshot.query.wfInstId).toBe('9')

      const { router, pushSpy, replaceSpy, backSpy } = await createTestRouterWithSpy({
        initialPath: '/'
      })
      expect(pushSpy).not.toHaveBeenCalled()
      await router.push('/target-page')
      expect(pushSpy).toHaveBeenCalledWith('/target-page')
      await router.replace('/replaced-page')
      expect(replaceSpy).toHaveBeenCalledWith('/replaced-page')
      router.back()
      expect(backSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('jsdom-env 与 flow-mocks 桩工厂', () => {
    it('installMatchMediaMock / ResizeObserver / ObjectUrl / Canvas2d / Lodop 安装与复原', () => {
      const mm = installMatchMediaMock(false)
      const mql = window.matchMedia('(max-width: 768px)')
      const listener = vi.fn()
      mql.addListener(listener)
      mm.setMatches(true, '(max-width: 768px)')
      expect(mql.matches).toBe(true)
      expect(listener).toHaveBeenCalledTimes(1)
      mm.restore()

      const ro = installResizeObserverMock()
      const el = document.createElement('div')
      const cb = vi.fn()
      const obs = new ResizeObserver(cb)
      obs.observe(el)
      expect(ro.getInstances()[0].targets.has(el)).toBe(true)
      ro.triggerAll()
      expect(cb).toHaveBeenCalledTimes(1)
      obs.unobserve(el)
      expect(ro.getInstances()[0].targets.has(el)).toBe(false)
      ro.restore()

      const objUrl = installObjectUrlMock('blob:test-')
      const url = URL.createObjectURL(new Blob(['x']))
      expect(url).toBe('blob:test-1')
      URL.revokeObjectURL(url)
      expect(objUrl.revokeSpy).toHaveBeenCalledWith('blob:test-1')
      objUrl.restore()

      const canvasMock = installCanvas2dContextMock()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      expect(ctx).not.toBeNull()
      if (ctx) {
        ctx.fillStyle = 'var(--ink)'
        ctx.fillText('ok', 0, 0)
      }
      expect(canvasMock.fillStyles).toEqual(['var(--ink)'])
      expect(canvasMock.fillTextSpy).toHaveBeenCalledWith('ok', 0, 0)
      canvasMock.restore()

      const lodopMock = installLodopMock()
      expect(lodopMock.lodop.PRINT_INIT('test')).toBe(true)
      lodopMock.clear()
      expect('getCLodop' in window).toBe(false)
      lodopMock.restore()
    })

    it('flow-mocks 六状态预设、复合载荷与四泛型 FlowFormApi 桩', async () => {
      expect(createFlowStateMock('approver-pending').isOprate).toBe(true)
      expect(createFlowStateMock('archived-readonly').isH).toBe(true)
      expect(createFlowActionVisibilityMock({ showPrint: true }).showPrint).toBe(true)
      expect(createWfBaseMsgMock({ wfTitle: '请假单' }).wfTitle).toBe('请假单')

      const payload = createFlowSubmitPayloadMock('holiday', { days: 2 })
      expect(payload.holiday.days).toBe(2)
      expect(payload.wfBaseMsg.wfInstId).toBe(1001)

      const apiMock = createFlowFormApiMock<
        { id: number },
        { days: number },
        number,
        { submitted: boolean }
      >({
        info: { id: 10 },
        saveResult: 1001,
        submitResult: { submitted: true }
      })
      expect(await apiMock.getInfo(10)).toEqual({ id: 10 })
      expect(await apiMock.save({ days: 2 })).toBe(1001)
      expect(await apiMock.submit({ days: 2 })).toEqual({ submitted: true })

      expect(createFlowTaskLogItemMock().actionName).toBe('提交审批')
      expect(createRefundableActItemMock().key).toBe('wfApply')
    })
  })
})
