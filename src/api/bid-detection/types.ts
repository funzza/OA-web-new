/**
 * 投标管理与检测业务管理模块接口类型（任务卡 T-0030）
 * 集中定义行级契约类型，规避 D18 单文件 400 行门禁；
 * 消费方仍从 '@/api/bid-detection' 引入（index.ts 再导出）。
 *
 * T-0069 Slice A-1：全量清除索引签名，字段逐项对照后端 Java/Mapper.xml 与旧前端页面定义。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/bid/Manage.vue:111-121,172-184（查询参数与列表字段）
 * - src/views/bid/Detail.vue:198-270,318-484,560-598（详情表单、outfee、sealUses、licUses）
 * - src/views/bid/Edit.vue:318-484,679-710（编辑表单与提交体）
 * - src/components/Business/ProjectModal/ProjectModal.vue:169-177（选单 registrant/keyword）
 * - src/views/detectionServiceManagement/index.vue:135-144,181-189（检测列表）
 * - src/views/detectionServiceManagement/detail.vue:217-297,314-407（检测详情）
 *
 * 对照后端：
 * - busi/controller/BidController.java（/busi/bid/*）
 * - busi/dto/BidDto.java、busi/domain/StmBid.java、StmBidOutfee.java、StmBidAptitude.java
 * - busi/dto/StmBidAptitudeExtend.java、BidAttach.java、StmSealUseExtend.java、StmLicenceUseExtend.java
 * - busi/dto/WfSealUse.java、WfLicenceUse.java、StmLicenceListDto.java
 * - busi/domain/StmLicenceList.java、StmSealUse.java、StmLicenceUse.java
 * - busi/controller/LabccController.java（/busi/lab/*）
 * - busi/controller/LabCcSubjectReportController.java（/busi/lab/subjectReport/*）
 * - busi/domain/StmLabCc.java、StmLabCcSubject.java、StmLabCcSubjectReport.java
 * - busi/dto/LabCcDetailDto.java
 * - resources/mapper/busi/StmBidMapper.xml、StmBidAptitudeMapper.xml、StmSealUseMapper.xml、
 *   StmSealAttachMapper.xml、StmLicenceUseMapper.xml、StmLicenceListMapper.xml、
 *   StmLabCcMapper.xml、StmLabCcSubjectMapper.xml、StmLabCcSubjectReportMapper.xml
 */

/** 通用文件元数据（后端 FileInfo：fileId/fileName/filePath；url 为前端拼接的预览地址） */
export interface BidDetectionFileItem {
  fileId?: number | string
  fileName?: string
  filePath?: string
  url?: string
}

/* ------------------------------------------------------------------ */
/* 一、投标管理（/busi/bid/*）                                          */
/* ------------------------------------------------------------------ */

/**
 * 投标项目分页行（BidDto，含省份/城市/字典/登记人名等展示字段）
 * 字段全集 = StmBid.java 实体列 + StmBidMapper.xml:35-58 baseSql 的关联展示列
 * （provinceName/cityName/entName/tenderMethodName/projectCateName/registrantName/
 * createManName/modifyManName）；主键与 Long 列保留 number | string 联合
 */
export interface BidPageItem {
  bidId?: number | string
  wfInstId?: number | string
  entId?: number | string
  projectCode?: string
  projectName?: string
  projectCate?: string
  isProvince?: number | string
  province?: number | string
  city?: number | string
  tenderMethod?: string
  tenderee?: string
  projectCost?: number | string
  otherRequest?: string
  projectOverview?: string
  biddingUrl?: string
  bidOpenDate?: string
  registrant?: number | string
  regDate?: string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
  finishState?: number | string
  finishTime?: string
  projectCateName?: string
  tenderMethodName?: string
  provinceName?: string
  cityName?: string
  entName?: string
  registrantName?: string
  createManName?: string
  modifyManName?: string
}

/**
 * 投标项目查询参数（POST /busi/bid/page，后端 BidController.java:120-124 收 Map<String,String>）
 * 旧 Manage.vue:111-121 paramData（恒带 finishState:1）；筛选项全集对齐
 * StmBidMapper.xml:61-165 filter 片段真实条件键；选单弹窗另传 registrant/keyword
 * （旧 ProjectModal.vue:169-177），统计明细另传 statType/tenderMethod/province/city/
 * dateMod/someYear（src/modules/stat 的 BidStatParams，随明细一并提交）
 */
