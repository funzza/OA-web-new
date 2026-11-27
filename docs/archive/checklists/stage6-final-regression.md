# Stage 6 终极七段门禁、`/next/` 双构建与 `14930` 全量真机 E2E 总回归验收报告（stage6-final-regression）

> 任务卡：`docs/tasks/T-0072.md`（Stage 6 终极收官验收 · 零源码改动）
> 验证代码基线：`main` @ `0615521c0be1d6e63d7c34b2f06426bcdc76fe37`（完整包含 Stage 1～3 流程与底座加固、Stage 4 绩效 3 分支、Stage 5 `T-0062`～`T-0070` 全部 9 卡、`T-0071` 永久防回退硬门禁 `0334cc683dfc2e5a6db7262b99d5b2fdbe8dbc36` 及 `T-0073` 4 项 E2E 回归修复 `0615521c0be1d6e63d7c34b2f06426bcdc76fe37`）
> 隔离验收栈：`http://127.0.0.1:14930`（context-path `/oa`，D25），实测前确认 `安全装配` 通过且 `就绪: 是`，实测后已停栈并确认 `就绪: 否`
> 执行日期：2026-11-22

---

## 一、Stage 6 前置闭环总览（`T-0071` 与 `T-0073`）

在 Stage 1～3 全部 77 张流程表单与渲染底座加固、Stage 4 绩效 3 条分支（`f1cab91`、`63c9ff9`、`3e66b8c`）以及 Stage 5 全部 19 个常规业务模块（`T-0062`～`T-0070`，9 卡合入 `main` @ `e101b4f`）收口后，Stage 6 先后完成了两项前置闭环并合入 `main`，再进入本卡终极总回归：

1. **`T-0071`（`0334cc683dfc2e5a6db7262b99d5b2fdbe8dbc36`）——永久防回退硬门禁固化**：
   - 新增 `scripts/check-hardening-gates.mjs`（附类型声明 `scripts/check-hardening-gates.d.mts` 与单元测试 `tests/unit/hardening-gates.spec.ts`），正式接入 `package.json` 的 `check:hardening` 脚本与 `pnpm verify` 第 5 段；
   - 永久机器锁死业务域（`src/modules/` + `src/api/`）零伪类型/暴力强转，以及全仓 `src/` 零 `:append-to-body="false"` / `appendToBody: false`、零未净化动态 `v-html`、零规则绕过注释。
2. **`T-0073`（`0615521c0be1d6e63d7c34b2f06426bcdc76fe37`）——全量 E2E 首轮检出 4 项回归问题清剿**：
   - 恢复 `src/modules/flow/project-bid/routes.ts` 中 6 条流程路由旧前端真实 `meta.title`，并补单测 `tests/unit/modules/flow/project-bid/routes.spec.ts` 锁定全部 14 条路由标题；
   - 移除 `src/modules/project-contract/views/ProjectConbookView.vue` `loadList` `catch` 重复 `ElMessage.error`（全局 HTTP 拦截器已统一弹错），保留空态降级并补单测 `tests/unit/modules/project-contract/projectContractViews.spec.ts`；
   - 补全 `tests/e2e/stage3/layer4-flow-forms-part3.spec.ts` 中 `/flow/purchaseApply` 弹窗巡检前置联动 `preselect`（`是否与项目关联=是`）；
   - 对齐 `LI-171` 既有裁定，在 `tests/e2e/stage3/layer4-flow-forms.spec.ts` 仅对 `/flow/ReimburseApply` 放行 `/bankAccount/getAccounts` 非 0 业务 `code`。

---

## 二、新七段全仓机器门禁实测（`pnpm verify`，D18）

在基于 `main` @ `0615521c0be1d6e63d7c34b2f06426bcdc76fe37` 切出的独立隔离工作区执行完整七段 `pnpm verify`（`pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:colors && pnpm check:hardening && pnpm test:unit && pnpm build`），整体退出码 **`0`**（`VERIFY_EXIT=0`），七段逐段实测如下：

