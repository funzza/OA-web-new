import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import UseLicenceApplyView from '@/modules/flow/admin-seal-licence/views/UseLicenceApplyView.vue'
import LicenceBackApplyView from '@/modules/flow/admin-seal-licence/views/LicenceBackApplyView.vue'
import LicenceTransferApplyView from '@/modules/flow/admin-seal-licence/views/LicenceTransferApplyView.vue'
import { flowAdminSealLicenceRoutes } from '@/modules/flow/admin-seal-licence/routes'
import LicenceInfoGrid from '@/modules/flow/admin-seal-licence/components/licence/LicenceInfoGrid.vue'
import LicenceApplyGrid from '@/modules/flow/admin-seal-licence/components/licence/LicenceApplyGrid.vue'
import LicenceListGrid from '@/modules/flow/admin-seal-licence/components/licence/LicenceListGrid.vue'
import LicenceTypeTree from '@/modules/flow/admin-seal-licence/components/licence/LicenceTypeTree.vue'
import LicenceWfInfo from '@/modules/flow/admin-seal-licence/components/licence/LicenceWfInfo.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { LicenceUseDetail } from '@/api/flow/admin-seal-licence'
import type {
  LicenceBackFormData,
  LicenceLendRow,
  LicenceSelectRow,
  LicenceTransferFormData,
  LicenceUseFormData
} from '@/modules/flow/admin-seal-licence/types'
import * as licenceApi from '@/api/flow/admin-seal-licence/licence'
import * as licenceComponentsApi from '@/api/flow/admin-seal-licence/licence-components'
import * as licenceManageApi from '@/api/licence'
import * as bidApi from '@/api/bid-detection'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import { useUseLicenceForm } from '@/modules/flow/admin-seal-licence/composables/useUseLicenceForm'
import { useLicenceBackForm } from '@/modules/flow/admin-seal-licence/composables/useLicenceBackForm'
import { useLicenceTransferForm } from '@/modules/flow/admin-seal-licence/composables/useLicenceTransferForm'
import {
  buildLicenceBackPayload,
  buildLicenceBackWfTitle,
  buildLicenceTransferPayload,
  buildLicenceTransferWfTitle,
  buildLicenceUsePayload,
  buildLicenceUseWfTitle,
  checkUseBackTimeOrder,
  mergeLicenceRowsById,
  normalizeLicenceSelectRows,
  toFormDateValue,
  validateLicenceBackForSubmit,
  validateLicenceTransferForSubmit,
  validateLicenceUseForSubmit,
  withLendRowDefaults,
  withTransferRowDefaults
} from '@/modules/flow/admin-seal-licence/composables/licence-pure'
import { formatToTimeStamp } from '@/modules/flow/admin-seal-licence/utils/date'

/* ------------------------------------------------------------------ */
/* 测试基座：路由 mock + 接口 spy（不依赖后端）                          */
/* ------------------------------------------------------------------ */

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 已挂载 wrapper（VTU 默认 stub teleport，弹窗内容渲染在 wrapper 树内，无需查 body） */
const mounted: Array<ReturnType<typeof mount>> = []

function track<T extends ReturnType<typeof mount>>(wrapper: T): T {
  mounted.push(wrapper)
  return wrapper
}

/** 在宿主组件内运行 composable：获得完整生命周期，避免 onMounted 脱离组件告警 */
function runInHost<T>(use: () => T): T {
  let result: T | undefined
  const Host = defineComponent({
    name: 'ComposableHost',
    setup() {
      result = use()
      return () => h('div')
    }
  })
  track(mount(Host))
  return result as T
}

function makeUser(userId: number | string = 101): UserInfo {
  return {
    userId,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    staffId: 1001,
    userType: 3
  }
}

const USE_DETAIL = {
  wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '详情流程标题', importance: '0' },
  licenceUse: {
    wfInstId: 10,
    isProject: '0',
    applyMan: 101,
    applyManName: '张三',
    orgName: '技术部',
    applyDate: 1746921600000,
    useTime: 1746921600000,
    backTime: 1747008000000,
    useDay: '10',
    bidId: '',
    projectName: '',
    projectCode: '',
    useDesc: '投标报名'
  },
  licences: [{ licenceId: 1, ownerName: '张三', needOriginal: '1', note: '原件自备' }]
} as LicenceUseDetail

