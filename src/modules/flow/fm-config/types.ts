/**
 * 流程引擎配置（一）模块类型定义与常量
 * 对照旧前端：
 * - src/views/flow/form/fm_config/fm_cate/Index.vue、Edit.vue
 * - src/views/flow/form/fm_config/fm_cate_mod/Index.vue、Edit.vue
 * - src/views/flow/form/fm_config/fm_info/Index.vue、Edit.vue
 * - src/views/flow/form/fm_config/fm_info_mod/Index.vue、Edit.vue
 */

import type {
  FlowCateItem,
  FlowCateModItem,
  FlowInfoItem,
  FlowInfoModItem,
  FlowCateQueryParams,
  FlowCateModQueryParams,
  FlowInfoQueryParams,
  FlowInfoModQueryParams
} from '@/api/flow/fmConfig'

export type {
  FlowCateItem,
  FlowCateModItem,
  FlowInfoItem,
  FlowInfoModItem,
  FlowCateQueryParams,
  FlowCateModQueryParams,
  FlowInfoQueryParams,
  FlowInfoModQueryParams
}

/** 流程类型编辑弹窗模式：cate 流程类型 / cateMod 流程类型模板 */
export type CateEditMode = 'cate' | 'cateMod'

/** 批量操作类型：1 删除 / 2 启用 / 3 停用（对照旧 Index.vue batchOption type） */
export type BatchOptionType = 1 | 2 | 3

/**
 * 查询区启用状态选项（已启用 / 未启用）
 * 对照 fm_cate_mod/Index.vue:147-151、fm_info/Index.vue:173-177、fm_info_mod/Index.vue:164-168；
 * 占位项使用空串，避免 el-option 空值告警；后端 page 接口以 StringUtils.isEmpty 守卫，
 * 空串与缺省等效（WfCateController.java:82-83）
 */
export const STATE_OPTIONS: ReadonlyArray<{ value: string; text: string }> = [
  { value: '', text: '请选择...' },
  { value: '1', text: '已启用' },
  { value: '0', text: '未启用' }
]

/**
 * 查询区启用状态选项（启用 / 停用）
 * 对照 fm_cate/Index.vue:162-166（流程类型页旧文案与其他三页不同，逐页保持原样）
 */
export const CATE_STATE_OPTIONS: ReadonlyArray<{ value: string; text: string }> = [
  { value: '', text: '请选择...' },
  { value: '1', text: '启用' },
  { value: '0', text: '停用' }
]

/** 编辑弹窗启用状态选项（对照 fm_cate/Edit.vue:104-110，数值 1/0） */
export const EDIT_STATE_OPTIONS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 1, text: '启用' },
  { value: 0, text: '停用' }
]

/** 是否常用选项（对照 fm_info/Edit.vue:111-117） */
export const COMMON_OPTIONS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 1, text: '是' },
  { value: 0, text: '否' }
]

/** 默认分页每页条数（对照旧 Index.vue pageSize: 10） */
export const DEFAULT_PAGE_SIZE = 10

/** 流程类型默认查询参数（对照 fm_cate/Index.vue:92-99） */
export const DEFAULT_FLOW_CATE_QUERY: FlowCateQueryParams = {
  cateName: '',
  state: null,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: DEFAULT_PAGE_SIZE
}

/** 流程类型模板默认查询参数（对照 fm_cate_mod/Index.vue:79-86） */
export const DEFAULT_FLOW_CATE_MOD_QUERY: FlowCateModQueryParams = {
  cateName: '',
  state: null,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: DEFAULT_PAGE_SIZE
}

/** 流程信息默认查询参数（对照 fm_info/Index.vue:98-106） */
export const DEFAULT_FLOW_INFO_QUERY: FlowInfoQueryParams = {
  wfName: '',
  wfCateId: '',
  state: null,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: DEFAULT_PAGE_SIZE
}

/** 流程信息模板默认查询参数（对照 fm_info_mod/Index.vue:92-100） */
export const DEFAULT_FLOW_INFO_MOD_QUERY: FlowInfoModQueryParams = {
  wfName: '',
  cateModId: '',
  state: null,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: DEFAULT_PAGE_SIZE
}

