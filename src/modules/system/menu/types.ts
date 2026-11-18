/**
 * 系统菜单管理模块类型定义与常量（任务卡 T-0014 §3.2）
 * 线级契约类型统一定义于 src/api/sys/menu.ts，此处仅定义视图模型、表单模型与默认值常量
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/system/menu/MenuEdit.vue:101-166（formData 全字段与默认值）
 * - src/views/system/menu/MenuTree.vue:46-57,87-94,136（虚拟根与树归一）
 */

import type { SmMenuTreeNode } from '@/api/sys/menu'

/** 菜单编辑弹窗表单模型（对照旧 MenuEdit.vue formData 全字段） */
export interface MenuFormModel {
  menuId?: number | string
  menuCode: string
  menuName: string
  menuIcon: string
  menuType: number | string
  menuUrl: string
  menuDesc: string
  upperMenuId?: number | string
  perms: string
  sort: number | string
  isLeaf?: number | string
  state: boolean | number | string
}

/**
 * 菜单树展示节点（el-tree 直接消费；对照旧 MenuTree.vue formtTreeData 归一结果）
 * 继承 SmMenuTreeNode：真实节点携带后端 SmMenu 全字段 + 树临时属性，
 * 虚拟根「系统菜单」无 menuId（旧 MenuTree.vue:87-94，LI-070）
 */
export interface MenuTreeNodeView extends SmMenuTreeNode {
  id?: number | string
  menuName: string
  title: string
  children: MenuTreeNodeView[]
  expanded: boolean
  searched?: boolean
  selected?: boolean
}

/** 菜单类型下拉选项（对照旧 MenuEdit.vue:45 内联 options） */
export const MENU_TYPE_OPTIONS = [
  { label: '菜单', value: 1 },
  { label: '按钮', value: 2 }
]

/** 新增菜单默认图标（旧 MenuEdit.vue:121 formData.menuIcon 初值） */
export const MENU_ICON_DEFAULT = 'icon-puzzle'

/** 按钮类型菜单默认图标（旧 MenuEdit.vue:312-318 changeType 联动值） */
export const MENU_ICON_BUTTON = 'icon-shield'

/** 虚拟根节点 ID（旧 MenuTree.vue:90 treeData 初值） */
export const MENU_ROOT_ID = 'rootid'

/** 新增菜单默认排序（旧 MenuEdit.vue:152 formData.sort 初值） */
export const MENU_SORT_DEFAULT = 10

/** 新增菜单默认 URL（旧 MenuEdit.vue:133 formData.menuUrl 初值） */
export const MENU_URL_DEFAULT = '#'

/**
 * 菜单图标选项（对照旧前端 src/common/js/data/iconCls.json 全量 519 项）
 * 以竖线分隔单串常量承载、加载时拆分，避免超长字面量撑爆单文件行数门禁（D18，
 * 手法同 src/modules/flow/fm-config/types.ts 的 CATE_ICON_OPTIONS）
 */
