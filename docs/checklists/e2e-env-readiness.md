# T-0055 核对表：本机隔离验收栈启动守护、代理联通与真机基线 E2E 探针（e2e-env-readiness）

> **任务卡**：`docs/tasks/T-0055.md`（阶段 3 实机联调验收准备 · 两步 E2E 验收第 ① 卡）
> **角色**：执行（Worker）
> **分支 / Worktree**：`feat/T-0055-e2e-env-readiness` / `D:\hf-project\oa-worktrees\oa-web-T-0055`
> **开工基准**：新仓 `main` = `dd831a3`（任务卡指定「dd831a3 及之后」，实测一致）；旧前端只读基准 = `76d3468578c79a71bf2c14c58f364049fc76109a`（与任务卡 §1 登记一致）
> **修订说明（第二轮，回应审查退回）**：本卡已按 Owner 2026-11-16 裁定追加两项修复——① 经授权同步修订 `tests/e2e/stage1-smoke.spec.ts` 的阶段 1 过时断言（该文件原不在任务卡 §3.4 清单内，属扩权修改，已获 Owner 明确授权）；② 修复 `stage1-real-backend.spec.ts` 登录失败时凭据明文写入 `error-context.md` 的泄漏。真机 `passed` 证据待 Owner 在 `14930` 栈侧恢复测试账号后补跑。
> **本表为 T-0055 专用独立新文件**，未修改任何既有核对表，未触碰主控独占文档（tasks / ledger / decisions / MASTER-PLAN）。

---

## 一、任务卡完成标准对照（任务卡 §6）

| # | 完成标准 | 结果 | 勾对 |
|---|---|---|---|
| 1 | 独立 worktree 隔离开发，主工作区干净 | 从 `main` `dd831a3` 建分支 + worktree；全部受管改动仅在该 worktree；主工作区 `git status` 干净 | [x] |
| 2 | 隔离验收栈 `127.0.0.1:14930/oa` 启动就绪且安全装配核验通过，后台常驻运行 | `status` exit 0；`安全装配: 当前命令行已核对出站阻断、六个哨兵、回环端口和专属 Redis。`；后端/Redis/blackhole 三就绪；`checkLogin` HTTP 200 JSON `code=0`；**未执行 `stop`，保持常驻** | [x] |
| 3 | `pnpm test:e2e` 真机 `passed` 与离线 `skipped` 两种模式均 exit 0 | **部分达成**：离线模式 exit 0（真机探针正确 `skipped`，`stage1-smoke` 过时断言已修复）；真机模式被 `14930` 账号密码拒绝阻塞（见第七节，按任务卡 §3.3.3 应急规程停止并上报，Owner 已确认「先按现状提审，真机 passed 留待账号恢复后补证」） | [ ] |
| 4 | `pnpm verify` 全绿，核对表完整勾对 | `pnpm verify` **exit 0**（typecheck / lint / format:check / check:colors / test:unit / build 六段全过）；本文件 | [x] |
| 5 | 独立审查通过后 squash 合入 main 并清理 | 未进入合并环节（第 3 条真机部分待补证，先提审） | [ ] |

---

## 二、隔离验收栈启动与安全装配核验（任务卡 §3.1）

按 D25 规程在 64 位 PowerShell 下依次调用，三次命令均为只读/授权启动语义：

| 步骤 | 命令 | 结果 |
|---|---|---|
| 1 | `stack-control.ps1 -Action status`（启动前） | exit 2，`安全装配: 未通过。`、`就绪: 否。专属进程都未运行。`（符合预期：栈尚未拉起） |
| 2 | `stack-control.ps1 -Action start` | exit 0，`启动结果 blackhole=started redis=started backend=started frontend=started 耗时 277.8 秒 HTTP后端=200 HTTP前端=200` |
| 3 | `stack-control.ps1 -Action status`（启动后复查） | **exit 0**，关键输出逐条命中任务卡 §3.1.2 硬性就绪判据（见下） |

**硬性就绪判据逐条核验（任务卡 §3.1.2）**：

