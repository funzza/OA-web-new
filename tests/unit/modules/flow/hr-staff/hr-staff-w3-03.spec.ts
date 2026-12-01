import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentPublicInstance } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import JobApplyView from '@/modules/flow/hr-staff/views/JobApplyView.vue'
import RecruitApplyView from '@/modules/flow/hr-staff/views/RecruitApplyView.vue'
import StaffEntryApplyView from '@/modules/flow/hr-staff/views/StaffEntryApplyView.vue'
import StaffContractSignApplyView from '@/modules/flow/hr-staff/views/StaffContractSignApplyView.vue'
import RegularWorkerApplyView from '@/modules/flow/hr-staff/views/RegularWorkerApplyView.vue'
import ResignApplyView from '@/modules/flow/hr-staff/views/ResignApplyView.vue'
import SocialSecurityTransferView from '@/modules/flow/hr-staff/views/SocialSecurityTransferView.vue'
import {
  HR_STAFF_IMPORTANCE_OPTIONS,
  computeJobApplyProgress,
  computeRecruitApplyProgress,
  computeRegularWorkerProgress,
  computeResignApplyProgress,
  computeSocialSecurityProgress,
  computeStaffContractSignProgress,
  computeStaffEntryProgress,
  formatDisplayWfTitle,
  hasNonEmptyValue,
  normalizeImportanceValue,
  resolveHrStaffSaveHint
} from '@/modules/flow/hr-staff/composables/hrStaffProgress'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import * as hrStaffApi from '@/api/flow/hr-staff'
import * as instApi from '@/api/flow/inst'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

function createUser(): UserInfo {
  return {
    userId: 101,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    staffId: 1001,
    userType: 3
  }
}

function resetRouteQuery(next: Record<string, string> = {}) {
  for (const key of Object.keys(routeQuery)) {
    delete routeQuery[key]
  }
  Object.assign(routeQuery, next)
}

function getVmObject(vm: object, key: string): object {
  const value: unknown = Reflect.get(vm, key)
  if (!value || typeof value !== 'object') {
    throw new Error(`Expected object on vm.${key}`)
  }
  return value
}

