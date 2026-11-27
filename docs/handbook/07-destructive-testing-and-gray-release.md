# 全面破坏性验证报告与同域灰度发布运维手册（第 7 册）

> **文档定位**：宏发路桥 OA 网页前端（`oa-web`）上线前破坏性实网验证的权威总结，以及本机隔离验收栈（`14930` / `13307`）安全操作规程与生产环境同域 `/next/` 灰度发布、秒级回退运维手册。  
> **适用读者**：发布与运维工程师、全栈/前端研发、QA 验收负责人与架构评审人。  
> **事实与数据核验基准**：逐项核实自本仓归档验收实录（[Phase 3 写库闭环验收实录](../archive/checklists/phase3-write-closure-report.md)、[Phase 3 安全渗透取证实录](../archive/checklists/phase3-security-pentest-report.md)、[Phase 3 CSP 与双主题验收实录](../archive/checklists/phase3-csp-theme-app-report.md)、[Phase 3 终极收官验收实录](../archive/checklists/phase3-final-acceptance.md)、[Stage 4 灰度子路径与回归实录](../archive/checklists/stage4-gray-and-regression.md)、[Stage 6 终极总回归实录](../archive/checklists/stage6-final-regression.md)）、灰度预览基准 `scripts/preview-gray-next.mjs` 与决策台账 [决策记录](../decisions.md)（`D7`、`D8`、`D12`、`D15`、`D19`、`D25`～`D25.4`）。  
> **脱敏与锚点边界声明**：本册严禁包含任何账号口令、盐值、哈希、会话 Token、数据库连接串、微信凭据或真实员工 PII；文中涉及 `SEC-xxx` / `BD-xxx` 编号均为指向[第 4 册安全审计](./04-security-architecture/00-overview-and-frontend-defense.md)与[第 6 册后端重写蓝图](./06-backend-blueprint/00-systemic-antipatterns.md)的交叉引用，不构成独立锚点定义。

---

## 1. Phase 3 破坏性实网验证全景总览

在完成全站 36 个业务模块重写、五期工程加固与双主题解耦之后，项目围绕本机物理隔离验收栈（后端 `http://127.0.0.1:14930/oa`、隔离库 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011`、专属 Redis `16381`、Blackhole `19021`，以及前端三端口 `5174` 开发服、`5175` `/next/` 灰度预览服、`5176` 无代理独立 App 静态服）开展了四步递进式破坏性实网验证（`T-0088`～`T-0091`），并最终在代码基线 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` 上完成全仓终态总回归与零残余清场。

### 1.1 四步验证全景与历次阶段验收演进

| 阶段 / 任务 | 核心验证目标 | E2E 规格与实网结果 | 关键工程产出与结论 |
| --- | --- | --- | --- |
| **Stage 4 灰度首演**（`T-0061`） | `/next/` 子路径构建、同域存储兼容与全仓回归 | `22 spec / 349 passed / 0 failed`（`11.7m`）；离线 `3 passed / 346 skipped` | 首次验证 `pnpm build:gray` 与 `scripts/preview-gray-next.mjs` 双模态托管 |
| **Stage 6 加固总回归**（`T-0072`） | `T-0071` 永久防回退门禁固化与全仓终审回归 | `22 spec / 349 passed / 0 failed`（`13.1m`）；离线 `3 passed / 346 skipped` | 确立七段（后升级八段）`pnpm verify` 与单会话原子启停规程 |
| **Phase 3 · Step 3.1**（`T-0088`） | 多角色真写库 CRUD、跨账号五态流程闭环、富文本零 `?token=` 与导出魔数 | `p3-multi-role-write-closure.spec.ts`：首轮 `8 passed / 1 failed`（诚实曝光 `DEF-P3-001`）→ 终态 **`9/9 passed`** | 落地 `D25.3` 多角色辅号隔离基础设施、`isSessionAlive` 切 `/sm/user/getCurrUser` 与主动登出硬守卫 |
| **Phase 3 · Step 3.2**（`T-0089`） | 反向安全渗透、后端 `MF-4` 只读/自建取证、`LI-088` 冷启动与跨标签登出 | `p3-security-pentest.spec.ts` + `li088-stale-cache-cold-start.spec.ts`：首轮 `11 passed / 1 failed`（复证 `DEF-P3-001` 扩展面并发现 `DEF-P3-002`）→ 终态 **`12/12 passed`** | 坐实 `SEC-044/050/052/056/059` 与 IDOR `SEC-023/186`；低权 9/9 越权拦截 + 0 写请求；存储型 XSS 0 执行 |
| **Phase 3 · Step 3.3**（`T-0090`） | `5175` 真实 HTTP CSP 头、双企业主题量化实测、`5176→14930` 无 Cookie App 与三视口 | `p3-csp-theme-app-compat.spec.ts` + `stage4-gray-subpath.spec.ts`：首轮 `6 passed / 3 failed`（诚实曝光 `DEF-P3-003`～`006`）→ 终态 **`9/9 passed`** | 真 HTTP CSP 0 违规、独立 App 无 Cookie 跨源直连 `14930` 实证通过、14 张双主题实拍对比落盘 |
| **Phase 3 · Step 3.4**（`T-0091`） | 6 项实网缺陷清零、8 份离线单测固化、终态 Run 3 全仓总回归与 `D25.4` 全清场 | 终态权威 **Run 3（基线 `5ff1cdd`）**：**`27 spec / 378 passed / 0 failed / 0 skipped / 0 flaky`**（`16.4m`）；离线 **`13 passed / 365 skipped / 0 failed`**（`1.7m`） | 6 项实网缺陷 100% 清零；八段 `pnpm verify`（`421 文件 / 6,718 单测`）全绿；七端口 `0` 监听；`13307` 残余 `0` |

### 1.2 多角色写库闭环、跨账号五态流程、富文本零 `?token=` 与导出魔数（`T-0088`）

1. **三业务域真写库 CRUD + 弹窗重开零残留闭环**：
   - **域 1 个人日程**（`/personal/index`，`stm_schedule_info`）：新增 → 检索 → 编辑 → 取消重开新增断言全字段零残留 → 修改 → 详情读回 → 页面删除清理（`GET /busi/index/removeSchedule`）；
   - **域 2 财务费用科目**（`/financialManagement/ExpenseCategories`，`expense_category`）：动态分配未占用 4 位编码 `9899`，新增 → 树表读回 → 编辑 → 重开新增断言编码与名称零残留 → 修改 → 页面删除清理（`POST /expenseCategories/delete`）；
   - **域 3 信息模板**（`/info/mod`，`def_info_mod`）：新增 → 检索 → 编辑 → 返回重开断言名称/描述/删除按钮零残留 → 修改 → `/info/detail` 预览读回正文 → 页面删除清理（`POST /busi/info/removeMod`）；首轮执行严格不放宽 `expectClean()` 断言，诚实曝光 `OaRichText` wangEditor Slate 异常（`DEF-P3-001`），于 `T-0091` 根治后达成 9/9 全绿。
2. **跨账号流程五态全生命周期闭环（企业文化 `/flow/culture?bigCate=6&wfId=400510404100096`）**：
   - 使用物理隔离的双 `BrowserContext`（主账号 `Context A` ↔ 审批辅号 `e2e_auto_approver` `Context B`），刻意避开受隔离环境密钥限制的 `ReimburseApply`，完整跑通六步闭环：
     1. 发起人选择 `[E2E-AUTO]审批辅号` 提交，审批人待办列表可见该实例；
     2. 发起人执行撤回（`toWfApply`）回到可编辑申请态，验真审批人待办即时消失；
     3. 发起人修改备注并重提，审批人打开待办可见最新字段；
     4. 审批人执行直退（`backDirect`），发起人流程日志可见退回原因并恢复可编辑态；
     5. 发起人再提、审批人执行通过（`finishTask`）推动流转；
     6. 发起人通过 UI 撤销（`cancelProcess`）彻底清理在途流程实例，确保零归档残留。
