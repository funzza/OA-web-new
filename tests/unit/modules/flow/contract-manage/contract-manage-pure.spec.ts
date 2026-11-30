import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import {
  getContractCachetNewInfoApi,
  getContractChangeInfoApi,
  getContractOriginalFilesApi,
  getContractSignFlowDetailByFileIdApi,
  getContractSignFlowDetailByWfInstIdApi,
  getContractSignedFilesApi,
  getProjectContractStatsApi,
  listProjectContractsForChangeApi,
  saveContractCachetNewApi,
  saveContractChangeApi,
  submitContractCachetNewApi,
  submitContractChangeApi
} from '@/api/flow/contract-manage'
import {
  buildContractCachetNewTitle,
  buildContractChangeTitle,
  buildContractStatsSummary,
  calculateBidPricePercentage,
  deserializeContractSignAttachList,
  findContractWorkflowByWfId,
  formatPercentageDisplay,
  formatSafeNumericText,
  getChangeCategoryLabel,
  getContractBigCategoryDictCode,
  getContractBigCategoryLabel,
  getContractStateLabel,
  getYesNoLabel,
  hasNonEmptyValue,
  isContractManageWfId,
  isProjectPriceWarningTriggered,
  isValidMobilePhone,
  normalizeSealPositionUrl,
  parseSafeNumber,
  resolveContractWorkflowMeta,
  serializeContractFileSealList,
  stripAllWhitespace,
  validateContractSignAttachList
} from '@/modules/flow/contract-manage/utils/contractManagePure'
import {
  isBareContractArchiveLink,
  isContractRecordFinished,
  resolveEffectiveContractFlowQuery,
  STALE_FLOW_SESSION_ERROR
} from '@/modules/flow/contract-manage/utils/contractFlowStatePure'
import { computeFlowState } from '@/flow'
import {
  CONTRACT_MANAGE_WORKFLOW_LIST,
  type ContractSignAttachItem
} from '@/modules/flow/contract-manage/types'
import ContractSignAttachmentSection from '@/modules/flow/contract-manage/components/shared/ContractSignAttachmentSection.vue'
import ContractReadonlyAttachList from '@/modules/flow/contract-manage/components/shared/ContractReadonlyAttachList.vue'

const { httpGetMock, httpPostMock, uploadAttachmentMock, openPreviewMock, openExternalUrlMock } =
  vi.hoisted(() => ({
    httpGetMock: vi.fn(),
    httpPostMock: vi.fn(),
    uploadAttachmentMock: vi.fn(),
    openPreviewMock: vi.fn(),
    openExternalUrlMock: vi.fn()
  }))

vi.mock('@/core/http', () => ({
  http: {
    get: httpGetMock,
    post: httpPostMock
  }
}))

vi.mock('@/api/file', () => ({
  uploadAttachmentApi: uploadAttachmentMock
}))

vi.mock('@/core/platform/file', () => ({
  openProtectedFilePreview: openPreviewMock
}))

vi.mock('@/core/platform/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/navigation')>()
  return {
    ...actual,
    openExternalUrl: openExternalUrlMock
  }
})

const OaDialogStub = {
  props: ['modelValue', 'title'],
  emits: ['update:modelValue', 'confirm', 'cancel'],
  template: '<div v-if="modelValue" class="oa-dialog-stub"><slot /></div>'
}

const ElButtonStub = {
  emits: ['click'],
  template: '<button type="button" @click="$emit(\'click\', $event)"><slot /></button>'
}

