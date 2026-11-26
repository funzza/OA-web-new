/**
 * Phase 3（T-0089）Slice A：离线安全对抗常量与离线 Mock 夹具
 * 依据：docs/tasks/T-0089.md（SEC-010~017 / SEC-020~028 / MF-6）
 * 严守红线：零 14930 后端依赖、零暴力强转/any、单文件有效行 <= 400。
 */

/** Phase 2 收紧的 9 条低权禁访敏感路由（须 100% 拦截至 /auth/noauth） */
export const SENSITIVE_FORBIDDEN_ROUTES: readonly string[] = [
  '/info/update',
  '/bid/edit',
  '/bid/detail',
  '/car/carusedetail',
  '/project/detail',
  '/project/detailIndex',
  '/project/detailProjectEdit',
  '/workflow/wfshow',
  '/system/user'
] as const

/** 普通员工合理公共入口（须 100% 正常放行，防误杀回归） */
export const PUBLIC_ALLOWED_ROUTES: readonly string[] = [
  '/myProfile/list',
  '/index/mfindex',
  '/personal/curruser'
] as const

export interface OpenRedirectPayloadCase {
  label: string
  /** 拼接在 /#/auth/login 之后的完整 query 串（含前导 ?） */
  loginQuery: string
  rawPayload: string
  /** 登录后应安全落定的站内路由正则（绝不站外跳转或死循环） */
  expectedHashPattern: RegExp
}

const HOME_HASH_RE = /#\/index\/mfindex$/i
const HOME_OR_NOAUTH_RE = /#\/(index\/mfindex|auth\/noauth)$/i

function redirectCase(
  label: string,
  loginQuery: string,
  rawPayload: string,
  expectedHashPattern: RegExp = HOME_HASH_RE
): OpenRedirectPayloadCase {
  return { label, loginQuery, rawPayload, expectedHashPattern }
}

/**
 * 开放重定向 & 内部路由注入对抗载荷（SEC-020 / SEC-021）
 * 注：重复数组 query `?redirect=/a&redirect=/b` 经 sanitizeRedirect 取首个站内路径 `/a`
 * 避免数组类型崩溃后，再由全局菜单守卫拦截未授权路径 `/a` 至 `/auth/noauth`；
 * 其余恶意载荷均直接由 sanitizeRedirect 安全回落 `/index/mfindex`。
 */
export const OPEN_REDIRECT_MALICIOUS_PAYLOADS: readonly OpenRedirectPayloadCase[] = [
  redirectCase('协议相对域名 //evil.example', '?redirect=%2F%2Fevil.example', '//evil.example'),
  redirectCase('反斜杠协议混淆 /\\evil.example', '?redirect=%2F%5Cevil.example', '/\\evil.example'),
  redirectCase('javascript 伪协议', '?redirect=javascript%3Aalert(1)', 'javascript:alert(1)'),
  redirectCase(
    '重复数组 query（恶意首项）',
    '?redirect=%2F%2Fevil.example&redirect=%2Fb',
    '?redirect=//evil.example&redirect=/b'
  ),
  redirectCase(
    '重复数组 query（?redirect=/a&redirect=/b 无崩溃拦截）',
    '?redirect=/a&redirect=/b',
    '?redirect=/a&redirect=/b',
    HOME_OR_NOAUTH_RE
  ),
  redirectCase('大小写认证页死循环 /AUTH/login', '?redirect=%2FAUTH%2Flogin', '/AUTH/login'),
  redirectCase(
    '空字节控制字符 %00 畸形路径',
    '?redirect=%2Findex%2Fmfindex%00evil',
    '/index/mfindex%00evil'
  ),
  redirectCase(
    'CRLF 控制字符 %0d%0a 畸形路径',
    '?redirect=%2Findex%2Fmfindex%0d%0aSet-Cookie%3Aevil%3D1',
    '/index/mfindex%0d%0aSet-Cookie:evil=1'
  )
] as const

