# 第 4 册（上卷）：前后端安全架构总览与前端纵深安全防线（`SEC-001 ~ SEC-039`）

> **册籍定位**：本册（`docs/handbook/04-security-architecture/`）是 `oa-web` 工程 **`SEC-001 ~ SEC-699` 安全债务的唯一权威定义源**（全册共完整承接 **`147` 条 `SEC-xxx`**，严格遵循单一事实源约束，零删减、零合并、零撞号；凡提及后端架构重写债 `BD-xxx` 均仅作正文或非首列互引，权威定义统一归口第 6 册《新后端接口契约与重写蓝图》）。  
> **分卷导航**：
> - **上卷（本文件）**：安全架构总览、编号治理边界、前端纵深安全防线全景架构与 **`SEC-001 ~ SEC-039`（39 条）** 根治源码映射及实证闭环；
> - **中卷（同目录后端审计 `001~399` 卷）**：后端全局安全底座（`SEC-040 ~ SEC-072`，33 条）、Phase 3 隔离验收栈实网坐实取证专章、后端高扇出公共支撑域与流程全域审计台账（`SEC-100 ~ SEC-370`，41 条）；
> - **下卷（同目录后端审计 `400~699` 卷与新后端安全基线卷）**：后端项目/招投标、人事/资产/财务/行政、统计与绩效全域审计台账（`SEC-400 ~ SEC-686`，34 条）以及面向新后端重写团队的强制安全基线规范。
>
> **脱敏与合规红线**：全册严禁出现任何账号口令、盐值、密码哈希、会话 Token、微信 AppID/AppSecret 原值或片段、数据库连接串、宿主机敏感物理路径及真实员工 PII（姓名/手机号/身份证号/银行卡号/合同明细）。

---

## 1. 全栈安全架构总览与编号治理体系

### 1.1 纵深安全威胁模型与双轨治目标

旧 OA 系统在长期演进中形成了“前端信任后端过滤、后端依赖前端隐藏”的典型双向失守格局：前端层曾遗留查询串 `?token=` 入库与外泄、富文本编辑态裸水合、正则标签改写 mXSS 风险、宽泛路由白名单、365 天明文会话持久化、只读 PII 明文裸露及缺失生产 CSP 响应头；后端单体层则存在免登文件自审批与路径穿越、多岗位免密签发 Token、`XssFilter` 对 `application/json;charset=UTF-8` 100% 旁路、`SqlInjectInterceptor` 漏检 JSON、e签宝回调零验签、上传同源执行 XSS、内嵌预览 SSRF、`/api/**=anon` 路由冲突以及 66.48% 业务端点缺失 `@RequiresPermissions` 等系统性风险。

在后端单体代码只读冻结的前提下，新前端 `oa-web` 在 Phase 2 安全加固与 Phase 3 真机对抗验收中全面落成了**“前端零信任纵深防线”**——即便后端在 `SEC-052` JSON 旁路场景下将恶意 HTML 原样落库，或在 `SEC-023`/`SEC-024`/`SEC-025`/`SEC-056` 场景下缺失接口权限校验，前端依然在**渲染净化、路由拦截、协议白名单、会话断流、屏幕脱敏、静态防回退门禁与严格 HTTP CSP** 七个层面守住客户端安全底线，并将全量 `108` 条后端安全债务精准建档移交新后端重写团队彻底根治。

```mermaid
flowchart TD
  U["浏览器 / 独立 App 宿主"] --> CSP["第 1 层：严格 HTTP CSP 与安全响应头（script-src 'self' / nosniff / same-origin）"]
  CSP --> ROUTER["第 2 层：路由纵深鉴权（guards.ts 分段匹配 + 40 条精确白名单 + 11 路由表父菜单守卫 + safeRedirect）"]
  ROUTER --> SESSION["第 3 层：会话生命周期隔离（12h TTL / 禁落盘 jwtToken / abortInFlightOnLogout / 跨标签被动登出）"]
  SESSION --> MEDIA["第 4 层：零 ?token= 媒体与文件链（file-url 删参 + protectedMedia Header Blob LRU + revokeObjectURL）"]
  MEDIA --> RENDER["第 5 层：内容渲染与富文本防线（quillCompat DOMParser -> sanitizeHtml 终道净化 -> useSafeWangEditor 单通道）"]
  RENDER --> PII["第 6 层：只读 PII 脱敏与打印桥（OaSensitiveText 零明文 DOM + subscribePrintLifecycle + fin-expense 互斥分支）"]
  PII --> GATE["第 7 层：机器防回退门禁（check:hardening 九项门禁 + check:anchors 双向锚点 + uuid >= 11.1.1）"]
```

### 1.2 全册 `SEC-001 ~ SEC-699` 号段归属与单一事实源总账

本册 `147` 条 `SEC-xxx` 编号与 Phase 0 全栈安全审计底表严格 `1:1` 对应，各号段物理正交、零重号、零越界：

| 号段范围 | 独占安全域归属 | 实编条数 | 所在分卷 | 当前治理态势 |
| --- | --- | :---: | --- | --- |
| `001 ~ 039` | 前端全局安全纵深防线（Token 治理 / XSS / 路由 / 会话 / PII / 供应链 / CSP） | **39** | 本卷（上卷） | **100% 前端根治闭环**（经 Phase 2 加固 + Phase 3 离线与隔离栈实网全量验真） |
| `040 ~ 099` | 后端全局安全底座（Shiro / 登录 / 过滤器 / e签宝回调 / 上传预览 / `/api/**` / 密码学 / 供应链） | **33** | 中卷（`001-399` 卷） | 后端只读建档（含 Phase 3 实网坐实取证与门禁附带发现 `SysLoginController.java:274` 脱敏登记） |
| `100 ~ 199` | 后端高扇出公共支撑域（`sys` / `system` / `staff` / `file` / `msg` / `home` / `profile-entrust` / `info` / `signature`） | **26** | 中卷（`001-399` 卷） | 前端已做契约隔离/防腐防御，后端待新后端重写根治 |
| `200 ~ 399` | 后端流程全域（流程引擎与工作台 + 7 大业务流程域共 60 个 Controller） | **15** | 中卷（`001-399` 卷） | 前端已收口至 `src/flow/` 状态机，后端待补齐实例级 ABAC |
| `400 ~ 499` | 后端项目核心、六大台账、工程合同与招投标检测域 | **9** | 下卷（`400-699` 卷） | 归口下卷登记与新后端根治 |
| `500 ~ 599` | 后端人事、考勤、证照、车辆资质、进销存材料、财务与行政域 | **14** | 下卷（`400-699` 卷） | 归口下卷登记与新后端根治 |
| `600 ~ 699` | 后端统计报表与绩效 V1/V2 全域 | **11** | 下卷（`400-699` 卷） | 归口下卷登记与新后端根治 |
| **合计** | **全栈唯一 `SEC-xxx` 权威定义源（`001 ~ 686`）** | **147** | **上 / 中 / 下卷** | 前端 39 项全清零 + 后端 108 项全建档移交 |

