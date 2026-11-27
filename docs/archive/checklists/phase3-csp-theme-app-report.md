# Phase 3（T-0090）严格 CSP 零违规、双企业主题、跨域无 Cookie 独立 App 兼容与三视口实网验收报告

> **任务号**：`T-0090`（Phase 3 · Step 3.3）  
> **执行 Worktree**：`D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091`（分支：`feat/phase3-T0088-T0091-acceptance`）  
> **实测日期**：2026-11-25（隔离验收栈模拟时刻：`2026-10-10T14:30:00+08:00`）  
> **隔离验收栈基线**：后端 `http://127.0.0.1:14930`（`/oa`，候选 `a577f72af912d8d96333417a13f234c65cc012cc`）、MySQL `127.0.0.1:13307`（库名 `oa_v2_realdata_uat_master_accept_20261011`）、专属 Redis `16381`、Blackhole `19021`、本地 `/next/` 灰度预览服 `http://127.0.0.1:5175`（`scripts/preview-gray-next.mjs`）、独立 App 无代理静态服 `http://127.0.0.1:5176`  
> **脱敏与合规声明**：本报告严禁包含任何账号口令、盐值、密码哈希、会话 Token、数据库连接串、宿主机敏感物理路径及真实员工 PII；本卡严格未修改任何 `src/**` 业务源码，未修改 `scripts/preview-gray-next.mjs` 默认 `GRAY_CSP_HEADER`，未放宽任何断言掩盖真实前端缺陷；对比截图与 `dist-app-compat` 产物均落于 `.gitignore` 忽略目录 `test-results/`，严禁入 Git。

---

## 一、执行总览与核心结论

- **MF-6 物理双分块规格与辅助模块落地（全部文件 ESLint `max-lines <= 400` 有效行）**：
  - `tests/e2e/phase3/p3-csp-app-helpers.ts`（389 有效行，`@t90-helpers` 交付）：`5175` `/next/` 灰度预览与 `5176` 无代理独立 App 静态服启停、串行构建 `ensureGrayDist()` / `ensureAppCompatDist()`、严格安全响应头硬断言 `assertStrictGraySecurityHeaders()`、`securitypolicyviolation` / console CSP / `pageerror` / `/next/assets/*` / C-Lodop `8000/18000` 探针与 `window.print()` 桩；
  - `tests/e2e/phase3/p3-csp-theme-helpers.ts`（374 有效行，`@t90-helpers` 交付）：离线全拦截 Mock、双主题切换与计算样式采集（含 wangEditor `--w-e-*` 令牌与真实渲染节点背景色）、对比截图落盘（`test-results/phase3-screenshots/`）及三档视口/H5 抽屉/流程底栏/安全区断言；
  - `tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts`（399 有效行）：严格物理拆分为 **块 A（离线必跑 `test.describe`，`5175` 真 CSP 头 + `**/oa/**` 全 Mock，零 `14930` 依赖）** 与 **块 B（`14930` 实网验证 `test.describe`，`beforeEach` 离线安全 `skipped`）**。
