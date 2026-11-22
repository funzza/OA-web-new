/**
 * T-0067 Slice C 立项表单单元测试（离线 mock，不依赖后端，D19）
 * 覆盖：立项新增/编辑初始化全字段重置（含路由参数切换）、编辑态四张子表与附件回填、
 * 保存载荷完整性（LI-115：四张子表 + 附件一个不丢）、必填与金额比例校验、
 * Jackson2Object 全局 null -> "" 空串防御。
 *
 * 三方证据：
 * - 旧前端 src/views/project/Edit.vue:776-1150（form 默认值）、1490-1569（详情回填）、
 *   1786-1873（校验与保存组装）；Detail.vue:2828-2895（详情页同一保存口径）。
 * - 后端 BuildProjectController.java:70/82（save/update 入参 BuildProjectExtend）、
 *   BuildProjectExtend.java:16-21（projectBase + 4 张子表 + atts）、
 *   StmProjectBaseServiceImpl.java:93-136（saveProject）、204-265（updateProject）、
 *   295-340（getProject 回填结构）、config/Jackson2Object.java:20-26（null -> ""）。
 * - StmProjectOutput.java:48（real_rojectfunds 后端原样拼写，严禁自行纠正）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { permissionDirective } from '@/core/permission'
import * as areaApi from '@/api/system/entConfig'
import * as dictApi from '@/api/sys/dict'
import * as projectCoreApi from '@/api/project/core'
import type { ProjectBaseModel, ProjectDetailData } from '@/api/project/coreTypes'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectEditView from '@/modules/project-core/views/ProjectEditView.vue'
import {
  applyProjectBase,
  buildProjectSavePayload,
  loadProjectDetailData,
  normalizeProjectSubTables,
  resetProjectFormModel,
  saveProjectData
} from '@/modules/project-core/composables/useProjectForm'
import {
  createProjectFormModel,
  validateProjectForm,
  validateProjectPersonRows,
  validateProjectPriceRows
} from '@/modules/project-core/composables/useProjectCorePure'
import type { ProjectFormExtras, ProjectFormModel } from '@/modules/project-core/types'

function createTestRouter(initial: string): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: projectCoreRoutes })
  router.push(initial)
  return router
}

function mountOptions(router: Router) {
  return {
    global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
  }
}

/** 取子表/附件面板的 modelValue 行数据 */
function rowsOf(wrapper: VueWrapper, name: string): unknown {
  return wrapper.findComponent({ name }).props('modelValue')
}

/** 编辑态详情夹具：1001 单人单产值，1002 双人（用于验证路由切换不残留） */
function detailFixture(projectId: string, projectName: string): ProjectDetailData {
  const first = projectId === '1001'
  return {
    projectBase: {
      projectId,
      projectName,
      province: '330000',
      city: '330100',
      bidDate: '2024-01-01',
      bidPrice: '1000',
      period: '365',
      qualityRequire: '1',
      projectCate: 'A01',
      manager: '张经理',
      engineer: '李总工',
      openDate: '2024-02-01',
      projectState: '1',
      developer: '建设单位',
      projectContents: '工程主要内容',
      contractor: '王承包',
      contractorPhone: '13800138000',
      contractPrice: '900',
      contractPeriod: '365',
      bidBond: '0',
      performanceDeposit: '0',
      wageDeposit: '0',
      rightsDeposit: '0',
      bankGuarantee: '0'
    },
    projectManagePersons: first
      ? [{ personName: '派驻甲', relaPhone: '13900139000', inTime: '2024-02-01' }]
      : [
          { personName: '派驻乙一', relaPhone: '13700137000' },
          { personName: '派驻乙二', relaPhone: '13600136000' }
        ],
    projectPriceChanges: [
      { changeTime: '2024-03-01', changeReason: '变更原因', changePrice: '10' }
    ],
    outputLists: first
      ? [{ outputMonth: '2024-03', output: '10', metering: '5', realRojectfunds: '1' }]
      : [{ outputMonth: '2024-04', output: '20', metering: '8', realRojectfunds: '2' }],
    materialCostLists: [{ metericalType: '1', metericalName: '钢筋', company: '2' }],
    atts: [{ fileId: first ? 55 : 66, fileName: `${projectName}附件.pdf`, attachType: '1' }]
  }
}

/** 旧 Edit.vue:776-1150 完整必填表单 + 3 个旧立项表单不存在的键（验证不被提交） */
function completeForm(): ProjectFormModel {
  const form = createProjectFormModel()
  applyProjectBase(form, detailFixture('1001', '甲项目').projectBase)
  form.projectStateName = '在建'
  form.closeDate = '2024-12-31'
  form.partnerPrincipal = '合作方负责人'
  form.operation = '1'
  return form
}

