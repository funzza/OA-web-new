import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import JobApplyView from '@/modules/flow/hr-staff/views/JobApplyView.vue'
import RecruitApplyView from '@/modules/flow/hr-staff/views/RecruitApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrStaffApi from '@/api/flow/hr-staff'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import {
  JOB_APPLY_REQUIRED_RULES,
  JOB_APPLY_SEX_OPTIONS,
  RECRUIT_APPLY_REQUIRED_RULES,
  buildJobApplyDefaultWfTitle,
  buildJobApplySavePayload,
  buildRecruitApplyDefaultWfTitle,
  buildRecruitSavePayload,
  extractSavedWfInstId,
  findRequiredFieldError,
  isBlankLike,
  isLooseZero,
  mapIsProjectName,
  mapJobCategoryName,
  mapMaxEducationName,
  mapRequireAgeName,
  mapRequireEducationName,
  mapRequireSexName,
  mapSexName,
  mergeFormValues,
  resolveIsProjectFlag
} from '@/modules/flow/hr-staff/composables/jobRecruitPure'
import { toTimeStamp } from '@/modules/flow/hr-staff/types'

/** 求职申请视图实例（仅测试需要的成员） */
interface JobApplyVm {
  form: {
    name: string
    age: string
    post: string
    sex: string
    isProject: string
    projectId: string
    projectName: string
    [key: string]: unknown
  }
  actionController: { selDealManVisible: { value: boolean } }
  handleProjectConfirm: (project: { projectId?: number | string; projectName?: string }) => void
}

/** 招聘申请视图实例（仅测试需要的成员） */
interface RecruitApplyVm {
  form: {
    postName: string
    numberNeeded: string
    expectDate: string
    requireSex: number | string
    requireSexName: string
    requireEducation: number | string
    requireEducationName: string
    requireAge: number | string
    requireAgeName: string
    jobCategory: number | string
    jobCategoryName: string
    projectId: string
    projectName: string
    [key: string]: unknown
  }
}

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

/** 构造登录用户 */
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

/** 招聘申请详情 mock 响应（requireSex=1 男、requireEducation=2 本科及以上） */
function createRecruitDetail() {
  return {
    recruitExtend: {
      wfInstId: 10,
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      postName: 'Java 高级工程师',
      numberNeeded: '2',
      expectDate: 1767225600000,
      requireSex: 1,
      requireAge: 1,
      requireEducation: 2,
      jobCategory: 1,
      jobAddress: '上海市浦东新区',
      jobDuty: '负责后端服务开发',
      salaryRecommendations: '15k-20k',
      projectId: ''
    },
    wfBaseMsg: {
      wfInstId: 10,
      wfId: 3,
      wfTitle: '技术部_张三_招聘申请_岗位:_Java 高级工程师_人数:_2_招聘申请表',
      importance: '1',
      isHide: '0'
    },
    attaches: []
  }
}