- **`14930` 隔离栈单会话原子终局实跑结果（`p3-csp-theme-app-compat.spec.ts` + `stage4-gray-subpath.spec.ts`，共 9 项用例，耗时 1.5m）**：**6 passed / 3 failed（全部 3 项失败均如实捕获未掩盖的真实前端缺陷交 `T-0091`）**
  - **`A1` 离线严格 CSP 响应头 + 全场景零违规遍历**：**PASS（4.7s）**；
  - **`A2` 离线双主题切换 + wangEditor 令牌对比 + 刷新持久化 + 登出复位**：**PASS（2.1s）**；
  - **`B1` `14930` 实网 `/next/` 严格 CSP 响应头 + 全关键场景零违规遍历**：**PASS（6.4s）**（含真实水印 `data:`、真实富文本详情 `wfInstId=1052991612461056`、ECharts、请假流程 + 打印零 `8000/18000` + LogicFlow SVG、原 `javascript:;` 绩效页）；
  - **`B3` MF-5 独立 App 跨域无 Cookie 实证（`http://localhost:5176` → `http://127.0.0.1:14930/oa`）**：**PASS（40.0s）**（`document.cookie === ''`、`/sm/login` & `/sm/user/getCurrUser` & `/sm/menu/nav` 均直连 `14930` HTTP 200 & `code=0`、跨源 `/dlid/` Header Blob 渲染为 `blob:` URL、零 `5176/oa/*` 代理回退、零 CORS 失败、主账号会话存活）；
  - **`stage4-gray-subpath.spec.ts`（离线 + `14930` 实网回归）**：**2/2 PASS（2.7s / 1.7s）**；
  - **`B2` 实网双主题 7 类页面量化对比截图与辅号登出复位**：6 类已登录页面（首页 / 用户列表 / 流程表单 / wangEditor / ECharts / 反馈弹窗）双主题切换、刷新持久化与辅号 `e2e_auto_staff` 登出复位（`SEC-032`）**全部通过**，全部 14 张浅/暗对比截图落盘完成；仅未登录态 `live-login-dark` 如实曝光真实前端缺陷 **`DEF-P3-003`**（登录页无 `AppShell` 导致 `useSettingStore()` 未初始化，`html[data-theme]` 为空且忽略持久化的 `dark` 主题），并在对比截图中同步实拍发现生产包缺失 `ElMessage` 样式缺陷 **`DEF-P3-005`**；
  - **`A3` / `B4` 三档视口与安全区验真**：`1680x960` 与 `1280x720` 全页面 **100% 无横向溢出**，登录页 `375x812`（`375/375`）与离线流程页 H5 抽屉/`.form-actionbar` 均正常；但已登录态业务页在 `375x812` H5 窄屏稳定暴露真实横向溢出缺陷 **`DEF-P3-004`**（首页 `466~469/375`、暗色首页 `446/375`、实网流程页 `409/375`、用户列表 `398~400/375`，根因锁定为 `.app-topbar` `.topbar-right` 与 `.el-table` 窄屏撑宽）。
- **停栈态离线双模态复核（`E2E_FORCE_OFFLINE='1'`）与七端口释放**：
  - 9 项用例实测 **3 passed / 5 skipped / 1 failed（耗时 18.0s，零 `14930` 连接错误）**：全部 5 项实网用例 100% 安全 `skipped`，离线仅 `A3` 稳定复现 `DEF-P3-004`；
  - 停栈前后核验全部 7 端口（`14930 / 18096 / 16381 / 19021 / 5174 / 5175 / 5176`）**100% `FREE` 未监听**。

---

## 二、真 HTTP CSP 与安全响应头硬断言原文（`http://127.0.0.1:5175/next/`）

`scripts/preview-gray-next.mjs`（默认严格档，本卡零修改）在 HTML 文档（`/next/`）及全部静态脚本资源（`/next/assets/*.js`）上实际下发并经 Playwright 逐项断言通过的真实 HTTP 响应头原文如下：

| 响应头 | 实测下发值原文 | 门禁验收结论 |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'` | **PASS**（270 字符；`script-src 'self'` 严格零 `'unsafe-inline'`、零 `'unsafe-eval'`；`object-src 'none'`；`frame-ancestors 'self'`；`base-uri 'self'`；`form-action 'self'`） |
| `X-Content-Type-Options` | `nosniff` | **PASS** |
| `Referrer-Policy` | `same-origin` | **PASS** |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | **PASS** |

---

## 三、严格 CSP 零违规全关键场景遍历表（离线 `A1` + 实网 `B1`）