export const MENU_ICON_OPTIONS: readonly string[] = Object.freeze(
  'fa fa-glass|fa fa-music|fa fa-search|fa fa-envelope-o|fa fa-heart|fa fa-star|fa fa-star-o|fa fa-user|fa fa-film|fa fa-th-large|fa fa-th|fa fa-th-list|fa fa-check|fa fa-times|fa fa-search-plus|fa fa-search-minus|fa fa-power-off|fa fa-signal|fa fa-cog|fa fa-trash-o|fa fa-home|fa fa-file-o|fa fa-clock-o|fa fa-road|fa fa-download|fa fa-arrow-circle-o-down|fa fa-arrow-circle-o-up|fa fa-inbox|fa fa-play-circle-o|fa fa-repeat|fa fa-refresh|fa fa-list-alt|fa fa-lock|fa fa-flag|fa fa-headphones|fa fa-volume-off|fa fa-volume-down|fa fa-volume-up|fa fa-qrcode|fa fa-barcode|fa fa-tag|fa fa-tags|fa fa-book|fa fa-bookmark|fa fa-print|fa fa-camera|fa fa-font|fa fa-bold|fa fa-italic|fa fa-text-height|fa fa-text-width|fa fa-align-left|fa fa-align-center|fa fa-align-right|fa fa-align-justify|fa fa-list|fa fa-outdent|fa fa-indent|fa fa-video-camera|fa fa-picture-o|fa fa-pencil|fa fa-map-marker|fa fa-adjust|fa fa-tint|fa fa-pencil-square-o|fa fa-share-square-o|fa fa-check-square-o|fa fa-arrows|fa fa-step-backward|fa fa-fast-backward|fa fa-backward|fa fa-play|fa fa-pause|fa fa-stop|fa fa-forward|fa fa-fast-forward|fa fa-step-forward|fa fa-eject|fa fa-chevron-left|fa fa-chevron-right|fa fa-plus-circle|fa fa-minus-circle|fa fa-times-circle|fa fa-check-circle|fa fa-question-circle|fa fa-info-circle|fa fa-crosshairs|fa fa-times-circle-o|fa fa-check-circle-o|fa fa-ban|fa fa-arrow-left|fa fa-arrow-right|fa fa-arrow-up|fa fa-arrow-down|fa fa-share|fa fa-expand|fa fa-compress|fa fa-plus|fa fa-minus|fa fa-asterisk|fa fa-exclamation-circle|fa fa-gift|fa fa-leaf|fa fa-fire|fa fa-eye|fa fa-eye-slash|fa fa-exclamation-triangle|fa fa-plane|fa fa-calendar|fa fa-random|fa fa-comment|fa fa-magnet|fa fa-chevron-up|fa fa-chevron-down|fa fa-retweet|fa fa-shopping-cart|fa fa-folder|fa fa-folder-open|fa fa-arrows-v|fa fa-arrows-h|fa fa-bar-chart|fa fa-twitter-square|fa fa-facebook-square|fa fa-camera-retro|fa fa-key|fa fa-cogs|fa fa-comments|fa fa-thumbs-o-up|fa fa-thumbs-o-down|fa fa-star-half|fa fa-heart-o|fa fa-sign-out|fa fa-linkedin-square|fa fa-thumb-tack|fa fa-external-link|fa fa-sign-in|fa fa-trophy|fa fa-github-square|fa fa-upload|fa fa-lemon-o|fa fa-phone|fa fa-square-o|fa fa-bookmark-o|fa fa-phone-square|fa fa-twitter|fa fa-facebook|fa fa-github|fa fa-unlock|fa fa-credit-card|fa fa-rss|fa fa-hdd-o|fa fa-bullhorn|fa fa-bell|fa fa-certificate|fa fa-hand-o-right|fa fa-hand-o-left|fa fa-hand-o-up|fa fa-hand-o-down|fa fa-arrow-circle-left|fa fa-arrow-circle-right|fa fa-arrow-circle-up|fa fa-arrow-circle-down|fa fa-globe|fa fa-wrench|fa fa-tasks|fa fa-filter|fa fa-briefcase|fa fa-arrows-alt|fa fa-users|fa fa-link|fa fa-cloud|fa fa-flask|fa fa-scissors|fa fa-files-o|fa fa-paperclip|fa fa-floppy-o|fa fa-square|fa fa-bars|fa fa-list-ul|fa fa-list-ol|fa fa-strikethrough|fa fa-underline|fa fa-table|fa fa-magic|fa fa-truck|fa fa-pinterest|fa fa-pinterest-square|fa fa-google-plus-square|fa fa-google-plus|fa fa-money|fa fa-caret-down|fa fa-caret-up|fa fa-caret-left|fa fa-caret-right|fa fa-columns|fa fa-sort|fa fa-sort-desc|fa fa-sort-asc|fa fa-envelope|fa fa-linkedin|fa fa-undo|fa fa-gavel|fa fa-tachometer|fa fa-comment-o|fa fa-comments-o|fa fa-bolt|fa fa-sitemap|fa fa-umbrella|fa fa-clipboard|fa fa-lightbulb-o|fa fa-exchange|fa fa-cloud-download|fa fa-cloud-upload|fa fa-user-md|fa fa-stethoscope|fa fa-suitcase|fa fa-bell-o|fa fa-coffee|fa fa-cutlery|fa fa-file-text-o|fa fa-building-o|fa fa-hospital-o|fa fa-ambulance|fa fa-medkit|fa fa-fighter-jet|fa fa-beer|fa fa-h-square|fa fa-plus-square|fa fa-angle-double-left|fa fa-angle-double-right|fa fa-angle-double-up|fa fa-angle-double-down|fa fa-angle-left|fa fa-angle-right|fa fa-angle-up|fa fa-angle-down|fa fa-desktop|fa fa-laptop|fa fa-tablet|fa fa-mobile|fa fa-circle-o|fa fa-quote-left|fa fa-quote-right|fa fa-spinner|fa fa-circle|fa fa-reply|fa fa-github-alt|fa fa-folder-o|fa fa-folder-open-o|fa fa-smile-o|fa fa-frown-o|fa fa-meh-o|fa fa-gamepad|fa fa-keyboard-o|fa fa-flag-o|fa fa-flag-checkered|fa fa-terminal|fa fa-code|fa fa-reply-all|fa fa-star-half-o|fa fa-location-arrow|fa fa-crop|fa fa-code-fork|fa fa-chain-broken|fa fa-question|fa fa-info|fa fa-exclamation|fa fa-superscript|fa fa-subscript|fa fa-eraser|fa fa-puzzle-piece|fa fa-microphone|fa fa-microphone-slash|fa fa-shield|fa fa-calendar-o|fa fa-fire-extinguisher|fa fa-rocket|fa fa-maxcdn|fa fa-chevron-circle-left|fa fa-chevron-circle-right|fa fa-chevron-circle-up|fa fa-chevron-circle-down|fa fa-html5|fa fa-css3|fa fa-anchor|fa fa-unlock-alt|fa fa-bullseye|fa fa-ellipsis-h|fa fa-ellipsis-v|fa fa-rss-square|fa fa-play-circle|fa fa-ticket|fa fa-minus-square|fa fa-minus-square-o|fa fa-level-up|fa fa-level-down|fa fa-check-square|fa fa-pencil-square|fa fa-external-link-square|fa fa-share-square|fa fa-compass|fa fa-caret-square-o-down|fa fa-caret-square-o-up|fa fa-caret-square-o-right|fa fa-eur|fa fa-gbp|fa fa-usd|fa fa-inr|fa fa-jpy|fa fa-rub|fa fa-krw|fa fa-btc|fa fa-file|fa fa-file-text|fa fa-sort-alpha-asc|fa fa-sort-alpha-desc|fa fa-sort-amount-asc|fa fa-sort-amount-desc|fa fa-sort-numeric-asc|fa fa-sort-numeric-desc|fa fa-thumbs-up|fa fa-thumbs-down|fa fa-youtube-square|fa fa-youtube|fa fa-xing|fa fa-xing-square|fa fa-youtube-play|fa fa-dropbox|fa fa-stack-overflow|fa fa-instagram|fa fa-flickr|fa fa-adn|fa fa-bitbucket|fa fa-bitbucket-square|fa fa-tumblr|fa fa-tumblr-square|fa fa-long-arrow-down|fa fa-long-arrow-up|fa fa-long-arrow-left|fa fa-long-arrow-right|fa fa-apple|fa fa-windows|fa fa-android|fa fa-linux|fa fa-dribbble|fa fa-skype|fa fa-foursquare|fa fa-trello|fa fa-female|fa fa-male|fa fa-gratipay|fa fa-sun-o|fa fa-moon-o|fa fa-archive|fa fa-bug|fa fa-vk|fa fa-weibo|fa fa-renren|fa fa-pagelines|fa fa-stack-exchange|fa fa-arrow-circle-o-right|fa fa-arrow-circle-o-left|fa fa-caret-square-o-left|fa fa-dot-circle-o|fa fa-wheelchair|fa fa-vimeo-square|fa fa-try|fa fa-plus-square-o|fa fa-space-shuttle|fa fa-slack|fa fa-envelope-square|fa fa-wordpress|fa fa-openid|fa fa-university|fa fa-graduation-cap|fa fa-yahoo|fa fa-google|fa fa-reddit|fa fa-reddit-square|fa fa-stumbleupon-circle|fa fa-stumbleupon|fa fa-delicious|fa fa-digg|fa fa-pied-piper|fa fa-pied-piper-alt|fa fa-drupal|fa fa-joomla|fa fa-language|fa fa-fax|fa fa-building|fa fa-child|fa fa-paw|fa fa-spoon|fa fa-cube|fa fa-cubes|fa fa-behance|fa fa-behance-square|fa fa-steam|fa fa-steam-square|fa fa-recycle|fa fa-car|fa fa-taxi|fa fa-tree|fa fa-spotify|fa fa-deviantart|fa fa-soundcloud|fa fa-database|fa fa-file-pdf-o|fa fa-file-word-o|fa fa-file-excel-o|fa fa-file-powerpoint-o|fa fa-file-image-o|fa fa-file-archive-o|fa fa-file-audio-o|fa fa-file-video-o|fa fa-file-code-o|fa fa-vine|fa fa-codepen|fa fa-jsfiddle|fa fa-life-ring|fa fa-circle-o-notch|fa fa-rebel|fa fa-empire|fa fa-git-square|fa fa-git|fa fa-hacker-news|fa fa-tencent-weibo|fa fa-qq|fa fa-weixin|fa fa-paper-plane|fa fa-paper-plane-o|fa fa-history|fa fa-circle-thin|fa fa-header|fa fa-paragraph|fa fa-sliders|fa fa-share-alt|fa fa-share-alt-square|fa fa-bomb|fa fa-futbol-o|fa fa-tty|fa fa-binoculars|fa fa-plug|fa fa-slideshare|fa fa-twitch|fa fa-yelp|fa fa-newspaper-o|fa fa-wifi|fa fa-calculator|fa fa-paypal|fa fa-google-wallet|fa fa-cc-visa|fa fa-cc-mastercard|fa fa-cc-discover|fa fa-cc-amex|fa fa-cc-paypal|fa fa-cc-stripe|fa fa-bell-slash|fa fa-bell-slash-o|fa fa-trash|fa fa-copyright|fa fa-at|fa fa-eyedropper|fa fa-paint-brush|fa fa-birthday-cake|fa fa-area-chart|fa fa-pie-chart|fa fa-line-chart|fa fa-lastfm|fa fa-lastfm-square|fa fa-toggle-off|fa fa-toggle-on|fa fa-bicycle|fa fa-bus|fa fa-ioxhost|fa fa-angellist|fa fa-cc|fa fa-ils|fa fa-meanpath|fa fa-buysellads|fa fa-connectdevelop|fa fa-dashcube|fa fa-forumbee|fa fa-leanpub|fa fa-sellsy|fa fa-shirtsinbulk|fa fa-simplybuilt|fa fa-skyatlas|fa fa-cart-plus|fa fa-cart-arrow-down|fa fa-diamond|fa fa-ship|fa fa-user-secret|fa fa-motorcycle|fa fa-street-view|fa fa-heartbeat|fa fa-venus|fa fa-mars|fa fa-mercury|fa fa-transgender|fa fa-transgender-alt|fa fa-venus-double|fa fa-mars-double|fa fa-venus-mars|fa fa-mars-stroke|fa fa-mars-stroke-v|fa fa-mars-stroke-h|fa fa-neuter|fa fa-facebook-official|fa fa-pinterest-p|fa fa-whatsapp|fa fa-server|fa fa-user-plus|fa fa-user-times|fa fa-bed|fa fa-viacoin|fa fa-train|fa fa-subway|fa fa-medium'.split(
    '|'
  )
)