> **约束说明**：`scripts/check-debt-anchors.mjs` 在 `handbookScopeAnchors` 中对第 4 册与第 6 册执行全局联合唯一性校验。因此第 4 册只定义 `SEC-001 ~ SEC-699`，**绝不在任何表格首列或标题开头定义 `BD-xxx`**；同一 `SEC-xxx` 在全册内仅于其权威注册表首列定义一次，其余章节均以正文行内提及方式交叉引用。

---

## 2. 前端安全纵深防线权威台账（`SEC-001 ~ SEC-039`，共 39 项）

下表完整承接 Phase 0 全栈安全审计底表检出的全部 **39 项前端安全风险与加固项**（原分布：Critical 4 项、High 13 项、Medium 16 项、Low 6 项），逐项给出原始缺陷定位、Phase 2/3 最终根治源码落点与验证状态。

| 编号 | 原始等级 | 安全子域 | 原始隐患摘要与根因 | 根治后权威源码落点与加固机理 | 当前状态 |
| --- | :---: | --- | --- | --- | :---: |
| `SEC-001` | **Critical** | `?token=` 入库泄露 | `OaRichText` 上传图片将发布人实时 `?token=` 拼入 `<img src>` 持久化落库，引发跨账号会话劫持与 Token 失效后永久裂图 | `src/modules/info/components/OaRichText.vue:55-95` 移除 `currentToken()`，上传优先落无凭据 `/dlfile` 路径，回退离线占位/无凭据 `/dlid/{id}/1`；进出口由 `quillCompat.ts` 剥离历史脏 `token`，由 `useProtectedRichHtmlHydrator.ts` 经 Header Blob 水合 | **已根治** |
| `SEC-002` | **Critical** | `?token=` 入库泄露 | 8 类信息发布流与动态表单 `RichEditorWidget` 上传图片将当前操作人 `?token=` 写入 HTML 跨审批节点流转落库 | `src/flow/dynamic-form/widgets/RichEditorWidget.vue` 同源收敛至 `useSafeWangEditor.ts` + `useProtectedRichHtmlHydrator.ts` + `quillCompat.ts`，入库零凭据、进出双边界剥离历史 `token`、`PublishInfoCommonForm.vue` 与 `RedHeadFileForm.vue` 统一接入只读水合 | **已根治** |
| `SEC-003` | **Critical** | `?token=` 入库泄露 | 动态表单 `UploadWidget` 将带实时 `?token=` 的下载 URL 序列化入 `{ name, fileId, url }[]` 落库，且文件列表使用裸 `<a :href>` | `src/flow/dynamic-form/widgets/UploadWidget.vue:63-191,227-255` 移除 `currentToken()`，落库前经 `toSanitizedUploadItem` 剥离查询串凭据与矩阵参数；`picture-upload` 走 `useProtectedFileObjectUrl` 展示 `blob:`，文件列表改调 `openProtectedFilePreview` | **已根治** |
| `SEC-004` | **High** | `anon` 路径外泄 Token | 劳动合同模板面板 `ContractTplPanel` 向后端 `/dlfile/**=anon` 免鉴权路径冗余拼接实时 `?token=` | `src/modules/crm-hr/components/ContractTplPanel.vue` 移除 `token` 传参，直接调用无参 `buildFileUrlByPath(row.filePath)` 并经平台文件/导航桥承接，彻底阻断 DOM 与复制链接外泄会话凭据 | **已根治** |
| `SEC-005` | **High** | `anon` 路径外泄 Token | 物资二维码弹窗 `GoodsQrCodeDialog` 及父视图向 `/dlfile/imgGoods/*.jpg`（`anon`）冗余传递并拼接实时 `?token=` | `src/modules/drp-material/components/GoodsQrCodeDialog.vue`、`GoodsMaintainView.vue`、`GoodsSearchView.vue` 移除 `token` prop 与绑定，改用无凭据 `buildFileUrlByPath` | **已根治** |
| `SEC-006` | **High** | 预览 URL 外泄 Token | `buildOnlinePreviewUrl` 及全仓 13 处 `window.open` 向不消费 `token` 的 `/onlinePreview=anon` 冗余拼接 `&token=` 且缺 `noopener,noreferrer` | `src/api/file/index.ts` 移除 `&token=` 查询参数；全仓 13 处预览调用统一收口经 `src/core/platform/navigation.ts`（`openExternalUrl` 强制 `'noopener,noreferrer'`）并配合响应头 `Referrer-Policy: same-origin` | **已根治** |
| `SEC-007` | **Medium** | 下载 URL 外泄 Token | 红头文件审批流 `useRedHeadFileForm` 附件下载仍用 `window.open` 裸拼 `/dlid/{id}/1?token=` | `src/modules/flow/publish-info/composables/useRedHeadFileForm.ts` 改走 Header `token` 鉴权的异步 Blob 下载通道（`downloadAndSaveBlob` / `openProtectedFilePreview`），消灭 URL 凭据外露 | **已根治** |
| `SEC-008` | **Medium** | 受保护媒体 DOM 暴露与裂图 | `AppSidebar`、`AppTopbar`、`StaffInfoFormPane`、`CurrUserView` 4 处头像/Logo `<img :src>` 暴露 `?token=`，且 `EntEditDialog` 漏传 Token 致 401 裂图 | `src/core/platform/protectedMedia.ts` 落地 `useProtectedFileObjectUrl`（Header `token` 拉 `/dlid/{id}/1` Blob + 拦截 HTTP 200 JSON 假图片 + 64 项引用计数 LRU + 卸载/登出 `revokeObjectURL`），一次性解决全部 5 处组件（含修复 `EntEditDialog` 裂图） | **已根治** |
| `SEC-009` | **Medium** | 文件 URL 底座契约 | `src/api/file-url.ts` 底层 `buildFileUrlById` / `buildFileUrlByPath` 保留可选 `token` 参数导致回退风险 | `src/api/file-url.ts:40-69` 永久删除 `token` 形参并直接从 `@/core/platform/runtime` 导入 `resolveApiBaseUrl`；`scripts/check-hardening-gates.mjs:52` 规则 8（`token-in-url`）全仓封死 `[?&]token=` 拼接 | **已根治** |
| `SEC-010` | **High** | DOM Clobbering | `sanitizeHtml.ts` 放行全局 `id` 属性（污染 `window.<id>`/`document.<id>`）及宽泛 `/^data-[a-z0-9-]+$/` 通配属性 | `src/core/utils/sanitizeHtml.ts:56-63,388` 彻底从 `ALLOWED_ATTRS` 移除 `id`，并将 `ALLOWED_DATA_ATTRS` 收紧为仅放行 `data-file-id` 与 `data-href` 两项受控属性 | **已根治** |
| `SEC-011` | **High** | CSS 注入 / 外带 / 遮罩 | `sanitizeStyleValue` 放行 `url(...)`、漏检 `image-set(...)` 且允许 `position: fixed` / `z-index` 全屏钓鱼遮罩 | `src/core/utils/sanitizeHtml.ts:66-74,258-270,333-370` 引入排版 CSS 属性白名单 `ALLOWED_STYLE_PROPS`（禁 `position`/`inset`/`z-index`/`transform`/`filter`），经 `decodeCssEscapes` 解码反斜杠转义后彻底阻断 `url(`、`image-set(`、`-webkit-image-set(`、`expression(`、`@import` 等 | **已根治** |
| `SEC-012` | **Medium** | URI 协议校验与降级边界 | `isSafeUri` 放行 `//` 协议相对 URL 与反斜杠混淆；无 `DOMParser` 环境回退黑名单正则放行标签 | `src/core/utils/sanitizeHtml.ts:292-326,481-493` 在 `isSafeUri` 显式阻断 `//`、`/\` 及任何 `\` 字符；无 `DOMParser` 时走 `escapeHtml(html)` Fail-Closed 全量实体转义，零正则放行分支 | **已根治** |
| `SEC-013` | **High** | 富文本编辑态 XSS | `RichEditorWidget` 与 `OaRichText` 编辑态水合后端 HTML 时未调 `sanitizeHtml` 直灌 wangEditor | `src/components/rich-text/useSafeWangEditor.ts:26-28` 固化 `toSafeWangEditorHtml(raw)` = `sanitizeHtml(quillHtmlToWangEditorHtml(raw \|\| '', { wrapTopLevelMedia: true }))`，并经单通道 `setHtml` 驱动，Phase 3 实网 `SEC-052` 对抗验证编辑态零 XSS 执行 | **已根治** |
| `SEC-014` | **High** | 正则改写 mXSS | `quillCompat.ts` 的正则 `TAG_PATTERN` 遇属性内嵌 `>` 提前截断标签，若后置于 `sanitizeHtml` 构成 mXSS 绕过链 | `src/components/rich-text/quillCompat.ts:141-179,247-358` 彻底废除正则分词器，改用离屏 `DOMParser` 遍历真实 DOM 树（无 `DOMParser` 降级 `escapeHtml`），新增 `wrapTopLevelInlineRuns`（根治 `DEF-P3-002`）并确立 `sanitizeHtml` 永远作为终道工序铁律 | **已根治** |
| `SEC-015` | **High** | 伪协议 XSS | `LEGACY_URL_REG` 缺首尾锚点致 `javascript:...//https://...` 通过 `isUrlText` 绑定至 `BidUrlLink.vue` `<a :href>` | `src/modules/flow/project-bid/utils/projectBidPure.ts` 补齐渲染侧首尾锚定校验、`BidUrlLink.vue` 改走协议白名单与 `rel="noopener noreferrer"`，同时按 `LI-193` 保留 `bidLegacyValidatorPure.ts` 表单录入兼容双轨边界 | **已根治** |
| `SEC-016` | **Medium** | 外链协议与窗口隔离 | `BidProjectFormSection` 放行 `ftp://` 且缺 `noopener`；`SignFlowManageView` `window.open(rescissionUrl)` 零协议校验 | `src/modules/bid-detection/composables/useBidDetectionPure.ts` 收紧仅放行 `http:`/`https:` 并补齐 `rel="noopener noreferrer"`；`SignFlowManageView.vue` 收口至 `src/core/platform/navigation.ts` `openExternalUrl`（`normalizeAllowedExternalUrl` 白名单校验 + `'noopener,noreferrer'`） | **已根治** |
| `SEC-017` | **Medium** | 图表 Tooltip 与 CVE 兜底 | `echarts@5.6.0` 命中 `CVE-2026-45249`，且各业务域 HTML 转义函数重复散落未收口 | 新建全局唯一 `src/core/utils/escapeHtml.ts`；`src/components/charts/OaChart.vue:36,104-160` 为未自定义 `formatter` 的 Tooltip 统一注入 `escapeHtml` 安全包装器，离线/实网验证零 Tooltip XSS 执行 | **已根治** |
| `SEC-018` | **Low** | 流程图 SVG 安全基线 | 核验 LogicFlow 与自定义 SVG 设计器节点类型边界（零 `HtmlNode`，纯 SVG `<text>`）及传递依赖 `uuid` | `src/flow/diagram/convert.ts` 将节点类型严格收敛至 `'circle' \| 'diamond' \| 'rect'` 枚举白名单；`package.json:13` 通过 `pnpm.overrides` 将 `uuid` 锁定至 `>=11.1.1` 消缺 `CVE-2026-41907` | **已根治** |
| `SEC-019` | **Low** | 渲染安全静态门禁缺口 | `check-hardening-gates.mjs` 尚未覆盖动态 `token=` 拼接、模板 `javascript:` `href` 与受管平台全局直调 | `scripts/check-hardening-gates.mjs` 升级至九项常驻门禁（规则 1～9，涵盖 `raw-v-html`、`token-in-url`、`js-href-uri`、`platform-global`、`dynamic-script-injection`），纳入 `pnpm verify` 每次必跑 | **已根治** |
| `SEC-020` | **High** | 开放重定向 / 登录卡死 | `LoginView` 未阻断 `//evil`、`/\evil`、控制字符、重复 `?redirect=` 数组崩溃及 `/AUTH/login` 大小写死循环 | 新建 `src/core/utils/safeRedirect.ts`（`sanitizeRedirect`），`LoginView.vue` 直接登录与多岗选岗登录全量接入；Phase 3 用例 `A2`/`B2` 实测 8 组恶意载荷 100% 安全回退站内目标 | **已根治** |
| `SEC-021` | **Medium** | 动态内部路由注入 | `TopbarMessagePopover`、`RelaProcDialog`、`usePortalHome` 直消费后端 `baseUrl` 调 `router.push`；`setup.ts` `/auth` 大小写敏感 | 全量接入 `src/core/utils/safeRedirect.ts` 的 `sanitizeInternalRoutePath`，非法 `baseUrl` 短路不导航；`src/core/setup.ts` 改为大小写无关分段判断 | **已根治** |
| `SEC-022` | **Medium** | 路由守卫机制缺陷 | `guards.ts` 使用非分段 `startsWith('/auth')` 免登判定；4 份路由表手写父守卫误调含白名单短路的 `isRouteAuthed` | `src/app/guards.ts:30-31` 收紧为 `isPathSegmentMatched(normPath, '/auth')` 与 `/notloginonlinefilepreview`；新建唯一标准工厂 `src/core/permission/parentMenuAuthGuard.ts`（直调 `isMenuRouteAuthed`）统一替换全仓 11 份路由表 | **已根治** |
| `SEC-023` | **Critical** | 路由白名单越权篡改（前端闭环 + 后端联动） | `/info/update` 命中 `IGNORE_AUTH_PAGES` 且零 `beforeEnter`，叠加后端 `InfoController.updateInfo` 注释鉴权致任意用户改公告（**Phase 3 实网同步坐实后端 `GET /busi/info/info` IDOR，见中卷**） | 前端已从 `src/core/permission/whitelist.ts` 移除 `'/info/update'`，在 `src/modules/info/routes.ts` 挂载 `createParentMenuAuthGuard(['/info/manage', '/info/mod'])`；Phase 3 真机低权直访 100% 落 `/auth/noauth` 且零写请求；后端侧联动归口 `SEC-186` 驱动彻底修补 | **前端已闭环**（后端待修） |
| `SEC-024` | **High** | 路由白名单越权读写（前端闭环 + 后端联动） | `/bid/edit` 与 `/bid/detail` 命中白名单且零 `beforeEnter`，叠加后端 `BidController` 裸奔致越权读写投标台账 | 前端已从 `src/core/permission/whitelist.ts` 移除 `'/bid/edit'` 与 `'/bid/detail'`，在 `src/modules/bid-detection/routes.ts` 统一挂载 `createParentMenuAuthGuard` 继承父菜单鉴权；后端侧联动归口 `SEC-471` | **前端已闭环**（后端待修） |
| `SEC-025` | **High** | 钻取路由越权读写（前端闭环 + 后端联动） | `/project/detail`（白名单）、`/project/detailIndex`、`/project/detailProjectEdit` 零父守卫且后端 20 接口裸奔 | 前端已从 `src/core/permission/whitelist.ts` 移除 `'project/detail'`，并在 `src/modules/project-core/routes.ts` 为全部 3 条下钻路由挂载 `createParentMenuAuthGuard`；后端侧联动归口 `SEC-402` | **前端已闭环**（后端待修） |
| `SEC-026` | **Medium** | 路由白名单越权读取 | `/car/carusedetail` 命中 `IGNORE_AUTH_PAGES` 且未挂 `/car/caruse` 父菜单守卫 | 前端已从 `src/core/permission/whitelist.ts` 移除 `'/car/carusedetail'`，在 `src/modules/car-qual/routes.ts` 补齐 `beforeEnter: createParentMenuAuthGuard(['/car/caruse'])` | **已根治** |
| `SEC-027` | **Medium** | 资料路由越权浏览 | `/filedown/index`（白名单）及 `/myProfile/list`、`/myProfile/detail` 缺父守卫 | 前端已从 `src/core/permission/whitelist.ts` 移除 `'/filedown/index'`，在 `src/modules/profile-entrust/routes.ts` 接入 `createParentMenuAuthGuard` 收口资料路由鉴权 | **已根治** |
| `SEC-028` | **Low** | 模板预览与白名单前缀碰撞 | `/workflow/wfshow` 缺父菜单守卫；`isIgnoreAuthRoute` 按分段前缀放行存在未来子路径意外继承白名单隐患 | `src/modules/flow/engine-manage/routes.ts` 为 `/workflow/wfshow` 补齐 `createParentMenuAuthGuard`；`src/core/permission/index.ts:74-80` 将 `isIgnoreAuthRoute` 收紧为默认精确路径匹配（`normalizeRoutePath(pattern) === normRoute`），40 条白名单零越界 | **已根治** |
| `SEC-029` | **Low** | 按钮指令响应式失步 | `v-permission` 仅在 `mounted` 物理移除 DOM、缺 `updated` 钩子，同页兼职切岗时权限按钮残留或无法恢复 | `src/core/permission/index.ts:199-266` 改造为 `watchEffect` 订阅响应式权限集合 + 注释锚点占位替换 + `updated`/`unmounted` 完整生命周期；`src/stores/auth.ts:128` 维护 `sessionScopeVersion` 联动外壳刷新 | **已根治** |
| `SEC-030` | **High** | 存储超长有效期与废弃凭据 | `swStorage` 默认 365 天明文 `localStorage` 留存 `token`、全仓零消费的 `jwtToken` 与含手机号 `userInfo` | `src/stores/auth.ts:45,114,151-165,240-258` 确立 `AUTH_SESSION_TTL_MS = 12 * 3600 * 1000`（对齐后端 12h 有效期）、彻底停写并主动清除磁盘 `jwtToken`；Phase 3 `A4` 实测 `_SW_PRODUCTION_token.expires === 43200000` 且 `jwtToken === null` | **已根治** |
| `SEC-031` | **Medium** | 登出/切岗在途请求竞态 | `logout()`、401 踢出与切岗未中断在途慢请求，迟到响应可反向污染切号后状态或弹错误红框 | `src/core/platform/runtime.ts:29-31,124-157` 维护会话级 `AbortController` 与单调递增 `sessionEpoch`，提供 `abortInFlightOnLogout()`；`src/core/http/instance.ts:103,201-206` 自动挂载 `signal` 并对 `ERR_CANCELED` 静默短路 | **已根治** |
| `SEC-032` | **Medium** | 登出/切岗残留泄漏 | `errorBuffer`、`useSettingStore`、漏拼 `entId` 的 `dictCache` 及 2 处裸 `sessionStorage` 未随登出/切岗清理 | `src/stores/auth.ts:139-147,223-225,356-396` 在 `resetLocalState()`、`logout()` 与 `switchPartTimeJob()` 中联动调用 `sessionTempStorage.clearTracked()`、`clearDiagnosticErrors()`、`clearDictCache()`（缓存键补齐 `entId`）与 `useSettingStore().resetToDefault()`（Phase 3 `B2` 实网验真） | **已根治** |
| `SEC-033` | **Medium** | 跨标签同步泄漏与画面驻留 | `AppShell` 丢弃 `initCrossTabSync()` 解绑句柄致监听器累积；跨标签被动登出未跳回 `/auth/login` 致敏感画面驻留 | `src/layouts/AppShell.vue` 保存并在卸载时调用解绑函数；`src/stores/auth.ts:403-448` 经 `subscribeExternalStorageChange` 捕获跨标签登出或同域旧前端 `clear()`（`key === null`）后重置内存缓存并触发 `remoteLogoutRedirectHandler` 立即撤离至 `/auth/login`（Phase 3 `A4` 实测通过） | **已根治** |
| `SEC-034` | **Medium** | 只读身份证号明文裸露 | 人事花名册、证照台账/卡片/费用账单、建造师统计与入职/费用流程只读态明文裸展 18 位身份证号 | 新建 `src/components/sensitive/OaSensitiveText.vue`（屏幕零明文 DOM + 打印态明文桥接），全仓只读点位与 `FlowFieldGrid.vue` 只读分支全量接入，同时严格保护编辑态 `v-model` 零污染（含 `ConstructorLicenceExpenseView.vue:60-63` 拆互斥分支） | **已根治** |
| `SEC-035` | **Medium** | 只读银行账号明文裸露 | 财务银行账户、报销付款、资金/工程/费用审批单只读态明文裸展完整收付款银行账号 | 全仓只读点位、`FlowFieldGrid.vue` 及 `fin-expense` 4 视图 6 处互斥 `v-if/v-else` 分支全量接入 `<OaSensitiveText type="bankCard">`，严格保留编辑与查询栏原始 `v-model` 且打印凭单自动呈现完整明文 | **已根治** |
| `SEC-036` | **Low** | 只读手机号与薪资明文裸露 | 选人弹窗、花名册、通讯录、项目派驻表及招聘/入职流程只读态明文裸展手机号与薪资 | 全仓只读点位与 `FlowFieldGrid.vue` 统一接入 `<OaSensitiveText type="phone" \| "salary">`（薪资固定 `****` 不泄量级，全仓合计 42 处 `<OaSensitiveText>` 应用点），编辑态 `v-model` 严守不脱敏边界 | **已根治** |
| `SEC-037` | **Medium** | 生产运行时依赖漏洞 | `echarts@5.6.0`（`CVE-2026-45249`）、传递依赖 `uuid@9.0.1`（`CVE-2026-41907`）及停更富文本库风险 | `package.json:11-14` `pnpm.overrides` 锁定 `"uuid": ">=11.1.1"` 消除 `CVE-2026-41907`；`OaChart.vue` 内置安全转义包装器免疫 `CVE-2026-45249`；wangEditor 5 入口/出口全套牢 `quillCompat` + `sanitizeHtml` 沙箱隔离 | **已根治** |
| `SEC-038` | **Low** | 开发工具链漏洞与镜像盲区 | 仅限本地/CI 的 `devDependencies`（`tinypool` 等，不入 `dist/`）通告及 `npmmirror` 无审计端点报错 | 固化发版前审计口径：统一使用 `pnpm audit --registry=https://registry.npmjs.org`（避开镜像 404），禁止单测启动 `--api` 暴露非回环端口，生产 `dist/` 产物零开发工具链代码 | **已闭环** |
| `SEC-039` | **High** | 生产 CSP 缺失与阻塞点 | 灰度预览服零安全响应头；`src/core/lodop/` 默认动态注入 `localhost:8000/18000` 脚本及 5 处 `href="javascript:;"` 阻塞 `script-src 'self'` | `src/core/platform/print.ts:185` 默认 `enableCLodopProbe: false` 关停本机端口脚本探测；清零 5 处 `javascript:;` 伪协议链接；`scripts/preview-gray-next.mjs:52-61` 落盘生产级严格 `GRAY_CSP_HEADER` 与三项配套头，Phase 3 离线与实网 6 类关键场景 **0 CSP 违规** | **已根治** |

