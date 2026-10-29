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
 * 忽略授权页面白名单（共 46 条，原样对齐 Constant.js:44-51）
 * 采用分段前缀匹配（消除旧 includes 误命中子串漏洞，D15）
 */
export const IGNORE_AUTH_PAGES: readonly string[] = [
  '/dashboard',
  '/system/change',
  '/personal/curruser',
  '/car/carusedetail',
  '/flow/overtime',
  '/system/entmenu',
  '/info/detail',
  '/info/update',
  '/bid/detail',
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
  'project/detail',
  'info/index',
  '/personal/index',
  '/filedown/index',
  '/bid/edit',
  '/flow/foreignbusicancel',
  '/flow/projectsealuse',
  '/flow/accountbusi',
  '/flow/ProjectContractApply',
  '/flow/finMonthPlan',
  '/flow/finexpense'
] as const
