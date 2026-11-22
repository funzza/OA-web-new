import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { reactive, nextTick } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElSelect } from 'element-plus'
import FlowShell from '@/flow/components/FlowShell.vue'
import UseLicenceApplyView from '@/modules/flow/admin-seal-licence/views/UseLicenceApplyView.vue'
import LicenceBackApplyView from '@/modules/flow/admin-seal-licence/views/LicenceBackApplyView.vue'
import LicenceTransferApplyView from '@/modules/flow/admin-seal-licence/views/LicenceTransferApplyView.vue'
import UseCachetApplyView from '@/modules/flow/admin-seal-licence/views/UseCachetApplyView.vue'
import ProjectSealUseView from '@/modules/flow/admin-seal-licence/views/ProjectSealUseView.vue'
import ContractCachetApplyView from '@/modules/flow/admin-seal-licence/views/ContractCachetApplyView.vue'
import ProjectCachetApplyView from '@/modules/flow/admin-seal-licence/views/ProjectCachetApplyView.vue'
import ProjectCachetSubjectReportView from '@/modules/flow/admin-seal-licence/views/ProjectCachetSubjectReportView.vue'
import SellProjectCachetView from '@/modules/flow/admin-seal-licence/views/SellProjectCachetView.vue'
import SubjectProjectNameField from '@/modules/flow/admin-seal-licence/components/seal-special/SubjectProjectNameField.vue'
import LabServiceTypeCheckboxGroup from '@/modules/flow/admin-seal-licence/components/seal-special/LabServiceTypeCheckboxGroup.vue'
import {
  formatDisplayWfTitle,
  hasNonEmptyValue,
  resolveSealLicenceSaveHint
} from '@/modules/flow/admin-seal-licence/composables/formProgress'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as sealApi from '@/api/flow/admin-seal-licence'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const USER: UserInfo = {
  userId: '101',
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: '10',
  orgName: '技术部',
  staffId: '1001',
  entId: '1',
  entName: '江西省宏发路桥建筑工程有限公司',
  userType: 3
}

const mountedWrappers: VueWrapper[] = []

function mountTracked(comp: Parameters<typeof mount>[0], options?: Parameters<typeof mount>[1]) {
  const w = mount(comp, { global: { plugins: [ElementPlus] }, ...options })
  mountedWrappers.push(w)
  return w
}

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop()?.unmount()
  }
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.restoreAllMocks()
  for (const k of Object.keys(routeQuery)) delete routeQuery[k]
  useAuthStore().userInfo = { ...USER }

  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
    { keyValue: '1', valueName: '公司公章' },
    { keyValue: '3', valueName: '工程分包合同' }
  ])
  vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: '10', wfId: '20', wfTitle: '归档公章单', isHide: '0' },
    sealUse: { applyMan: '101', orgName: '技术部', useDesc: '用途' },
    sealDescs: ['1'],
    fileInfos: []
  })
  vi.spyOn(sealApi, 'getSubjectReportInfoApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'getLabInfoApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'getPccrecordInfoApi').mockResolvedValue({})
  vi.spyOn(sealApi, 'getLabDetailListApi').mockResolvedValue([
    { projectId: 501, projectName: '南昌县道路工程', subjectList: [{ seqId: 61, serviceType: 0 }] },
    { projectId: 502, projectName: '九江桥梁工程', subjectList: [{ seqId: 63, serviceType: 9 }] }
  ])
  vi.spyOn(sealApi, 'getProjectCachetInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: '9501', wfId: '7101', wfTitle: '归档合同用章', importance: '1' },
    projectCachetExtend: {
      wfInstId: '9501',
      projectName: '南昌县分局项目',
      contractType: '3',
      contractTypeName: '工程分包合同',
      recMan: '101'
    },
    fileInfos: []
  })
  vi.spyOn(sealApi, 'pageProjectAndBidApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 5,
    pages: 0
  })
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: { list: [], total: 0, pageSize: 5, pages: 0 }
  })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
})