describe('contract-manage API 防腐层契约与边界防御', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('pccrecord 详情/保存/提交兼容 null -> "" 并强制补齐 fileInfos/fileSealList 防 NPE', async () => {
    httpGetMock.mockResolvedValueOnce('')
    expect(await getContractCachetNewInfoApi('1001')).toEqual({})
    expect(httpGetMock).toHaveBeenCalledWith('/busi/pccrecord/info', { wfInstId: '1001' })

    httpPostMock.mockResolvedValueOnce(90001)
    const saveId = await saveContractCachetNewApi({
      wfBaseMsg: { wfId: '820116725460992', wfTitle: '测试合同' },
      pccRecord: { contractName: '钢材采购合同' },
      fileInfos: [],
      fileSealList: []
    })
    expect(saveId).toBe(90001)
    expect(httpPostMock).toHaveBeenCalledWith(
      '/busi/pccrecord/save',
      expect.objectContaining({ fileInfos: [], fileSealList: [] })
    )

    httpPostMock.mockResolvedValueOnce('90002')
    const submitId = await submitContractCachetNewApi({
      wfBaseMsg: { wfId: '820116725460992', wfTitle: '测试合同' },
      pccRecord: { contractName: '钢材采购合同' },
      fileInfos: [],
      fileSealList: []
    })
    expect(submitId).toBe('90002')
    expect(httpPostMock).toHaveBeenCalledWith(
      '/busi/pccrecord/submit',
      expect.objectContaining({ fileInfos: [], fileSealList: [] })
    )
  })

  it('合同变更辅助读接口严格遵循裸标量与 Map<String,String> 契约', async () => {
    httpPostMock.mockResolvedValueOnce('')
    expect(await listProjectContractsForChangeApi(501)).toEqual([])
    expect(httpPostMock).toHaveBeenCalledWith('/busi/pccrecord/getAllContract', {
      projectId: '501'
    })

    httpPostMock.mockResolvedValueOnce([{ fileId: 11, fileName: '原合同.pdf' }])
    const origFiles = await getContractOriginalFilesApi(' 820116725460992 ')
    expect(origFiles).toHaveLength(1)
    expect(httpPostMock).toHaveBeenCalledWith('/busi/pccrecord/getContractFile', '820116725460992')

    httpPostMock.mockResolvedValueOnce('')
    const signedFiles = await getContractSignedFilesApi(820116725460992)
    expect(signedFiles).toEqual([])
    expect(httpPostMock).toHaveBeenCalledWith('/busi/pccrecord/getSignedFile', 820116725460992)
  })

  it('projectContractChange 详情/保存/提交与统计/签章流详情接口正确路由与归一', async () => {
    httpGetMock.mockResolvedValueOnce('')
    expect(await getContractChangeInfoApi(2001)).toEqual({})
    expect(httpGetMock).toHaveBeenCalledWith('/busi/projectContractChange/info', { wfInstId: 2001 })

    httpPostMock.mockResolvedValueOnce(2002)
    expect(
      await saveContractChangeApi({
        wfBaseMsg: { wfTitle: '变更草稿' },
        contractChangeExtend: { projectId: 10, contractId: 20, changeCategory: 1 },
        attaches: [],
        fileSealList: []
      })
    ).toBe(2002)
    expect(httpPostMock).toHaveBeenCalledWith(
      '/busi/projectContractChange/save',
      expect.objectContaining({ attaches: [], fileSealList: [] })
    )

    httpPostMock.mockResolvedValueOnce(2003)
    expect(
      await submitContractChangeApi({
        wfBaseMsg: { wfTitle: '变更提交' },
        contractChangeExtend: { projectId: 10, contractId: 20, changeCategory: 1 },
        attaches: [],
        fileSealList: []
      })
    ).toBe(2003)

    httpPostMock.mockResolvedValueOnce('')
    expect(await getProjectContractStatsApi(99)).toEqual({})
    expect(httpPostMock).toHaveBeenCalledWith('/project/contract/getContractStats', {
      projectId: 99
    })

    httpGetMock.mockResolvedValueOnce('')
    expect(await getContractSignFlowDetailByWfInstIdApi('3001')).toEqual({})
    expect(httpGetMock).toHaveBeenCalledWith('/esignFlow/signFlowDetailByWfInstId', {
      wfInstId: '3001'
    })

    httpGetMock.mockResolvedValueOnce({ signFlowTitle: '测试签署流' })
    expect(await getContractSignFlowDetailByFileIdApi(4001)).toEqual({
      signFlowTitle: '测试签署流'
    })
    expect(httpGetMock).toHaveBeenCalledWith('/esignFlow/signFlowDetailByFileId', { fileId: 4001 })
  })
})