---

## 3. 前端七大纵深安全防线源码实现精要

### 3.1 零 `?token=` 落库、进出边界剥离与受保护媒体 Blob 桥（对应 `SEC-001 ~ SEC-009`）

旧系统将实时会话 `token` 拼入 `<img src>` 与附件 JSON 数组，在 12 小时内构成跨账号会话劫持，过期/重登后则 100% 永久裂图。新前端从**底层构造、富文本进出边界、动态表单上传与受保护媒体水合**四个环节实施彻底封堵：

1. **底层 URL 构造永久删参落锁（`src/api/file-url.ts:40-69`）**：
   - `buildFileUrlById(fileId)` 与 `buildFileUrlByPath(path)` 已从 TypeScript 签名与运行时实现中永久移除 `token` 形参，仅输出无凭据规范路径 `${base}/dlid/${encodeURIComponent(String(fileId))}/1` 与 `${base}/dlfile${cleanPath}`；
   - `src/api/file-url.ts:7` 直接从 `@/core/platform/runtime` 导入 `resolveApiBaseUrl()`（严禁走 `@/core/platform` 桶导入防依赖环）；
   - `scripts/check-hardening-gates.mjs:52` 规则 8（`token-in-url`）对全仓 `src/**` 扫描 `[?&]token=` 字面量拼接，机器防回退。
