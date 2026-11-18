/**
 * 电子签章管理模块纯函数单元测试（任务卡 T-0029）
 * 覆盖：关联 OA 流程路径归一化（LI-104-②）、查询载荷组装（接口契约零改动）、
 * 印章/主体表单校验、保存载荷组装、状态映射与操作显隐、默认查询构造，
 * 以及路由表回归（LI-104-① 根路由重定向与 6 条路由名称/标题）
 */

import { describe, it, expect } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  buildDefaultSignFlowQuery,
  buildEntitySavePayload,
  buildSealRelevancePayload,
  buildSealSavePayload,
  buildSealSettingQuery,
  buildSignFlowListParams,
  buildSignFlowPath,
  buildSignRecordQuery,
  canRescindSignFlow,
  canUrgeOrRevokeSignFlow,
  canDisableRow,
  canEnableRow,
  createEntityForm,
  createSealForm,
  formatDateValue,
  formatEnableState,
  isEnabledState,
  isValidSeqId,
  normalizeHashPath,
  resolveSealTypeName,
  toIdOrNull,
  truncateText,
  validateEntityForm,
  validateSealForm
} from '@/modules/signature/composables/signaturePure'
import { signatureRoutes } from '@/modules/signature/routes'
import type { RescindFlowResponse, SealSettingItem, SignFlowDetail } from '@/api/signature'
import {
  ENTITY_FORM_DEFAULTS,
  SEAL_FORM_DEFAULTS,
  SIGN_FLOW_STATUS_OPTIONS
} from '@/modules/signature/types'

/* ------------------------------------------------------------------ */
/* 一、LI-104-②：关联 OA 流程路径归一化                                 */
/* ------------------------------------------------------------------ */

describe('LI-104-②：normalizeHashPath 剥离前导 # 前缀', () => {
  it('剥离单个前导 #（旧 SignFlowManage.vue:428 / SignFlowDetailModal.vue:201 硬编码拼接）', () => {
    expect(normalizeHashPath('#/flow/contractCachetApplyNew?wfInstId=1')).toBe(
      '/flow/contractCachetApplyNew?wfInstId=1'
    )
  })

  it('无 # 前缀时原样返回', () => {
    expect(normalizeHashPath('/flow/StaffContractSignApply?wfInstId=2')).toBe(
      '/flow/StaffContractSignApply?wfInstId=2'
    )
  })

  it('剥离多个连续 # 并清理首尾空白', () => {
    expect(normalizeHashPath('  ##/flow/x  ')).toBe('/flow/x')
  })

  it('空值归一为空串', () => {
    expect(normalizeHashPath(null)).toBe('')
    expect(normalizeHashPath(undefined)).toBe('')
    expect(normalizeHashPath('')).toBe('')
    expect(normalizeHashPath('#')).toBe('')
  })
})