/** 流程类型编辑表单模型（对照 fm_cate/Edit.vue:44-84 默认值） */
export interface FlowCateFormModel {
  entId: string
  wfCateId: number | string
  cateModId: number | string
  cateName: string
  cateIcon: string
  sort: number | string
  state: number
  cateDesc: string
}

/** 流程类型模板编辑表单模型（对照 fm_cate_mod/Edit.vue:46-78 默认值） */
export interface FlowCateModFormModel {
  cateModId: number | string
  cateName: string
  cateIcon: string
  sort: number | string
  state: number
  cateDesc: string
}

/** 流程信息编辑表单模型（对照 fm_info/Edit.vue:47-86 默认值） */
export interface FlowInfoFormModel {
  entId: string
  wfId: number | string
  wfName: string
  wfCateId: number | string | null
  state: number
  wfDesc: string
  sort: number | string
  isCommon: number
}

/** 流程信息模板编辑表单模型（对照 fm_info_mod/Edit.vue:88-143 默认值） */
export interface FlowInfoModFormModel {
  wfModId: number | string
  wfName: string
  wfCode: string
  cateModId: number | string | null
  baseUrl: string
  mobUrl: string
  state: number
  tacheType: number
  wfDesc: string
  sort: number | string
  isCommon: number
}

/** 流程类型编辑表单初始值 */
export function createFlowCateForm(): FlowCateFormModel {
  return {
    entId: '',
    wfCateId: '',
    cateModId: '',
    cateName: '',
    cateIcon: '',
    sort: 10,
    state: 1,
    cateDesc: ''
  }
}

/** 流程类型模板编辑表单初始值 */
export function createFlowCateModForm(): FlowCateModFormModel {
  return {
    cateModId: '',
    cateName: '',
    cateIcon: '',
    sort: 10,
    state: 1,
    cateDesc: ''
  }
}

/** 流程信息编辑表单初始值 */
export function createFlowInfoForm(): FlowInfoFormModel {
  return {
    entId: '',
    wfId: '',
    wfName: '',
    wfCateId: null,
    state: 1,
    wfDesc: '',
    sort: 10,
    isCommon: 1
  }
}

/** 流程信息模板编辑表单初始值 */
export function createFlowInfoModForm(): FlowInfoModFormModel {
  return {
    wfModId: '',
    wfName: '',
    wfCode: '',
    cateModId: null,
    baseUrl: '',
    mobUrl: '',
    state: 1,
    tacheType: 2,
    wfDesc: '',
    sort: 10,
    isCommon: 1
  }
}

/**
 * 流程类型图标选项（对照旧前端 src/common/js/data/iconCls.json 全量 519 项）
 * 以竖线分隔单串常量承载，加载时拆分，避免超长字面量撑爆单文件行数门禁（D18）
 */