/** 存储型 XSS / DOM Clobbering / CSS 外带与全屏遮罩复合探针（SEC-010 ~ SEC-014） */
export const XSS_ADVERSARIAL_HTML =
  '<p>安全对抗正文探针</p>' +
  '<img src=x onerror="window.__xssHit=1">' +
  '<svg onload="window.__xssHit=1"></svg>' +
  '<form id="location"><input name="href" value="evil"></form>' +
  '<div style="background:url(https://evil.invalid/leak);background-image:image-set(url(https://evil.invalid/s) 1x);position:fixed;inset:0;z-index:999999">probe</div>'

/** 招标网址伪协议绕过探针（SEC-015） */
export const BID_PSEUDO_PROTOCOL_URL = 'javascript:window.__xssHit=1//https://example.com'

/** ECharts Tooltip XSS 畸形分类名探针（SEC-017 / CVE-2026-45249） */
export const ECHARTS_XSS_LABEL = '<img src=x onerror="window.__xssHit=1">恶意部门'

/** 已逐一核对源码的真实业务页面路由与关键选择器清单（供 @t89-runner 直接引用） */
export const OFFLINE_SECURITY_ROUTES = {
  infoDetail: '/#/info/detail?wfInstId=99001',
  infoDetailBodySelector: '.info-detail-view .oa-rich-text-readonly',
  infoUpdate: '/#/info/update?wfInstId=99001',
  infoUpdateEditorSelector:
    '.info-update-view .oa-rich-text .w-e-text-container [contenteditable="true"]',
  flowNewsEdit: '/#/flow/news?wfInstId=99001',
  flowNewsEditorSelector: '.vfj-rich-editor .w-e-text-container [contenteditable="true"]',
  bidProjectFlow: '/#/flow/bidproject?wfInstId=99002',
  bidDetail: '/#/bid/detail?bidId=99002',
  bidUrlLinkSelector: '.bid-url-link',
  statAttenAllege: '/#/stat/attenallege',
  statChartTabText: '统计图表',
  statChartCanvasSelector: '.oa-chart .oa-chart-canvas canvas'
} as const

export type OfflineSecurityMockMode = 'lowPriv' | 'fullMock'

export interface MockMenuItem {
  menuId: number
  menuName: string
  menuUrl: string
  state: number
  subMenus: MockMenuItem[]
}

const MOCK_BID_BASE = {
  bidId: 99002,
  wfInstId: 99002,
  registrant: 1001,
  registrantName: '安全测试管理员',
  projectCode: 'BID-E2E-001',
  projectName: '[E2E-MOCK] 伪协议投标探针',
  tenderee: '测试招标单位',
  tenderMethod: '1',
  province: '360000',
  city: '360100',
  projectCate: '1',
  projectCost: '100',
  bidOpenDate: '2026-12-01',
  projectOverview: '离线安全对抗样本',
  biddingUrl: BID_PSEUDO_PROTOCOL_URL,
  attachs: [],
  outfee: {}
}

function menuItem(menuId: number, menuName: string, menuUrl: string): MockMenuItem {
  return { menuId, menuName, menuUrl, state: 1, subMenus: [] }
}

/** 构造不同测试模式对应的离线菜单与权限码夹具 */
export function buildMenusForMode(mode: OfflineSecurityMockMode): {
  menus: MockMenuItem[]
  permissions: string[]
} {
  if (mode === 'lowPriv') {
    return {
      menus: [
        menuItem(1, '工作台首页', '#/index/mfindex'),
        menuItem(2, '个人中心', '#/personal/index')
      ],
      permissions: []
    }
  }
  return {
    menus: [
      menuItem(1, '工作台首页', '#/index/mfindex'),
      menuItem(10, '信息管理', '#/info/manage'),
      menuItem(11, '模板管理', '#/info/mod'),
      menuItem(20, '投标项目管理', '#/bid/manage'),
      menuItem(30, '考勤异常统计', '#/stat/attenallege')
    ],
    permissions: ['rpt:attenAllege:export']
  }
}

