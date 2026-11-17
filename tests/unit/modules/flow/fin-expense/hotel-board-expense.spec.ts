import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { defineComponent, h, nextTick } from 'vue'
import HotelExpenseView from '@/modules/flow/fin-expense/views/HotelExpenseView.vue'
import BoardExpenseView from '@/modules/flow/fin-expense/views/BoardExpenseView.vue'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as projectCoreApi from '@/api/project/core'
import * as buildApi from '@/api/project/build'
import * as instApi from '@/api/flow/inst'
import {
  useHotelExpenseForm,
  buildHotelWfTitle,
  checkHotelExpenseForm,
  buildHotelExpenseEntity
} from '@/modules/flow/fin-expense/composables/useHotelExpenseForm'
import {
  useBoardExpenseForm,
  buildBoardWfTitle,
  checkBoardExpenseForm,
  buildBoardExpenseEntity
} from '@/modules/flow/fin-expense/composables/useBoardExpenseForm'
import type { BoardExpenseDetailResponse, HotelExpenseDetailResponse } from '@/api/flow/fin-expense'
import type { BoardExpenseFormModel, HotelExpenseFormModel } from '@/modules/flow/fin-expense/types'

/** 详情接口使用的中午 UTC 时间戳：任意常见时区下本地日期均为当天，避免时区抖动 */
const NOON_2026_01_01 = new Date('2026-01-01T12:00:00Z').getTime()
const NOON_2026_01_05 = new Date('2026-01-05T12:00:00Z').getTime()

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 在挂载的宿主组件中运行组合式函数，返回其实例（供直接断言内部状态） */
function mountComposable<T>(useHook: () => T): T {
  let result!: T
  const Host = defineComponent({
    setup() {
      result = useHook()
      return () => h('div')
    }
  })
  mount(Host)
  return result
}

/** 构造全部填写正确的住宿费月结表单值 */
function createValidHotelForm(): HotelExpenseFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    projectId: '',
    projectName: '',
    location: '福州酒店',
    reason: '项目洽谈接待',
    guest: '张三、李四',
    roomsNum: 2,
    checkInDate: '2026-01-01',
    leftDate: '2026-01-05',
    days: '',
    costOrg: '工程部',
    expense: '2000'
  }
}

/** 构造全部填写正确的酒店签单表单值 */
function createValidBoardForm(): BoardExpenseFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    projectId: '',
    projectName: '',
    location: '福州酒店',
    reason: '项目洽谈接待',
    guest: '张三、李四',
    guestNum: 4,
    mealDate: '2026-01-05',
    costOrg: '工程部',
    expense: '2000'
  }
}