| 场景编号 | 遍历路由与关键交互 | 离线 `A1`（`5175` + Mock） | `14930` 实网 `B1`（`5175` → `14930`） | 关键安全/功能实测指标 |
| --- | --- | --- | --- | --- |
| 1 | `/next/#/auth/login`（文档与首屏 `/next/assets/*.js`） | **PASS** | **PASS** | 真 HTTP CSP 与三项安全头全量命中，0 `/next/assets/*` 404 |
| 2 | `/next/#/index/mfindex`（门户首页水印 + 受保护头像） | **PASS** | **PASS** | `#oa-watermark-container` `background-image` 含 `data:image/png;base64,`（`hasWatermarkDataUri=true`）；离线验证 `.user-avatar-img` `src="blob:"` 且 `naturalWidth > 0`（`/dlid/` 请求经 Header 鉴权） |
| 3 | `/next/#/info/detail?wfInstId=...`（富文本只读详情） | **PASS**（`wfInstId=9001`） | **PASS**（真实 `wfInstId=1052991612461056`） | `.detail-card` 正常净化渲染，0 CSP 违规、0 `pageerror` |
| 4 | `/next/#/stat/attenallege`（切「统计图表」渲染 ECharts） | **PASS** | **PASS** | `.oa-chart` / Canvas 在 `script-src 'self'` 严格 CSP 下正常渲染，无 `eval`/`new Function` 违规 |
| 5 | `/next/#/flow/holiday?wfId=...`（流程表单 + 打印 + 流程图 SVG） | **PASS**（`wfInstId=9101&wfId=201`） | **PASS**（真实 `wfId=400510403289088`） | 点击 `.form-actionbar .action-btn-print` 触发原生 `window.print()`（桩计数 `>= 1`），**0 请求发往 `localhost:8000` / `18000`（零 C-Lodop 动态脚本注入）**；切换「流程图」页签 `.lf-canvas-container svg` 正常渲染 |
| 6 | `/next/#/performance/evaluator/score`（原 `javascript:;` 绩效页） | **PASS** | **PASS** | `.evaluator-score-page` 正常挂载，DOM 内 `a[href^="javascript:"]` 计数严格为 **0** |
| **汇总** | **全程监控断言（`attachCspAndPrintMonitor`）** | **0 违规 / 0 报错** | **0 违规 / 0 报错** | `securitypolicyviolation = 0`、`console CSP error = 0`、`pageerror = 0`、`/next/assets/* 404 = 0`、`clodopRequests = []` |

---

## 四、双企业主题（澄空浅色 `chengkong` ↔ 星夜深色 `dark`）量化计算样式对照与截图清单

### 1. 七类代表页面 `14930` 实网量化计算样式对照表（过渡稳定 450ms 后采集）

| 页面类别 | 路由 | 浅色 `data-theme` / `--bg` / `--card` / `--text` | 深色 `data-theme` / `--bg` / `--card` / `--text` | 浅色 `body`（背景 / 字色）→ 深色 `body`（背景 / 字色） | 卡片/富文本真实计算样式与结论 |
| --- | --- | --- | --- | --- | --- |
| **1. 登录页** | `/auth/login` | `""` / `#f2f5fa` / `#ffffff` / `#14213a` | **`""`** / `#f2f5fa` / `#ffffff` / `#14213a` | `rgb(242,245,250)` / `rgb(20,33,58)` → **`rgb(242,245,250)` / `rgb(20,33,58)`（未切换）** | **FAIL（真实缺陷 `DEF-P3-003`）**：预置 `_SW_PRODUCTION_theme=dark` 冷启动登录页时 `.login-card` 仍停留在 `rgb(255,255,255)` |
| **2. 门户首页** | `/index/mfindex` | `chengkong` / `#f2f5fa` / `#ffffff` / `#14213a` | `dark` / `#0f1726` / `#162033` / `#e6eefc` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**（同步通过 `page.reload()` 刷新持久化：`data-theme="dark"`、`aria-pressed="true"`） |
| **3. 业务列表** | `/system/user` | `chengkong` / `#f2f5fa` / `#ffffff` / `#14213a` | `dark` / `#0f1726` / `#162033` / `#e6eefc` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**（表格行、表头与右侧固定操作列过渡稳定后均落定深色表面） |
| **4. 流程表单** | `/flow/holiday?wfId=400510403289088` | `chengkong` / `#f2f5fa` / `#ffffff` / `#14213a` | `dark` / `#0f1726` / `#162033` / `#e6eefc` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**（三页签外壳、表单字段、右侧进度卡片与底部操作栏同步切暗） |
| **5. wangEditor 编辑区** | `/flow/culture` | `chengkong`；`--w-e-textarea-bg-color=#ffffff`、`--w-e-toolbar-bg-color=#f6f8fc` | `dark`；`--w-e-textarea-bg-color=#162033`、`--w-e-toolbar-bg-color=#1b273d` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**：`.w-e-text-container` 实测 `rgb(255,255,255)` → `rgb(22,32,51)`；`.w-e-bar` 实测 `rgb(246,248,252)` → `rgb(27,39,61)` |
| **6. ECharts 图表** | `/stat/attenallege`（统计图表） | `chengkong`；`.el-card` 背景 `rgb(255,255,255)` / 字色 `rgb(20,33,58)` | `dark`；`.el-card` 背景 `rgb(22,32,51)` / 字色 `rgb(230,238,252)` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**（卡片表面与图例/饼图在暗底正常渲染；附见 P3 细节 `DEF-P3-006`） |
| **7. 弹窗（反馈）** | `/index/mfindex`（`FeedbackDialog`） | `chengkong`；`.el-dialog` 背景 `rgb(255,255,255)` / 字色 `rgb(20,33,58)` | `dark`；`.el-dialog` 背景 `rgb(22,32,51)` / 字色 `rgb(230,238,252)` | `rgb(242,245,250)` / `rgb(20,33,58)` → `rgb(15,23,38)` / `rgb(230,238,252)` | **PASS**（弹窗背景、标签按钮、输入框与底部主按钮高对比清晰可读） |

