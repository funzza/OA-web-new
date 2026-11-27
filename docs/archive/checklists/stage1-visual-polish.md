# 任务核对表 T-0005：外壳与首页视觉打磨（对齐视觉基准）及 LI-053 菜单兜底

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0005` |
| **任务分支** | `feat/T-0005-visual-polish` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0005` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工时 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核，与任务卡一致） |
| **视觉依据** | `docs/visual-baseline/controller-prototype/styles.css`（行号见各条）及 `screenshots/home-desktop-1440x900.jpg` |

说明：本卡只改视觉，不改路由、守卫、接口路径与参数、权限、存储键、轮询、选岗与切岗逻辑。

**截图说明（如实）**：本机非生产后端 `http://127.0.0.1:4890/oa` 在线，`docs/visual-baseline/stage1-polish/` 下 5 张截图由 Playwright 经 Vite 代理 `/oa` 直连本机真实非生产后端渲染截取并覆盖闭环（严守只读不写后端；登录页截图输入框留空、不含账号密码；首页展示真实菜单树与真实用户水印）。

---

## 二、主控对照结论 6 项（任务卡 §3）

- [x] **1. 水印过密过显**（决策 D23）
  - 改法：`src/core/watermark/index.ts` 支持 `container` 与 `stickyTop`；`AppShell.vue` 把水印挂到新增的 `.content-area`，侧栏与顶栏不铺。单元格由 `240×120`（旧前端 `waterMark.js:15-23` 为 230×100）加大到 `380×210`；颜色令牌 `--watermark-color` 由 `rgba(200,200,200,0.15)` 调淡为 `rgba(150,160,175,0.1)`。
  - 不回退项：文字仍为用户名；`pointer-events:none`、`z-index:var(--z-watermark)`（LI-007）；单例幂等、`addEventListener('resize')`（LI-006）；空文本静默卸载（LI-008）；`MutationObserver` 防篡改，容器模式下误删后恢复到容器内（单测覆盖）。
  - 单测：`tests/unit/core/watermark.spec.ts` 13 项（原 7 项 + 新增 6 项）。
  - 实测（DOM 探针）：1440 宽水印父节点为 `content-area`，`left=216`（等于侧栏右边界）、`top=60`（等于顶栏高度）；820、390 宽 `top=56`（平板/手机顶栏 56px）。
- [x] **2. 侧栏粗糙**
  - 菜单行：`min-height:44px`、圆角 `6px`、左右留 `12px`、行距 `2px`（样板 `styles.css:8,33`）；选中态为圆角蓝色块（`--blue` + `--nav-active-shadow`）。
  - 子菜单：左侧 `1px` 细线缩进，悬停/选中线变亮蓝（样板 `styles.css:8,34`），`13px/36px` 行高。
  - 分组小标题：“工作空间”（样板 `styles.css:32`）。样板第二组“流程管理”是静态示意，后端菜单树无分组概念，故只放一个固定分组标题，不虚构分组。
  - 图标：新增 `src/layouts/composables/menuIcon.ts`，按一级菜单名称关键字映射 `@element-plus/icons-vue`，未命中用统一默认图标 `Menu`；**不渲染后端 `menuIcon` 旧 CoreUI 类名**；二、三级菜单不显示图标（`SidebarMenuNode` 以 `depth===0` 判定）。单测 `tests/unit/layouts/menu-icon.spec.ts`。
  - 文件拆分：菜单样式拆到 `src/layouts/components/sidebar-menu.scss`，`AppSidebar.vue` 保持在 400 行门禁内。
- [x] **3. 品牌标识为占位**
  - 新增 `src/components/BrandMark.vue`：有企业 Logo 地址时显示图片，`@error` 或无地址回退样板斜体红字 `HF`（样板 `styles.css:8 .brand-letter`）。
  - Logo 来源 `userInfo.logoId`（旧前端 `src/components/Header/Header.vue:69-70`；后端 `SmUserExtend.java:67`），经 `buildFileUrlById` 拼地址；`UserInfo` 类型补 `logoId`。
  - 侧栏品牌区高度 `77px`、名称 `21px`、副标 `协同办公平台`（样板 `styles.css:30`）。登录页同用此组件。