3. **敏感字段脱敏、绩效 V2 与辅助账号安全隔离**：
   - **`<OaSensitiveText>` 四段硬断言**：`/financialManagement/BankAccounts` 因隔离环境 AES 密钥长度不足 32 字节（关联 `BD-580` / `LI-171`）触发后端异常，前端安全降级无 `pageerror`；实网用例在 `/crm/rosterManage`（131 条真实记录）完成「默认 `*` 掩码且 `aria-pressed="false"` → 点击显露 → 复位掩码且 DOM 无明文副本 → `emulateMedia('print')` + `beforeprint` 切明文且按钮 `display: none` → `afterprint` + `screen` 恢复掩码」全生命周期闭环；
   - **绩效 V2 跨角色链路**：主账号巡检 `templates`（含「考核模板」↔「标准母版」只读切换）、`preflight`、`evaluator/score`、`my/report`、`summaries`、`results` 共 6 路由，叠加 `e2e_auto_approver` 独立 Context 巡检 `evaluator/score`、`my/report`，遵守 `V2_DATA_LIMITED_ENDPOINTS` 诚实降级口径，零正式周期写操作、零 `pageerror`；
   - **低权隔离与主账号登出硬守卫**：`e2e_auto_staff` 正常挂载 `/index/mfindex`，`assertSafeAuxiliaryLogout(..., 'main')` 强制抛错拦截防击穿主会话，`e2e_auto_staff` 经 UI 真实登出跳 `/#/auth/login` 并清空本地 token 后，经 `isSessionAlive`（切至受 `OAuth2Filter` 保护的 `GET /oa/sm/user/getCurrUser`，规避 `GET /oa/sm/checkLogin` 配为 `anon` 仅读 Cookie 不读 Header `token` 的历史契约陷阱）验真主账号共享会话毫发无损。
4. **P0 富文本零 `?token=` 入库与跨账号零裂图（验证 `SEC-001`～`SEC-008` 防线）**：
   - 在 `/flow/culture` 真实上传合法 PNG 文件（魔数 `89 50 4E 47 0D 0A 1A 0A`）并提交：抓包硬断言 POST 载荷 **0 处 `?token=` / `&token=`** 且包含 `<img` 标签；
   - 发起人与审批辅号跨账号打开 `/info/detail?wfInstId=...` 时响应体 **0 处 `?token=` / `&token=`**，DOM 内 `<img>` 统一使用 `/dlfile/` 无凭据路径且 `naturalWidth > 0`；测试后同步执行 `cancelProcess` 与 `removeInfo` 双清，上传文件输出结构化标记 `[E2E-UPLOADED-FILE]` 移交 `T-0091` 清场删除。
5. **二进制导出魔数验真（零 URL 凭据下载）**：
   - 在 `/flow/index?type=1` 触发 `GET /oa/process/inst/exportProc`（经 `downloadAndSaveBlob`）：硬断言请求 URL 零 `token=`、请求头携带非空 `headers.token`、返回 HTTP 200 且 `Content-Type` 非 `application/json`，响应首 4 字节精确命中 **XLS 二进制魔数 `D0 CF 11 E0`**（终态 Run 3 实测 90,112 bytes；初跑 110,592 bytes；后端写流后仍返回 `Result` 触发日志告警属既有后端问题 `BD-201`）。

### 1.3 反向安全渗透、`MF-9` 后端实网坐实清单与 `LI-088` 冷启动复验（`T-0089`）

本轮采用物理双分块设计（块 A 离线全 Mock 零 `14930` 依赖 + 块 B `14930` 真机实网取证），全程严格遵守安全边界：零 PII 输出、禁测 `SEC-045/046/047`、禁利用 `SEC-041/043/058` 读取宿主机文件或凭据。

1. **前端纵深安全防线实网验真**：
   - **低权越权拦截（`A1` 离线 + `B1` 实网）**：使用低权辅号 `e2e_auto_staff` 直访 9 条管理/敏感路由，实测 **`blocked = 9/9`（100% 落 `/auth/noauth`）、`publicAllowed = 3/3`（公共入口放行）、`writes = 0`（全过程零写接口发出）**；
   - **开放重定向对抗（`A2` 离线 + `B2` 实网）**：覆盖 `//evil.example`、`/\evil.example`、`javascript:alert(1)`、重复查询数组（恶意首项 + `/a&/b`）、`/AUTH/login`、`%00`、`%0d%0a` 等 **8/8 恶意 `?redirect=` 载荷**，100% 安全回退站内合法目标，0 外跳、0 循环、0 崩溃，且主账号会话全程不受影响；
   - **存储型 XSS / DOM Clobbering / 伪协议 / ECharts 对抗（`A3` 离线 + `B4` 实网）**：在只读详情 `InfoDetailView`、编辑态 `OaRichText` / `RichEditorWidget`、`BidUrlLink` 伪协议与 ECharts Tooltip 五类场景下，**`window.__xssHit === undefined`（0 XSS 执行）、0 外域外带请求、0 DOM Clobbering 残留、0 `position: fixed` 全屏遮罩、0 `javascript:` 链接**；
   - **`LI-088` 过期旧缓存冷启动深链恢复**：离线 3 项（业务深链 `code=1`、首页 HTTP `401`、直开 `/#/auth/login` HTTP `401`）与 `14930` 真后端 1 项（注入过期旧 token 冷启动 `/#/flow/holiday?from=li088`）**4/4 全部 PASS**——零 AppShell/水印闪现、零红框风暴、零登录页往返死循环、静默清理旧鉴权键并保留 `rememberStatus`/`loginCode`、真实重登精准回跳原深链并挂载真实水印；
   - **12h TTL 会话存储与跨标签被动登出（`A4`）**：登录后 `_SW_PRODUCTION_token` 严格落盘 12h TTL 信封（`expires === 43200000`，关联 `SEC-033`），停写 `_SW_PRODUCTION_jwtToken`（实测 `null`，关联 `SEC-030`）；同 `BrowserContext` 第二标签页移除 token 触发浏览器原生 `StorageEvent` 后，首标签页经 `AppShell.vue` `initCrossTabSync` 立即被动登出撤离至 `/#/auth/login`。
2. **完整 `MF-9` 后端高危漏洞实网坐实取证清单（零 PII，供后端治理与第 4 册交叉对照）**：