### 2. 登出复位与跨账号会话隔离（`SEC-032`）

- **离线 `A2`**：切换至 `dark` → `page.reload()` 持久化为 `dark` → 登出后 `html[data-theme]` 复位为 `chengkong` 且 `localStorage._SW_PRODUCTION_theme === null`（**PASS**）。
- **实网 `B2`**：仅在独立 `BrowserContext` 中使用辅助账号 `e2e_auto_staff` 执行暗色切换与 `assertSafeAuxiliaryLogout` 登出验真，`html[data-theme]` 复位为 `chengkong` 且 `_SW_PRODUCTION_theme === null`；登出后立即核验主账号共享会话 `isSessionAlive === true`（严禁登出主账号，**PASS**）。

### 3. 14 张实网浅/暗对比截图产出清单（位于 `.gitignore` 忽略目录 `test-results/phase3-screenshots/`，未入 Git）

| 页面 | 浅色截图文件名（体积） | 深色截图文件名（体积） |
| --- | --- | --- |
| 登录页 | `live-login-light.png`（301,675 bytes） | `live-login-dark.png`（301,834 bytes，实拍佐证 `DEF-P3-003`） |
| 门户首页 | `live-home-light.png`（576,531 bytes） | `live-home-dark.png`（566,772 bytes） |
| 业务列表（用户管理） | `live-list-light.png`（192,069 bytes） | `live-list-dark.png`（201,923 bytes，底部实拍佐证 `DEF-P3-005`） |
| 流程表单（休假申请） | `live-flow-light.png`（228,752 bytes） | `live-flow-dark.png`（236,022 bytes，底部实拍佐证 `DEF-P3-005`） |
| wangEditor（企业文化） | `live-wangeditor-light.png`（224,520 bytes） | `live-wangeditor-dark.png`（230,439 bytes，底部实拍佐证 `DEF-P3-005`） |
| ECharts（考勤异常统计） | `live-echarts-light.png`（125,321 bytes） | `live-echarts-dark.png`（136,299 bytes，底部实拍佐证 `DEF-P3-005`） |
| 反馈弹窗 | `live-dialog-light.png`（249,196 bytes） | `live-dialog-dark.png`（222,208 bytes） |

---

## 五、MF-5 独立 App 跨域无 Cookie 实证（`http://localhost:5176` → `http://127.0.0.1:14930/oa`）

### 1. 后端 CORS 只读源码核对

- `WebMvcConfigurer.java:69-89`（`corsFilter`）：`AllowedOrigins="*"`、`AllowedHeaders="*"`、`AllowedMethods="*"`，放行跨源实际请求；
- `OAuth2Filter.java:34-35,82-88`：对未携带 `token` 的 `OPTIONS` 预检请求直接返回 HTTP 200 并回写 `Access-Control-Allow-Origin: *`、`Access-Control-Allow-Methods: *` 及显式包含 `token` 与 `Content-Type` 的 `Access-Control-Allow-Headers`；
- `FileController.java:210-319`（`/dlid/{fileId}/{down}`）：无 `@RequiresPermissions`（仅受 OAuth2 `token` 鉴权保护），流式输出文件前同样回写 `Access-Control-Allow-Origin: *` 与含 `token` 的允许请求头。

### 2. 独立静态托管跨源直连实测证据（用例 `B3`，**PASS，40.0s**）