beforeEach(() => {
  setActivePinia(createPinia())
  mounted.length = 0
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]

  // 证照使用 / 归还 / 转出 三件套
  vi.spyOn(licenceApi, 'getLicenceUseInfoApi').mockResolvedValue(USE_DETAIL)
  vi.spyOn(licenceApi, 'saveLicenceUseApi').mockResolvedValue(10)
  vi.spyOn(licenceApi, 'submitLicenceUseApi').mockResolvedValue({ success: true })
  vi.spyOn(licenceApi, 'getLicenceBackInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 10, wfId: 2, wfTitle: '归还详情标题', importance: '0' },
    licenceBack: {
      wfInstId: 10,
      entId: 1,
      useWfInstId: 99,
      backDate: 1747008000000,
      remark: '归还备注',
      createTime: 1746921600000,
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      useWfTitle: '张三_项目A_证照使用申请',
      projectName: '项目A',
      projectCode: 'P001'
    },
    licences: [{ licenceId: 1, ownerName: '张三', notBackReason: '0', remark: '' }]
  })
  vi.spyOn(licenceApi, 'saveLicenceBackApi').mockResolvedValue(10)
  vi.spyOn(licenceApi, 'submitLicenceBackApi').mockResolvedValue({ success: true })
  vi.spyOn(licenceApi, 'getLicenceTransferInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 12, wfId: 3, wfTitle: '转出详情标题', importance: '0' },
    licenceTransferExtend: {
      wfInstId: 12,
      isHide: '0',
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      applyDate: 1746921600000,
      type: '1',
      receiverEnterprise: '某接收公司',
      linkMan: '王五',
      phone: '13900000000',
      remark: '转出备注'
    },
    licenseList: [{ licenceId: 1, ownerName: '张三' }],
    attaches: [{ fileId: 1, fileName: '材料.pdf' }]
  })
  vi.spyOn(licenceApi, 'saveLicenceTransferApi').mockResolvedValue(12)
  vi.spyOn(licenceApi, 'submitLicenceTransferApi').mockResolvedValue({ success: true })

  // 证照公共子组件接口
  vi.spyOn(licenceComponentsApi, 'listLendLicencesApi').mockResolvedValue([
    { licenceId: 1, ownerName: '张三', cateName: '类型A', licenceNum: 1, professionalName: '证照A' }
  ] as LicenceLendRow[])
  vi.spyOn(licenceComponentsApi, 'listLicenceuseByUserApi').mockResolvedValue({
    list: [
      {
        wfInstId: 99,
        wfTitle: '张三_项目A_证照使用申请',
        applyManName: '张三',
        applyDate: 1746921600000,
        projectName: '项目A'
      }
    ],
    total: 1,
    pageSize: 5,
    pages: 1
  })
  vi.spyOn(licenceComponentsApi, 'getWfByLicenceIdApi').mockResolvedValue({
    licenceUse: {
      applyManName: '张三',
      applyDate: 1746921600000,
      useDesc: '投标报名',
      backTime: 1747008000000
    },
    wfBaseMsg: { wfTitle: '张三_项目A_证照使用申请' }
  })

  // 证照信息库 / 类别树 / 项目选单
  vi.spyOn(licenceManageApi, 'pageLicenceInfoApi').mockResolvedValue({
    list: [
      {
        licenceId: 1,
        ownerName: '张三',
        cateName: '类型A',
        professionalName: '证照A',
        dayFee: 100,
        grade: '高级',
        licenceNo: 'NO001',
        isLend: 0
      },
      {
        licenceId: 2,
        ownerName: '李四',
        cateName: '类型B',
        professionalName: '证照B',
        dayFee: 200,
        grade: '中级',
        licenceNo: 'NO002',
        isLend: 1
      }
    ],
    total: 2,
    pageSize: 5,
    pages: 1
  })
  vi.spyOn(licenceManageApi, 'getLicenceCateTreeApi').mockResolvedValue({
    cateId: 0,
    cateName: '根',
    subCates: [
      {
        cateId: 1,
        cateName: '建筑工程',
        subCates: [{ cateId: 2, cateName: '施工许可' }]
      }
    ]
  })
  vi.spyOn(bidApi, 'pageBidApi').mockResolvedValue({
    list: [
      {
        bidId: 5,
        projectCode: 'P2026001',
        projectName: '某道路工程',
        registrantName: '赵六'
      }
    ],
    total: 1,
    pageSize: 5,
    pages: 1
  })
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([
    { registrant: 7, registrantName: '赵六' }
  ])

  // 字典与流程公共弹窗接口
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
    { keyValue: '0', valueName: '无需归还' },
    { keyValue: '1', valueName: '仍在项目使用' }
  ])
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'backDirectApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({})
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
})

afterEach(() => {
  mounted.forEach((wrapper) => wrapper.unmount())
  mounted.length = 0
})

/* ------------------------------------------------------------------ */
/* 一、纯函数：标题拼接 / 日期互校验 / 载荷构造 / 去重合并                */
/* ------------------------------------------------------------------ */

