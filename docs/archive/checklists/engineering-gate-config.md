# T-0042 工程门禁与工具态配置修复 核对表

> 任务卡：`docs/tasks/T-0042.md`（公共层配置卡，先行合并）。
> 执行分支：`feat/T-0042-gate-config`；worktree：`D:\hf-project\oa-worktrees\oa-web-T-0042`。
> 本卡为工程配置卡，无旧前端页面迁移对照；开工时旧前端 `master` HEAD 仅留痕：
> `76d3468578c79a71bf2c14c58f364049fc76109a`。
> 前置基准：主仓 `main` HEAD `a0f5ed3c496ea52db39aa2e315d70da73a8c1c9d`（业务前置 `41b93bc` + 两个 docs commit）。

## 一、改动范围核对（仅 5 个配置文件）

| # | 文件 | 任务卡要求 | 实际改动 | 结论 |
|---|---|---|---|---|
| 1 | `.gitignore` | 追加忽略 `.zcode/` | 末尾新增注释 + `.zcode/`（:27-28） | [x] |
| 2 | `.prettierignore` | 追加 `.zcode/` | 末尾新增注释 + `.zcode/`（:9-10） | [x] |
| 3 | `eslint.config.mjs` | 全局 `ignores` 追加 `.zcode/**` | `ignores` 数组末项后新增 `.zcode/**`（:17-18） | [x] |
| 4 | `package.json` | `typecheck` 改为与 `build` 同口径 | `"typecheck": "vue-tsc -b"`（:21） | [x] |
| 5 | `vitest.config.ts` | 按证据设 `testTimeout`（必要时 `hookTimeout`） | `testTimeout: 30000`、`hookTimeout: 30000`（:31-38） | [x] |

**范围红线自核**：未改任何 `src/`、`tests/` 业务代码与单测断言（`src/stores/index.ts` 的类型探针已还原，
`git diff` 零残留）；未动 `max-lines`(400)、`no-restricted-imports`、`check:colors`；未扩大业务代码排除清单
（唯一新增排除项为 `.zcode/` 工具态目录）；未动 `build`/`verify` 步骤组成；未引入新依赖。

## 二、修复 ①：`.zcode/` 工具态目录纳入三处忽略

**背景**（`docs/legacy-issues.md` 工程卡待办第 2 项）：`.zcode/` 为 Agent 工具运行时状态目录，
不在 `.gitignore`/`.prettierignore`/ESLint `ignores` 覆盖内，主仓全量 `pnpm lint`/`pnpm format:check`
被其内部脚本报错污染（`src/`/`tests/` 业务代码零错误）。

**探针法验证全过程**（worktree 内自建，验证后已移除）：

1. 放置两个含故意问题的探针文件：
   - `.zcode/probe-format.ts`：`var` 声明、`debugger`、错位缩进（Prettier 与 ESLint 双违规）
   - `.zcode/probe-syntax.ts`：语法解析错误（`export function broken( { {`）
2. **反证（未忽略时必然报错）**：
   - `pnpm exec eslint .zcode --no-ignore` → exit 1，3 problems (3 errors)：`no-var`、`no-debugger`、
     `Parsing error: ':' expected`
   - `pnpm exec prettier --check ".zcode/**/*" --ignore-path <空文件>` → exit 2，格式警告 + 语法错误
3. **正证（忽略后不污染）**：
   - `pnpm lint` → exit 0（仅存量 19 条 warning，与 `.zcode/` 无关）
   - `pnpm format:check` → exit 0（All matched files use Prettier code style!）
   - `git status --porcelain` 不再出现 `.zcode/`；`git check-ignore -v .zcode/probe-format.ts`
     → `.gitignore:28:.zcode/`
4. 移除两个探针文件；`git status` 仅剩 5 个配置文件的预期改动。

## 三、修复 ②：`typecheck` 假绿灯（solution-style tsconfig 空转）

**根因**：根 `tsconfig.json` 为 solution-style（`files: []` + `references` 指向 `tsconfig.app.json`/
`tsconfig.node.json`）。`vue-tsc --noEmit` 只加载根配置、不构建 references，因此**不检查任何文件**，
恒 exit 0；真实类型门禁此前只在 `build` 的 `vue-tsc -b` 中生效（`package.json:19`）。

**探针法验证全过程**：

1. 在 `src/stores/index.ts` 临时注入真实类型错误：`const __t0042TypeProbe: number = 'probe'`
2. **旧口径假绿灯复现**：`pnpm exec vue-tsc --noEmit` → exit 0、零输出（确实空转）
3. **新口径真实报红**：`pnpm typecheck`（= `vue-tsc -b`）→ exit 2，
   `src/stores/index.ts(9,7): error TS2322: Type 'string' is not assignable to type 'number'.`
4. 移除探针后 `pnpm typecheck` → exit 0，恢复绿。

## 四、修复 ③：vitest 超时配置（按证据，非盲目调高）

### 4.1 定位证据