export interface BidManagePageParams {
  projectName?: string
  projectCode?: string
  projectCate?: string
  registrantName?: string
  startTime?: string
  endTime?: string
  /** 旧 paramData 常驻值：流程状态 1（接口契约零改动，原样保留） */
  finishState?: number | string
  /** 登记人 userId（选单弹窗筛选，StmBidMapper.xml:71-73） */
  registrant?: number | string
  /** 项目名称/编号模糊关键字（选单弹窗筛选，StmBidMapper.xml:87-91） */
  keyword?: string
  /** 招标方式（统计明细筛选，StmBidMapper.xml:105-107） */
  tenderMethod?: string
  /** 省份 areaId（统计明细筛选，StmBidMapper.xml:113-115） */
  province?: number | string
  /** 城市 areaId（统计明细筛选，StmBidMapper.xml:117-119） */
  city?: number | string
  /** 省内外标志 1 省内 2 省外（StmBidMapper.xml:109-111） */
  isProvince?: number | string
  /** 所属企业（后端缺省自动取当前登录企业，StmBidServiceImpl.java:454-456） */
  entId?: number | string
  /** 部门 orgId（StmBidMapper.xml:121-123） */
  orgId?: number | string
  /** 部门名称模糊匹配（StmBidMapper.xml:125-127） */
  orgName?: string
  /** 去重标记：1 时排除已有开标结果的项目（StmBidMapper.xml:130-132） */
  flag?: number | string
  /** 统计维度标记（统计明细随请求提交，后端 filter 不消费，旧页原样携带） */
  statType?: number | string
  /** 时间段类型（统计明细，StmBidMapper.xml:152-160） */
  dateMod?: number | string
  /** 统计年份（统计明细，StmBidMapper.xml:162-164） */
  someYear?: number | string
  pageNo?: number
  pageSize?: number
}

/**
 * 招标公告截图附件行（BidAttach = FileInfo + attachType）
 * fileId / fileName 为必填（对齐通用组件 OaAttachmentUpload 的 UploadedFileItem 契约）
 * url 为前端拼接的预览地址（旧 Detail.vue:657）
 */
export interface BidAttachItem {
  fileId: number | string
  fileName: string
  filePath?: string
  url?: string
  /** 附件类型（后端 BidAttach.attachType，StmBidServiceImpl.java:405 赋值） */
  attachType?: number | string
}

/** 费用支出明细（StmBidOutfee，旧 form.outfee 四个可编辑字段） */
export interface BidOutfee {
  bidId?: number | string
  ohterFee?: number | string
  costIncome?: number | string
  partnerUnit?: string
  partnerRela?: string
  regFee?: number | string
  notarialFee?: number | string
  travelFee?: number | string
  legalFee?: number | string
  builderFee?: number | string
  partnerType?: number | string
  partnerDesc?: string
}

/** 流程基础信息（WfBaseMsg，旧 form.wfBaseMsg 随提交体透传） */
export interface BidWfBaseMsg {
  importance?: number | string
  wfTitle?: string
  wfId?: number | string
  wfInstId?: number | string
  /** 下一环节处理员工ID（后端 WfBaseMsg.nextStaffId） */
  nextStaffId?: number | string
  /** 是否隐私流程（后端 WfBaseMsg.isHide） */
  isHide?: number | string
}

/**
 * 公章使用申请明细（StmSealUseExtend）
 * 字段 = StmSealUse.java 实体列 + StmSealUseMapper.xml:39-57 othersql 关联展示列
 * （isProjectName/projectCode/projectName/applyManName/sealName/orgName）
 */
export interface BidSealUseCore {
  wfInstId?: number | string
  wfCode?: string
  entId?: number | string
  isProject?: number | string
  isSelfSupportingProject?: number | string
  bidId?: number | string
  practiceSeal?: string
  useDesc?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  isProjectName?: string
  projectCode?: string
  projectName?: string
  applyManName?: string
  sealName?: string
  orgName?: string
}

