import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import StaffEntryApplyView from '@/modules/flow/hr-staff/views/StaffEntryApplyView.vue'
import StaffContractSignApplyView from '@/modules/flow/hr-staff/views/StaffContractSignApplyView.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useAuthStore } from '@/stores/auth'
import * as hrStaffApi from '@/api/flow/hr-staff'
import * as signatureApi from '@/api/signature'
import * as fileApi from '@/api/file'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import * as instApi from '@/api/flow/inst'
import type { StaffEntrySavePayload } from '@/api/flow/hr-staff/staff-entry'
import type { StaffContractSignSavePayload } from '@/api/flow/hr-staff/staff-contract-sign'
import type { HrStaffContractRow } from '@/modules/flow/hr-staff/types'
import { HR_STAFF_STAFF_ENTRY_SEX_OPTIONS } from '@/modules/flow/hr-staff/types'
import {
  buildContractFileSealList,
  buildStaffContractSignSavePayload,
  buildStaffContractSignWfTitle,
  buildStaffEntrySavePayload,
  buildStaffEntryWfTitle,
  canShowSignFlowDetail,
  createEmptyContractRow,
  deriveBirthInfoFromIdCard,
  getContractTypeName,
  mapDetailContractRows,
  mergeDetailIntoForm,
  validateContractRows,
  validateSignByStaffId,
  validateStaffEntryFields
} from '@/modules/flow/hr-staff/components/entry-contract-sign/entryContractSignPure'

/** 视图实例代理（script setup 暴露的 setup 绑定子集） */
interface EntryVm {
  form: Record<string, unknown>
  contractInfos: HrStaffContractRow[]
  stateList: Array<{ stateId: number | string; stateName?: string }>
  dutyList: Array<{ postId: number | string; shortName?: string }>
  postList: Array<{ stationId: number | string; shortName?: string }>
  settingEnableStatus: boolean
  signedAttachs: Array<{ fileId: number | string; fileName?: string }>
  postChange: (postId: number | string) => Promise<void>
  onToggleSign: (rowIndex: number, attachIndex: number, status: boolean) => void
}

interface SignVm {
  form: Record<string, unknown>
  contractInfos: HrStaffContractRow[]
  settingEnableStatus: boolean
  signFlowDialogVisible: boolean
  canShowSignFlow: boolean
}

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

afterEach(() => {
  // 清理全局桩（window.open 等），避免跨用例残留
  vi.unstubAllGlobals()
})

/** 构造一份通过全部必填校验的员工入职表单 */
function createFilledEntryForm(): Record<string, unknown> {
  return {
    staffId: '',
    importance: '1',
    nextStaffId: '',
    wfTitle: '',
    wfId: '1',
    wfInstId: '',
    applyManName: '张三',
    applyMan: '101',
    createOrgName: '技术部',
    applyDate: '2026-01-01',
    staffState: 5,
    staffName: '李四',
    sex: 1,
    orgId: 3,
    orgName: '技术部',
    superior: '王五',
    superiorId: 7,
    postId: 11,
    stationId: 21,
    company: '甲公司',
    project: '项目一',
    jobLevel: 0,
    officeDate: '2026-01-01',
    birthday: '1990-01-01',
    birthdayMonth: 1,
    age: 36,
    mobile: '13800138000',
    email: 'lisi@example.com',
    emergency: '张三',
    emergencyPhone: '13900139000',
    province: '福建省',
    county: '福州市',
    idCard: '110101199001011234',
    address: '某路1号'
  }
}

/** 构造一行完整的合同/协议行（含附件与签章） */
function createFilledContractRow(): HrStaffContractRow {
  return {
    startDate: '2026-01-01',
    endDate: '2027-01-01',
    contractType: 1,
    remark: '首签',
    attachs: [
      {
        fileId: 901,
        fileName: '劳动合同.pdf',
        disableSignStatus: false,
        positioned: 1,
        sealPositionUrl: '',
        sealList: [{ seqId: 9, sealName: '公章' }]
      }
    ]
  }
}

