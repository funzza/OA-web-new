# 阶段 4 灰度子路径演练、Nginx 部署配置草案与上线就绪验收报告（stage4-gray-and-regression）

> 任务卡：`docs/tasks/T-0061.md`（阶段 4 增量对齐与收口 · 第 ② 卡）
> 任务分支：`feat/T-0061-stage4-gray-next-and-full-regression`
> 独立 Worktree：`D:\hf-project\oa-worktrees\oa-web-T-0061`（从 `main` `7313131` 创建，T-0060 已纳入）
> 旧前端基准（只读参照）：`76d3468578c79a71bf2c14c58f364049fc76109a`
> 隔离验收栈：`http://127.0.0.1:14930`（context-path `/oa`，D25），执行期间 `ready`
> 执行时间：2026-11-17

---

## 一、`/next/` 灰度生产构建（`pnpm build:gray`）

### 1.1 构建口径

- `package.json` 新增脚本（**零新增 npm 依赖**）：
  - `"build:gray": "vue-tsc -b && vite build --base=/next/"`
  - `"preview:gray": "node scripts/preview-gray-next.mjs"`
- 构建退出码 `0`（`vue-tsc -b` 类型检查 + `vite build --base=/next/`，38.40s）。
- `dist/index.html` 全部资源引用均带 `/next/` 前缀（`<script src="/next/assets/index-WJv1VyPO.js">`、`<link href="/next/assets/index-CvNJOIDJ.css">`），灰度子路径口径生效。

### 1.2 产物体积分布（只读脚本统计，零人工估算）

| 分类 | 文件数 | 字节数 |
|---|---|---|
| `dist/assets/*.js` | 467 | 6,857,863 |
| `dist/assets/*.css` | 333 | 688,775 |
| `dist/assets/*.jpg`（公路图等图片） | 1 | 160,274 |
| `dist/index.html` | 1 | 720 |
| `dist/media/*.mp3`（消息提示音） | 3 | 18,216 |
| **合计** | **805** | **7,725,848** |

最大 chunk（gzip 前）：`index-WJv1VyPO.js` 818.59 kB（gzip 267.63 kB）、`style-Cip9Ztl1.js` 808.98 kB（gzip 281.44 kB）、`OaChart-mnPZUgDU.js` 632.59 kB（gzip 213.40 kB）、`FlowSection.vue_...js` 364.73 kB（gzip 92.18 kB）；其余均为按路由懒加载的页面级 chunk。Vite 对 >500 kB chunk 输出既有告警（非门禁项，本次如实记录，不改变 chunk 策略）。

## 二、`/next/` 静态资源路径核验（灰度托管形态）

本地以 `scripts/preview-gray-next.mjs`（Node 内置模块零依赖实现）模拟同域 Nginx：`/next` 302 → `/next/`；`/next/*` 映射 `dist/` 并 SPA 回退 `/next/index.html`；`/oa/*` 反代至 `VITE_API_PROXY_TARGET || http://127.0.0.1:14930`；`GET /__gray_health__` 返回 `200 ok`。

真机探针实测（`tests/e2e/stage4-gray-subpath.spec.ts` 内 `trackStaticAssets`）：

| 核验项 | 结果 |
|---|---|
| 全部 JS/CSS 响应 URL 以 `/next/assets/` 开头 | ✅ 0 例外 |
| 同源 `/next/` 全部响应 HTTP 200 | ✅ 零 404、零请求失败 |
| 页面入口 `/next/` 与 `/next/index.html` SPA 回退 | ✅ |
| `/next` 无斜杠 302 跳转 `/next/` | ✅（脚本行为，随 E2E 入口访问覆盖） |
| `pageerror` | ✅ 全程 0 条 |

## 三、同域 `localStorage` 兼容核验（D8 / D15）

| 核验项 | 旧前端口径（只读对照） | 新前端灰度包实测 | 结论 |
|---|---|---|---|
| 键名前缀 | `_SW_` + 构建环境名大写 + `_`（生产 `_SW_PRODUCTION_`） | `src/core/storage/index.ts` `buildStorePrefix`，灰度包一致 | ✅ |
| 信封结构 | `{value, expires, time}`（`storage.js:86-90`） | `_SW_PRODUCTION_token` 实测 `{value:'mock-e2e-token-123456', expires:number, time:number}` | ✅ |
| 登录键集合 | `token`/`isLogend`/`userInfo`/`authMenuList`/`authMenus`（含 `permissions`） | 登录后全部写入；`authMenus` 以 `{menus, permissions}` 旧格式落库 | ✅ |
| 登出清理范围 | 旧版 `localStorage.clear()`（LI-009 误伤同域） | `swStorage.clearOwnPrefix(['rememberStatus','loginCode'])`：仅清 `_SW_PRODUCTION_` 登录键，保留记住账号与同域外键 | ✅ |