/** 公章使用明细行（WfSealUse：sealUse + sealDescs/sealDescsName + fileInfos + wfBaseMsg） */
export interface BidSealUseItem {
  sealUse?: BidSealUseCore
  /** 公章字典编码列表（后端 StmSealRecord.sealDesc，StmSealUseServiceImpl.java:206） */
  sealDescs?: string[]
  /** 公章名称列表（字典 valueName，StmSealUseServiceImpl.java:209） */
  sealDescsName?: string[]
  /** 前端拼接后的公章名称（旧 Detail.vue:589-594，两个空格拼接） */
  sealNames?: string
  /** 用章附件（后端 FileInfo，StmSealAttachMapper.xml:13-18 findSealAttach） */
  fileInfos?: BidDetectionFileItem[]
  /** 流程基础信息（后端 WfSealUse.wfBaseMsg，StmSealUseServiceImpl.java:198） */
  wfBaseMsg?: BidWfBaseMsg
}

/**
 * 证照使用清单行（StmLicenceListDto = StmLicenceList + ownerName/cateName/professionalName/dayFee）
 * 字段见 StmLicenceList.java:11-41 与 StmLicenceListMapper.xml:16-26 listLicences
 * 备注列真值说明：后端字段为 note，旧前端表格列 key 为 remark（Detail.vue:477 / Edit.vue:476，
 * b-table 按 key 取 item.remark，后端响应无该键，旧页该列恒为空），两字段一并保留可选
 */
export interface BidLicenceRow {
  seqId?: number | string
  wfInstId?: number | string
  licenceId?: number | string
  licenceName?: string
  licenceNum?: number | string
  needOriginal?: number | string
  /** 后端备注字段真值（StmLicenceList.note，列名 note） */
  note?: string
  /** 旧前端展示列消费键（Detail.vue:477 备注说明列，后端响应不返回） */
  remark?: string
  ownerName?: string
  professionalName?: string
  cateName?: string
  dayFee?: number | string
}

/**
 * 证照使用申请明细（StmLicenceUseExtend）
 * 字段 = StmLicenceUse.java 实体列 + StmLicenceUseMapper.xml:21-34 baseSql 关联展示列
 * （projectCode/projectName/applyManName/orgName）
 */
export interface BidLicenceUseCore {
  wfInstId?: number | string
  entId?: number | string
  isProject?: number | string
  bidId?: number | string
  useTime?: string
  backTime?: string
  useDay?: number | string
  useDesc?: string
  isAllBack?: number | string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  projectCode?: string
  projectName?: string
  applyManName?: string
  orgName?: string
}

/** 证照使用明细行（WfLicenceUse：licenceUse + licences + wfBaseMsg） */
export interface BidLicenceUseItem {
  licenceUse?: BidLicenceUseCore
  licences?: BidLicenceRow[]
  /** 流程基础信息（后端 WfLicenceUse.wfBaseMsg，StmLicenceUseServiceImpl.java:190） */
  wfBaseMsg?: BidWfBaseMsg
}

/** 投标项目资质行（StmBidAptitudeExtend，StmBidAptitudeMapper.xml:16-24 queryByBidId） */
export interface BidAptitudeItem {
  seqId?: number | string
  bidId?: number | string
  aptitudeCate?: number | string
  aptitudeProfession?: number | string
  aptitudeLevel?: number | string
  aptitudeLevel1?: number | string
  aptitudeCateName?: string
  aptitudeProfessionName?: string
  aptitudeLevelName?: string
  aptitudeLevel1Name?: string
}

/** 投标项目详情（GET /busi/bid/getBid 的 data，后端 BidDto） */
export interface BidDetail extends BidPageItem {
  attachs?: BidAttachItem[]
  outfee?: BidOutfee
  wfBaseMsg?: BidWfBaseMsg
  /** 项目资质（后端 StmBidAptitudeExtend，StmBidServiceImpl.java:437-439） */
  bidAptitudes?: BidAptitudeItem[]
  licUses?: BidLicenceUseItem[]
  sealUses?: BidSealUseItem[]
}

/**
 * 投标项目修改提交体（POST /busi/bid/updateBid，后端 @RequestBody BidDto）
 * 字段 = BidDto.java（StmBid 实体列 + 展示名 + attachs/outfee/wfBaseMsg/bidAptitudes/licUses/sealUses）
 * 旧 Edit.vue:679-710 getUploadData：展平表单 + outfee/wfBaseMsg 嵌套 + bidOpenDate 转时间戳
 */