| 核验维度 | 实测结果 | 证据详情 |
| --- | --- | --- |
| 独立 App 生产构建 | **PASS** | 串行执行 `ensureAppCompatDist()`（`VITE_API_BASE_URL=http://127.0.0.1:14930/oa`，产出 `test-results/dist-app-compat`，耗时 `35.21s`，`src/components.d.ts` 零 diff） |
| 无代理静态托管隔离 | **PASS** | 监听 `http://127.0.0.1:5176`，未配置 `/oa` 反向代理；全程捕获对 `http://localhost:5176/oa/*` 的误回退请求数为 **0** |
| 全程无 Cookie 约束 | **PASS** | 登录前、登录后与受保护媒体加载完成后 `document.cookie` 均严格等于 `""` |
| 跨源核心业务接口直连（使用辅号 `e2e_auto_approver` 独立 Context） | **PASS** | `POST http://127.0.0.1:14930/oa/sm/login` → `HTTP 200 / code=0`；`GET http://127.0.0.1:14930/oa/sm/user/getCurrUser` → `HTTP 200 / code=0`；`GET http://127.0.0.1:14930/oa/sm/menu/nav` → `HTTP 200 / code=0` |
| 跨源受保护媒体 `/dlid/` Header Blob 桥接 | **PASS** | 实测隔离库 8 条历史 `fileId`（含默认 logo `418828093870080` 及信息/文件列表 `attachId`）因隔离本地磁盘无历史原文件返回 `application/json`（`file not find.`），随后在 `5176` 跨源上下文内以 Header `token` 上传 68 字节 `[E2E-AUTO]p3-app-compat.png` 至 `POST http://127.0.0.1:14930/oa/upload` 并立即经 `GET http://127.0.0.1:14930/oa/dlid/<id>/1`（Header `token`、零 URL 凭据、零 Cookie）拉取真实二进制响应（`HTTP 200`，`content-type: image/PNG;charset=utf-8`）转 `blob:` URL 成功（`blobOk=true`） |
| 跨源健康度与资源释放 | **PASS** | `0` CORS 失败、`0` `pageerror`、`0` CSP 违规；`finally` 强制关闭 `5176` 服务并核验端口 `FREE`；主账号共享会话保持 `isSessionAlive=true` |

---

- **`B3` 回退上传文件清场登记（交 `T-0091`）**：`B3` 跨源 `/dlid/` 回退上传的 `[E2E-AUTO]p3-app-compat.png` 因后端无受控附件删除接口（`FileController.java:472-473` 的 `GET /deleteFile` 属 `SEC-059` 待下线演示端点，本卡不依赖、严禁调用），已在用例日志显式输出结构化标记 `[E2E-UPLOADED-FILE] spec=p3-csp-theme-app-compat fileId=<id> fileName=[E2E-AUTO]p3-app-compat.png relaPath=<相对路径>`（仅 `POST /oa/upload` 响应的 `fileId` 与相对存储路径，不含宿主机绝对路径），登记交 `T-0091` 统一清理 `sm_file` 行与物理文件；仅在候选 `fileId` 全部不可读而触发回退上传时才产生该文件。

## 六、三档视口（`1680x960` / `1280x720` / `375x812`）与安全区实测对照表

| 页面与模式 | `desktop-1680x960` | `desktop-1280x720` | `mobile-375x812`（及 H5 抽屉 / 流程底栏） | 实测结论与溢出根因定位 |
| --- | --- | --- | --- | --- |
| 登录页（离线 / 实网） | `1680/1680` **PASS** | `1280/1280` **PASS** | `375/375` **PASS** | 全三档零横向溢出 |
| 门户首页·浅色（离线 / 实网） | `1680/1680` **PASS** | `1280/1280` **PASS** | **FAIL**：`469/375`（离线）/ `466/375`（实网） | **真实缺陷 `DEF-P3-004`**：最宽越界节点 `DIV.topbar-right=466~469`、`DIV.el-dropdown`、`DIV.user-trigger` |
| 门户首页·深色（实网） | `1680/1680` **PASS** | `1280/1280` **PASS** | **FAIL**：`446/375`（实网） | **同源缺陷 `DEF-P3-004`**：最宽越界节点 `DIV.topbar-right=446` |
| 用户列表 `/system/user`（离线 / 实网） | `1680/1680` **PASS** | `1280/1280` **PASS** | **FAIL**：`400/375`（离线）/ `398/375`（实网） | **同源缺陷 `DEF-P3-004`**：`TABLE.el-table__header=1274~1276` + 顶栏/表单撑出主文档水平滚动 |
| 流程表单 `/flow/holiday`（离线） | `1680/1680` **PASS** | `1280/1280` **PASS** | `375/375`（抽屉 `true`、`.form-actionbar` 吸底 `true`） **PASS** | 离线短面包屑下 H5 侧栏抽屉开关与流程底栏粘滞适配正常 |
| 流程表单 `/flow/holiday`（实网） | `1680/1680` **PASS** | `1280/1280` **PASS** | **FAIL**：`409/375`（实网） | **同源缺陷 `DEF-P3-004`**：实网菜单面包屑更长导致 `DIV.topbar-right=409` 右侧溢出 34px |