describe('contractManagePure 纯函数：8 类合同 wfId、标题、金额占比与 Jackson "" 防御', () => {
  it('按 string | number 精确识别全部 8 类自营/合作合同 wfId 并反推标题元数据', () => {
    expect(CONTRACT_MANAGE_WORKFLOW_LIST).toHaveLength(8)

    for (const def of CONTRACT_MANAGE_WORKFLOW_LIST) {
      expect(isContractManageWfId(def.wfId)).toBe(true)
      expect(isContractManageWfId(Number(def.wfId))).toBe(true)
      expect(findContractWorkflowByWfId(def.wfId)?.wfName).toBe(def.wfName)
    }

    expect(isContractManageWfId('')).toBe(false)
    expect(isContractManageWfId(null)).toBe(false)
    expect(isContractManageWfId('999999999999999')).toBe(false)

    // 仅传 wfId（如从签章记录/归档表跳入仅带 wfInstId 后由详情带出 wfId）
    expect(resolveContractWorkflowMeta({ wfId: 820117768015872 })).toEqual({
      typeLabel: '采购租赁合同(含运输)',
      modeLabel: '(自营项目)',
      wfName: '采购租赁合同(含运输)(自营项目)',
      contractTypeCode: '3',
      isCooperation: '1'
    })

    // 显式 query.type + query.isCooperation 优先
    expect(resolveContractWorkflowMeta({ type: '4', isCooperation: '2' })).toEqual({
      typeLabel: '项目其他合同',
      modeLabel: '(合作项目)',
      wfName: '项目其他合同(合作项目)',
      contractTypeCode: '4',
      isCooperation: '2'
    })
  })

  it('正确映射合同大类字典、状态、是否与变更类别（含修复旧版其他费拼写缺陷）', () => {
    expect(getContractBigCategoryDictCode('1')).toBe('humanContract')
    expect(getContractBigCategoryDictCode(2)).toBe('materialContract')
    expect(getContractBigCategoryDictCode('3')).toBe('mechanicalContract')
    expect(getContractBigCategoryDictCode(4)).toBe('otherContract')
    expect(getContractBigCategoryDictCode('')).toBe('')

    expect(getContractBigCategoryLabel(4)).toBe('其他费')
    expect(getContractStateLabel('4')).toBe('履行完毕')
    expect(getYesNoLabel('1')).toBe('是')
    expect(getYesNoLabel(0)).toBe('否')
    expect(getYesNoLabel('')).toBe('')
    expect(getChangeCategoryLabel(1)).toBe('变更')
    expect(getChangeCategoryLabel('2')).toBe('解除')
    expect(getChangeCategoryLabel('3')).toBe('中止')
  })

  it('生成合同用章新版与合同变更流程标题并清理空白', () => {
    expect(
      buildContractCachetNewTitle({
        userName: '张三',
        isProject: '1',
        projectName: '赣州大桥项目',
        typeLabel: '工程分包合同',
        modeLabel: '(自营项目)',
        signatory: '中铁某局'
      })
    ).toBe('张三_赣州大桥项目工程分包合同(自营项目)_合同用章申报审批备案_中铁某局')

    expect(
      buildContractCachetNewTitle({
        userName: '张三',
        isProject: '0',
        projectName: '应被忽略项目',
        typeLabel: '项目其他合同',
        modeLabel: '(合作项目)',
        signatory: '供应商A'
      })
    ).toBe('张三_项目其他合同(合作项目)_合同用章申报审批备案_供应商A')

    expect(
      buildContractChangeTitle({
        applyManName: '李四',
        projectName: '高速标段',
        changeCategory: 3
      })
    ).toBe('李四_高速标段_合同中止_申请')

    expect(stripAllWhitespace('  江西 宏发\t路桥 \n')).toBe('江西宏发路桥')
  })

  it('严格防御 Jackson2Object null -> "" 陷阱并高精度计算中标价占比', () => {
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)
    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue(false)).toBe(true)

    expect(parseSafeNumber('')).toBeNull()
    expect(parseSafeNumber('   ')).toBeNull()
    expect(parseSafeNumber(null)).toBeNull()
    expect(parseSafeNumber('abc')).toBeNull()
    expect(parseSafeNumber('0')).toBe(0)
    expect(parseSafeNumber('123.45')).toBe(123.45)

    expect(formatSafeNumericText('', '0')).toBe('0')
    expect(formatSafeNumericText(12.5, '0')).toBe('12.5')

    // 空串/0/负数总价不得产生 NaN / Infinity / 误把 "" 当 0
    expect(calculateBidPricePercentage('', 100)).toBeNull()
    expect(calculateBidPricePercentage(50, '')).toBeNull()
    expect(calculateBidPricePercentage(50, 0)).toBeNull()
    expect(calculateBidPricePercentage(50, -10)).toBeNull()
    expect(calculateBidPricePercentage(0, 100)).toBe(0)
    expect(calculateBidPricePercentage('33.333333', '100')).toBe(33.33)
    expect(calculateBidPricePercentage(1.005, 100)).toBe(1.01)
    expect(formatPercentageDisplay(null)).toBe('--')
    expect(formatPercentageDisplay(12.5)).toBe('12.50')

    // 后端空合同场景：validContractsTotalAmount 可能因 null -> "" 为空串
    const summary = buildContractStatsSummary(
      {
        validContractsCount: 2,
        validContractsTotalAmount: '',
        pendingApprovalContractsCount: 1,
        pendingApprovalContractsTotalAmount: 25
      },
      100
    )
    expect(summary.validContractsCount).toBe(2)
    expect(summary.validContractsTotalAmount).toBe('0')
    expect(summary.validContractsTotalAmountPercentage).toBe('--')
    expect(summary.pendingApprovalContractsTotalAmountPercentage).toBe('25.00')

    expect(isProjectPriceWarningTriggered('')).toBe(false)
    expect(isProjectPriceWarningTriggered(9999.99)).toBe(false)
    expect(isProjectPriceWarningTriggered('10000')).toBe(true)

    expect(isValidMobilePhone('13800138000')).toBe(true)
    expect(isValidMobilePhone('12345678901')).toBe(false)
    expect(isValidMobilePhone('')).toBe(false)
  })

  it('fileSealList 序列化/反序列化双向一致、防 NPE，且 URL 白名单拦截危险协议', () => {
    const deserialized = deserializeContractSignAttachList([
      {
        fileId: 101,
        fileName: '分包合同.pdf',
        signed: 1,
        corporateSeal: true,
        sealList: [{ seqId: 1, sealName: '公司合同专用章' }]
      },
      {
        attachId: 102,
        fileId: '',
        fileName: '补充附件.pdf',
        signed: 0
      }
    ])
    expect(deserialized[0].positioned).toBe(1)
    expect(deserialized[0].disableSignStatus).toBe(false)
    expect(deserialized[0].corporateSeal).toBe(true)
    expect(deserialized[1].fileId).toBe(102)
    expect(deserialized[1].sealList).toEqual([])

    // 签章总开关关闭时恒返空数组
    expect(serializeContractFileSealList(deserialized, false)).toEqual([])

    // 签章总开关开启时序列化；disableSignStatus=true 强制清空 sealIdList & corporateSeal
    const attachs: ContractSignAttachItem[] = [
      {
        fileId: 101,
        fileName: '主合同.pdf',
        disableSignStatus: false,
        corporateSeal: true,
        sealList: [
          { seqId: 1, sealName: '公章' },
          { seqId: 2, sealName: '合同章' }
        ]
      },
      {
        fileId: 102,
        fileName: '说明.pdf',
        disableSignStatus: true,
        corporateSeal: true,
        sealList: [{ seqId: 3, sealName: '不应提交' }]
      }
    ]
    expect(serializeContractFileSealList(attachs, true)).toEqual([
      { fileId: 101, corporateSeal: true, sealIdList: [1, 2] },
      { fileId: 102, corporateSeal: false, sealIdList: [] }
    ])

    // 提交前用印校验
    expect(validateContractSignAttachList(attachs, true)).toBeNull()
    expect(
      validateContractSignAttachList(
        [{ fileId: 103, fileName: '缺印章.pdf', disableSignStatus: false, sealList: [] }],
        true
      )
    ).toBe('盖章文件需选择用印！')
    expect(
      validateContractSignAttachList(
        [{ fileId: 103, fileName: '缺印章.pdf', disableSignStatus: false, sealList: [] }],
        false
      )
    ).toBeNull()

    // URL 协议白名单仅允许 http/https
    expect(normalizeSealPositionUrl('https://esign.example.com/pos?id=1')).toBe(
      'https://esign.example.com/pos?id=1'
    )
    expect(normalizeSealPositionUrl('http://127.0.0.1:8080/pos')).toBe('http://127.0.0.1:8080/pos')
    expect(normalizeSealPositionUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeSealPositionUrl('data:text/html,<h1>x</h1>')).toBeNull()
    expect(normalizeSealPositionUrl('mailto:test@example.com')).toBeNull()
    expect(normalizeSealPositionUrl('')).toBeNull()
  })
})