describe('证照三流程纯函数 (licence-pure)', () => {
  it('buildLicenceUseWfTitle：关联项目拼项目名，否则拼用途说明', () => {
    expect(buildLicenceUseWfTitle({ userName: '张三', isProject: '1', projectName: '项目A' })).toBe(
      '张三_项目A_证照使用申请'
    )
    expect(buildLicenceUseWfTitle({ userName: '张三', isProject: '0', useDesc: '投标报名' })).toBe(
      '张三_投标报名_证照使用申请'
    )
  })

  it('buildLicenceBackWfTitle：三分段/无申请单/详情三分支', () => {
    expect(
      buildLicenceBackWfTitle({
        wfInstId: '',
        useWfTitle: '张三_项目A_证照使用申请',
        applyManName: '张三'
      })
    ).toBe('张三_项目A_证照返还申请')
    expect(buildLicenceBackWfTitle({ wfInstId: '', applyManName: '张三' })).toBe(
      '张三_证照返还申请'
    )
    expect(
      buildLicenceBackWfTitle({ wfInstId: 10, detailWfTitle: '归还详情标题', applyManName: '张三' })
    ).toBe('归还详情标题')
    // useWfTitle 非三段时旧实现无返回分支
    expect(
      buildLicenceBackWfTitle({ wfInstId: '', useWfTitle: '两段标题', applyManName: '张三' })
    ).toBeUndefined()
  })

  it('buildLicenceTransferWfTitle：申请人 + 固定后缀', () => {
    expect(buildLicenceTransferWfTitle('张三')).toBe('张三_证照转入、转出、借调、注销申请')
  })

  it('checkUseBackTimeOrder：用证时间大于还证时间按变化字段清值与提示', () => {
    const byUse = checkUseBackTimeOrder('2026-05-20', '2026-05-10', 'useTime')
    expect(byUse.valid).toBe(false)
    expect(byUse.clearField).toBe('useTime')
    expect(byUse.message).toBe('用证时间不能大于还证时间')

    const byBack = checkUseBackTimeOrder('2026-05-20', '2026-05-10', 'backTime')
    expect(byBack.clearField).toBe('backTime')
    expect(byBack.message).toBe('还证时间不能小于用证时间')

    expect(checkUseBackTimeOrder('2026-05-10', '2026-05-10', 'useTime').valid).toBe(true)
    expect(checkUseBackTimeOrder('', '2026-05-10', 'useTime').valid).toBe(true)
    expect(checkUseBackTimeOrder('2026-05-10', '', 'backTime').valid).toBe(true)
  })

  it('toFormDateValue：编辑态转 Date、只读态转展示串', () => {
    expect(toFormDateValue(1746921600000, true)).toBeInstanceOf(Date)
    expect(toFormDateValue(1746921600000, false)).toBe('2025-05-11')
    expect(toFormDateValue('', true)).toBe('')
  })

  it('normalizeLicenceSelectRows 与 mergeLicenceRowsById：默认值注入与按 licenceId 去重', () => {
    const normalized = normalizeLicenceSelectRows([
      { licenceId: 1 } as LicenceSelectRow,
      { licenceId: 2, needOriginal: 1, note: '旧备注' } as LicenceSelectRow
    ])
    expect(normalized[0].needOriginal).toBe('1')
    expect(normalized[0].note).toBe('')
    expect(String(normalized[1].needOriginal)).toBe('1')
    expect(normalized[1].note).toBe('')
    // 旧 onModRowClick：needOriginal 假值（含 0）时回落默认 '1'，原样承接
    expect(
      normalizeLicenceSelectRows([{ licenceId: 3, needOriginal: 0 } as LicenceSelectRow])[0]
        .needOriginal
    ).toBe('1')

    const existing = [{ licenceId: 1 } as LicenceSelectRow]
    const merged = mergeLicenceRowsById(existing, [
      { licenceId: 1 } as LicenceSelectRow,
      { licenceId: 2 } as LicenceSelectRow
    ])
    expect(merged).toHaveLength(2)
    expect(existing).toHaveLength(1)
  })

  it('withTransferRowDefaults 与 withLendRowDefaults：新增行默认值', () => {
    const transferRow = withTransferRowDefaults({ licenceId: 3 } as LicenceSelectRow)
    expect(transferRow.outstandingExpenses).toBe(1)
    expect(transferRow.amount).toBe('')
    expect(transferRow.note).toBe('')

    const lendRow = withLendRowDefaults({ licenceId: 4 } as LicenceLendRow)
    expect(lendRow.notBackReason).toBe('0')
    expect(lendRow.remark).toBe('')
  })

  it('buildLicenceUsePayload：时间戳转换、删除 applyMan/applyDate、wfBaseMsg 五字段', () => {
    const form: LicenceUseFormData = {
      wfTitle: '张三_投标报名_证照使用申请',
      importance: '1',
      isProject: '0',
      isProjectName: '否',
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      orgName: '技术部',
      useTime: '2026-05-01',
      backTime: '2026-05-10',
      useDay: '10',
      useDesc: '投标报名',
      wfInstId: null,
      wfId: null,
      nextStaffId: null
    }
    const licences = [{ licenceId: 1 } as LicenceSelectRow]
    const payload = buildLicenceUsePayload(form, licences)

    expect(payload.licenceUse.useTime).toBe(formatToTimeStamp('2026-05-01'))
    expect(payload.licenceUse.backTime).toBe(formatToTimeStamp('2026-05-10'))
    expect('applyMan' in payload.licenceUse).toBe(false)
    expect('applyDate' in payload.licenceUse).toBe(false)
    // 展示字段随表单整体提交（接口契约零改动）
    expect(payload.licenceUse.isProjectName).toBe('否')
    expect(payload.licenceUse.applyManName).toBe('张三')
    expect(payload.wfBaseMsg).toEqual({
      wfInstId: undefined,
      wfId: undefined,
      wfTitle: '张三_投标报名_证照使用申请',
      importance: '1',
      nextStaffId: null
    })
    expect(payload.licences).toBe(licences)

    // 选人回调注入 nextStaffId
    const submitted = buildLicenceUsePayload(form, licences, 888)
    expect(submitted.wfBaseMsg.nextStaffId).toBe(888)
  })

  it('buildLicenceBackPayload：wfBaseMsg 不含 wfInstId，licenceBack 内嵌同一时间戳', () => {
    const form: LicenceBackFormData = {
      wfTitle: '',
      importance: '1',
      entId: 1,
      useWfInstId: 99,
      useWfTitle: '张三_项目A_证照使用申请',
      projectCode: 'P001',
      projectName: '项目A',
      backDate: '2026-06-01',
      remark: '归还备注',
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      applyDate: '2026-11-16',
      wfInstId: null,
      wfId: 2,
      nextStaffId: null
    }
    const selLicences = [{ licenceId: 1 } as LicenceLendRow]
    const payload = buildLicenceBackPayload(form, selLicences, '张三_项目A_证照返还申请')

    expect('wfInstId' in payload.wfBaseMsg).toBe(false)
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_项目A_证照返还申请')
    expect(payload.wfBaseMsg.wfId).toBe(2)
    expect(payload.licenceBack).toEqual({
      wfInstId: undefined,
      entId: 1,
      useWfInstId: 99,
      backDate: formatToTimeStamp('2026-06-01'),
      remark: '归还备注'
    })
    // 平铺体的 backDate 与 licenceBack.backDate 为同一时间戳
    expect(payload.backDate).toBe(payload.licenceBack.backDate)
    expect('applyMan' in payload).toBe(false)
    expect('applyDate' in payload).toBe(false)
    expect(payload.licences).toBe(selLicences)
  })

  it('buildLicenceTransferPayload：注入 wfCode、固定标题、licenseList 与 attaches', () => {
    const form: LicenceTransferFormData = {
      wfTitle: '',
      importance: '1',
      isHide: '0',
      applyManName: '张三',
      applyMan: 101,
      applyDate: '2026-11-16',
      orgName: '技术部',
      type: '1',
      receiverEnterprise: '某接收公司',
      linkMan: '王五',
      phone: '13900000000',
      remark: '转出备注',
      wfInstId: null,
      wfId: 3,
      nextStaffId: null
    }
    const licences = [{ licenceId: 1 } as LicenceSelectRow]
    const attaches = [{ fileId: 1, fileName: '材料.pdf' }]
    const payload = buildLicenceTransferPayload(form, licences, attaches)

    expect(payload.licenceTransferExtend.wfCode).toBe('LicenceTransferApply')
    expect('applyMan' in payload.licenceTransferExtend).toBe(false)
    expect('applyDate' in payload.licenceTransferExtend).toBe(false)
    // 保留 applyManName/orgName/isHide
    expect(payload.licenceTransferExtend.applyManName).toBe('张三')
    expect(payload.licenceTransferExtend.isHide).toBe('0')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_证照转入、转出、借调、注销申请')
    expect(payload.licenseList).toBe(licences)
    expect(payload.attaches).toBe(attaches)
  })

  it('提交校验：项目必选、必填项、清单非空的顺序与文案', () => {
    const baseForm = {
      wfTitle: '标题',
      useTime: '2026-05-01',
      backTime: '2026-05-10',
      useDay: '10',
      useDesc: '投标报名',
      isProject: '1',
      projectName: '项目A'
    } as LicenceUseFormData
    const row = [{ licenceId: 1 } as LicenceSelectRow]
    expect(validateLicenceUseForSubmit(baseForm, row).valid).toBe(true)
    expect(validateLicenceUseForSubmit({ ...baseForm, projectName: '' }, row).message).toBe(
      '请选择项目！'
    )
    expect(validateLicenceUseForSubmit({ ...baseForm, useTime: '' }, row).message).toBe(
      '请选择用证时间'
    )
    expect(validateLicenceUseForSubmit({ ...baseForm, backTime: '' }, row).message).toBe(
      '请选择预计还证时间'
    )
    expect(validateLicenceUseForSubmit({ ...baseForm, useDay: '' }, row).message).toBe(
      '请填写借证天数'
    )
    expect(validateLicenceUseForSubmit({ ...baseForm, useDesc: '' }, row).message).toBe(
      '用途说明不能为空'
    )
    expect(validateLicenceUseForSubmit(baseForm, []).message).toBe('请选择申请证照清单！')

    expect(
      validateLicenceBackForSubmit({ backDate: '', useWfTitle: 'x' } as LicenceBackFormData).message
    ).toBe('返还日期不能为空')
    expect(
      validateLicenceBackForSubmit({
        backDate: '2026-06-01',
        useWfTitle: ''
      } as LicenceBackFormData).message
    ).toBe('请选择证照申请单！')

    expect(validateLicenceTransferForSubmit([]).message).toBe('请选择申请证照清单！')
    expect(validateLicenceTransferForSubmit([{ licenceId: 1 } as LicenceSelectRow]).valid).toBe(
      true
    )
  })
})