E2E 实证（离线 mock 用例，`stage4-gray-subpath.spec.ts`）：登出后 `_SW_PRODUCTION_{token,userInfo,authMenus}` 均为 `null`；`_SW_PRODUCTION_rememberStatus`（`accepted`）与 `_SW_PRODUCTION_loginCode`（`admin`）保留；预置的同域外键 `_SW_DEVELOPMENT_foreignToken`（异环境前缀）与 `plain_foreign_key`（无前缀）原样保留——**登出仅清自身前缀，不误伤同域其他键（D8/D15）**。

## 四、灰度子路径双模态 E2E 结果（`tests/e2e/stage4-gray-subpath.spec.ts`）

| 用例 | 模态 | 结果 |
|---|---|---|
| 离线 mock 全流程（零 404 静态托管 → mock 登录 → D8 信封 → 业务页 `/flow/holiday` → 整页刷新恢复 → D15 安全登出） | 离线（`page.route('**/oa/**')`，零后端） | ✅ passed |
| 真机联调（`/next/#/index/mfindex` 真实菜单 + 待办；`/next/#/flow/new`、`/next/#/system/user` 业务列表；子路径整页刷新；`expectClean` 零 pageerror/零 console.error/零 HTTP≥400/零非零 code） | 真机（经 `/oa` 反代直连 `14930`） | ✅ passed |
| 同上真机用例在 `E2E_FORCE_OFFLINE='1'` 下 | 离线 | ✅ 安全 skipped（D19） |

真机用例复用 `authSession.ts` 共享会话态，**未调用 `/sm/logout`**（登出仅由离线 mock 用例覆盖），全量套件共享 token 不受影响。

## 五、全量真机 E2E 终极回归统计（`$env:CI='1'; pnpm test:e2e`）

- 命令：`$env:CI='1'; pnpm test:e2e`（`playwright.config.ts` webServer `pnpm dev` 独占 5174，灰度预览独占 5175，两端口跑前确认空闲；隔离栈 `14930` `ready`）
- Playwright 汇总行实录：`Running 349 tests using 1 worker` → **`349 passed (11.7m)`**，**0 failed / 0 skipped / 0 flaky**，进程退出码 **0**（`FULL_E2E_EXIT=0`）
- 全仓 **22 个 spec 文件 / 349 条用例 100% passed**（含本卡新增 `stage4-gray-subpath.spec.ts` 2 条：离线 mock 全流程 + 真机灰度联调，编号 348/349，均 `ok`）

| # | spec 文件 | 用例数 | 结果 |
|---|---|---|---|
| 1 | `tests/e2e/smoke.spec.ts` | 1 | ✅ |
| 2 | `tests/e2e/stage1-real-backend.spec.ts` | 1 | ✅ |
| 3 | `tests/e2e/stage1-smoke.spec.ts` | 1 | ✅ |
| 4 | `tests/e2e/stage3/layer1-2-portal-and-system.spec.ts` | 25 | ✅ |
| 5 | `tests/e2e/stage3/layer1-2-portal-and-system-part2.spec.ts` | 22 | ✅ |
| 6 | `tests/e2e/stage3/layer1-2-portal-and-system-part3.spec.ts` | 7 | ✅ |
| 7 | `tests/e2e/stage3/layer3-business-ledgers.spec.ts` | 30 | ✅ |
| 8 | `tests/e2e/stage3/layer3-business-ledgers-part2.spec.ts` | 27 | ✅ |
| 9 | `tests/e2e/stage3/layer3-business-ledgers-part3.spec.ts` | 36 | ✅ |
| 10 | `tests/e2e/stage3/layer3-business-ledgers-part4.spec.ts` | 29 | ✅ |
| 11 | `tests/e2e/stage3/layer3-business-ledgers-part5.spec.ts` | 23 | ✅ |
| 12 | `tests/e2e/stage3/layer3-performance-v1.spec.ts` | 21 | ✅ |
| 13 | `tests/e2e/stage3/layer3-stat-and-performance.spec.ts` | 23 | ✅ |
| 14 | `tests/e2e/stage3/layer3-stat-and-performance-part2.spec.ts` | 26 | ✅ |
| 15 | `tests/e2e/stage3/layer3-stat-and-performance-part3.spec.ts` | 3 | ✅ |
| 16 | `tests/e2e/stage3/layer4-flow-forms.spec.ts` | 9 | ✅ |
| 17 | `tests/e2e/stage3/layer4-flow-forms-part2.spec.ts` | 16 | ✅ |
| 18 | `tests/e2e/stage3/layer4-flow-forms-part3.spec.ts` | 15 | ✅ |
| 19 | `tests/e2e/stage3/layer4-flow-forms-part4.spec.ts` | 22 | ✅ |
| 20 | `tests/e2e/stage3/layer4-flow-write-closure.spec.ts` | 8 | ✅ |
| 21 | `tests/e2e/stage3/layer4-flow-write-closure-part2.spec.ts` | 2 | ✅ |
| 22 | `tests/e2e/stage4-gray-subpath.spec.ts`（本卡新增） | 2 | ✅ |
| — | **合计** | **349** | **349 passed** |