describe('共享组件 ContractSignAttachmentSection & ContractReadonlyAttachList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openExternalUrlMock.mockResolvedValue(true)
  })

  it('支持无需盖章/法人章切换、受保护文件预览下载与 http(s) 辅助定位外链', async () => {
    const initialList: ContractSignAttachItem[] = [
      {
        fileId: 501,
        fileName: '工程分包合同.pdf',
        disableSignStatus: false,
        corporateSeal: false,
        sealList: [{ seqId: 11, sealName: '企业公章' }],
        sealPositionUrl: 'https://esign.example.com/locate/501'
      }
    ]

    const wrapper = mount(ContractSignAttachmentSection, {
      props: {
        modelValue: initialList,
        isFormEdit: true,
        settingEnableStatus: true,
        signatory: '某合作单位',
        canShowSignFlow: true,
        showSignedSection: true,
        signedAttachs: [{ fileId: 601, fileName: '(已签章)工程分包合同.pdf' }]
      },
      global: {
        stubs: {
          OaDialog: OaDialogStub,
          ElButton: ElButtonStub,
          ElIcon: true,
          ElDescriptions: true,
          ElDescriptionsItem: true,
          ElTable: true,
          ElTableColumn: true,
          ElInput: true,
          ElSelect: true,
          ElOption: true,
          ElPagination: true,
          ElLink: true
        }
      }
    })

    // 验证用印列表与法人章开关渲染
    expect(wrapper.text()).toContain('用印列表：【企业公章】')
    expect(wrapper.text()).toContain('需盖对方法人章')
    expect(wrapper.text()).toContain('(已签章)工程分包合同.pdf')

    // 点击“预览”经平台层通道（绝无 ?token=）
    const buttons = wrapper.findAll('button')
    const previewBtn = buttons.find((b) => b.text().includes('预览'))
    expect(previewBtn).toBeDefined()
    await previewBtn?.trigger('click')
    expect(openPreviewMock).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: 501, mode: 'preview' })
    )

    // 点击“签章辅助定位”经 openExternalUrl 打开
    const locateBtn = buttons.find((b) => b.text().includes('签章辅助定位'))
    expect(locateBtn).toBeDefined()
    await locateBtn?.trigger('click')
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://esign.example.com/locate/501')

    // 点击“无需盖章”清空 sealList 与 corporateSeal
    const disableBtn = buttons.find((b) => b.text().includes('无需盖章'))
    expect(disableBtn).toBeDefined()
    await disableBtn?.trigger('click')
    await nextTick()
    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    const updatedList = emitted?.[0]?.[0] as ContractSignAttachItem[]
    expect(updatedList[0].disableSignStatus).toBe(true)
    expect(updatedList[0].sealList).toEqual([])
    expect(updatedList[0].corporateSeal).toBe(false)
  })

  it('ContractReadonlyAttachList 支持空态与受保护文件下载', async () => {
    const emptyWrapper = mount(ContractReadonlyAttachList, {
      props: { files: [], emptyText: '无原合同附件' },
      global: { stubs: { ElButton: ElButtonStub, ElIcon: true } }
    })
    expect(emptyWrapper.text()).toContain('无原合同附件')

    const filledWrapper = mount(ContractReadonlyAttachList, {
      props: { files: [{ fileId: 701, fileName: '原合同.pdf' }] },
      global: { stubs: { ElButton: ElButtonStub, ElIcon: true } }
    })
    const downloadBtn = filledWrapper.findAll('button').find((b) => b.text().includes('下载'))
    await downloadBtn?.trigger('click')
    expect(openPreviewMock).toHaveBeenCalledWith({
      fileId: 701,
      fileName: '原合同.pdf',
      mode: 'download'
    })
  })
})

