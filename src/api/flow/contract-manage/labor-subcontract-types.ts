/**
 * 劳务分包合同流程（/flow/LaborSubcontract）接口与表单强类型契约（任务卡 T-0100）
 *
 * 三方源码穿透依据（只读）：
 * - 流程入库/详情 DTO：
 *   - backend/.../busi/controller/LaborSubcontractController.java:15-43
 *   - backend/.../busi/domain/ContractLaborsub.java:6-439
 *   - backend/.../busi/dto/LaborSubcontractExtend.java:9-29
 *   - backend/.../busi/dto/WfLaborSubcontract.java:10-16
 *   - backend/.../resources/mapper/busi/ContractLaborsubMapper.xml:4-104
 * - Word 合同生成 DTO 与模板：
 *   - backend/.../documentGenerate/controller/ContractGenerateController.java:15-31
 *   - backend/.../documentGenerate/domain/LaborSubcontract.java:14-261
 *   - backend/.../resources/templates/documentGenerator/laborSubcontract.ftl
 * - 旧前端表单：
 *   - frontend/src/views/flow/form/contract_generate/LaborSubcontract.vue:1131-1688,1986-2362
 *
 * 注意：后端全局 Jackson2Object 将 JSON 中的 null 序列化为空字符串 ""，
 * 数值与主键字段统一使用宽类型承载并在纯函数中显式做非空守卫。
 */

import type { ContractAttachFileItem } from './types'

/** 合同价款方式编码：0 固定总价合同（①） / 1 固定综合单价合同（②） / 2 其他 */
export type LaborSubcontractPriceMode = '' | '0' | '1' | '2'

/** 验收质量评定编码：0 合格 / 1 优良 */
export type LaborSubcontractQualityLevel = '' | '0' | '1'

/** 支付方式编码：0 银行转账 / 1 银行承兑汇票 / 2 建行E信通 / 3 国内信用证 / 4 其他 */
export type LaborSubcontractPayMethod = '' | '0' | '1' | '2' | '3' | '4'

/** 通用选项结构 */
export interface LaborSubcontractOption<T extends string = string> {
  value: T
  label: string
}

/* ------------------------------------------------------------------ */
/* 一、Word 模板 5 张动态明细表行结构（对齐 laborSubcontract.ftl）          */
/* ------------------------------------------------------------------ */

/** 附件 1：劳务计价清单行（FTL 列表 `jjqd as jjqdM`） */
export interface LaborPricingItem {
  jjqd_index: number | string
  jjqd_gcmc: string
  jjqd_gznr: string
  jjqd_cbdjbhdfy: string
  jjqd_dw: string
  jjqd_sl: string
  jjqd_dj: string
  jjqd_je: string
  jjqd_bz: string
}

/** 附件 2：甲方提供材料清单行（FTL 列表 `jftgclqd as jftgclqdM`） */
export interface PartyASuppliedMaterialItem {
  jftgclqd_index: number | string
  jftgclqd_pz: string
  jftgclqd_ggxh: string
  jftgclqd_dw: string
  jftgclqd_tzsl: string
  jftgclqd_dj: string
  jftgclqd_shxs: string
  jftgclqd_bz: string
}

/** 附件 3：甲方调拨材料清单行（FTL 列表 `jfdbclqd as jfdbclqd`） */
export interface PartyATransferredMaterialItem {
  jfdbclqd_index: number | string
  jfdbclqd_pz: string
  jfdbclqd_ggxh: string
  jfdbclqd_dw: string
  jfdbclqd_tzsl: string
  jfdbclqd_dj: string
  jfdbclqd_bz: string
}

/** 附件 4：甲方提供机械设备清单行（FTL 列表 `jftgjxsbqd as jftgjxsbqd`） */
export interface PartyAEquipmentItem {
  jftgjxsbqd_index: number | string
  jftgjxsbqd_sbmc: string
  jftgjxsbqd_ggxh: string
  jftgjxsbqd_dw: string
  jftgjxsbqd_sl: string
  jftgjxsbqd_dcsj: string
  jftgjxsbqd_bz: string
}

