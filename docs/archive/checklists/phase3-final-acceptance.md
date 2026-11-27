# Phase 3（T-0091）终极收官验收报告：缺陷清零、全量 E2E 总回归、`[E2E-AUTO]` 全清场与七端口停栈实录

> **任务号**：`T-0091`（Phase 3 · Step 3.4 终极收官卡 4/4）  
> **执行日期**：`2026-11-26`  
> **任务分支与 Worktree**：`feat/phase3-T0088-T0091-acceptance`（`D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091`）  
> **隔离验收栈基线**：后端 `http://127.0.0.1:14930`（`/oa`，候选 `a577f72af912d8d96333417a13f234c65cc012cc`）、旧前端基线 `18096`（候选 `eff91d227da17d3f5cf0ac0e254d322493a7b3cf`）、MySQL `127.0.0.1:13307`（库名 `oa_v2_realdata_uat_master_accept_20261011`）、专属 Redis `16381`、Blackhole `19021`、`/next/` 灰度预览服 `5175`、独立 App 静态服 `5176`  
> **安全红线与合规披露声明**：全程零连接生产环境、零触及 `3307` 只读源库、零修改只读参考仓库、零明文凭据/盐值/哈希/Token/PII 落盘或输出。其中二轮首次试跑（`sm_user.source=1` 排查轮）收尾清场时发生一次非预期跨边界删除，按宽泛孤儿条件一并清除了本机 `13307` 隔离快照 `stm_msg_receive` 既有 `129,338` 条无主历史孤儿行（`316,852 → 187,514`），在 433 表对账中主动发现并如实披露；Owner 已以 `docs/decisions.md` **`D25.4`** 正式裁定接受该隔离库现状并同步收紧清场规程，Run 3 与停栈后 `M3` 只读复核均严守新规（详见第 9.3 节与第十节附录）。

---

## 一、总体收官结论（Gate #4 证据闭环）