---

## 七、本卡新发现的前端缺陷清单（交 `T-0091` 统一修复，本卡严禁改 `src/**`）

### 1. `DEF-P3-003`（P1，双主题冷启动缺口）：未登录/无 `AppShell` 路由主题 Store 未初始化，登录页暗色不生效

- **复现定位**：`p3-csp-theme-app-compat.spec.ts` 用例 `B2`（`live-login-dark.png` 视觉实拍 + 计算样式实测 100% 稳定复现）。
- **实测现场**：预置 `localStorage._SW_PRODUCTION_theme = {"value":"dark",...}` 冷启动 `/#/auth/login` 后，`document.documentElement.dataset.theme` 恒为 `""`（空串），`body` 背景保持 `rgb(242, 245, 250)`，`.login-card` 保持 `rgb(255, 255, 255)`，星夜深色登录页插画与暗底令牌完全未生效。
- **源码根因**：`src/main.ts:30-38` 与 `src/App.vue:1-13` 均未在应用挂载阶段实例化 `useSettingStore()`；当前仅在登录后才挂载的 `src/layouts/AppShell.vue:56` 调用 `useSettingStore()`，导致 `/auth/login`、`/notLoginOnlineFilePreview/Index`、`/404` 等无外壳路由冷启动时缺失 `html[data-theme]` 初始化。
- **对 `T-0091` 的回归要求**：在 `src/main.ts`（`registerPlugins(app)` 之后、`app.mount('#app')` 之前）或 `src/App.vue` 顶层调用 `useSettingStore()` 同步应用已持久化主题；修复后复跑 `B2`，`live-login-light`（`chengkong`）与 `live-login-dark`（`dark`）对比断言与 7 类页面全绿。

### 2. `DEF-P3-004`（P1，H5 `375x812` 移动端横向溢出）：窄屏顶栏 `.app-topbar` / `.topbar-right` 与宽表页主文档横向溢出

- **复现定位**：`p3-csp-theme-app-compat.spec.ts` 用例 `A3`（离线）与 `B4`（`14930` 实网）均 100% 稳定复现。
- **实测现场**：`375x812` 视口下，首页浅色 `466~469/375`（`+91~94px`）、首页深色 `446/375`（`+71px`）、实网流程页 `409/375`（`+34px`）、用户列表 `398~400/375`（`+23~25px`），越界元素集中于 `DIV.topbar-right` / `DIV.user-trigger` 及 `/system/user` 的 `el-table` 容器。
- **源码根因**：
  1. `src/layouts/components/app-topbar.scss:33-38,81-99,269-291`：`.topbar-right` 设 `flex-shrink: 0; gap: 12px` 承载反馈、主题、消息、分割线、用户下拉 5 组控件（总宽约 220px），而左侧 `.topbar-breadcrumb` 设 `white-space: nowrap` 且在 `<= 960px` / `<= 540px` 窄屏未收敛间距或对超长面包屑做省略裁切，二者与左右 32px padding 之和直接超过 `375px`；
  2. `src/layouts/AppShell.vue:161-193`：`.workspace` / `.content-area` 缺少 `min-width: 0` 与 `overflow-x: clip`，导致任一子元素（含 `OaTable` 内 `el-table` 宽表或顶栏）略超视口即反推整个主文档产生水平滚动条。
- **对 `T-0091` 的回归要求**：收窄 `<= 540px` 顶栏间距/省略面包屑并在 `.workspace` / `.content-area` 及 `OaTable` 补充 `min-width: 0` 约束；修复后复跑 `A3` 与 `B4`，全三档视口（含 `375x812` 首页/列表/流程/深色首页）实现 `scrollWidth <= clientWidth` 100% 全绿。

### 3. `DEF-P3-005`（P1，生产构建命令式 `ElMessage` 样式缺失）：生产包中 `ElMessage` 失去 `position: fixed` 沦为页面底部全宽堆叠块