## 六、全仓离线模式 E2E（`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`）

- 命令：`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`（纯环境变量离线开关，T-0055 口径：不读 `.env.local`、清空进程内凭据，真机用例按 D19 安全 skipped）
- Playwright 汇总行实录：`Running 349 tests using 1 worker` → **`3 passed` / `346 skipped` / 0 failed**（1.7m），进程退出码 **0**
- 3 条通过用例即全仓仅有的三个零后端依赖 mock 用例：`smoke.spec.ts`、`stage1-smoke.spec.ts`、`stage4-gray-subpath.spec.ts` 离线 mock 全流程（含 `/next/` 静态托管、D8 信封、D15 登出断言）
- 灰度规格真机联调用例（`stage4-gray-subpath.spec.ts:371`）按设计安全 skipped，与 D19「未配凭据严禁伪造测试结果」一致

## 七、`pnpm verify` 六段机器门禁（D18）

在任务 worktree（`D:\hf-project\oa-worktrees\oa-web-T-0061`，分支 `feat/T-0061-stage4-gray-next-and-full-regression`）对**最终代码**亲自实跑 `pnpm verify`（`pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:colors && pnpm test:unit && pnpm build`），整体退出码 **0**，六段逐段证据：

| # | 阶段 | 退出码 | 关键输出（实录） |
|---|---|---|---|
| 1 | `pnpm typecheck`（vue-tsc -b） | 0 | 无错误无告警 |
| 2 | `pnpm lint`（eslint .） | 0 | `✖ 25 problems (0 errors, 25 warnings)`；25 条 warning 均为 `main` 既有文件遗留（`vue/no-v-html` ×6、`vue/require-default-prop` ×2、`vue/one-component-per-file` ×17），本卡 4 个新文件零 warning |
| 3 | `pnpm format:check`（prettier --check .） | 0 | `All matched files use Prettier code style!` |
| 4 | `pnpm check:colors` | 0 | `[check:colors] 通过：未在 src/ 中发现硬编码色值或未定义 CSS 变量引用（共扫描 1392 个文件）。` |
| 5 | `pnpm test:unit`（vitest run） | 0 | `Test Files 264 passed (264)`／`Tests 5105 passed (5105)`／`Duration 169.56s` |
| 6 | `pnpm build`（vue-tsc -b && vite build） | 0 | `✓ built in 43.01s`；仅既有 chunk >500 kB 体积建议告警（非错误） |

> 附注：验证初期曾由并行辅助会话在与本分支**逐字节一致**（4 文件 SHA256 比对相同）的代码副本上预跑同一六段，结果同为 6/6 exit 0（单测 5105/5105），与本次任务 worktree 亲跑结论一致。

## 八、Nginx `/next/` 同域灰度与一键回退参考配置（供阶段 5 部署）

> 以下为参考片段，**不含任何生产 IP、域名与敏感信息**；`<后端地址>` 由 Owner 按实际环境替换。
> 灰度路径 `/next/`（D12）；旧版入口保持不变，随时可回退。