/** 附件 5：乙方投入主要人员表行（FTL 列表 `yftrzyryb as yftrzyryb`） */
export interface PartyBPersonnelItem {
  yftrzyryb_index: number | string
  yftrzyryb_gwhgz: string
  yftrzyryb_xm: string
  yftrzyryb_sfzh: string
  yftrzyryb_cnwyj: string
  yftrzyryb_dcsj: string
  yftrzyryb_bz: string
}

/* ------------------------------------------------------------------ */
/* 二、双套后端 DTO 共用的 73 项合同业务主体字段                           */
/* ------------------------------------------------------------------ */

/**
 * ContractLaborsub（流程表）与 documentGenerate/LaborSubcontract（Word 模板）
 * 同名合同主体业务字段集合（共 73 项，均按后端 String 契约传输）
 */
export interface LaborSubcontractCoreFields {
  /** 项目全称 */
  xmqc: string
  /** 合同甲方 */
  htjf: string
  /** 合同乙方 */
  htyf: string
  /** 工程名称 */
  gcmc: string
  /** 工程地点 */
  gcdd: string
  /** 劳务分包作业名称 */
  lwfbzymc: string
  /** 劳务分包桩号范围 */
  lwfbzhfw: string
  /** 劳务分包施工部位 */
  lwfbsgbw: string
  /** 劳务分包内容 */
  lwfbnr: string
  /** 增值税税率(%) */
  zzssl: string
  /** 合同价款方式（后端存储值：① / ② / 自定义文本） */
  htjk: string
  /** 暂定合同总价 */
  zdhtzj: string
  /** 大写暂定合同总价 */
  zdhtzjcn: string
  /** 合同起始日期（YYYY-MM-DD） */
  htqsrq: string
  /** 合同终止日期（默认“项目完工止”） */
  htzzrq: string
  /** 交工验收质量评定（合格 / 优良） */
  jgyszlpd: string
  /** 竣工验收质量评定（合格 / 优良） */
  jgyspdzl: string
  /** 缺陷责任期（年） */
  qxzrq: string
  /** 逾期交工违约金（元/天） */
  yqjgwyj: string
  /** 专职安全员人数 */
  zzaqyrs: string
  /** 兼职安全员人数 */
  jzaqyrs: string
  /** 总应配备安全员人数 */
  zypbaqyrs: string
  /** 安全生产事故偿付限期（工作日） */
  aqscsgcfxq: string
  /** 临时计日工单价 */
  lsjrgdj: string
  /** 合同约定范围外损耗材料价（市场价倍数） */
  htydfwwshclj: string
  /** 材料丢失损坏赔偿价（市场价倍数） */
  cldsshpcj: string
  /** 乙方工具设备不足违约金（合同总价百分比） */
  yfgjsbbzwyj: string
  /** 履约保证金交纳期限 */
  lybzjjnqx: string
  /** 履约保证金占合同总价比例(%) */
  lybzjzhtzjbl: string
  /** 履约保证金金额（由 zdhtzj * lybzjzhtzjbl / 100 计算） */
  lybzj: string
  /** 质量保证金占完工结算总价比例(%) */
  zlbzjzwgjszjbl: string
  /** 质量保证金占中期计量结算款比例(%) */
  zlbzjzzqjljskbl: string
  /** 安全生产投入保证金占中期计量结算款比例(%) */
  aqsctrbzjzzqjljskbl: string
  /** 安全事故保证金外费用补足限期 */
  aqsgbzjwfybzxq: string
  /** 农民工工资保证金占中期计量结算款比例(%) */
  nmggzbzjzzqjljskbl: string
  /** 农民工工资保证金补足限期 */
  nmggzbzjbzxq: string
  /** 每月中期结算日期（1-31） */
  myzqjsrq: string
  /** 支付方式（后端存储值：银行转账 / 银行承兑汇票 / 建行E信通 / 国内信用证 / 自定义文本） */
  zffs: string
  /** 最高支付比例(%) */
  zgzfbl: string
  /** 乙方延迟清场违约金（元/天） */
  yfycqcwyj: string
  /** 限期确认完工劳务数量及计价 */
  qrwglwsljjjxq: string
  /** 本合同签订地点 */
  bhtqddd: string
  /** 甲方法定代表人 */
  jffddbr: string
  /** 甲方纳税人识别号 */
  jfnsrsbh: string
  /** 甲方银行类别 */
  jfyhlb: string
  /** 甲方开户银行 */
  jfkhyh: string
  /** 甲方开户行行号 */
  jfkhhhh: string
  /** 甲方开户行账号 */
  jfkhhzh: string
  /** 甲方法人住所地 */
  jffrzsd: string
  /** 甲方通讯地址 */
  jftxdz: string
  /** 甲方邮政编码 */
  jfyzbm: string
  /** 甲方联系电话 */
  jflxdh: string
  /** 甲方收发电子邮件地址 */
  jfsfdzyjdz: string
  /** 甲方项目部住所地 */
  jfxmbzsd: string
  /** 乙方法定代表人 */
  yffddbr: string
  /** 乙方纳税人识别号 */
  yfnsrsbh: string
  /** 乙方银行类别 */
  yfyhlb: string
  /** 乙方开户银行 */
  yfkhyh: string
  /** 乙方开户行行号 */
  yfkhhhh: string
  /** 乙方开户行账号 */
  yfkhhzh: string
  /** 乙方法人住所地 */
  yffrzsd: string
  /** 乙方通讯地址 */
  yftxdz: string
  /** 乙方邮政编码 */
  yfyzbm: string
  /** 乙方联系电话 */
  yflxdh: string
  /** 乙方收发电子邮件地址 */
  yfsfdzyjdz: string
  /** 乙方纳税人资格 */
  yfnsrzg: string
  /** 附件抬头：项目名称 */
  xmmc: string
  /** 附件抬头：项目地点 */
  xmdd: string
  /** 附件抬头：劳务单位 */
  lwdw: string
  /** 签订日期-年 */
  year: string
  /** 签订日期-月 */
  month: string
  /** 签订日期-日 */
  day: string
  /** 委托人（后端两套 DTO 预留，旧模板未展示） */
  wtr: string
  /** 委托人身份证号（后端两套 DTO 预留，旧模板未展示） */
  wtrsfzh: string
  /** 委托人联系电话（后端两套 DTO 预留，旧模板未展示） */
  wtrlxdh: string
}