| # | 阶段 | 命令 | 退出码 | 实测关键输出 |
|---|---|---|---|---|
| 1 | 类型检查 | `pnpm typecheck`（`vue-tsc -b`） | 0 | 0 errors / 0 warnings |
| 2 | 静态规范检查 | `pnpm lint`（`eslint .`） | 0 | `✖ 13 problems (0 errors, 13 warnings)`：6 处为已接入 `sanitizeHtml` 的既有富文本模板 `vue/no-v-html` 提示，7 处为单测文件内多组件桩 `vue/one-component-per-file` 提示 |
| 3 | 代码格式检查 | `pnpm format:check`（`prettier --check .`） | 0 | `All matched files use Prettier code style!` |
| 4 | 设计令牌门禁 | `pnpm check:colors` | 0 | `[check:colors] 通过：未在 src/ 中发现硬编码色值或未定义 CSS 变量引用（共扫描 1408 个文件）。` |
| 5 | 永久加固防回退门禁 | `pnpm check:hardening` | 0 | `[check:hardening] 通过：未在 src/ 中发现伪类型、内联弹窗、未净化 v-html 或门禁绕过（共扫描 1394 个文件）。` |
| 6 | 全仓离线单元测试 | `pnpm test:unit`（`vitest run`） | 0 | `Test Files 313 passed (313)` ／ `Tests 5806 passed (5806)` ／ `Duration 194.20s` |
| 7 | 常规生产构建（`base:/`） | `pnpm build`（`vue-tsc -b && vite build`） | 0 | `✓ built in 55.47s`（仅既有 Vite >500 kB chunk 体积建议告警，非错误） |

> 与阶段 4 验收基线（`T-0061`：264 单测文件 / 5,105 用例、25 条 lint warning、六段门禁）相比，Stage 5～6 收官后单测覆盖提升至 **313 文件 / 5,806 用例（+49 文件 / +701 用例）**，lint warning 压降至 **13 条（0 error）**，并固化了第 5 段永久防回退硬门禁 `check:hardening`（1,394 个源码文件全量零违规）。

---

## 三、`/next/` 同域灰度生产构建与产物体积统计（`pnpm build:gray`）

### 3.1 构建结果与入口校验

在 `pnpm verify` 完成后独立执行 `pnpm build:gray`（`vue-tsc -b && vite build --base=/next/`），确保 `dist/` 落盘为 `/next/` 灰度包供 `stage4-gray-subpath.spec.ts` 复用：

- 构建退出码：**`0`**（`BUILD_GRAY_EXIT=0`），`✓ 5244 modules transformed.`，`✓ built in 33.33s`；
- 只读 Node 统计脚本核验 `hasNextAssets: true`；
- `dist/index.html` 入口静态资源均带 `/next/assets/` 前缀：
  - `<script type="module" crossorigin src="/next/assets/index-CJSPVHCJ.js"></script>`
  - `<link rel="stylesheet" crossorigin href="/next/assets/index-As-vEX-j.css">`

### 3.2 `dist/` 产物体积分布（只读脚本实测，零人工估算）

| 分类 | 文件数 | 字节数 |
|---|---|---|
| `dist/assets/*.js` | 473 | 6,951,991 |
| `dist/assets/*.css` | 333 | 691,233 |
| `dist/assets/*.jpg`（公路图等图片） | 1 | 160,274 |
| `dist/index.html` | 1 | 720 |
| `dist/media/*.mp3`（消息提示音） | 3 | 18,216 |
| 其他（`other`） | 0 | 0 |
| **合计** | **811** | **7,822,434** |

最大 chunk（gzip 前）实录：`index-CJSPVHCJ.js` 820.86 kB（gzip 268.16 kB）、`style-Cip9Ztl1.js` 808.98 kB（gzip 281.44 kB）、`OaChart-DzB67_VU.js` 632.59 kB（gzip 213.40 kB）、`FlowSection.vue_...js` 364.73 kB（gzip 92.18 kB）；其余均为按路由懒加载的页面级 chunk。Vite 对 >500 kB chunk 的体积建议告警属既有构建特征（非门禁项），如实记录。

---

## 四、`14930` 隔离验收栈全量真机 Playwright E2E 总回归（`$env:CI='1'; pnpm test:e2e`）

### 4.1 启栈与前置健康度核验