| 取证序号 | 关联安全审计编号 | 目标端点与 HTTP 方法 | 实测鉴权上下文与无害参数 | 脱敏实测响应元信息 | 实网坐实结论与前端兜底边界 |
| :---: | --- | --- | --- | --- | --- |
| 1 | 匿名审计暴露（`SEC-044`） | `GET /oa/fileAccess/listRecord` | 无 `token`（匿名），`?pageNo=1&pageSize=1` | `HTTP 200`，业务 `code = 0`，`hasListArray = true`，`returnedCount = 1`，`total = 700` | **实网坐实**：`ShiroConfig.java:90` `/fileAccess/**=anon` 致全库 700 条免登外发申请审计记录匿名可读；后端须移出 `anon` 并补齐 `@RequiresPermissions` 与 `entId` 隔离 |
| 2 | 调试回显存活（`SEC-050`） | `GET /oa/sm/code` | 无 `token`（匿名），`?code=e2e_echo_probe`（纯字母数字） | `HTTP 200`，响应正文严格全等回显 `e2e_echo_probe`（`echoedExact = true`） | **实网坐实**：`ShiroConfig.java:63` 与 `SysLoginController.java:69-74` 残留调试回显端点匿名存活；须彻底删除 `/sm/code` 与 `/sm/testReq` |
| 3 | 目录树探测（`SEC-059`） | `GET /oa/directory` | 无 `token`（匿名），`?urls=<Base64(虚拟不存在目录名)>` | `HTTP 200`（非 401），`isArray = true`，`nodeCount = 1`，`matchedProbeName = true`，`hasChildren = false` | **实网坐实**：`ShiroConfig.java:89` 与 `FileController.java:563-576` 允许匿名探测缓存目录结构；须下线演示残留 `/directory`、`/deleteFile`、`/listFiles` |
| 4 | 签章越权分页（`SEC-056`） | `POST /oa/esignSeal/pageList` | 低权辅号 `e2e_auto_staff` `token`（无签章菜单/权限码），补齐 `BD-193` 六空串筛选键防 NPE | `HTTP 200`，业务 `code = 0`，`hasListArray = true`，`returnedCount = 1`，`total = 131` | **实网坐实**：`EsignSealController.java:157-323` 缺失 `@RequiresPermissions` 且 `findAll()` 无 `ent_id` 租户隔离，任意低权员工可分页拉取全库 131 条签章合同元数据；新前端已严守路由与菜单双拦截 |
| 5 | JSON XSS 过滤旁路（`SEC-052`） | `POST /oa/busi/info/save` → `GET /oa/busi/info/info` | 主账号 `token`，请求头 `Content-Type: application/json;charset=UTF-8`，提交自建 `[E2E-AUTO]` 草稿（含 `<img onerror>`、`<svg onload>`、`<form id="location">` 与恶意 CSS） | 写入与回读均 `HTTP 200 / code=0`，原始 `<img`、`onerror=`、`<svg` **未转义原样落库**；前端只读与编辑再水合 **100% 净化**（0 执行、0 外域、0 `pageerror`） | **实网坐实（后端失守 + 前端纵深防御生效）**：`XssHttpServletRequestWrapper.java:38` 精确比对 `"application/json"` 致带 `charset=UTF-8` 的 JSON 载荷 100% 旁路过滤；新前端 `sanitizeHtml` 成功兜底 |
| 6 | 草稿越权读取 IDOR（`SEC-023` / `SEC-186`） | `GET /oa/busi/info/info?wfInstId=<自建[E2E-AUTO]>` | 低权辅号 `e2e_auto_staff` `token`（非创建人/非审批人/非接收人、无信息与流程菜单权限）读取主账号刚创建的未发布草稿 | `HTTP 200`，业务 `code = 0`，`returnedE2ePrefixTitle = true`，`returnedDetailNonEmpty = true` | **实网坐实**：`InfoController.java:90-91` 缺权限注解且 `StmInfoServiceImpl.java:387-389` 将普通用户查看范围校验整段注释屏蔽，低权员工凭 `wfInstId` 即可越权读他人草稿；新前端已移除 `/info/update` 白名单并挂载父菜单守卫 |

- **高危路由与附带发现互引**：
  - **历史通配免登暗门互引（`SEC-066`）**：结合上述 4 条 `ShiroConfig` 匿名放行实证，旧单体 `ShiroConfig.java:59` 存在 `filterMap.put("/api/**", "anon")` 致命规则（详见[第 4 册后端安全审计上卷 §1.3](./04-security-architecture/01-backend-security-audit-001-399.md)与[第 6 册系统性反模式总览](./06-backend-blueprint/00-systemic-antipatterns.md)），故演进期新后端必须采用独占顶层前缀 `/api/v2/` 并在 Nginx 物理切流，严禁任何请求回落旧单体 `/oa/`；
  - **门禁 #4 附带发现互引（`SEC-069`）**：门禁复核期间在只读后端仓 `SysLoginController.java:274` 检出注释代码残留疑似微信凭据对风险，遵循零明文底线绝不抄录原值，已统一归口[第 4 册后端安全审计上卷](./04-security-architecture/01-backend-security-audit-001-399.md)驱动后端立即清理与凭据轮换；
  - **跨源探活与解密异常互引（`LI-194` / `LI-171`）**：`GET /oa/sm/checkLogin` 绕过 Header `token` 归口 `BD-102`；`POST /oa/reimburse/getPayment` 命中同源 32 字节 AES 密钥解密异常归口 `SEC-068` / `BD-584`（新前端 `ReimbursementPaymentView.vue` 已安全捕获降级）。

### 1.4 严格 HTTP CSP、双企业主题、独立 App 无 Cookie 兼容与三视口验真（`T-0090`）

1. **`5175` 真实 HTTP CSP 与安全响应头硬断言（0 违规）**：
   - 本地 `/next/` 灰度预览服务 `scripts/preview-gray-next.mjs:52-61` 默认严格档向全部 HTML 与 `/next/assets/*.js` 下发以下 4 条安全响应头（均经 Playwright 逐字符硬断言通过）：
     - `Content-Security-Policy`：`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`（270 字符，`script-src 'self'` 严格零 `'unsafe-inline'`、零 `'unsafe-eval'`）；
     - `X-Content-Type-Options`：`nosniff`；
     - `Referrer-Policy`：`same-origin`；
     - `Permissions-Policy`：`camera=(), microphone=(), geolocation=()`。
   - 在离线 `A1` 与 `14930` 实网 `B1` 下遍历 6 类关键场景——登录页、门户首页（水印 `#oa-watermark-container` `data:image/png;base64,` 与 `/dlid/` `blob:` 受保护头像）、富文本只读详情（真实 `wfInstId=1052991612461056`）、ECharts 统计图表（`/stat/attenallege`）、请假流程（原生 `window.print()` 桩命中且 **0 请求发往 `localhost:8000` / `18000` 零 C-Lodop 动态注入** + LogicFlow SVG 流程图）、原 `javascript:;` 绩效页（`a[href^="javascript:"]` 计数严格为 **0**）——全程实现 **`securitypolicyviolation = 0`、console CSP error = 0、`pageerror = 0`、`/next/assets/* 404 = 0`**。
2. **澄空浅色（`chengkong`）↔ 星夜深色（`dark`）双企业主题量化实测**：
   - 实网覆盖 7 类代表页面（登录页、门户首页、业务列表 `/system/user`、流程表单 `/flow/holiday`、wangEditor 编辑区 `/flow/culture`、ECharts 图表 `/stat/attenallege`、反馈弹窗 `FeedbackDialog`），全部 14 张浅/暗对比截图落盘于 `.gitignore` 忽略目录 `test-results/phase3-screenshots/`；
   - 核心令牌与计算样式切换实测：`--bg` `#f2f5fa → #0f1726`、`--card` `#ffffff → #162033`、`--text` `#14213a → #e6eefc`；wangEditor `--w-e-textarea-bg-color` `#ffffff → #162033`（`.w-e-text-container` 实测 `rgb(255,255,255) → rgb(22,32,51)`）、`--w-e-toolbar-bg-color` `#f6f8fc → #1b273d`（`.w-e-bar` 实测 `rgb(246,248,252) → rgb(27,39,61)`）；
   - `page.reload()` 刷新持久化保持 `data-theme="dark"`；独立 Context 下辅号 `e2e_auto_staff` 登出（`SEC-032`）立即复位 `html[data-theme="chengkong"]` 且清空 `_SW_PRODUCTION_theme`，主账号共享会话保持存活；
   - 首轮实拍曝光的未登录冷启动暗色失效（`DEF-P3-003`）、生产包 `ElMessage` 样式缺失（`DEF-P3-005`）及暗色饼图/Tooltip 细节（`DEF-P3-006`）已于 `T-0091` 全部根治并经截图目视复核通过。
3. **`5176 → 14930` 独立 App 跨域无 Cookie 纯 Header 兼容实证（用例 `B3`，PASS）**：
   - 以 `VITE_API_BASE_URL=http://127.0.0.1:14930/oa` 串行构建独立 App 生产包至 `test-results/dist-app-compat`（`src/components.d.ts` 零 diff），由无 `/oa` 反向代理的静态服 `http://127.0.0.1:5176` 托管，模拟未来 Electron/Tauri/Capacitor 独立壳层运行态（详细架构契约见[第 5 册独立 App 解耦与演进指南](./05-standalone-app-architecture.md)）；
   - 核对后端 CORS 源码（`WebMvcConfigurer.java:69-89`、`OAuth2Filter.java:34-35,82-88`、`FileController.java:210-319`）后，使用 `e2e_auto_approver` 独立 Context 实测：全程 `document.cookie === ""`、`/sm/login` & `/sm/user/getCurrUser` & `/sm/menu/nav` 直连 `14930` 均返回 `HTTP 200 / code=0`、跨源 `/dlid/` 以 Header `token` 拉取真实二进制转 `blob:` URL 渲染成功、**`5176/oa/*` 误回退请求 = 0**、**CORS 失败 = 0**、**`pageerror = 0`**，结束 `finally` 释放 `5176` 端口。