describe('员工入职 + 员工合同签署：纯函数（校验链 / 载荷组装 / 名称映射）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('validateStaffEntryFields：按旧 data 顺序逐个拦截必填，格式不符回落同一文案', () => {
    // ① 空表单 → 首个失败字段为员工状态
    expect(validateStaffEntryFields({})).toEqual({
      valid: false,
      message: '入职员工状态不能为空'
    })

    // ② 按旧 data 插入序逐项补齐，每步的拦截文案即下一必填项
    const form: Record<string, unknown> = {}
    const requiredSteps: Array<{ key: string; value: unknown; message: string }> = [
      { key: 'staffState', value: 5, message: '入职员工状态不能为空' },
      { key: 'staffName', value: '李四', message: '入职员工姓名不能为空' },
      { key: 'sex', value: 1, message: '入职员工性别不能为空' },
      { key: 'orgId', value: 3, message: '入职员工机构不能为空' },
      { key: 'superiorId', value: 7, message: '入职员工上级不能为空' },
      { key: 'postId', value: 11, message: '入职员工职务不能为空' },
      { key: 'stationId', value: 21, message: '入职员工岗位不能为空' },
      { key: 'company', value: '甲公司', message: '入职员工所在公司不能为空' },
      { key: 'project', value: '项目一', message: '入职员工所在项目不能为空' },
      // jobLevel 传 0（基层员工）：旧 isEmpty 口径下 0 视为非空
      { key: 'jobLevel', value: 0, message: '入职员工员工职级不能为空' },
      { key: 'officeDate', value: '2026-01-01', message: '入职员工入职日期不能为空' },
      { key: 'birthday', value: '1990-01-01', message: '入职员工出生日期不能为空' },
      { key: 'mobile', value: '13800138000', message: '入职员工移动电话必须有效' },
      { key: 'email', value: 'lisi@example.com', message: '入职员工个人邮箱必须有效' },
      { key: 'emergency', value: '张三', message: '入职员工紧急联系人不能为空' },
      { key: 'emergencyPhone', value: '13900139000', message: '入职员工紧急联系人电话必须有效' },
      { key: 'province', value: '福建省', message: '入职员工户籍省份不能为空' },
      { key: 'county', value: '福州市', message: '入职员工户籍县市不能为空' },
      { key: 'idCard', value: '110101199001011234', message: '入职员工身份证号必须有效' },
      { key: 'address', value: '某路1号', message: '入职员工现居地不能为空' }
    ]
    for (const step of requiredSteps) {
      expect(validateStaffEntryFields(form).message).toBe(step.message)
      form[step.key] = step.value
    }
    expect(validateStaffEntryFields(form).valid).toBe(true)

    // ③ 格式不符：手机/邮箱/身份证均回落该字段 ruleTexts
    expect(validateStaffEntryFields({ ...form, mobile: '123' }).message).toBe(
      '入职员工移动电话必须有效'
    )
    expect(validateStaffEntryFields({ ...form, email: 'not-an-email' }).message).toBe(
      '入职员工个人邮箱必须有效'
    )
    expect(validateStaffEntryFields({ ...form, idCard: '12345' }).message).toBe(
      '入职员工身份证号必须有效'
    )
  })

  it('validateContractRows：合同行非空一条仅入职有，其余五种拦截文案逐条复刻', () => {
    // ① 合同行为空（仅入职表单 requireNonEmptyRows）
    expect(validateContractRows([], { requireNonEmptyRows: true })).toEqual({
      valid: false,
      message: '请填写员工入职所需签署合同/协议信息'
    })
    // 合同签署初始恒有一行：无此条，空数组直接通过
    expect(validateContractRows([]).valid).toBe(true)

    const base = createEmptyContractRow()
    // ② 起始时间为空
    expect(validateContractRows([{ ...base }]).message).toBe('请填写合同/协议生效起始时间')
    // ③ 结束时间为空
    expect(validateContractRows([{ ...base, startDate: '2026-01-01' }]).message).toBe(
      '请填写合同/协议生效结束时间'
    )
    // ④ 合同类别为空
    expect(
      validateContractRows([{ ...base, startDate: '2026-01-01', endDate: '2027-01-01' }]).message
    ).toBe('请选择所签署合同/协议类别')
    // ⑤ 附件为空
    expect(
      validateContractRows([
        { ...base, startDate: '2026-01-01', endDate: '2027-01-01', contractType: 1 }
      ]).message
    ).toBe('请上传待签署合同/协议附件')
    // ⑥ 附件未选签章且未设为无需签章
    const noSealRow: HrStaffContractRow = {
      ...base,
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      contractType: 1,
      attachs: [{ fileId: 901, fileName: '劳动合同.pdf', disableSignStatus: false }]
    }
    expect(validateContractRows([noSealRow]).message).toBe(
      '请选择待签署合同/协议附件所需签章，或将其设置为无需签章'
    )
    // 已选签章 → 通过
    expect(validateContractRows([createFilledContractRow()]).valid).toBe(true)
    // 设为无需签章 → 通过
    const noSignRow: HrStaffContractRow = {
      ...noSealRow,
      attachs: [{ fileId: 901, fileName: '劳动合同.pdf', disableSignStatus: true }]
    }
    expect(validateContractRows([noSignRow]).valid).toBe(true)
  })

  it('buildContractFileSealList：签章启用时输出 fileId+sealIdList，未启用恒为空数组', () => {
    const row = createFilledContractRow()
    const attachs = row.attachs ?? []
    expect(buildContractFileSealList(attachs, true)).toEqual([{ fileId: 901, sealIdList: [9] }])
    expect(buildContractFileSealList(attachs, false)).toEqual([])
  })

  it('buildStaffEntrySavePayload：四键载荷、wfCode 与毫秒时间戳', () => {
    const form = createFilledEntryForm()
    const payload = buildStaffEntrySavePayload({
      form,
      rows: [createFilledContractRow()],
      settingEnableStatus: true,
      wfTitle: '技术部_路基岗_李四 _入职流程表_申请人：张三'
    })

    expect(Object.keys(payload).sort()).toEqual([
      'staffBaseExtend',
      'staffContractList',
      'staffEntryApplyExtend',
      'wfBaseMsg'
    ])
    expect(payload.staffEntryApplyExtend.wfCode).toBe('staffEntryApply')
    expect(payload.wfBaseMsg.wfTitle).toBe('技术部_路基岗_李四 _入职流程表_申请人：张三')
    // applyDate 被删除，officeDate/birthday 转毫秒时间戳
    expect('applyDate' in payload.staffBaseExtend).toBe(false)
    expect(payload.staffBaseExtend.officeDate).toBe(new Date('2026-01-01').getTime())
    expect(payload.staffBaseExtend.birthday).toBe(new Date('1990-01-01').getTime())
    // 合同行：起止时间转时间戳 + 附件清单 + 用印清单
    const row = payload.staffContractList[0]
    expect(row.startDate).toBe(new Date('2026-01-01').getTime())
    expect(row.endDate).toBe(new Date('2027-01-01').getTime())
    expect(row.staffContractAttachList).toHaveLength(1)
    expect(row.fileSealList).toEqual([{ fileId: 901, sealIdList: [9] }])
  })

  it('buildStaffContractSignSavePayload：键名为 staffContractDtoList 与 staffContractSignApply', () => {
    const payload = buildStaffContractSignSavePayload({
      form: {
        importance: '1',
        nextStaffId: '',
        wfTitle: '',
        wfId: '2',
        wfInstId: '',
        applyManName: '张三',
        applyMan: '101',
        createOrgName: '技术部',
        applyDate: '2026-01-01',
        signByStaffName: '赵六',
        signByStaffId: 55,
        orgName: '工程部',
        stationName: '安全员',
        remark: '备注'
      },
      rows: [createFilledContractRow()],
      settingEnableStatus: false,
      wfTitle: '工程部_安全员_赵六 _员工合同签署_申请人：张三'
    })

    expect(Object.keys(payload).sort()).toEqual([
      'staffContractDtoList',
      'staffContractSignApply',
      'wfBaseMsg'
    ])
    // 严禁与入职的 staffContractList 统一
    expect('staffContractList' in payload).toBe(false)
    expect(payload.staffContractSignApply.wfCode).toBe('staffContractSignApply')
    expect(payload.staffContractSignApply.signByStaffId).toBe(55)
    expect('applyDate' in payload.staffContractSignApply).toBe(false)
    // 签章未启用 → fileSealList 恒为空数组
    expect(payload.staffContractDtoList[0].fileSealList).toEqual([])
  })

  it('名称映射与标题组装', () => {
    expect(getContractTypeName(1)).toBe('劳动合同')
    expect(getContractTypeName(10)).toBe('其他合同')
    expect(getContractTypeName(999)).toBe('')

    expect(
      buildStaffEntryWfTitle({
        orgName: '技术部',
        stationName: '路基岗',
        staffName: '李四',
        applyManName: '张三'
      })
    ).toBe('技术部_路基岗_李四 _入职流程表_申请人：张三')
    expect(
      buildStaffEntryWfTitle({ orgName: '', stationName: '', staffName: '', applyManName: '张三' })
    ).toBe('入职流程表_申请人：张三')
    expect(
      buildStaffContractSignWfTitle({
        orgName: '工程部',
        stationName: '安全员',
        signByStaffName: '赵六',
        applyManName: '张三'
      })
    ).toBe('工程部_安全员_赵六 _员工合同签署_申请人：张三')
    expect(
      buildStaffContractSignWfTitle({
        orgName: '',
        stationName: '',
        signByStaffName: '',
        applyManName: '张三'
      })
    ).toBe('员工合同签署_申请人：张三')
  })

  it('canShowSignFlowDetail：已归档且当前用户为申请人才展示签章入口', () => {
    expect(canShowSignFlowDetail(false, 101, 101)).toBe(false)
    expect(canShowSignFlowDetail(true, 101, 101)).toBe(true)
    expect(canShowSignFlowDetail(true, 102, 101)).toBe(false)
    expect(canShowSignFlowDetail(true, 101, '')).toBe(false)
  })

  it('validateSignByStaffId：待签署员工必填', () => {
    expect(validateSignByStaffId({})).toEqual({ valid: false, message: '待签署员工必选' })
    expect(validateSignByStaffId({ signByStaffId: 55 }).valid).toBe(true)
  })

  it('身份证反推生日与年龄', () => {
    const info = deriveBirthInfoFromIdCard('110101199001011234')
    expect(info.birthday).toBe('1990-01-01')
    expect(info.birthdayMonth).toBe(1)
    expect(typeof info.age).toBe('number')
    // 非 18 位或非法日期 → 全部清空
    expect(deriveBirthInfoFromIdCard('11010119900101123')).toEqual({
      birthday: '',
      birthdayMonth: '',
      age: ''
    })
    expect(deriveBirthInfoFromIdCard('110101199013011234').birthday).toBe('')
  })

  it('详情映射：合同行日期规范化与附件五字段', () => {
    const rows = mapDetailContractRows([
      {
        startDate: new Date('2026-01-01').getTime(),
        endDate: new Date('2027-01-01').getTime(),
        contractType: 1,
        remark: '首签',
        staffContractAttachList: [
          {
            fileId: 902,
            fileName: '劳动合同.pdf',
            positioned: 1,
            sealPositionUrl: '',
            sealList: [{ seqId: 9, sealName: '公章' }]
          }
        ]
      }
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0].startDate).toBe('2026-01-01')
    expect(rows[0].endDate).toBe('2027-01-01')
    expect(rows[0].attachs?.[0]).toEqual({
      fileId: 902,
      fileName: '劳动合同.pdf',
      positioned: 1,
      sealPositionUrl: '',
      sealList: [{ seqId: 9, sealName: '公章' }]
    })
    // 空列表归一
    expect(mapDetailContractRows(null)).toEqual([])
  })

  it('契约锁定：入职性别选项为男0/女1/保密2，载荷 sex 原样透传不转换', () => {
    // 旧 StaffEntryApply.vue:669-678 sexOptions 逐字锁定（主 Agent 修正共享地基后的口径）
    expect(HR_STAFF_STAFF_ENTRY_SEX_OPTIONS).toEqual([
      { label: '男', value: 0 },
      { label: '女', value: 1 },
      { label: '保密', value: 2 }
    ])
    // 提交载荷的 sex 取值即所选选项 value，严禁转换为其他口径
    for (const option of HR_STAFF_STAFF_ENTRY_SEX_OPTIONS) {
      const payload = buildStaffEntrySavePayload({
        form: { ...createFilledEntryForm(), sex: option.value },
        rows: [createFilledContractRow()],
        settingEnableStatus: true,
        wfTitle: 'x'
      })
      expect(payload.staffBaseExtend.sex).toBe(option.value)
    }
  })

  it('mergeDetailIntoForm：仅合入表单已有键', () => {
    const form: Record<string, unknown> = { wfTitle: '', staffName: '' }
    mergeDetailIntoForm(form, { wfTitle: '标题', notRegistered: 1 }, null)
    expect(form).toEqual({ wfTitle: '标题', staffName: '' })
  })
})

