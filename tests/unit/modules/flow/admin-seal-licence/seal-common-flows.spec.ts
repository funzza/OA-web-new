import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import UseCachetApplyView from '@/modules/flow/admin-seal-licence/views/UseCachetApplyView.vue'
import ProjectSealUseView from '@/modules/flow/admin-seal-licence/views/ProjectSealUseView.vue'
import ContractCachetApplyView from '@/modules/flow/admin-seal-licence/views/ContractCachetApplyView.vue'
import BuildProjectSelectDialog from '@/modules/flow/admin-seal-licence/components/seal-common/BuildProjectSelectDialog.vue'
import CachetProjectSelectDialog from '@/modules/flow/admin-seal-licence/components/seal-common/CachetProjectSelectDialog.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type {
  PccRecordFormData,
  SealUseFormData,
  UploadedFileItem
} from '@/modules/flow/admin-seal-licence/types'
import * as sealApi from '@/api/flow/admin-seal-licence'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import {
  SEAL_USE_WF_BRANCH_IDS,
  applyPccRecordDetail,
  applySealUseDetail,
  buildContractCachetRemarkTitle,
  buildContractCachetWfTitle,
  buildPccRecordPayload,
  buildProjectSealUseWfTitle,
  buildSealUsePayload,
  buildUseCachetWfTitle,
  resolveSealUseWfBranch,
  shouldShowProjectPriceTip,
  validateContractCachetForSubmit,
  validateProjectSealUseForSubmit,
  validateSealDescsNonEmpty,
  validateUseCachetForSubmit
} from '@/modules/flow/admin-seal-licence/composables/sealCommon'

/* ------------------------------------------------------------------ */
/* 测试基建（对齐 holiday-apply-view.spec.ts 的 mock 口径）              */
/* ------------------------------------------------------------------ */

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 三个视图共用的当前用户（创建人本人，保证新建态 isFormEdit 为 true） */
const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  entId: 1,
  entName: '宏发路桥',
  userType: 3
}

interface FormVm {
  form: SealUseFormData & PccRecordFormData
}

function setupCreator() {
  const authStore = useAuthStore()
  authStore.userInfo = { ...CREATOR }
}

function mountView(component: unknown): VueWrapper {
  return mount(component as never, { global: { plugins: [ElementPlus] } })
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

async function clickButton(wrapper: VueWrapper, text: string) {
  const btn = findButton(wrapper, text)
  expect(btn).toBeDefined()
  await btn!.trigger('click')
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  setupCreator()

  // 公章名称字典（旧 getDictValByKeyCode('sealDesc')）
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
    { keyValue: '5', valueName: '合同专用章' },
    { keyValue: '6', valueName: '公司公章' }
  ])
  // 印章类三件套
  vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'saveSealUseApi').mockResolvedValue(888)
  vi.spyOn(sealApi, 'submitSealUseApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'getPccrecordInfoApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'savePccrecordApi').mockResolvedValue(999)
  vi.spyOn(sealApi, 'submitPccrecordApi').mockResolvedValue({})
  // 项目选单两端点
  vi.spyOn(sealApi, 'pageProjectAndBidApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 5,
    pages: 0
  })
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([
    { registrant: 101, registrantName: '李四' }
  ])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: { list: [], total: 0, pageSize: 5, pages: 0 }
  })
  // 流程公共动作与框架内置面板
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
})

/* ------------------------------------------------------------------ */
/* 一、纯函数：分支解析与标题拼接                                        */
/* ------------------------------------------------------------------ */