2. **富文本与上传组件零凭据写入（`OaRichText.vue` / `RichEditorWidget.vue` / `UploadWidget.vue`）**：
   - `src/modules/info/components/OaRichText.vue:76-90` 与 `src/flow/dynamic-form/widgets/RichEditorWidget.vue` 上传图片后，优先写入免鉴权无凭据 `buildFileUrlByPath(first.filePath)`（对齐后端 `ShiroConfig.java:86` `/dlfile/** = anon`），缺失 `filePath` 时回退离线透明占位 `buildProtectedImgPlaceholderSrc(String(first.fileId))`（1×1 透明 GIF 携带 `#oa-file-id=<id>`，零网络请求）或规范路径 `buildFileUrlById(first.fileId)`；
   - `src/flow/dynamic-form/widgets/UploadWidget.vue:131-144` 在每次发射模型变更前均通过 `toSanitizedUploadItem` 剥离历史脏数据中残留的 `token` 参数及矩阵参数混淆；缩略图（`picture` 形态）通过 `useProtectedFileObjectUrl` 渲染为会话内 `blob:` URL，文件列表取消裸 `<a :href>` 直链，统一改调 `openProtectedFilePreview`。
3. **受保护媒体 Header Blob 桥与 LRU 回收（`src/core/platform/protectedMedia.ts` + `src/components/rich-text/useProtectedRichHtmlHydrator.ts`）**：
   - `protectedMedia.ts:40,74-114` 经 `httpClient` 自动携带请求头 `headers.token` 请求 `GET /dlid/{fileId}/1`（`responseType: 'blob'`），专门拦截后端 `OAuth2Filter.java:78-95` 未授权时返回 HTTP 200 + `application/json` 假图片的陷阱（`:95` 检查 `res.data.size === 0 || contentType.includes('application/json')`）；
   - 内置 `inFlightRequests` 并发去重与 `MAX_CACHE_ENTRIES = 64` 引用计数 LRU 缓存，闲置超容自动 `URL.revokeObjectURL`；并通过 `onSessionCleanup(() => clearProtectedMediaCache())` 绑定至登出/换服钩子，登出瞬间彻底撤销全部内存 ObjectURL；
   - `useProtectedRichHtmlHydrator.ts` 结合 `MutationObserver` 与独立 `effectScope`，自动水合只读 `v-html` 中被 `sanitizeHtml` 剥离网络 `src` 仅留 `data-file-id` 的 `<img>` 以及编辑态离线占位图片，并在内容变更或组件卸载时回收引用计数。