describe('员工入职流程视图组件 (StaffEntryApplyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.stubGlobal('open', vi.fn())
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 3,
      orgName: '技术部',
      staffId: 1001,
      entId: 1,
      userType: 3
    }

    vi.spyOn(hrStaffApi, 'pageStaffStateApi').mockResolvedValue({
      list: [
        { stateId: 5, stateName: '试用' },
        { stateId: 6, stateName: '正式' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10000,
      pages: 1
    })
    vi.spyOn(hrStaffApi, 'pagePostApi').mockResolvedValue({
      list: [
        { postId: 11, shortName: '工程师' },
        { postId: 12, shortName: '经理' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 100000,
      pages: 1
    })
    vi.spyOn(hrStaffApi, 'pageStationApi').mockResolvedValue({
      list: [
        { stationId: 21, shortName: '路基岗', postId: 11 },
        { stationId: 22, shortName: '桥梁岗', postId: 11 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 100000,
      pages: 1
    })
    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
    // 旧 StaffEntryApply.vue:1233 响应体即 wfInstId 本身（裸值）
    vi.spyOn(hrStaffApi, 'saveStaffEntryApi').mockResolvedValue(777)
    vi.spyOn(hrStaffApi, 'submitStaffEntryApi').mockResolvedValue(777)
    vi.spyOn(hrStaffApi, 'getStaffEntryInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: 888,
        wfId: 1,
        wfTitle: '技术部_路基岗_李四 _入职流程表_申请人：张三',
        importance: '1',
        applyMan: 101
      },
      staffBaseExtend: {
        applyMan: 101,
        applyManName: '张三',
        createOrgName: '技术部',
        staffState: 5,
        staffName: '李四',
        sex: 1,
        orgId: 3,
        orgName: '技术部',
        superiorId: 7,
        superior: '王五',
        postId: 11,
        stationId: 21,
        company: '甲公司',
        project: '项目一',
        jobLevel: 0,
        officeDate: new Date('2026-01-01').getTime(),
        birthday: new Date('1990-01-01').getTime(),
        mobile: '13800138000',
        email: 'lisi@example.com',
        emergency: '张三',
        emergencyPhone: '13900139000',
        province: '福建省',
        county: '福州市',
        idCard: '110101199001011234',
        address: '某路1号'
      },
      staffEntryApplyExtend: { wfCode: 'staffEntryApply', finishState: 1 },
      staffContractList: [
        {
          startDate: new Date('2026-01-01').getTime(),
          endDate: new Date('2027-01-01').getTime(),
          contractType: 1,
          remark: '首签',
          staffContractAttachList: [
            {
              fileId: 902,
              fileName: '劳动合同.pdf',
              positioned: 1,
              sealPositionUrl: '',
              sealList: [{ seqId: 9, sealName: '公章' }]
            }
          ]
        }
      ],
      onlineSealAttachInfos: [{ fileId: 950, fileName: '已签章合同.pdf' }]
    })
    vi.spyOn(signatureApi, 'pageSealSettingApi').mockResolvedValue({
      list: [
        {
          seqId: 9,
          sealCode: 'S001',
          sealName: '公章',
          sealType: 101,
          relevanceEntity: 1,
          relevanceEntityName: '甲公司',
          createManName: '张三',
          state: 1
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([
      { fileId: 901, fileName: '劳动合同.pdf' }
    ])
    vi.spyOn(fileApi, 'getFileNameApi').mockResolvedValue('劳动合同.pdf')
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({})
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({})
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({})
  })

  it('新建态：员工状态/职务/岗位下拉加载，展示填写中徽标与保存/提交按钮', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    // 三个下拉分页接口按旧参数恒传调用
    expect(hrStaffApi.pageStaffStateApi).toHaveBeenCalledWith({
      entId: '',
      state: 1,
      deleteMark: 0,
      stateName: '',
      pageNo: 1,
      pageSize: 10000
    })
    expect(hrStaffApi.pagePostApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 100000,
      deleteMark: 0
    })
    expect(hrStaffApi.pageStationApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 100000,
      deleteMark: 0
    })

    const vm = wrapper.vm as unknown as EntryVm
    expect(vm.stateList).toHaveLength(2)
    expect(vm.dutyList).toHaveLength(2)
    expect(vm.postList).toHaveLength(2)

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')
    expect(actionText).not.toContain('回退')
    expect(actionText).not.toContain('撤回')

    // 表单标签渲染
    expect(wrapper.text()).toContain('员工状态')
    expect(wrapper.text()).toContain('入职签署合同/协议')
  })

  it('职务联动：postChange 后以 postId 再次请求岗位分页', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    await vm.postChange(12)
    await flushPromises()

    expect(hrStaffApi.pageStationApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 100000,
      deleteMark: 0,
      postId: 12
    })
    // 旧行为：不清空已选岗位
    expect(vm.form.postId).toBe(12)
  })

  it('用印开关：无需盖章清空 sealList，需要盖章仅复位开关', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    vm.contractInfos[0].attachs?.push({
      fileId: 901,
      fileName: '劳动合同.pdf',
      disableSignStatus: false,
      sealList: [{ seqId: 9, sealName: '公章' }]
    })

    vm.onToggleSign(0, 0, true)
    expect(vm.contractInfos[0].attachs?.[0].sealList).toEqual([])
    expect(vm.contractInfos[0].attachs?.[0].disableSignStatus).toBe(true)

    vm.onToggleSign(0, 0, false)
    expect(vm.contractInfos[0].attachs?.[0].disableSignStatus).toBe(false)
    // 恢复需要盖章不清空已（被清空的）签章列表
    expect(vm.contractInfos[0].attachs?.[0].sealList).toEqual([])
  })

  it('保存：载荷含四键、wfCode 与毫秒时间戳', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    Object.assign(vm.form, createFilledEntryForm())
    vm.contractInfos.splice(0, 1, createFilledContractRow())
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.saveStaffEntryApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.saveStaffEntryApi).mock
      .calls[0][0] as StaffEntrySavePayload
    expect(Object.keys(payload).sort()).toEqual([
      'staffBaseExtend',
      'staffContractList',
      'staffEntryApplyExtend',
      'wfBaseMsg'
    ])
    expect(payload.staffEntryApplyExtend.wfCode).toBe('staffEntryApply')
    expect(payload.wfBaseMsg.wfTitle).toContain('入职流程表')
    expect(payload.staffBaseExtend.officeDate).toBe(new Date('2026-01-01').getTime())
    expect(payload.staffBaseExtend.birthday).toBe(new Date('1990-01-01').getTime())
    expect(payload.staffContractList[0].staffContractAttachList).toHaveLength(1)
    expect(payload.staffContractList[0].fileSealList).toEqual([{ fileId: 901, sealIdList: [9] }])
  })

  it('契约锁定：性别字段使用旧口径三项，选中保密(2)后载荷 sex 仍为 2', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    // 视图字段 schema 中的性别选项与旧源码逐字一致
    const sexField = wrapper
      .findAllComponents(FlowFieldGrid)
      .flatMap((grid) => grid.props('fields') as FlowFieldSchema[])
      .find((field) => field.key === 'sex')
    expect(sexField?.options).toEqual([
      { label: '男', value: 0 },
      { label: '女', value: 1 },
      { label: '保密', value: 2 }
    ])

    // 选中「保密」(2) 保存：载荷 sex 不得被转换为 0/1 口径
    Object.assign(vm.form, createFilledEntryForm(), { sex: 2 })
    vm.contractInfos.splice(0, 1, createFilledContractRow())
    await flushPromises()
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    const payload = vi.mocked(hrStaffApi.saveStaffEntryApi).mock
      .calls[0][0] as StaffEntrySavePayload
    expect(payload.staffBaseExtend.sex).toBe(2)
  })

  it('校验链：空表单先拦员工状态，合同附件缺失再拦附件上传', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))

    // ① 表单必填校验（首个失败字段）
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('入职员工状态不能为空')
    expect(hrStaffApi.saveStaffEntryApi).not.toHaveBeenCalled()

    // ② 表单补齐后拦合同行：日期与类别已填、附件为空
    Object.assign(vm.form, createFilledEntryForm())
    vm.contractInfos.splice(0, 1, {
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      contractType: 1,
      remark: '',
      attachs: []
    })
    await flushPromises()
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请上传待签署合同/协议附件')
  })

  it('详情态：三段合入 + 合同行回显 + 已签章附件区（签章启用时展示）', async () => {
    routeQuery.wfInstId = '888'
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    expect(vm.form.staffName).toBe('李四')
    expect(vm.form.officeDate).toBe('2026-01-01')
    expect(vm.form.birthday).toBe('1990-01-01')
    expect(vm.contractInfos).toHaveLength(1)
    expect(vm.contractInfos[0].startDate).toBe('2026-01-01')
    expect(vm.contractInfos[0].attachs?.[0].sealList).toEqual([{ seqId: 9, sealName: '公章' }])

    expect(wrapper.text()).toContain('已签章附件')
    expect(wrapper.text()).toContain('已签章合同.pdf')
    expect(wrapper.text()).toContain('已完成线上签章')
    expect(wrapper.text()).toMatch(/用印：【\s*公章\s*】/)

    // 签章未启用时已签章附件区整体隐藏
    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
    const wrapper2 = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper2.text()).not.toContain('已签章附件')
  })

  it('提交：checkManTask 无需选人时直接调提交接口', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as EntryVm

    Object.assign(vm.form, createFilledEntryForm())
    vm.contractInfos.splice(0, 1, createFilledContractRow())
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(hrStaffApi.submitStaffEntryApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.submitStaffEntryApi).mock
      .calls[0][0] as StaffEntrySavePayload
    expect(payload.staffEntryApplyExtend.wfCode).toBe('staffEntryApply')
  })
})