- [x] `status` 退出码为 `0`（EXITCODE=0）
- [x] 输出包含 `安全装配: 当前命令行已核对出站阻断、六个哨兵、回环端口和专属 Redis。`
- [x] `后端 127.0.0.1:14930 ready PID 39420`
- [x] `Redis 127.0.0.1:16381 db0 ready PID 18580`
- [x] `blackhole 127.0.0.1:19021 ready PID 11116`
- [x] `GET http://127.0.0.1:14930/oa/sm/checkLogin` 返回 HTTP 200（`Content-Type: application/json`，响应体含 `code` 字段且 `code = 0`；`msg` 为空串，符合未登录态语义）
- [x] `就绪: 是。当前进程、后端完成日志、生效时刻和 HTTP 200 已核对，共享服务在运行。`

**安全边界遵守情况**：

- [x] 未运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`，未以 `pro` / `qjPro` / 默认 profile 启动任何进程
- [x] 未读取或打印 `conf\application-dev.yml`、`restricted\`、`.env.local` 中的数据库 / Redis / 账号密码明文（探活仅取 HTTP 状态码与业务 `code` 字段）
- [x] 未修改 `backend` / `frontend` / `control-main-20260807` / `v2-master-local-acceptance-20261011` 内任何受管代码与配置
- [x] 本卡结束时及合入后**未执行 `-Action stop`**，隔离栈保持后台常驻（`14930` PID 39420 / `16381` PID 18580 / `19021` PID 11116），供 `T-0056` 直接复用

---

## 三、`.env.local` 代理目标对齐（任务卡 §3.2.1）

- [x] 主工作区 `D:\hf-project\oa\oa-web\.env.local`：检查发现仅有 `E2E_LOGIN_CODE` / `E2E_LOGIN_PWD` 两个键，**缺** `VITE_API_PROXY_TARGET` → 安全追加一行 `VITE_API_PROXY_TARGET=http://127.0.0.1:14930`（未读取、未打印任何值）
- [x] 任务 worktree `D:\hf-project\oa-worktrees\oa-web-T-0055\.env.local`：由主工作区复制得到，三键齐备（`E2E_LOGIN_CODE` / `E2E_LOGIN_PWD` / `VITE_API_PROXY_TARGET`）
- [x] `.gitignore:14-16` 已忽略 `.env.local` / `.env.*.local` / `*.local`；`git check-ignore -v .env.local` 命中 `.gitignore:16:*.local`；两处工作区 `git status` 均无 `.env.local` 痕迹，**未 `git add`**
- [x] 主工作区 `git status --porcelain=v1` 为空（干净）

> **过程留痕（如实登记）**：追加时因原文件末行无换行符，`Add-Content` 曾把新键拼接到 `E2E_LOGIN_PWD` 同一行。已立即用字节级读写修复（在标记前插入 CRLF、去除多余尾部换行），修复后逐键复验：3 行、键名分别为 `E2E_LOGIN_CODE` / `E2E_LOGIN_PWD` / `VITE_API_PROXY_TARGET`，`E2E_LOGIN_PWD` 值长度恢复为 9，密码行不再含 `VITE` / `TARGET` / `=` 等异串；全程未输出任何明文。已同步重新复制到任务 worktree。

---

## 四、`playwright.config.ts` 加固（任务卡 §3.2.2）

- [x] **`.env.local` 条件加载**：`E2E_FORCE_OFFLINE !== '1'` 时才 `process.loadEnvFile(envLocalPath)`；文件不存在仍静默跳过
- [x] **离线凭据清空**：命中 `E2E_FORCE_OFFLINE === '1'` 时 `delete process.env.E2E_LOGIN_CODE` / `E2E_LOGIN_PWD`，使真机探针走 `test.skip` 离线兼容分支，且凭据不会经 `webServer.env` 泄漏给 `pnpm dev` 子进程
- [x] **`webServer.env` 显式透传**：由 `process.env` 过滤 `undefined` 后构造 `Record<string, string>` 传入 `webServer.env`，保证 Playwright 拉起的 Vite 开发服准确代理到 `.env.local` 或进程环境变量指定的目标后端（不依赖 `process.env` 默认继承）
- [x] **优先级语义注释**：说明 Vite `loadEnv` 的解析顺序为「进程环境变量 > `.env.local` > `.env.development`」，故无论 `.env.development` 默认值（`4890`）为何，开发服都以 `.env.local` 的 `14930` 为准
- [x] 单文件 51 行（≤ 400）；中文注释（D5）；零 `eslint-disable`；未改任何 ESLint / Prettier 规则配置