describe('sealCommon 纯函数：wfId 三分支与标题拼接', () => {
  it('resolveSealUseWfBranch 按三个分支常量解析（兼容字符串）', () => {
    expect(resolveSealUseWfBranch(SEAL_USE_WF_BRANCH_IDS.cooperativeProject)).toBe(
      'cooperativeProject'
    )
    expect(resolveSealUseWfBranch(String(SEAL_USE_WF_BRANCH_IDS.selfSupportingProject))).toBe(
      'selfSupportingProject'
    )
    expect(resolveSealUseWfBranch(SEAL_USE_WF_BRANCH_IDS.contractSeal)).toBe('contractSeal')
    expect(resolveSealUseWfBranch('1350333969973249')).toBe('general')
    expect(resolveSealUseWfBranch(undefined)).toBe('general')
  })

  it('buildUseCachetWfTitle 四分支拼接（旧 UseCachetApply.vue:340-358）', () => {
    const base = { userName: '张三', projectName: '福厦高铁', useDesc: '工程合同签署' }
    expect(buildUseCachetWfTitle({ ...base, branch: 'cooperativeProject' })).toBe(
      '张三_福厦高铁_合作项目公章使用申请'
    )
    expect(buildUseCachetWfTitle({ ...base, branch: 'selfSupportingProject' })).toBe(
      '张三_福厦高铁_自营项目公章使用申请'
    )
    expect(buildUseCachetWfTitle({ ...base, branch: 'contractSeal' })).toBe(
      '张三_工程合同签署_合同用章申请'
    )
    expect(buildUseCachetWfTitle({ ...base, branch: 'general' })).toBe(
      '张三_工程合同签署_公章使用申请'
    )
  })

  it('buildProjectSealUseWfTitle 按 isProject 二分支拼接（旧 ProjectSealUse.vue:348-357）', () => {
    const base = { userName: '张三', projectName: '福厦高铁', useDesc: '现场检验' }
    expect(buildProjectSealUseWfTitle({ ...base, isProject: '1' })).toBe(
      '张三_福厦高铁_项目章使用申请'
    )
    expect(buildProjectSealUseWfTitle({ ...base, isProject: '0' })).toBe(
      '张三_现场检验_项目章使用申请'
    )
  })

  it('buildContractCachetWfTitle 拼接范本后缀与签约方（旧 ContractCachetApply.vue:389）', () => {
    expect(
      buildContractCachetWfTitle({
        userName: '张三',
        projectName: '福厦高铁',
        signatory: '中交二航局',
        remarkTitle: buildContractCachetRemarkTitle(1)
      })
    ).toBe('张三_福厦高铁_工程项目合同用章申报审批备案(非合同范本)_合同签约方:中交二航局')
    expect(buildContractCachetRemarkTitle(2)).toBe('(合同范本)')
    expect(buildContractCachetRemarkTitle(undefined)).toBe('(合同范本)')
  })
})

/* ------------------------------------------------------------------ */
/* 二、纯函数：载荷构造（wfCode / isProject 置位 / 删字段 / isHide 差异）*/
/* ------------------------------------------------------------------ */

describe('sealCommon 纯函数：保存 / 提交载荷构造', () => {
  const sealForm: SealUseFormData = {
    wfTitle: '旧标题',
    importance: '1',
    isHide: '1',
    applyManName: '张三',
    applyDate: '2026-11-16',
    orgName: '技术部',
    sealDescs: ['5', '6'],
    useDesc: '工程合同签署',
    isProject: '',
    isSelfSupportingProject: '',
    isProjectName: '',
    bidId: 'B1',
    projectName: '福厦高铁',
    projectCode: 'P2026-01',
    practiceSeal: '执业章',
    wfInstId: '10',
    wfId: '20',
    nextStaffId: ''
  }

  it('公章使用载荷：删 applyManName/applyDate、wfCode=sealUse、isHide 进 wfBaseMsg', () => {
    const attachs: UploadedFileItem[] = [{ fileId: 'f1', fileName: '合同.pdf' }]
    const payload = buildSealUsePayload(sealForm, attachs, {
      wfCode: 'sealUse',
      branch: 'general',
      withIsHideInWfBaseMsg: true
    })

    expect(payload.sealUse).not.toHaveProperty('applyManName')
    expect(payload.sealUse).not.toHaveProperty('applyDate')
    expect(payload.sealUse.wfCode).toBe('sealUse')
    // 通用分支：isProject / isSelfSupportingProject 均置 0
    expect(payload.sealUse.isProject).toBe(0)
    expect(payload.sealUse.isSelfSupportingProject).toBe(0)
    expect(payload.sealUse.bidId).toBe('B1')
    expect(payload.wfBaseMsg.isHide).toBe('1')
    expect(payload.wfBaseMsg.wfTitle).toBe('旧标题')
    expect(payload.sealDescs).toEqual(['5', '6'])
    expect(payload.fileInfos).toEqual(attachs)
  })

  it('公章使用载荷：合作分支 isProject=1，自营分支两标志均=1', () => {
    const cooperative = buildSealUsePayload(sealForm, [], {
      wfCode: 'sealUse',
      branch: 'cooperativeProject',
      withIsHideInWfBaseMsg: true
    })
    expect(cooperative.sealUse.isProject).toBe(1)
    expect(cooperative.sealUse.isSelfSupportingProject).toBe(0)

    const selfSupporting = buildSealUsePayload(sealForm, [], {
      wfCode: 'sealUse',
      branch: 'selfSupportingProject',
      withIsHideInWfBaseMsg: true
    })
    expect(selfSupporting.sealUse.isProject).toBe(1)
    expect(selfSupporting.sealUse.isSelfSupportingProject).toBe(1)
  })

  it('项目章使用载荷：wfCode=projectSealUse 且 wfBaseMsg 不含 isHide', () => {
    const payload = buildSealUsePayload(sealForm, [], {
      wfCode: 'projectSealUse',
      withIsHideInWfBaseMsg: false
    })
    expect(payload.sealUse.wfCode).toBe('projectSealUse')
    // 项目章不按分支置位，保留表单原值
    expect(payload.sealUse.isProject).toBe('')
    expect(payload.wfBaseMsg).not.toHaveProperty('isHide')
    expect(Object.keys(payload.wfBaseMsg)).toEqual([
      'wfInstId',
      'wfId',
      'wfTitle',
      'importance',
      'nextStaffId'
    ])
  })

  it('合同用章备案载荷：删 recDate、保留 isProjectName、wfBaseMsg 不含 isHide', () => {
    const pccForm: PccRecordFormData = {
      wfTitle: '旧标题',
      importance: '1',
      isProject: '1',
      isProjectName: '是',
      projectPrice: '100',
      contractNum: 'HT-2026-01',
      projectDesc: '概况',
      recReason: '理由',
      contractor: '张某',
      signatory: '李某',
      recDate: '2026-11-16',
      projectId: 'P1',
      projectName: '福厦高铁',
      entName: '宏发路桥',
      recMan: '101',
      wfInstId: '10',
      wfId: '20',
      nextStaffId: ''
    }
    const attachs: UploadedFileItem[] = [{ fileId: 'f9', fileName: '合同扫描件.pdf' }]
    const payload = buildPccRecordPayload(pccForm, attachs)

    expect(payload.pccRecord).not.toHaveProperty('recDate')
    expect(payload.pccRecord.isProjectName).toBe('是')
    expect(payload.pccRecord.projectPrice).toBe('100')
    expect(payload.wfBaseMsg).not.toHaveProperty('isHide')
    expect(payload.wfBaseMsg.importance).toBe('1')
    expect(payload.fileInfos).toEqual(attachs)
  })
})