describe('员工合同签署流程视图组件 (StaffContractSignApplyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.stubGlobal('open', vi.fn())
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 3,
      orgName: '技术部',
      staffId: 1001,
      entId: 1,
      userType: 3
    }

    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
    // 旧 StaffContractSignApply.vue:681 响应体即 wfInstId 本身（裸值）
    vi.spyOn(hrStaffApi, 'saveStaffContractSignApi').mockResolvedValue(999)
    vi.spyOn(hrStaffApi, 'submitStaffContractSignApi').mockResolvedValue(999)
    vi.spyOn(hrStaffApi, 'getSignFlowDetailByFileIdApi').mockResolvedValue({
      signFlowTitle: '李四_员工合同签署',
      signFlowStatus: 2,
      signFlowDescription: '签署中',
      signFlowStartTimeStr: '2026-01-01 09:00:00',
      signers: [
        {
          signOrder: 1,
          psnName: '王五',
          accountMobile: '13800000000',
          orgName: '甲公司',
          signStatusDesc: '已签署',
          statusUpdateTimeStr: '2026-01-02 10:00:00'
        }
      ]
    })
    vi.spyOn(hrStaffApi, 'getSignFlowDetailByWfInstIdApi').mockResolvedValue({
      signFlowTitle: '表单级签章详情',
      signers: [
        {
          signOrder: 1,
          psnName: '赵六',
          accountMobile: '13900000000',
          orgName: '甲公司',
          signStatusDesc: '待签署',
          statusUpdateTimeStr: ''
        }
      ]
    })
    vi.spyOn(hrStaffApi, 'getStaffContractSignInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: 888,
        wfId: 2,
        wfTitle: '工程部_安全员_赵六 _员工合同签署_申请人：张三',
        importance: '1',
        applyMan: 101
      },
      staffContractSignApply: {
        applyMan: 101,
        applyManName: '张三',
        createOrgName: '技术部',
        signByStaffId: 55,
        signByStaffName: '赵六',
        orgName: '工程部',
        stationName: '安全员',
        remark: '续签',
        wfCode: 'staffContractSignApply'
      },
      staffContractDtoList: [
        {
          startDate: new Date('2026-01-01').getTime(),
          endDate: new Date('2027-01-01').getTime(),
          contractType: 1,
          remark: '首签',
          staffContractAttachList: [
            {
              fileId: 902,
              fileName: '劳动合同.pdf',
              positioned: 1,
              sealPositionUrl: '',
              sealList: [{ seqId: 9, sealName: '公章' }]
            }
          ]
        }
      ],
      onlineSealAttachInfos: [{ fileId: 951, fileName: '已签章合同.pdf' }]
    })
    vi.spyOn(signatureApi, 'pageSealSettingApi').mockResolvedValue({
      list: [{ seqId: 9, sealName: '公章', sealType: 101, state: 1 }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([
      { fileId: 901, fileName: '劳动合同.pdf' }
    ])
    vi.spyOn(fileApi, 'getFileNameApi').mockResolvedValue('劳动合同.pdf')
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  })

  it('保存：载荷含 staffContractDtoList 与 staffContractSignApply.wfCode', async () => {
    const wrapper = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as SignVm

    Object.assign(vm.form, {
      signByStaffId: 55,
      signByStaffName: '赵六',
      orgName: '工程部',
      stationName: '安全员'
    })
    vm.contractInfos.splice(0, 1, createFilledContractRow())
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.saveStaffContractSignApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.saveStaffContractSignApi).mock
      .calls[0]?.[0] as StaffContractSignSavePayload
    expect('staffContractList' in payload).toBe(false)
    expect(payload.staffContractDtoList).toHaveLength(1)
    expect(payload.staffContractSignApply.wfCode).toBe('staffContractSignApply')
    expect(payload.staffContractSignApply.signByStaffId).toBe(55)
    expect(payload.staffContractDtoList[0].staffContractAttachList).toHaveLength(1)
  })

  it('校验链：待签署员工必选 + 合同行五种拦截（无合同行非空一条）', async () => {
    const wrapper = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as SignVm
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))

    // ① 待签署员工必选
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('待签署员工必选')

    // ② 起始时间
    vm.form.signByStaffId = 55
    await flushPromises()
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请填写合同/协议生效起始时间')
  })

  it('签章详情：表单级与附件级入口均按 wfInstId/fileId 查询并渲染签署人', async () => {
    routeQuery.wfInstId = '888'
    routeQuery.isH = '1'
    const wrapper = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 表单级入口（canShowSignFlow：已归档 + 申请人本人；弹窗默认 append-to-body 挂载于 body）
    const formLevelBtn = wrapper.findAll('button').find((b) => b.text().includes('查看签章详情'))
    expect(formLevelBtn).toBeDefined()
    await formLevelBtn!.trigger('click')
    await flushPromises()
    expect(hrStaffApi.getSignFlowDetailByWfInstIdApi).toHaveBeenCalledWith(888)
    expect(document.body.textContent).toContain('赵六')

    // 附件级入口
    const rowLevelBtn = wrapper.findAll('button').find((b) => b.text().includes('查看签章进度'))
    expect(rowLevelBtn).toBeDefined()
    await rowLevelBtn!.trigger('click')
    await flushPromises()
    expect(hrStaffApi.getSignFlowDetailByFileIdApi).toHaveBeenCalledWith(902)
    expect(document.body.textContent).toContain('王五')
    wrapper.unmount()
  })

  it('签章入口门禁：非归档态或非申请人时不展示查看签章入口', async () => {
    // 未归档（新建态）：不展示
    const wrapperNew = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapperNew.text()).not.toContain('查看签章详情')
    expect(wrapperNew.text()).not.toContain('查看签章进度')
    const vmNew = wrapperNew.vm as unknown as SignVm
    expect(vmNew.canShowSignFlow).toBe(false)

    // 已归档但申请人非当前用户：不展示
    routeQuery.wfInstId = '888'
    routeQuery.isH = '1'
    vi.spyOn(hrStaffApi, 'getStaffContractSignInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfId: 2, applyMan: 999 },
      staffContractSignApply: { applyMan: 999, signByStaffId: 55, signByStaffName: '赵六' },
      staffContractDtoList: []
    })
    const wrapperOther = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapperOther.text()).not.toContain('查看签章详情')
    expect(wrapperOther.text()).not.toContain('查看签章进度')
  })

  it('详情态：签署对象回填、合同行回显与已签章附件区', async () => {
    routeQuery.wfInstId = '888'
    const wrapper = mount(StaffContractSignApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as SignVm

    expect(vm.form.signByStaffName).toBe('赵六')
    expect(vm.form.orgName).toBe('工程部')
    expect(vm.form.stationName).toBe('安全员')
    expect(vm.contractInfos).toHaveLength(1)
    expect(vm.contractInfos[0].contractType).toBe(1)
    expect(wrapper.text()).toContain('已签章附件')
    expect(wrapper.text()).toContain('已签章合同.pdf')
  })
})