describe('W3-03 分片 C：人事员工异动类 7 视图 P0/P1/P2 修复与进度回归', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
    setupPlatformTestSpies()
    resetRouteQuery()
    useAuthStore().userInfo = createUser()

    vi.spyOn(hrStaffApi, 'getJobApplyInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '求职标题', importance: 2 },
      jobApply: {
        applyMan: 101,
        applyManName: '张三',
        name: '李四',
        sex: '1',
        age: '26',
        post: '工程师',
        maxEducatiom: '4'
      },
      fileInfos: []
    })
    vi.spyOn(hrStaffApi, 'saveJobApplyApi').mockResolvedValue(10)
    vi.spyOn(hrStaffApi, 'getRecruitInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '招聘标题', importance: 3 },
      recruitExtend: { postName: '前端', numberNeeded: '1', expectDate: '2026-06-01' },
      attaches: []
    })
    vi.spyOn(hrStaffApi, 'saveRecruitApi').mockResolvedValue(20)
    vi.spyOn(hrStaffApi, 'getRegularWorkerInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 30, wfId: 3, wfTitle: '转正标题', importance: 2 },
      regularWorkerExtend: { postName: '开发', superior: '王五', principal: '赵六' },
      attaches: []
    })
    vi.spyOn(hrStaffApi, 'saveRegularWorkerApi').mockResolvedValue(30)
    vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([])
    vi.spyOn(hrStaffApi, 'getSocialSecurityTransferInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 40, wfId: 4, wfTitle: '社保标题', importance: '' },
      socialSecurityTransfer: { staffName: '张三', departmentName: '技术部', type: '0' },
      fileInfos: []
    })
    vi.spyOn(hrStaffApi, 'saveSocialSecurityTransferApi').mockResolvedValue(40)
    vi.spyOn(hrStaffApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
      { keyValue: '1', valueName: '宏发路桥' }
    ])
    vi.spyOn(hrStaffApi, 'pageStaffStateApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'pageStationApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'pagePostApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'getStaffEntryInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 50, wfId: 5, wfTitle: '入职标题', importance: 1 },
      staffBaseExtend: {},
      staffEntryApplyExtend: {},
      staffContractList: [],
      onlineSealAttachInfos: []
    })
    vi.spyOn(hrStaffApi, 'getStaffContractSignInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 60, wfId: 6, wfTitle: '合同标题', importance: 1 },
      staffContractSignApply: {},
      staffContractDtoList: [],
      onlineSealAttachInfos: []
    })
    vi.spyOn(hrStaffApi, 'getResignApplyInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 70, wfId: 7, wfTitle: '离职标题', importance: 1 },
      resignApply: { haveCertificate: '0', cause: '个人发展' },
      licenceInfos: []
    })
    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  describe('P0-1：importance 后端权威枚举契约（1=正常 / 2=重要 / 3=紧急）', () => {
    it('权威枚举常量与数值/空串归一纯函数严格符合 WfBaseMsg.java:17', () => {
      expect(HR_STAFF_IMPORTANCE_OPTIONS).toEqual([
        { label: '正常', value: '1' },
        { label: '重要', value: '2' },
        { label: '紧急', value: '3' }
      ])
      expect(normalizeImportanceValue(1)).toBe('1')
      expect(normalizeImportanceValue(2)).toBe('2')
      expect(normalizeImportanceValue(3)).toBe('3')
      expect(normalizeImportanceValue('')).toBe('1')
      expect(normalizeImportanceValue(null)).toBe('1')
      expect(normalizeImportanceValue(undefined)).toBe('1')
    })

    it.each([
      { name: 'JobApplyView（岗位/求职申请）', component: JobApplyView },
      { name: 'RecruitApplyView（招聘申请）', component: RecruitApplyView },
      { name: 'RegularWorkerApplyView（转正申请）', component: RegularWorkerApplyView },
      { name: 'SocialSecurityTransferView（社保增减员）', component: SocialSecurityTransferView }
    ])('$name 新建默认值为 "1" 且显示「正常」，选项严格为 1/2/3', async ({ component }) => {
      const wrapper = mount(component, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const baseGrid =
        wrapper.findComponent<
          ComponentPublicInstance<{ fields: FlowFieldSchema[]; modelValue: object }>
        >(FlowFieldGrid)
      const fields = baseGrid.props('fields')
      const modelValue = baseGrid.props('modelValue')
      const importance = Reflect.get(modelValue, 'importance')

      expect(importance).toBe('1')
      const field = fields.find((item) => item.key === 'importance')
      expect(field?.options).toEqual([
        { label: '正常', value: '1' },
        { label: '重要', value: '2' },
        { label: '紧急', value: '3' }
      ])
      const matched = field?.options?.find((opt) => opt.value === importance)
      expect(matched?.label).toBe('正常')
    })

    it('详情回填数值型 2/3 归一为字符串且空串兜底 "1"，保存提交值严格落在 1/2/3', async () => {
      // 1. 求职申请：回填数值 2 -> '2'，保存载荷严格携带 '2'
      resetRouteQuery({ wfInstId: '10', wfId: '1' })
      const jobWrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const jobForm = getVmObject(jobWrapper.vm, 'form')
      expect(Reflect.get(jobForm, 'importance')).toBe('2')
      const saveBtn = jobWrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn?.trigger('click')
      await flushPromises()
      expect(hrStaffApi.saveJobApplyApi).toHaveBeenCalled()
      const savedJobPayload = vi.mocked(hrStaffApi.saveJobApplyApi).mock.calls[0][0]
      expect(['1', '2', '3']).toContain(String(savedJobPayload.wfBaseMsg.importance))
      expect(savedJobPayload.wfBaseMsg.importance).toBe('2')

      // 2. 招聘申请：回填数值 3 -> '3'
      resetRouteQuery({ wfInstId: '20', wfId: '2' })
      const recruitWrapper = mount(RecruitApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(Reflect.get(getVmObject(recruitWrapper.vm, 'form'), 'importance')).toBe('3')

      // 3. 转正申请：回填数值 2 -> '2'
      resetRouteQuery({ wfInstId: '30', wfId: '3' })
      const regularWrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(Reflect.get(getVmObject(regularWrapper.vm, 'form'), 'importance')).toBe('2')

      // 4. 社保申请：后端 Jackson null -> "" 兜底回落为 '1'（正常）
      resetRouteQuery({ wfInstId: '40', wfId: '4' })
      const socialWrapper = mount(SocialSecurityTransferView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      expect(Reflect.get(getVmObject(socialWrapper.vm, 'form'), 'importance')).toBe('1')
    })
  })

  describe('P1-1：离职申请动态分节序号 +「选择证照」按钮禁用条件', () => {
    it('无证照时序号严格连续为 01→02（无跳号/撞号），有证照与交接汇总时顺序递增', async () => {
      const wrapper = mount(ResignApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const readSections = () =>
        (wrapper.findComponent(FlowShell).props('sections') as FlowSectionItem[]).map(
          (s) => `${s.number}:${s.id}`
        )

      // 无证照且未开交接汇总：01 离职申请单 -> 02 离职申请表
      expect(readSections()).toEqual(['01:section-base', '02:section-attach'])

      // 添加证照后：01 -> 02(证照) -> 03(离职申请表)
      Reflect.set(wrapper.vm, 'licences', [{ licenceId: 1, ownerName: '张三', cateName: '建造师' }])
      await flushPromises()
      expect(readSections()).toEqual([
        '01:section-base',
        '02:section-licences',
        '03:section-attach'
      ])

      // 再展开交接汇总：01 -> 02 -> 03 -> 04
      Reflect.set(wrapper.vm, 'handoverSummaryVisible', true)
      await flushPromises()
      expect(readSections()).toEqual([
        '01:section-base',
        '02:section-licences',
        '03:section-attach',
        '04:section-handover'
      ])

      // 清空证照保留交接汇总：01 -> 02(离职申请表) -> 03(交接汇总)
      Reflect.set(wrapper.vm, 'licences', [])
      await flushPromises()
      expect(readSections()).toEqual([
        '01:section-base',
        '02:section-attach',
        '03:section-handover'
      ])
    })

    it('「选择证照」按钮仅在 haveCertificate === "1" 时启用，空串与 "0" 均禁用', async () => {
      const wrapper = mount(ResignApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const resignForm = getVmObject(wrapper.vm, 'form')

      const findCertBtn = () => wrapper.findAll('button').find((b) => b.text().includes('选择证照'))

      // 默认未选（''）应禁用
      expect(Reflect.get(resignForm, 'haveCertificate')).toBe('')
      expect(findCertBtn()?.attributes('disabled')).toBeDefined()

      // 选否（'0'）应禁用
      Reflect.set(resignForm, 'haveCertificate', '0')
      await flushPromises()
      expect(findCertBtn()?.attributes('disabled')).toBeDefined()

      // 选是（'1'）应启用
      Reflect.set(resignForm, 'haveCertificate', '1')
      await flushPromises()
      expect(findCertBtn()?.attributes('disabled')).toBeUndefined()
    })
  })

  describe('P1-2：7 张视图实时进度 :section-status 与分态 :save-hint', () => {
    it('公共非空判定与分态提示纯函数覆盖编辑/办理/归档/只读四态及 0/空串边界', () => {
      expect(hasNonEmptyValue(0)).toBe(true)
      expect(hasNonEmptyValue('0')).toBe(true)
      expect(hasNonEmptyValue('')).toBe(false)
      expect(hasNonEmptyValue('   ')).toBe(false)
      expect(hasNonEmptyValue(null)).toBe(false)

      expect(resolveHrStaffSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [])).toBe(
        '必填信息已完整，可保存或提交申请。'
      )
      expect(
        resolveHrStaffSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [
          '求职者',
          '年龄'
        ])
      ).toBe('还差 2 项必填：求职者、年龄')
      expect(
        resolveHrStaffSaveHint({ isFormEdit: false, isOprate: true, isH: false }, ['求职者'])
      ).toContain('审批办理态')
      expect(
        resolveHrStaffSaveHint({ isFormEdit: false, isOprate: false, isH: true }, [])
      ).toContain('已归档只读查阅态')
      expect(
        resolveHrStaffSaveHint({ isFormEdit: false, isOprate: false, isH: false }, [])
      ).toContain('只读查阅态')
    })

    it('7 个进度计算纯函数准确反映必填完成度与选填态', () => {
      const editMode = { isFormEdit: true, isOprate: false, isH: false }

      const job = computeJobApplyProgress({
        form: {
          importance: '1',
          name: '李四',
          sex: '1',
          age: '28',
          post: '开发',
          maxEducatiom: '4',
          isProject: '0'
        },
        attachCount: 0,
        state: editMode
      })
      expect(job.sectionStatus['section-candidate']).toBe('done')
      expect(job.sectionStatus['section-attach']).toBe('optional')
      expect(job.saveHint).toContain('必填信息已完整')

      const recruit = computeRecruitApplyProgress({
        form: {
          importance: '1',
          postName: '前端',
          numberNeeded: '1',
          expectDate: '2026-06-01',
          requireSex: 0,
          requireAge: 0,
          requireEducation: 0,
          jobCategory: 0,
          jobAddress: '重庆',
          jobDuty: '研发',
          salaryRecommendations: '10k'
        },
        attachCount: 1,
        state: editMode
      })
      expect(recruit.sectionStatus['section-requirement']).toBe('done')
      expect(recruit.sectionStatus['section-attach']).toBe('done')

      const entry = computeStaffEntryProgress({
        form: {
          staffState: 1,
          staffName: '李四',
          sex: 0,
          orgId: 10,
          superiorId: 20,
          postId: 1,
          stationId: 2,
          company: '宏发',
          project: '项目A',
          jobLevel: 0,
          officeDate: '2026-05-01',
          birthday: '1998-01-01',
          mobile: '13800138000',
          email: 'a@b.com',
          emergency: '王五',
          emergencyPhone: '13900139000',
          province: '重庆',
          county: '渝北',
          idCard: '500112199801010011',
          address: '重庆市'
        },
        contractInfos: [
          {
            startDate: '2026-05-01',
            endDate: '2027-05-01',
            contractType: 1,
            attachs: [{ fileId: 'f1', fileName: '合同.pdf', disableSignStatus: true }]
          }
        ],
        state: editMode
      })
      expect(entry.sectionStatus['section-staff']).toBe('done')
      expect(entry.sectionStatus['section-contract']).toBe('done')

      const contract = computeStaffContractSignProgress({
        form: { signByStaffId: '' },
        contractInfos: [],
        state: editMode
      })
      expect(contract.sectionStatus['section-base']).toBe('todo')
      expect(contract.sectionStatus['section-contract']).toBe('todo')

      const regular = computeRegularWorkerProgress({
        form: { importance: '1', postName: '' },
        attachCount: 0,
        state: editMode
      })
      expect(regular.sectionStatus['section-base']).toBe('done')
      expect(regular.sectionStatus['section-apply']).toBe('todo')

      const resign = computeResignApplyProgress({
        form: {
          hireDate: '2024-01-01',
          expectedDepartureTime: '2026-05-01',
          dimissionTypeName: '辞职',
          haveCertificate: '0',
          cause: '个人原因'
        },
        showCertificateRow: true,
        licences: [],
        attach: { fileId: 'f9', fileName: '离职申请表.pdf' },
        handoverSummaryVisible: false,
        state: editMode
      })
      expect(resign.sectionStatus['section-base']).toBe('done')
      expect(resign.sectionStatus['section-attach']).toBe('done')

      const social = computeSocialSecurityProgress({
        form: { importance: '1', type: '0', staffName: '张三', base: 0 },
        attachCount: 0,
        state: editMode
      })
      expect(social.sectionStatus['section-base']).toBe('done')
      expect(social.sectionStatus['section-social']).toBe('todo')
    })

    it.each([
      { name: 'JobApplyView', component: JobApplyView, eyebrow: '人事管理 · 求职申请' },
      { name: 'RecruitApplyView', component: RecruitApplyView, eyebrow: '人事管理 · 招聘申请' },
      {
        name: 'StaffEntryApplyView',
        component: StaffEntryApplyView,
        eyebrow: '人事管理 · 员工入职'
      },
      {
        name: 'StaffContractSignApplyView',
        component: StaffContractSignApplyView,
        eyebrow: '人事管理 · 劳动合同签署'
      },
      {
        name: 'RegularWorkerApplyView',
        component: RegularWorkerApplyView,
        eyebrow: '人事管理 · 员工转正'
      },
      { name: 'ResignApplyView', component: ResignApplyView, eyebrow: '人事管理 · 离职申请' },
      {
        name: 'SocialSecurityTransferView',
        component: SocialSecurityTransferView,
        eyebrow: '人事管理 · 社保增减员'
      }
    ])(
      '$name 接入 FlowShell :section-status、动态分态 :save-hint 与中文眉标',
      async ({ component, eyebrow }) => {
        // 新建编辑态
        resetRouteQuery()
        const editWrapper = mount(component, { global: { plugins: [ElementPlus] } })
        await flushPromises()
        const editShell = editWrapper.findComponent(FlowShell)
        expect(editShell.props('eyebrow')).toBe(eyebrow)
        expect(editShell.props('sectionStatus')).toBeDefined()
        expect(Object.keys(editShell.props('sectionStatus') ?? {}).length).toBeGreaterThan(0)
        expect(editShell.props('saveHint')).toContain('还差')

        // 已归档只读态（isH=1）
        resetRouteQuery({ wfInstId: '10', wfId: '1', isH: '1' })
        const archivedWrapper = mount(component, { global: { plugins: [ElementPlus] } })
        await flushPromises()
        const archivedShell = archivedWrapper.findComponent(FlowShell)
        expect(archivedShell.props('saveHint')).toContain('已归档只读查阅态')
      }
    )
  })

  describe('P2-1 / P2-3：占位符错别字修复与展示层默认标题空段收敛', () => {
    it('StaffEntryApplyView 与 StaffContractSignApplyView 占位符错别字已修复', async () => {
      const entryWrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const entryInputs = entryWrapper.findAll('input').map((el) => el.attributes('placeholder'))
      expect(entryInputs).toContain('请选择员工上级')
      expect(entryInputs).not.toContain('请选员工上级')

      const signWrapper = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const signInputs = signWrapper.findAll('input').map((el) => el.attributes('placeholder'))
      expect(signInputs).toContain('请选择签署对象')
      expect(signInputs).not.toContain('请选签署对象')
    })

    it('formatDisplayWfTitle 收敛前导下划线与连续 __，同时不改变提交载荷协议', () => {
      expect(formatDisplayWfTitle('_内部系统管理员_离职申请')).toBe('内部系统管理员_离职申请')
      expect(formatDisplayWfTitle('__社保增员申请_张三')).toBe('社保增员申请_张三')
      expect(formatDisplayWfTitle('张三_求职者:_岗位:_求职申请表')).toBe(
        '张三_求职者:_岗位:_求职申请表'
      )
      expect(formatDisplayWfTitle('')).toBe('—')
    })
  })
})