/* ------------------------------------------------------------------ */
/* 三、流程入库 / 详情 DTO（busi/dto/WfLaborSubcontract）                  */
/* ------------------------------------------------------------------ */

/**
 * 流程业务实体扩展（对齐 LaborSubcontractExtend.java + ContractLaborsub.java）
 * 注意字段名差异：流程库表列 gcmc_gcmcjhtd 对应 Java 属性 `gcmcGcmcjhtd`，
 * 而 Word 模板 Java 类对应属性为 `gcmcjhtd`。
 */
export interface LaborSubcontractExtendDto extends Partial<LaborSubcontractCoreFields> {
  wfInstId?: number | string | null
  wfCode?: string
  entId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
  createTime?: number | string | null
  finishState?: number | string | null
  finishTime?: number | string | null
  /** 合同签订日期（ContractLaborsub.java:390） */
  htqdrq?: string
  /** 工程名称及合同段（ContractLaborsub.java:406，数据库列 gcmc_gcmcjhtd） */
  gcmcGcmcjhtd?: string
}

/**
 * 流程基础信息（严格对齐后端 modules/wf/dto/WfBaseMsg.java:13-20 的精确 6 字段）
 * 不包含 applyManName / orgName（两者仅由 ContractLaborsubMapper.xml 查询返回于 laborSubcontractExtend）。
 */
export interface LaborSubcontractWfBaseMsg {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  isHide?: number | string
}

/** 详情接口响应信封（GET /busi/laborSubcontractController/info，兼容 Jackson2Object null -> ""） */
export interface LaborSubcontractDetail {
  wfBaseMsg?: LaborSubcontractWfBaseMsg | ''
  laborSubcontractExtend?: LaborSubcontractExtendDto | ''
}

/** 保存/提交请求信封（POST /busi/laborSubcontractController/{save,submit}） */
export interface LaborSubcontractSavePayload {
  wfBaseMsg: LaborSubcontractWfBaseMsg
  laborSubcontractExtend: LaborSubcontractExtendDto
}