4. **三档视口（`1680×960` / `1280×720` / `375×812`）零越界验真**：
   - 桌面宽屏 `1680×960` 与笔记本标准屏 `1280×720` 全页面始终 `scrollWidth <= clientWidth`（0 溢出）；
   - 首轮在 `375×812` H5 窄屏诚实曝光已登录业务页横向溢出（`DEF-P3-004`：首页 `466~469/375`、暗色首页 `446/375`、实网流程页 `409/375`、用户列表 `398~400/375`）；经 `T-0091` 修复并在 `p3-csp-theme-helpers.ts` 补齐元素级 `getBoundingClientRect()` 越界校验后，离线 `A3` 与实网 `B4` 全部三档视口实现 **0 横向溢出、0 元素越界**，H5 侧栏抽屉与 `.form-actionbar` 吸底栏适配完好。

### 1.5 六项实网缺陷清剿、离线回归单测与终态 Run 3 总回归收官（`T-0091`）

#### （1）Phase 3 实网检出 6 项前端缺陷清零台账

| 缺陷编号 | 级别 | 发现阶段 | 根因定位与精准修复方案 | 固化离线回归单测（共 8 份） |
| --- | :---: | --- | --- | --- |
| **`DEF-P3-001`** | P1 | `T-0088` / `T-0089` | `OaRichText.vue` 与 `RichEditorWidget.vue` 同时绑定 `<Editor v-model>` 与 `setHtml` 引发双写重入；wangEditor `TextArea/Toolbar.destroy()` 未取消防抖选区回调致 100ms 窗抛 `Can not get editor instance`；`InfoModView.vue` 先挂编辑态再拉详情放大重入。新增共用单通道组合式 `src/components/rich-text/useSafeWangEditor.ts` 去除 `<Editor v-model>`、双侧同向归一去重并安全取消防抖回调；`InfoModView.vue` 改先拉详情加 `editTicket` 防过期响应覆盖且失败早退 | `safe-wang-editor.spec.ts`、`wang-editor-real-sethtml.spec.ts`、`rich-text-security.spec.ts`、`info-views.spec.ts` |
| **`DEF-P3-002`** | P2 | `T-0089` | 后端存量富文本顶层同时含块级节点与裸文本/行内节点/裸 `<img>` 时 Slate `insertFragment` 抛错致编辑区留白。在 `src/components/rich-text/quillCompat.ts` 加载向新增 `wrapTopLevelInlineRuns`（含 `wrapTopLevelMedia`），幂等包裹顶层裸行内节点入 `<p>` 并保持经 `sanitizeHtml` 净化 | `safe-wang-editor.spec.ts`、`wang-editor-real-sethtml.spec.ts` |
| **`DEF-P3-003`** | P1 | `T-0090` | 仅登录后挂载的 `AppShell.vue` 实例化 `useSettingStore()`，致 `/auth/login` 等无外壳路由冷启动时 `html[data-theme]` 为空、忽略持久化 `dark` 主题。在 `src/main.ts` `registerPlugins(app)` 之后、`app.mount` 之前调用 `useSettingStore()` 立即同步 `dataset.theme` | `t91-theme-cold-start-h5-overflow.spec.ts`、`main-bootstrap.spec.ts` |
| **`DEF-P3-004`** | P1 | `T-0090` | `375×812` 窄屏 `.app-topbar` / `.topbar-breadcrumb`、`.workspace` / `.content-area` 及 `OaTable` 缺 `min-width: 0` 与窄屏收敛；跨 `960px` 断点 `.workspace` 保留 `margin-left` 过渡致瞬态裁切；`oa-page` 切场含 `transform: translateY` 破坏 `.form-actionbar` 固定定位。修复 `app-topbar.scss`、`AppShell.vue`（`overflow-x: clip` + `≤960px` 禁用 `margin-left` 过渡）、`src/styles/index.scss`（`oa-page` 仅保留 `opacity`）与 `OaTable.vue` | `t91-theme-cold-start-h5-overflow.spec.ts`（叠加 E2E `getBoundingClientRect()` 元素级断言） |
| **`DEF-P3-005`** | P1 | `T-0090` | `unplugin-vue-components` 仅自动注入模板 `<el-*>` 样式，`src/main.ts` 仅引入 `base.css`，致生产包缺失 `el-message.css` 定位规则，`ElMessage` 沦为 `<body>` 底部全宽堆叠块。在 `src/main.ts` 显式引入 `el-message.css`、`el-message-box.css`、`el-notification.css`、`el-loading.css`（位于 `base.css` 与 `./styles/index.scss` 之间） | `t91-theme-cold-start-h5-overflow.spec.ts`（`live-list-dark.png` 复拍验证顶部居中悬浮） |
| **`DEF-P3-006`** | P3 | `T-0090` | 深色模式下 ECharts 饼图外部标注光晕可读性不足、顶栏 `el-tooltip` 仍为白底。在 `src/components/charts/chartPalette.ts` 为 `ChartThemeTokens` 增 `isDark?: boolean`，`applyPieLabelTheme` 仅在暗色下注入 `--text-2` / `--card` 令牌（浅色原样不变）；`src/styles/element-theme.scss` 暗色下 `.el-popper.is-dark` 对齐 `--toast-bg` / `--toast-text` / `--line-strong` | `oa-chart-pie-label-theme.spec.ts`、`oa-chart.spec.ts`、`t91-theme-cold-start-h5-overflow.spec.ts` |

> 上述 **8 份** Vitest 离线回归单测由 **4 份新建**（`tests/unit/components/charts/oa-chart-pie-label-theme.spec.ts`、`tests/unit/components/rich-text/safe-wang-editor.spec.ts`、`tests/unit/components/rich-text/wang-editor-real-sethtml.spec.ts`、`tests/unit/layouts/t91-theme-cold-start-h5-overflow.spec.ts`）与 **4 份增补/适配**（`oa-chart.spec.ts`、`rich-text-security.spec.ts`、`main-bootstrap.spec.ts`、`info-views.spec.ts`）构成，全部纳入离线 `pnpm verify` 永久回归防回退。

#### （2）终态权威 Run 3 收官实测汇总（基线 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`）

| 终态门禁与回归维度 | 权威实测指标 | 退出码 |
| --- | --- | :---: |
| **八段 `pnpm verify`（100% 离线）** | `typecheck`（0 errors）、`lint`（0 errors）、`format:check`（通过）、`check:colors`（1,524 文件 0 违规）、`check:hardening`（1,964 文件九项 0 违规）、`check:anchors --strict`（1,497 源码 / 324 引用 / 381 台账 / 181 API 文件 / 1,167 标识符 0 违规）、`test:unit`（**421 文件 / 6,718 单测全绿**）、`build:vite`（`33.10s`） | `0` |
| **`/next/` 灰度生产构建** | `pnpm build:gray`（`31.89s`）；`dist/index.html` 含 `/next/assets/` = `True`；`src/components.d.ts` 零 diff | `0` |
| **终态权威 Run 3 全仓 `14930` 真机 E2E** | `$env:CI='1'; pnpm test:e2e`（`2026-11-26 11:20:43`～`11:37:07`，耗时 `16.4m` / `984.9s`）：**`27 spec / 378 passed / 0 failed / 0 skipped / 0 flaky`**（涵盖 6 项常规/灰测/冷启动 spec + 3 项 Phase 3 破坏性 spec + 18 项全站 Layer 1～4 业务与流程 spec） | `0` |
| **停栈与七端口释放复核** | `stack-control.ps1 -Action status`：`就绪: 否。专属进程都未运行。`；七端口（`14930 / 18096 / 16381 / 19021 / 5174 / 5175 / 5176`）测试前后监听数均为 **`0`** | `0` |
| **停栈态全仓离线 E2E** | `$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`（耗时 `1.7m`）：**`13 passed / 365 skipped / 0 failed`**（13 条零后端依赖离线用例全绿，365 条真机用例按 `D19` 安全跳过） | `0` |