**离线开关实跑验证**：`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e` 中 `stage1-real-backend.spec.ts` 输出 `-`（skipped），证明开关生效、未走伪造通过路径。

---

## 五、`.env.example` 注释更新（任务卡 §3.2.3）

- [x] `VITE_API_PROXY_TARGET` 注释补充两种本机用法：常规联调 `http://127.0.0.1:4890` 与隔离验收栈 `http://127.0.0.1:14930`（D25），并说明解析优先级
- [x] 追加 `LoopbackOnlySecurityManager` 出站阻断、无定时调度入口、专属隔离库等隔离栈特征说明
- [x] 追加生产隔离死线提示（严禁 `pro` / `qjPro` profile、严禁运行内置 `pro` 配置的 `oa-app-1.0.0.jar`）
- [x] **未写任何真实凭据**：`E2E_LOGIN_CODE` / `E2E_LOGIN_PWD` 仍为注释占位

---

## 六、真机基线探针 `tests/e2e/stage1-real-backend.spec.ts` 更新（任务卡 §3.3）

### 6.1 保留不变的部分

- [x] 脱敏登录 `fillSecret`（失败时抹掉异常信息里可能回显的明文）
- [x] 无凭据时 `test.skip` 离线兼容（D19，严禁伪造测试结果）
- [x] `waitForApi` / `expectApiOk` 助手（失败信息只含接口名与数字，不输出响应体）
- [x] `pageerror` 全程收集、三档视口、退出登录闭环

### 6.2 过时断言修复（任务卡 §3.3.1–.2）

- [x] 删除 `MIGRATED_PATHS`（阶段 1 只列首页 5 条路径的过时口径）与 `findUnmigratedLeaf`
- [x] 新增 `HOME_PATHS`（首页 / 工作台别名集）、`DEFERRED_CONTRACT_PATHS`（`/contractManageRouter`、`/contractManageRouter/SubsystemRedirect`，D9 暂缓）与 `isDeferredContractPath`
- [x] 新增 `findFirstBusinessLeaf`：深度优先取第 1 个「非首页、非 D9 暂缓」的启用业务叶子菜单
- [x] 抽出 `clickSidebarLeaf`：按文档顺序自外向内逐级展开 `li.el-sub-menu` 后点击叶子链接（只读导航，不触发写操作）
- [x] **第 6 步改写**：点击第 1 个非暂缓业务叶子菜单 → 断言 URL 命中该路由 → 等待 `router.afterEach` 按 `meta.title` 覆写文档标题（确保异步视图组件已装载）→ 断言 `.app-sidebar` / `.app-topbar` 可见 → 断言 `功能模块建设中` 标题 **`toHaveCount(0)`**（不再断言其可见）
- [x] 四个核心接口保持 HTTP 200 且 `code === 0`：`/sm/menu/nav`、`getDictValByKeyCode(keyCode=infoBigCate)`、`listInfoByBigCates`、`pageWaitDealTask`

### 6.3 未知探测路径双模态（任务卡 §3.3.2 第 4 条）

- [x] **顶层探测** `/#/__e2e_unmigrated_probe__`：不在菜单树、也不在 46 条免授权白名单 → 按 D15 软拦截应重定向至 `/auth/noauth`，断言 `抱歉，暂无访问权限` 可见
- [x] **外壳兜底探测** `/#/dashboard/__e2e_unmigrated_probe__`：挂在白名单 `/dashboard` 分段前缀之下 → 放行后无对应路由记录 → 落 `NotFoundFallback` → `UnderConstructionView`，断言 `功能模块建设中` 可见且 `.route-path` 含该路径
- [x] 两条探测后均 `page.goto('/#/index/mfindex')` 回到首页并复验 `.home-hero-banner`