```nginx
# ============ 阶段 5 灰度参考配置（/next/ 新前端 + /oa/ 反代）============
# 1) 灰度子路径：/next/ 挂载新前端 dist/ 生产包（pnpm build:gray 产物）
#    注意 alias 与 try_files 的同名惯用坑：alias 目录下 try_files 需以 /next/index.html
#    作为最后回退项（与本地 scripts/preview-gray-next.mjs 口径一致，已经 E2E 实证）。
location /next/ {
    alias /data/oa-web/dist/;                 # TODO(Owner)：替换为实际部署目录
    try_files $uri $uri/ /next/index.html;    # SPA 回退（hash 路由，深链不 404）
}

# /next（无斜杠）规范化跳转，避免相对路径解析错误
location = /next {
    return 302 /next/;
}

# 2) 同域 /oa/ 反向代理至后端（路径不做重写，与 Vite 代理口径一致）
location /oa/ {
    proxy_pass http://<后端地址>/oa/;         # TODO(Owner)：替换为实际后端（内网地址）
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_http_version 1.1;
    proxy_read_timeout 120s;
}

# 3) 静态资源缓存：/next/assets/ 内容哈希文件名，可长缓存；index.html 不缓存
location /next/assets/ {
    alias /data/oa-web/dist/assets/;          # TODO(Owner)：替换为实际部署目录
    expires 30d;
    add_header Cache-Control "public, immutable";
}
location = /next/index.html {
    alias /data/oa-web/dist/index.html;       # TODO(Owner)：替换为实际部署目录
    expires -1;
    add_header Cache-Control "no-store";
}

# ============ 一键回退（D12：旧版保留至少一个完整月度业务周期）============
# 灰度期无需改动旧版 location；回退只需两步（不动旧前端文件）：
#   a. 将上面 location /next/ 段整体注释或删除（或临时 return 302 /; 指回旧版入口）；
#   b. nginx -t && nginx -s reload；
# 用户收藏的 /next/ 深链将随配置移除而回落旧域入口，登录态经同域
# _SW_PRODUCTION_ 前缀保持兼容（D8），无感知完成回退。
```

## 九、上线就绪结论与遗留事项

### 9.1 上线就绪结论（对照总纲 §7 阶段 4 完成标准）

| 阶段 4 完成标准 | 实测结论 |
|---|---|
| 全量回归测试、生产构建与子路径（`/next/`）部署演练 | ✅ `/next/` 生产包构建成功（805 文件 / 7,725,848 B）；同域托管形态（静态 + SPA 回退 + `/oa/` 反代）经双模态 E2E 实证 |
| 全量单测与 E2E 回归通过 | ✅ 单测 5105/5105；真机 E2E **22 spec / 349 例 100% passed（0 failed / 0 skipped / 0 flaky）**；离线模式 exit 0；`pnpm verify` 六段 exit 0 |
| Owner 确认具备灰度发布条件 | ✅ Owner 已于 2026-11-17 确认具备灰度发布条件，阶段 4 正式验收收官，进入阶段 5 |

**结论：T-0061 验收条件全部达成，新前端具备按 `D12` 同域 `/next/` 灰度发布的条件**（Nginx 参考配置见第八节，占位符由 Owner 按实际环境替换）。

### 9.2 遗留与如实记录事项

1. **本机模拟边界**：本地以 `scripts/preview-gray-next.mjs`（Node 内置模块）模拟 Nginx `alias + try_files + 反代` 行为并全量 E2E 实证；真实 Nginx 尚未部署，第八节配置为参考草案（不含生产 IP/敏感信息），阶段 5 由 Owner 落地时按实际环境替换占位符。
2. **chunk 体积告警**：`index/style/OaChart` 三个 chunk >500 kB（gzip 后 213～281 kB），为 `main` 既有构建特征，非本卡引入、非门禁项，本次不改 chunk 策略，如实记录供后续优化评估。
3. **真机联调用例覆盖面**：灰度真机用例按任务卡覆盖 `/next/#/index/mfindex`（真实菜单 + 待办）、`/next/#/flow/new`、`/next/#/system/user` 及子路径整页刷新恢复；全量 349 例回归已覆盖全部 22 个 spec 的真实路由挂载与写库闭环。
4. **隔离栈调度中断记录**：回归期间本机隔离验收栈两次因会话调度中断而停止，分别于 16:33:14 与 18:04:05 重新启动成功（`HTTP后端=200 HTTP前端=200`，`stack-control.log` 实录）；最终全量回归数据以 18:05 启动的完整一轮为准，两次中断前的部分进度均已作废重跑，未采用任何中途数据。
5. **`dist/` 状态**：`pnpm verify` 的 `pnpm build` 为常规 `base:/` 构建（`dist/` 已被 `.gitignore` 忽略，不入库）；灰度产物可由 `pnpm build:gray` 随时重建，本节 1.2 的体积分布即为灰度产物实测。
6. **主工作区现场保留**：主工作区 `D:\hf-project\oa\oa-web` 存在 1 个与本任务无关的既有未跟踪文件 `daily-report-20261116.txt`，按红线原样保留、未清理、未提交，特此上报。
7. **旧系统疑似问题**：本卡未发现新的旧前端疑似问题（`LI-001`～`LI-139` 既有登记项无新增）；无。