### 3.2 HTML 净化、防 mXSS 适配层与单通道富文本驱动（对应 `SEC-010 ~ SEC-019`）

1. **`src/core/utils/sanitizeHtml.ts` 多层白名单净化内核**：
   - **标签与 DOM Clobbering 防护（`:40-63,388`）**：整棵移除 `DROP_SUBTREE_TAGS`（含 `script`/`iframe`/`object`/`embed`/`form`/`style`/`svg`/`math`/`template` 等）；从 `ALLOWED_ATTRS` 彻底删除全局 `id` 属性，将 `ALLOWED_DATA_ATTRS` 严格收紧为仅放行 `data-file-id` 与 `data-href`；
   - **URI 协议与编码混淆防御（`:93-231,292-326`）**：`isSafeUri` 阻断 `javascript:`、`vbscript:`、`data:text/*`、`data:image/svg*`、`//` 协议相对 URL 以及 `/\`、`\` 反斜杠外跳；`stripQueryTokenFromUrl` 按 Tomcat `application/x-www-form-urlencoded` 语义多轮解码查询参数名（防御 `%74oken`、`t%6fken` 等编码绕过）并剥离历史 `token`；`resolveNormalizedPathSegments` 按 Spring 5.3 `UrlPathHelper` 语义归约 `./..` 与 `;` 分号矩阵参数，自动将受保护 `/dlid/{fileId}/{down}` 图片剥离网络 `src` 转为 `data-file-id`，阻断首次挂载裸请求；
   - **CSS 排版白名单与反外带遮罩（`:66-74,258-270,333-370`）**：`sanitizeStyleValue` 仅放行 `ALLOWED_STYLE_PROPS` 安全排版属性（彻底封杀 `position`/`top`/`left`/`inset`/`z-index`/`transform`/`filter` 全屏钓鱼遮罩），并对属性值执行 `decodeCssEscapes` 反斜杠转义解码后一律拒收 `url(`、`image-set(`、`-webkit-image-set(`、`expression(`、`@import`、`behavior:`；
   - **Fail-Closed 降级与窗口隔离（`:430-432,481-493`）**：为所有 `<a target="_blank">` 自动补齐 `rel="noopener noreferrer"`；在无 `DOMParser` 的非浏览器环境下**严禁回退正则放行**，直接调用 `escapeHtml(html)` 全量实体转义。
2. **`src/components/rich-text/quillCompat.ts` 离屏 `DOMParser` 防 mXSS 与顶层行内归整**：
   - 彻底淘汰易被属性值内嵌 `>` 截断触发 mXSS 的正则 `TAG_PATTERN`，统一改为 `transformHtmlElements`（`:162-179`）经离屏 `DOMParser` 遍历真实 DOM 节点树；
   - 加载方向 `quillHtmlToWangEditorHtml`（`:247-298`）执行 `wrapTopLevelInlineRuns(body, includeMedia)`（`:141-159`），将数据库历史非规范 HTML 中顶层连续裸文本、行内标签及裸 `<img>` 自动包裹入 `<p>`，根治 wangEditor 5 抛 `Text node parent is Editor` 与 `insertFragment` 空指针的编辑区留白缺陷（`DEF-P3-002`）；保存方向 `wangEditorToQuillHtml`（`:316-358`）无损将离线占位或 `blob:` 图片还原为无凭据 `/dlid/{id}/1` 并再次剥离残留 `token`。
3. **`src/components/rich-text/useSafeWangEditor.ts` 单通道驱动与终道净化铁律**：
   - 确立不可违背的管线顺序：`toSafeWangEditorHtml(raw)` 永远先过 `quillHtmlToWangEditorHtml`，再由 `sanitizeHtml` 作为最后一道工序兜底；
   - 针对 `DEF-P3-001`（`<Editor v-model>` 双重 `setHtml` 破坏 Slate 映射及卸载残留防抖抛错），`OaRichText.vue` 与 `RichEditorWidget.vue` 统一去掉 `<Editor v-model>`，仅通过 `defaultHtml` 初始化并由 `useSafeWangEditor` 单通道同向归一去重后单次 `setHtml`，卸载前经 `safeDestroyEditor` 失焦清选区并主动取消 `TextArea.onDOMSelectionChange` 与 `Toolbar.changeToolbarState` 残留防抖定时器。
4. **外链协议白名单与图表安全**：
   - `src/core/platform/navigation.ts:12-17,38-52,105-109` 以 `ALLOWED_EXTERNAL_PROTOCOLS`（`http:`/`https:`/`mailto:`/`tel:`）封堵一切 `javascript:`/`ftp:`/`file:` 外跳并强制 `'noopener,noreferrer'`；
   - 投标立项与中标结果网址按 `LI-193` 实施双轨边界：表单录入侧保真兼容旧系统无锚点规则，只读链接渲染侧 `BidUrlLink.vue` 严格执行锚定协议白名单；
   - `src/components/charts/OaChart.vue:36,104-160` 引入统一 `src/core/utils/escapeHtml.ts` 为默认 Tooltip 注入安全转义格式化器，彻底免疫 `echarts@5.6.0` `CVE-2026-45249`。

### 3.3 路由纵深鉴权、11 份路由表父菜单守卫与防开放重定向（对应 `SEC-020 ~ SEC-029`）

1. **开放重定向与站内动态路径净化（`src/core/utils/safeRedirect.ts`）**：
   - `sanitizeInternalRoutePath` 兼容 Vue Router 重复同名参数解析出的 `string[]`（仅取首项防 `TypeError` 吞错卡死），强制单正斜杠站内路径，通过 `hasUnsafeRedirectChar` 拦截反斜杠 `\` 与 `0x00~0x1f` / `0x7f` 控制字符，并借 `new URL(trimmed, 'https://oa.internal')` 校验同源防 `//` 与 `/\` 外跳；
   - `sanitizeRedirect` 在此基础上经 `isAuthRoutePathname` 大小写无关阻断 `/auth` 与 `/auth/*`，杜绝 `/AUTH/login` 登录回跳死循环。
2. **白名单精确收口与冷启动验活（`src/core/permission/whitelist.ts`、`index.ts`、`src/app/guards.ts`）**：
   - `IGNORE_AUTH_PAGES` 已从 46 条精准削减至 **40 条**（移除 `/info/update`、`/bid/edit`、`/bid/detail`、`project/detail`、`/car/carusedetail`、`/filedown/index` 6 条敏感管理/编辑/下钻路径）；
   - `isIgnoreAuthRoute`（`src/core/permission/index.ts:74-80`）从分段前缀匹配收紧为**默认精确全等匹配**，阻断未来子路径意外继承免鉴权；
   - `src/app/guards.ts:27-31` 采用 `isPathSegmentMatched` 精准界定 `/auth` 与 `/notloginonlinefilepreview` 免登边界，并在路由放行前执行单飞静默验活 `verifyColdStartSession()`（根治 `LI-088` 同域旧过期缓存闪现壳层与冲毁业务深链问题）。
3. **11 份业务路由表统一父级菜单权限继承守卫（`src/core/permission/parentMenuAuthGuard.ts`）**：
   - 公共工厂 `createParentMenuAuthGuard(allowedPaths)` 内部强制直调 `isMenuRouteAuthed`（跳过 `IGNORE_AUTH_PAGES` 白名单短路，严格校验启用菜单 `state === 1`），无权一律重定向 `/auth/noauth`；
   - 全仓已统一接入该标准工厂的 **11 份业务模块路由表**完整清单如下：
     1. `src/modules/bid-detection/routes.ts`（`/bid/detail`、`/bid/edit`、`/detectionServiceManagement/detail`）
     2. `src/modules/car-qual/routes.ts`（`/car/carusedetail`）
     3. `src/modules/flow/engine-manage/routes.ts`（`/flow/manage/ruleGroup`、`/workflow`、`/workflow/wfdraw`、`/workflow/wfshow`）
     4. `src/modules/info/routes.ts`（`/info/update`）
     5. `src/modules/management/routes.ts`（`/management/index`）
     6. `src/modules/performance-v1/routes.ts`（`/performance/MyPerformanceReport`、`/performance/FormDesigner`、`/performance/FormRender`、`/performance/EmployeeConfigDetail`、`/performance/progressDetail`）
     7. `src/modules/performance-v2-settings/routes.ts`（`/performance/settings/employees/:staffId`）
     8. `src/modules/profile-entrust/routes.ts`（`/filedown/index`、`/myProfile/list`、`/myProfile/detail`）
     9. `src/modules/project-contract/routes.ts`（`/project/ticket`、`/project/invoice`）
     10. `src/modules/project-core/routes.ts`（`/project/detail`、`/project/detailIndex`、`/project/detailProjectEdit`）
     11. `src/modules/system/ent-config/routes.ts`（`/system/entmenu`）
4. **响应式按钮权限指令（`src/core/permission/index.ts:199-266`）**：
   - `v-permission` 在 `mounted` 建立 `watchEffect` 订阅响应式 `authStore.permissions`，无权时以注释节点 `<!--v-permission-->` 占位替换而非单向物理丢弃，`updated` 同步权限码变更、`unmounted` 停止监听并清理锚点，彻底消除兼职切岗按钮权限失步。

### 3.4 会话生命周期隔离与在途断流（对应 `SEC-030 ~ SEC-033`）

- **12 小时硬上限与停盘冗余凭据**：`src/stores/auth.ts:45,114,151-165` 将全部认证存储键（`token`/`isLogend`/`isTemporary`/`lastChgPwdTime`/`userInfo`/`authMenus`/`authMenuList`）统一限定为 `AUTH_SESSION_TTL_MS = 12 * 3600 * 1000`（对齐后端 12h 有效期并保持同域灰度 `_SW_PRODUCTION_*` 信封兼容），停写并主动清理磁盘 `jwtToken`（仅保留内存态）。
- **登出/切岗首行断流与全缓存清零**：`src/stores/auth.ts:139-147,223-225,356-396` 在 `logout()`、`resetLocalState()` 及 `switchPartTimeJob()` 中首行触发 `abortInFlightOnLogout()`（轮换全局 `AbortController` 中止全部在途请求、递增 `sessionEpoch` 并回调 `clearProtectedMediaCache()` 撤销全部 `blob:` URL），同步清空 `sessionTempStorage.clearTracked()`、`clearDiagnosticErrors()`、`clearDictCache()`（缓存键纳入 `entId` 防跨企业字典串读）及 `useSettingStore().resetToDefault()`；`src/core/http/instance.ts:201-206` 对 `ERR_CANCELED` 静默短路不弹异常红框。
- **跨标签同步无泄漏与被动撤离**：`src/layouts/AppShell.vue` 持有 `initCrossTabSync()` 返回的解绑函数并在卸载时清理；监听到其他标签页退出或同域旧前端 `localStorage.clear()`（`change.key === null`）时立即重置敏感内存态并经 `remoteLogoutRedirectHandler` 自动撤离至 `/auth/login`。

### 3.5 只读 PII 脱敏、打印态桥接与 `fin-expense` 互斥分支隔离（对应 `SEC-034 ~ SEC-036`）

1. **`src/components/sensitive/OaSensitiveText.vue` 屏幕零明文 DOM 架构**：
   - 支持 `idCard`（前 6 后 4 / 安全比例遮蔽）、`bankCard`（前 4 后 4）、`phone`（前 3 后 4）、`salary`（恒定 `****` 不泄露位数与量级）四类只读脱敏；
   - **屏幕零隐藏明文 DOM**：组件仅渲染单个 `<span ref="valueElRef" class="oa-sensitive-value" v-text="displayText" />`，默认态 DOM 树内绝不常驻明文副本；点击眼形切换按钮局部切换明文，`props.value`、`props.type`、`$route.fullPath` 变更及组件卸载均自动复位掩码态；
   - **打印态明文生命周期桥接（`:134-139`）**：订阅 `src/core/platform/print.ts` 的 `subscribePrintLifecycle`（统一桥接 `beforeprint`/`afterprint`、`matchMedia('print')` 与 `browserPrint`/`printWithFallback`），进入打印瞬间同步写回 `valueElRef.textContent` 为完整明文以供财务出纳凭单制单，退出打印瞬间同步还原屏幕掩码态，且 `@media print` 自动隐藏眼形切换图标。
2. **只读脱敏 vs 编辑态 `v-model` 严隔离红线与 `fin-expense` 4 视图 6 处互斥拆解**：
   - 严禁对任何表单输入或查询栏 `v-model` 做掩码转换（防止将 `****` 脏写回后端数据库）；全仓共 42 处只读点位（含 `FlowFieldGrid.vue` 公共只读分支与人事/证照/财务/工程台账）接入 `<OaSensitiveText>`；
   - 针对旧代码采用单控件 `:readonly="!flowState.isFormEdit"` 混写的 **`fin-expense` 4 个流程视图共 6 处高敏字段**，已 100% 拆分为 `v-if="flowState.isFormEdit"` 原生 `<el-input v-model>` 与 `v-else` 只读 `<OaSensitiveText>` 互斥双分支：
     1. `src/modules/flow/fin-expense/views/ConstructorExpenseView.vue:86-89`：`form.account`（银行账号，`type="bankCard"`）
     2. `src/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue:60-63`：`form.idCard`（身份证号，`type="idCard"`）
     3. `src/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue:122-125`：`form.bankAccount`（银行账号，`type="bankCard"`）
     4. `src/modules/flow/fin-expense/views/ExpenseApprovalView.vue:174-177`：`form.outAccount`（收款单位账号，`type="bankCard"`）
     5. `src/modules/flow/fin-expense/views/InterTransferApplyView.vue:76-79`：`form.outAccount`（转出账号，`type="bankCard"`）
     6. `src/modules/flow/fin-expense/views/InterTransferApplyView.vue:125-128`：`form.inAccount`（转入账号，`type="bankCard"`）

### 3.6 生产严格 HTTP CSP 响应头与供应链防回退基线（对应 `SEC-037 ~ SEC-039`）

1. **真实 HTTP 安全响应头基线（`scripts/preview-gray-next.mjs:52-61`）**：
   灰度预览服已全量装载并经 Phase 3 离线与 `14930` 隔离栈实网逐项硬断言通过（可直接迁移至生产 Nginx `location ^~ /next/` 配置）：

   | HTTP 响应头 | 生产严格配置值 | 安全设计依据与兼容性验证 |
   | --- | --- | --- |
   | `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'` | `script-src 'self'` 严格零 `'unsafe-inline'`、零 `'unsafe-eval'`；`img-src data: blob:` 兼容 Canvas 水印与受保护媒体 Blob 桥；`style-src 'unsafe-inline'` 配合 `SEC-011` 禁绝富文本 CSS `url()`/`image-set()`；`object-src 'none'` / `frame-ancestors 'self'` / `base-uri 'self'` / `form-action 'self'` 封死插件、点击劫持与基址劫持 |
   | `X-Content-Type-Options` | `nosniff` | 阻断浏览器 MIME 嗅探执行静态资源 |
   | `Referrer-Policy` | `same-origin` | 外跳任何第三方链接时不泄漏内部路径与查询串 |
   | `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | 最小权限收敛浏览器高敏硬件接口 |

2. **CSP 阻塞点清零与实网实证**：
   - `src/core/platform/print.ts:185,217-249` 默认将 `enableCLodopProbe` 置为 `false`，不再向 `<head>` 注入 `http://localhost:8000` / `18000` 探测脚本（仅当专用内网套打终端显式开启时按需放行）；
   - 清零全仓 5 处遗留 `href="javascript:;"` 伪协议链接；
   - Phase 3 严格 CSP 与独立 App 验收在 `/next/` 登录页、门户水印/头像、真实富文本详情、ECharts 统计图、休假流程表单（含点击打印与 LogicFlow SVG 流程图）及绩效评分页全量遍历，实测 **`securitypolicyviolation = 0`、`console CSP error = 0`、`clodopRequests = []`、`a[href^="javascript:"] = 0`**。
3. **供应链锁定与九项常驻门禁**：
   - `package.json:11-14` 通过 `pnpm.overrides` 锁定 `"uuid": ">=11.1.1"` 根治 `CVE-2026-41907`；依赖审计命令统一指定 `--registry=https://registry.npmjs.org` 规避镜像源缺失审计端点问题；
   - `scripts/check-hardening-gates.mjs` 固化九项机器防回退门禁（伪类型/暴力强转、内联弹窗、未净化 `v-html`、门禁绕过指令、API 弱 `unknown`、测试暴力强转、`oa-api.ts` SHA-256 防篡改、`token-in-url` 与 `js-href-uri`、`platform-global` 与 `dynamic-script-injection`），与 `scripts/check-debt-anchors.mjs --strict` 一同纳入 `pnpm verify` 每次强制验真。