> **口径说明（如实登记）**：任务卡原文把单一探针路径写作 `/#/__e2e_unmigrated_probe__` 并期望「外壳内兜底组件可见」。实测该顶层路径既不在菜单树也不在 46 条白名单中，`src/app/guards.ts:112` 会将其软拦截到 `/auth/noauth`（NoAuthView 显示「抱歉，暂无访问权限」），**不会**落外壳兜底。为同时覆盖「白名单软拦截」与「外壳兜底」两个真实行为且不让断言失真，拆为上述两个探测路径，行为依据见 `src/app/guards.ts:98-112`、`src/core/permission/index.ts:119-126`、`src/app/router.ts:279-284`。

### 6.4 登录凭据防泄漏加固（第二轮新增，审查退回项）

- [x] 新增 `clearLoginSecretInputs(page)` 助手：清空 `.login-card` 内账号与密码输入框（登录页不存在时为空操作）
- [x] 主路径：点击 `.submit-btn` 前登记 `page.waitForRequest(POST /sm/login)`，点击后待请求上路再清空——请求参数已定型，不影响登录，且保证任一后续断言失败时快照无明文
- [x] 纵深防御：`test.afterEach` 再清空一次，兜底非匹配器类失败在夹具拆解时的整页快照
- [x] 实证：对照组确认泄漏存在、实验组与端到端复现（mock 登录失败）均确认快照不含明文；详见第七节 7.3

### 6.5 `stage1-smoke.spec.ts` 过时断言修订（第二轮新增，Owner 扩权授权）

- [x] 删除「点击未迁移页面 → 展示功能模块建设中」的过时断言（`/flow/holiday` 已由 `T-0011` 迁移）
- [x] 改为：断言进入真实业务页（`功能模块建设中` 计数为 0、标题含「休假流程申请」、侧栏与顶栏可见）
- [x] 保留外壳兜底机制覆盖：新增 `/dashboard/__e2e_unmigrated_probe__`（白名单前缀下的未知深层路径）断言 `NotFoundFallback` 承接并展示「功能模块建设中」、`.route-path` 含该路径
- [x] 388 行（≤ 400）；Prettier 通过；零 `eslint-disable`

### 6.6 规模与门禁合规

- [x] `stage1-real-backend.spec.ts` 282 行、`stage1-smoke.spec.ts` 388 行（均 ≤ 400）；中文注释与测试描述（D5）；零 `eslint-disable`
- [x] `pnpm exec prettier --check .` → `All matched files use Prettier code style!`（首跑曾因一处超长行被 `format:check` 拦下，`prettier --write` 后复检通过）

---

## 七、验证命令实跑记录（真实退出码）

| 命令 | 结果 |
|---|---|
| `git worktree add -b feat/T-0055-e2e-env-readiness ... main` | 成功，HEAD = `dd831a3` |
| `git -C D:\hf-project\oa\frontend rev-parse HEAD` | `76d3468578c79a71bf2c14c58f364049fc76109a`（只读） |
| `pnpm install --frozen-lockfile`（worktree 内） | exit 0（Done in 22.3s） |
| `stack-control.ps1 -Action status`（启动前） | exit 2（栈未运行，预期） |
| `stack-control.ps1 -Action start` | exit 0（277.8s，HTTP后端=200 HTTP前端=200） |
| `stack-control.ps1 -Action status`（启动后） | **exit 0**（安全装配与三项就绪判据全命中，见第二节） |
| `GET http://127.0.0.1:14930/oa/sm/checkLogin` | **HTTP 200**，JSON，`code = 0` |
| `pnpm typecheck` | exit 0 |
| `pnpm test:e2e`（**真机模式**，worktree 含 `.env.local`） | **exit 1** —— 阻塞：`14930` 拒绝测试账号（见 7.1） |
| `$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`（离线模式，第二轮） | **exit 0**（1 passed / 1 skipped / 1 passed） |
| `pnpm verify`（第二轮） | **exit 0**（typecheck → lint 0 error/25 warning → format:check → check:colors 1392 文件 0 违规 → test:unit 全量 → build 51.11s） |
| `pnpm exec prettier --check .` | exit 0 |
| `git status --porcelain=v1`（两处工作区） | 主工作区干净；worktree 仅 5 个授权受管文件被修改，无临时文件 |

### 7.1 真机模式阻塞详情（任务卡 §3.3.3 账号异常应急规程）