describe('W3-02 分片 B：印章证照类 9 视图 P0/P1/P2 修复回归', () => {
  it('formProgress 纯函数：空串防御、展示标题去双下划线与分态 saveHint', () => {
    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue('0')).toBe(true)
    expect(hasNonEmptyValue(new Date('2026-05-01'))).toBe(true)
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)

    expect(formatDisplayWfTitle('张三__证照使用申请')).toBe('张三_证照使用申请')
    expect(formatDisplayWfTitle('张三_项目A_证照使用申请')).toBe('张三_项目A_证照使用申请')
    expect(formatDisplayWfTitle('')).toBe('—')

    expect(
      resolveSealLicenceSaveHint({ isFormEdit: true, isOprate: false, isH: false }, ['用途说明'])
    ).toBe('还差 1 项必填：用途说明')
    expect(resolveSealLicenceSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [])).toBe(
      '必填信息已完整，可保存或提交申请。'
    )
    expect(
      resolveSealLicenceSaveHint({ isFormEdit: false, isOprate: true, isH: false }, ['用途说明'])
    ).toContain('审批办理态')
    expect(
      resolveSealLicenceSaveHint({ isFormEdit: false, isOprate: false, isH: true }, ['用途说明'])
    ).toContain('已归档只读查阅态')
    expect(
      resolveSealLicenceSaveHint({ isFormEdit: false, isOprate: false, isH: false }, ['用途说明'])
    ).toContain('只读查阅态')
  })

  it('P0-1：SubjectProjectNameField 彻底移除叠加输入框，原生 el-select 支持过滤与选中联动', async () => {
    const wrapper = mountTracked(ProjectCachetSubjectReportView)
    await flushPromises()

    // 严禁存在旧叠加遮罩输入框
    expect(wrapper.find('.search-overlay-input').exists()).toBe(false)

    const fieldComp = wrapper.findComponent(SubjectProjectNameField)
    const selectComp = fieldComp.findComponent(ElSelect)
    expect(selectComp.exists()).toBe(true)
    expect(selectComp.props('filterable')).toBe(true)
    expect(selectComp.props('placeholder')).toBe('请选择项目（支持输入关键词筛选）')

    // 触发过滤方法：保留旧前端 text.split(query).length > 1 规则
    const filterMethod = selectComp.props('filterMethod') as ((q: string) => void) | undefined
    expect(typeof filterMethod).toBe('function')
    filterMethod!('九江')
    await nextTick()
    expect(fieldComp.props('projectOptions')).toEqual([{ text: '九江桥梁工程', value: 502 }])

    // 选中过滤出的项目后，自动联动项目名与服务类别，并复位搜索词
    selectComp.vm.$emit('update:modelValue', 502)
    await flushPromises()
    expect(fieldComp.props('projectId')).toBe(502)
    expect(fieldComp.props('projectName')).toBe('九江桥梁工程')
    expect(fieldComp.props('searchQuery')).toBe('')
    expect(fieldComp.props('projectOptions')).toHaveLength(2)

    // 关闭下拉时也会复位未选中的残留搜索词
    filterMethod!('南昌')
    await nextTick()
    expect(fieldComp.props('projectOptions')).toHaveLength(1)
    selectComp.vm.$emit('visible-change', false)
    await nextTick()
    expect(fieldComp.props('searchQuery')).toBe('')
    expect(fieldComp.props('projectOptions')).toHaveLength(2)
  })

  it('P1-2：UseCachetApplyView 归档只读态切换为只读 saveHint，其余 8 视图全接入 sectionStatus 与动态 saveHint', async () => {
    // UseCachetApplyView 归档只读态
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    const cachetReadonly = mount(UseCachetApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(cachetReadonly.findComponent(FlowShell).props('saveHint')).toContain('已归档只读查阅态')
    cachetReadonly.unmount()

    // 新建编辑态检查其余 8 张视图均提供 sectionStatus、非空动态 saveHint 与统一 eyebrow
    delete routeQuery.wfInstId
    delete routeQuery.isH
    routeQuery.typeContract = '2'

    const viewCases = [
      { name: 'UseLicenceApplyView', comp: UseLicenceApplyView, expectHint: '拿证时间' },
      { name: 'LicenceBackApplyView', comp: LicenceBackApplyView, expectHint: '证照申请单' },
      { name: 'LicenceTransferApplyView', comp: LicenceTransferApplyView, expectHint: '证照明细' },
      { name: 'ProjectSealUseView', comp: ProjectSealUseView, expectHint: '关联项目' },
      {
        name: 'ContractCachetApplyView',
        comp: ContractCachetApplyView,
        expectHint: '合同价(万元)'
      },
      { name: 'ProjectCachetApplyView', comp: ProjectCachetApplyView, expectHint: '项目负责人' },
      {
        name: 'ProjectCachetSubjectReportView',
        comp: ProjectCachetSubjectReportView,
        expectHint: '委托单位'
      },
      { name: 'SellProjectCachetView', comp: SellProjectCachetView, expectHint: '项目名称' }
    ]

    for (const item of viewCases) {
      const wrapper = mount(item.comp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const shell = wrapper.findComponent(FlowShell)
      const statusMap = shell.props('sectionStatus')
      expect(statusMap, `${item.name} 应接入 sectionStatus`).toBeDefined()
      expect(Object.keys(statusMap || {}).length, item.name).toBeGreaterThanOrEqual(3)
      expect(shell.props('saveHint'), item.name).toContain(item.expectHint)
      expect(shell.props('eyebrow'), item.name).toContain('ADMIN SEAL & LICENCE')
      // P2-4：只读流程标题展示层无双下划线
      expect(wrapper.find('.ro-val').text(), item.name).not.toContain('__')
      wrapper.unmount()
    }
  })

  it('P1-4：SellProjectCachetView 编辑态去冗余 .contract-type-name、项目名称改单行、只读态保留类目名', async () => {
    routeQuery.typeContract = '2'
    const editWrapper = mount(SellProjectCachetView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(editWrapper.find('.contract-type-name').exists()).toBe(false)
    expect(editWrapper.find('input#field-projectName').exists()).toBe(true)
    expect(editWrapper.find('textarea#field-projectName').exists()).toBe(false)
    editWrapper.unmount()

    // 只读归档态保留 contractTypeName 展示且 saveHint 切为只读提示
    routeQuery.wfInstId = '9501'
    routeQuery.isH = '1'
    const roWrapper = mount(SellProjectCachetView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(roWrapper.text()).toContain('工程分包合同')
    expect(roWrapper.findComponent(FlowShell).props('saveHint')).toContain('已归档只读查阅态')
    roWrapper.unmount()
  })

  it('P1-7 & P2-1 & P2-3：选择器按钮统一、去杂色绿添加按钮移入 #extra、合同用章长标题优化', async () => {
    // UseLicenceApplyView：非 #append 断层按钮，改为 flex .picker-trigger-field；添加按钮移入 #extra 且 primary plain
    const licenceWrapper = mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(licenceWrapper.find('.el-input-group__append').exists()).toBe(false)
    expect(licenceWrapper.find('.picker-trigger-field .picker-btn').text()).toContain('选择项目')
    expect(licenceWrapper.find('.licence-toolbar').exists()).toBe(false)
    const licenceAddBtn = licenceWrapper.find('#section-licences .heading-extra button')
    expect(licenceAddBtn.exists()).toBe(true)
    expect(licenceAddBtn.classes()).toContain('el-button--primary')
    expect(licenceAddBtn.classes()).toContain('is-plain')
    expect(licenceAddBtn.classes()).not.toContain('el-button--success')
    licenceWrapper.unmount()

    // LicenceTransferApplyView：添加按钮同样在 #extra 且为 primary plain
    const transferWrapper = mount(LicenceTransferApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const transferAddBtn = transferWrapper.find('#section-licences .heading-extra button')
    expect(transferAddBtn.exists()).toBe(true)
    expect(transferAddBtn.classes()).toContain('el-button--primary')
    expect(transferAddBtn.classes()).toContain('is-plain')
    transferWrapper.unmount()

    // ProjectSealUseView：带「选择项目」按钮且「是否与项目关联」为 el-select
    const projectSealWrapper = mount(ProjectSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(projectSealWrapper.find('.picker-trigger-field .picker-btn').text()).toContain(
      '选择项目'
    )
    expect(projectSealWrapper.find('#section-apply .el-select').exists()).toBe(true)
    projectSealWrapper.unmount()

    // ContractCachetApplyView：公司名进 eyebrow，h1 聚焦单行核心表名无 \n，且带「选择项目」按钮
    const contractWrapper = mount(ContractCachetApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const shell = contractWrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('ADMIN SEAL & LICENCE · 江西省宏发路桥建筑工程有限公司')
    expect(shell.props('title')).toBe('工程项目合同用章申报审批备案表(合同范本)')
    expect(shell.props('title')).not.toContain('\n')
    expect(contractWrapper.find('.picker-trigger-field .picker-btn').text()).toContain('选择项目')
    expect(contractWrapper.find('#section-apply .el-select').exists()).toBe(true)
    contractWrapper.unmount()
  })

  it('P2-2：LabServiceTypeCheckboxGroup 渲染 17 项卡片式复选网格与实时汇总', async () => {
    const wrapper = mount(LabServiceTypeCheckboxGroup, {
      props: { modelValue: [{ seqId: 11, serviceType: 0 }, 0, 3] },
      global: { plugins: [ElementPlus] }
    })
    expect(wrapper.findAll('.service-type-card.el-checkbox')).toHaveLength(17)
    expect(wrapper.find('.service-selected-summary').text()).toContain('已选 2 项：土、水泥')
    wrapper.unmount()
  })
})