/* ------------------------------------------------------------------ */
/* 三、纯函数：校验规则（sealDescs / is_positive / 提交顺序）            */
/* ------------------------------------------------------------------ */

describe('sealCommon 纯函数：提交前校验', () => {
  it('validateSealDescsNonEmpty 空数组与非数组均拦截', () => {
    expect(validateSealDescsNonEmpty([])).toEqual({ valid: false, message: '请选择公章名称！' })
    expect(validateSealDescsNonEmpty(undefined)).toEqual({
      valid: false,
      message: '请选择公章名称！'
    })
    expect(validateSealDescsNonEmpty(['5'])).toEqual({ valid: true })
  })

  it('公章使用提交校验顺序：项目 → 公章名称 → rules（旧 UseCachetApply.vue:615-632）', () => {
    const form = { projectName: '', sealDescs: [], wfTitle: '', useDesc: '' } as SealUseFormData
    // 合作分支未选项目优先拦截
    expect(validateUseCachetForSubmit(form, 'cooperativeProject').message).toBe('请选择项目！')
    // 已选项目但未选公章名称
    expect(
      validateUseCachetForSubmit({ ...form, projectName: '福厦高铁' }, 'cooperativeProject').message
    ).toBe('请选择公章名称！')
    // 公章名称已选，标题为空（rules）
    expect(
      validateUseCachetForSubmit(
        { ...form, projectName: '福厦高铁', sealDescs: ['5'] },
        'cooperativeProject'
      ).message
    ).toBe('标题不能为空')
    // 通用分支不校验项目
    expect(
      validateUseCachetForSubmit(
        { ...form, sealDescs: ['5'], useDesc: '用途', wfTitle: '标题' },
        'general'
      ).valid
    ).toBe(true)
  })

  it('项目章使用提交校验顺序：项目 → 公章名称 → rules（旧 ProjectSealUse.vue:579-598）', () => {
    const form = {
      isProject: '1',
      projectName: '',
      sealDescs: [],
      bidId: 'B1'
    } as SealUseFormData
    expect(validateProjectSealUseForSubmit(form).message).toBe('请选择项目！')
    expect(validateProjectSealUseForSubmit({ ...form, projectName: '福厦高铁' }).message).toBe(
      '请选择公章名称！'
    )
    expect(
      validateProjectSealUseForSubmit({
        ...form,
        projectName: '福厦高铁',
        sealDescs: [5],
        wfTitle: '标题',
        useDesc: '用途'
      }).valid
    ).toBe(true)
    // isProject=0 不校验项目
    expect(
      validateProjectSealUseForSubmit({
        ...form,
        isProject: '0',
        bidId: '',
        sealDescs: [5],
        wfTitle: '标题',
        useDesc: '用途'
      }).valid
    ).toBe(true)
  })

  it('合同用章备案提交校验顺序：rules → 项目（旧 ContractCachetApply.vue:614-629）', () => {
    const form = {
      wfTitle: '标题',
      isProject: '1',
      projectPrice: '',
      contractor: '',
      signatory: '',
      projectName: ''
    } as PccRecordFormData
    // rules 先行：合同价 is_positive 空值失败
    expect(validateContractCachetForSubmit(form).message).toBe('合同价格必须为有效数字')
    expect(validateContractCachetForSubmit({ ...form, projectPrice: '100' }).message).toBe(
      '项目承包人不能为空'
    )
    expect(
      validateContractCachetForSubmit({ ...form, projectPrice: '100', contractor: '张某' }).message
    ).toBe('合同签约人不能为空')
    // rules 全过后才校验项目
    expect(
      validateContractCachetForSubmit({
        ...form,
        projectPrice: '100',
        contractor: '张某',
        signatory: '李某'
      }).message
    ).toBe('请选择项目！')
    expect(
      validateContractCachetForSubmit({
        ...form,
        projectPrice: '0',
        contractor: '张某',
        signatory: '李某',
        projectName: '福厦高铁'
      }).valid
    ).toBe(true)
  })

  it('shouldShowProjectPriceTip 万元一次性提示条件（旧 ContractCachetApply.vue:362-368）', () => {
    expect(shouldShowProjectPriceTip(9999, true)).toBe(false)
    expect(shouldShowProjectPriceTip(10000, true)).toBe(true)
    expect(shouldShowProjectPriceTip('20000', true)).toBe(true)
    expect(shouldShowProjectPriceTip('', true)).toBe(false)
    expect(shouldShowProjectPriceTip(10000, false)).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 四、纯函数：详情回填                                                  */
/* ------------------------------------------------------------------ */

describe('sealCommon 纯函数：详情回填', () => {
  it('applySealUseDetail 铺 wfBaseMsg/sealUse、sealDescs、isProjectName、applyDate 格式化', () => {
    const form: SealUseFormData = {
      wfTitle: '',
      importance: '1',
      isHide: '0',
      applyManName: '',
      applyMan: '',
      applyDate: '',
      orgName: '',
      sealDescs: [],
      useDesc: '',
      isProject: '',
      isSelfSupportingProject: '',
      isProjectName: '',
      bidId: '',
      projectName: '',
      projectCode: '',
      practiceSeal: '',
      wfInstId: null,
      wfId: null,
      nextStaffId: ''
    }
    applySealUseDetail(form, {
      wfBaseMsg: { wfInstId: '10', wfId: '20', wfTitle: '详情标题', importance: '2', isHide: '1' },
      sealUse: { applyMan: '101', orgName: '技术部', isProject: 1, applyDate: 1746921600000 },
      fileInfos: [{ fileId: 'f1', fileName: '附件.pdf' }],
      sealDescs: ['5', '6']
    })

    expect(form.wfTitle).toBe('详情标题')
    expect(form.importance).toBe('2')
    expect(form.isHide).toBe('1')
    expect(form.applyMan).toBe('101')
    expect(form.orgName).toBe('技术部')
    expect(form.sealDescs).toEqual(['5', '6'])
    expect(form.isProjectName).toBe('是')
    expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('applyPccRecordDetail 回填 pccRecord 并将 recDate 格式化展示', () => {
    const form: PccRecordFormData = {
      wfTitle: '',
      importance: '1',
      isProject: '',
      isProjectName: '',
      projectPrice: '',
      contractNum: '',
      projectDesc: '',
      recReason: '',
      contractor: '',
      signatory: '',
      recDate: '',
      projectId: '',
      projectName: '',
      entName: '',
      recMan: '',
      wfInstId: null,
      wfId: null,
      nextStaffId: ''
    }
    applyPccRecordDetail(form, {
      wfBaseMsg: { wfInstId: '10', wfId: '20', wfTitle: '备案标题' },
      pccRecord: {
        isProject: 0,
        projectPrice: 100,
        contractor: '张某',
        signatory: '李某',
        recDate: 1746921600000,
        entName: '宏发路桥',
        recMan: '101'
      },
      fileInfos: []
    })

    expect(form.wfTitle).toBe('备案标题')
    expect(form.isProject).toBe('0')
    expect(form.isProjectName).toBe('否')
    expect(form.entName).toBe('宏发路桥')
    expect(form.recDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

/* ------------------------------------------------------------------ */
/* 五、视图：公章使用申请（UseCachetApplyView）                          */
/* ------------------------------------------------------------------ */

describe('公章使用申请视图 (UseCachetApplyView.vue)', () => {
  it('新建态：渲染公章使用申请单大标题、填写中徽标、公章名称多选与打印按钮', async () => {
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    expect(wrapper.text()).toContain('公章使用申请单')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    // 公章名称复选框来自字典 sealDesc
    expect(wrapper.text()).toContain('公章名称')
    expect(wrapper.text()).toContain('合同专用章')
    expect(wrapper.text()).toContain('公司公章')
    // 隐私程度 radio（旧 :45-55）
    expect(wrapper.text()).toContain('隐私程度')
    // 旧打印按钮启用：canPrint=true
    expect(findButton(wrapper, '打印')).toBeDefined()
    // 新建态默认值
    const vm = wrapper.vm as unknown as FormVm
    expect(vm.form.isHide).toBe('0')
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('保存不执行任何校验，载荷携带 wfCode/isHide 且删除展示字段', async () => {
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    await clickButton(wrapper, '保存')

    expect(sealApi.saveSealUseApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(sealApi.saveSealUseApi).mock.calls[0][0]
    expect(payload.sealUse.wfCode).toBe('sealUse')
    expect(payload.sealUse).not.toHaveProperty('applyManName')
    expect(payload.sealUse).not.toHaveProperty('applyDate')
    expect(payload.sealUse.isProject).toBe(0)
    expect(payload.sealUse.isSelfSupportingProject).toBe(0)
    expect(payload.wfBaseMsg.isHide).toBe('0')
    // 保存成功后回写 wfInstId
    const vm = wrapper.vm as unknown as FormVm
    expect(vm.form.wfInstId).toBe('888')
  })

  it('提交拦截：公章名称为空时提示且不发起提交', async () => {
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await clickButton(wrapper, '提交申请')

    expect(warningSpy).toHaveBeenCalledWith('请选择公章名称！')
    expect(sealApi.submitSealUseApi).not.toHaveBeenCalled()
  })

  it('合作项目分支：项目区渲染、标题拼接与 isProject 置位', async () => {
    routeQuery.wfId = String(SEAL_USE_WF_BRANCH_IDS.cooperativeProject)
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    // 关联项目区渲染（旧 :80、:92）
    expect(wrapper.text()).toContain('关联项目名称')
    expect(wrapper.text()).toContain('关联项目编号')

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await clickButton(wrapper, '提交申请')
    expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
    expect(sealApi.submitSealUseApi).not.toHaveBeenCalled()

    const vm = wrapper.vm as unknown as FormVm
    vm.form.projectName = '福厦高铁'
    vm.form.bidId = 'B1'
    vm.form.useDesc = '工程合同签署'
    vm.form.sealDescs = ['5']
    await flushPromises()

    await clickButton(wrapper, '提交申请')
    expect(sealApi.submitSealUseApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(sealApi.submitSealUseApi).mock.calls[0][0]
    expect(payload.sealUse.wfTitle).toBe('张三_福厦高铁_合作项目公章使用申请')
    expect(payload.sealUse.isProject).toBe(1)
    expect(payload.sealUse.isSelfSupportingProject).toBe(0)
    // 合作分支 bidId 由项目选单回填，随表单整体提交
    expect(payload.sealUse.bidId).toBe('B1')
  })

  it('合同用章分支：大标题切换且非项目分支清空关联项目字段', async () => {
    routeQuery.wfId = String(SEAL_USE_WF_BRANCH_IDS.contractSeal)
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    expect(wrapper.text()).toContain('合同用章申请单')
    expect(wrapper.text()).not.toContain('关联项目名称')

    const vm = wrapper.vm as unknown as FormVm
    vm.form.useDesc = '工程合同签署'
    // 旧 ok 计算在非项目分支清空 bidId/projectName/projectCode
    vm.form.projectName = '福厦高铁'
    vm.form.bidId = 'B1'
    vm.form.projectCode = 'P01'
    await flushPromises()
    expect(vm.form.projectName).toBe('')
    expect(vm.form.bidId).toBe('')
    expect(vm.form.projectCode).toBe('')

    await clickButton(wrapper, '保存')
    const payload = vi.mocked(sealApi.saveSealUseApi).mock.calls[0][0]
    expect(payload.sealUse.wfTitle).toBe('张三_工程合同签署_合同用章申请')
    expect(payload.sealUse.isProject).toBe(0)
  })

  it('详情态回填：wfBaseMsg/sealUse/fileInfos/sealDescs 落入表单', async () => {
    routeQuery.wfInstId = '10'
    vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: '10',
        wfId: '20',
        wfTitle: '张三_福厦高铁_合作项目公章使用申请',
        importance: '1',
        isHide: '1'
      },
      sealUse: {
        applyMan: '101',
        orgName: '技术部',
        isProject: 1,
        applyDate: 1746921600000,
        useDesc: '工程合同签署'
      },
      fileInfos: [{ fileId: 'f1', fileName: '合同.pdf' }],
      sealDescs: ['5', '6']
    })

    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    const vm = wrapper.vm as unknown as FormVm
    expect(vm.form.wfTitle).toBe('张三_福厦高铁_合作项目公章使用申请')
    expect(vm.form.sealDescs).toEqual(['5', '6'])
    expect(vm.form.isProjectName).toBe('是')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(wrapper.text()).toContain('合同.pdf')
  })

  it('项目选单走 BuildModal 端点（POST /project/build/page，flag=6）', async () => {
    routeQuery.wfId = String(SEAL_USE_WF_BRANCH_IDS.cooperativeProject)
    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()

    await wrapper.find('.sel-input').trigger('click')
    await flushPromises()

    expect(buildApi.pageBuildProjectApi).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })
    expect(buildApi.listBuildRegistrantApi).toHaveBeenCalled()
  })
})

/* ------------------------------------------------------------------ */
/* 六、视图：项目章使用申请（ProjectSealUseView）                        */
/* ------------------------------------------------------------------ */

describe('项目章使用申请视图 (ProjectSealUseView.vue)', () => {
  it('新建态：项目章使用申请单标题、无打印按钮、公章名称行不渲染', async () => {
    const wrapper = mountView(ProjectSealUseView)
    await flushPromises()

    expect(wrapper.text()).toContain('项目章使用申请单')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    // 旧模板打印按钮注释态：不显示打印
    expect(findButton(wrapper, '打印')).toBeUndefined()
    // 旧 :111-118 公章名称行整块注释：保持不渲染
    expect(wrapper.text()).not.toContain('公章名称')
    // 是否与项目关联默认「是」
    expect(wrapper.text()).toContain('是否与项目关联')
    const vm = wrapper.vm as unknown as FormVm
    expect(vm.form.isProject).toBe('1')
    expect(vm.form.sealDescs).toEqual([5])
  })

  it('保存载荷：wfCode=projectSealUse 且 wfBaseMsg 不含 isHide', async () => {
    const wrapper = mountView(ProjectSealUseView)
    await flushPromises()

    await clickButton(wrapper, '保存')

    const payload = vi.mocked(sealApi.saveSealUseApi).mock.calls[0][0]
    expect(payload.sealUse.wfCode).toBe('projectSealUse')
    expect(payload.wfBaseMsg).not.toHaveProperty('isHide')
    expect(payload.sealDescs).toEqual([5])
  })

  it('isProject 置否：项目区隐藏且标题改用用途说明拼接', async () => {
    const wrapper = mountView(ProjectSealUseView)
    await flushPromises()

    expect(wrapper.text()).toContain('关联项目名称')

    const vm = wrapper.vm as unknown as FormVm
    vm.form.isProject = '0'
    vm.form.useDesc = '现场检验'
    await flushPromises()

    expect(wrapper.text()).not.toContain('关联项目名称')
    // 旧 ok 计算：isProject != 1 时清空项目字段
    expect(vm.form.projectName).toBe('')
    expect(vm.form.bidId).toBe('')
    expect(vm.form.projectCode).toBe('')

    await clickButton(wrapper, '保存')
    const payload = vi.mocked(sealApi.saveSealUseApi).mock.calls[0][0]
    expect(payload.sealUse.wfTitle).toBe('张三_现场检验_项目章使用申请')
  })

  it('提交校验：isProject=1 未选项目提示请选择项目', async () => {
    const wrapper = mountView(ProjectSealUseView)
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await clickButton(wrapper, '提交申请')

    expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
    expect(sealApi.submitSealUseApi).not.toHaveBeenCalled()
  })

  it('项目选单走 CachetProjectModal 端点（POST /project/build/pageProjectAndBid）', async () => {
    const wrapper = mountView(ProjectSealUseView)
    await flushPromises()

    await wrapper.find('.sel-input').trigger('click')
    await flushPromises()

    expect(sealApi.pageProjectAndBidApi).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5
    })
    expect(buildApi.pageBuildProjectApi).not.toHaveBeenCalled()
  })
})

/* ------------------------------------------------------------------ */
/* 七、视图：合同用章申报审批备案（ContractCachetApplyView）              */
/* ------------------------------------------------------------------ */

describe('合同用章申报审批备案视图 (ContractCachetApplyView.vue)', () => {
  it('新建态：双行大标题、用表说明 5 条、申报日期默认今天', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    expect(wrapper.text()).toContain('宏发路桥')
    expect(wrapper.text()).toContain('工程项目合同用章申报审批备案表(合同范本)')
    // 用表说明 5 条（旧 :164-172）
    expect(wrapper.text()).toContain('用表说明：')
    expect(wrapper.text()).toContain(
      '此表作为公司项目需要以公司或公司项目经理部名义对外签约用章的审批备案专用表格；'
    )
    expect(wrapper.text()).toContain('于2016年2月19日起施行。')
    // 无打印按钮（旧 :16 注释态）
    expect(findButton(wrapper, '打印')).toBeUndefined()
    const vm = wrapper.vm as unknown as FormVm
    expect(String(vm.form.recMan)).toBe('101')
    expect(vm.form.entName).toBe('宏发路桥')
    expect(vm.form.recDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('路由 branch=1 时范本后缀切换为非合同范本', async () => {
    routeQuery.branch = '1'
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    expect(wrapper.text()).toContain('(非合同范本)')
    expect(wrapper.text()).not.toContain('(合同范本)')
  })

  it('合同价达到万元阈值且编辑态弹一次性提示', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    const alertSpy = vi.spyOn(ElMessageBox, 'alert').mockResolvedValue(undefined as never)
    const vm = wrapper.vm as unknown as FormVm

    vm.form.projectPrice = 10000
    await flushPromises()
    expect(alertSpy).toHaveBeenCalledTimes(1)
    expect(String(alertSpy.mock.calls[0][0])).toContain('金额单位为万元')

    // 一次性：再次变更不再提示
    vm.form.projectPrice = 20000
    await flushPromises()
    expect(alertSpy).toHaveBeenCalledTimes(1)
  })

  it('保存载荷：pccRecord 删除 recDate、wfBaseMsg 不含 isHide', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    await clickButton(wrapper, '保存')

    const payload = vi.mocked(sealApi.savePccrecordApi).mock.calls[0][0]
    expect(payload.pccRecord).not.toHaveProperty('recDate')
    expect(payload.pccRecord.isProjectName).toBe('')
    expect(payload.wfBaseMsg).not.toHaveProperty('isHide')
  })

  it('提交校验顺序：rules 先行（合同价 is_positive）再校验项目', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await clickButton(wrapper, '提交申请')
    expect(warningSpy).toHaveBeenCalledWith('合同价格必须为有效数字')

    const vm = wrapper.vm as unknown as FormVm
    vm.form.projectPrice = '100'
    await clickButton(wrapper, '提交申请')
    expect(warningSpy).toHaveBeenCalledWith('项目承包人不能为空')

    vm.form.contractor = '张某'
    await clickButton(wrapper, '提交申请')
    expect(warningSpy).toHaveBeenCalledWith('合同签约人不能为空')

    vm.form.signatory = '李某'
    await clickButton(wrapper, '提交申请')
    expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
    expect(sealApi.submitPccrecordApi).not.toHaveBeenCalled()

    vm.form.projectName = '福厦高铁'
    await clickButton(wrapper, '提交申请')
    expect(sealApi.submitPccrecordApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(sealApi.submitPccrecordApi).mock.calls[0][0]
    expect(payload.pccRecord.wfTitle).toBe(
      '张三_福厦高铁_工程项目合同用章申报审批备案(合同范本)_合同签约方:李某'
    )
  })

  it('isProject 置否时清空项目字段并隐藏项目名称区', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    const vm = wrapper.vm as unknown as FormVm
    vm.form.projectId = 'P1'
    vm.form.projectName = '福厦高铁'
    vm.form.projectPrice = '100'
    await flushPromises()

    vm.form.isProject = '0'
    await flushPromises()

    expect(vm.form.projectId).toBe('')
    expect(vm.form.projectName).toBe('')
    expect(vm.form.projectPrice).toBe('')
    // 项目名称选单区整体隐藏
    expect(wrapper.find('.sel-input').exists()).toBe(false)
  })

  it('项目选单走 BuildModal flag=1 端点', async () => {
    const wrapper = mountView(ContractCachetApplyView)
    await flushPromises()

    await wrapper.find('.sel-input').trigger('click')
    await flushPromises()

    expect(buildApi.pageBuildProjectApi).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 1
    })
  })
})

/* ------------------------------------------------------------------ */
/* 八、组件：两个项目选单对话框的不同端点                                 */
/* ------------------------------------------------------------------ */

/** el-dialog stub：jsdb + VTU 下 Teleport 到 body 致内容不可 find（对齐 preset-disable-dialog.spec.ts 口径） */
const elDialogStub = {
  name: 'ElDialogStub',
  props: {
    modelValue: { type: Boolean, default: false }
  },
  emits: ['update:modelValue'],
  template: '<div v-if="modelValue" class="el-dialog-stub"><slot /><slot name="footer" /></div>'
}

describe('项目选单对话框组件', () => {
  it('BuildProjectSelectDialog：拉取登记人并按 flag 分页查询在建项目', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: {
        list: [
          {
            projectId: 'P01',
            projectName: '福厦高铁二标段',
            projectCateName: '市政工程',
            projectCode: 'P2026-01',
            contractor: '张某',
            contractPrice: '100'
          }
        ],
        total: 1,
        pageSize: 5,
        pages: 1
      }
    })

    const wrapper = mount(BuildProjectSelectDialog, {
      props: { visible: false, flag: 6 },
      global: { plugins: [ElementPlus], stubs: { 'el-dialog': elDialogStub } }
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(buildApi.listBuildRegistrantApi).toHaveBeenCalled()
    expect(buildApi.pageBuildProjectApi).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })

    // 表格渲染项目行，行单击选中
    const row = wrapper.find('.el-table__row')
    expect(row.exists()).toBe(true)
    expect(row.text()).toContain('福厦高铁二标段')
    await row.trigger('click')
    await flushPromises()

    // 确定后回传整行（含 projectCode / contractor / contractPrice）
    const confirmBtn = wrapper
      .findAll('.el-dialog-stub button')
      .find((btn) => btn.text().includes('确定'))
    expect(confirmBtn).toBeDefined()
    await confirmBtn!.trigger('click')
    await flushPromises()

    const emitted = wrapper.emitted('confirm')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toMatchObject({
      projectId: 'P01',
      projectName: '福厦高铁二标段',
      projectCode: 'P2026-01',
      contractor: '张某',
      contractPrice: '100'
    })
  })

  it('CachetProjectSelectDialog：走 pageProjectAndBid 端点并以 bidId 回传', async () => {
    vi.spyOn(sealApi, 'pageProjectAndBidApi').mockResolvedValue({
      list: [
        {
          bidId: 'B77',
          projectCode: 'P2026-77',
          projectName: '南昌绕城高速',
          registrantName: '李四'
        }
      ],
      total: 1,
      pageSize: 5,
      pages: 1
    })

    const wrapper = mount(CachetProjectSelectDialog, {
      props: { visible: false },
      global: { plugins: [ElementPlus], stubs: { 'el-dialog': elDialogStub } }
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(sealApi.pageProjectAndBidApi).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5
    })
    expect(buildApi.pageBuildProjectApi).not.toHaveBeenCalled()

    const row = wrapper.find('.el-table__row')
    expect(row.exists()).toBe(true)
    expect(row.text()).toContain('南昌绕城高速')
    await row.trigger('click')
    await flushPromises()

    const confirmBtn = wrapper
      .findAll('.el-dialog-stub button')
      .find((btn) => btn.text().includes('确定'))
    await confirmBtn!.trigger('click')
    await flushPromises()

    const emitted = wrapper.emitted('confirm')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toMatchObject({
      bidId: 'B77',
      projectCode: 'P2026-77',
      projectName: '南昌绕城高速'
    })
  })

  it('防回归：公章申请保留原申请人姓名生成标题，且跨单切换 route.query.wfInstId 完整重置旧单残留字段', async () => {
    routeQuery.wfInstId = '10'
    vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: '10',
        wfId: '20',
        wfTitle: '王五_工程合同签署_公章使用申请',
        importance: '1',
        isHide: 1
      },
      sealUse: {
        applyMan: '101',
        applyManName: '王五',
        orgName: '技术部',
        isProject: 1,
        projectName: '福厦高铁',
        applyDate: 1746921600000,
        useDesc: '工程合同签署'
      },
      fileInfos: [{ fileId: 'f1', fileName: '合同.pdf' }],
      sealDescs: ['5', '6']
    })

    const wrapper = mountView(UseCachetApplyView)
    await flushPromises()
    const vm = wrapper.vm as unknown as FormVm

    // isHide / isProject 归一化为字符串，且修改 useDesc 并保存时标题保留原申请人“王五”而非当前登录人“张三”
    expect(vm.form.isHide).toBe('1')
    expect(vm.form.isProject).toBe('1')
    vm.form.useDesc = '补充协议签署'
    await clickButton(wrapper, '保存')
    expect(vm.form.wfTitle).toBe('王五_补充协议签署_公章使用申请')

    // 跨单切换到第 2 张单（无 projectName / fileInfos），确认旧单字段被完整重置
    vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: '11',
        wfId: '20',
        wfTitle: '赵六_投标用章_公章使用申请',
        importance: '1',
        isHide: 0
      },
      sealUse: {
        applyMan: '101',
        applyManName: '赵六',
        orgName: '经营部',
        isProject: 0,
        applyDate: 1746921600000,
        useDesc: '投标用章'
      },
      fileInfos: [],
      sealDescs: ['5']
    })
    routeQuery.wfInstId = '11'
    await flushPromises()

    expect(vm.form.isHide).toBe('0')
    expect(vm.form.isProject).toBe('0')
    expect(vm.form.projectName).toBe('')
    expect(vm.form.sealDescs).toEqual(['5'])
    expect(vm.form.wfTitle).toBe('赵六_投标用章_公章使用申请')
  })
})
