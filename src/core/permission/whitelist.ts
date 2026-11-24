/**
 * 路由免登与免授权白名单定义
 * 依据：docs/decisions.md (D15) 及旧前端 D:\hf-project\oa\frontend\src\Constant.js:41-51
 */

/**
 * 免登录页面白名单（大小写不敏感匹配）
 * 旧代码：Constant.js:41 + 免登文件预览
 */
export const IGNORE_LOGIN_PAGES: readonly string[] = [
  '/auth/login',
  '/auth/register',
  '/auth/forget',
  '/auth/noauth',
  '/notLoginOnlineFilePreview'
] as const

/**
 * 忽略授权页面白名单（共 40 条，T-0083 安全收口）：
 * 仅保留合理公共页、工作台与审批流表单；敏感管理/编辑/下钻页（SEC-023~027）已全部移出，
 * 并在各自路由表统一经 createParentMenuAuthGuard 继承父级菜单鉴权。
 * 匹配语义经 SEC-028 收紧为默认精确路径匹配。
 */
export const IGNORE_AUTH_PAGES: readonly string[] = [
  '/dashboard',
  '/system/change',
  '/personal/curruser',
  '/flow/overtime',
  '/system/entmenu',
  '/info/detail',
  '/flow/licencebackapply',
  '/flow/bidproject',
  '/flow/result',
  '/flow/unusual',
  '/flow/worktravel',
  '/flow/outapply',
  '/flow/holiday',
  '/flow/news',
  '/flow/announce',
  '/flow/cahier',
  '/flow/culture',
  '/flow/notice',
  '/flow/processexplain',
  '/flow/redheadfile',
  '/flow/rules',
  '/flow/bailPayApply',
  '/flow/bailBackApply',
  '/flow/projectPayApply',
  '/flow/projectFundsApply',
  '/flow/foreignBusiCert',
  '/flow/useCarApply',
  '/flow/officeToolApply',
  '/flow/useLicenceApply',
  '/flow/useCachetApply',
  '/flow/projectCachetApply',
  '/flow/contractCachetApply',
  'info/index',
  '/personal/index',
  '/flow/foreignbusicancel',
  '/flow/projectsealuse',
  '/flow/accountbusi',
  '/flow/ProjectContractApply',
  '/flow/finMonthPlan',
  '/flow/finexpense'
] as const
