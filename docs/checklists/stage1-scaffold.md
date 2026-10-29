# 任务核对表 T-0001：工程脚手架、质量门禁（`pnpm verify`）与视觉令牌基座

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0001` |
| **所属阶段** | 阶段 1：工程基座与外壳（第 1 卡 / 共 3 卡） |
| **任务分支** | `feat/T-0001-scaffold-and-tokens` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0001` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（已通过只读命令 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实） |
| **执行日期** | 2026-10-29 |
| **执行状态** | 审查退回缺陷已全部修复，全门禁验证全绿通过，重新提交审查 |

---

## 二、工程根配置与环境核对

- [x] **package.json 规范与依赖控制**
  - [x] `engines` 锁定 Node `>=22`、pnpm `>=10`
  - [x] `packageManager` 锁定本机当前版本 `"pnpm@10.32.1"`
  - [x] 6 个核心运行时依赖全部精确锁定版本（去除 `^`，与 `pnpm-lock.yaml` 完全一致）：
    - `vue`: `3.5.44`
    - `vue-router`: `4.6.4`
    - `pinia`: `2.3.1`
    - `element-plus`: `2.14.7`
    - `@element-plus/icons-vue`: `2.3.2`
    - `axios`: `1.21.0`（锁定 D6.6 决策版本）
  - [x] 未引入禁令依赖：`xlsx`、`ag-grid*`、`gojs`、`vform3-builds`、`quill`、`html2canvas`、`jquery`、`bootstrap*`
  - [x] 暂不提前安装依赖：`@logicflow/*`、`@wangeditor/*`、`echarts`（留待后续阶段任务卡引入）
  - [x] `pnpm-lock.yaml` 成功生成并锁定版本
- [x] **多平台与换行配置**
  - [x] `.nvmrc` 配置为 `22`
  - [x] `.editorconfig` 统一配置 UTF-8、2 空格缩进与 LF 换行
  - [x] `.gitattributes` 配置 `* text=auto eol=lf` 及二进制资产规则，避免 Windows `core.autocrlf=true` 导致检出 CRLF
  - [x] `.gitignore` 包含 `node_modules/`、`dist/`、`coverage/`、`playwright-report/`、`test-results/`、`.env.local` 等本地与构建文件
  - [x] `.prettierrc.json` 与 `.prettierignore` 统一工程代码格式化
- [x] **入口与构建配置**
  - [x] `index.html`：`<html lang="zh-CN">`，标题 `宏发路桥 · 协同办公平台`，设置 `viewport-fit=cover` 与品牌 SVG 图标
  - [x] `vite.config.ts`：开发端口 `5174`（避开 `5173`，D9），`base` 读取 `VITE_PUBLIC_BASE || '/'`（D12），代理 `/oa` 至 `VITE_API_PROXY_TARGET || 'http://127.0.0.1:4890'`（changeOrigin: true，无重写，D19）
  - [x] `vitest.config.ts`：配置 jsdom 环境与 `@` 别名解析，包含 `tests/unit/**/*.{test,spec}.ts`
  - [x] `playwright.config.ts`：配置本地 `channel: 'msedge'`，未下载大型无头浏览器，`verify` 不耦合后端启动
  - [x] `tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json`：全部开启 `"strict": true`，配置别名 `"@/*": ["src/*"]`
  - [x] `.env.example` / `.env.development` / `.env.production`：统一配置灰度与联调端口
  - [x] `.github/workflows/ci.yml`：配置 GitHub Actions 工作流（Node 22 + pnpm 10 执行 `--frozen-lockfile` 与 `pnpm verify`）

---

## 三、源码目录骨架与规范结构核对

- [x] **核心代码骨架（严格对齐 AGENTS.md §5）**
  - [x] `src/main.ts`：显式在 `index.scss` 之前导入 `element-plus/theme-chalk/base.css`，加固样式层级
  - [x] `src/App.vue`：使用 `<el-config-provider :locale="zhCn">` 提供中文语言上下文（由 unplugin 自动按需解析，无手动全量导入）
  - [x] `src/env.d.ts`：提供 Vite 环境变量与 Vue 单文件组件严格类型支持
  - [x] `src/app/router.ts`：Vue Router 4 hash 模式（`createWebHashHistory`），未开启 `sensitive` 与 `strict`（LI-043 / D15 大小写兼容）
  - [x] `src/app/plugins.ts`：仅注册 Pinia，导出 `zhCn`，彻底移除全量 `ElementPlus` 注册与 `app.use(ElementPlus)`，按需引入真实生效（构建首包仅 `117.81 kB`，无超大 chunk 告警）
  - [x] `src/app/views/UnderConstructionView.vue`：统一样式的“功能模块建设中”占位卡片页，完整展示当前路由路径与返回首页入口，严禁外部跳转