- **全量基线（本机 22 逻辑核，未限核）**：`pnpm test:unit` → 219 文件 / 4192 用例全过，
  总时长 91.31s；逐用例计时（`--reporter=verbose`）显示**最慢用例 6561ms**：
  `performance-v1/setting/settingViews.spec.ts > 管理员分支：默认筛选调 pageList…`——
  已超默认 `testTimeout` 5000ms 而仅因并发调度错峰未触发。
- **高负载复现（把整个进程树限制到 2 个逻辑核，模拟 21 个 fork 争抢）**：
  - 全量 `vitest run` → **219 文件 / 4192 用例仍全过，exit 0**，总时长 829.79s（约为基线 9.1 倍），
    最慢用例 2022ms（`core/lodop.spec.ts`）；
  - 半数核（11 核）→ 全过，总时长 159.86s，最慢用例 3285ms（`gates.spec.ts`，该用例自身带 60s 兜底超时）。
  - 说明：当前用例集内**没有任何真实缺陷导致的超时**；抖动来自 CPU 争抢下的挂载/编译耗时。
- **历史佐证**（非本卡复现，仅作背景）：`docs/checklists/management.md:197` 记录 T-0031 首轮全量跑时
  `administrator-views.spec.ts` 1 例因机器负载 5000ms 超时、单独复跑通过；T-0037 移交
  `info-views.spec.ts` 高负载偶发超时（`docs/legacy-issues.md:291`）。二者与本次「最慢 6.5s」
  的实测互相印证：**默认 5s 对 Element Plus 视图挂载类用例余量不足**。
- **为何不隔离 `info-views.spec.ts`**：该 spec 的耗时是「9 个视图 × ElementPlus 全量插件 + jsdom」
  的正常挂载成本，无死锁/未决 Promise 迹象（限核全量跑零失败）；按配置手段隔离（拆 include/exclude）
  会改变测试发现语义且不改断言，收益低于统一放宽超时，故采用统一 `testTimeout`/`hookTimeout`。

### 4.2 采取配置与理由

| 项 | 原值（vitest 默认） | 新值 | 理由 |
|---|---|---|---|
| `testTimeout` | 5000 | 30000 | 实测最慢用例 6561ms（基线）/ 3285ms（11 核）；取 30s ≈ 最慢实测的 4.6 倍，覆盖 CI/本机并发抖动，同时真实死锁仍会在 30s 处失败而非被无限掩盖 |
| `hookTimeout` | 10000 | 30000 | `info-views.spec.ts` 等 spec 的 `beforeAll`/`beforeEach` 需装载多个重视图与 ElementPlus 插件，负载下可能超过 10s；与 `testTimeout` 取同量级避免 hook 先超时 |

**不掩盖缺陷的边界**：超时只放宽、未禁用（非 `0`）；所有业务断言零改动；若未来出现真实缺陷，
表现为 30s 后的超时失败，方向与 5s 一致，仅晚暴露。

## 五、验证命令实跑记录（worktree 内，退出码全 0）

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm install` | 0 | Done in 10.9s（Lockfile is up to date，未改动依赖） |
| `pnpm verify` | 0 | 六步全绿（见下） |
| `pnpm typecheck` | 0 | `vue-tsc -b` 无输出即通过；探针注入时 exit 2 并报 TS2322 |
| `pnpm lint` | 0 | 19 problems (0 errors, 19 warnings)，均为存量 `vue/one-component-per-file` |
| `pnpm format:check` | 0 | All matched files use Prettier code style! |
| `pnpm test:unit` | 0 | Test Files 219 passed / Tests 4192 passed |
| `pnpm build` | 0 | 随 `verify` 一并通过 |

`pnpm verify` 明细（含 build）：typecheck → lint → format:check → check:colors（通过，未在 `src/` 中
发现硬编码色值）→ test:unit（219/4192）→ build，全绿。

## 六、新发现疑似问题上报

- **疑似问题 1（本卡范围内已处理，留痕）**：`vitest.config.ts` 原无 `testTimeout`/`hookTimeout`，
  默认 5s/10s 对 Element Plus 视图挂载类用例余量不足（实测最慢 6561ms）。已在卡内按证据放宽至 30s。
- **疑似问题 2（不在本卡范围，建议流程知会）**：主仓 `node_modules` 滞后于 `package.json` 时门禁会
  误报（任务卡 E⑤，仅流程提示，未改码）。
- **其他**：无（未发现新的旧系统/新仓代码缺陷；`.zcode/` 污染与 typecheck 空转为已知工程缺陷，本卡已修复）。

## 七、遗留与未验证说明

- 未连真实后端（D19）：全部单测使用 mock/fixture，`pnpm verify` 不依赖后端；E2E（`pnpm test:e2e`）
  不在本卡验证命令清单内，未实跑。
- 限核复现使用进程亲和性模拟 CPU 争抢（`ProcessorAffinity`），非真实多 Agent 并发；结论为
  「无真实缺陷超时，仅调度抖动」，与历史记录一致。
- 探针文件（`.zcode/probe-format.ts`、`.zcode/probe-syntax.ts`）与 `src/stores/index.ts` 类型探针
  均已在提交前移除，`git status` 干净（仅 5 个配置文件 + 本核对表）。