- **复现定位**：`B2` 实网对比截图（`live-list-dark.png`、`live-flow-dark.png`、`live-wangeditor-dark.png`、`live-echarts-dark.png` 底部均清晰可见多条全屏宽 `已切换至星夜深色主题` / `已切换至澄空浅色主题` 色块纵向堆叠在 `<body>` 末尾）。
- **源码根因**：`vite.config.ts:15-22` 仅配置 `unplugin-vue-components` 的 `ElementPlusResolver({ importStyle: 'css' })`（仅对模板内 `<el-*>` 标签注入 CSS），未为命令式 API（`ElMessage` / `ElMessageBox` / `ElNotification` / `ElLoading`）自动注入样式；`src/main.ts:11` 仅手动导入 `element-plus/theme-chalk/base.css`，导致生产构建产物 `dist/` 缺失 `el-message.css` 核心定位规则（`position: fixed; left: 50%; transform: translateX(-50%); width: fit-content`），仅残留 `src/styles/element-theme.scss:165-193` 的胶囊色与圆角覆写。
- **对 `T-0091` 的回归要求**：在 `src/main.ts`（紧接 `base.css` 之后、`./styles/index.scss` 之前）显式导入命令式反馈组件基础样式（`element-plus/theme-chalk/el-message.css`、`el-message-box.css`、`el-notification.css`、`el-loading.css`），重新执行 `pnpm build:gray` 核验 `ElMessage` 恢复顶部居中悬浮且不影响主文档高度。

### 4. `DEF-P3-006`（P3，深色模式视觉细节抛光建议）

- **观察现场**：`live-echarts-dark.png` 中 ECharts 饼图外部标注文字在暗底略带浅色描边光晕（默认 `textBorderColor`），且顶栏 `el-tooltip` 在深色主题下仍为白底黑字提示泡（清晰可读但视觉略突兀）；建议在 `T-0091` 中顺带统一 `OaChart` 暗色标签描边与 Tooltip 暗底令牌。

---

## 八、停栈复核、离线双模态与全量八段 `pnpm verify` 门禁结果

- **14930 隔离栈停栈与七端口空闲复核**：`stack-control.ps1 -Action stop` 正常停止，`-Action status` 核验 `就绪: 否`；停栈后与离线测试后两次核查全部 7 端口（`14930 / 18096 / 16381 / 19021 / 5174 / 5175 / 5176`）均为 **`FREE` 未监听**（共享 MySQL `13307` 与 MongoDB `27017` 未操作）。
- **停栈态离线模式双模态复核（`E2E_FORCE_OFFLINE='1'`）**：`p3-csp-theme-app-compat.spec.ts` + `stage4-gray-subpath.spec.ts` 共 9 用例 → **3 passed / 5 skipped / 1 failed（耗时 18.0s，零 `14930` 连接错误）**；全部 5 项实网用例 100% 安全 `skipped`，离线仅 `A3` 稳定复现 `DEF-P3-004`（`T-0091` 修复 `DEF-P3-003/004/005` 后离线即达 4 passed / 5 skipped / 0 failed，实网即达 9 passed / 0 failed）。
- **全量八段 `pnpm verify`（离线零后端依赖，退出码 `0`）**：
  - `typecheck`：通过（0 errors）
  - `lint`：通过（0 errors）
  - `format:check`：通过（`All matched files use Prettier code style!`）
  - `check:colors`：通过（0 违规）
  - `check:hardening`：通过（九项防回退 0 违规）
  - `check:anchors`：通过（`mode=strict`，0 违规）
  - `test:unit`：通过（全量单测绿灯）
  - `build:vite`：通过（生产构建零报错）
- **边界、行数与零 diff 核查**：
  - `tests/e2e/phase3/p3-csp-app-helpers.ts`（389 有效行）、`tests/e2e/phase3/p3-csp-theme-helpers.ts`（374 有效行）、`tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts`（399 有效行）全部通过 ESLint `max-lines: [error, { max: 400, skipBlankLines: true, skipComments: true }]` 精确门禁；
  - `git diff --name-only -- src/` 与 `scripts/preview-gray-next.mjs` 均为空（零改动、`src/components.d.ts` 零 diff）；`test-results/` 未被 git 跟踪；主工作区 `D:\hf-project\oa\oa-web` 受管跟踪文件干净；未执行 `git commit`（交由 `@coordinator` 核查后统一落 `T-0090` commit）。