function extrasFixture(): ProjectFormExtras {
  return {
    projectManagePersons: [{ personName: '派驻甲', relaPhone: '13900139000' }],
    projectPriceChanges: [
      { changeTime: '2024-03-01', changeReason: '变更原因', changePrice: '10' }
    ],
    outputLists: [{ outputMonth: '2024-03', output: '10', metering: '5', realRojectfunds: '1' }],
    materialCostLists: [{ metericalType: '1', metericalName: '钢筋', company: '2' }],
    atts: [{ fileId: 55, fileName: '甲项目附件.pdf', attachType: '1', attachTypeName: '施工合同' }],
    otherProjectCate: '',
    isOtherProject: false
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('立项表单默认模型与全量重建', () => {
  it('createProjectFormModel 空串起步，9 个费用/保证金默认 0（旧 Edit.vue:1069-1125）', () => {
    const form = createProjectFormModel()
    expect(form.projectId).toBe('')
    expect(form.projectName).toBe('')
    expect(form.manageRate).toBe('')
    expect(form.bidBond).toBe('0')
    expect(form.performanceDeposit).toBe('0')
    expect(form.wageDeposit).toBe('0')
    expect(form.rightsDeposit).toBe('0')
    expect(form.bankGuarantee).toBe('0')
    expect(form.qualiManageRate).toBe('0')
    expect(form.qualiManageFee).toBe('0')
    expect(form.externalFee).toBe('0')
    expect(form.paidFee).toBe('0')
  })

  it('resetProjectFormModel 全量重建：主键/名称/默认值/多余键一个不落', () => {
    const form = completeForm()
    form.bidBond = '888'
    form.closeDate = '2024-12-31'
    resetProjectFormModel(form)
    expect(form).toEqual(createProjectFormModel())
    expect(form.projectId).toBe('')
    expect(form.projectName).toBe('')
    expect(form.bidBond).toBe('0')
    expect(form.closeDate).toBe('')
  })
})

describe('编辑态 projectBase 回填（逐字段 + 空串防御）', () => {
  it('数值/金额/String 型字段逐字段回填，Jackson 空串与缺省严禁变 0', () => {
    const form = createProjectFormModel()
    const base: ProjectBaseModel = {
      projectId: 1001,
      projectName: '甲项目',
      isProvince: 1,
      province: 330000,
      city: 330100,
      provinceName: '浙江省',
      cityName: '杭州市',
      bidDate: '2024-01-01',
      bidPrice: '1000.50',
      period: '365',
      finalPrice: '',
      qualityRequire: '1',
      qualityRequireName: '合格',
      projectCate: 'A01',
      projectCateName: '市政工程',
      manager: '张经理',
      humanContractNum: 12.5,
      machineContractNum: '3',
      bidBond: '',
      wageDeposit: '0'
    }
    const state = applyProjectBase(form, base)
    expect(form.projectId).toBe('1001')
    expect(form.isProvince).toBe('1')
    expect(form.province).toBe('330000')
    expect(form.bidPrice).toBe('1000.50')
    expect(form.qualityRequireName).toBe('合格')
    expect(form.humanContractNum).toBe('12.5')
    expect(form.machineContractNum).toBe('3')
    expect(form.finalPrice).toBe('')
    expect(form.bidBond).toBe('')
    expect(form.contractPrice).toBe('')
    expect(form.cyberBank).toBe('')
    expect(state).toEqual({ otherProjectCate: '', isOtherProject: false })
  })

  it('其他工程类别拆分类目与名称，工程状态派生中文名（旧 Edit.vue:1547-1564）', () => {
    const form = createProjectFormModel()
    const state = applyProjectBase(form, {
      projectId: 1002,
      projectCate: 'A01|其他类别',
      projectState: 3
    })
    expect(state).toEqual({ otherProjectCate: '其他类别', isOtherProject: true })
    expect(form.projectCate).toBe('A01')
    expect(form.projectCateName).toBe('其他类别')
    expect(form.projectStateName).toBe('竣工')
  })
})

describe('子表回填归一与 Jackson null -> "" 防御', () => {
  it('进场/退场日期归一 yyyy-MM-dd、产值月份归一 yyyy-MM', () => {
    const data = normalizeProjectSubTables({
      projectBase: { projectId: 1 },
      projectManagePersons: [{ personName: '派驻甲', inTime: '2024/1/2', outTime: '' }],
      projectPriceChanges: [{ changeTime: '2024-03-15', changeReason: '原因', changePrice: '1' }],
      outputLists: [{ outputMonth: '2024-03-15', output: '1' }],
      materialCostLists: [],
      atts: []
    })
    expect(data.projectManagePersons[0].inTime).toBe('2024-01-02')
    expect(data.projectManagePersons[0].outTime).toBe('')
    expect(data.projectPriceChanges[0].changeTime).toBe('2024-03-15')
    expect(data.outputLists[0].outputMonth).toBe('2024-03')
  })

  it('后端空 data（序列化为 ""）与空串数组降级为空骨架，不抛异常', async () => {
    const spy = vi.spyOn(projectCoreApi, 'getProjectApi')
    spy.mockResolvedValueOnce(
      JSON.parse(
        '{"projectBase":{"projectId":9,"projectName":"空项目"},"projectManagePersons":"","atts":""}'
      )
    )
    spy.mockResolvedValueOnce(JSON.parse('""'))
    const partial = await loadProjectDetailData('9')
    expect(partial.projectBase.projectName).toBe('空项目')
    expect(partial.projectManagePersons).toEqual([])
    expect(partial.outputLists).toEqual([])
    expect(partial.atts).toEqual([])
    const empty = await loadProjectDetailData('404')
    expect(empty.projectBase).toEqual({})
    expect(empty.projectManagePersons).toEqual([])
    expect(empty.atts).toEqual([])
  })
})

describe('保存载荷完整性（LI-115：四张子表 + 附件一个不丢）', () => {
  it('projectBase 逐字段 + 四张子表 + 附件全部进入载荷', () => {
    const payload = buildProjectSavePayload(completeForm(), extrasFixture())
    expect(payload.projectBase.projectId).toBe('1001')
    expect(payload.projectBase.projectName).toBe('甲项目')
    expect(payload.projectBase.bidBond).toBe('0')
    expect(payload.projectBase.projectStateName).toBe('在建')
    expect(payload.projectBase.contractPrice).toBe('900')
    expect(payload.projectManagePersons).toHaveLength(1)
    expect(payload.projectManagePersons[0].personName).toBe('派驻甲')
    expect(payload.projectPriceChanges[0].changePrice).toBe('10')
    expect(payload.outputLists[0].realRojectfunds).toBe('1')
    expect(payload.materialCostLists[0].metericalName).toBe('钢筋')
    expect(payload.atts[0].fileName).toBe('甲项目附件.pdf')
  })

  it('不提交 closeDate/partnerPrincipal/operation（旧立项表单无此键，防空串覆盖）', () => {
    const keys = Object.keys(buildProjectSavePayload(completeForm(), extrasFixture()).projectBase)
    expect(keys).toContain('projectId')
    expect(keys).not.toContain('closeDate')
    expect(keys).not.toContain('partnerPrincipal')
    expect(keys).not.toContain('operation')
  })

  it('其他类别回拼 projectCate 与 projectCateName（旧 Edit.vue:1852-1860）', () => {
    const payload = buildProjectSavePayload(completeForm(), {
      ...extrasFixture(),
      otherProjectCate: '其他类别',
      isOtherProject: true
    })
    expect(payload.projectBase.projectCate).toBe('A01|其他类别')
    expect(payload.projectBase.projectCateName).toBe('其他类别')
  })

  it('载荷为浅拷贝：构建后继续编辑不污染已构建载荷', () => {
    const form = completeForm()
    const rows = [{ personName: '派驻甲' }]
    const payload = buildProjectSavePayload(form, {
      ...extrasFixture(),
      projectManagePersons: rows
    })
    rows[0].personName = '派驻乙'
    form.projectName = '改名'
    expect(payload.projectManagePersons[0].personName).toBe('派驻甲')
    expect(payload.projectBase.projectName).toBe('甲项目')
  })

  it('saveProjectData 按 isEdit 分流 update/save（旧 Edit.vue:1862-1872）', async () => {
    const saveSpy = vi.spyOn(projectCoreApi, 'saveProjectApi').mockResolvedValue(1)
    const updateSpy = vi.spyOn(projectCoreApi, 'updateProjectApi').mockResolvedValue(undefined)
    const payload = buildProjectSavePayload(completeForm(), extrasFixture())
    await saveProjectData(payload, false)
    expect(saveSpy).toHaveBeenCalledWith(payload)
    await saveProjectData(payload, true)
    expect(updateSpy).toHaveBeenCalledWith(payload)
  })
})

describe('保存前置校验（旧 Edit.vue:1786-1873）', () => {
  it('必填项与中标价/承包合同总价非负', () => {
    const form = completeForm()
    expect(validateProjectForm(form).valid).toBe(true)
    form.projectName = ''
    expect(validateProjectForm(form).message).toBe('项目名称不能为空')
    form.projectName = '甲项目'
    form.bidPrice = '-1'
    expect(validateProjectForm(form).message).toBe('中标价格不可为负')
    form.bidPrice = '1000'
    form.contractPrice = ''
    expect(validateProjectForm(form).message).toBe('承包合同总价不能为空')
  })

  it('派驻人员必填与手机号正则、变更行三字段必填', () => {
    const emptyPerson = validateProjectPersonRows([{ personName: '', relaPhone: '' }])
    expect(emptyPerson.message).toBe('请填写派驻人员！')
    const badPhone = validateProjectPersonRows([{ personName: '甲', relaPhone: '123' }])
    expect(badPhone.message).toBe('公司派驻管理人员的联系电话不正确！')
    const okPerson = validateProjectPersonRows([{ personName: '甲', relaPhone: '13900139000' }])
    expect(okPerson.valid).toBe(true)
    const badPrice = validateProjectPriceRows([
      { changeTime: '', changeReason: '原因', changePrice: '1' }
    ])
    expect(badPrice.message).toBe('变更时间、变更原因、变更费用请填写完整！')
    const okPrice = validateProjectPriceRows([
      { changeTime: '2024-03-01', changeReason: '原因', changePrice: '1' }
    ])
    expect(okPrice.valid).toBe(true)
  })
})

describe('ProjectEditView 立项编辑与路由切换全字段重置', () => {
  beforeEach(() => {
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([
      { areaId: '330000', areaName: '浙江省' }
    ])
    vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([
      { areaId: '330100', areaName: '杭州市' }
    ])
  })

  it('编辑态回填：四张子表 + 附件 + 开累合计', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue(detailFixture('1001', '甲项目'))
    const router = createTestRouter('/project/edit?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('甲项目附件.pdf')
    expect(wrapper.text()).toContain('开累产值：10.00')
    expect(rowsOf(wrapper, 'ProjectPersonTable')).toHaveLength(1)
    expect(rowsOf(wrapper, 'ProjectPriceChangeTable')).toHaveLength(1)
    expect(rowsOf(wrapper, 'ProjectOutputTable')).toHaveLength(1)
    expect(rowsOf(wrapper, 'ProjectMaterialCostTable')).toHaveLength(1)
    expect(rowsOf(wrapper, 'ProjectAttachmentPanel')).toHaveLength(1)
  })

  it('切换 projectId：主键/表单值/四张子表/附件全量重建，无上一个项目残留', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockImplementation((projectId) =>
      Promise.resolve(
        detailFixture(String(projectId), String(projectId) === '1001' ? '甲项目' : '乙项目')
      )
    )
    const router = createTestRouter('/project/edit?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('甲项目附件.pdf')
    expect(rowsOf(wrapper, 'ProjectPersonTable')).toHaveLength(1)

    await router.push('/project/edit?projectId=1002')
    await flushPromises()

    expect(wrapper.text()).not.toContain('甲项目附件.pdf')
    expect(wrapper.text()).toContain('乙项目附件.pdf')
    expect(wrapper.text()).toContain('开累产值：20.00')
    expect(rowsOf(wrapper, 'ProjectPersonTable')).toHaveLength(2)
    expect(rowsOf(wrapper, 'ProjectAttachmentPanel')).toHaveLength(1)

    const updateSpy = vi.spyOn(projectCoreApi, 'updateProjectApi').mockResolvedValue(undefined)
    const saveButton = wrapper
      .findAll('.project-edit-header button')
      .find((button) => button.text().includes('保存'))
    await saveButton?.trigger('click')
    await flushPromises()
    const payload = updateSpy.mock.calls[0]?.[0]
    expect(payload?.projectBase.projectId).toBe('1002')
    expect(payload?.projectBase.projectName).toBe('乙项目')
    expect(payload?.projectManagePersons).toHaveLength(2)
    expect(payload?.atts[0].fileName).toBe('乙项目附件.pdf')
  })

  it('编辑态切回新增态：四张子表/附件/表单值重置为空白', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue(detailFixture('1001', '甲项目'))
    const router = createTestRouter('/project/edit?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    expect(rowsOf(wrapper, 'ProjectPersonTable')).toHaveLength(1)

    await router.push('/project/edit')
    await flushPromises()

    expect(rowsOf(wrapper, 'ProjectPersonTable')).toEqual([])
    expect(rowsOf(wrapper, 'ProjectPriceChangeTable')).toEqual([])
    expect(rowsOf(wrapper, 'ProjectOutputTable')).toEqual([])
    expect(rowsOf(wrapper, 'ProjectMaterialCostTable')).toEqual([])
    expect(rowsOf(wrapper, 'ProjectAttachmentPanel')).toEqual([])
    expect(wrapper.findComponent({ name: 'ElInput' }).props('modelValue')).toBe('')
    expect(wrapper.text()).toContain('暂无附件')
  })
})