describe('招待费-住宿费月结/酒店签单审批（T-0052 分片 B）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    } as never

    vi.spyOn(finExpenseApi, 'getHotelExpenseApi').mockResolvedValue(
      {} as HotelExpenseDetailResponse
    )
    vi.spyOn(finExpenseApi, 'getBoardExpenseApi').mockResolvedValue(
      {} as BoardExpenseDetailResponse
    )
    vi.spyOn(finExpenseApi, 'saveHotelExpenseApi').mockResolvedValue({ wfInstId: 555 })
    vi.spyOn(finExpenseApi, 'submitHotelExpenseApi').mockResolvedValue({ wfInstId: 555 })
    vi.spyOn(finExpenseApi, 'saveBoardExpenseApi').mockResolvedValue({ wfInstId: 666 })
    vi.spyOn(finExpenseApi, 'submitBoardExpenseApi').mockResolvedValue({ wfInstId: 666 })
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: 'P01',
      projectName: '福厦高铁二标段'
    })
    vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([
      { registrant: 101, registrantName: '李四' }
    ])
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: {
        list: [{ projectId: 'P01', projectName: '福厦高铁二标段', projectCateName: '市政工程' }],
        total: 1,
        pageSize: 5,
        pages: 1
      }
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({})
  })

  /* ---------------- 组合式函数：流程标题 ---------------- */

  describe('流程标题计算（旧 computed.defWfTitle）', () => {
    it('住宿费月结标题为 申请人_住宿费月结费用审批申请表', () => {
      expect(buildHotelWfTitle('张三')).toBe('张三_住宿费月结费用审批申请表')
    })

    it('酒店签单标题为 申请人_酒店签单费用审批申请表', () => {
      expect(buildBoardWfTitle('李四')).toBe('李四_酒店签单费用审批申请表')
    })

    it('组合式实例标题随申请人姓名联动并同步回表单', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      const board = mountComposable(useBoardExpenseForm)

      hotel.form.applyManName = '王五'
      board.form.applyManName = '赵六'
      await nextTick()

      expect(hotel.defWfTitle.value).toBe('王五_住宿费月结费用审批申请表')
      expect(board.defWfTitle.value).toBe('赵六_酒店签单费用审批申请表')
      expect(hotel.form.wfTitle).toBe('王五_住宿费月结费用审批申请表')
      expect(board.form.wfTitle).toBe('赵六_酒店签单费用审批申请表')
    })
  })

  /* ---------------- 组合式函数：天数计算 ---------------- */

  describe('入住天数计算（旧 computed.days / getDays）', () => {
    it('正常跨日返回整天数并按旧代码展示裸数字', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      hotel.form.checkInDate = '2026-01-01'
      hotel.form.leftDate = '2026-01-05'
      await nextTick()

      expect(hotel.computedDays.value).toBe(4)
      expect(hotel.daysDisplay.value).toBe('4')
    })

    it('同日返回 0', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      hotel.form.checkInDate = '2026-01-01'
      hotel.form.leftDate = '2026-01-01'
      await nextTick()

      expect(hotel.computedDays.value).toBe(0)
    })

    it('离开时间为空返回 undefined', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      hotel.form.checkInDate = '2026-01-01'
      hotel.form.leftDate = ''
      await nextTick()

      expect(hotel.computedDays.value).toBeUndefined()
      expect(hotel.daysDisplay.value).toBe('')
    })

    it('入住时间为空返回 undefined', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      hotel.form.checkInDate = ''
      hotel.form.leftDate = '2026-01-05'
      await nextTick()

      expect(hotel.computedDays.value).toBeUndefined()
    })

    it('非法日期返回 undefined', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      hotel.form.checkInDate = 'not-a-date'
      hotel.form.leftDate = '2026-01-05'
      await nextTick()

      expect(hotel.computedDays.value).toBeUndefined()
    })
  })

  /* ---------------- 组合式函数：提交前校验 ---------------- */

  describe('住宿费月结提交前校验（旧 checkForm 九条，顺序与文案不可变）', () => {
    it('全部填写正确时通过', () => {
      expect(checkHotelExpenseForm(createValidHotelForm())).toEqual({ valid: true, message: '' })
    })

    it('住宿地点缺失时提示请填写住宿地点！', () => {
      const form = createValidHotelForm()
      form.location = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写住宿地点！')
    })

    it('招待人员缺失时提示请填写招待人员！', () => {
      const form = createValidHotelForm()
      form.guest = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写招待人员！')
    })

    it('需用房间数缺失时提示请填写需用房间数！', () => {
      const form = createValidHotelForm()
      form.roomsNum = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写需用房间数！')
    })

    it('入住时间缺失时提示请填写入住时间！', () => {
      const form = createValidHotelForm()
      form.checkInDate = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写入住时间！')
    })

    it('离开时间缺失时提示请填写离开时间！', () => {
      const form = createValidHotelForm()
      form.leftDate = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写离开时间！')
    })

    it('离开时间等于入住时间时提示请正确填写入住及离开时间！', () => {
      const form = createValidHotelForm()
      form.leftDate = '2026-01-01'
      expect(checkHotelExpenseForm(form).message).toBe('请正确填写入住及离开时间！')
    })

    it('离开时间早于入住时间时提示请正确填写入住及离开时间！', () => {
      const form = createValidHotelForm()
      form.checkInDate = '2026-01-05'
      form.leftDate = '2026-01-01'
      expect(checkHotelExpenseForm(form).message).toBe('请正确填写入住及离开时间！')
    })

    it('预计费用缺失时提示请填写预计费用！', () => {
      const form = createValidHotelForm()
      form.expense = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写预计费用！')
    })

    it('费用归属缺失时提示请填写费用归属！', () => {
      const form = createValidHotelForm()
      form.costOrg = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写费用归属！')
    })

    it('招待事由缺失时提示请填写招待事由！', () => {
      const form = createValidHotelForm()
      form.reason = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写招待事由！')
    })

    it('多处缺失时按旧代码顺序返回第一条', () => {
      const form = createValidHotelForm()
      form.location = ''
      form.guest = ''
      form.roomsNum = ''
      form.reason = ''
      expect(checkHotelExpenseForm(form).message).toBe('请填写住宿地点！')
    })

    it('组合式 checkForm 以 ElMessage.warning 提示并返回 false', () => {
      const hotel = mountComposable(useHotelExpenseForm)
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      expect(hotel.checkForm()).toBe(false)
      expect(warnSpy).toHaveBeenCalledWith('请填写住宿地点！')
    })
  })

  describe('酒店签单提交前校验（旧 checkForm 七条，顺序与文案不可变）', () => {
    it('全部填写正确时通过', () => {
      expect(checkBoardExpenseForm(createValidBoardForm())).toEqual({ valid: true, message: '' })
    })

    it('用餐地点缺失时提示请填写用餐地点！', () => {
      const form = createValidBoardForm()
      form.location = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写用餐地点！')
    })

    it('招待人员缺失时提示请填写招待人员！', () => {
      const form = createValidBoardForm()
      form.guest = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写招待人员！')
    })

    it('招待人数缺失时提示请填写招待人数！', () => {
      const form = createValidBoardForm()
      form.guestNum = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写招待人数！')
    })

    it('用餐时间缺失时提示请填写用餐时间！', () => {
      const form = createValidBoardForm()
      form.mealDate = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写用餐时间！')
    })

    it('预估费用缺失时提示请填写预估费用！', () => {
      const form = createValidBoardForm()
      form.expense = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写预估费用！')
    })

    it('费用归属缺失时提示请填写费用归属！', () => {
      const form = createValidBoardForm()
      form.costOrg = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写费用归属！')
    })

    it('招待事由缺失时提示请填写招待事由！', () => {
      const form = createValidBoardForm()
      form.reason = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写招待事由！')
    })

    it('多处缺失时按旧代码顺序返回第一条', () => {
      const form = createValidBoardForm()
      form.location = ''
      form.guest = ''
      form.reason = ''
      expect(checkBoardExpenseForm(form).message).toBe('请填写用餐地点！')
    })

    it('组合式 checkForm 以 ElMessage.warning 提示并返回 false', () => {
      const board = mountComposable(useBoardExpenseForm)
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      expect(board.checkForm()).toBe(false)
      expect(warnSpy).toHaveBeenCalledWith('请填写用餐地点！')
    })
  })

  /* ---------------- 组合式函数：载荷组装 ---------------- */

  describe('载荷组装（旧 initformInfo，接口契约零改动）', () => {
    it('住宿费月结：wfCode、日期时间戳、计算天数、六键 wfBaseMsg 与 attaches', async () => {
      const hotel = mountComposable(useHotelExpenseForm)
      Object.assign(hotel.form, {
        ...createValidHotelForm(),
        wfInstId: '555',
        wfId: '88',
        applyMan: '1001',
        applyManName: '张三',
        applyDate: '2026-01-01'
      })
      await nextTick()

      const payload = hotel.buildPayload()
      const entity = payload.hotelExpenseExtend

      expect(entity.wfCode).toBe('hotelExpense')
      expect(entity.checkInDate).toBe(new Date('2026-01-01').getTime())
      expect(entity.leftDate).toBe(new Date('2026-01-05').getTime())
      expect(entity.days).toBe(4)
      expect(entity.applyDate).toBeUndefined()
      expect(entity.guest).toBe('张三、李四')
      expect(entity.roomsNum).toBe(2)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_住宿费月结费用审批申请表')
      expect(Object.keys(payload.wfBaseMsg).sort()).toEqual([
        'importance',
        'isHide',
        'nextStaffId',
        'wfId',
        'wfInstId',
        'wfTitle'
      ])
      expect(payload.attaches).toEqual([])
    })

    it('住宿费月结：纯函数实体组装同样剥离 applyDate 并转换日期', () => {
      const entity = buildHotelExpenseEntity(createValidHotelForm(), 4)
      expect(entity.wfCode).toBe('hotelExpense')
      expect(entity.checkInDate).toBe(new Date('2026-01-01').getTime())
      expect(entity.leftDate).toBe(new Date('2026-01-05').getTime())
      expect(entity.days).toBe(4)
      expect(entity.applyDate).toBeUndefined()
    })

    it('酒店签单：wfCode、用餐时间时间戳与载荷键名', async () => {
      const board = mountComposable(useBoardExpenseForm)
      Object.assign(board.form, {
        ...createValidBoardForm(),
        applyManName: '张三',
        applyMan: '1001',
        wfId: '99'
      })
      await nextTick()

      const payload = board.buildPayload()
      const entity = payload.boardExpenseExtend

      expect(entity.wfCode).toBe('boardExpense')
      expect(entity.mealDate).toBe(new Date('2026-01-05').getTime())
      expect(entity.applyDate).toBeUndefined()
      expect(entity.guestNum).toBe(4)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_酒店签单费用审批申请表')
      expect(Object.keys(payload).sort()).toEqual(['attaches', 'boardExpenseExtend', 'wfBaseMsg'])
    })

    it('酒店签单：纯函数实体组装剥离 applyDate 并转换用餐时间', () => {
      const entity = buildBoardExpenseEntity(createValidBoardForm())
      expect(entity.wfCode).toBe('boardExpense')
      expect(entity.mealDate).toBe(new Date('2026-01-05').getTime())
      expect(entity.applyDate).toBeUndefined()
    })
  })

  /* ---------------- 组合式函数：详情回填 ---------------- */

  describe('详情回填（旧 getDetail，业务实体键路径）', () => {
    it('住宿费月结：回填 hotelExpenseExtend、格式化日期并回填项目名', async () => {
      routeQuery.wfInstId = '555'
      vi.spyOn(finExpenseApi, 'getHotelExpenseApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 555,
          wfId: 9,
          wfTitle: '张三_住宿费月结费用审批申请表',
          importance: '1',
          isHide: '0',
          nextStaffId: ''
        },
        hotelExpenseExtend: {
          applyMan: '1001',
          applyManName: '张三',
          orgName: '工程部',
          applyDate: NOON_2026_01_01,
          location: '福州酒店',
          guest: '张三',
          roomsNum: 2,
          checkInDate: NOON_2026_01_01,
          leftDate: NOON_2026_01_05,
          costOrg: '工程部',
          expense: '2000',
          reason: '项目洽谈接待',
          projectId: 'P01'
        },
        attaches: [{ fileId: 1, fileName: '住宿凭证.pdf' }]
      } as HotelExpenseDetailResponse)

      const hotel = mountComposable(useHotelExpenseForm)
      await hotel.init()

      expect(hotel.form.applyManName).toBe('张三')
      expect(hotel.form.location).toBe('福州酒店')
      expect(hotel.form.applyDate).toBe('2026-01-01')
      expect(hotel.form.checkInDate).toBe('2026-01-01')
      expect(hotel.form.leftDate).toBe('2026-01-05')
      expect(hotel.form.projectId).toBe('P01')
      expect(hotel.form.projectName).toBe('福厦高铁二标段')
      expect(hotel.attaches.value).toHaveLength(1)
      expect(projectCoreApi.getProjectFormInfoApi).toHaveBeenCalledWith('P01')
    })

    it('酒店签单：回填 boardExpenseExtend、格式化日期并回填项目名', async () => {
      routeQuery.wfInstId = '666'
      vi.spyOn(finExpenseApi, 'getBoardExpenseApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 666,
          wfId: 10,
          wfTitle: '张三_酒店签单费用审批申请表',
          importance: '1',
          isHide: '0',
          nextStaffId: ''
        },
        boardExpenseExtend: {
          applyMan: '1001',
          applyManName: '张三',
          orgName: '工程部',
          applyDate: NOON_2026_01_01,
          location: '福州酒店',
          guest: '张三',
          guestNum: 4,
          mealDate: NOON_2026_01_05,
          costOrg: '工程部',
          expense: '2000',
          reason: '项目洽谈接待',
          projectId: 'P02'
        },
        attaches: [{ fileId: 2, fileName: '用餐凭证.pdf' }]
      } as BoardExpenseDetailResponse)

      const board = mountComposable(useBoardExpenseForm)
      await board.init()

      expect(board.form.applyManName).toBe('张三')
      expect(board.form.applyDate).toBe('2026-01-01')
      expect(board.form.mealDate).toBe('2026-01-05')
      expect(board.form.guestNum).toBe(4)
      expect(board.form.projectId).toBe('P02')
      expect(board.form.projectName).toBe('福厦高铁二标段')
      expect(board.attaches.value).toHaveLength(1)
      expect(projectCoreApi.getProjectFormInfoApi).toHaveBeenCalledWith('P02')
    })
  })

  /* ---------------- 视图层：住宿费月结审批 ---------------- */

  describe('住宿费月结审批视图 (HotelExpenseView.vue)', () => {
    it('新建模式初始化申请人、部门与申请日期', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.text()).toContain('招待费-住宿费月结审批')
      const vm = wrapper.vm as unknown as { form: HotelExpenseFormModel }
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('财务部')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 旧 :55 部门行内标签为「所在部门：」（经共享组件 orgLabel prop 传入）
      expect(wrapper.text()).toContain('所在部门')
    })

    it('渲染关键字段标签', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const labels = [
        '住宿地点',
        '招待人员',
        '需用房间',
        '入住时间',
        '离开时间',
        '入住天数',
        '费用归属',
        '预计费用',
        '招待事由'
      ]
      for (const label of labels) {
        expect(wrapper.text()).toContain(label)
      }
    })

    it('编辑态显示保存/提交，归档态（isH=1）不显示', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const findBtn = (root: typeof wrapper, text: string) =>
        root.findAll('button').find((b) => b.text().includes(text))
      expect(findBtn(wrapper, '保存')).toBeDefined()
      expect(findBtn(wrapper, '提交申请')).toBeDefined()

      routeQuery.isH = '1'
      const archived = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(findBtn(archived, '保存')).toBeUndefined()
      expect(findBtn(archived, '提交申请')).toBeUndefined()
      // 打印按钮常驻（旧代码 8 表单一致）
      expect(findBtn(archived, '打印')).toBeDefined()
    })

    it('保存触发 saveHotelExpenseApi 且载荷键名正确', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn?.trigger('click')
      await flushPromises()

      expect(finExpenseApi.saveHotelExpenseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(finExpenseApi.saveHotelExpenseApi).mock.calls[0][0]
      expect(Object.keys(payload).sort()).toEqual(['attaches', 'hotelExpenseExtend', 'wfBaseMsg'])
      expect(payload.hotelExpenseExtend.wfCode).toBe('hotelExpense')
    })

    it('提交触发 submitHotelExpenseApi 且日期转时间戳、天数带入', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: HotelExpenseFormModel }
      Object.assign(vm.form, {
        location: '福州酒店',
        guest: '张三、李四',
        roomsNum: 2,
        checkInDate: '2026-01-01',
        leftDate: '2026-01-05',
        expense: '2000',
        costOrg: '工程部',
        reason: '项目洽谈接待'
      })
      await flushPromises()

      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      await submitBtn?.trigger('click')
      await flushPromises()

      expect(finExpenseApi.submitHotelExpenseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(finExpenseApi.submitHotelExpenseApi).mock.calls[0][0]
      expect(payload.hotelExpenseExtend.checkInDate).toBe(new Date('2026-01-01').getTime())
      expect(payload.hotelExpenseExtend.leftDate).toBe(new Date('2026-01-05').getTime())
      expect(payload.hotelExpenseExtend.days).toBe(4)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_住宿费月结费用审批申请表')
    })

    it('校验未通过时拦截提交并提示', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const warnSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      await submitBtn?.trigger('click')
      await flushPromises()

      expect(warnSpy).toHaveBeenCalledWith('请填写住宿地点！')
      expect(finExpenseApi.submitHotelExpenseApi).not.toHaveBeenCalled()
    })

    it('项目选择弹窗确认后写入 projectId/projectName', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const infoSection = wrapper.findComponent({ name: 'HotelExpenseInfoSection' })
      infoSection.vm.$emit('select-project')
      await flushPromises()

      const dialog = wrapper.findComponent({ name: 'FinExpenseProjectSelectDialog' })
      expect(dialog.props('visible')).toBe(true)

      dialog.vm.$emit('confirm', {
        projectId: 'P01',
        projectName: '福厦高铁二标段',
        projectCateName: '市政工程'
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: HotelExpenseFormModel }
      expect(vm.form.projectId).toBe('P01')
      expect(vm.form.projectName).toBe('福厦高铁二标段')
    })

    it('P0-2 防回归：在子组件 HotelExpenseInfoSection 输入框真实输入时通过 update:field 同步更新父组件 form 与入住天数', async () => {
      const wrapper = mount(HotelExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const infoSection = wrapper.findComponent({ name: 'HotelExpenseInfoSection' })
      const cells = infoSection.findAll('.field-cell')
      const findInputByLabel = (label: string) =>
        cells
          .find((c) => c.find('.field-label').text().includes(label))
          ?.findComponent({ name: 'ElInput' })

      findInputByLabel('招待人员')?.vm.$emit('update:modelValue', '王总、赵工')
      findInputByLabel('需用房间')?.vm.$emit('update:modelValue', '3')
      findInputByLabel('预计费用')?.vm.$emit('update:modelValue', '1500')
      findInputByLabel('费用归属')?.vm.$emit('update:modelValue', '桥梁事业部')
      findInputByLabel('招待事由')?.vm.$emit('update:modelValue', '标段技术交底接待')

      const datePickers = infoSection.findAllComponents({ name: 'ElDatePicker' })
      datePickers[0]?.vm.$emit('update:modelValue', '2026-02-01')
      datePickers[1]?.vm.$emit('update:modelValue', '2026-02-04')
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: HotelExpenseFormModel; daysDisplay: string }
      expect(vm.form.guest).toBe('王总、赵工')
      expect(vm.form.roomsNum).toBe('3')
      expect(vm.form.expense).toBe('1500')
      expect(vm.form.costOrg).toBe('桥梁事业部')
      expect(vm.form.reason).toBe('标段技术交底接待')
      expect(vm.form.checkInDate).toBe('2026-02-01')
      expect(vm.form.leftDate).toBe('2026-02-04')
      expect(vm.daysDisplay).toBe('3')
    })
  })

  /* ---------------- 视图层：酒店签单审批 ---------------- */

  describe('酒店签单审批视图 (BoardExpenseView.vue)', () => {
    it('新建模式初始化申请人、部门与申请日期', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.text()).toContain('招待费-酒店签单审批')
      const vm = wrapper.vm as unknown as { form: BoardExpenseFormModel }
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('财务部')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 旧 :55 部门行内标签为「所在部门：」（经共享组件 orgLabel prop 传入）
      expect(wrapper.text()).toContain('所在部门')
    })

    it('渲染关键字段标签', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const labels = [
        '用餐地点',
        '招待人员',
        '招待人数',
        '用餐时间',
        '费用归属',
        '预计费用',
        '招待事由'
      ]
      for (const label of labels) {
        expect(wrapper.text()).toContain(label)
      }
    })

    it('编辑态显示保存/提交，归档态（isH=1）不显示', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const findBtn = (root: typeof wrapper, text: string) =>
        root.findAll('button').find((b) => b.text().includes(text))
      expect(findBtn(wrapper, '保存')).toBeDefined()
      expect(findBtn(wrapper, '提交申请')).toBeDefined()

      routeQuery.isH = '1'
      const archived = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(findBtn(archived, '保存')).toBeUndefined()
      expect(findBtn(archived, '提交申请')).toBeUndefined()
      expect(findBtn(archived, '打印')).toBeDefined()
    })

    it('保存触发 saveBoardExpenseApi 且载荷键名正确', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn?.trigger('click')
      await flushPromises()

      expect(finExpenseApi.saveBoardExpenseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(finExpenseApi.saveBoardExpenseApi).mock.calls[0][0]
      expect(Object.keys(payload).sort()).toEqual(['attaches', 'boardExpenseExtend', 'wfBaseMsg'])
      expect(payload.boardExpenseExtend.wfCode).toBe('boardExpense')
    })

    it('提交触发 submitBoardExpenseApi 且用餐时间转时间戳', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: BoardExpenseFormModel }
      Object.assign(vm.form, {
        location: '福州酒店',
        guest: '张三、李四',
        guestNum: 4,
        mealDate: '2026-01-05',
        expense: '2000',
        costOrg: '工程部',
        reason: '项目洽谈接待'
      })
      await flushPromises()

      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      await submitBtn?.trigger('click')
      await flushPromises()

      expect(finExpenseApi.submitBoardExpenseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(finExpenseApi.submitBoardExpenseApi).mock.calls[0][0]
      expect(payload.boardExpenseExtend.mealDate).toBe(new Date('2026-01-05').getTime())
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_酒店签单费用审批申请表')
    })

    it('校验未通过时拦截提交并提示', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const warnSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      await submitBtn?.trigger('click')
      await flushPromises()

      expect(warnSpy).toHaveBeenCalledWith('请填写用餐地点！')
      expect(finExpenseApi.submitBoardExpenseApi).not.toHaveBeenCalled()
    })

    it('项目选择弹窗确认后写入 projectId/projectName', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const infoSection = wrapper.findComponent({ name: 'BoardExpenseInfoSection' })
      infoSection.vm.$emit('select-project')
      await flushPromises()

      const dialog = wrapper.findComponent({ name: 'FinExpenseProjectSelectDialog' })
      expect(dialog.props('visible')).toBe(true)

      dialog.vm.$emit('confirm', { projectId: 'P02', projectName: '漳州跨海大桥' })
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: BoardExpenseFormModel }
      expect(vm.form.projectId).toBe('P02')
      expect(vm.form.projectName).toBe('漳州跨海大桥')
    })

    it('P0-3 防回归：在子组件 BoardExpenseInfoSection 输入框真实输入时通过 update:field 同步更新父组件 form', async () => {
      const wrapper = mount(BoardExpenseView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const infoSection = wrapper.findComponent({ name: 'BoardExpenseInfoSection' })
      const cells = infoSection.findAll('.field-cell')
      const findInputByLabel = (label: string) =>
        cells
          .find((c) => c.find('.field-label').text().includes(label))
          ?.findComponent({ name: 'ElInput' })

      findInputByLabel('招待人员')?.vm.$emit('update:modelValue', '林总一行')
      findInputByLabel('招待人数')?.vm.$emit('update:modelValue', '6')
      findInputByLabel('预计费用')?.vm.$emit('update:modelValue', '1800')
      findInputByLabel('费用归属')?.vm.$emit('update:modelValue', '市政工程部')
      findInputByLabel('招待事由')?.vm.$emit('update:modelValue', '业主单位商务会餐')

      const datePicker = infoSection.findComponent({ name: 'ElDatePicker' })
      datePicker?.vm.$emit('update:modelValue', '2026-02-10')
      await flushPromises()

      const vm = wrapper.vm as unknown as { form: BoardExpenseFormModel }
      expect(vm.form.guest).toBe('林总一行')
      expect(vm.form.guestNum).toBe('6')
      expect(vm.form.mealDate).toBe('2026-02-10')
      expect(vm.form.expense).toBe('1800')
      expect(vm.form.costOrg).toBe('市政工程部')
      expect(vm.form.reason).toBe('业主单位商务会餐')
    })
  })
})