describe('LI-104-②：buildSignFlowPath 关联 OA 流程路径映射', () => {
  it('命中合同类 8 个 wfId 之一时映射合同用印流程路径', () => {
    expect(buildSignFlowPath(820116725460992, 1001)).toBe(
      '/flow/contractCachetApplyNew?wfInstId=1001'
    )
    expect(buildSignFlowPath(820117768273920, 2002)).toBe(
      '/flow/contractCachetApplyNew?wfInstId=2002'
    )
  })

  it('命中员工合同签申 wfId 时映射员工合同签申路径', () => {
    expect(buildSignFlowPath(1276823719124992, 3003)).toBe(
      '/flow/StaffContractSignApply?wfInstId=3003'
    )
  })

  it('wfId 为字符串数字时同样命中（宽松比较，对齐旧 == 语义）', () => {
    expect(buildSignFlowPath('820116725460992', 1001)).toBe(
      '/flow/contractCachetApplyNew?wfInstId=1001'
    )
  })

  it('无匹配时返回空串（调用方守卫不跳转，旧代码会跳转数字路径落入 404）', () => {
    expect(buildSignFlowPath(999, 1001)).toBe('')
    expect(buildSignFlowPath(null, 1001)).toBe('')
  })

  it('T-0065 铁律④：wfId 为空串/undefined 时不映射（裸 Number("")===0 曾可能误判）', () => {
    expect(buildSignFlowPath('', 1001)).toBe('')
    expect(buildSignFlowPath(undefined, 1001)).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 一-补、Jackson2Object 空串陷阱显式非空守卫（T-0065 铁律④）             */
/* ------------------------------------------------------------------ */

describe('isValidSeqId：主键非空判定（后端 seqId 为可空包装类型 Long）', () => {
  it('空串/null/undefined 均判为无主键（`== null` 漏判空串）', () => {
    expect(isValidSeqId('')).toBe(false)
    expect(isValidSeqId(null)).toBe(false)
    expect(isValidSeqId(undefined)).toBe(false)
  })

  it('数字与数字字符串（含 0）均判为有效主键', () => {
    expect(isValidSeqId(7001)).toBe(true)
    expect(isValidSeqId('7001')).toBe(true)
    expect(isValidSeqId(0)).toBe(true)
  })
})

/* ------------------------------------------------------------------ */
/* 二、查询载荷组装（接口契约零改动）                                    */
/* ------------------------------------------------------------------ */

describe('toIdOrNull：id 筛选项归一', () => {
  it('空串/null/undefined 归一为 null（后端对 createOrgId 强转 Long）', () => {
    expect(toIdOrNull('')).toBeNull()
    expect(toIdOrNull(null)).toBeNull()
    expect(toIdOrNull(undefined)).toBeNull()
  })

  it('数字与数字字符串转数字，非法值归一为 null', () => {
    expect(toIdOrNull(88)).toBe(88)
    expect(toIdOrNull('88')).toBe(88)
    expect(toIdOrNull('abc')).toBeNull()
  })
})

describe('buildSignRecordQuery：签章记录查询载荷', () => {
  const baseQuery = {
    pageNo: 1,
    pageSize: 10,
    createName: '',
    createOrgId: null as number | null,
    wfId: null as number | null,
    wfInstName: '',
    projectName: '',
    contractCategory: '',
    contractNum: '',
    contractName: '',
    startTime: null as string | null,
    endTime: null as string | null
  }

  it('初始载荷恒带全部字符串键（后端 pageList 对六个字符串键直接 toString，缺失即 NPE）', () => {
    expect(buildSignRecordQuery(baseQuery)).toEqual({
      pageNo: 1,
      pageSize: 10,
      createName: '',
      createOrgId: null,
      wfId: null,
      wfInstName: '',
      projectName: '',
      contractCategory: '',
      contractNum: '',
      contractName: '',
      startTime: null,
      endTime: null
    })
  })

  it('筛选值参与载荷：机构与流程类别转数字，日期串原样传递', () => {
    const payload = buildSignRecordQuery({
      ...baseQuery,
      createName: '张三',
      createOrgId: '88',
      wfId: 820116725460992,
      wfInstName: '流程',
      projectName: '项目',
      contractCategory: '分包类合同',
      contractName: '合同A',
      startTime: '2026-11-01',
      endTime: '2026-11-09'
    })
    expect(payload).toEqual({
      pageNo: 1,
      pageSize: 10,
      createName: '张三',
      createOrgId: 88,
      wfId: 820116725460992,
      wfInstName: '流程',
      projectName: '项目',
      contractCategory: '分包类合同',
      contractNum: '',
      contractName: '合同A',
      startTime: '2026-11-01',
      endTime: '2026-11-09'
    })
  })
})

describe('buildSealSettingQuery：印章查询载荷', () => {
  it('全字段透传（sealType 为数字、state 空串不过滤）', () => {
    expect(
      buildSealSettingQuery({
        pageNo: 1,
        pageSize: 10,
        sealCode: 'SEAL-1',
        sealName: '公章',
        sealType: 101,
        ownershipOfSeal: '甲公司',
        state: ''
      })
    ).toEqual({
      pageNo: 1,
      pageSize: 10,
      sealCode: 'SEAL-1',
      sealName: '公章',
      sealType: 101,
      ownershipOfSeal: '甲公司',
      state: ''
    })
  })
})

describe('buildSignFlowListParams：签章流程时间参数组装（旧 getData:374-388 语义）', () => {
  const query = {
    pageNo: 2,
    pageSize: 20,
    signFlowStatus: [1, 2],
    signFlowStartTimeFrom: '2026-11-01',
    signFlowStartTimeTo: '2026-11-09',
    signFlowFinishTimeFrom: '2026-11-05 10:00:00',
    signFlowFinishTimeTo: '2026-11-06 12:30:00',
    initiatorOrgId: ''
  }

  it('发起时间起止转毫秒时间戳，截止日取当天 23:59:00', () => {
    const params = buildSignFlowListParams(query)
    expect(params.pageNo).toBe(2)
    expect(params.pageSize).toBe(20)
    expect(params.signFlowStartTimeFrom).toBe(new Date('2026-11-01').getTime())
    const expectedTo = new Date('2026-11-09')
    expectedTo.setHours(23, 59, 0, 0)
    expect(params.signFlowStartTimeTo).toBe(expectedTo.getTime())
  })

  it('完结时间起止原样转毫秒时间戳（后端不消费，按契约零改动保留）', () => {
    const params = buildSignFlowListParams(query)
    expect(params.signFlowFinishTimeFrom).toBe(new Date('2026-11-05 10:00:00').getTime())
    expect(params.signFlowFinishTimeTo).toBe(new Date('2026-11-06 12:30:00').getTime())
    expect(params.initiatorOrgId).toBe('')
  })

  it('空时间值不过滤（传空串，与旧版 NaN→null 等效）', () => {
    const params = buildSignFlowListParams({
      ...query,
      signFlowStartTimeFrom: '',
      signFlowStartTimeTo: '',
      signFlowFinishTimeFrom: '',
      signFlowFinishTimeTo: ''
    })
    expect(params.signFlowStartTimeFrom).toBe('')
    expect(params.signFlowStartTimeTo).toBe('')
    expect(params.signFlowFinishTimeFrom).toBe('')
    expect(params.signFlowFinishTimeTo).toBe('')
  })

  it('状态数组复制为新数组，不修改入参', () => {
    const params = buildSignFlowListParams(query)
    expect(params.signFlowStatus).toEqual([1, 2])
    expect(params.signFlowStatus).not.toBe(query.signFlowStatus)
    expect(query.signFlowStatus).toEqual([1, 2])
  })
})

describe('buildDefaultSignFlowQuery：默认查询（当月 1 日至当天、五状态全选）', () => {
  it('默认值按传入日期生成零填充字符串', () => {
    const query = buildDefaultSignFlowQuery(new Date(2026, 10, 9, 10, 30))
    expect(query).toEqual({
      pageNo: 1,
      pageSize: 10,
      signFlowStatus: [1, 2, 3, 5, 7],
      signFlowStartTimeFrom: '2026-11-01',
      signFlowStartTimeTo: '2026-11-09',
      signFlowFinishTimeFrom: '',
      signFlowFinishTimeTo: '',
      initiatorOrgId: ''
    })
  })

  it('单位数月与日补零（旧版未补零，新实现仅影响选择器展示）', () => {
    const query = buildDefaultSignFlowQuery(new Date(2026, 0, 5))
    expect(query.signFlowStartTimeFrom).toBe('2026-01-01')
    expect(query.signFlowStartTimeTo).toBe('2026-01-05')
  })
})

/* ------------------------------------------------------------------ */
/* 三、表单校验（任务卡 §3.2；必填规则取自旧弹窗 placeholder）            */
/* ------------------------------------------------------------------ */

describe('validateSealForm：印章表单校验', () => {
  it('印章编号为空被拦截', () => {
    const check = validateSealForm({ ...SEAL_FORM_DEFAULTS, sealName: '公章' })
    expect(check.valid).toBe(false)
    expect(check.message).toBe('请填入印章编号')
  })

  it('印章名称为空或纯空白被拦截', () => {
    expect(validateSealForm({ ...SEAL_FORM_DEFAULTS, sealCode: 'S1' }).message).toBe(
      '请填入印章名称'
    )
    expect(validateSealForm({ ...SEAL_FORM_DEFAULTS, sealCode: 'S1', sealName: '   ' }).valid).toBe(
      false
    )
  })

  it('必填齐备时通过', () => {
    expect(validateSealForm({ ...SEAL_FORM_DEFAULTS, sealCode: 'S1', sealName: '公章' })).toEqual({
      valid: true,
      message: ''
    })
  })
})

describe('validateEntityForm：签章主体表单校验', () => {
  it('主体名称为空被拦截', () => {
    expect(validateEntityForm({ ...ENTITY_FORM_DEFAULTS }).message).toBe('请输入主体名称')
  })

  it('经办人为空被拦截', () => {
    expect(validateEntityForm({ ...ENTITY_FORM_DEFAULTS, orgName: '甲公司' }).message).toBe(
      '请输入经办人姓名'
    )
  })

  it('经办人电话为空被拦截', () => {
    const check = validateEntityForm({
      ...ENTITY_FORM_DEFAULTS,
      orgName: '甲公司',
      transactorName: '张三'
    })
    expect(check.valid).toBe(false)
    expect(check.message).toBe('请输入经办人电话')
  })

  it('三个必填齐备时通过', () => {
    expect(
      validateEntityForm({
        ...ENTITY_FORM_DEFAULTS,
        orgName: '甲公司',
        transactorName: '张三',
        transactorPhone: '13800138000'
      }).valid
    ).toBe(true)
  })
})

/* ------------------------------------------------------------------ */
/* 三-补、弹窗表单全量重置工厂（T-0065 加固铁律⑤）                        */
/* ------------------------------------------------------------------ */

describe('createSealForm / createEntityForm：弹窗重开全字段重置工厂（T-0065 铁律⑤）', () => {
  it('印章表单工厂返回全部字段的干净模型，且不含主键 seqId', () => {
    expect(createSealForm()).toEqual({
      sealCode: '',
      sealName: '',
      sealType: '',
      ownershipOfSeal: '',
      relevanceEntity: '',
      remark: ''
    })
    expect(Object.keys(createSealForm())).not.toContain('seqId')
  })

  it('签章主体表单工厂返回全部字段的干净模型，且不含主键 seqId', () => {
    expect(createEntityForm()).toEqual({
      orgId: '',
      orgName: '',
      transactorName: '',
      transactorPhone: '',
      remark: ''
    })
    expect(Object.keys(createEntityForm())).not.toContain('seqId')
  })

  it('每次调用返回全新对象：编辑态回填不会污染下一次新增态（禁共享引用）', () => {
    const edited = createSealForm()
    edited.sealCode = 'SEAL-EDIT'
    edited.sealType = 101
    expect(createSealForm().sealCode).toBe('')
    expect(createSealForm().sealType).toBe('')

    const editedEntity = createEntityForm()
    editedEntity.orgId = 'org-edit'
    expect(createEntityForm().orgId).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 三-补二、向后兼容导出面回归（T-0065：flow/hr-staff 只读依赖本目录）      */
/* ------------------------------------------------------------------ */

describe('src/api/signature 导出面回归（供已合入 flow/hr-staff 只读导入）', () => {
  it('getEsignEnableStatusApi / pageSealSettingApi 等函数导出齐备且签名保持', async () => {
    const api = await import('@/api/signature')
    // src/api/flow/hr-staff/index.ts:51 与 useContractSignShared.ts 依赖
    expect(typeof api.getEsignEnableStatusApi).toBe('function')
    // src/modules/flow/hr-staff/components/entry-contract-sign/SealSelectDialog.vue:14 依赖
    expect(typeof api.pageSealSettingApi).toBe('function')
    // 签章管理台 6 页自身依赖
    expect(typeof api.pageSignRecordApi).toBe('function')
    expect(typeof api.listOrgApi).toBe('function')
    expect(typeof api.switchEsignEnableStatusApi).toBe('function')
    expect(typeof api.getEsignSettingInfoApi).toBe('function')
    expect(typeof api.updateEsignBaseSettingApi).toBe('function')
    expect(typeof api.updateEsignEntitySettingApi).toBe('function')
    expect(typeof api.saveSealApi).toBe('function')
    expect(typeof api.updateSealApi).toBe('function')
    expect(typeof api.disableSealApi).toBe('function')
    expect(typeof api.enableSealApi).toBe('function')
    expect(typeof api.deleteSealApi).toBe('function')
    expect(typeof api.pageEntitySettingApi).toBe('function')
    expect(typeof api.saveEntityApi).toBe('function')
    expect(typeof api.disableEntityApi).toBe('function')
    expect(typeof api.enableEntityApi).toBe('function')
    expect(typeof api.deleteEntityApi).toBe('function')
    expect(typeof api.pageSignFlowApi).toBe('function')
    expect(typeof api.getSignFlowDetailApi).toBe('function')
    expect(typeof api.urgeSignFlowApi).toBe('function')
    expect(typeof api.revokeSignFlowApi).toBe('function')
    expect(typeof api.initiateSignRescissionApi).toBe('function')
  })

  it('types.ts 经 index 重导出：行契约字段与可空性对齐后端 DTO（编译期约束的运行期抽检）', async () => {
    const api = await import('@/api/signature')
    // 后端 DefSealInfoExtend / SignFlowDetailVo / FileInfo 的真实字段名
    const sealRow: SealSettingItem = {
      seqId: 7001,
      sealCode: 'S1',
      sealName: '公章',
      sealType: 101,
      ownershipOfSeal: '甲公司',
      relevanceEntity: null,
      remark: '',
      state: 1,
      createManName: '管理员',
      relevanceEntityName: '甲公司'
    }
    expect(sealRow.seqId).toBe(7001)
    const detail: SignFlowDetail = {
      signFlowTitle: '工程分包合同签署',
      signers: [{ signOrder: 1, psnName: '张三', signStatus: 1 }],
      originalAttachList: [{ fileId: 601, fileName: '合同原件.pdf' }],
      signedAttachList: []
    }
    expect(detail.signers?.[0]?.psnName).toBe('张三')
    expect(detail.originalAttachList?.[0]?.fileName).toBe('合同原件.pdf')
    const rescind: RescindFlowResponse = { code: 0, data: { rescissionUrl: 'https://e-sign' } }
    expect(rescind.data?.rescissionUrl).toBe('https://e-sign')
    expect(typeof api.pageSealSettingApi).toBe('function')
  })
})

/* ------------------------------------------------------------------ */
/* 四、保存载荷组装                                                     */
/* ------------------------------------------------------------------ */

describe('buildSealSavePayload：印章保存载荷', () => {
  it('新增态六字段且不带 seqId，关联主体空串归一为 null', () => {
    expect(buildSealSavePayload(SEAL_FORM_DEFAULTS)).toEqual({
      sealCode: '',
      sealName: '',
      sealType: '',
      ownershipOfSeal: '',
      relevanceEntity: null,
      remark: ''
    })
  })

  it('编辑态带 seqId（后端 save 凭 seqId 分流至 update）', () => {
    const payload = buildSealSavePayload(
      { ...SEAL_FORM_DEFAULTS, sealCode: 'S1', sealName: '公章', sealType: 101 },
      7001
    )
    expect(payload).toEqual({
      seqId: 7001,
      sealCode: 'S1',
      sealName: '公章',
      sealType: 101,
      ownershipOfSeal: '',
      relevanceEntity: null,
      remark: ''
    })
  })

  it('关联主体为数字时原样保留', () => {
    expect(
      buildSealSavePayload({ ...SEAL_FORM_DEFAULTS, relevanceEntity: 9001 }).relevanceEntity
    ).toBe(9001)
  })

  it('T-0065 铁律④：seqId 为空串/null 时按新增态处理，载荷不带 seqId（不进后端 Long 字段）', () => {
    const form = { ...SEAL_FORM_DEFAULTS, sealCode: 'S1', sealName: '公章' }
    expect(buildSealSavePayload(form, '')).toEqual({
      sealCode: 'S1',
      sealName: '公章',
      sealType: '',
      ownershipOfSeal: '',
      relevanceEntity: null,
      remark: ''
    })
    expect(buildSealSavePayload(form, '')).not.toHaveProperty('seqId')
    expect(buildSealSavePayload(form, null)).not.toHaveProperty('seqId')
  })
})

describe('buildEntitySavePayload：签章主体保存载荷', () => {
  it('新增态五字段且不带 seqId', () => {
    expect(buildEntitySavePayload(ENTITY_FORM_DEFAULTS)).toEqual({
      orgId: '',
      orgName: '',
      transactorName: '',
      transactorPhone: '',
      remark: ''
    })
  })

  it('编辑态带 seqId', () => {
    const payload = buildEntitySavePayload({ ...ENTITY_FORM_DEFAULTS, orgName: '甲公司' }, 8001)
    expect(payload).toEqual({
      seqId: 8001,
      orgId: '',
      orgName: '甲公司',
      transactorName: '',
      transactorPhone: '',
      remark: ''
    })
  })

  it('T-0065 铁律④：seqId 为空串时按新增态处理，载荷不带 seqId', () => {
    const payload = buildEntitySavePayload({ ...ENTITY_FORM_DEFAULTS, orgName: '甲公司' }, '')
    expect(payload).not.toHaveProperty('seqId')
    expect(payload).toEqual({
      orgId: '',
      orgName: '甲公司',
      transactorName: '',
      transactorPhone: '',
      remark: ''
    })
  })
})

describe('buildSealRelevancePayload：关联主体更新载荷', () => {
  it('仅传主键与变更字段（后端 update 为选择性更新）', () => {
    expect(buildSealRelevancePayload(7001, 9001)).toEqual({ seqId: 7001, relevanceEntity: 9001 })
  })
})

/* ------------------------------------------------------------------ */
/* 五、状态映射与操作显隐                                               */
/* ------------------------------------------------------------------ */

describe('resolveSealTypeName：印章类别名称映射', () => {
  it('六类映射与未知回退（对齐旧 transformedSealList）', () => {
    expect(resolveSealTypeName(101)).toBe('企业-公章')
    expect(resolveSealTypeName(105)).toBe('企业-其他章')
    expect(resolveSealTypeName(201)).toBe('法人章')
    expect(resolveSealTypeName('103')).toBe('企业-合同专用章')
    expect(resolveSealTypeName(999)).toBe('未知类型')
    expect(resolveSealTypeName('')).toBe('未知类型')
    expect(resolveSealTypeName(null)).toBe('未知类型')
  })

  it('T-0065 铁律④：sealType 为 undefined 时同样回退未知类型（不误判为类别 0）', () => {
    expect(resolveSealTypeName(undefined)).toBe('未知类型')
  })
})

describe('启停用状态与操作显隐', () => {
  it('isEnabledState / formatEnableState 按 state == 1 判定', () => {
    expect(isEnabledState(1)).toBe(true)
    expect(isEnabledState('1')).toBe(true)
    expect(isEnabledState(0)).toBe(false)
    expect(formatEnableState(1)).toBe('已启用')
    expect(formatEnableState(0)).toBe('已停用')
    expect(formatEnableState(null)).toBe('已停用')
  })

  it('T-0065 铁律④：state 为空串/null/undefined 时判定为未启用（裸 Number("")===0 不误判）', () => {
    expect(isEnabledState('')).toBe(false)
    expect(isEnabledState(null)).toBe(false)
    expect(isEnabledState(undefined)).toBe(false)
    // 展示口径保持旧前端：state==1 已启用、其余（含空串）已停用
    expect(formatEnableState('')).toBe('已停用')
  })

  it('催办/撤销仅在签署中（flowStatus == 1）显隐', () => {
    expect(canUrgeOrRevokeSignFlow(1)).toBe(true)
    expect(canUrgeOrRevokeSignFlow('1')).toBe(true)
    expect(canUrgeOrRevokeSignFlow(2)).toBe(false)
    expect(canUrgeOrRevokeSignFlow(3)).toBe(false)
  })

  it('解约仅在已完成（flowStatus == 2）显隐', () => {
    expect(canRescindSignFlow(2)).toBe(true)
    expect(canRescindSignFlow(1)).toBe(false)
    expect(canRescindSignFlow(undefined)).toBe(false)
  })

  it('T-0065 铁律④：flowStatus 为空串时催办/撤销/解约均不显隐', () => {
    expect(canUrgeOrRevokeSignFlow('')).toBe(false)
    expect(canRescindSignFlow('')).toBe(false)
  })
})

describe('canDisableRow / canEnableRow：操作列启停按钮显隐（T-0065 铁律④）', () => {
  it('state 非空且为 1 才显「停用」，非空且为 0 才显「启用」', () => {
    expect(canDisableRow(1)).toBe(true)
    expect(canDisableRow('1')).toBe(true)
    expect(canDisableRow(0)).toBe(false)
    expect(canEnableRow(0)).toBe(true)
    expect(canEnableRow('0')).toBe(true)
    expect(canEnableRow(1)).toBe(false)
  })

  it('state 为空串/null/undefined 时两个按钮都不渲染（修复旧 v-else 误显「启用」）', () => {
    for (const empty of ['', null, undefined]) {
      expect(canDisableRow(empty)).toBe(false)
      expect(canEnableRow(empty)).toBe(false)
    }
  })
})

describe('truncateText：文本截断（复刻旧 truncate）', () => {
  it('超长截断并追加省略号', () => {
    expect(truncateText('一二三四五六七八九十十一二', 12)).toBe('一二三四五六七八九十十一...')
  })

  it('未超长原样返回，空值归一为空串', () => {
    expect(truncateText('短文本', 12)).toBe('短文本')
    expect(truncateText(null, 12)).toBe('')
    expect(truncateText(undefined, 12)).toBe('')
  })
})

describe('formatDateValue：日期格式化', () => {
  it('输出零填充 YYYY-MM-DD', () => {
    expect(formatDateValue(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(formatDateValue(new Date(2026, 10, 9))).toBe('2026-11-09')
  })
})

/* ------------------------------------------------------------------ */
/* 六、路由表回归（LI-104-①）                                           */
/* ------------------------------------------------------------------ */

describe('T-0029 路由单测：/signatureManagement 根路由与 5 条子路由', () => {
  function createTestRouter() {
    return createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: { template: '<div><router-view /></div>' },
          children: signatureRoutes
        }
      ]
    })
  }

  it('LI-104-①：根路由重定向至 /signatureManagement/SignRecord（修旧 index.js:10 死重定向）', () => {
    const router = createTestRouter()
    const rootResolved = router.resolve('/signatureManagement')
    expect(rootResolved.name).toBe('SignatureManagementRoot')
    expect((signatureRoutes[0] as { redirect?: string }).redirect).toBe(
      '/signatureManagement/SignRecord'
    )
  })

  it('共 6 条路由，5 条子路由名称与标题逐条对齐任务卡 §3.1', () => {
    const router = createTestRouter()
    const expected: Array<{ path: string; name: string; title: string }> = [
      { path: '/signatureManagement/SignRecord', name: 'SignRecord', title: '签章记录' },
      { path: '/signatureManagement/SignSetting', name: 'SignSetting', title: '签章设置' },
      { path: '/signatureManagement/SealSetting', name: 'SealSetting', title: '印章设置' },
      { path: '/signatureManagement/EntitySetting', name: 'EntitySetting', title: '签章主体设置' },
      {
        path: '/signatureManagement/SignFlowManage',
        name: 'SignFlowManage',
        title: '签章流程管理'
      }
    ]
    expect(signatureRoutes).toHaveLength(6)
    for (const item of expected) {
      const resolved = router.resolve(item.path)
      expect(resolved.name).toBe(item.name)
      expect(resolved.meta.title).toBe(item.title)
      // 每个子路由均嵌套在外壳父级之下（matched 含外壳父级）
      expect(resolved.matched.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('签署状态选项与默认勾选对齐旧 SignFlowManage.vue:164,235-241', () => {
    expect(SIGN_FLOW_STATUS_OPTIONS.map((item) => item.value)).toEqual([1, 2, 3, 5, 7])
    expect(SIGN_FLOW_STATUS_OPTIONS[0]).toEqual({ value: 1, text: '签署中' })
  })
})