- [x] **标准预留空目录说明文件**
  - [x] `src/layouts/index.ts`（外壳布局层说明）
  - [x] `src/api/index.ts`（接口函数层说明）
  - [x] `src/core/index.ts`（底层核心机制说明）
  - [x] `src/core/http/index.ts`（HTTP 封装收口点说明，供 D18 导入白名单识别）
  - [x] `src/components/index.ts`（通用业务组件说明）
  - [x] `src/flow/index.ts`（流程公共框架说明）
  - [x] `src/modules/index.ts`（业务模块说明）
  - [x] `src/stores/index.ts`（Pinia 状态管理说明）
- [x] **类型定义**
  - [x] `src/types/api.ts`：
    - 定义 `ApiResult<T>`（`code: number; msg?: string; message?: string; data: T`）
    - 定义 `PageResult<T>` 严格对齐后端真实 PageHelper 契约（`com.github.pagehelper.PageInfo<T>` 与 `MyPageHelp<T>`，字段包含 `list`, `total`, `pageSize`, `pages`, `pageNum?`, `pageNo?`，无 `records`/`current` 杂质）
  - [x] `src/types/api/oa-api.ts`：Swagger 自动生成只读占位文件，带只读声明注释

---

## 四、视觉基准设计令牌与 Element Plus 主题覆盖核对

- [x] **设计令牌核心值（对照 visual-baseline/controller-prototype/styles.css）**
  - [x] 主操作蓝：`#176be5`（悬停 `#0e59cb`，浅底 `#edf4ff`）
  - [x] 深蓝导航：`#19283d`
  - [x] 页面浅灰底：`#f4f7fb`
  - [x] 卡片白底：`#ffffff`
  - [x] 边框线：`#e1e7ef`
  - [x] 正文字色：`#233246`（核对样板 `styles.css:25` 最终生效值覆盖原 `#26364c`）
  - [x] 次要文字：`#697b90`
  - [x] 语义色：成功 `#168a71`、危险 `#c04b4b`
  - [x] 尺寸：侧栏宽 `216px`、顶栏高 `60px`
  - [x] 圆角：普通卡片圆角 `8px`、弹窗圆角 `12px`
  - [x] 派生令牌：水印层级 `--z-watermark: 9000`（按 LI-007 新设，高于 Element Plus 弹层默认起始层级 2000，且 `pointer-events: none`）
  - [x] 字体栈：`"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Segoe UI", sans-serif`
  - [x] 字号：桌面基础字号 `15px`（小号 `14px`），窄屏（`<=540px`）表单输入字号 `16px`
- [x] **Element Plus 主题与样式覆盖**
  - [x] `src/styles/tokens.scss`：集中定义所有基础色、色阶、尺寸与字体令牌（所有十六进制值均收口于此，作为全工程唯一色值定义源）
  - [x] `src/styles/element-theme.scss`：
    - 使用 `:root:root` 双重伪类加固特异度，避免后续异步引入 base.css 时被同级 `:root` 回退覆盖
    - 补齐 `--el-color-error*` 到 `var(--red*)` 的全套映射（解决表单校验错误色回退隐患）
    - 在 `.el-dialog` 与 `.el-message-box` 上显式覆盖 `--el-dialog-border-radius: var(--radius-dialog) !important` 及 `border-radius: var(--radius-dialog) !important`，确保弹窗圆角 `12px` 真实生效
    - 全量通过 `var(--...)` 映射，代码内零硬编码色值
  - [x] `src/styles/print.scss`：打印样式令牌，隐藏 `.no-print`、导航与顶部栏，重置白底边距
  - [x] `src/styles/index.scss`：统一装配并注入 `prefers-reduced-motion: reduce` 无障碍降级

---

## 五、D18 机器门禁与门禁反例单测核对