按任务卡要求**严禁打印明文凭据**，仅脱敏记录：

- 探活方式：经 Vite 代理 `http://localhost:5174/oa/sm/login` 以 `POST` 提交 `{ loginCode, loginPwd(md5), clientType: 'web' }`（与 `src/stores/auth.ts:122-129` 的载荷形状一致；MD5 为标准实现，与 `src/core/crypto/md5.ts` 一致）
- 结果：**HTTP 200**，响应体 `code = -1`，`message = "密码连续输错4次，仅剩1次机会"`
- 页面侧证据：E2E 真机用例在 `await expect(page).toHaveURL(/.*#\/index\/mfindex/)` 处失败，URL 停留 `http://localhost:5174/#/auth/login`，即登录未通过
- 已按任务卡 §3.3.3 **立即停止继续尝试**（该账号已接近锁定阈值，重试有锁死风险），未再发起任何登录请求
- **未读取、未打印、未写入**任何账号密码明文到代码、文档、核对表、提交信息、截图与日志
- Owner 2026-11-16 裁定：先按现状提审，真机 `passed` 证据待账号恢复后补跑

### 7.2 离线模式既有失败与授权修订（`tests/e2e/stage1-smoke.spec.ts`）

- 原失败用例：`tests/e2e/stage1-smoke.spec.ts:317` —— 断言点击 `请假申请` 后外壳展示「功能模块建设中」
- 根因：`/flow/holiday` 已于阶段 2 由 `T-0011` 迁移为真实业务页（`src/app/router.ts:132-137`），该 mock 冒烟用例的断言停留在「未迁移 → 占位页」语义，属阶段 1 遗留过时断言
- **非本次回归**：在 `main`（`dd831a3`）新建的独立基线 worktree 上复跑同一用例，**同样失败于同一行**（`element(s) not found`），证明与 T-0055 改动无关
- **授权修订**：该文件原不在任务卡 §3.4 清单内，经 Owner 2026-11-16 明确授权后由本卡一并修订（388 行，≤ 400）
- 修订后实测（mock 环境诊断探针 + 正式复跑）：点击 `/flow/holiday` 后 `headingCount = 0`、`routePathCount = 0`、`sidebarVisible = true`、`topbarVisible = true`、`title = "休假流程申请 | 宏发路桥 · 协同办公平台"`、`pageErrors = []`，即进入真实业务页且外壳正常渲染

### 7.3 登录凭据明文落盘修复（审查退回项）

**泄漏根因（已读 Playwright 1.64.1 源码定位）**：`error-context.md` 的 aria 快照有两条产生路径——① expect 匹配器在**断言失败瞬间**把快照附加到 error 对象（`playwright-core/lib/coreBundle.js:25655-25660`），该时机早于测试体与 afterEach，无法用配置关闭；② 夹具拆解时捕获整页快照写入 `Page snapshot` 段（`playwright/lib/index.js:660,662-681,702-704`），该时机晚于 afterEach。原实现的 `fillSecret` 只防异常信息回显，未覆盖快照路径，故登录失败停留 `#/auth/login` 时账号密码明文被写入本地 `test-results/**/error-context.md`。

**修复实现（`tests/e2e/stage1-real-backend.spec.ts`）**：

- [x] 新增 `clearLoginSecretInputs(page)` 助手：清空 `.login-card` 内账号与密码输入框（登录页不存在时为空操作）
- [x] **主路径（覆盖快照路径 ①）**：点击 `.submit-btn` 前登记 `page.waitForRequest(POST /sm/login)`；点击后立即 `await loginRequestWait` 再清空输入框——登录请求参数在发出时已定型，清空不影响本次登录，且保证任一后续断言失败时快照无明文
- [x] **纵深防御（覆盖快照路径 ②）**：`test.afterEach` 中再清空一次，兜底非匹配器类失败（超时、`fillSecret` 抛错等）在夹具拆解时的整页快照
- [x] 单文件 282 行（≤ 400）；零 `eslint-disable`；Prettier 通过

**实证验证（临时探针 + 临时副本，均已删除）**：