| 验收维度 | 实测结论 | 关键证据与指标 |
|---|---|---|
| **前序 6 项前端缺陷清零 + 单测固化** | **PASS（6/6 清零）** | `DEF-P3-001`～`DEF-P3-006` 全部精准根治（含返工加固项），共涉及 **8 份** Vitest 离线回归单测（新建 4 份：`oa-chart-pie-label-theme` / `safe-wang-editor` / `wang-editor-real-sethtml` / `t91-theme-cold-start-h5-overflow`；增补/适配 4 份：`oa-chart` / `rich-text-security` / `main-bootstrap` / `info-views`），真机截图目视复核 `live-login-dark.png` 与 `live-list-dark.png` 均达标 |
| **既有 E2E 与 Phase 2 演进兼容适配** | **PASS（全部对齐）** | 对照源码完成 `stage1` / `stage3` / `phase3` 共 11 个测试文件最小精准适配，零削弱有效断言、零 `test.fail`、零 `skip` |
| **终态八段 `pnpm verify` + `/next/` 双构建** | **PASS（exit 0）** | `typecheck` / `lint`（0 errors） / `format:check` / `check:colors`（1524 文件） / `check:hardening`（1964 文件） / `check:anchors --strict`（1497 源码） / `test:unit`（**421 文件 / 6718 用例全绿**） / `build:vite` + `build:gray`（`dist/index.html` 含 `/next/assets/`、`src/components.d.ts` 零 diff）；`tests/e2e/phase3/*.ts` `max-lines <= 400` 0 errors |
| **权威全仓 `14930` 真机 E2E 总回归（终态 Run 3）** | **PASS（100%）** | 基于终态代码提交 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`（`src/**` 与 `tests/**` 零改动），单会话原子启停 `14930` 执行 `$env:CI='1'; pnpm test:e2e`，全仓 **27 份 spec / 378 passed / 0 failed / 0 skipped / 0 flaky**（`2026-11-26 11:20:43`～`11:37:07`，耗时 `16.4m` / `984.9s`，退出码 `0`） |
| **`D25.3 / D25.4 + MF-1` 隔离库全表与物理文件清场** | **PASS（残余 0；附 `D25.4` 裁定）** | 硬断言 `127.0.0.1:13307` + `oa_v2_realdata_uat_master_accept_20261011`，Run 3 共还原 38 张运行期变更表、删除 2 条 `sm_file` 及对应 2 个物理上传文件（`outsideRoot=0`、`physicalMissing=0`、`residual=0`），433 张基表逐表行数**对照 Run 3 跑前基线**对账 `FINAL_COUNT_MISMATCH_TABLES = 0`（注：二轮首次试跑曾误清原始快照 `stm_msg_receive` 既有 `129,338` 条无主历史孤儿行，已由 `D25.4` 裁定接纳，详见 9.3 节与第十节附录），全库 433 表（323 张文本列表）排除豁免后动态扫描 `REMAINING_NON_ZERO_COUNT = 0`，`AUX_LEFT = 0`；历史豁免 `wfInstId=1537304693055488`（`procInstId=1537304700059648`）完整保留（并经第十节 `M3` 独立只读 `SELECT COUNT` 复核）；worktree `.env.local` 已删除（`False`），主仓 `.env.local` 未触碰 |
| **停栈、七端口释放与离线全仓 E2E（`MF-5 / MF-6`）** | **PASS（7 端口全空）** | `stack-control.ps1 -Action status` 输出 `就绪: 否。专属进程都未运行。`；七端口（`14930/18096/16381/19021/5174/5175/5176`）测试前后均 **0 监听**；停栈态 `$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`：**13 passed / 365 skipped / 0 failed**（`1.7m`，退出码 `0`） |

### Phase 3 实网 E2E 历次运行提交哈希与范围台账

| 轮次 | 用途与说明 | 完整 40 位提交哈希（代码基线） | 执行窗口与耗时 | 覆盖范围 | 实测结果与退出码 |
|---|---|---|---|---|---|
| **Run 1** | `T-0091` 初版全仓总回归 | `9e82c17437d670c24aac79ea26fcf9d249353a4e` | `2026-11-26 01:49:23` ～ `02:07:07`（`17.7m`） | 全仓 **27 份 spec** | `378 passed / 0 failed / 0 skipped / 0 flaky`（`exit 0`） |
| **Run 2** | 审查返工一轮定向复跑 | `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` | `2026-11-26`（`3.1m` / `187s`） | **3 份 Phase 3 spec**（`p3-multi-role-write-closure` / `p3-security-pentest` / `p3-csp-theme-app-compat`） | `24 passed / 0 failed / 0 skipped`（`exit 0`） |
| **二轮首次试跑（排查轮·已中止）** | `sm_user.source=1` 排查轮（非权威轮；发生 `stm_msg_receive` 历史孤儿行误清事故） | `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` | `2026-11-26`（Run 2 与 Run 3 之间） | 辅助账号建模排查与清场 | 排查改用 `sm_user.source=2`；收尾清场误清 `13307` 快照 `stm_msg_receive` 既有 `129,338` 条无主历史孤儿行（详见 9.3 节与 `D25.4`） |
| **Run 3（终态权威）** | **终态全仓 `14930` 真机 E2E 总回归** | **`5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`**（终态代码提交；后续仅更新本报告，`src/**` 与 `tests/**` 较 `5ff1cdd` 零改动） | `2026-11-26 11:20:43` ～ `11:37:07`（`16.4m` / `984.9s`） | 全仓 **27 份 spec** | **`378 passed / 0 failed / 0 skipped / 0 flaky`**（`exit 0`） |

---

## 二、前序 6 项前端缺陷清零台账与新增单测

| 编号 | 级别 | 来源报告 | 根因与最小精准修复 | 对应离线回归单测 |
|---|---|---|---|---|
| **`DEF-P3-001`** | P1 | `T-0088` / `T-0089` | ① `OaRichText.vue` 与 `RichEditorWidget.vue` 同时绑定 `<Editor v-model>` 与手动 `setHtml` 引发双重驱动；② wangEditor 5 `setHtml` 遇顶层裸 `<img>` 在 `insertFragment` 抛错遗留脏 Slate selection；③ wangEditor 5.1.23 `TextArea.destroy()`/`Toolbar.destroy()` 未取消内部 lodash 防抖 `onDOMSelectionChange`/`changeToolbarState` 致 100ms 窗口内抛 `Can not get editor instance`。新增共用单通道组合式 `src/components/rich-text/useSafeWangEditor.ts`（去掉 `<Editor v-model>`、编辑侧与外部目标值双侧同向经 `toSafeWangEditorHtml` + `wangEditorToQuillHtml` 归一后再去重、`releaseEditorSelection` + `safeDestroyEditor` 销毁前取消防抖回调），改造 `OaRichText.vue`、`RichEditorWidget.vue`、`InfoModView.vue`（`onEdit` 先拉详情加 `editTicket` 防过期响应覆盖，且详情加载失败直接早退不进编辑态、防空白面板误新建记录） | `tests/unit/components/rich-text/safe-wang-editor.spec.ts`（含真实归一往返与恢复 `<Editor v-model>` 双写必红对照用例）、`tests/unit/components/rich-text/wang-editor-real-sethtml.spec.ts`、`tests/unit/components/rich-text/rich-text-security.spec.ts`、`tests/unit/modules/info/info-views.spec.ts` |
| **`DEF-P3-002`** | P2 | `T-0089` | 后端富文本顶层同时存在块级节点与裸文本/行内节点/裸 `<img>` 时 Slate `insertFragment` 异常。在 `src/components/rich-text/quillCompat.ts` 的加载向 `quillHtmlToWangEditorHtml` 中新增 `wrapTopLevelInlineRuns`（及 `wrapTopLevelMedia` 选项），自动将顶层连续裸行内节点与裸媒体包裹入 `<p>`，幂等且继续经 `sanitizeHtml` 净化 | `tests/unit/components/rich-text/safe-wang-editor.spec.ts`、`tests/unit/components/rich-text/wang-editor-real-sethtml.spec.ts` |
| **`DEF-P3-003`** | P1 | `T-0090` | `src/main.ts` 未在挂载前初始化 `useSettingStore()`（此前仅 `AppShell.vue` 初始化），致未登录态登录页冷启动 `html[data-theme]` 为空、忽略持久化 `dark` 主题。在 `src/main.ts` `registerPlugins(app)` 之后、`app.mount` 之前调用 `useSettingStore()` 立即同步 `document.documentElement.dataset.theme`（并同步修复 `p3-csp-theme-app-compat.spec.ts` 中 `captureDarkLogin` 写入 `expires: 0` 立即过期的测试脚手架瑕疵为 `864e5`） | `tests/unit/layouts/t91-theme-cold-start-h5-overflow.spec.ts`、`tests/unit/core/main-bootstrap.spec.ts` |
| **`DEF-P3-004`** | P1 | `T-0090` | ① `375×812` H5 窄屏下 `.app-topbar` / `.topbar-left` / `.topbar-breadcrumb`、`.app-layout` / `.workspace` / `.content-area` 及 `OaTable` 缺少 `min-width: 0` 与窄屏收敛致横向溢出；② `AppShell.vue` 在跨 `960px` 断点时 `.workspace` 保留 `margin-left` 过渡致 `.topbar-right` 约 400ms 瞬态裁切；③ `src/styles/index.scss` 的 `oa-page` 路由切场过渡含 `transform: translateY` 使 `.route-stage` 成为 `position: fixed` 包含块、过渡期破坏流程吸底栏 `.form-actionbar`。修复 `src/layouts/components/app-topbar.scss`、`src/layouts/AppShell.vue`（`overflow-x: clip` + `≤960px` 禁用 `.workspace` `margin-left` 过渡，桌面保留）、`src/styles/index.scss`（`oa-page` 仅保留 `opacity`，禁用 `transform`/`filter`/`will-change`）及 `src/components/table/OaTable.vue` | `tests/unit/layouts/t91-theme-cold-start-h5-overflow.spec.ts`（含 `AppShell ≤960px` 与 `oa-page` 契约）；`p3-csp-theme-helpers.ts` 补齐元素级 `getBoundingClientRect` 越界校验，实网 `A3` / `B4` 1680/1280/375 三视口均 0 越界 |
| **`DEF-P3-005`** | P1 | `T-0090` | `src/main.ts` 仅导入 Element Plus `base.css`，生产包缺失命令式弹窗/消息样式导致 `ElMessage` 丧失 `position: fixed` 在 `<body>` 底部堆叠成全宽色块。在 `src/main.ts` 显式引入 `el-message.css`、`el-message-box.css`、`el-notification.css`、`el-loading.css`（置于 `base.css` 之后、`styles/index.scss` 之前） | `tests/unit/layouts/t91-theme-cold-start-h5-overflow.spec.ts`（`live-list-dark.png` 实拍目视确认 `ElMessage` 恢复顶部居中悬浮） |
| **`DEF-P3-006`** | P3 | `T-0090` | 深色主题下 ECharts 饼图外部标注暗底可读性不足及顶栏 `el-tooltip` 仍为白底。在 `src/components/charts/chartPalette.ts` 为 `ChartThemeTokens` 增加 `isDark?: boolean`（由 `readChartThemeTokens()` 读取 `html[data-theme="dark"]` 判定），`applyPieLabelTheme` **仅在暗色主题 `isDark === true` 时生效**（注入 `color: --text-2`、`textBorderColor: --card`、`textBorderWidth: 0`，业务显式值优先；默认浅色原封不动返回 `series`，保持 ECharts 原生扇区继承色不变，注释与源码一致）；在 `src/styles/element-theme.scss` 中 dark 下 `.el-popper.is-dark` 对齐 `--toast-bg` / `--toast-text` / `--line-strong` 令牌 | `tests/unit/components/charts/oa-chart-pie-label-theme.spec.ts`（浅色保持原样 + 暗色令牌注入双向断言）、`tests/unit/components/charts/oa-chart.spec.ts`、`tests/unit/layouts/t91-theme-cold-start-h5-overflow.spec.ts` |

### 视觉截图目视抽检（终局权威轮 `test-results/phase3-screenshots/`）

- `live-login-dark.png`：`/next/#/auth/login` 冷启动即呈现完整星夜深色主题（`html[data-theme="dark"]`、深蓝石板登录卡片与斜拉桥夜景），`DEF-P3-003` 彻底消除。
- `live-list-dark.png`：`/next/#/system/user` 暗色主题下 `ElMessage`（「已切换至星夜深色主题」）位于视口顶部居中悬浮、底部无任何全宽色块堆叠（`DEF-P3-005` 消除），顶栏 `el-tooltip`（「切换为澄空浅色主题」）为深色令牌底色白字（`DEF-P3-006` 消除）。

### 既有 E2E 与 Phase 2 演进兼容适配清单（严禁削弱断言）

| 文件 | 变更原因（对照源码事实） | 适配措施 |
|---|---|---|
| `tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts` | `captureDarkLogin` 原写入 `expires: 0`，`swStorage.get` 按 `now - time < expires` 判定立即过期 | 修正测试写入 `expires: 864e5`（有效行仍 `<= 400`） |
| `tests/e2e/stage1-smoke.spec.ts`、`tests/e2e/stage1-real-backend.spec.ts` | ① `T-0083 / SEC-028` 将白名单收紧为精确匹配，`/dashboard/__e2e_unmigrated_probe__` 正确拦截跳 `/auth/noauth`；② Wave 1/2 首页重构为 `HomeHeroBanner`（`.hero-greeting` + 口号「取精用宏，踔厉奋发」）与 `HomeQuickEntries`（`.kpi-entries-grid`） | 改为强断言 `/auth/noauth`（`抱歉，暂无访问权限`）与新版首页品牌横幅/4 张 KPI 入口卡 |
| `tests/e2e/stage3/layer1-2-portal-and-system.spec.ts`、`layer1-2-portal-and-system-part3.spec.ts`、`layer3-business-ledgers.spec.ts` | Phase 2 个人中心、流程发起大厅、流程列表分页组件与流程委托表单重设计后的真实 DOM/标签演进 | 对齐等价强度的真实选择器（`.detail-item` 非空值、`tablist`+`.category-section`+`.workflow-item`、`.table-pagination`+`共 N 条`、`委托时间：`） |
| `tests/e2e/stage3/layer3-business-ledgers-part2.spec.ts` | `POST /oa/reimburse/getPayment` 后端 `ReimburseController.java:97` 调 `BankAccountsServiceImpl.decryptAccountNumber(:110)` 命中同源 `LI-171` 隔离栈 AES 密钥异常；视图 `ReimbursementPaymentView.vue:78` 已安全 catch 置空 | 同下方 `BankAccounts` 一致放行 `allowedNonZeroEndpoints: ['/reimburse/getPayment']`，保留页面渲染与零 `pageerror`/HTTP≥400 强断言 |
| `tests/e2e/stage3/layer3-business-ledgers-part4.spec.ts` | Carbon #207 / `T-0083` 移除 `/managementinfo/index` 历史 `skipMenuAuth` 漏洞，主账号无该菜单时正确拦截跳 `/auth/noauth` | 弹窗用例补齐与上方挂载用例一致的 `outcome === 'noauth'` 安全拦截断言 |
| `tests/e2e/stage3/layer3-stat-and-performance-part2.spec.ts` | Phase 2 为 `/performance/settings/employees/:staffId` 接入父级菜单鉴权后可真实挂载，原 `probe.waitForApi('GET', '.../employee-configs/')` 的 `endsWith` 无法匹配动态 `:staffId` 路径 | 改用正则匹配 `GET .../employee-configs/\d+$` 且点击前登记等待，继续执行 `probe.expectApiOk` 强断言 |
| `tests/e2e/stage3/layer4-flow-forms-part3.spec.ts`、`tests/e2e/helpers/flowClosure.ts` | ① `T-0085` 4 张表单触发按钮文案更新为 `添加证照` / `点击选择车辆原所在项目部` / `添加物资`；② `selectInCell` 连续操作下拉框时旧下拉退场动画窗误命中前一 listbox 致 `/flow/holiday` 超时 | 更新 4 处触发文案；`selectInCell` 优先按 `combobox[aria-controls]` 绑定精确 listbox 并等待下拉关闭，保持 `[E2E-AUTO]` 与撤销清理不变 |

---

## 三、终态全量机器门禁与 `/next/` 双构建实测

| 检查项 | 执行命令 | 实测输出摘要 | 退出码 |
|---|---|---|---|
| TypeScript 类型检查 | `pnpm typecheck`（含于 `pnpm verify`） | `vue-tsc -b` 0 errors | `0` |
| ESLint 静态检查 | `pnpm lint`（含于 `pnpm verify`） | `0 errors, 30 warnings`（既有 warning） | `0` |
| Prettier 格式校验 | `pnpm format:check`（含于 `pnpm verify`） | `All matched files use Prettier code style!` | `0` |
| 设计令牌与硬编码色值门禁 | `pnpm check:colors`（含于 `pnpm verify`） | 扫描 `1524` 文件，0 违规 | `0` |
| 九项防回退硬化门禁 | `pnpm check:hardening`（含于 `pnpm verify`） | 扫描 `1964` 文件，0 违规 | `0` |
| 债务锚点严格核验 | `pnpm check:anchors`（`--strict`） | 扫描 `1497` 源码，引用锚点 `324`，台账 `381`，API `181` 文件 / `1167` 标识符，0 违规 | `0` |
| Vitest 离线单元测试 | `pnpm test:unit`（含于 `pnpm verify`） | **`421 passed (421)` 文件 / `6718 passed (6718)` 用例**（耗时 `172.80s`） | `0` |
| 标准生产构建 | `pnpm build:vite`（含于 `pnpm verify`） | `✓ built in 33.10s` | `0` |
| `/next/` 灰度生产构建 | `pnpm build:gray` | `✓ built in 31.89s`；`dist/index.html` 含 `/next/assets/`=`True`；`git diff --name-only src/components.d.ts`=`[]` | `0` |
| Phase 3 测试行数门禁 | `eslint --rule 'max-lines: [error, {max: 400, ...}]' tests/e2e/phase3/*.ts` | 全部 11 个文件（`tests/e2e/phase3/*.ts`）0 errors | `0` |

---

## 四、权威全仓 `14930` 真机 E2E 总回归明细（终态 Run 3 · `5ff1cdd`）

- **终态代码基线**：`5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`（`src/**` 与 `tests/**` 零改动，后续仅更新本验收报告；`dist/index.html` 已确认含 `/next/assets/`；按 `D25.3 + MF-1` 以常规员工 `sm_user.source=2` 创建 2 个辅助账号与 2 个 `[E2E-AUTO]` 角色，避免触发 `SmEntMapper.queryEntById` 对 `source=1` 企业默认账号的单行约束）
- **权威命令**：单会话原子启停 `stack-control.ps1 -Action start` → `status`（`就绪: 是`） → `$env:CI='1'; pnpm test:e2e`（`workers: 1`） → 全量清场与 433 表复核 → `finally` `stop` → `status`
- **终态 Run 3 执行窗口**：`2026-11-26 11:20:43` ～ `11:37:07`（耗时 **`16.4m`** / `984.9s`）
- **终态 Run 3 总计**：**`378 passed / 0 failed / 0 skipped / 0 flaky`**（全仓全部 **27 份 spec**，退出码 `0`）
- **历史溯源留档**：
  - Run 1（`9e82c17437d670c24aac79ea26fcf9d249353a4e`，`2026-11-26 01:49:23`～`02:07:07`，`17.7m`）：全仓 27 份 spec / `378 passed / 0 failed / 0 skipped / 0 flaky`；
  - Run 2（`5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`，`2026-11-26`，`3.1m`）：3 份 Phase 3 spec / `24 passed / 0 failed / 0 skipped`（详见第八节）；
  - Run 3（`5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`，`2026-11-26 11:20:43`～`11:37:07`，`16.4m`）：终态全仓 27 份 spec / **`378 passed / 0 failed / 0 skipped / 0 flaky`**（下表与第九节为 Run 3 权威实测明细）。

| 序号 | E2E 规格文件 | 用例数 | Passed（Run 3） | Failed | Skipped |
|---|---|---:|---:|---:|---:|
| 1 | `tests/e2e/smoke.spec.ts` | 1 | 1 | 0 | 0 |
| 2 | `tests/e2e/stage1-smoke.spec.ts` | 1 | 1 | 0 | 0 |
| 3 | `tests/e2e/stage1-real-backend.spec.ts` | 1 | 1 | 0 | 0 |
| 4 | `tests/e2e/stage4-gray-subpath.spec.ts` | 2 | 2 | 0 | 0 |
| 5 | `tests/e2e/li088-stale-cache-cold-start.spec.ts` | 4 | 4 | 0 | 0 |
| 6 | `tests/e2e/t0074-feedback-real-backend.spec.ts` | 1 | 1 | 0 | 0 |
| 7 | `tests/e2e/phase3/p3-multi-role-write-closure.spec.ts` | 9 | 9 | 0 | 0 |
| 8 | `tests/e2e/phase3/p3-security-pentest.spec.ts` | 8 | 8 | 0 | 0 |
| 9 | `tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts` | 7 | 7 | 0 | 0 |
| 10 | `tests/e2e/stage3/layer1-2-portal-and-system.spec.ts` | 25 | 25 | 0 | 0 |
| 11 | `tests/e2e/stage3/layer1-2-portal-and-system-part2.spec.ts` | 22 | 22 | 0 | 0 |
| 12 | `tests/e2e/stage3/layer1-2-portal-and-system-part3.spec.ts` | 7 | 7 | 0 | 0 |
| 13 | `tests/e2e/stage3/layer3-business-ledgers.spec.ts` | 30 | 30 | 0 | 0 |
| 14 | `tests/e2e/stage3/layer3-business-ledgers-part2.spec.ts` | 27 | 27 | 0 | 0 |
| 15 | `tests/e2e/stage3/layer3-business-ledgers-part3.spec.ts` | 36 | 36 | 0 | 0 |
| 16 | `tests/e2e/stage3/layer3-business-ledgers-part4.spec.ts` | 29 | 29 | 0 | 0 |
| 17 | `tests/e2e/stage3/layer3-business-ledgers-part5.spec.ts` | 23 | 23 | 0 | 0 |
| 18 | `tests/e2e/stage3/layer3-performance-v1.spec.ts` | 21 | 21 | 0 | 0 |
| 19 | `tests/e2e/stage3/layer3-stat-and-performance.spec.ts` | 23 | 23 | 0 | 0 |
| 20 | `tests/e2e/stage3/layer3-stat-and-performance-part2.spec.ts` | 26 | 26 | 0 | 0 |
| 21 | `tests/e2e/stage3/layer3-stat-and-performance-part3.spec.ts` | 3 | 3 | 0 | 0 |
| 22 | `tests/e2e/stage3/layer4-flow-forms.spec.ts` | 9 | 9 | 0 | 0 |
| 23 | `tests/e2e/stage3/layer4-flow-forms-part2.spec.ts` | 16 | 16 | 0 | 0 |
| 24 | `tests/e2e/stage3/layer4-flow-forms-part3.spec.ts` | 15 | 15 | 0 | 0 |
| 25 | `tests/e2e/stage3/layer4-flow-forms-part4.spec.ts` | 22 | 22 | 0 | 0 |
| 26 | `tests/e2e/stage3/layer4-flow-write-closure.spec.ts` | 8 | 8 | 0 | 0 |
| 27 | `tests/e2e/stage3/layer4-flow-write-closure-part2.spec.ts` | 2 | 2 | 0 | 0 |
| **合计** | **27 份 spec** | **378** | **378** | **0** | **0** |

---

## 五、`D25.3 + MF-1` 隔离库全表清场与残余计数表（Run 1 历史实录 · `9e82c17`）

> 本节保留 Run 1（`9e82c17437d670c24aac79ea26fcf9d249353a4e`）初版全仓总回归后的 65 表清场历史实录；终态提交 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` 的 Run 3 全仓清场实录详见第九节。

- **目标断言**：脚本内存解析 `v2-master-local-acceptance-20261011\conf\application-dev.yml`，硬断言 `host = 127.0.0.1`、`port = 13307`、`db = oa_v2_realdata_uat_master_accept_20261011`，经临时 `defaults-extra-file`（`finally` 已销毁）调用本机 `mysql.exe`，全程零凭据输出。
- **保护边界核验**：
  - 历史豁免单 `wf_inst_id = 1537304693055488`（`inst_wf_info`）与 `proc_inst_id = 1537304700059648`（`fm_process_inst`）：清后实查 **`1` 条完整保留**；
  - 关联 `proc_inst_id` 集合严格过滤 `proc_inst_id > 0`（规避 `his_wf_info` 中历史 `proc_inst_id = 0` 的 9614 条真实归档单）；
  - 非 `[E2E-AUTO]` 真实业务数据及其他项目标记（如 `[MINI-E2E]`）零误删。
- **全库 433 张基表清后复扫结果**：`REMAINING_NON_ZERO_COUNT = 0`。

### 5.1 辅助账号、专属角色与 `MF-1` 运行期日志/消息表

| 分类 | 表名 | 删前匹配行数 | 实际删除行数 | 删后残余行数 |
|---|---|---:|---:|---:|
| 辅助账号与角色（`D25.3`） | `sm_user`（`8800880000000001/2`） | 2 | 2 | **0** |
| 辅助账号与角色（`D25.3`） | `def_staff_base` | 2 | 2 | **0** |
| 辅助账号与角色（`D25.3`） | `def_staff_contact` | 2 | 2 | **0** |
| 辅助账号与角色（`D25.3`） | `sm_role`（仅 `[E2E-AUTO]` 2 角色） | 2 | 2 | **0** |
| 辅助账号与角色（`D25.3`） | `sm_role_menu` | 28 | 28 | **0** |
| 辅助账号与角色（`D25.3`） | `sm_user_role` | 2 | 2 | **0** |
| 辅助账号与角色（`D25.3`） | `sm_user_token` | 2 | 2 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_user_online` | 2 | 2 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_login_log` | 66 | 66 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_sys_log` | 162 | 162 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_msg`（含 `[E2E-AUTO]`/`t0074` 与辅号消息） | 63 | 63 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_msg_receive` | 63 | 63 | **0** |
| 运行期日志与消息（`MF-1`） | `queue_mail` | 17 | 17 | **0** |
| 运行期日志与消息（`MF-1`） | `queue_sms`（`sms_content LIKE '%[E2E-AUTO]%'`） | 0 | 0 | **0** |
| 运行期日志与消息（`MF-1`） | `stm_file_operation_record`（`staff_id IN aux`） | 0 | 0 | **0** |

### 5.2 `[E2E-AUTO]` 流程引擎与业务台账全表清单

| 分类 | 表名 | 删前匹配行数 | 实际删除行数 | 删后残余行数 |
|---|---|---:|---:|---:|
| 流程主表与任务队列 | `inst_wf_info`（豁免 `1537304693055488`） | 9 | 9 | **0** |
| 流程主表与任务队列 | `his_wf_info` | 135 | 135 | **0** |
| 流程主表与任务队列 | `inst_wf_user` | 25 | 25 | **0** |
| 流程主表与任务队列 | `queue_wf` | 158 | 158 | **0** |
| 流程引擎实例与日志 | `fm_process_inst` / `fm_process_h` | 9 / 57 | 9 / 57 | **0 / 0** |
| 流程引擎实例与日志 | `fm_act_inst` / `fm_act_h` / `fm_act_sub_h` | 81 / 242 / 12 | 81 / 242 / 12 | **0 / 0 / 0** |
| 流程引擎实例与日志 | `fm_move_inst` / `fm_move_h` | 80 / 185 | 80 / 185 | **0 / 0** |
| 流程引擎实例与日志 | `fm_task` / `fm_task_h` / `fm_task_record` | 14 / 116 / 5 | 14 / 116 / 5 | **0 / 0 / 0** |
| 流程引擎实例与日志 | `fm_task_log` / `fm_task_log_h` | 29 / 195 | 29 / 195 | **0 / 0** |
| 信息/台账/财务/附件主表 | `stm_info` / `def_info_mod` / `sm_file` | 36 / 10 / 3 | 36 / 10 / 3 | **0 / 0 / 0** |
| 信息/台账/财务/附件主表 | `expense_category` / `bank_accounts` / `taxpayer_identification` | 7 / 3 / 1 | 7 / 3 / 1 | **0 / 0 / 0** |
| 信息/台账/财务/附件主表 | `def_car_type` / `def_goods_type` / `def_post_cate` / `def_staff_state` | 18 / 1 / 1 / 1 | 18 / 1 / 1 / 1 | **0 / 0 / 0 / 0** |
| 信息/台账/财务/附件主表 | `office_generation_word` / `stm_schedule_info` / `def_goodsbase_info` | 1 / 0 / 0 | 1 / 0 / 0 | **0 / 0 / 0** |
| 流程业务表单表（25 张） | `def_constructor_licence_cost`（13）、`_attach`（1）、`_record`（1）、`reimbursement_apply`（2）、`reimbursement_items`（3）、`stm_atten_allege`（15）、`stm_bid`（14）、`stm_board_expense`（2）、`stm_busi_trip`（1）、`stm_car_use`（4）、`stm_deposit_pay`（1）、`stm_exp_approval`（14）、`stm_exp_pay_company`（14）、`stm_exp_pay_type`（14）、`stm_fin_pay`（16）、`stm_holiday`（3）、`stm_hotel_expense`（2）、`stm_inter_transfer_apply`（2）、`stm_private_car_use`（2）、`stm_project_account`（1）、`stm_project_legal`（2）、`stm_resign_apply`（1）、`stm_seal_record`（1）、`stm_seal_use`（1）、`stm_stay_apply`（15） | 155 | 155 | **0** |

### 5.3 Worktree 临时凭据文件清理核验

- `Test-Path D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091\.env.local` → **`False`**（已彻底删除）
- `Test-Path D:\hf-project\oa\oa-web\.env.local` → **`True`**（严格遵守禁令未触碰主仓）

---

## 六、停栈、七端口释放与停栈态离线 E2E 复验（`MF-5 / MF-6`，Run 1 历史实录 · `9e82c17`）

> 本节保留 Run 1（`9e82c17437d670c24aac79ea26fcf9d249353a4e`）停栈与离线 E2E 复验历史实录；终态提交 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` 的 Run 3 停栈、七端口验空与离线全仓复验实录详见第 9.4 节。

1. **停栈实录**：
   - 执行 `stack-control.ps1 -Action stop` 及 `-Action status`，输出：
     - `后端 127.0.0.1:14930 free 未监听` / `前端 127.0.0.1:18096 free 未监听` / `Redis 127.0.0.1:16381 db0 free 未监听` / `blackhole 127.0.0.1:19021 free 未监听`
     - `就绪: 否。专属进程都未运行。共享服务检查见上方。`
2. **七端口释放实测**：
   - 离线 E2E 前：`Get-NetTCPConnection -LocalPort 14930,18096,16381,19021,5174,5175,5176 -State Listen -ErrorAction SilentlyContinue` → **0 条记录（全空）**；
   - 离线 E2E 后：同命令复核 → **0 条记录（全空）**。
3. **停栈态全仓离线 E2E 复验（`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`，worktree `.env.local` 已删）**：
   - 结果：**`13 passed / 365 skipped / 0 failed`**（耗时 `1.9m`，退出码 `0`）；
   - 全部 13 条离线必跑用例 100% 通过：`smoke`（1）、`stage1-smoke`（1）、`stage4-gray-subpath` 离线块（1）、`li088-stale-cache-cold-start` 离线块（3）、`p3-security-pentest` 块 A 离线（4）、`p3-csp-theme-app-compat` 块 A 离线（3）；全部 365 条真机用例安全 `skipped`。

---

## 七、Phase 3 汇总待登记后端/旧系统固有问题清单（供主控核定补登 `docs/legacy-issues.md`）

| 序号 | 分类 / 关联编号 | 后端 / 旧系统证据位置 | 脱敏实网现象与建议处置 |
|---|---|---|---|
| 1 | 新实证后端契约特性 | `ShiroConfig.java:64`、`SysLoginController.java:258-271`（`GET /oa/sm/checkLogin`） | `/sm/checkLogin` 配置为 `anon` 绕过 `OAuth2Filter`，不读请求头 `token` 仅读 Shiro Cookie Session，导致跨源/独立 App 无 Cookie 场景恒返回 `code=0, data=false`（判定未登录）；前端活检已统一改用 `GET /oa/sm/user/getCurrUser`（由 `OAuth2Filter` 校验 Header `token`），建议后端统一收口鉴权口径 |
| 2 | 实网坐实安全债（`SEC-044`） | `ShiroConfig.java:90`（`GET /oa/fileAccess/listRecord`） | 匿名无 `token` 请求可分页读取后台免登申请审计记录（`HTTP 200 / code=0`，`total = 700`）；须移出 `anon` 并补齐 `@RequiresPermissions` 与 `entId` 隔离 |
| 3 | 实网坐实安全债（`SEC-050`） | `SysLoginController.java:69-74`、`ShiroConfig.java:63`（`GET /oa/sm/code`） | 匿名请求 `?code=e2e_echo_probe` 返回 `HTTP 200` 并原样回显，属调试残留接口；建议后端下线 `/sm/code` 与 `/sm/testReq` 并移除匿名放行 |
| 4 | 实网坐实安全债（`SEC-059`） | `ShiroConfig.java:89`、`FileController.java:563-576`（`GET /oa/directory`） | 匿名可访问目录树探测端点并返回 `HTTP 200` JSON 节点数组；建议后端下线演示工程残留 `/directory`、`/deleteFile`、`/listFiles` |
| 5 | 实网坐实安全债（`SEC-056`） | `EsignSealController`（`POST /oa/esignSeal/pageList`） | 低权员工无签章菜单/权限码仍可经接口获取签章记录列表，后端缺接口级权限注解；前端已严守路由与菜单双拦截，须后端补齐 `@RequiresPermissions` |
| 6 | 实网坐实安全债（`SEC-052` + IDOR `SEC-023` / `SEC-186`） | 后端 `XssFilter`、`POST /oa/busi/info/save` 与 `InfoController.java:90-91`（`GET /oa/busi/info/info?wfInstId=...`） | `application/json` 载荷绕过 `XssFilter` 原样落库，且低权账号可凭 `wfInstId` 经 `GET /oa/busi/info/info` 越权读取他人草稿详情；前端只读与编辑再水合已 100% 净化（0 XSS 执行、0 `pageerror`），建议后端补充 JSON XSS 防护与数据归属鉴权 |
| 7 | 同源环境限制补充（`LI-171` / `BD-584`） | `ReimburseController.java:97` → `BankAccountsServiceImpl.java:110`（`POST /oa/reimburse/getPayment`） | 与 `BankAccounts` 同源，报销付款查询循环明文解密银行卡号在隔离栈触发 AES 密钥长度异常返回 `code=-1`；`ReimbursementPaymentView.vue:78` 已安全 catch 置空降级，建议后端改为掩码下发并补出纳本人数据范围过滤 |

---

## 八、返工复验（Run 2 · `5ff1cdd`：Phase 3 三份受影响 Spec 实网 24/24 复跑、写库清理闭环与 `sm_file` + 物理文件清场实录）

针对审查返工项（`DEF-P3-001`/`004`/`006` 源码加固、`p3-csp-theme-helpers.ts` 元素级 `getBoundingClientRect()` 越界校验、以及 `p3-cleanup-helpers.ts` 写库清理与上传文件结构化登记），使用最新 `/next/` 灰度包与按 `D25.3 + MF-1`（遵循 `SysMenuController.java:48-60` 管理员/非管理员双轨菜单机制）幂等重建的 2 个辅助账号与专属角色，在单 PowerShell 会话 `try { start -> status -> 复跑 E2E -> DB 与物理文件清场 } finally { stop -> status }` 内原子完成实网复跑与全量清场：

### 8.1 三份受影响 Phase 3 Spec 实网复跑结果（`--workers=1`）

- **执行命令**：`$env:CI='1'; pnpm exec playwright test tests/e2e/phase3/p3-multi-role-write-closure.spec.ts tests/e2e/phase3/p3-security-pentest.spec.ts tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts --workers=1`
- **实测结论**：**`24 passed / 0 failed / 0 skipped`**（耗时 `187s` / `3.1m`，退出码 `0`）：
  - `tests/e2e/phase3/p3-csp-theme-app-compat.spec.ts`：**7/7 passed**（含 `A3`/`B4` 元素级 `getBoundingClientRect()` 三档视口校验与 `B3` 5176→14930 独立 App 跨域无 Cookie 实证）
  - `tests/e2e/phase3/p3-multi-role-write-closure.spec.ts`：**9/9 passed**（全部写库用例均完成 UI/API 自清理）
  - `tests/e2e/phase3/p3-security-pentest.spec.ts`：**8/8 passed**（含 `B4` `SEC-052` 存储型 XSS 写入与撤销删稿闭环）
- **用例级写库自清理日志（`[E2E-CLEANED]`，6/6 命中）**：
  - 域 1 个人日程：`schId=1538523427340288` 已彻底删除清理
  - 域 2 费用科目：`code=9899` 已彻底删除清理
  - 域 3 信息模板：`infoModId=1538523471851520` 已彻底删除清理
  - 五态闭环在途流程：`wfInstId=1538523499458560` 已 UI 撤销清理
  - 富文本零 token：`wfInstId=1538523674120192` / `infoId=1538523674136576`（`cancelOk=true`, `removeInfoOk=true`）
  - `SEC-052`：`wfInstId=1538523861245952` / `infoId=1538523861262336`（`cancelFlow=true`, `removeInfo=true`, `errors=0`）

### 8.2 `sm_file` 行与隔离栈上传物理文件清场实录（零打印宿主机上传根目录）

所有匹配文件均先在内存中解析 `application-dev.yml` 上传根目录，经 `[System.IO.Path]::GetFullPath(...)` 严格校验物理路径位于上传根目录内（`outsideRoot=0`），删除并复核 `Test-Path = False` 后同步删除 `sm_file` 行：

| 批次 | `fileId` | 文件名 | 相对存储路径后缀 | 删前物理存在 | 物理删除复核 | `sm_file` 删后残余 |
|---|---|---|---|---|---|---:|
| 历史返工前清理（5 条历史 + 1 条预跑） | `1538333606252544`、`1538335673102336`、`1538340917587968`、`1538389805457408`、`1538406448959488`、`1538520690106368` | `e2e-zero-token-*.png`（5） / `[E2E-AUTO]zero-token-wvtcum.png`（1） | `20261125/*.png`（3）、`20261126/*.png`（3） | 6/6 (`True`) | 6/6 (`True`, `missing=0`, `outsideRoot=0`) | **0** |
| 本次 24/24 复跑登记 1（`p3-csp-theme-app-compat`） | `1538523401900032` | `[E2E-AUTO]p3-app-compat.png` | `20261126/e5b0c752-3485-4d5e-be77-e485fcb6068a.png` | `True` | `True` (`outsideRoot=0`) | **0** |
| 本次 24/24 复跑登记 2（`p3-multi-role-write-closure`） | `1538523670839296` | `[E2E-AUTO]zero-token-ww8ydv.png` | `20261126/d73524d1-9052-429d-9f3f-690e755abc3d.png` | `True` | `True` (`outsideRoot=0`) | **0** |

- 汇总：本次复跑 `sm_file` 匹配删前 **2** 行、物理文件删前存在 **2** 个 → 物理删除 **2** 个（`physicalMissing=0`, `outsideRoot=0`）、`sm_file` 删后残余 **0**（`residualByMarker=0`, `residualById=0`）。

### 8.3 `13307` 全库 433 表清场、历史豁免留存与停栈七端口核验

- **本次运行期变更表清场（共 20 张表全量还原）**：`def_info_mod`（1）、`def_staff_contact`（2）、`expense_category`（1）、`fm_act_h`（18）、`fm_act_sub_h`（2）、`fm_move_h`（15）、`fm_process_h`（3）、`fm_task_h`（11）、`fm_task_log_h`（21）、`his_wf_info`（3）、`queue_mail`（1）、`queue_wf`（5）、`sm_file`（2）、`sm_user_token`（2）、`stm_info`（3）、`stm_login_log`（15）、`stm_msg`（6）、`stm_msg_receive`（6）、`stm_sys_log`（32）、`stm_user_online`（2）；其中 `MF-1` 日志与消息表清理计数：`stm_user_online=2`、`stm_login_log=15`、`stm_sys_log=32`、`stm_msg=6`、`stm_msg_receive=6`、`queue_mail=1`、`queue_sms=0`、`stm_file_operation_record=0`。
- **辅助账号与角色显式清理（`D25.3`）**：`sm_user=2`、`def_staff_base=2`、`def_staff_contact=2`、`sm_role=2`、`sm_role_menu=22`、`sm_user_role=2`，删后复核 `AUX_LEFT`（`sm_user`/`sm_role`）均为 **0**。
- **全库 433 张基表复核**：
  - 逐表行数与基线对账：`FINAL_COUNT_MISMATCH_TABLES = 0`；
  - 全库 433 张基表（323 张含文本列表）排除豁免后动态扫描：`REMAINING_NON_ZERO_COUNT = 0`；
  - 历史豁免单留存核验：`inst_wf_info`（`wf_inst_id = 1537304693055488`）= **1**、`fm_process_inst`（`proc_inst_id = 1537304700059648`）= **1** 完整保留。
- **停栈、七端口与凭据清理实录**：
  - `stack-control.ps1 -Action stop` 耗时 `54.1s`；`-Action status` 输出 `就绪: 否。专属进程都未运行。`；
  - 七端口（`14930, 18096, 16381, 19021, 5174, 5175, 5176`）监听数 = **0**；
  - `Test-Path D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091\.env.local = False`；`Test-Path D:\hf-project\oa\oa-web\.env.local = True`。

---

## 九、终态全仓总回归实录（Run 3 · 提交 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b`）

本节记录审查返工二轮在终态代码提交 `5ff1cdd1f04eac9fe9443fde38d48c296f4d873b` 上零代码改动复跑全仓 27 份 spec（378 用例）的完整实证、清场与停栈核验结果（Run 1 与 Run 2 历史记录保留于第五、六、八节）。

### 9.1 全仓 27 份 Spec 实网运行与关键标记实录

- **执行窗口**：`2026-11-26 11:20:43` ～ `11:37:07`（耗时 `984.9s` / **`16.4m`**，`$env:CI='1'; pnpm test:e2e`，`workers: 1`）
- **实测结果**：全仓 **27 份 spec / `378 passed / 0 failed / 0 skipped / 0 flaky`**（退出码 `0`）
- **用例级写库自清理日志（`[E2E-CLEANED]`，6/6 命中）**：
  - 域 1 个人日程：`schId=1538546571702272` 已彻底删除清理
  - 域 2 费用科目：`code=9899` 已彻底删除清理
  - 域 3 信息模板：`infoModId=1538546615873536` 已彻底删除清理
  - 五态闭环在途流程：`wfInstId=1538546641494016` 已 UI 撤销清理
  - 富文本零 token：`wfInstId=1538546819915776` / `infoId=1538546819928064`（`cancelOk=true`, `removeInfoOk=true`；发起人 `1(/dlfile/)`、跨账号 `1(/dlfile/)`）
  - `SEC-052`：`wfInstId=1538546999746560` / `infoId=1538546999758848`（`cancelFlow=true`, `removeInfo=true`, `errors=0`）
  - 流程列表导出：`/process/inst/exportProc` 命中 `XLS` 魔数（`bytes=90112`）；`<OaSensitiveText>` 验真通过（`/crm/rosterManage`）

### 9.2 Run 3 `sm_file` 行与隔离栈上传物理文件清场实录（零打印宿主机上传根目录）

所有匹配文件均先在内存中解析 `application-dev.yml` `oa.filepath` 上传根目录，经 `[System.IO.Path]::GetFullPath(...)` 严格校验物理路径位于上传根目录内（`outsideRoot=0`），删除并复核 `Test-Path = False` 后同步删除 `sm_file` 行：

| 来源 Spec | `fileId` | 文件名 | 相对存储路径后缀 | 根目录校验 | 删前物理存在 | 物理删除复核 | `sm_file` 删后残余 |
|---|---|---|---|---|---|---|---:|
| `p3-csp-theme-app-compat` | `1538546546987008` | `[E2E-AUTO]p3-app-compat.png` | `20261126/ddf8eddb-d057-417d-bb15-1c2e5f88493f.png` | `True` (`outsideRoot=0`) | `True` | `True` | **0** |
| `p3-multi-role-write-closure` | `1538546817179648` | `[E2E-AUTO]zero-token-wzm2r6.png` | `20261126/7a805720-d2eb-4a51-b64b-fc7b66f517dc.png` | `True` (`outsideRoot=0`) | `True` | `True` | **0** |

- 汇总：Run 3 匹配 `sm_file` **2** 行、物理文件存在 **2** 个 → 物理删除 **2** 个（`physicalMissing=0`, `outsideRoot=0`）、`sm_file` 删后残余 **0**。

### 9.3 Run 3 `13307` 全库 433 表分表清场与复扫核验

- **本次运行期变更表全量还原（共 38 张表，删后全部归回跑前基线）**：
  - **`D25.3` 辅助账号与专属角色（6 表）**：`sm_user`（2）、`def_staff_base`（2）、`def_staff_contact`（4，含新建与运行期新增）、`sm_role`（2）、`sm_role_menu`（23）、`sm_user_role`（2）；删后 `AUX_LEFT`（`sm_user` / `sm_role` / `def_staff_base`）均为 **0**；
  - **`MF-1` 运行期会话/日志/消息表（7 表）**：`stm_user_online`（2）、`sm_user_token`（2）、`stm_login_log`（18）、`stm_sys_log`（49）、`stm_msg`（10）、`stm_msg_receive`（10）、`queue_mail`（2）；`queue_sms` 与 `stm_file_operation_record` 变更均为 `0`；
  - **附件与流程引擎历史/队列表（9 表）**：`sm_file`（2）、`his_wf_info`（12）、`queue_wf`（14）、`fm_process_h`（8）、`fm_act_h`（36）、`fm_act_sub_h`（2）、`fm_move_h`（28）、`fm_task_h`（18）、`fm_task_log_h`（30）；
  - **业务台账与流程业务表单表（16 表）**：`def_car_type`（1）、`def_constructor_licence_cost`（1）、`def_info_mod`（1）、`expense_category`（1）、`stm_atten_allege`（1）、`stm_bid`（1）、`stm_bid_aptitude`（1）、`stm_bid_outfee`（1）、`stm_car_use`（1）、`stm_exp_approval`（1）、`stm_exp_pay_company`（1）、`stm_exp_pay_type`（1）、`stm_fin_pay`（1）、`stm_holiday`（1）、`stm_info`（4）、`stm_stay_apply`（1）。
- **全库 433 张基表最终复核**：
  - 433 张基表逐表行数与跑前基线对账：**`FINAL_COUNT_MISMATCH_TABLES = 0`**；
  - 全库 433 张基表（323 张含文本列表）排除历史豁免单（`wf_inst_id = 1537304693055488`）后动态扫描 `[E2E-AUTO]`：**`REMAINING_NON_ZERO_COUNT = 0`**；
  - 历史豁免单留存核验：`inst_wf_info`（`wf_inst_id = 1537304693055488`）= **1**、`fm_process_inst`（`proc_inst_id = 1537304700059648`）= **1** 完整保留。
- **附注（`stm_msg_receive` 历史孤儿行误清事故透明说明与 `D25.4` 裁定）**：
  - **发现经过**：在二轮首次试跑（`sm_user.source=1` 排查轮）收尾执行 433 张基表逐表行数对账时，发现 `stm_msg_receive` 总行数由原始快照 `316,852` 降至 `187,514`（净减 `129,338` 行），复查定位为该轮临时清场脚本使用了宽泛的“无主孤儿行”删除条件（`msg_id` 在 `stm_msg` 中无对应父行），而非仅按本轮新增父行主键成对删除，导致一并清除了原始快照既有的 `129,338` 条非 `[E2E-AUTO]` 历史无主孤儿行；
  - **影响边界**：该操作**仅作用于本机专属隔离验收库 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011` 快照，绝对未触及 `3307` 只读源库、任何其他库与生产环境**；
  - **整改与裁定**：随即停用宽泛孤儿删除逻辑，Run 3 严格改按本轮产生的父表 `msg_id` 精确成对清理（`10/10` 无任何连带变动），上文 `FINAL_COUNT_MISMATCH_TABLES = 0` 系**对照 Run 3 跑前基线**对账所得；Owner 已以 `docs/decisions.md` **`D25.4`** 正式裁定接受该 `13307` 隔离快照现状并收紧后续清场规程（严禁按孤儿/无主等宽泛条件清理存量数据），同时经第十节 `M3` 独立只读复核实证当前 `stm_msg = 189,694`、`stm_msg_receive = 187,514`、`stm_msg_receive` 无主孤儿行数 `= 0`（全部 `187,514` 行均在 `stm_msg` 具备有效父行）。

### 9.4 Run 3 停栈、七端口释放与停栈态全仓离线 E2E 复验

1. **停栈实录**：`stack-control.ps1 -Action stop` 完成（`停止完成，耗时 83.6 秒`，总停栈段 `108.6s`）；`-Action status` 输出 `就绪: 否。专属进程都未运行。共享服务检查见上方。`，4 个隔离栈端口（`14930/18096/16381/19021`）全部 `free 未监听`。
2. **临时文件核验**：`Test-Path D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091\.env.local = False`；`Test-Path D:\hf-project\oa\oa-web\.env.local = True`；临时 `defaults-extra-file` 与日志均已删除（`False`）。
3. **七端口释放与停栈态离线全仓 E2E**：
   - 离线 E2E 前七端口（`14930, 18096, 16381, 19021, 5174, 5175, 5176`）监听数 = **0**；
   - 停栈态实跑 `$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`：**`13 passed / 365 skipped / 0 failed`**（Playwright 实测耗时 `1.7m`，退出码 `0`）；
   - 离线 E2E 后七端口监听数复核 = **0**。

---

## 十、附录：门禁 #4 授权只读复核留档（`M3` · 仅 `SELECT COUNT`，零凭据/PII）

- **复核时间**：`2026-11-26 16:41:37`（UTC `2026-11-26T08:41:37.272Z`）
- **授权与执行规程**：经 Owner 针对 Carbon 门禁 #4 `M3` 明确授权，在隔离栈保持停栈（七端口 0 监听，共享 Windows MySQL `13307` 服务在线）状态下，沿用 `D25.1` 安全红线执行一次性纯只读 `SELECT COUNT(*)` 核验：内存解析 `v2-master-local-acceptance-20261011\conf\application-dev.yml`，硬断言目标严格为 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011`，经临时 `defaults-extra-file` 调用本机 `mysql.exe`，`finally` 销毁临时文件并复核 `TMP_CFG_EXISTS = false`，输出严格限于表名、指标与计数数字，零凭据、零业务明细、零 PII。
- **`sm_file` 文本列覆盖**：经 `INFORMATION_SCHEMA.COLUMNS` 动态读取该表全部 4 个字符/文本列（`file_name, file_sign, file_path, wx_file_path`）联合匹配 `LIKE '%[E2E-AUTO]%'`。

| 核验指标 | 只读 SQL 语义 | 实测计数 | 核验结论 |
|---|---|---:|---|
| `stm_msg_total` | `SELECT COUNT(*) FROM stm_msg` | `189,694` | 实证留档 |
| `stm_msg_receive_total` | `SELECT COUNT(*) FROM stm_msg_receive` | `187,514` | 与第 9.3 节披露及 `D25.4` 裁定一致 |
| `stm_msg_receive_orphan` | `stm_msg_receive LEFT JOIN stm_msg ON msg_id WHERE m.msg_id IS NULL` | `0` | 全部 `187,514` 行均具 `stm_msg` 有效父行 |
| `sm_file_e2e_auto_residual` | `sm_file` 全部 4 个文本列联合匹配 `%[E2E-AUTO]%` | `0` | `[E2E-AUTO]` 附件行零残余 |
| `inst_wf_info_exempt_1537304693055488` | `inst_wf_info WHERE wf_inst_id = 1537304693055488` | `1` | 历史豁免单完整留存 |
| `fm_process_inst_exempt_1537304700059648` | `fm_process_inst WHERE proc_inst_id = 1537304700059648` | `1` | 关联历史豁免流程实例完整留存 |