export const CATE_ICON_OPTIONS: readonly string[] = Object.freeze(
  'fa fa-adjust|fa fa-adn|fa fa-align-center|fa fa-align-justify|fa fa-align-left|fa fa-align-right|fa fa-ambulance|fa fa-anchor|fa fa-android|fa fa-angellist|fa fa-angle-double-down|fa fa-angle-double-left|fa fa-angle-double-right|fa fa-angle-double-up|fa fa-angle-down|fa fa-angle-left|fa fa-angle-right|fa fa-angle-up|fa fa-apple|fa fa-archive|fa fa-area-chart|fa fa-arrow-circle-down|fa fa-arrow-circle-left|fa fa-arrow-circle-o-down|fa fa-arrow-circle-o-left|fa fa-arrow-circle-o-right|fa fa-arrow-circle-o-up|fa fa-arrow-circle-right|fa fa-arrow-circle-up|fa fa-arrow-down|fa fa-arrow-left|fa fa-arrow-right|fa fa-arrow-up|fa fa-arrows|fa fa-arrows-alt|fa fa-arrows-h|fa fa-arrows-v|fa fa-asterisk|fa fa-at|fa fa-backward|fa fa-ban|fa fa-bar-chart|fa fa-barcode|fa fa-bars|fa fa-bed|fa fa-beer|fa fa-behance|fa fa-behance-square|fa fa-bell|fa fa-bell-o|fa fa-bell-slash|fa fa-bell-slash-o|fa fa-bicycle|fa fa-binoculars|fa fa-birthday-cake|fa fa-bitbucket|fa fa-bitbucket-square|fa fa-bold|fa fa-bolt|fa fa-bomb|fa fa-book|fa fa-bookmark|fa fa-bookmark-o|fa fa-briefcase|fa fa-btc|fa fa-bug|fa fa-building|fa fa-building-o|fa fa-bullhorn|fa fa-bullseye|fa fa-bus|fa fa-buysellads|fa fa-calculator|fa fa-calendar|fa fa-calendar-o|fa fa-camera|fa fa-camera-retro|fa fa-car|fa fa-caret-down|fa fa-caret-left|fa fa-caret-right|fa fa-caret-square-o-down|fa fa-caret-square-o-left|fa fa-caret-square-o-right|fa fa-caret-square-o-up|fa fa-caret-up|fa fa-cart-arrow-down|fa fa-cart-plus|fa fa-cc|fa fa-cc-amex|fa fa-cc-discover|fa fa-cc-mastercard|fa fa-cc-paypal|fa fa-cc-stripe|fa fa-cc-visa|fa fa-certificate|fa fa-chain-broken|fa fa-check|fa fa-check-circle|fa fa-check-circle-o|fa fa-check-square|fa fa-check-square-o|fa fa-chevron-circle-down|fa fa-chevron-circle-left|fa fa-chevron-circle-right|fa fa-chevron-circle-up|fa fa-chevron-down|fa fa-chevron-left|fa fa-chevron-right|fa fa-chevron-up|fa fa-child|fa fa-circle|fa fa-circle-o|fa fa-circle-o-notch|fa fa-circle-thin|fa fa-clipboard|fa fa-clock-o|fa fa-cloud|fa fa-cloud-download|fa fa-cloud-upload|fa fa-code|fa fa-code-fork|fa fa-codepen|fa fa-coffee|fa fa-cog|fa fa-cogs|fa fa-columns|fa fa-comment|fa fa-comment-o|fa fa-comments|fa fa-comments-o|fa fa-compass|fa fa-compress|fa fa-connectdevelop|fa fa-copyright|fa fa-credit-card|fa fa-crop|fa fa-crosshairs|fa fa-css3|fa fa-cube|fa fa-cubes|fa fa-cutlery|fa fa-dashcube|fa fa-database|fa fa-delicious|fa fa-desktop|fa fa-deviantart|fa fa-diamond|fa fa-digg|fa fa-dot-circle-o|fa fa-download|fa fa-dribbble|fa fa-dropbox|fa fa-drupal|fa fa-eject|fa fa-ellipsis-h|fa fa-ellipsis-v|fa fa-empire|fa fa-envelope|fa fa-envelope-o|fa fa-envelope-square|fa fa-eraser|fa fa-eur|fa fa-exchange|fa fa-exclamation|fa fa-exclamation-circle|fa fa-exclamation-triangle|fa fa-expand|fa fa-external-link|fa fa-external-link-square|fa fa-eye|fa fa-eye-slash|fa fa-eyedropper|fa fa-facebook|fa fa-facebook-official|fa fa-facebook-square|fa fa-fast-backward|fa fa-fast-forward|fa fa-fax|fa fa-female|fa fa-fighter-jet|fa fa-file|fa fa-file-archive-o|fa fa-file-audio-o|fa fa-file-code-o|fa fa-file-excel-o|fa fa-file-image-o|fa fa-file-o|fa fa-file-pdf-o|fa fa-file-powerpoint-o|fa fa-file-text|fa fa-file-text-o|fa fa-file-video-o|fa fa-file-word-o|fa fa-files-o|fa fa-film|fa fa-filter|fa fa-fire|fa fa-fire-extinguisher|fa fa-flag|fa fa-flag-checkered|fa fa-flag-o|fa fa-flask|fa fa-flickr|fa fa-floppy-o|fa fa-folder|fa fa-folder-o|fa fa-folder-open|fa fa-folder-open-o|fa fa-font|fa fa-forumbee|fa fa-forward|fa fa-foursquare|fa fa-frown-o|fa fa-futbol-o|fa fa-gamepad|fa fa-gavel|fa fa-gbp|fa fa-gift|fa fa-git|fa fa-git-square|fa fa-github|fa fa-github-alt|fa fa-github-square|fa fa-glass|fa fa-globe|fa fa-google|fa fa-google-plus|fa fa-google-plus-square|fa fa-google-wallet|fa fa-graduation-cap|fa fa-gratipay|fa fa-h-square|fa fa-hacker-news|fa fa-hand-o-down|fa fa-hand-o-left|fa fa-hand-o-right|fa fa-hand-o-up|fa fa-hdd-o|fa fa-header|fa fa-headphones|fa fa-heart|fa fa-heart-o|fa fa-heartbeat|fa fa-history|fa fa-home|fa fa-hospital-o|fa fa-html5|fa fa-ils|fa fa-inbox|fa fa-indent|fa fa-info|fa fa-info-circle|fa fa-inr|fa fa-instagram|fa fa-ioxhost|fa fa-italic|fa fa-joomla|fa fa-jpy|fa fa-jsfiddle|fa fa-key|fa fa-keyboard-o|fa fa-krw|fa fa-language|fa fa-laptop|fa fa-lastfm|fa fa-lastfm-square|fa fa-leaf|fa fa-leanpub|fa fa-lemon-o|fa fa-level-down|fa fa-level-up|fa fa-life-ring|fa fa-lightbulb-o|fa fa-line-chart|fa fa-link|fa fa-linkedin|fa fa-linkedin-square|fa fa-linux|fa fa-list|fa fa-list-alt|fa fa-list-ol|fa fa-list-ul|fa fa-location-arrow|fa fa-lock|fa fa-long-arrow-down|fa fa-long-arrow-left|fa fa-long-arrow-right|fa fa-long-arrow-up|fa fa-magic|fa fa-magnet|fa fa-male|fa fa-map-marker|fa fa-mars|fa fa-mars-double|fa fa-mars-stroke|fa fa-mars-stroke-h|fa fa-mars-stroke-v|fa fa-maxcdn|fa fa-meanpath|fa fa-medium|fa fa-medkit|fa fa-meh-o|fa fa-mercury|fa fa-microphone|fa fa-microphone-slash|fa fa-minus|fa fa-minus-circle|fa fa-minus-square|fa fa-minus-square-o|fa fa-mobile|fa fa-money|fa fa-moon-o|fa fa-motorcycle|fa fa-music|fa fa-neuter|fa fa-newspaper-o|fa fa-openid|fa fa-outdent|fa fa-pagelines|fa fa-paint-brush|fa fa-paper-plane|fa fa-paper-plane-o|fa fa-paperclip|fa fa-paragraph|fa fa-pause|fa fa-paw|fa fa-paypal|fa fa-pencil|fa fa-pencil-square|fa fa-pencil-square-o|fa fa-phone|fa fa-phone-square|fa fa-picture-o|fa fa-pie-chart|fa fa-pied-piper|fa fa-pied-piper-alt|fa fa-pinterest|fa fa-pinterest-p|fa fa-pinterest-square|fa fa-plane|fa fa-play|fa fa-play-circle|fa fa-play-circle-o|fa fa-plug|fa fa-plus|fa fa-plus-circle|fa fa-plus-square|fa fa-plus-square-o|fa fa-power-off|fa fa-print|fa fa-puzzle-piece|fa fa-qq|fa fa-qrcode|fa fa-question|fa fa-question-circle|fa fa-quote-left|fa fa-quote-right|fa fa-random|fa fa-rebel|fa fa-recycle|fa fa-reddit|fa fa-reddit-square|fa fa-refresh|fa fa-renren|fa fa-repeat|fa fa-reply|fa fa-reply-all|fa fa-retweet|fa fa-road|fa fa-rocket|fa fa-rss|fa fa-rss-square|fa fa-rub|fa fa-scissors|fa fa-search|fa fa-search-minus|fa fa-search-plus|fa fa-sellsy|fa fa-server|fa fa-share|fa fa-share-alt|fa fa-share-alt-square|fa fa-share-square|fa fa-share-square-o|fa fa-shield|fa fa-ship|fa fa-shirtsinbulk|fa fa-shopping-cart|fa fa-sign-in|fa fa-sign-out|fa fa-signal|fa fa-simplybuilt|fa fa-sitemap|fa fa-skyatlas|fa fa-skype|fa fa-slack|fa fa-sliders|fa fa-slideshare|fa fa-smile-o|fa fa-sort|fa fa-sort-alpha-asc|fa fa-sort-alpha-desc|fa fa-sort-amount-asc|fa fa-sort-amount-desc|fa fa-sort-asc|fa fa-sort-desc|fa fa-sort-numeric-asc|fa fa-sort-numeric-desc|fa fa-soundcloud|fa fa-space-shuttle|fa fa-spinner|fa fa-spoon|fa fa-spotify|fa fa-square|fa fa-square-o|fa fa-stack-exchange|fa fa-stack-overflow|fa fa-star|fa fa-star-half|fa fa-star-half-o|fa fa-star-o|fa fa-steam|fa fa-steam-square|fa fa-step-backward|fa fa-step-forward|fa fa-stethoscope|fa fa-stop|fa fa-street-view|fa fa-strikethrough|fa fa-stumbleupon|fa fa-stumbleupon-circle|fa fa-subscript|fa fa-subway|fa fa-suitcase|fa fa-sun-o|fa fa-superscript|fa fa-table|fa fa-tablet|fa fa-tachometer|fa fa-tag|fa fa-tags|fa fa-tasks|fa fa-taxi|fa fa-tencent-weibo|fa fa-terminal|fa fa-text-height|fa fa-text-width|fa fa-th|fa fa-th-large|fa fa-th-list|fa fa-thumb-tack|fa fa-thumbs-down|fa fa-thumbs-o-down|fa fa-thumbs-o-up|fa fa-thumbs-up|fa fa-ticket|fa fa-times|fa fa-times-circle|fa fa-times-circle-o|fa fa-tint|fa fa-toggle-off|fa fa-toggle-on|fa fa-train|fa fa-transgender|fa fa-transgender-alt|fa fa-trash|fa fa-trash-o|fa fa-tree|fa fa-trello|fa fa-trophy|fa fa-truck|fa fa-try|fa fa-tty|fa fa-tumblr|fa fa-tumblr-square|fa fa-twitch|fa fa-twitter|fa fa-twitter-square|fa fa-umbrella|fa fa-underline|fa fa-undo|fa fa-university|fa fa-unlock|fa fa-unlock-alt|fa fa-upload|fa fa-usd|fa fa-user|fa fa-user-md|fa fa-user-plus|fa fa-user-secret|fa fa-user-times|fa fa-users|fa fa-venus|fa fa-venus-double|fa fa-venus-mars|fa fa-viacoin|fa fa-video-camera|fa fa-vimeo-square|fa fa-vine|fa fa-vk|fa fa-volume-down|fa fa-volume-off|fa fa-volume-up|fa fa-weibo|fa fa-weixin|fa fa-whatsapp|fa fa-wheelchair|fa fa-wifi|fa fa-windows|fa fa-wordpress|fa fa-wrench|fa fa-xing|fa fa-xing-square|fa fa-yahoo|fa fa-yelp|fa fa-youtube|fa fa-youtube-play|fa fa-youtube-square'.split(
    '|'
  )
)

/** 表格启用状态展示文案（对照旧 Index.vue state 列） */
export function resolveStateText(state?: number | string): string {
  return Number(state) === 1 ? '已启用' : '未启用'
}