describe('求职申请与招聘申请（T-0048 分片 A）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    vi.spyOn(hrStaffApi, 'getJobApplyInfoApi').mockResolvedValue({ jobApply: {}, wfBaseMsg: {} })
    vi.spyOn(hrStaffApi, 'saveJobApplyApi').mockResolvedValue(66)
    vi.spyOn(hrStaffApi, 'submitJobApplyApi').mockResolvedValue(66)
    vi.spyOn(hrStaffApi, 'getRecruitInfoApi').mockResolvedValue(createRecruitDetail())
    vi.spyOn(hrStaffApi, 'saveRecruitApi').mockResolvedValue(77)
    vi.spyOn(hrStaffApi, 'submitRecruitApi').mockResolvedValue(77)
    vi.spyOn(hrStaffApi, 'getProjectFormInfoForHrStaffApi').mockResolvedValue({
      projectName: '默认项目'
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  })

  /* ---------------------------------------------------------------- */
  /* 一、视图层用例                                                    */
  /* ---------------------------------------------------------------- */

  it('求职申请新建态：渲染填写中徽标、保存/提交按钮与必填星标', async () => {
    useAuthStore().userInfo = createUser()

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交')
    expect(actionText).not.toContain('回退')
    expect(actionText).not.toContain('撤回')

    // 必填项星标：求职者 / 年龄 / 应聘岗位 / 最高学历
    for (const label of ['求职者', '年龄', '应聘岗位', '最高学历']) {
      const labelNode = wrapper.findAll('label').find((l) => l.text().includes(label))
      expect(labelNode, `未找到标签：${label}`).toBeDefined()
      expect(labelNode!.find('.required').exists()).toBe(true)
    }

    // 新建态默认值：性别 1（男）、最高学历 3（专科）、是否与项目相关 1（是）
    const vm = wrapper.vm as unknown as JobApplyVm
    expect(vm.form.sex).toBe('1')
    expect(vm.form.maxEducatiom).toBe('3')
    expect(vm.form.isProject).toBe('1')

    // 工作经历两段与附件区域渲染（子组件拆出后仍由同一视图驱动）
    expect(wrapper.text()).toContain('工作经历(一)')
    expect(wrapper.text()).toContain('工作经历(二)')
    expect(wrapper.text()).toContain('公司')
    expect(wrapper.text()).toContain('开始日期')
    expect(wrapper.text()).toContain('结束日期')
    expect(wrapper.text()).toContain('附件区域')
    expect(wrapper.find('.attachment-area, .attachment-list').exists()).toBe(true)

    // 流程标题只读展示：无 wfTitle 时回落默认标题
    expect(wrapper.text()).toContain('张三_求职者:_岗位:_求职申请表')
  })

  it('求职申请保存：空表单被校验拦截，补齐字段后载荷含 wfCode 与 fileInfos', async () => {
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = createUser()

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()

    // 空表单保存被校验拦截
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('求职者姓名不能为空')
    expect(hrStaffApi.saveJobApplyApi).not.toHaveBeenCalled()

    // 补齐必填项后保存
    const vm = wrapper.vm as unknown as JobApplyVm
    vm.form.name = '李四'
    vm.form.age = '28'
    vm.form.post = '招聘专员'
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.saveJobApplyApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.saveJobApplyApi).mock.calls[0][0]
    expect(payload.jobApply.wfCode).toBe('jobApply')
    expect(payload.jobApply.name).toBe('李四')
    expect(Array.isArray(payload.fileInfos)).toBe(true)
    // 非项目相关时 projectId 置空串
    expect(payload.jobApply.isProject).toBe('1')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_求职者:李四_岗位:招聘专员_求职申请表')
    // 提交载荷中删除 applyManName 与 applyDate
    expect('applyManName' in payload.jobApply).toBe(false)
    expect('applyDate' in payload.jobApply).toBe(false)
  })

  it('字段编辑经 FlowFieldGrid 回写响应式表单（单向绑定 + change 事件）', async () => {
    useAuthStore().userInfo = createUser()

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as JobApplyVm
    const nameInput = wrapper.find('input#field-name')
    await nameInput.setValue('王五')
    await flushPromises()

    expect(vm.form.name).toBe('王五')
    expect(wrapper.text()).toContain('张三_求职者:王五_岗位:_求职申请表')
  })

  it('求职申请提交：checkManTaskApi 返回 true 时弹选人框', async () => {
    useAuthStore().userInfo = createUser()
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as JobApplyVm
    vm.form.name = '李四'
    vm.form.age = '28'
    vm.form.post = '招聘专员'

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    expect(submitBtn).toBeDefined()

    await submitBtn!.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(vm.actionController.selDealManVisible.value).toBe(true)
    // 选人框打开前不直接提交
    expect(hrStaffApi.submitJobApplyApi).not.toHaveBeenCalled()
  })

  it('求职申请详情回填：名称映射、isProject 反推与项目信息联动', async () => {
    useAuthStore().userInfo = createUser()
    routeQuery.wfInstId = '20'
    vi.spyOn(hrStaffApi, 'getJobApplyInfoApi').mockResolvedValue({
      jobApply: {
        wfInstId: 20,
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        name: '李四',
        sex: 1,
        age: '28',
        post: '工程师',
        maxEducatiom: 4,
        startDate1: 1767225600000,
        endDate1: 1769817600000,
        projectId: 9,
        projectName: '旧项目名'
      },
      wfBaseMsg: {
        wfInstId: 20,
        wfId: 5,
        wfTitle: '张三_求职者:李四_岗位:工程师_求职申请表',
        importance: '1',
        nextStaffId: ''
      },
      fileInfos: []
    })

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as JobApplyVm
    expect(hrStaffApi.getJobApplyInfoApi).toHaveBeenCalledWith('20')
    expect(vm.form.name).toBe('李四')
    expect(vm.form.post).toBe('工程师')

    // 只读展示名称映射（旧 JobApply.vue:663-683）
    expect(vm.form.sexName).toBe('男')
    expect(vm.form.maxEducatiomName).toBe('本科')

    // isProject 由 projectId 反推，并由项目接口回填项目名（旧 JobApply.vue:685-694）
    expect(vm.form.isProject).toBe('1')
    expect(vm.form.isProjectName).toBe('是')
    expect(hrStaffApi.getProjectFormInfoForHrStaffApi).toHaveBeenCalledWith(9)
    await flushPromises()
    expect(vm.form.projectName).toBe('默认项目')
  })

  it('招聘申请详情回填：名称映射正确且 expectDate 提交时转毫秒时间戳', async () => {
    useAuthStore().userInfo = createUser()
    routeQuery.wfInstId = '10'

    const wrapper = mount(RecruitApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as RecruitApplyVm
    expect(hrStaffApi.getRecruitInfoApi).toHaveBeenCalledWith('10')

    // 详情值合并进表单
    expect(vm.form.postName).toBe('Java 高级工程师')
    expect(vm.form.numberNeeded).toBe('2')

    // 名称映射（旧 RecruitApply.vue:945-978）
    expect(vm.form.requireSexName).toBe('男')
    expect(vm.form.requireEducationName).toBe('本科及以上')
    expect(vm.form.requireAgeName).toBe('有要求')
    expect(vm.form.jobCategoryName).toBe('实习生')

    // 用表说明（旧 RecruitApply.vue:244-256）
    expect(wrapper.text()).toContain('用表说明')
    expect(wrapper.text()).toContain('招聘周期')

    // 提交：expectDate 转为毫秒时间戳
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.submitRecruitApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.submitRecruitApi).mock.calls[0][0]
    expect(payload.recruitExtend.expectDate).toBe(new Date(vm.form.expectDate).getTime())
    expect(payload.recruitExtend.wfCode).toBe('recruitApply')
    expect('applyDate' in payload.recruitExtend).toBe(false)
  })

  it('招聘申请保存：载荷含 recruitExtend / wfBaseMsg / attaches 三键', async () => {
    useAuthStore().userInfo = createUser()

    const wrapper = mount(RecruitApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as RecruitApplyVm
    vm.form.postName = 'Java 高级工程师'
    vm.form.numberNeeded = '2'
    vm.form.expectDate = '2026-03-01'
    vm.form.requireSex = 1
    vm.form.requireAge = 0
    vm.form.requireEducation = 2
    vm.form.jobCategory = 0
    vm.form.jobAddress = '上海市浦东新区'
    vm.form.jobDuty = '负责后端服务开发'
    vm.form.salaryRecommendations = '15k-20k'

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.saveRecruitApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.saveRecruitApi).mock.calls[0][0]
    expect(Object.keys(payload).sort()).toEqual(['attaches', 'recruitExtend', 'wfBaseMsg'])
    expect(payload.recruitExtend.postName).toBe('Java 高级工程师')
    expect(payload.recruitExtend.expectDate).toBe(toTimeStamp('2026-03-01'))
    expect(payload.wfBaseMsg.isHide).toBe('0')
    expect(payload.wfBaseMsg.wfTitle).toBe(
      '技术部_张三_招聘申请_岗位:_Java 高级工程师_人数:_2_招聘申请表'
    )
  })

  it('招聘申请年龄要求：requireAge 为 1 时展示年龄上下限，为 0 时隐藏', async () => {
    useAuthStore().userInfo = createUser()

    const wrapper = mount(RecruitApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as RecruitApplyVm
    expect(wrapper.text()).not.toContain('年龄要求区间')

    vm.form.requireAge = 1
    await flushPromises()
    expect(wrapper.text()).toContain('年龄要求区间')

    vm.form.requireAge = 0
    await flushPromises()
    expect(wrapper.text()).not.toContain('年龄要求区间')
  })

  it('项目选择联动：回填 projectId/projectName，isProject 为 0 时提交载荷 projectId 为空串', async () => {
    useAuthStore().userInfo = createUser()

    const wrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as JobApplyVm
    vm.handleProjectConfirm({ projectId: 9, projectName: '智慧园区项目' })

    expect(vm.form.projectId).toBe(9)
    expect(vm.form.projectName).toBe('智慧园区项目')

    // 未关联项目（isProject = 0）时提交载荷 projectId 为空串（旧 JobApply.vue:718-720）
    vm.form.isProject = '0'
    vm.form.name = '李四'
    vm.form.age = '28'
    vm.form.post = '招聘专员'

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    const payload = vi.mocked(hrStaffApi.saveJobApplyApi).mock.calls[0][0]
    expect(payload.jobApply.isProject).toBe('0')
    expect(payload.jobApply.projectId).toBe('')
  })

  /* ---------------------------------------------------------------- */
  /* 二、纯函数用例                                                    */
  /* ---------------------------------------------------------------- */

  describe('纯函数：默认流程标题', () => {
    it('求职申请默认标题按旧 JobApply.vue:549-551 格式拼接', () => {
      expect(
        buildJobApplyDefaultWfTitle({ applyManName: '张三', name: '李四', post: '工程师' })
      ).toBe('张三_求职者:李四_岗位:工程师_求职申请表')
    })

    it('招聘申请默认标题按旧 RecruitApply.vue:602-604 格式拼接', () => {
      expect(
        buildRecruitApplyDefaultWfTitle({
          orgName: '技术部',
          applyManName: '张三',
          postName: '工程师',
          numberNeeded: '2'
        })
      ).toBe('技术部_张三_招聘申请_岗位:_工程师_人数:_2_招聘申请表')
    })
  })

  describe('纯函数：名称映射与联动标志', () => {
    it('性别选项与旧代码口径一致（女 0 / 男 1，默认男）', () => {
      // 旧 JobApply.vue:79-82 选项为 女:'0' / 男:'1'，默认值 '1'（:347）
      // 与 :663 的 `sex == 1 ? '男' : '女'` 自洽；载荷取值严禁改动（接口契约零改动）
      expect(JOB_APPLY_SEX_OPTIONS).toEqual([
        { label: '女', value: '0' },
        { label: '男', value: '1' }
      ])
    })

    it('性别与学历名称映射', () => {
      expect(mapSexName('1')).toBe('男')
      expect(mapSexName('0')).toBe('女')
      // 旧口径：非 '1' 一律「女」（含异常值），与 JobApply.vue:663 一致
      expect(mapSexName('2')).toBe('女')
      expect(mapSexName('')).toBe('女')
      expect(mapMaxEducationName('1')).toBe('初中')
      expect(mapMaxEducationName('2')).toBe('高中/中专')
      expect(mapMaxEducationName('3')).toBe('专科')
      expect(mapMaxEducationName('4')).toBe('本科')
      expect(mapMaxEducationName('5')).toBe('研究生')
      expect(mapMaxEducationName('')).toBe('')
    })

    it('招聘要求名称映射（default 均为“不限”）', () => {
      expect(mapRequireSexName(0)).toBe('不限')
      expect(mapRequireSexName(1)).toBe('男')
      expect(mapRequireSexName(2)).toBe('女')
      expect(mapRequireSexName(9)).toBe('不限')
      expect(mapRequireEducationName(0)).toBe('不限')
      expect(mapRequireEducationName(1)).toBe('大专及以上')
      expect(mapRequireEducationName(2)).toBe('本科及以上')
      expect(mapRequireEducationName(3)).toBe('硕士及以上')
      expect(mapRequireEducationName(8)).toBe('不限')
      expect(mapRequireAgeName(0)).toBe('无要求')
      expect(mapRequireAgeName(1)).toBe('有要求')
      expect(mapJobCategoryName(0)).toBe('合同工')
      expect(mapJobCategoryName(1)).toBe('实习生')
      expect(mapIsProjectName('1')).toBe('是')
      expect(mapIsProjectName('0')).toBe('否')
    })

    it('isProject 由 projectId 反推（旧 JobApply.vue:685）', () => {
      expect(resolveIsProjectFlag('')).toBe('0')
      expect(resolveIsProjectFlag(9)).toBe('1')
      expect(isBlankLike('')).toBe(true)
      expect(isBlankLike(0)).toBe(true)
      expect(isBlankLike(9)).toBe(false)
      expect(isLooseZero('0')).toBe(true)
      expect(isLooseZero('1')).toBe(false)
    })
  })

  describe('纯函数：详情合并与载荷组装', () => {
    it('mergeFormValues 仅覆盖表单已有键', () => {
      const form: Record<string, unknown> = { name: '', unknownKey: 'keep' }
      mergeFormValues(form, { name: '李四', notInForm: 'ignored' })
      expect(form.name).toBe('李四')
      expect(form.unknownKey).toBe('keep')
      expect('notInForm' in form).toBe(false)
    })

    it('求职申请载荷：日期转时间戳、删除 applyManName/applyDate、固定 wfCode', () => {
      const payload = buildJobApplySavePayload({
        form: {
          wfInstId: '',
          wfId: '5',
          importance: '1',
          nextStaffId: '',
          name: '李四',
          sex: '1',
          age: '28',
          post: '工程师',
          maxEducatiom: '3',
          startDate1: '2020-09-01',
          endDate1: '2023-06-30',
          startDate2: '',
          endDate2: '',
          applyManName: '张三',
          applyDate: '2026-01-01',
          isProject: '0',
          projectId: '9',
          projectName: '智慧园区项目'
        },
        wfTitle: '张三_求职者:李四_岗位:工程师_求职申请表',
        fileInfos: []
      })

      expect(payload.jobApply.startDate1).toBe(toTimeStamp('2020-09-01'))
      expect(payload.jobApply.endDate1).toBe(toTimeStamp('2023-06-30'))
      expect(payload.jobApply.startDate2).toBe('')
      expect(payload.jobApply.wfCode).toBe('jobApply')
      expect('applyManName' in payload.jobApply).toBe(false)
      expect('applyDate' in payload.jobApply).toBe(false)
      expect(payload.jobApply.projectId).toBe('')
      expect(payload.fileInfos).toEqual([])
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_求职者:李四_岗位:工程师_求职申请表')
      expect('isHide' in payload.wfBaseMsg).toBe(false)
    })

    it('招聘申请载荷：expectDate 转时间戳、删除 applyDate、wfBaseMsg 含 isHide', () => {
      const payload = buildRecruitSavePayload({
        form: {
          wfInstId: '',
          wfId: '3',
          importance: '1',
          isHide: '0',
          nextStaffId: '',
          postName: '工程师',
          numberNeeded: '2',
          expectDate: '2026-03-01',
          requireSex: 1,
          requireEducation: 2,
          applyDate: '2026-01-01'
        },
        wfTitle: '技术部_张三_招聘申请_岗位:_工程师_人数:_2_招聘申请表',
        attaches: []
      })

      expect(payload.recruitExtend.expectDate).toBe(toTimeStamp('2026-03-01'))
      expect(payload.recruitExtend.wfCode).toBe('recruitApply')
      expect('applyDate' in payload.recruitExtend).toBe(false)
      expect(payload.wfBaseMsg.isHide).toBe('0')
      expect(payload.attaches).toEqual([])
    })
  })

  describe('纯函数：必填校验', () => {
    it('求职申请取首个未填字段的旧 ruleTexts 文案', () => {
      expect(
        findRequiredFieldError(
          { name: '', sex: '1', age: '', post: '', maxEducatiom: '3', isProject: '1' },
          JOB_APPLY_REQUIRED_RULES
        )
      ).toBe('求职者姓名不能为空')
      expect(
        findRequiredFieldError(
          { name: '李四', sex: '1', age: '', post: '', maxEducatiom: '3', isProject: '1' },
          JOB_APPLY_REQUIRED_RULES
        )
      ).toBe('年龄不能为空')
      expect(
        findRequiredFieldError(
          { name: '李四', sex: '1', age: '28', post: '工程师', maxEducatiom: '3', isProject: '1' },
          JOB_APPLY_REQUIRED_RULES
        )
      ).toBe('')
    })

    it('招聘申请按旧声明顺序校验十个必填项', () => {
      expect(
        findRequiredFieldError(
          {
            postName: '',
            numberNeeded: '',
            expectDate: '',
            requireSex: 0,
            requireAge: 0,
            requireEducation: 0,
            jobCategory: 0,
            jobAddress: '',
            jobDuty: '',
            salaryRecommendations: ''
          },
          RECRUIT_APPLY_REQUIRED_RULES
        )
      ).toBe('岗位不能为空')

      const filled = {
        postName: '工程师',
        numberNeeded: '2',
        expectDate: '2026-03-01',
        requireSex: 0,
        requireAge: 0,
        requireEducation: 0,
        jobCategory: 0,
        jobAddress: '上海',
        jobDuty: '开发',
        salaryRecommendations: '15k'
      }
      expect(findRequiredFieldError(filled, RECRUIT_APPLY_REQUIRED_RULES)).toBe('')

      const missingDuty = { ...filled, jobDuty: '' }
      expect(findRequiredFieldError(missingDuty, RECRUIT_APPLY_REQUIRED_RULES)).toBe(
        '岗位职责不能为空'
      )
    })
  })

  describe('纯函数：保存响应取流程实例 ID', () => {
    it('兼容“响应即 ID”与“{ wfInstId }”两种形态', () => {
      expect(extractSavedWfInstId(66)).toBe(66)
      expect(extractSavedWfInstId('66')).toBe('66')
      expect(extractSavedWfInstId({ wfInstId: 66 })).toBe(66)
      expect(extractSavedWfInstId(undefined)).toBeUndefined()
      expect(extractSavedWfInstId(null)).toBeUndefined()
    })
  })

  describe('路由权限标记与跨模块契约', () => {
    it('hr-staff 7 条流程表单路由全部配置 meta.skipMenuAuth = true', async () => {
      const { flowHrStaffRoutes } = await import('@/modules/flow/hr-staff/routes')
      expect(flowHrStaffRoutes).toHaveLength(7)
      for (const route of flowHrStaffRoutes) {
        expect(route.meta?.skipMenuAuth).toBe(true)
      }
    })
  })
})