---

## 2. 本机隔离验收栈运维与 `D25`～`D25.4` 安全操作规程

本节固化经 `D19`、`D25`、`D25.1`、`D25.2`、`D25.3`、`D25.4` 六项决策逐步完善的本机隔离验收栈运行与清场标准操作规程（SOP），供后续增量验收或回归测试严格遵照执行。

### 2.1 隔离栈拓扑与生产隔离不可逾越红线

本机隔离验收栈位于只读目录 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011`，具备物理级出站阻断（`LoopbackOnlySecurityManager`）、黑洞外网代理（`19021`）与无定时调度入口（`OaApplicationNoSched`），其端口与职责划分如下：

| 端口 | 角色归属 | 监听性质与运维边界 |
| :---: | --- | --- |
| `14930` | 隔离验收后端（`/oa`） | 由 `stack-control.ps1` 启停管理，停栈后必为 `FREE` |
| `18096` | 旧前端只读参照基准 | 由 `stack-control.ps1` 启停管理，停栈后必为 `FREE` |
| `16381` | 隔离栈专属 Redis（`db0`） | 由 `stack-control.ps1` 启停管理，停栈后必为 `FREE` |
| `19021` | Blackhole 出站黑洞代理 | 由 `stack-control.ps1` 启停管理，停栈后必为 `FREE` |
| `13307` | 本机共享隔离 MySQL 服务 | 专属隔离库 `oa_v2_realdata_uat_master_accept_20261011`，不随 `stack-control.ps1 stop` 停服，仅授权内按 `D25.1`～`D25.4` 操作 |
| `5174` / `5175` / `5176` | 本地前端三测试端口 | `5174` Vite 开发服、`5175` `/next/` 灰度预览、`5176` 无代理独立 App 静态服；测试前后必为 `FREE` |

**五条零妥协安全红线**：
1. **严禁直接运行生产包 jar**：严禁运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（内置 `pro` 生产配置），严禁以 `pro`、`qjPro` 或默认 profile 启动任何后端进程；
2. **严禁修改四大只读仓**：严禁改动 `D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、`control-main-20260807` 及 `v2-master-local-acceptance-20261011` 内的受管代码与配置文件；
3. **硬校验目标库铁律**：任何经授权访问隔离库的脚本，执行前必须在内存中解析 `conf\application-dev.yml` 并硬断言 `host === '127.0.0.1'`、`port === 13307`、`db === 'oa_v2_realdata_uat_master_accept_20261011'`，任一不符立即中止，严禁触碰 `3307` 源库、`13306` 或任何非回环地址；
4. **凭据零暴露**：严禁在命令行 `-p` 参数、终端标准输出、测试日志、截图、文档或提交信息中泄露任何账号口令、盐值、哈希、Token 或连接串明文；调用 `mysql.exe` 必须经临时 `defaults-extra-file` 并在 `finally` 块立即删除复核；
5. **单元测试离线纯净**：`pnpm verify` 与全部 Vitest 单元测试严禁依赖后端或隔离库。

### 2.2 `stack-control.ps1` 启停保活与单会话原子 `try...finally` 规范

Stage 6 实测中曾暴露 Windows 平台典型陷阱：若在独立短命令会话中执行 `stack-control.ps1 -Action start`，命令退出时 Windows Job Object 会自动回收其派生的全部子进程，导致后续会话连接 `127.0.0.1:14930` 被拒。因此必须严格遵循以下两种合规保活模式之一：

1. **自动化 E2E 首选——单 PowerShell 会话原子 `try...finally` 闭环**：在同一会话内串联「预检端口空闲 → `start` → `status` 核验 `就绪: 是` → 执行 E2E → 清场与对账 → `finally` 中强制 `stop` 并复核 `就绪: 否` 与七端口 0 监听」：

```powershell
$StackCtrl = 'D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1'
try {
    & $StackCtrl -Action start
    if ($LASTEXITCODE -ne 0) { throw "stack start failed: $LASTEXITCODE" }
    & $StackCtrl -Action status
    if ($LASTEXITCODE -ne 0) { throw "stack status not ready: $LASTEXITCODE" }

    $env:CI = '1'
    pnpm test:e2e
    if ($LASTEXITCODE -ne 0) { throw "playwright e2e failed: $LASTEXITCODE" }
} finally {
    & $StackCtrl -Action stop
    & $StackCtrl -Action status
    $listening = Get-NetTCPConnection -LocalPort 14930,18096,16381,19021,5174,5175,5176 -State Listen -ErrorAction SilentlyContinue
    if ($listening) {
        Write-Warning ("Residual listening ports detected: " + (($listening | Select-Object -ExpandProperty LocalPort -Unique) -join ','))
    }
}
```

2. **多步交互排查备选——`IsDaemon` 常驻托管**：仅在需要跨多个独立交互步骤联调时，由常驻守护会话（`IsDaemon`）拉起并保活隔离栈，任务收官前必须显式执行 `-Action stop`、确认 `-Action status` 返回 `就绪: 否`，并复核七端口全部 `FREE`。

### 2.3 测试账号无回显对齐与 `[E2E-AUTO]` 多角色独立建模（`D25.1`～`D25.3`）