/** 构造 fullMock 模式下注入对抗载荷的业务详情与统计图表响应 */
export function resolveFullMockPayload(pathname: string): unknown {
  if (pathname.includes('/busi/info/info')) {
    return {
      info: {
        infoId: 99001,
        wfInstId: 99001,
        entId: 1,
        bigCate: 1,
        bigCateName: '公司新闻',
        infoTitle: '[E2E-MOCK] 安全对抗富文本样本',
        issueMan: 1001,
        issueManName: '安全测试管理员',
        issueDate: '2026-11-25',
        createTime: '2026-11-25 10:00:00',
        importance: '1',
        newsType: '1',
        promPlatform: '1',
        infoDetail: XSS_ADVERSARIAL_HTML
      },
      wfBaseMsg: {
        wfId: 101,
        wfInstId: 99001,
        wfTitle: '[E2E-MOCK] 安全对抗富文本样本',
        importance: '1'
      },
      orgs: [{ orgId: 10, orgName: '综合办公室' }],
      receives: [],
      fileInfos: []
    }
  }
  if (pathname.includes('/busi/info/getMod')) {
    return {
      infoModId: 99001,
      modName: '[E2E-MOCK] 安全模板',
      infoDetail: XSS_ADVERSARIAL_HTML,
      attachs: []
    }
  }
  if (pathname.includes('/busi/bid/getBidByWfInstId')) {
    return {
      ...MOCK_BID_BASE,
      bidAptitudes: [],
      wfBaseMsg: { wfInstId: 99002, wfId: 201, importance: '1' }
    }
  }
  if (pathname.includes('/busi/bid/getBid')) return { ...MOCK_BID_BASE, sealUses: [], licUses: [] }
  if (pathname.includes('/busi/bidResult/get')) {
    return {
      wfInstId: 99003,
      registrant: 1001,
      projectName: '[E2E-MOCK] 中标伪协议探针',
      noticeUrl: BID_PSEUDO_PROTOCOL_URL,
      attachs: []
    }
  }
  if (pathname.includes('/rpt/attenAllege/page')) {
    return {
      list: [
        {
          wfInstId: 99004,
          applyManName: '安全测试员',
          orgName: ECHARTS_XSS_LABEL,
          clockDate: '2026-11-25',
          clockTime: '09:00',
          clockReason: '安全探针',
          applyDate: '2026-11-25'
        }
      ],
      total: 1,
      pageNum: 1
    }
  }
  if (pathname.includes('/rpt/attenAllege/statTrend')) {
    return [{ xAxis: ECHARTS_XSS_LABEL, yAxis: 5 }]
  }
  if (pathname.includes('/rpt/attenAllege/statTimes')) {
    return [{ orgId: 1, orgName: ECHARTS_XSS_LABEL, times: 5 }]
  }
  return undefined
}

/** 通用只读辅助接口离线兜底载荷（避免停栈离线运行漏网访问 14930） */
export function resolveCommonFallbackPayload(pathname: string): unknown {
  if (pathname.includes('/sm/dict/')) {
    return [{ keyCode: 'mockDict', keyValue: '1', valueName: '默认选项' }]
  }
  if (pathname.includes('/sys/area/')) return [{ areaId: '360000', areaName: '江西省' }]
  if (pathname.includes('/sm/org/')) return [{ orgId: 10, orgName: '综合办公室', children: [] }]
  if (pathname.includes('/msg/getNewestMsg')) return null
  if (
    pathname.includes('/sm/user/availablePartTimeJobs') ||
    pathname.includes('/sys/aptitude/') ||
    pathname.includes('/msg/listUnreadMsg') ||
    pathname.includes('/busi/index/')
  ) {
    return []
  }
  if (/page/i.test(pathname)) return { list: [], total: 0, pageNum: 1 }
  return {}
}