describe('contractFlowStatePure：终态判定、裸归档链接识别与只读收口', () => {
  it('isContractRecordFinished 严防 Jackson null -> "" 与字符串 "0"，正确识别终态', () => {
    expect(STALE_FLOW_SESSION_ERROR).toBe('STALE_FLOW_SESSION')

    expect(isContractRecordFinished('')).toBe(false)
    expect(isContractRecordFinished('   ')).toBe(false)
    expect(isContractRecordFinished(null)).toBe(false)
    expect(isContractRecordFinished(undefined)).toBe(false)
    expect(isContractRecordFinished(0)).toBe(false)
    expect(isContractRecordFinished('0')).toBe(false)
    expect(isContractRecordFinished('invalid')).toBe(false)

    expect(isContractRecordFinished(1)).toBe(true)
    expect(isContractRecordFinished('1')).toBe(true)
    expect(isContractRecordFinished(2)).toBe(true)
    expect(isContractRecordFinished('2')).toBe(true)
  })

  it('isBareContractArchiveLink 精准匹配仅带 wfInstId 的裸归档链接，不误伤草稿/待办/新建', () => {
    // 裸归档/签章记录查看链接
    expect(isBareContractArchiveLink({ wfInstId: '1001' })).toBe(true)
    expect(isBareContractArchiveLink({ wfInstId: 1001, wfId: '820116725460992' })).toBe(true)

    // “我的请求”草稿链接：显式携带 procInstId='' / tacheCode='' / taskId='' / isH='0'
    expect(
      isBareContractArchiveLink({
        wfInstId: '1',
        procInstId: '',
        tacheCode: '',
        taskId: '',
        isH: '0',
        userId: '10'
      })
    ).toBe(false)

    // 待办/退回审批链接
    expect(
      isBareContractArchiveLink({
        wfInstId: '1',
        procInstId: '200',
        tacheCode: 'wfApply',
        taskId: '300',
        isH: '0',
        userId: '10'
      })
    ).toBe(false)

    // 任意带流程控制参数都不属于裸链接
    expect(isBareContractArchiveLink({ wfInstId: '1', isH: '0' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: '1', tacheCode: 'wfApply' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: '1', procInstId: '200' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: '1', taskId: '300' })).toBe(false)

    // 新建/空 wfInstId
    expect(isBareContractArchiveLink({ wfId: '820116725460992' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: '' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: '   ' })).toBe(false)
    expect(isBareContractArchiveLink({ wfInstId: null })).toBe(false)
    expect(isBareContractArchiveLink(null)).toBe(false)
    expect(isBareContractArchiveLink(undefined)).toBe(false)
  })

  it('resolveEffectiveContractFlowQuery 与 computeFlowState 联动：终态与裸链接收口只读，草稿保持可编辑', () => {
    // 1. 裸归档链接 -> 叠加 isH: '1'，即使当前登录人就是创建人也强制只读
    const bareEffective = resolveEffectiveContractFlowQuery({ wfInstId: '1001' }, '')
    expect(bareEffective).toEqual({ wfInstId: '1001', isH: '1' })
    const bareState = computeFlowState({
      query: bareEffective,
      currentUser: { userId: '10', userType: 0 },
      creatorUserId: '10'
    })
    expect(bareState.isH).toBe(true)
    expect(bareState.isFormEdit).toBe(false)

    // 2. 草稿链接但后端已返回终态 finishState='1' -> 强制叠加 isH: '1'
    const draftQuery = {
      wfInstId: '1',
      procInstId: '',
      tacheCode: '',
      taskId: '',
      isH: '0',
      userId: '10'
    }
    const finishedEffective = resolveEffectiveContractFlowQuery(draftQuery, '1')
    expect(finishedEffective).toEqual({ ...draftQuery, isH: '1' })
    const finishedState = computeFlowState({
      query: finishedEffective,
      currentUser: { userId: '10', userType: 0 },
      creatorUserId: '10'
    })
    expect(finishedState.isH).toBe(true)
    expect(finishedState.isFormEdit).toBe(false)

    // 3. 正常草稿链接（finishState='' 或 0）-> 原样保留，创建人保持可编辑
    const activeEffective = resolveEffectiveContractFlowQuery(draftQuery, '')
    expect(activeEffective).toEqual(draftQuery)
    expect(resolveEffectiveContractFlowQuery(draftQuery, 0)).toEqual(draftQuery)
    const activeState = computeFlowState({
      query: activeEffective,
      currentUser: { userId: '10', userType: 0 },
      creatorUserId: '10'
    })
    expect(activeState.isH).toBe(false)
    expect(activeState.isFormEdit).toBe(true)

    // 4. 新建空 query 传入 null/undefined -> 安全返回空对象
    expect(resolveEffectiveContractFlowQuery(null, undefined)).toEqual({})
  })
})