- **主测试账号无回显解锁（`D25.1`）与 7 路由幂等补权（`D25.2`）**：仅针对 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011`，经内存计算 `LOWER(SHA2(CONCAT(IFNULL(salt, ''), LOWER(MD5(plain_pwd))), 256))` 与 `defaults-extra-file` 单行解锁对齐 `.env.local` 口令并置 `curr_login_times=0, lock_state=0, state=1, delete_mark=0, chg_pwd_time=NOW()`；同时在 `vite.config.ts` 保留 `4890` 默认回退而注释 `.env.development` 覆盖项，保障 `.env.local` 中的 `14930` 生效。
- **多角色 `[E2E-AUTO]` 辅助账号独立建模规程（`D25.3` + `Run 3` 实战校准）**：
  1. **严禁修改任何存量真实员工账号或存量业务角色**，全部辅助实体带 `[E2E-AUTO]` 标识并在独立主键号段（`8800880000000001` / `8800880000000002`）内幂等创建；
  2. **关键字段 `sm_user.source = 2`（必守避坑）**：辅助账号必须以常规用户 `sm_user.source = 2` 创建，**严禁设为 `source = 1`**（排查轮实证：`SmEntMapper.queryEntById` 对 `source = 1` 假定企业默认账号单行唯一，若误建多个 `source = 1` 行会直接引发企业查询结果集多行异常）；
  3. **账号公共安全属性**：`ent_id = 1`、绑定同企有效活跃 `org_id`（及对应 `def_staff_base` 员工行）、`user_type = 3`、`property = 2`、`state = 1`、`delete_mark = 0`、`lock_state = 0`、`curr_login_times = 0`、`chg_pwd_time = NOW()`（距当前及隔离栈模拟时刻 `< 90` 天，规避 `isTemporary = true` 强制改密拦截），且 `user_name` **不含 `"管理员"`、非 `sys%` 前缀**；
  4. **常规非管理员双轨菜单与权限链**：后端 `SysMenuController` / `SmMenuMapper.xml` 对 `user_name` 不含 `"管理员"` 的普通用户**不读 `sm_user_menu`**，仅经 `sm_user_role → sm_role_menu` 查询，且 `SmMenuServiceImpl` 从 `upper_menu_id = 0` 逐层递归构树；同时 `OAuth2Realm.java:50` 对非超管仅经 `getUserPermissionsFromRole` 校验 `@RequiresPermissions`。因此必须配套新建 2 个 `[E2E-AUTO]` 专属自定义角色（`sm_role.role_type = 2`）并绑齐自 `upper_menu_id = 0` 起的完整祖先菜单链及 `menu_type = 2` 按钮权限：
     - **低权员工 `e2e_auto_staff`**（`userId/staffId/roleId = 8800880000000001`）：仅授基础门户/个人入口 2 条菜单，**管理菜单（`/info/*`、`/bid/*`、`/project/*`、`/car/*`、`/system/*`、`/flow/*`、`/workflow/*`）零命中**；
     - **审批/考评辅号 `e2e_auto_approver`**（`userId/staffId/roleId = 8800880000000002`）：授予流程大厅 + 绩效 V2 考评完整祖先链菜单及 6 条流程流转按钮权限（`process:inst:finishTask`、`backDirect`、`toWfApply`、`cancelProcess`、`exportProc`、`urgeTask`）；
  5. **主动登出硬守卫**：自动化套件统一通过 `tests/e2e/helpers/multiRoleAuth.ts` 的 `createIsolatedRoleContext` 隔离会话与 `assertSafeAuxiliaryLogout` 拦截对主账号调用 `/sm/logout`，防止同套件共享令牌失效。

### 2.4 `D25.4` 收紧后的精确清场铁律、`stm_msg_receive` 事故复盘与 `M3` 实证

#### （1）`stm_msg_receive` 历史孤儿行误清事故透明披露与 `D25.4` 裁定

- **事故经过**：在 `T-0091` 二轮首次试跑（`sm_user.source = 1` 排查轮）收尾执行 433 张基表逐表行数对账时，发现隔离库 `stm_msg_receive` 总行数由原始快照 `316,852` 降至 `187,514`（净减少 **`129,338`** 行）。复查定位为该轮临时清场脚本对 `stm_msg_receive` 使用了宽泛的“无主孤儿行”删除条件（`LEFT JOIN stm_msg ... WHERE m.msg_id IS NULL`），而非仅按本轮 `[E2E-AUTO]` 父表 `msg_id` 主键成对删除，从而连带清除了原始快照原本就遗留的 `129,338` 条非 `[E2E-AUTO]` 无主历史孤儿行。
- **影响边界澄清**：全过程严格锁定本机专属隔离验收库 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011` 快照，**绝对未触及 `3307` 只读源库、任何其他测试库与生产环境**。
- **Owner 裁定（`D25.4`）**：Owner 正式接受当前 `13307` 隔离快照现状（无需重刷镜像），并批准永久收紧自动化清场规程，随后在 Run 3 与门禁 #4 `M3` 只读复核中 100% 严格执行新规。

#### （2）`D25.4` 永久收紧后的精确清场四条铁律

1. **显式清单覆盖**：正式将 `stm_msg_receive` 纳入 `D25.3` / `MF-1` 允许清场表清单（与 `stm_user_online`、`sm_user_token`、`stm_login_log`、`stm_sys_log`、`stm_msg`、`queue_mail`、`queue_sms`、`stm_file_operation_record` 并列）；
2. **仅限主键精确成对清理**：一切针对 `13307` 隔离库的自动化清场，**仅限删除本轮产生且带 `[E2E-AUTO]` 标记的父行，以及按本轮捕获的父表主键（`msg_id`、`wf_inst_id`、`proc_inst_id > 0`、`file_id`、辅助账号 `user_id`/`staff_id`/`role_id`）精确成对关联的子行**；
   - 流程历史清理关联 `proc_inst_id` 时，**必须严格过滤 `proc_inst_id > 0`**（严防误伤 `his_wf_info` 中 `proc_inst_id = 0` 的 9,614 条真实历史归档单）；
   - 上传附件清场必须先在内存中读取 `application-dev.yml` 的 `oa.filepath`，经 `[System.IO.Path]::GetFullPath(...)` 硬断言目标文件严格位于上传根目录之内（`outsideRoot = 0`）并物理删除复核 `Test-Path = False` 后，再同步删除对应 `sm_file` 主键行；
3. **严禁宽泛条件删除存量数据**：**严禁按孤儿、无主（`LEFT JOIN ... IS NULL`）或无限定时间窗等宽泛模糊条件清理任何存量数据**；历史豁免单（`inst_wf_info.wf_inst_id = 1537304693055488` 与 `fm_process_inst.proc_inst_id = 1537304700059648`）及非 `[E2E-AUTO]` 其他项目标记一律严禁触碰；
4. **清场前后先计数留档**：执行任何清场操作前与完成后必须分别采集全库基表计数并逐表对账，出现任何非预期行数偏差立即中止并上报主控与 Owner；清场结束后须删除工作区临时 `.env.local`（严禁触碰主仓 `.env.local`）及临时 `defaults-extra-file`。

#### （3）Run 3 清场成效与 `M3` 授权只读复核实证数据

- **终态 Run 3 清场对账**：共精准还原 38 张运行期变更表（含 6 张辅助账号/角色表、7 张运行期日志/消息表［其中 `stm_msg` 与 `stm_msg_receive` 严格 `10/10` 按本轮 `msg_id` 成对清理，零连带变动］、9 张附件与流程历史/队列表、16 张业务表单/台账表），物理删除 2 个测试上传 PNG（`outsideRoot = 0`、`physicalMissing = 0`），433 张基表对照 Run 3 跑前基线实现 **`FINAL_COUNT_MISMATCH_TABLES = 0`**，全库 323 张含文本列表动态扫描排除豁免单后 **`REMAINING_NON_ZERO_COUNT = 0`**，辅助账号/角色 **`AUX_LEFT = 0`**，worktree `.env.local` 已删除（`False`）。
- **门禁 #4 `M3` 独立只读 `SELECT COUNT(*)` 实证表**（`2026-11-26 16:41:37`，停栈七端口 `0` 监听态执行，零凭据、零 PII，临时配置文件 `finally` 销毁复核 `TMP_CFG_EXISTS = false`）：

| 核验指标 | 只读 SQL 校验语义 | 实测精确计数 | 核验结论 |
| --- | --- | ---: | --- |
| `stm_msg_total` | `SELECT COUNT(*) FROM stm_msg` | `189,694` | 实证留档 |
| `stm_msg_receive_total` | `SELECT COUNT(*) FROM stm_msg_receive` | `187,514` | 与 `D25.4` 裁定现状精确一致 |
| `stm_msg_receive_orphan` | `stm_msg_receive LEFT JOIN stm_msg ON msg_id WHERE m.msg_id IS NULL` | `0` | 全部 `187,514` 行均具 `stm_msg` 有效父行 |
| `sm_file_e2e_auto_residual` | `sm_file` 全部 4 个字符列（`file_name, file_sign, file_path, wx_file_path`）联合匹配 `%[E2E-AUTO]%` | `0` | `[E2E-AUTO]` 上传附件行零残余 |
| `inst_wf_info_exempt` | `inst_wf_info WHERE wf_inst_id = 1537304693055488` | `1` | 历史豁免单完整保留 |
| `fm_process_inst_exempt` | `fm_process_inst WHERE proc_inst_id = 1537304700059648` | `1` | 关联历史豁免流程实例完整保留 |

---

## 3. 同域 `/next/` 灰度发布与 1 分钟秒级回退运维手册

按照 `D8`（同域共享 `localStorage`）、`D12`（`/next/` 灰度路径 + 先 5～10 人试用再切默认入口 + 旧版保留至少 1 个完整月度业务周期）与 `D15`（前缀隔离安全登出 + 回调路由兼容）决策，本节给出可直接落地的生产构建验真、Nginx 安全配置、三阶段切流检查单与 1 分钟秒级回退预案。

### 3.1 生产构建与产物验真规程

> **严禁并发竞态铁律**：`pnpm verify` 末段会执行 `vite build` 覆写 `dist/`，且 `unplugin-vue-components` 会在构建期校验/刷新 `src/components.d.ts`。发布打包时**必须先独立跑完 `pnpm verify`（八段全绿），再串行执行 `pnpm build:gray`**，严禁两者并发运行！

```powershell
# 第一步：串行执行全量八段门禁（离线零后端依赖，必须 exit 0）
pnpm verify

# 第二步：串行执行 /next/ 灰度生产构建（vue-tsc -b && vite build --base=/next/）
pnpm build:gray

# 第三步：产物自动验真（核验 /next/assets/ 前缀落盘且 src/components.d.ts 零脏改）
node -e "
const fs = require('fs');
const { execSync } = require('child_process');
const html = fs.readFileSync('dist/index.html', 'utf8');
const hasNext = html.includes('/next/assets/');
const compDiff = execSync('git diff --name-only src/components.d.ts', { encoding: 'utf8' }).trim();
console.log({ hasNextAssets: hasNext, componentsDtsDirty: Boolean(compDiff) });
if (!hasNext || compDiff) process.exit(1);
"
```

- **产物结构核对基准**：确认 `dist/` 包含入口 `dist/index.html`（内部 `<script>` / `<link>` 均以 `/next/assets/` 开头）、哈希构建产物 `dist/assets/*.{js,css,jpg}` 及消息提示音 `dist/media/*.mp3`。
- **发版前本机模拟验真**：可执行 `pnpm preview:gray`（默认端口 `5175`——注：`scripts/preview-gray-next.mjs:200` 当前调用 `server.listen(PORT)` 未显式指定 `host`、默认监听本机全部网卡，本机访问 `http://127.0.0.1:5175/next/`，**仅限受控内网开发/验收机临时使用**；`GET /__gray_health__` 返回 `200 ok`，可通过 `GRAY_PREVIEW_PORT` 与 `VITE_API_PROXY_TARGET` 调整端口与代理目标）在发版包交付运维前做最终响应头与静态加载抽检。

### 3.2 生产级 Nginx `/next/` 子路径完整配置样例

以下配置严格对齐 `scripts/preview-gray-next.mjs:52-61` 经 Phase 3 真机验证的 **4 条严格安全响应头**、SPA 回退语义、差异化 `Cache-Control` 策略与 `/oa/` 反向代理口径（不含任何真实生产 IP、域名或凭据；部署时请将 `<生产部署目录>`、`<旧前端部署目录>` 与 `<内网后端地址>` 替换为实际环境值）。

> **Nginx `add_header` 继承陷阱警示**：Nginx 规定一旦子 `location` 块内出现任意一条 `add_header`（例如配置 `Cache-Control`），该 `location` 将**不再继承**父级 `server` 块的全部 `add_header`！因此必须先将 4 条安全响应头抽为独立片段 `oa-next-security-headers.conf`，并在每个定义了 `Cache-Control` 的子 `location` 中显式 `include`，确保 HTML 与所有静态资源均 100% 携带完整安全响应头。

#### （1）公共安全响应头片段（`/etc/nginx/snippets/oa-next-security-headers.conf`）

```nginx
# 与 scripts/preview-gray-next.mjs:52-61 经 Phase 3 实网 0 违规验真的严格基线逐字符一致
# 严禁向 script-src 放开 'unsafe-inline' 或 'unsafe-eval'
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "same-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
```

#### （2）同域主站点 `server` 块灰度配置片段

```nginx
# ==============================================================================
# 同域 /next/ 灰度发布生产配置（旧版 / 原地保留不动，支持 1 分钟秒级回退）
# 1. 新前端产物来源：pnpm build:gray 生成的 dist/ 目录，发布至 <生产部署目录>/dist/
# 2. 灰度期间旧版入口 location / 保持原样，新旧同域共用 _SW_PRODUCTION_ 登录态（D8）
# ==============================================================================

# 1) /next（无尾斜杠）规范化 302 跳转至 /next/，防止相对路径解析异常
location = /next {
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    add_header Cache-Control "no-store" always;
    return 302 /next/;
}

# 2) /next/index.html 严禁浏览器缓存（保障版本发布与 1 分钟回退即时生效）
location = /next/index.html {
    alias <生产部署目录>/dist/index.html;
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    expires -1;
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
}

# 3) /next/assets/ 为内容哈希文件名，启用 30 天不可变长缓存
location ^~ /next/assets/ {
    alias <生产部署目录>/dist/assets/;
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    expires 30d;
    add_header Cache-Control "public, max-age=2592000, immutable" always;
}

# 4) /next/ 主入口与 SPA 回退（alias + try_files 须以 /next/index.html 兜底）
location /next/ {
    alias <生产部署目录>/dist/;
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    expires -1;
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    try_files $uri $uri/ /next/index.html;
}

# 5) 同域 /oa/ 后端反向代理（保持原路径不重写，与 Vite 及灰度预览脚本口径一致）
location /oa/ {
    proxy_pass http://<内网后端地址>/oa/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_connect_timeout 15s;
    proxy_send_timeout 120s;
    proxy_read_timeout 120s;
    client_max_body_size 100m;
}

# 演进提示（互引 SEC-066）：未来新后端上线采用独立顶层前缀 location ^~ /api/v2/
# 直连新后端集群，严禁任何回源/回退落入旧单体 /oa/，规避 ShiroConfig.java:59 /api/**=anon 暗门。
```

### 3.3 灰度切流三阶段检查单与同域共存保障（`D8` / `D12` / `D15`）

#### （1）同域新旧共存底层机制核对

| 共存维度 | 决策依据 | 新前端实证行为与运维注意事项 |
| --- | :---: | --- |
| **同域登录态共享** | `D8` | 生产构建统一使用 `_SW_PRODUCTION_` 键前缀与 `{ value, expires, time }` 12h TTL 信封；用户从旧版 `/` 切至 `/next/`（或回退）无需重新登录；新版停写孤儿 `_SW_PRODUCTION_jwtToken`（`SEC-030`） |
| **登出安全隔离** | `D15` | 登出仅调用 `swStorage.clearOwnPrefix(['rememberStatus', 'loginCode'])`，保留记住账号与异前缀/外部同域键（根治旧版 `localStorage.clear()` 误伤 `LI-009`）；同域多标签页经原生 `StorageEvent` 自动联动被动登出 |
| **关键回调路由兼容** | `D15` | 完整保留电子签章回调 `#/index/mfindex` 及大小写兼容的免登文件预览页 `#/notLoginOnlineFilePreview/Index` |
| **浏览器兼容范围** | `D7` | 正式支持 Chrome / Edge 新版与 360 极速模式；全站禁绝 `color-mix()` / `@container`，不支持 IE 与兼容模式 |

#### （2）三阶段切流执行检查单

- **阶段 1：小范围试点（5～10 名核心种子用户，访问 `https://<OA域名>/next/`）**
  - [ ] 使用 `curl -sI https://<OA域名>/next/` 确认返回 `HTTP 200`、4 条安全响应头（含 `script-src 'self'`）与 `Cache-Control: no-store` 全部生效；
  - [ ] 使用 `curl -sI https://<OA域名>/next` 确认返回 `HTTP 302` 且 `Location: /next/`；
  - [ ] 抽取 1 个 `/next/assets/index-*.js` 核验 `HTTP 200`、`Content-Type: text/javascript`（或 `application/javascript`）及 `Cache-Control: public, max-age=2592000, immutable`；
  - [ ] 试点账号在 Chrome / Edge / 360 极速模式分别验证：旧版已登录态免重登直进 `/next/`、首页水印与待办正常、提交/撤回/退回 1 条日常流程、富文本插图零 `?token=`、表单打印零报错、浅/深双主题切换及低权菜单拦截正常、浏览器 Console 零 CSP 违规与零未捕获异常；
  - [ ] 连续运行无 P0/P1 阻断且用户核心反馈闭环后，由 Owner 拍板进入阶段 2。
- **阶段 2：全员切换默认入口（将默认 `/` 切至新版包，旧版静态包原地留存零删除）**
  - [ ] 切流前先确认旧前端完整静态包保留在独立只读目录 `<旧前端部署目录>/dist/`（可选挂载只读对照入口 `/legacy/` 或保留原配置备份文件）；
  - [ ] 若将默认 `/` 直接指向新版常规根路径包，须先串行执行 `pnpm verify` 与 `pnpm build`（`base:/`）发布至新版根目录，或保持 `/` `302` 引导至 `/next/`（二者择一，保持 `index.html` `no-store` 与 4 条安全响应头不变）；
  - [ ] 重点护航月初考勤申诉、费用报销、绩效考评与工资/台账查询业务高峰，每日巡检 Nginx `4xx/5xx` 日志与业务反馈；
  - [ ] 明确立即触发回退的三条红线：① 大面积登录/鉴权失败或白屏；② 核心审批流程提交/退回/通过阻断；③ 出现数据错写或严重安全告警。
- **阶段 3：稳定观察与旧版留存周期（至少 1 个完整月度业务周期，`D12`）**
  - [ ] 新版稳定承接全员日常办公并完整经历 **至少 1 个自然月业务闭环**（覆盖考勤月结、费用报销、证照/合同台账、月度/季度绩效考评与全部高频审批流程）；
  - [ ] 全周期零 P0/P1 未解故障且历史回退预案已无触发诉求后，经 Owner 正式批准方可归档下线旧前端静态包与 `/next/` 过渡重定向。

### 3.4 1 分钟秒级回退预案

灰度与切流期间**严禁删除旧前端部署包及原 Nginx 备份配置**（上线前须先备份站点配置，如 `cp -a /etc/nginx/conf.d/<oa-site>.conf /etc/nginx/conf.d/<oa-site>.conf.pre-next.bak`）。本预案默认**无前置 CDN（源站 Nginx 直出）**；若后续接入前置 CDN / WAF 缓存层，须预先对 `/`、`/next/` 与 `/next/index.html` 配置回源不缓存（Bypass），并在回退热重载后同步刷新上述入口路径缓存。发生阻断故障时严格按以下 60 秒标准剧本执行秒级回退：

#### 步骤 1（0～20 秒）：Nginx 单行路由回切或配置备份直还原

- **快捷路径（一键还原备份配置）**：若需完全恢复灰度前的站点配置，直接执行备份还原后跳至步骤 2：

```bash
cp -a /etc/nginx/conf.d/<oa-site>.conf.pre-next.bak /etc/nginx/conf.d/<oa-site>.conf
```

- **场景 A（阶段 1 试点期定向回切 `/etc/nginx/conf.d/<oa-site>.conf`——旧版仍在 `/` 运行）**：停用并注释原有全部 4 个 `/next*` 灰度块——**尤其必须一并停用或改写优先级最高的精确匹配 `location = /next/index.html`**（以及 `location = /next`、`location ^~ /next/assets/`、`location /next/`），统一收口为 `location = /next/index.html` 与 `location ^~ /next`（均显式 `include` 安全响应头片段）立即 `302 /` 回指旧版根入口，确保直访 `/next/index.html` 与 `/next/` 书签均秒回旧版：

```nginx
# 编辑 /etc/nginx/conf.d/<oa-site>.conf：
# 停用原有全部 4 个灰度块（location = /next、location = /next/index.html、
# location ^~ /next/assets/ 与 location /next/），替换为以下回切配置：
location = /next/index.html {
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    add_header Cache-Control "no-store" always;
    return 302 /;
}

location ^~ /next {
    include /etc/nginx/snippets/oa-next-security-headers.conf;
    add_header Cache-Control "no-store" always;
    return 302 /;
}
```

- **场景 B（阶段 2 全员切默认入口后回退 `/etc/nginx/conf.d/<oa-site>.conf`——旧版目录仍原地留存）**：将根入口 `location /` 的 `root`（或原子软链 `ln -sfn <旧前端部署目录>/dist <站点当前软链>`）一行切回旧版包，并保留上方已停用原有灰度块后的 `location = /next/index.html` 与 `location ^~ /next` 双 `302 /` 兜底：

```nginx
# 单行切回旧版静态根目录（零删除新版包，保留现场供复盘）：
location / {
    root <旧前端部署目录>/dist;
    index index.html;
    add_header Cache-Control "no-store" always;
    try_files $uri $uri/ /index.html;
}
```

#### 步骤 2（20～35 秒）：配置语法校验与零中断热重载

```bash
nginx -t && nginx -s reload
```

> `nginx -t` 通过后再执行 `nginx -s reload`，Nginx 工作进程平滑切换配置，不中断正在传输中的文件上传或接口请求。

#### 步骤 3（35～60 秒）：客户端零清缓存兜底原理与 30 秒验证步骤

- **为何客户端无需手动清缓存、无需重登**：
  1. 新版 `/next/index.html` 与入口路径强制下发 `Cache-Control: no-store, no-cache, must-revalidate`，浏览器刷新不会命中旧 HTML 缓存；
  2. 所有 JS/CSS 资源均为内容哈希文件名，旧版 `index.html` 立即加载旧版资源清单，无新旧混载风险；
  3. 同域 `localStorage` 共用 `_SW_PRODUCTION_` 键集（`D8`）且新版不误删异前缀键（`D15`），用户刷新回落旧版后登录态直接保持有效。
- **30 秒上线回退验收命令与抽检清单**：

```bash
# 1. 核验 /next/ 与 /next/index.html 均已返回 302 回指 / 且禁止缓存（预期：HTTP/1.1 302 + Location: /）
curl -sI https://<OA域名>/next/ | grep -Ei '^(HTTP/|location:|cache-control:)'
curl -sI https://<OA域名>/next/index.html | grep -Ei '^(HTTP/|location:|cache-control:)'

# 2. 核验旧版默认入口 / 返回 HTTP 200（预期：HTTP/1.1 200）
curl -sI https://<OA域名>/ | grep -Ei '^(HTTP/|cache-control:)'
```

- **人工 30 秒收口确认与故障留证**：
  1. 浏览器普通刷新打开 `https://<OA域名>/`，确认直接渲染旧版 OA 工作台、待办列表可读、无需重新输入密码；
  2. 立即留存故障窗口内的 Nginx `access.log` / `error.log` 切片及故障用户浏览器 Console / Network HAR 快照，待根因查明并在 `14930` 隔离栈补齐自动化回归用例与全量 `pnpm verify` 复验通过后，再重新安排窗口灰测。

---

## 4. 关联文档与证据索引

- 总体架构与八段机器门禁基线：[第 1 册《总体架构与工程治理白皮书》](./01-architecture-and-governance.md)
- 前后端纵深防御与 `SEC-xxx` 唯一权威源：[第 4 册《前后端安全架构与全量安全审计报告》](./04-security-architecture/00-overview-and-frontend-defense.md)（含[后端审计上卷 §1.3 & §2](./04-security-architecture/01-backend-security-audit-001-399.md)）
- 独立桌面端 / 移动端 App 壳解耦契约：[第 5 册《独立桌面端 / 移动端 App 架构解耦与演进指南》](./05-standalone-app-architecture.md)
- 后端重写蓝图与 `/api/v2/` 绞杀者迁移策略：[第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》](./06-backend-blueprint/00-systemic-antipatterns.md)
- 长期决策与固有问题台账：[decisions.md](../decisions.md)（`D7`、`D8`、`D12`、`D15`、`D19`、`D25`～`D25.4`）、[legacy-issues.md](../legacy-issues.md)
- 历史实测原始归档实录：[Phase 3 写库闭环实录](../archive/checklists/phase3-write-closure-report.md)、[Phase 3 安全渗透实录](../archive/checklists/phase3-security-pentest-report.md)、[Phase 3 CSP 与双主题实录](../archive/checklists/phase3-csp-theme-app-report.md)、[Phase 3 终极收官实录](../archive/checklists/phase3-final-acceptance.md)、[Stage 4 灰度首演实录](../archive/checklists/stage4-gray-and-regression.md)、[Stage 6 总回归实录](../archive/checklists/stage6-final-regression.md)
