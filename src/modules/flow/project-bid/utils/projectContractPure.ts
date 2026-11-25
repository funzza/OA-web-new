/**
 * 项目合同担保申请表单模型、分节配置与提交载荷纯函数
 */

import type { UploadedFileItem } from '@/api/file'
import type { ProjectBidFlowPayload, ProjectBidWfBaseMsg } from '@/api/flow/project-bid'
import type { FlowSectionItem } from '@/flow/types'
import { toLegacyTimestamp } from './projectBidPure'

/** 项目合同担保申请表单模型 */
export type ProjectContractFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  projectName: string
  projectAddress: string
  guaranteeWay: string | number
  guaranteeWayName: string
  projectId: string | number
  guaranteeTypeName: string
  guaranteeType: string | number
  openDate: string
  insuranceGuarantee: string
  tenderBondPaid: string | number
  tenderSecurityPayer: string
  successfulBiddert: string
  successfulDate: string
  transferDate: string
  paymentDate: string
  successfulPrice: string | number
  bidWinningPeriod: string | number
  biddingFile: string
  guaranteeMoney: string | number
  guaranteePeriod: string
  guaranteeFee: string
  guaranteePayer: string
  pidAmount: string | number
  inName: string
  inAccount: string
  inBank: string
  outName: string
  outAccount: string
  outBank: string
  outMoney: string | number
}

export const PROJECT_CONTRACT_WAN_KEYS = [
  'guaranteeMoney',
  'successfulPrice',
  'pidAmount',
  'outMoney',
  'tenderBondPaid'
] as const

export const PROJECT_CONTRACT_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与申请人信息' },
  {
    id: 'section-project',
    number: '02',
    title: '项目与中标信息',
    subtitle: '选择项目并填写开标与中标信息'
  },
  {
    id: 'section-guarantee',
    number: '03',
    title: '投保与担保信息',
    subtitle: '担保方式、金额、期限与费用明细'
  },
  {
    id: 'section-out-account',
    number: '04',
    title: '转出账户信息',
    subtitle: '转出账号与转款信息'
  },
  {
    id: 'section-in-account',
    number: '05',
    title: '转入账户信息',
    subtitle: '转入账号与开户行信息'
  },
  { id: 'section-attach', number: '06', title: '附件区域', subtitle: '相关担保材料上传与查看' }
]

export function createProjectContractForm(): ProjectContractFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    projectName: '',
    projectAddress: '',
    guaranteeWay: '',
    guaranteeWayName: '',
    projectId: '',
    guaranteeTypeName: '',
    guaranteeType: '',
    openDate: '',
    insuranceGuarantee: '',
    tenderBondPaid: '',
    tenderSecurityPayer: '',
    successfulBiddert: '',
    successfulDate: '',
    transferDate: '',
    paymentDate: '',
    successfulPrice: '',
    bidWinningPeriod: '',
    biddingFile: '',
    guaranteeMoney: '',
    guaranteePeriod: '',
    guaranteeFee: '',
    guaranteePayer: '',
    pidAmount: '',
    inName: '',
    inAccount: '',
    inBank: '',
    outName: '',
    outAccount: '',
    outBank: '',
    outMoney: ''
  }
}

export function buildProjectContractPayload(
  form: ProjectContractFormModel,
  attachs: UploadedFileItem[],
  wfTitle: string,
  nextStaffId?: string | number | null
): ProjectBidFlowPayload {
  const resolvedNextStaffId = nextStaffId ?? form.nextStaffId ?? ''
  const wfBaseMsg: ProjectBidWfBaseMsg = {
    wfId: form.wfId,
    wfTitle,
    importance: form.importance,
    nextStaffId: resolvedNextStaffId
  }
  return {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle,
    importance: form.importance,
    nextStaffId: resolvedNextStaffId,
    applyManName: form.applyManName,
    projectName: form.projectName,
    projectAddress: form.projectAddress,
    guaranteeWay: form.guaranteeWay,
    guaranteeWayName: form.guaranteeWayName,
    projectId: form.projectId,
    guaranteeTypeName: form.guaranteeTypeName,
    guaranteeType: form.guaranteeType,
    openDate: toLegacyTimestamp(form.openDate),
    insuranceGuarantee: form.insuranceGuarantee,
    tenderBondPaid: form.tenderBondPaid,
    tenderSecurityPayer: form.tenderSecurityPayer,
    successfulBiddert: form.successfulBiddert,
    successfulDate: toLegacyTimestamp(form.successfulDate),
    transferDate: toLegacyTimestamp(form.transferDate),
    paymentDate: toLegacyTimestamp(form.paymentDate),
    successfulPrice: form.successfulPrice,
    bidWinningPeriod: form.bidWinningPeriod,
    biddingFile: form.biddingFile,
    guaranteeMoney: form.guaranteeMoney,
    guaranteePeriod: form.guaranteePeriod,
    guaranteeFee: form.guaranteeFee,
    guaranteePayer: form.guaranteePayer,
    pidAmount: form.pidAmount,
    inName: form.inName,
    inAccount: form.inAccount,
    inBank: form.inBank,
    outName: form.outName,
    outAccount: form.outAccount,
    outBank: form.outBank,
    outMoney: form.outMoney,
    attachs,
    wfBaseMsg
  }
}