/* ------------------------------------------------------------------ */
/* 二、composable：默认标题、日期互校验、详情回填、载荷落地              */
/* ------------------------------------------------------------------ */

describe('证照使用申请 composable (useUseLicenceForm)', () => {
  it('新建态默认值与流程标题边输入边算', async () => {
    useAuthStore().userInfo = makeUser()
    const { form, initForm } = runInHost(useUseLicenceForm)
    await initForm()

    expect(form.applyMan).toBe(101)
    expect(form.applyManName).toBe('张三')
    expect(form.orgName).toBe('技术部')
    expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(form.importance).toBe('1')
    expect(form.isProject).toBe('1')
    expect(form.isProjectName).toBe('是')

    form.isProject = '0'
    form.useDesc = '投标报名'
    await nextTick()
    expect(form.wfTitle).toBe('张三_投标报名_证照使用申请')
    expect(form.isProjectName).toBe('否')

    form.isProject = '1'
    form.projectName = '项目A'
    await nextTick()
    expect(form.wfTitle).toBe('张三_项目A_证照使用申请')
  })

  it('拿证/还证时间互校验：清空后填者并 warning', async () => {
    useAuthStore().userInfo = makeUser()
    const { form, initForm } = runInHost(useUseLicenceForm)
    await initForm()
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    form.backTime = '2026-05-10'
    await nextTick()
    form.useTime = '2026-05-20'
    await nextTick()
    expect(form.useTime).toBe('')
    expect(warningSpy).toHaveBeenCalledWith('用证时间不能大于还证时间')

    form.useTime = '2026-05-01'
    await nextTick()
    form.backTime = '2026-04-30'
    await nextTick()
    expect(form.backTime).toBe('')
    expect(warningSpy).toHaveBeenCalledWith('还证时间不能小于用证时间')
  })

  it('详情回填（编辑态转 Date）与保存载荷', async () => {
    routeQuery.wfInstId = '10'
    useAuthStore().userInfo = makeUser()
    const { form, licences, initForm, handleSave } = runInHost(useUseLicenceForm)
    await initForm()

    expect(form.applyManName).toBe('张三')
    expect(form.isProject).toBe('0')
    expect(form.isProjectName).toBe('否')
    expect(form.applyDate).toBe('2025-05-11')
    expect(form.useTime).toBeInstanceOf(Date)
    expect(form.backTime).toBeInstanceOf(Date)
    expect(licences.value).toHaveLength(1)

    await handleSave()
    const payload = vi.mocked(licenceApi.saveLicenceUseApi).mock.calls[0][0]
    expect(typeof payload.licenceUse.useTime).toBe('number')
    expect('applyMan' in payload.licenceUse).toBe(false)
    expect('applyDate' in payload.licenceUse).toBe(false)
    expect(payload.wfBaseMsg.wfInstId).toBe('10')
    expect(payload.licences).toHaveLength(1)
  })

  it('详情回填（只读态格式化）与提交拦截：先项目后清单', async () => {
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    routeQuery.taskId = '99'
    useAuthStore().userInfo = makeUser(202)
    const { form, licences, initForm, handleSubmit } = runInHost(useUseLicenceForm)
    await initForm()

    expect(form.useTime).toBe('2025-05-11')
    expect(form.backTime).toBe('2025-05-12')

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    form.isProject = '1'
    await handleSubmit()
    expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
    expect(licenceApi.submitLicenceUseApi).not.toHaveBeenCalled()

    licences.value = []
    form.projectName = '项目A'
    await handleSubmit()
    expect(warningSpy).toHaveBeenCalledWith('请选择申请证照清单！')
    expect(licenceApi.submitLicenceUseApi).not.toHaveBeenCalled()
  })
})