- 对照组（不清空）：虚构哨兵值出现在 `error-context.md` 的 aria 快照中 → 确认泄漏存在
- 实验组（请求上路后清空）：aria 快照输入框为空值 → 确认修复有效
- 端到端复现：将正式 spec 复制为临时文件并前置「令登录返回 `code=-1`」的路由 mock（**不触碰真实账号**），跑出与线上一致的登录失败路径后，扫描 `error-context.md`：**既不含账号明文也不含密码明文**
- 补充确认：无任何 Playwright 配置可关闭该 aria 快照（`PLAYWRIGHT_NO_COPY_PROMPT` 仅作用于整页快照路径 ②），故只能靠清空输入框实现

---

## 八、未验证说明（如实列明）

1. **真机 E2E 全链路未跑通**：`14930` 隔离栈已就绪、代理已打通（`checkLogin` 经代理 200），但 `.env.local` 中的测试账号在该栈被拒（`code=-1`，密码连续输错已达 4 次）。第 6 步起的菜单点击、三档视口、退出登录闭环均未取得真实执行证据，仅有静态代码与 `pnpm verify` 证据。**严禁以 `skipped` 冒充 `passed`**。
2. **离线模式 exit 0 已达成，真机 passed 待补**：`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e` 第二轮实跑 exit 0；真机模式仍因账号被拒而 exit 1，Owner 已确认待账号恢复后补跑。
3. **合入后常驻未验证**：本卡未进入合并环节，「合入后 `.env.local` 含代理目标且栈仍 ready」一项待合并后复核。
4. **未连 `4890` 常规联调后端**：本卡只对接 D25 授权隔离栈（`14930`），未启动或访问 Owner 自行的 `4890` 后端。
5. **`error-context.md` 凭据回显风险已修复**（原为新发现问题，本轮已按审查退回项落实）：修复方案与实证见 7.3。补充说明：该快照由 Playwright 自动生成且**无配置可关闭**（仅 `PLAYWRIGHT_NO_COPY_PROMPT` 能跳过整页快照路径，但跳不过 expect 失败瞬间的快照路径），故唯一可靠手段是在任何可能失败的断言之前清空输入框；后续新增含凭据输入的 E2E 用例须沿用同一模式。

---

## 九、新发现疑似问题上报专节

| # | 问题 | 证据（文件:行） | 建议 |
|---|---|---|---|
| 1 | `tests/e2e/stage1-smoke.spec.ts:311-318` 原断言 `/flow/holiday` 未迁移并展示「功能模块建设中」，而该路由已于 `T-0011` 迁移为真实业务页，导致离线 mock 冒烟用例在 `main` 上即失败，阻塞 `pnpm test:e2e` exit 0 | `tests/e2e/stage1-smoke.spec.ts:317`（修订前）；`src/app/router.ts:132-137`；main 基线 worktree 复跑同失败 | **已修复**：经 Owner 2026-11-16 授权由本卡修订（见 7.2），离线模式复跑 exit 0 |
| 2 | `.env.local` 中的测试账号在 `14930` 隔离栈被拒（`code=-1`，密码连续输错 4 次，仅剩 1 次机会），疑似该栈专属隔离库的账号密码与 `4890` 常规联调库不一致 | 第七节 7.1 脱敏记录 | 需 Owner 在隔离栈侧核对/重置该账号密码，或提供该栈专用账号；账号已接近锁定阈值，**在 Owner 处理前严禁再发起登录尝试** |
| 3 | Playwright 的 `error-context.md` 在 expect 失败瞬间即写入 aria 快照（早于 afterEach、无配置可关闭），登录失败时会回显账号密码明文 | `playwright-core/lib/coreBundle.js:25655-25660`；`playwright/lib/index.js:660,702-704` | **已修复**（见 7.3）；后续新增含凭据输入的用例须沿用「请求上路后 + afterEach」双重清空模式 |
| 4 | 任务卡 §3.3.2 期望的顶层探针 `/#/__e2e_unmigrated_probe__` 实际会被 D15 软拦截到 `/auth/noauth`，不会落外壳兜底 | `src/app/guards.ts:111-112`；`src/core/permission/index.ts:119-126` | 本卡按双探测路径实现并在第六节 6.3 留痕；若主控要求严格按单路径实现，需先为探测路径增设白名单或改断言口径 |