经 Owner 授权调用 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1 -Action start` 启动本机隔离验收栈，并在启动后执行 `-Action status` 核验就绪：

- 启栈实录：`启动结果 blackhole=started redis=started backend=started frontend=started 耗时 175.8 秒 HTTP后端=200 HTTP前端=200 时刻=2026-10-10T14:30:00+08:00`（`START_EXIT=0`）；
- 状态实录：`安全装配: 当前命令行已核对出站阻断、六个哨兵、回环端口和专属 Redis。`、`后端 127.0.0.1:14930 ready`、`前端 127.0.0.1:18096 ready`、`Redis 127.0.0.1:16381 db0 ready`、`blackhole 127.0.0.1:19021 ready`、`就绪: 是`（`PRE_STATUS_EXIT=0`）；
- 跑前确认开发服端口 `5174` 与灰度预览端口 `5175` 均为空闲。

### 4.2 全量真机回归汇总与 22 个 spec 明细

单次权威命令 `$env:CI='1'; pnpm test:e2e` 实测汇总：

- Playwright 汇总实录：`Running 349 tests using 1 worker` → **`349 passed (13.1m)`**；
- 失败 / 跳过 / 抖动统计：**0 failed / 0 skipped / 0 flaky**，进程退出码 **`0`**（`FULL_E2E_EXIT=0`）；
- 全程覆盖登录鉴权与菜单外壳、系统管理全域、业务台账与人事/行政/车辆/物资/项目/投标/物业/财务/统计常规管理模块、绩效 V1/V2 全链路、77 张在用流程表单挂载与跨业务域 `[E2E-AUTO]` 写库读回撤销闭环，以及 `/next/` 同域灰度双模态演练（端口 `5175` 复用 `dist/` 灰度包，零 404、D8 信封与 D15 安全登出断言通过）。

| # | spec 文件 | 用例数 | 结果 |
|---|---|---|---|
| 1 | `tests/e2e/smoke.spec.ts` | 1 | ✅ passed |
| 2 | `tests/e2e/stage1-real-backend.spec.ts` | 1 | ✅ passed |
| 3 | `tests/e2e/stage1-smoke.spec.ts` | 1 | ✅ passed |
| 4 | `tests/e2e/stage3/layer1-2-portal-and-system.spec.ts` | 25 | ✅ passed |
| 5 | `tests/e2e/stage3/layer1-2-portal-and-system-part2.spec.ts` | 22 | ✅ passed |
| 6 | `tests/e2e/stage3/layer1-2-portal-and-system-part3.spec.ts` | 7 | ✅ passed |
| 7 | `tests/e2e/stage3/layer3-business-ledgers.spec.ts` | 30 | ✅ passed |
| 8 | `tests/e2e/stage3/layer3-business-ledgers-part2.spec.ts` | 27 | ✅ passed |
| 9 | `tests/e2e/stage3/layer3-business-ledgers-part3.spec.ts` | 36 | ✅ passed |
| 10 | `tests/e2e/stage3/layer3-business-ledgers-part4.spec.ts` | 29 | ✅ passed |
| 11 | `tests/e2e/stage3/layer3-business-ledgers-part5.spec.ts` | 23 | ✅ passed |
| 12 | `tests/e2e/stage3/layer3-performance-v1.spec.ts` | 21 | ✅ passed |
| 13 | `tests/e2e/stage3/layer3-stat-and-performance.spec.ts` | 23 | ✅ passed |
| 14 | `tests/e2e/stage3/layer3-stat-and-performance-part2.spec.ts` | 26 | ✅ passed |
| 15 | `tests/e2e/stage3/layer3-stat-and-performance-part3.spec.ts` | 3 | ✅ passed |
| 16 | `tests/e2e/stage3/layer4-flow-forms.spec.ts` | 9 | ✅ passed |
| 17 | `tests/e2e/stage3/layer4-flow-forms-part2.spec.ts` | 16 | ✅ passed |
| 18 | `tests/e2e/stage3/layer4-flow-forms-part3.spec.ts` | 15 | ✅ passed |
| 19 | `tests/e2e/stage3/layer4-flow-forms-part4.spec.ts` | 22 | ✅ passed |
| 20 | `tests/e2e/stage3/layer4-flow-write-closure.spec.ts` | 8 | ✅ passed |
| 21 | `tests/e2e/stage3/layer4-flow-write-closure-part2.spec.ts` | 2 | ✅ passed |
| 22 | `tests/e2e/stage4-gray-subpath.spec.ts` | 2 | ✅ passed |
| — | **合计** | **349** | **349 passed（100%）** |

> 过程如实记录：初试将 `stack-control.ps1 -Action start` 与 `pnpm test:e2e` 分拆在两个短命令执行时，因 Windows Job Object 在首个短命令退出后回收子进程导致 `127.0.0.1:14930` 连接被拒；随后严格按同一会话生命周期原子串联「启栈 → 状态核验 → 全量 349 条 E2E → `finally` 停栈 → 状态复核」，整套 22 个 spec / 349 条用例单轮一次性 100% 通过，未拼接任何半程结果。

---

## 五、停栈与安全清理核验

真机 E2E 结束后的 `finally` 块第一时间执行停栈与复核：

- 停栈命令：`stack-control.ps1 -Action stop` → `停止完成，耗时 52.0 秒。共享 MySQL5.6.51 与 MongoDB 未操作。`（`STOP_EXIT=0`）；
- 状态复核：`stack-control.ps1 -Action status` → `后端 127.0.0.1:14930 free 未监听`、`前端 127.0.0.1:18096 free 未监听`、`Redis 127.0.0.1:16381 db0 free 未监听`、`blackhole 127.0.0.1:19021 free 未监听`、`就绪: 否。专属进程都未运行。`；
- 端口抽检：`Get-NetTCPConnection -LocalPort 14930,18096,16381,19021,5174,5175` 无任何残留监听；
- 凭据隔离清理：测试结束已立即删除工作区临时 `.env.local`（`Test-Path .\.env.local = False`），全程未读取、打印或落盘任何账号、密码、盐值、Token 或连接串明文。

---

## 六、全仓离线模式 E2E 核验（`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`）

在 `14930` 隔离栈处于 `就绪: 否` 停止态下执行离线模式验证：

- 命令：`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`；
- Playwright 汇总实录：`Running 349 tests using 1 worker` → **`3 passed` / `346 skipped` / `0 failed`（1.4m）**，进程退出码 **`0`**（`OFFLINE_E2E_EXIT=0`）；
- 3 条通过用例为全仓仅有的 3 条零后端依赖 mock 用例（`smoke.spec.ts`、`stage1-smoke.spec.ts`、`stage4-gray-subpath.spec.ts` 离线 mock 全流程）；
- 其余 346 条真机用例按 `D19` 规程安全 skipped，零失败、零伪造通过。

---

## 七、终极收官结论与如实记录事项

### 7.1 对照 `T-0072` 完成标准（DoD）核对

| 验收标准 | 实测结果 | 结论 |
|---|---|---|
| 零源码改动边界 | `git diff --name-only main...HEAD` 仅含 `docs/checklists/stage6-final-regression.md` 与 `docs/REFACTOR-PLAN.md` | ✅ 达标 |
| 新七段全仓机器门禁 `pnpm verify` | 7/7 段全部 exit `0`（`check:colors` 1,408 文件、`check:hardening` 1,394 文件、单测 313 文件 / 5,806 用例、`build` 55.47s） | ✅ 达标 |
| `/next/` 同域灰度生产构建 | `pnpm build:gray` exit `0`（33.33s），`hasNextAssets: true`，共 811 文件 / 7,822,434 字节 | ✅ 达标 |
| `14930` 全量真机 Playwright E2E | **22 spec / 349 passed（13.1m）**，0 failed / 0 skipped / 0 flaky，退出码 `0` | ✅ 达标 |
| 停栈与凭据零残留 | `14930 / 18096 / 16381 / 19021` 全部释放（`就绪: 否`），临时 `.env.local` 已删除 | ✅ 达标 |
| 停栈后离线模式 E2E | `3 passed / 346 skipped / 0 failed`（1.4m），退出码 `0` | ✅ 达标 |

**终极收官结论**：Stage 1～6 上线前深度梳理、缺陷清剿、永久防回退门禁固化、`/next/` 双构建与 `14930` 全量真机 E2E 总回归 **100% 通过验收**。`oa-web` 已全面具备按 `D12` 同域 `/next/` 灰度部署与上线的工程条件（Nginx 参考配置与一键回退方案沿用 `docs/checklists/stage4-gray-and-regression.md` 第八节）。

### 7.2 如实记录事项

1. **隔离库既有数据边界（非前端缺陷）**：写库闭环套件中 `/flow/usecarapply`（申请用途字典无值）与 `/flow/projectFundsApply`（隔离库未配置对应流程定义）按既有 `[E2E-DATA-LIMIT]` 容错分支安全通过，其余写库用例均完成 `[E2E-AUTO]` 保存/提交与读回撤销清理。
2. **chunk 体积告警**：`index`、`style`、`OaChart` 三个既有 chunk 超过 500 kB（gzip 后 213～281 kB），为既有打包结构特征，非本卡引入亦非阻断门禁项。
3. **旧系统/后端疑似问题台账**：本次终极总回归未发现新的旧系统或后端疑似问题，`docs/legacy-issues.md`（`LI-001`～`LI-182`）无新增条目。