/* ------------------------------------------------------------------ */
/* 四、Word 合同生成 DTO（documentGenerate/domain/LaborSubcontract）       */
/* ------------------------------------------------------------------ */

/**
 * POST /contract/generate/laborSubcontract JSON 请求体
 * 严格对齐 documentGenerate/domain/LaborSubcontract.java:15-258 与 laborSubcontract.ftl
 */
export interface LaborSubcontractWordParams extends LaborSubcontractCoreFields {
  /** 工程名称及合同段（documentGenerate/LaborSubcontract.java:160 与 FTL `${laborSubcontract.gcmcjhtd}`） */
  gcmcjhtd: string
  /** 劳务计价清单合计金额（documentGenerate/LaborSubcontract.java:246 与 FTL `${laborSubcontract.jjqd_hjje}`） */
  jjqd_hjje: string
  /** 劳务计价清单 */
  jjqd: LaborPricingItem[]
  /** 甲方提供材料清单 */
  jftgclqd: PartyASuppliedMaterialItem[]
  /** 甲方调拨材料清单 */
  jfdbclqd: PartyATransferredMaterialItem[]
  /** 甲方提供机械设备清单 */
  jftgjxsbqd: PartyAEquipmentItem[]
  /** 乙方投入主要人员表 */
  yftrzyryb: PartyBPersonnelItem[]
}

/** Word 合同导出结果 */
export interface LaborSubcontractWordExportResult {
  blob: Blob
  filename: string
}

/* ------------------------------------------------------------------ */
/* 五、前端强类型表单状态（供 Slice B 章节组件与 Slice C 视图消费）          */
/* ------------------------------------------------------------------ */

/** 劳务分包合同表单完整前端状态 */
export interface LaborSubcontractFormState extends Omit<
  LaborSubcontractCoreFields,
  'htjk' | 'jgyszlpd' | 'jgyspdzl' | 'zffs' | 'year' | 'month' | 'day' | 'zdhtzjcn' | 'lybzj'
> {
  /* ---- 流程基础元数据 ---- */
  wfInstId: string
  wfId: string
  wfTitle: string
  importance: string
  isHide: string
  nextStaffId: string
  applyMan: string
  applyManName: string
  orgName: string
  applyDate: string
  finishState: string

  /* ---- 合同签订日期与编码/名称联动字段 ---- */
  /** 合同签订日期（YYYY-MM-DD） */
  htqdrq: string
  /** 合同价款方式编码：'' | '0' | '1' | '2' */
  htjk: LaborSubcontractPriceMode
  /** 合同价款方式展示名/“其他”自定义文本 */
  htjkName: string
  /** 交工验收质量评定编码：'' | '0' | '1' */
  jgyszlpd: LaborSubcontractQualityLevel
  /** 交工验收质量评定展示名 */
  jgyszlpdName: string
  /** 竣工验收质量评定编码：'' | '0' | '1' */
  jgyspdzl: LaborSubcontractQualityLevel
  /** 竣工验收质量评定展示名 */
  jgyspdzlName: string
  /** 支付方式编码：'' | '0' | '1' | '2' | '3' | '4' */
  zffs: LaborSubcontractPayMethod
  /** 支付方式展示名/“其他”自定义文本 */
  zffsName: string
  /** 工程名称及合同段（统一承载，保存映 gcmcGcmcjhtd、Word 映 gcmcjhtd） */
  gcmcjhtd: string

  /* ---- 5 张动态明细表与兼容附件列表 ---- */
  itemsLwjjqd: LaborPricingItem[]
  itemsJftgclqd: PartyASuppliedMaterialItem[]
  itemsJfdbclqd: PartyATransferredMaterialItem[]
  itemsJftgjxsbqd: PartyAEquipmentItem[]
  itemsYftrzyryb: PartyBPersonnelItem[]
  attaches: ContractAttachFileItem[]
}

/** 表单校验结果 */
export interface LaborSubcontractValidationResult {
  valid: boolean
  field?: keyof LaborSubcontractFormState
  message: string
}