- [x] **机器门禁规则落地（`pnpm verify`）**
  - [x] 门禁 1（硬编码颜色拦截）：`pnpm check:colors` 扫描 `src/**/*.{vue,ts,scss,css}`：
    - 精确豁免单一规范化相对路径 `src/styles/tokens.scss`，严禁业务子目录同名文件绕过
    - 准确剥离 `//` 注释，保留 `http://`、`https://`、`ftp://` 等合法 URL，解决同行含 `https://` 色值被吞漏检问题
    - 函数色值采用大小写不敏感匹配 `/gi`，全面覆盖 `RGB()` / `RGBA()` / `HSL()` / `HSLA()`
  - [x] 门禁 2（禁止页面直调 axios）：ESLint `no-restricted-imports` 拦截任何在 `src/core/http/**` 之外直接导入 `axios` 的行为
  - [x] 门禁 2（禁止组件直调 @/core/http）：ESLint `no-restricted-imports` 拦截任何在 `src/api/**` 与 `src/core/**` 之外直接导入 `@/core/http` 的行为
  - [x] 门禁 3（单文件 400 行上限）：ESLint `max-lines` 设置 `max: 400`（跳过空行与注释，排除 `src/types/api/oa-api.ts`）
  - [x] 门禁 4（严禁行内关闭门禁）：引入 `@eslint-community/eslint-plugin-eslint-comments`，以 `no-restricted-disable` 禁止行内使用注释关闭 `no-restricted-imports` 与 `max-lines`；配置 `reportUnusedDisableDirectives: 'error'`
- [x] **门禁反例单元测试（`tests/unit/gates.spec.ts` 11/11 通过）**
  - [x] 反例 1：`check:colors` 检测到 `#176be5`、`#fff`、`rgba(...)`、`hsl(...)` 违规报告
  - [x] 反例 2（新）：同行包含 `https://` URL 的代码行中硬编码色值被准确拦截（通过）
  - [x] 反例 3（新）：大写 `RGB()` / `RGBA()` / `HSL()` / `HSLA()` 函数色值被准确拦截（通过）
  - [x] 反例 4（新）：调用 scanProject 实测仅精确豁免 src/styles/tokens.scss，业务子目录同名文件（如 src/modules/sub/tokens.scss）不被豁免并准确拦截（通过）
  - [x] 正例 1：`check:colors` 对 `#/notLoginOnlineFilePreview/Index`、`#/index/mfindex`、`#app`、尾随注释内文字放行（通过）
  - [x] 反例 5：模块内导入 `axios` 触发 `no-restricted-imports`（通过）
  - [x] 反例 6：组件内导入 `@/core/http` 触发 `no-restricted-imports`（通过）
  - [x] 正例 2：`src/core/http` 导入 `axios` 与 `src/api` 导入 `@/core/http` 合法放行（通过）
  - [x] 反例 7：超过 400 行文件触发 `max-lines`（通过）
  - [x] 正例 3：自动生成的 `src/types/api/oa-api.ts` 豁免 400 行检查（通过）
  - [x] 反例 8：尝试通过 `eslint-disable` 关闭 `max-lines` 或 `no-restricted-imports` 被拦截（通过）

---

## 六、验证命令执行结果

| 命令 | 预期 | 实际结果 | 状态 |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | CI 锁文件依赖一致性安装 | Lockfile is up to date, 退出码 0 | 通过 |
| `pnpm typecheck` | TypeScript 静态类型检查通过 | `vue-tsc --noEmit` 耗时 ~2s，0 error | 通过 |
| `pnpm lint` | ESLint 规则检查通过 | 扫描全工程，0 error 0 warning | 通过 |
| `pnpm format:check` | Prettier 代码格式检查通过 | All matched files use Prettier code style! | 通过 |
| `pnpm check:colors` | 源码无硬编码色值 | 扫描 21 个文件，0 违规，全部收口于 tokens.scss | 通过 |
| `pnpm test:unit` | Vitest 单元测试全绿 | 2 个测试套件，14 个用例全部通过（含 11 项门禁正反例与真实 appRouter.resolve 解析） | 通过 |
| `pnpm build` | Vite 生产打包通过 | 构建产物生成至 dist/，首包仅 `117.81 kB`，无超大 chunk 告警，构建耗时 ~5s | 通过 |
| **`pnpm verify`** | **总质量门禁单命令执行** | **依次串行跑通上述全部 6 项门禁，退出码 0** | **通过** |
| `pnpm api:gen` | Swagger 类型生成脚本执行 | 无本地快照时友好提示并安全 exit 0 | 通过 |
| `VITE_PUBLIC_BASE=/next/ pnpm build` | 灰度子路径资源打包验证 | 产物 index.html 资源前缀为 `/next/assets/...` | 通过 |

---

## 七、未验证与后续说明

1. 本卡仅交付工程骨架与基座能力，不包含登录页面与业务外壳界面（由 `T-0003` 交付）。
2. 本卡仅确保 Playwright 配置合法与语法正常，冒烟用例将在 `T-0003` 页面就绪后联跑。
3. 本机联调环境（`127.0.0.1:4890/oa`）待 Owner 在 `T-0003` 开工前启动与补充测试账号。