describe('证照归还申请 composable (useLicenceBackForm)', () => {
  it('新建态默认标题与选单回填待归还清单', async () => {
    useAuthStore().userInfo = makeUser()
    const { form, selLicences, defWfTitle, initForm, onApplySelected } =
      runInHost(useLicenceBackForm)
    await initForm()

    expect(form.backDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(defWfTitle.value).toBe('张三_证照返还申请')

    await onApplySelected({
      wfInstId: 99,
      wfTitle: '张三_项目A_证照使用申请',
      applyManName: '张三',
      applyDate: 1746921600000,
      projectName: '项目A'
    })
    expect(form.useWfInstId).toBe(99)
    expect(form.useWfTitle).toBe('张三_项目A_证照使用申请')
    expect(defWfTitle.value).toBe('张三_项目A_证照返还申请')
    expect(selLicences.value).toHaveLength(1)
    expect(selLicences.value[0].notBackReason).toBe('0')
    expect(selLicences.value[0].remark).toBe('')
  })

  it('详情回填（申请日期取 createTime）与保存载荷（wfBaseMsg 无 wfInstId）', async () => {
    routeQuery.wfInstId = '10'
    useAuthStore().userInfo = makeUser()
    const { form, selLicences, defWfTitle, initForm, handleSave } = runInHost(useLicenceBackForm)
    await initForm()

    expect(form.applyDate).toBe('2025-05-11')
    expect(form.useWfTitle).toBe('张三_项目A_证照使用申请')
    expect(selLicences.value).toHaveLength(1)
    expect(defWfTitle.value).toBe('归还详情标题')

    await handleSave()
    const payload = vi.mocked(licenceApi.saveLicenceBackApi).mock.calls[0][0]
    expect('wfInstId' in payload.wfBaseMsg).toBe(false)
    expect(payload.wfBaseMsg.wfTitle).toBe('归还详情标题')
    expect(payload.licenceBack.useWfInstId).toBe(99)
    expect(typeof payload.licenceBack.backDate).toBe('number')
    expect('applyMan' in payload).toBe(false)
    expect('applyDate' in payload).toBe(false)
  })

  it('未归还原因编辑回写 notBackReasonName', async () => {
    useAuthStore().userInfo = makeUser()
    const { selLicences, initForm, openReasonEdit, onReasonConfirm } = runInHost(useLicenceBackForm)
    await initForm()
    selLicences.value = [{ licenceId: 1, ownerName: '张三' } as LicenceLendRow]

    openReasonEdit(0)
    onReasonConfirm({ notBackReason: '1', remark: '项目仍在使用' })
    expect(selLicences.value[0].notBackReason).toBe('1')
    expect(selLicences.value[0].notBackReasonName).toBe('仍在项目使用')
    expect(selLicences.value[0].remark).toBe('项目仍在使用')
  })
})

describe('证照转出借调注销 composable (useLicenceTransferForm)', () => {
  it('新建态默认标题、详情回填与保存载荷（wfCode）', async () => {
    useAuthStore().userInfo = makeUser()
    const { form, defWfTitle, initForm, handleSave } = runInHost(useLicenceTransferForm)
    await initForm()
    expect(defWfTitle.value).toBe('张三_证照转入、转出、借调、注销申请')

    await handleSave()
    const payload = vi.mocked(licenceApi.saveLicenceTransferApi).mock.calls[0][0]
    expect(payload.licenceTransferExtend.wfCode).toBe('LicenceTransferApply')
    expect('applyMan' in payload.licenceTransferExtend).toBe(false)
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_证照转入、转出、借调、注销申请')
    expect(payload.attaches).toEqual([])
    expect(form.importance).toBe('1')

    routeQuery.wfInstId = '12'
    const second = runInHost(useLicenceTransferForm)
    await second.initForm()
    expect(second.form.type).toBe(1)
    expect(second.form.applyDate).toBe('2025-05-11')
    expect(second.licences.value).toHaveLength(1)
    expect(second.attaches.value).toHaveLength(1)
  })

  it('提交校验：证照明细非空', async () => {
    useAuthStore().userInfo = makeUser()
    const { licences, initForm, handleSubmit, onLicenceConfirm } = runInHost(useLicenceTransferForm)
    await initForm()
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    await handleSubmit()
    expect(warningSpy).toHaveBeenCalledWith('请选择申请证照清单！')
    expect(licenceApi.submitLicenceTransferApi).not.toHaveBeenCalled()

    onLicenceConfirm([{ licenceId: 1 } as LicenceSelectRow])
    expect(licences.value).toHaveLength(1)
    // 新增行注入默认值
    expect(licences.value[0].outstandingExpenses).toBe(1)
    expect(licences.value[0].amount).toBe('')
    expect(licences.value[0].note).toBe('')

    await handleSubmit()
    expect(licenceApi.submitLicenceTransferApi).toHaveBeenCalled()
    const payload = vi.mocked(licenceApi.submitLicenceTransferApi).mock.calls[0][0]
    expect(payload.licenseList).toHaveLength(1)
  })
})

/* ------------------------------------------------------------------ */
/* 三、证照公共子组件渲染与交互（mock 接口）                            */
/* ------------------------------------------------------------------ */

describe('证照公共子组件 (S1~S5)', () => {
  it('LicenceInfoGrid：查询区、表格列、借出禁用勾选、行单击回传勾选态', async () => {
    const wrapper = track(mount(LicenceInfoGrid, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    expect(wrapper.text()).toContain('证照类型')
    expect(wrapper.text()).toContain('选择证照类型')
    expect(wrapper.text()).toContain('是否已借出')
    expect(wrapper.text()).toContain('日费用(元)')
    expect(wrapper.text()).toContain('职称等级')
    expect(wrapper.text()).toContain('可借')
    expect(wrapper.text()).toContain('已借出，点击查看流程')

    // 已借出行禁用勾选，可借行可勾选
    const checkboxes = wrapper.findAll('input[type="checkbox"]')
    expect(checkboxes).toHaveLength(2)
    expect((checkboxes[0].element as HTMLInputElement).disabled).toBe(false)
    expect((checkboxes[1].element as HTMLInputElement).disabled).toBe(true)

    await checkboxes[0].trigger('change')
    const rows = wrapper.findAll('.el-table__row')
    await rows[0].trigger('click')
    const emitted = wrapper.emitted('rowClicked')
    expect(emitted).toBeTruthy()
    expect(emitted![0][1]).toEqual([expect.objectContaining({ licenceId: 1 })])

    // 重置上报事件由父级清理证照类别
    const resetBtn = wrapper.findAll('button').find((btn) => btn.text().includes('重置'))
    await resetBtn!.trigger('click')
    expect(wrapper.emitted('reset')).toBeTruthy()
    expect(licenceManageApi.pageLicenceInfoApi).toHaveBeenCalled()
  })

  it('LicenceInfoGrid：wfInstId 非 0 时预勾选已选证照', async () => {
    const wrapper = track(
      mount(LicenceInfoGrid, {
        props: { wfInstId: 10 },
        global: { plugins: [ElementPlus] }
      })
    )
    await flushPromises()
    expect(licenceApi.getLicenceUseInfoApi).toHaveBeenCalledWith(10)
    const checkboxes = wrapper.findAll('input[type="checkbox"]')
    expect((checkboxes[0].element as HTMLInputElement).checked).toBe(true)
  })

  it('LicenceApplyGrid：单选后确定回传选中项', async () => {
    const wrapper = track(
      mount(LicenceApplyGrid, {
        props: { visible: false },
        global: { plugins: [ElementPlus] }
      })
    )
    await wrapper.setProps({ visible: true })
    await flushPromises()

    const rows = wrapper.findAll('.licence-apply-grid .el-table__row')
    expect(rows.length).toBe(1)
    expect(wrapper.find('.licence-apply-grid').text()).toContain('流程标题')

    await rows[0].trigger('click')
    const okBtn = wrapper
      .findAll('.licence-apply-grid .el-dialog__footer button')
      .find((btn) => btn.text().includes('确定'))
    await okBtn!.trigger('click')

    const emitted = wrapper.emitted('ok')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toEqual(expect.objectContaining({ wfInstId: 99 }))
  })

  it('LicenceListGrid：无选中 toast 提示，多选后回传', async () => {
    const wrapper = track(
      mount(LicenceListGrid, {
        props: { visible: false, wfInstId: 99 },
        global: { plugins: [ElementPlus] }
      })
    )
    await wrapper.setProps({ visible: true })
    await flushPromises()

    const okButton = () =>
      wrapper
        .findAll('.licence-list-grid .el-dialog__footer button')
        .find((btn) => btn.text().includes('确定'))

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await okButton()!.trigger('click')
    expect(warningSpy).toHaveBeenCalledWith('请选择证照清单！')
    expect(wrapper.emitted('ok')).toBeFalsy()

    const checkbox = wrapper.find('.licence-list-grid input[type="checkbox"]')
    await checkbox.trigger('change')
    await okButton()!.trigger('click')
    const emitted = wrapper.emitted('ok')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toHaveLength(1)
  })

  it('LicenceTypeTree：根节点全部 + 子节点单击回传', async () => {
    const wrapper = track(mount(LicenceTypeTree, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    const nodes = wrapper.findAll('.el-tree-node__content')
    expect(nodes.length).toBeGreaterThan(1)
    expect(wrapper.text()).toContain('全部')
    expect(wrapper.text()).toContain('建筑工程')
    expect(wrapper.text()).toContain('施工许可')

    await nodes[1].trigger('click')
    const emitted = wrapper.emitted('treeSel')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toEqual(expect.objectContaining({ cateName: '建筑工程' }))
  })

  it('LicenceWfInfo：按 licenceId 拉取并格式化日期', async () => {
    const wrapper = track(
      mount(LicenceWfInfo, {
        props: { licenceId: 5 },
        global: { plugins: [ElementPlus] }
      })
    )
    await flushPromises()

    expect(licenceComponentsApi.getWfByLicenceIdApi).toHaveBeenCalledWith({ licenceId: 5 })
    expect(wrapper.text()).toContain('张三_项目A_证照使用申请')
    expect(wrapper.text()).toContain('2025-05-11')
    expect(wrapper.text()).toContain('2025-05-12')
    expect(wrapper.text()).toContain('投标报名')
  })

  it('LicenceWfInfo：licenceId 为空不请求', async () => {
    track(mount(LicenceWfInfo, { global: { plugins: [ElementPlus] } }))
    await flushPromises()
    expect(licenceComponentsApi.getWfByLicenceIdApi).not.toHaveBeenCalled()
  })
})

/* ------------------------------------------------------------------ */
/* 四、三个视图挂载（mock 接口与路由）                                  */
/* ------------------------------------------------------------------ */

describe('证照三流程视图挂载', () => {
  it('UseLicenceApplyView：新建态徽标、保存/提交按钮、无打印；保存落地载荷', async () => {
    useAuthStore().userInfo = makeUser()
    const wrapper = track(mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    expect(wrapper.text()).toContain('证照使用申请单')
    expect(wrapper.find('.btn-save').exists()).toBe(true)
    expect(wrapper.find('.btn-submit').exists()).toBe(true)
    expect(wrapper.find('.action-btn-print').exists()).toBe(false)

    const vm = wrapper.vm as unknown as {
      form: LicenceUseFormData
      licences: LicenceSelectRow[]
    }
    vm.form.isProject = '0'
    vm.form.useDesc = '投标报名'
    vm.form.useTime = '2026-05-01'
    vm.form.backTime = '2026-05-10'
    vm.form.useDay = '10'
    vm.licences.push({ licenceId: 1, ownerName: '张三' } as LicenceSelectRow)
    await nextTick()

    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()
    const payload = vi.mocked(licenceApi.saveLicenceUseApi).mock.calls[0][0]
    expect(payload.licenceUse.useTime).toBe(formatToTimeStamp('2026-05-01'))
    expect(payload.licenceUse.backTime).toBe(formatToTimeStamp('2026-05-10'))
    expect(payload.licences).toHaveLength(1)

    // 提交拦截：清空用途说明触发必填校验
    vm.form.useDesc = ''
    await nextTick()
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await wrapper.find('.btn-submit').trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('用途说明不能为空')
  })

  it('UseLicenceApplyView：添加弹窗行单击后确定合并进清单（去重）', async () => {
    useAuthStore().userInfo = makeUser()
    const wrapper = track(mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    const dialogRow = () => wrapper.find('.licence-select-dialog .el-table__row')
    const dialogOkBtn = () =>
      wrapper
        .findAll('.licence-select-dialog .el-dialog__footer button')
        .find((btn) => btn.text().includes('确定'))
    const addButton = () => wrapper.findAll('button').find((btn) => btn.text().includes('添加'))

    await addButton()!.trigger('click')
    await flushPromises()
    expect(dialogRow().exists()).toBe(true)
    // 先勾选可借行，再行单击（行单击回传勾选态），最后确定
    await wrapper.find('.licence-select-dialog input[type="checkbox"]').trigger('change')
    await dialogRow().trigger('click')
    await dialogOkBtn()!.trigger('click')
    await flushPromises()

    const vm = wrapper.vm as unknown as { licences: LicenceSelectRow[] }
    expect(vm.licences).toHaveLength(1)
    // 行归一化默认值
    expect(vm.licences[0].needOriginal).toBe('1')
    expect(vm.licences[0].note).toBe('')

    // 再次打开弹窗重复选择同一行（勾选态保留）：按 licenceId 去重，清单仍为 1 行
    await addButton()!.trigger('click')
    await flushPromises()
    await dialogRow().trigger('click')
    await dialogOkBtn()!.trigger('click')
    await flushPromises()
    expect(vm.licences).toHaveLength(1)
  })

  it('UseLicenceApplyView：删除行走 confirm 并置 delId', async () => {
    useAuthStore().userInfo = makeUser()
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)
    const wrapper = track(mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    const vm = wrapper.vm as unknown as {
      licences: LicenceSelectRow[]
      delId: number
    }
    vm.licences.push({ licenceId: 7, ownerName: '李四' } as LicenceSelectRow)
    await nextTick()

    const delBtn = wrapper.findAll('button').find((btn) => btn.text().includes('删除'))
    await delBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(vm.licences).toHaveLength(0)
    expect(vm.delId).toBe(7)
  })

  it('LicenceBackApplyView：默认标题、证照申请单区、提交拦截与保存载荷', async () => {
    useAuthStore().userInfo = makeUser()
    const wrapper = track(mount(LicenceBackApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    expect(wrapper.text()).toContain('证照返还申请单')
    expect(wrapper.text()).toContain('张三_证照返还申请')
    expect(wrapper.text()).toContain('证照申请单')
    expect(wrapper.find('.action-btn-print').exists()).toBe(false)

    // 提交拦截：未选证照申请单（保存不做校验，故先验证提交路径）
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await wrapper.find('.btn-submit').trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请选择证照申请单！')
    expect(licenceApi.submitLicenceBackApi).not.toHaveBeenCalled()

    // 保存不做表单校验（旧校验被注释）
    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()
    const payload = vi.mocked(licenceApi.saveLicenceBackApi).mock.calls[0][0]
    expect('wfInstId' in payload.wfBaseMsg).toBe(false)
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_证照返还申请')
    expect(payload.licenceBack.remark).toBe('')
  })

  it('LicenceTransferApplyView：打印按钮启用、保存注入 wfCode、提交拦截清单非空', async () => {
    useAuthStore().userInfo = makeUser()
    const wrapper = track(mount(LicenceTransferApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    expect(wrapper.text()).toContain('证照转出、借调、注销申请')
    expect(wrapper.text()).toContain('张三_证照转入、转出、借调、注销申请')
    expect(wrapper.text()).toContain('办理类型')
    // 旧页面打印按钮启用
    expect(wrapper.find('.action-btn-print').exists()).toBe(true)

    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()
    const payload = vi.mocked(licenceApi.saveLicenceTransferApi).mock.calls[0][0]
    expect(payload.licenceTransferExtend.wfCode).toBe('LicenceTransferApply')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_证照转入、转出、借调、注销申请')

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await wrapper.find('.btn-submit').trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请选择申请证照清单！')
    expect(licenceApi.submitLicenceTransferApi).not.toHaveBeenCalled()
  })

  it('三个视图：详情态（wfInstId）走 info 接口回填', async () => {
    // 审批办理态（只读）：当前用户为处理人，isFormEdit 为 false
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '101'
    useAuthStore().userInfo = makeUser()
    const useView = track(mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } }))
    const backView = track(mount(LicenceBackApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    expect(licenceApi.getLicenceUseInfoApi).toHaveBeenCalledWith('10')
    expect(licenceApi.getLicenceBackInfoApi).toHaveBeenCalledWith('10')
    // 只读态流程标题取详情 wfTitle（不触发编辑态标题重算）
    expect(useView.text()).toContain('详情流程标题')
    expect(backView.text()).toContain('归还详情标题')
    // 只读态日期格式化展示
    expect(useView.text()).toContain('2025-05-11')
  })

  it('路由白名单与跨单切换防回归：9 条 admin-seal-licence 路由均配齐 skipMenuAuth: true，且切换 wfInstId 完整重置清单与字段', async () => {
    expect(flowAdminSealLicenceRoutes).toHaveLength(9)
    for (const r of flowAdminSealLicenceRoutes) {
      expect(r.meta?.skipMenuAuth, String(r.path)).toBe(true)
    }

    routeQuery.wfInstId = '10'
    useAuthStore().userInfo = makeUser()
    const wrapper = track(mount(UseLicenceApplyView, { global: { plugins: [ElementPlus] } }))
    await flushPromises()

    const vm = wrapper.vm as unknown as {
      form: LicenceUseFormData
      licences: LicenceSelectRow[]
    }
    expect(vm.form.useDesc).toBe('投标报名')
    expect(vm.form.useDay).toBe('10')
    expect(vm.licences).toHaveLength(1)

    // 切换到无 useDay、无证照明细的第 2 张单
    vi.spyOn(licenceApi, 'getLicenceUseInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: 11,
        wfId: 1,
        wfTitle: '第二张证照单',
        importance: '1'
      },
      licenceUse: {
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        isProject: '0',
        useDesc: '日常年审',
        useTime: 1746921600000,
        backTime: 1747008000000
      },
      licences: []
    })
    routeQuery.wfInstId = '11'
    await flushPromises()

    expect(vm.form.useDesc).toBe('日常年审')
    expect(vm.form.useDay).toBe('')
    expect(vm.licences).toEqual([])
  })
})