- [x] **4. 首页空态占位过大**
  - `HomeFlowCenterCard.vue` 去掉 `min-height:220px`，空态改紧凑单行：图标 + “当前暂无待办事宜/已办事宜” + 右侧“新建流程 →”按钮，点击 `router.push('/flow/new')`（样板 `index.html:83`，`styles.css:41`）。
  - 样板中的副文案“有新的待办时…”按样板最终样式（`styles.css:41 .flow-empty p{display:none}`）隐藏，故不渲染。
- [x] **5. 细节**
  - 卡片标题图标：新增 `HomeCardTitle.vue`，流程中心/信息栏目/通知/文件/日程/通讯录均带线性图标（`@element-plus/icons-vue`）。
  - 列表圆点：信息、通知、文件、流程任务由“1. 2.”编号改为 `4px` 圆点，悬停变蓝（样板 `styles.css:11`）。
  - 日期：新增 `formatMonthDay`，显示 `MM-DD`（样板 `styles.css:42`），单测 `tests/unit/modules/home/format-date.spec.ts`。
  - 快捷入口副标题：`<=1180px` 隐藏（实测 820 宽四列并排时副标题同样被截断，故断点比任务卡写的 760 更宽；样板在 `styles.css:39` 已默认隐藏副标题，此处仅宽屏保留）。
  - 横幅：去英文行 `HONGFA ROAD & BRIDGE`，文案“笃行实干 · 铺就通途 / 宏发路桥协同办公平台”（样板 `index.html:74`）；星期文字改为白色降透明，避免浅灰字落在深色遮罩上对比不足。
- [x] **6. 登录页偏素**
  - `LoginView.vue` 改双栏：左侧 `owner-road.jpg` 公路图 + 深蓝渐变遮罩（`--login-visual-overlay`）+ `HF` 字标与标题；右侧登录卡片。`<=960px` 收成顶部横幅，卡片在下。
  - 表单逻辑、校验、记住账号、选岗弹窗、跳转规则一律未改（`tests/unit/modules/auth/login-view.spec.ts` 7 项原样通过）。

---

## 三、LI-053 菜单 subMenus 兜底

- [x] `src/api/sys/auth.ts` 新增 `normalizeMenuNodes`，`getNavMenuApi` 返回前递归把非数组 `subMenus`（`""`、`null`、缺省）归一为 `[]`；类型仍为 `MenuNode[]`；请求路径 `GET /sm/menu/nav` 不变。对齐旧 `src/containers/Full.vue:29`（`item.subMenus = item.subMenus || []`）。
- [x] 单测 `tests/unit/api/nav-menu.spec.ts` 7 项：`""` / `null` / 正常数组三种情况、多层嵌套、不修改入参、`menus` 缺失。

---

## 四、令牌与门禁（D18）

- [x] 新增色值全部落在 `src/styles/tokens.scss`（`--nav-item-*`、`--nav-icon`、`--nav-brand-sub`、`--dot-color`、`--login-visual-overlay`、`--login-subtitle-text` 等）；`--nav-text`、`--nav-sub-text` 改为样板最终值 `#c3cede`、`#b1c1d6`（`styles.css:33-34`）。
- [x] `pnpm check:colors` 通过；零 `eslint-disable` / `@ts-ignore` / `@ts-expect-error`；页面未越层导入 `@/core/http`；单文件均 ≤ 400 行。
- [x] 新增 `--topbar-height` 在 `<=960px` 取 `56px`（样板 `styles.css:17`），供水印 sticky 偏移使用。
- [x] 动效：菜单与卡片过渡为 `0.16s`；全局 `prefers-reduced-motion` 规则（`src/styles/index.scss`）已覆盖。

---

## 五、E2E 选择器调整（只因 DOM 变化，未放宽断言）

- `tests/e2e/stage1-smoke.spec.ts`：横幅断言由“宏发路桥 · 协同办公平台 / 笃行实干 · 铺就通途”改为样板新文案“笃行实干 · 铺就通途 / 宏发路桥协同办公平台”，并新增“横幅不含 HONGFA ROAD”断言。其余选择器（`.brand-title`、`.app-sidebar`、`.sidebar-sub-menu`、`.sidebar-menu-item`、`.quick-access-grid`、`.flow-center-card`、`.information-grid`、`.file-card`、`.user-trigger`、`.danger-item`）未变。
