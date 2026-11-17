/**
 * 信息发布类流程表单共用类型与路由元信息（任务卡 T-0046）
 * 覆盖 NewsContent 体系 8 路由与红头文件流程，供 usePublishInfoForm /
 * useRedHeadFileForm 两个分片 composable 与各视图共用，严禁分片 Subagent 修改本文件。
 */

import type { UploadedFileItem } from '@/api/file'
import type { PublishInfoOrgItem, PublishInfoReceiveItem } from '@/api/flow/publish-info'

export type { PublishInfoOrgItem, PublishInfoReceiveItem }

/** 通用信息发布 8 路由键（NewsContent 体系，旧 src/router/flow/index.js:232-315） */
export type PublishInfoRouteKey =
  'news' | 'incom' | 'announce' | 'cahier' | 'culture' | 'notice' | 'processexplain' | 'rules'

/** 路由元信息（新前端路由名沿用仓库既有 PascalCase 约定，路径与旧系统严格一致） */
export interface PublishInfoRouteMeta {
  key: PublishInfoRouteKey | 'redheadfile'
  /** 相对路径（挂在 AppShell 子路由下，完整路径为 /<path>） */
  path: string
  routeName: string
  title: string
  /** 旧 Constant.js ignoreAuthPage 白名单（/flow/incom 不在白名单，故为 false） */
  skipMenuAuth: boolean
}

/** 通用信息发布 8 路由元信息（顺序对照任务卡 T-0046 §3 表） */
export const PUBLISH_INFO_COMMON_ROUTES: PublishInfoRouteMeta[] = [
  { key: 'news', path: 'flow/news', routeName: 'NewsFlow', title: '公司新闻', skipMenuAuth: true },
  {
    key: 'incom',
    path: 'flow/incom',
    routeName: 'IncomFlow',
    title: '收文流程',
    skipMenuAuth: true
  },
  {
    key: 'announce',
    path: 'flow/announce',
    routeName: 'AnnounceFlow',
    title: '公告',
    skipMenuAuth: true
  },
  {
    key: 'cahier',
    path: 'flow/cahier',
    routeName: 'CahierFlow',
    title: '会议记录',
    skipMenuAuth: true
  },
  {
    key: 'culture',
    path: 'flow/culture',
    routeName: 'CultureFlow',
    title: '企业文化',
    skipMenuAuth: true
  },
  {
    key: 'notice',
    path: 'flow/notice',
    routeName: 'NoticeFlow',
    title: '通知',
    skipMenuAuth: true
  },
  {
    key: 'processexplain',
    path: 'flow/processexplain',
    routeName: 'ProcessExplainFlow',
    title: '流程说明',
    skipMenuAuth: true
  },
  {
    key: 'rules',
    path: 'flow/rules',
    routeName: 'RulesFlow',
    title: '规章制度',
    skipMenuAuth: true
  }
]

/** 红头文件流程路由元信息（旧 src/router/flow/index.js:300-307） */
export const RED_HEAD_FILE_ROUTE: PublishInfoRouteMeta = {
  key: 'redheadfile',
  path: 'flow/redheadfile',
  routeName: 'RedHeadFileFlow',
  title: '红头文件',
  skipMenuAuth: true
}

/** 404 错误页路由元信息（旧 src/router/error/index.js:4-7，台账 error 模块条目） */
export const PAGE_404_ROUTE_META = {
  path: '404',
  routeName: 'Page404',
  title: '404'
} as const

/**
 * 信息发布流程共用表单模型
 * 字段命名与旧 NewsContent.vue:372-453 / RedHeadFile.vue:356-446 的 form 键一一对应
 * （旧代码包在 { value, state } 中，新实现拍平为直接值，状态由 useFlowState 统一驱动）
 */
export interface PublishInfoFormModel {
  // 流程基础信息（wfBaseMsg 段来源）
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  /** 重要程度，旧默认 '1'（NewsContent.vue:419-421；旧页面无选择器，仅随 wfBaseMsg 提交） */
  importance?: string | number
  nextStaffId?: number | string
  // 申请人信息
  applyMan?: number | string
  applyManName?: string
  applyDate?: string
  // 信息主体（info 段来源）
  infoId?: number | string
  entId?: number | string
  bigCate?: number | string
  infoTitle?: string
  newsType?: string | number
  newsTypeName?: string
  /** 推广平台，多个 keyValue 以英文逗号拼接（StmInfo.java:97-101） */
  promPlatform?: string
  promPlatformName?: string
  remark?: string
  /** 信息内容（富文本，Quill 兼容 HTML） */
  infoDetail?: string
  // 发布范围
  orgs?: PublishInfoOrgItem[]
  receives?: PublishInfoReceiveItem[]
  /** 已选部门展示串，形如【部门A】【部门B】（NewsContent.vue:850-856） */
  showSelOrgs?: string
  // 附件（fileInfos 段来源）
  fileInfos?: UploadedFileItem[]
  // 模板选择（infoModId）
  infoModId?: number | string
  // 红头文件专属字段（RedHeadFile.vue:433-444）
  wordId?: number | string
  word?: string
  fullWord?: string
  // 详情接口透传扩展字段
  smallCate?: number | string
  issueDate?: number | string
  issueMan?: number | string
  issueManName?: string
  issueOrgName?: string
  bigCateName?: string
  createTime?: number | string
  deleteMark?: number | string
  finishState?: number | string
  finishTime?: number | string
  isHide?: number | string
}

/** 推广平台下拉选项（dictPlatformList → { value: keyValue, label: valueName }） */
export interface PublishInfoPlatformOption {
  value: string
  label: string
}

/** 「存为模板」弹窗模型（NewsContent.vue:357-360 / RedHeadFile.vue:337-340） */
export interface PublishInfoModModel {
  modName: string
  modDesc: string
}

/** 纯函数校验结果（submit 前校验，复刻旧 validateForm 语义） */
export interface PublishInfoValidationResult {
  valid: boolean
  message?: string
}

/** 红头文件发布规范模板 ID（RedHeadFile.vue:330,704 硬编码，接口契约零改动保留） */
export const RED_HEAD_FILE_INFO_MOD_ID = '967679846694912'

/** 董事长用户 ID（RedHeadFile.vue:612-614 isBoos：审批通过后生成发文字号） */
export const BOSS_USER_ID = 424221905903616

/** 通用信息发布流程标题默认拼接分隔符（defWfTitle = 申请人_标题_流程名） */
export const WF_TITLE_SEPARATOR = '_'