export interface BidUpdatePayload {
  bidId?: number | string
  wfInstId?: number | string
  entId?: number | string
  projectCode?: string
  projectName?: string
  projectCate?: string
  isProvince?: number | string
  province?: number | string
  city?: number | string
  tenderMethod?: string
  tenderee?: string
  projectCost?: number | string
  otherRequest?: string
  projectOverview?: string
  biddingUrl?: string
  bidOpenDate?: number | string
  registrant?: number | string
  regDate?: string
  createManId?: number | string
  modifyManId?: number | string
  deleteMark?: number | string
  finishState?: number | string
  finishTime?: string
  projectCateName?: string
  tenderMethodName?: string
  provinceName?: string
  cityName?: string
  entName?: string
  registrantName?: string
  createManName?: string
  modifyManName?: string
  attachs?: BidAttachItem[]
  outfee?: BidOutfee
  wfBaseMsg?: BidWfBaseMsg
  bidAptitudes?: BidAptitudeItem[]
  licUses?: BidLicenceUseItem[]
  sealUses?: BidSealUseItem[]
}

/* ------------------------------------------------------------------ */
/* 二、检测业务管理（/busi/lab/* 与 /busi/lab/subjectReport/*）            */
/* ------------------------------------------------------------------ */

/**
 * 检测项目列表行（StmLabCc，LabccController.java:137 getList 返回 PageInfo<StmLabCc>）
 * 字段全集见 StmLabCc.java:14-104 实体列；contractTypeName 为详情域展示名
 * （LabCcDetailDto，列表响应不返回，保留可选以兼容历史数据）
 */
export interface LabCcListItem {
  wfInstId?: number | string
  projectId?: number | string
  entId?: number | string
  projectName?: string
  projectAddr?: string
  totalServiceFee?: number | string
  payType?: string
  projectLeader?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  projectContents?: string
  dateContract?: string
  projectFinishState?: number | string
  contractType?: number | string
  contractTypeName?: string
}

/** 检测项目列表查询参数（旧 index.vue:135-144 paramDate；条件键见 StmLabCcMapper.xml:46-73） */
export interface LabCcListParams {
  projectName?: string
  projectLeader?: string
  contractType?: string
  projectFinishState?: string
  dateContractBegin?: string
  dateContractEnd?: string
  pageNo?: number
  pageSize?: number
}

/** 检测项目详情（LabCcDetailDto：StmLabCc + contractTypeName + attaches，LabccController.java:181-187） */
export interface LabCcDetail extends LabCcListItem {
  contractTypeName?: string
  attaches?: BidDetectionFileItem[]
}

/**
 * 检测科目行（StmLabCcSubject，reportState 由后端计算）
 * 字段见 StmLabCcSubject.java:11-46（typeName/reportState 为 @Transient 派生列，
 * StmLabCcSubjectMapper.xml:24-42 selectSubjectList 关联字典补 typeName）
 */
export interface LabCcSubjectItem {
  seqId?: number | string
  projectId?: number | string
  serviceType?: number | string
  typeName?: string
  amount?: number | string
  note?: string
  finishState?: number | string
  /** 0 无已通过审核报告 / 1 有（后端 LabccController.java:161-175 计算） */
  reportState?: number | string
}

/** 检测科目查询参数（旧 detail.vue:346-350，projectId 实传 wfInstId） */
export interface LabCcSubjectParams {
  projectId?: number | string
  pageNo?: number
  pageSize?: number
}

/**
 * 检测报告行（StmLabCcSubjectReport，报告明细/用印记录两接口共用）
 * 字段见 StmLabCcSubjectReport.java:12-79（typeName 为 @Transient，
 * StmLabCcSubjectReportMapper.xml:50-73 selectDetailList 关联字典补 typeName）
 */
export interface LabCcSubjectReportItem {
  wfInstId?: number | string
  subjectId?: number | string
  reportCode?: string
  typeName?: string
  client?: string
  outputTime?: string
  createTime?: string
  finishState?: number | string
  projectName?: string
  subjectName?: string
  remark?: string
  entId?: number | string
  applyMan?: number | string
  applyDate?: string
  finishTime?: string
}

/** 报告明细列表查询参数（旧 detail.vue:333-336，projectId 实传 wfInstId） */
export interface LabCcReportDetailParams {
  projectId?: number | string
  pageNo?: number
  pageSize?: number
}

/** 报告列表查询参数（旧 detail.vue:359-364） */
export interface LabCcReportListParams {
  subjectId?: number | string
  pageNo?: number
  pageSize?: number
}
