# Owner 决策记录（decisions）

> **用途**：记录 OA 网页前端重写项目的关键决策、选型结论与状态，供 Owner 拍板与后续阶段追溯。
> **历史总纲归档**：`docs/archive/plans/MASTER-PLAN.md`（v2.1，2026-10-29；项目已完成重写与收官加固，长期架构与运维权威文档见 `docs/README.md` 与 `docs/handbook/` 7 册活文档）。
>
> **记录规则**：
> - 每条决策必须可追溯：结论 + 依据（总纲章节 / 阶段 0 专题文档章节 / 小样实测证据）。
> - 状态取值：`已定`（Owner 已确认）/ `待 Owner 确认`（阶段 0 已给出建议结论，等拍板）/ `后续追加`。
> - Owner 拍板后，由主控把对应条目状态改为 `已定` 并补记拍板日期；不删除历史表述。
> - 编号只用一次、不回收：总纲既有编号 D1~D12；D6 拆分为 D6.1~D6.6；D11 拆出 D11.1~D11.2；新决策从 D13 起顺序追加。
>
> **本文档状态更新（2026-10-29）**：第三、四部分全部阶段 0 待决项及新增细则 D13~D17 已获 Owner 拍板确认，阶段 0 完成标准第 3 条「Owner 确认」正式达成。

---

## 一、总纲核心决策记录（摘录自 `docs/archive/plans/MASTER-PLAN.md` 第 1 节，v2.0）

| 日期 | 决策 |
|---|---|
| 2026-10-13 | **视觉基准**：采用已确认的静态样板，专业、简洁、美观、中文清晰；首页素材为公路图 |
| 2026-10-28 | **技术路线**：放弃在旧代码上改样式，改为新开仓库重写（Vue 3 + TypeScript + Vite + Element Plus + Pinia） |
| 2026-10-28 | **交付方式**：新仓独立开发，全部功能写完并通过验收后，再同域灰度发布；开发期间新旧前端互不依赖、不互相跳转、不修改旧前端 |
| 2026-10-28 | **与现有维护完全隔离**：重写工作在独立目录 `D:\hf-project\oa\oa-web` 进行，自带 `AGENTS.md` 轻量规则；不修改控制仓库的任何规则，不影响现有 OA 维护 |
| 2026-10-28 | **对齐策略（不做重度前期清点）**：不在开工前耗费精力做细枝末节的静态清点；改为「按模块即时对齐当前旧代码 + 主体写完后集中 diff 对齐增量更新」 |
| 2026-10-28 | **暂缓范围**：合同管理子系统（`localhost:5173` 相关对接与页面）正在改造中，本项目暂不处理，在台账中标「暂缓」 |

## 二、总纲决策总表 D1–D12（摘录自 `docs/archive/plans/MASTER-PLAN.md` 第 10 节，v2.0）

| 编号 | 事项 | 决策结论 | 状态 |
|---|---|---|---|
| D1 | 开发控制与隔离方式 | 在 `D:\hf-project\oa\oa-web` 独立建仓并配置专属 `AGENTS.md`，采用第 9 节轻量流程；**不修改控制仓库任何规则文件** | 已定 |
| D2 | 新仓库名称与路径 | GitHub：`funzza/oa-web`（待阶段 1 建远端）；本地：`D:\hf-project\oa\oa-web` | 已定 |
| D3 | 旧前端维护与对齐策略 | 旧前端不冻结、不做重度前期清点；开发时即时对齐最新源码，阶段 4 用 `git diff` 集中补齐增量改动 | 已定 |
| D4 | 测试环境预览版 | 阶段 2 试点验收后部署一次测试预览版 | 已定 |
| D5 | 语言规范 | 代码注释、提交信息、PR 与文档统一使用中文 | 已定 |
| D6 | 富文本/流程图/动态表单/打印/接口类型 | 在阶段 0 做最小验证后定型（拆分见第三部分 D6.1~D6.6） | 已定（Owner 确认，2026-10-29） |
| D7 | 浏览器支持范围 | Chrome / Edge 新版 + 360 极速模式，放弃 IE 与兼容模式 | 已定 |
| D8 | 灰度期登录态 | 同域共享 `localStorage`（若验证有碍则退回各自登录） | 已定 |
| D9 | 合同管理子系统 | 本项目暂缓处理，台账标「暂缓」（**2026-11-30 由 D27 修订：解禁 3 条在用合同流程表单**） | 已定（D27 修订） |
| D10 | 废弃页面范围 | 无路由引用的历史孤立文件（全部 22 个，见 D16）与 `/test` 演示页标「废弃」不迁移 | 已定（Owner 确认，2026-10-29） |
| D11 | 阶段 2 试点范围 | 请假流程（含 H5）+ 报销流程 `ReimburseApply` + 用户管理 `/system/user`（拆分见第四部分） | 已定（Owner 确认，2026-10-29） |
| D12 | 灰度路径与回退期 | 部署路径 `/next/`；先 5～10 人试用再切默认入口；旧版保留至少 1 个完整月度业务周期 | 已定 |

---

## 三、D6 拆分：阶段 0 技术选型尾项（已定，2026-10-29）

> D6 原文：「富文本/流程图/动态表单/打印/接口类型 —— 在阶段 0 做最小验证后定型（动态表单优先验证 VForm3，打印保留 C-Lodop 封装）」。
> 以下六项为阶段 0 四个专题小样实测 + 独立复核后的建议结论，已于 2026-10-29 获 Owner 确认定板。

### D6.1 富文本

- **建议**：编辑器选 **wangEditor 5**（`@wangeditor/editor@5.1.23` + `@wangeditor/editor-for-vue@5.1.12`）；**必须实现 quill 适配层**（加载：ql-* class → 内联样式；保存：内联样式 → ql-* class 回写，保证灰度期旧前端只读展示不丢格式）；只读展示页统一「纯展示 + quill 兼容 CSS」，顺带修复旧 `readonly` prop 失效问题（LI-034）。
- **备选**：Tiptap 3.32.0（需自行组装 text-style/缩进等 7+ 扩展，保存 HTML 有 `<li><p>` 等结构差异）。
- **依据**：`docs/archive/phase0/phase0-print-and-globals.md` 第二部分（5 个渲染点实测；直接加载两者都丢格式、适配后均 15/15 格式标记保留；行 diff wangEditor 96/102、Tiptap 97/102）。
- **验证状态**：已实测并复核。前端渲染 `v-html` 时配合 HTML 净化兜底（后端入库净化责任不变）。
- **状态**：**已定：wangEditor 5 + quill 适配层（Owner 确认，2026-10-29）**

### D6.2 流程图只读展示（审批页实例图 / 模板图查看）

- **建议**：**@logicflow/core@2.2.5**（Apache-2.0）只读模式（`isSilentMode` + 状态色 + fitView）；旧 `actInfos/moveInfos` → LogicFlow GraphData 用纯函数转换并配单测；释放态=白底+红虚线等配色按旧渲染注释实现（LI-028 已登记命名矛盾）。
- **备选**：AntV X6 3.1.8（MIT，已放弃）。
- **依据**：`docs/archive/phase0/phase0-flow-and-vform.md` 第二部分（14 个 Vitest 单测 + 5 张截图；去掉 GoJS 后体积 1.46MB → 412KB）。
- **验证状态**：已实测并复核。**视觉口径确认**：接受实例图与旧版的 5 项非语义视觉微差（节点、状态色、流转语义一致即可，不复刻旧 gif 图标）。
- **状态**：**已定：@logicflow/core@2.2.5 只读渲染，接受 5 项非语义视觉微差（Owner 确认，2026-10-29）**

### D6.3 流程模板设计器

- **建议**：与只读图**同一技术栈** @logicflow/core@2.2.5 + @logicflow/extension@2.3.1（阶段 3 安装验证）；与旧 GoJS `GraphLinksModel` 保存格式（五个 JSON 字符串字段）**双向转换已单测往返无损**；设计器能力**等价旧版**（节点+连线+tacheId 绑定+checkData 校验），连线条件/监听器继续不做（LI-029）。
- **备选**：X6（已放弃）。
- **依据**：`docs/archive/phase0/phase0-flow-and-vform.md` 2.1.5/2.3（保存格式结构、checkData 规则、LogicFlow 与 X6 对比实测）。
- **验证状态**：核心（保存格式双向转换）已实测并复核；设计器交互扩展在阶段 3 实施时验证。
- **状态**：**已定：LogicFlow 同一栈 + 等价旧能力，不引入商业图库 GoJS（Owner 确认，2026-10-29）**

### D6.4 动态表单（绩效 VForm 兼容）

- **建议**：**不使用 VForm3**（实测 vform3-builds@3.0.10 在 Vue 3.5 + Element Plus 下仅渲染 el-form 空壳与未解析 `<table-widget>`，0 个表单控件；npm 无官方 Vue3 版、第三方 fork 停更；旧 vendored bundle 无法重新打包，LI-045），**改用自研轻量渲染层**（下沉至 `src/flow/dynamic-form/`，吸收 POC 942 行原型并在生产化时补齐 Vitest 单测）。
- **绩效模板设计器路线**：采用**路线 A——自研轻量结构化设计器**（阶段 3 实施，详见 D13）。
- **依据**：`docs/archive/phase0/phase0-flow-and-vform.md` 第三部分（VForm3 挂载失败证据、9 张截图、DOM 统计、colspan/窄屏实测）。
- **验证状态**：原型已实测跑通；阶段 3 生产化时补齐自动化单测与旧 adapter 兼容测试。
- **状态**：**已定：自研轻量渲染层（`src/flow/dynamic-form/`）+ 绩效轻量结构化设计器（Owner 确认，2026-10-29）**

### D6.5 打印

- **建议**：流程表单在 `src/flow/` 框架动作栏统一走 **`window.print()` + `@media print`** 为主通道，保留轻量 C-Lodop 探测封装（`printWithFallback`）做可选双轨；**不移植旧 `PrintCore.js` 400 行 0 引用死代码坐标**；H5 端默认不展示打印按钮（详见 D14）。
- **事实修正（已写入总纲 v2.1）**：旧仓 Lodop 封装为零导入者死代码（LI-032），真实打印通道为 `winprint.doWinPrint` → `window.print()` + `@media print`（61 个 .vue 导入 / 59 处调用）。
- **依据**：`docs/archive/phase0/phase0-print-and-globals.md` 第一部分（tsc/vite build 通过；C-Lodop 探测结构化失败；window.print 兜底链路实测；打印样式表 CSSOM 翻转前后成对截图）。
- **状态**：**已定：框架统一 `window.print()` 为主 + C-Lodop 可选兜底，不迁 `PrintCore.js`（Owner 确认，2026-10-29）**

### D6.6 接口类型（Swagger 类型生成）与依赖瘦身

- **建议**：以「**源码 + 旧前端 + 手工补齐**为主、dev/test swagger 快照（`pnpm api:gen`）为辅」；工具链 `swagger2openapi@7.0.8` → `openapi-typescript@7.13.0` → `tsc`（typescript@5.9.3）+ `axios@1.21.0`；`src/api/` **按后端模块分层**；生成层 `src/types/api/oa-api.ts` 只读；`ApiResult<T>` 泛型装配手工类型；令牌严格走 `token` 头（**不是** Authorization，LI-001）；`showError`/`skipInterceptor`/`preserveResultError` 三开关原样承接。**不引入 `xlsx`（SheetJS）和 `ag-grid`**（Excel 全走后端接口，唯一 1 个 ag-grid 页改用 `el-table`）。
- **依据**：`docs/archive/phase0/phase0-api-and-types.md`（217 Controller/1281 方法扫描、注解覆盖率、Result 结构、鉴权与 anon 路径、上传下载方式、登录链 5 接口、小样流水线 exit=0 + 负向测试 exit=2）。
- **状态**：**已定：手工补齐为主 + 快照为辅，走 `token` 头，不引入 `xlsx`/`ag-grid`（Owner 确认，2026-10-29）**

---

## 四、D11 拆分：阶段 2 试点名单（已定，2026-10-29）

> 总纲 D11 已定三个试点：① 请假流程 `HolidayApply`（含 H5）；② 1 个超 1000 行的复杂流程表单；③ 1 个标准列表管理模块。

### D11.1 阶段 2 第二试点（复杂流程表单）

- **结论**：**ReimburseApply（报销流程，`src/views/flow/form/fin_reimbursement/ReimburseApply.vue`，2103 行）**——非暂缓流程表单行数之首、15 个 import 子组件，覆盖明细表格动态增删/模态选单/附件上传/审批动作栏/打印，对 `src/flow/` 框架压测面最广。
- **依据**：`docs/migration-ledger.md` 第 9 节。
- **状态**：**已定：ReimburseApply（Owner 确认，2026-10-29）**

### D11.2 阶段 2 第三试点（标准列表管理模块）

- **结论**：**用户管理 `/system/user`**（覆盖查询栏、部门树联动、分页表格、新增/编辑/角色分配弹窗与按钮权限控制，代表性最强）。
- **状态**：**已定：`/system/user`（Owner 确认，2026-10-29）**

---

## 五、后续决策追加记录

**汇总台账**：

| 编号 | 日期 | 事项 | 决策结论 | 状态 | 依据 |
|---|---|---|---|---|---|
| D13 | 2026-10-29 | 绩效模板设计器路线与渲染层归属 | 选路线 A（自研轻量结构化设计器，阶段 3 实施）；渲染层归属 `src/flow/dynamic-form/` | 已定 | `docs/archive/phase0/phase0-flow-and-vform.md` 第三部分 |
| D14 | 2026-10-29 | 打印细则与旧收据套打去留 | `src/flow/` 统一 `window.print()` + C-Lodop 可选探测；不迁 `PrintCore.js` 死代码；H5 默认隐藏打印按钮 | 已定 | `docs/archive/phase0/phase0-print-and-globals.md` 第一部分、`LI-032` |
| D15 | 2026-10-29 | 全局行为与安全兼容口径 | 登出仅清 `_SW_<ENV>_` 前缀；菜单+46 条白名单分段前缀软拦截（`code=2` 跳 `/auth/noauth`）；保留 `#/index/mfindex` 与大小写兼容 `#/notLoginOnlineFilePreview/Index`（仅下载）；`useFlowState` 保留旧 6 状态判定（含 `isAdmin` 兜底），不设无依据“草稿”态 | 已定 | `docs/archive/phase0/phase0-summary.md` B1~B8 |
| D16 | 2026-10-29 | 台账 20 个无路由孤立文件裁定 | 全部 20 个（连同 2 个废弃候选共 22 个）标为「废弃」不建路由；后续即时对齐若新代码引用其中子组件则随模块带入 | 已定 | `migration-ledger.md` 5(a) |
| D17 | 2026-10-29 | 旧问题裁定总则、总纲 v2.1 修正与父仓 `.gitignore` | 纯前端 bug/死代码/死依赖在新仓直接修好或剔除；后端缺陷前端保持协议兼容并登记独立维护；更新总纲 v2.1；`D:\hf-project\oa\.gitignore` 忽略 `/oa-web/` 与 `/oa-wxcx/` | 已定 | `docs/archive/phase0/phase0-summary.md` C1~C5、`legacy-issues.md` |
| D17.1 | 2026-11-12 | 纯前端最小修复接纳口径（D17 子决策） | 凡消除 undefined 错显、收敛 XSS 面等不改变业务规则的纯前端最小修复，新仓直接接纳并在 `legacy-issues.md` 登记注明可观察行为/安全口径差异；后续实测有差异再按 Owner 裁定调整 | 已定 | T-0037 `LI-139`（`orgName`→`evaluatedOrgName`、tooltip 转义），Owner 2026-11-12 拍板 |
| D18 | 2026-10-29 | 机器门禁的约束层级 | 规范写入 `AGENTS.md` §6 常驻生效（全阶段、全任务）；实现由 `T-0001` 首次交付；阶段验收只看 `pnpm verify` 全绿；绕过检查须经主控逐条同意 | 已定 | 主控开工前评审 §3.3 |
| D19 | 2026-10-29 | 本机联调环境与凭据 | Owner 本机启动后端（`127.0.0.1:4890/oa`，非生产 profile）；Agent 仅经 Vite 代理访问 HTTP 接口，不启动/构建后端、不直连库、不读连接凭据；测试账号仅存 `.env.local`/环境变量 | 已定（库与账号细节待补） | 主控开工前评审 §3.1、后端 `application.yml:9,12,36` |
| D20 | 2026-10-29 | 阶段 3 是否按批次部署预览 | 不扩展，维持 D4（阶段 2 试点后部署一次测试预览）；整体切换带来的阶段 4 增量对齐风险由台账基准 commit + 收口 diff 承担 | 已定 | 主控开工前评审 §3.4 |
| D21 | 2026-10-29 | 三角色隔离与独立角色卡机制 | 将代码审查从常驻主控拆分为独立「审查（Reviewer）」会话，形成主控/执行/审查三角色；`AGENTS.md` 只保留公共底线与角色认领路由表，操作细则独立拆入 `docs/roles/{controller,worker,reviewer}.md` | 已定 | Owner 决策（2026-10-29） |
| D22 | 2026-10-30 | T-0003 审查待裁定三项与核对表打勾口径 | `LI-052` 修复（首页流程卡 `?? ''`，顶栏保持 `\|\| ''`）；`listInfoByBigCates` 对齐旧版始终发请求；文件地址 token 为空不拼 `token=` 接受新版；核对表以“对照旧源码”为打勾标准，差异来自任务卡授权或 Owner 裁定的条目可以打勾并注明依据，单测覆盖不作为打勾条件 | 已定 | T-0003 审查会话待裁定事项，主控核实旧前端 `87d191f` 与后端源码 |
| D23 | 2026-10-30 | 水印只铺内容区并降低密度 | 保留用户名水印；只挂主内容区，侧栏与顶栏不铺；加大单元格、调淡颜色；`LI-006`～`LI-008` 修复不回退；由 `T-0005` 实施 | 已定 | 阶段 1 Owner 验收反馈，主控对照视觉基准 |
| D24 | 2026-11-05 | 阶段 3「自顶向下、由外及内」四层推进顺序与分阶段人工验收 | 调整阶段 3 推进顺序为「从高到低、从上到下」四层：① 顶层入口（流程中心大厅与五合一列表 + 顶栏个人中心与改密）→ ② 系统管理 `/system/*` 与流程引擎配置 → ③ 各业务域顶层管理列表与台账页 → ④ 剩余 75 个流程内部具体表单（置于最后分批迁移并统一收口细节）；每完成一阶段/一层均由 Owner 人工介入验收 | 已定 | 阶段 2 Owner 实机验收指示（2026-11-05） |
| D25 | 2026-11-16 | 授权 Agent 启动本机隔离验收栈后端并执行含写库闭环的全量 E2E 验收 | 为免启动高资源占用的 IDEA，授权 Agent 调用本机现成隔离验收栈 `v2-master-local-acceptance-20261011\runtime\stack-control.ps1` 启动非生产后端（`127.0.0.1:14930/oa`，含 `LoopbackOnlySecurityManager` 出站阻断、无定时调度入口、专属隔离库与 Redis），经 `VITE_API_PROXY_TARGET` 对接并执行含写库闭环的全量 Playwright E2E 巡检；**严禁运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（内置 `pro` 配置）**，严禁读明文凭据 | 已定 | 阶段 3 验收前 Owner 指示（2026-11-16） |
| D25.1 | 2026-11-16 | 授权无回显自动解锁对齐 13307 隔离库测试账号并修复 `.env.development` 代理优先级（D25 子决策） | 仅针对本机 `127.0.0.1:13307` 专属隔离库 `oa_v2_realdata_uat_master_accept_20261011`，授权 `T-0056` 用内存无回显脚本解锁测试账号并对齐 `.env.local` 密码（硬校验回环地址与库名、零明文输出）；一并授权注释 `.env.development` 默认 `4890` 并修正 `playwright.config.ts` / `.env.example` 优先级说明 | 已定 | `T-0056` 熔断上报后 Owner 拍板（2026-11-16） |
| D25.2 | 2026-11-17 | 授权在 13307 隔离库无回显补齐 E2E 测试账号缺失的 7 条菜单权限（D25 子决策） | 针对 `T-0056` 查明的 7 条未授权路由（`/stat/projectsealuse`、`/stat/out`、`/material/suppliers`、`/project/contract`、`/flow/stateOutApply`、`/flow/financialInvitationApply`、`/flow/ConstructorLicenceExpense`），授权 `T-0057`/`T-0058`/`T-0059` 按各自模块范围在本机 `127.0.0.1:13307` 专属隔离库 `sm_menu`/`sm_user_menu`/`sm_role_menu` 幂等补授菜单及按钮权限，实现真机穿透实测 | 已定 | `T-0056` 合入后 Owner 拍板（2026-11-17） |
| D25.3 | 2026-11-25 | 授权在 13307 隔离库无回显创建并收官清理 `[E2E-AUTO]` 多角色辅助测试账号与角色（D25 子决策） | 沿用 `D25.1` 安全红线（硬断言 `127.0.0.1:13307` + 库名 `oa_v2_realdata_uat_master_accept_20261011`、临时文件 `finally` 删除、全程零明文输出），严禁修改任何存量真实员工账号；授权 `T-0088`/`T-0089` 幂等创建 2 个带 `[E2E-AUTO]` 标记且不含 `"管理员"`/`sys%` 的辅助账号（`e2e_auto_staff` 低权员工、`e2e_auto_approver` 审批/考评辅号，`property=2`、同企有效 `org_id`、`chg_pwd_time=NOW()`）及对应 2 个 `[E2E-AUTO]` 专属角色（经 `sm_role` + `sm_role_menu` + `sm_user_role` 绑齐自 `upper_menu_id=0` 起的完整祖先链与流程按钮权限 `menu_type=2`）；`T-0091` 收官全量清理账号、角色与运行期日志表记录 | 已定 | Phase 2 门禁 #3 `[STAGE_PASS]` + Phase 3 规划评审 `MF-1` + Owner 拍板（2026-11-25） |
| D25.4 | 2026-11-26 | `13307` 隔离库 `stm_msg_receive` 历史孤儿行误清事故裁定与清场规程收紧（D25 子决策） | 正式接受本机 `13307` 隔离快照中已发生的 `stm_msg_receive` `129,338` 条既有无主历史孤儿行删除结果（`316,852 → 187,514`，零触及 `3307` 源库与生产，经 `M3` 只读复核 `stm_msg=189,694` / `stm_msg_receive=187,514` / 孤儿 `0`）；修订清场规程：显式补列 `stm_msg_receive`，仅限清理本轮产生且带 `[E2E-AUTO]` 标记的行及其按父表主键成对关联的子行，**严禁按孤儿/无主等宽泛条件清理存量数据**，清场前后必须先计数留档 | 已定 | Phase 3 门禁 #4 `M2`/`M3` + Owner 拍板（2026-11-26） |
| D26 | 2026-11-23 | 收官专项行动五阶段总纲（代码质量 + 前后端安全 + App 解耦 + 后端重写债 + 破坏性验证 + 7 册活文档） | 批准 `docs/archive/plans/FINAL-HARDENING-MASTER-PLAN.md`（`T-0073`～`T-0095` 共 23 卡）：① 严守 Rule of Three 与 77 张流程单独立 `View+Composable`；② 前后端全栈安全清剿（根治 `?token=` 落库等 P0，后端只读全审计标 `SEC-xxx`）；③ `src/core/platform/` 薄适配层支撑未来独立 App（动态换服/异步文件/去浏览器强耦合）；④ `src/api/` 756 处弱类型与 `tests/` 1,221 处强转清零并 100% 双向锚定 `BD-xxx`/`SEC-xxx`；⑤ 清洗纯旧行号考古注释；⑥ 授权 Phase 3 在 `14930` 隔离栈执行多角色真写库与安全反向渗透；⑦ 日常标准满血并发档 + Carbon 逐阶段双门禁；⑧ Phase 4 归档过程工单并交付 7 册权威活文档 | 已定 | Wave 3 收官后 Owner 拍板 & Carbon `[STAGE_PASS]`（2026-11-23） |
| D27 | 2026-11-30 | 解禁在用合同审批流程迁入（修订 D9） | 灰度验收期间 Owner 裁定：解禁原 D9 暂缓清单中 3 条完整在用且后端齐备的合同审批流程表单——`/flow/contractcachetapplynew`（承接新建流程“合同管理”下全部 8 个在用自营/合作合同流程与签章/归档关联跳转）、`/flow/AlterationOfContract`（合同变更）与 `/flow/LaborSubcontract`（劳务分包合同编辑及 Word 导出），分批由 `T-0099`、`T-0100` 迁移上线并逐步移出 `DEFERRED_LEGACY_FLOW_PATHS`；旧前端未完工空壳/外部子系统原型 `/flow/ProjectMaterialPurchaseContractApply`、`/flow/ContractApproval`、`/contractManageRouter/*` 与 `/documentManage/*` 共 8 条路由继续保持暂缓不迁移 | 已定 | 灰度现场验收 Owner 拍板（2026-11-30），`docs/tasks/T-0099.md`、`T-0100.md` |
| D28 | 2026-12-01 | 视觉质感、交互动效与产品体验跃迁专项总纲（`T-0101`～`T-0109`） | 基于 14930 全站 316 路由只读扫雷、55 张高清实拍画册与 Claude Opus 5.5 跨厂视觉终审裁决，批准两波 9 卡（第一波公共底座串行 `T-0101`～`T-0104`，第二波业务 5 路物理正交并行 `T-0105`～`T-0109`）落地：① 8 项实锤 P0 硬伤全量清零（`ElMessage` `offset:72`、水印保留顶层 `z-index:9000` 并放宽至 `400×240` 与 `0.045/0.055` 淡度、首页删假折线与深色 AA 主按钮、流程绘制器自适应节点宽、固定列柔和阴影与监控选列、考勤空参剥离、`el-empty`/ECharts 深色适配、无参详情友好拦截与表格 `error` 态）；② 登录页采用「每日一景」实景 WebP（永久淘汰海外图 `p02`，首发 `p05`/`p03` 偏右避缝，统一左上红白 `HF` 标与全角标语，未核实图不编铭牌）及首页 `p10` 双色调蓝条压高与施工节气问候；③ 60px 顶栏降噪（醒目反馈胶囊、`Ctrl+K` 命令面板、3 步首次导览，去侧栏重复用户卡与 `/next/` 卡）；④ 流程大表单元信息头条/定位下一项必填/竖向审批时间轴、项目只读档案卡、星夜 4 级明度阶梯与严守 `DEF-P3-004` 的克制微动效 | 已定 | 316 路由实拍巡检画册 + Opus 5.5 跨厂裁决 + Carbon 代码测绘 + Owner 拍板（2026-12-01） |
| D29 | 2026-12-02 | D28 实机验收精修与体验二期总纲（`T-0110`～`T-0115` 落地及反馈投递通道搁置裁定） | 基于 Owner 实机验收 13 项反馈与交互体验二期裁定，批准两波 6 卡（Wave 1 公共底座串行 `T-0110`～`T-0112`，Wave 2 业务 3 路正交并行 `T-0113`～`T-0115`）闭环落地：① **字体与分层毛玻璃**（`#8`）：常规屏恢复原生 ClearType（仅 `2x/192dpi+` 启用 `antialiased`），移出偏细字体，提浓浅/深墨色阶梯与禁用输入已填值对比度，确立「壳层/浮层轻盈毛玻璃 + 主体瓷白实体卡」分层令牌；② **导航/动效/品牌/导览/切回旧版**（`#1` 选 **3A**、`#3`、`#10` 选 **2A**、`#11`、`#12`）：裁取高清企业真红标入圆角瓷白托盘并升级侧栏 `BrandMark`，`el-menu-item` 整行接管左键点击根治死区与假高亮并保留带参 `target`，切页切回 `out-in` 纯 `opacity` 配顶栏 `2px` 进度条，顶栏新增 `↩ 切回旧版` 轻胶囊同窗切回，首次引导重构为「走流程/批流程」4 步；③ **流程双模式/右栏日志/A4 一页打印**（`#6` 选 **4A**、`#7`、`#9`）：新增「速览 / 标准」按填报态与审阅态双场景独立记忆，单次 `pageSize=50` 共享流程日志源供给右栏审批卡/页签 3/底部打印表并修复 `FlowLogPanel` Tooltip 遮标题，重构 `@page A4` 合并细线公文精简打印；④ **全称纠错/首页重排/流程快选**（`#2`、`#5`、`#13`）：全仓修正为「江西省宏发路桥建筑工程有限公司」，首页归并红头文件为 `[通知 \| 公告 \| 红头文件]`、移除 `HomeFileCard` 与低频冗余并重排为黄金双栏 `2×2` 四宫格，新建流程大厅左侧分类新增毛玻璃悬浮快选面板；⑤ **#4 反馈投递通道搁置**：`POST /oa/msg/feedBack` 投递至 `syshfadmin`/邮箱需后端联动，暂缓至 `T-0116` 排期（记入 `LI-198`） | 已定 | Owner 实机验收 13 项反馈 + 2A/3A/4A 拍板（2026-12-02） |
| D30 | 2026-12-02 | 基于 Flexoki 纸墨色系扩展全站 7 套可实时切换企业主题并设「宣纸墨蓝」为默认主题（`T-0117`） | 批准 `T-0117` 将全站主题从原有双主题（`light`/`dark`）扩展为 Flexoki 纸墨色系 7 套受控企业主题（浅色 4 套：默认 `xuanzhi-blue` 宣纸墨蓝、`ivory-blue` 象牙清朗、`xuanzhi-copper` 书卷暖铜、`chengkong` 澄空浅色；深色 3 套：`obsidian-blue` 曜墨深色、`obsidian-copper` 曜墨鎏金、`dark` 星夜深色）；`setting.ts` 注册 `THEME_PRESETS` 并将 `isDark` 扩展至全部 3 套深色、`toggleTheme()` 记忆最近浅/深主题；`tokens.scss` 落地 7 套完整成对令牌（严禁 `color-mix()`，含 14 项恒定双色预览令牌 `--theme-swatch-*` 与 7 项恒定打印白纸墨黑令牌 `--print-*`），`element-theme.scss`、`print.scss`、`chartPalette.ts`、`HomeHeroBanner.vue` 全链路对齐并严守 `DEF-P3-004`；打通顶栏 `TopbarThemePicker.vue`、登录页右上角、命令面板 `Ctrl+K`、个人中心 `CurrUserQuickPrefs.vue` 四处实时切换入口（支持 240ms View Transitions） | 已定 | `T-0117` 全量 `pnpm verify` + `pnpm build:gray` 终验通过（2026-12-02） |
| D31 | 2026-12-02 | 全站内置自托管华为 `HarmonyOS Sans SC` 分片屏显字体、设「象牙清朗」为默认主题并落盘字体合规声明（`T-0118`） | 批准 `T-0118` 引入自托管 `harmonyos-sans-sc-webfont-splitted@1.1.0`（`400/500/600/700` 四档真字重 328 片本地 `.woff2`、`unicode-range` 按需分片、`font-display: swap`，零外部 CDN），`--font-family-base` 与 `--font-family-num` 统一以 `'HarmonyOS Sans SC'` 领衔；将全站默认主题切换为 `'ivory-blue'`（象牙清朗）并收深暖浅色 `--readonly-label` 至 `#474642`；落盘 `public/fonts/HARMONYOS-SANS-LICENSE.txt` 与个人中心字体许可署名说明 | 已定 | `T-0118` 合入并通过门禁与 `pnpm build:gray` 终验（2026-12-02） |
| D32 | 2026-12-02 | 全站四档无损字号与控件比例自适应体系及默认 `110% 舒适` 档裁定（`T-0119`） | 批准 `T-0119` 落地全站四档纯 CSS 自定义属性无损字号比例自适应体系（`compact` 95% 紧凑、`standard` 100% 标准、默认 `comfortable` 110% 舒适、`large` 120% 大字，严禁 `zoom` 或容器 `transform: scale()`）；`setting.ts` 与 `uiScalePresets.ts` 注册 `DEFAULT_UI_SCALE = 'comfortable'`，以 `swStorage` `'uiScale'` 持久化并写入 `html[data-scale]`；`tokens.scss` 与 `element-theme.scss` 全链路联动 13 项排印/控件/宽度令牌与 9 项 `--el-*` 变量，<=540px 自动收束大字防越界，`print.scss` 打印态锁定紧凑公文字号；打通顶栏、登录页、个人中心、`Ctrl+K` 四处实时切换入口 | 已定 | `T-0119` 合入并通过门禁与 `pnpm build:gray` 终验（2026-12-02） |
| D33 | 2026-12-03 | 宏发路桥品牌 Logo 方案 B 升级（零白框 1:1 矢量高清红标 + 登录页官网同款全称横排，修订 D29 3A，`T-0120`） | 批准 `T-0120` 淘汰 `hongfa-mark.png`（7384B）并新增 1:1 官方几何矢量 `src/assets/brand/hongfa-mark.svg`（`viewBox="0 0 103 55"`、`#C4261D`）；`BrandMark.vue` 彻底去除 `.brand-default-plate` 白色圆角底框与固定内边距改为透明直出（22/28/42px），深色主题通过 `tokens.scss` 新增 `--brand-mark-drop-shadow` 与 `--login-brand-mark-drop-shadow` 仅挂叶子 `<img>` 提供克制微柔影；`LoginPhotoShowcase.vue` 左上角同步落地官网同款横排全称「江西省宏发路桥建筑工程有限公司」+「HONGFA ROAD & BRIDGE · OA 协同办公平台」及 `<=540px` 窄屏收束，保留动态企业 `logoId` 经 `protectedMedia.ts` 渲染与报错回退逻辑 | 已定 | `T-0120` 合入并通过门禁与 `pnpm build:gray` 终验（2026-12-03） |
| D34 | 2026-12-03 | 首页横幅全员「时段 × 季节」日常暖心话与全新页面 6 步首次导览升级（`T-0121`） | 批准 `T-0121` 将首页横幅第 2 行从冗余待办提示切换为面向全员的「时段 × 季节」日常暖心话：新增 `homeWarmCopy.ts`（公历四季严格防跨季错配、7 精准时段池、11:00–11:59 独立 5 句隔天偶遇午饭话题且 12:00 后清零、按 `(dayOfYear + slotPrimeOffset) % pool.length` 确定性轮换，零 emoji 与轻浮词），保留下方 `[处理待办]` 真实徽标与第 3 行节气/节日/周五关怀胶囊；同步将全新页面首次导览升级为 6 步（`sidebar-nav` → `flow-start` → `flow-todo` → `command-palette` → `appearance-scale` → `feedback-legacy`），拆出 `onboardingTourSteps.ts`、存储前缀升版至 `oa_onboarding_tour_v3:`，并补齐 `prevStep` 与 `OnboardingTour.vue`「上一步」描边次按钮（纯令牌、零 `backdrop-filter`） | 已定 | `T-0121` 合入并通过门禁与 `pnpm build:gray` 终验（2026-12-03） |
| D35 | 2026-12-03 | 登录页全屏 5 帧精选工程实景慢推镜轮播与方案 B 品牌入框悬浮卡片升级（`T-0122`） | 批准 `T-0122` 将登录页升级为「全屏 5 帧精选无水印工程实景慢推镜轮播 + 右侧方案 B 悬浮卡片」：新增转码 `dongpo`/`s422`/`qingtongxia` 3 张 WebP 与既有 `yagen`/`s305` 组成 5 帧静态清单（8s 自动 1200ms 交叉淡化、`+0.035` 轻度 Ken Burns、左下项目铭牌与可点击圆点、切后台暂停、`prefers-reduced-motion` 静帧保护与矢量桥兜底）；右上升级半透明玻璃 7 主题与四档字号外观胶囊，左侧保留「取精用宏 / 踔厉奋发」与宏发红短横线，右侧悬浮卡片采用方案 B 横排零白框矢量红标与官方全称「江西省宏发路桥建筑工程有限公司」/「账号登录」（去掉蓝色 `HONGFA OA` 与登录页免登文件预览按钮 UI，严格保留 `/notLoginOnlineFilePreview/Index` 路由与白名单），7 套主题 `--login-*` 令牌成对补齐且窄屏 `375px` 零横向溢出 | 已定 | `T-0122` 合入并通过门禁与 `pnpm build:gray` 终验（2026-12-03） |
| D36 | 2026-12-07 | 左侧导航菜单栏「六域单栏增强版」重组与 Owner 菜单展示口径裁定（`T-0123`） | 批准 `T-0123` 在零改动后端 `/sm/menu/nav` 与数据库 `sm_menu`、保持顶栏原始面包屑链路前提下，纯前端视图层将左侧栏升级为「六域单栏增强版」：① 按固定顺序归入 **日常办公 / 行政 / 人资 / 工程 / 财务 / 系统** 6 大可折叠分域（空组自动隐藏、单模块分域直接展开页面、桌面 `72px` 折叠态展示授权一级图标防空白），首次进入 6 组默认全部折叠、仅展开顶部「我的常用」；② 独立渲染「我的常用」防 `el-menu` 索引冲突，默认仅预置已授权的「新建流程（`/flow/new`） / 待办事项（`/flow/waitdeal`）」，悬停可星标收藏（上限 8 项、清空不复活），偏好经 `getActiveLocalBacking()` 按 `userId` 独立持久化；③ 顶部快筛实时过滤并临时展开匹配分支（纯函数分段 `<mark>` 高亮，零 `v-html`）；④ 落地 Owner 2026-12-07 菜单口径：停用隐藏 `技术中心`/`菜系添加`/`入退宿申请`/`请款单申请`/`建造师证照费用审批`，物资管理与 `文件下载权限申请` 归行政，流程配置类（含 `/flow/newmod` 与原 `工作流`）归并为「系统 › 流程配置」，`系统文件操作记录` 迁入 `系统管理` 末尾，拍平 `行政管理` 一级目录，一级 `信息管理` 显示为 `公文信息`，并区分 `信息交流` 与 `信息管理` 图标 | 已定 | `T-0123` 合入并通过八段 `pnpm verify` 与串行 `pnpm build:gray` 终验（2026-12-07） |


### D13 绩效模板设计器路线与渲染层归属
- 日期：2026-10-29
- 背景/依据：`docs/archive/phase0/phase0-flow-and-vform.md` 第三部分、`docs/archive/phase0/phase0-summary.md` A6/A7。绩效 V2 `KPI_ADJUSTMENT_V1` 结构固定（`4n+14` + 14 个绑定字段）。
- 决策结论：采用**路线 A——自研轻量结构化设计器**（阶段 3 迁移绩效模块时实施），不回跳旧前端设计器、不降级为离线导入；动态表单渲染层下沉至 `src/flow/dynamic-form/` 供绩效与流程共用。
- 状态：已定（Owner 确认，2026-10-29）

### D14 打印细则与旧收据套打去留
- 日期：2026-10-29
- 背景/依据：`docs/archive/phase0/phase0-print-and-globals.md` 第一部分、`LI-032`。旧仓 `PrintCore.js` 六种纸型坐标代码与 `LodopFuncs.js` 全仓 0 引用。
- 决策结论：流程表单打印统一收口到 `src/flow/` 动作栏，以 `window.print()` + 令牌化 `@media print` 为主通道，`src/core/lodop/index.ts` 保留轻量 `printWithFallback` 可选双轨；**不迁移 `PrintCore.js` 400 行死代码**；H5 移动端默认不展示打印按钮。
- 状态：已定（Owner 确认，2026-10-29）

### D15 全局行为与安全兼容口径
- 日期：2026-10-29
- 背景/依据：`docs/archive/phase0/phase0-summary.md` B1~B8。
- 决策结论：
  1. **登出清理**：仅清理当前环境 `_SW_<ENV>_` 前缀键（`clearOwnPrefix`），严禁 `localStorage.clear()` 误清同域状态（`LI-009`）。
  2. **路由鉴权**：实施客户端软拦截（命中菜单树 `menuUrl` 或按 `/` 分段前缀命中 46 条 `ignoreAuthPage` 白名单放行，否则展示无权限/建设中提示；`code == 2` 保持跳 `/auth/noauth`；后端仍是真实安全边界）。
  3. **硬编码回调路由**：保留 `#/index/mfindex`（承接电子签章回调，固定为工作台首页别名之一）与 `#/notLoginOnlineFilePreview/Index`（Vue Router 关闭大小写敏感，免登预览页保持仅做授权下载）。
  4. **全局 Loading 与状态机**：阶段 1 全局 Loading 采用 150ms 防抖请求计数整页遮罩（轮询/下载豁免）；`useFlowState` 原样保留旧 6 状态判定（含 `isCancel` 的 `isAdmin` 兜底），不增设旧代码无依据的独立“草稿”态。
- 状态：已定（Owner 确认，2026-10-29）

### D16 台账 20 个无路由孤立文件裁定
- 日期：2026-10-29
- 背景/依据：`docs/migration-ledger.md` 第 5(a) 节（22 个 0 路由、0 import 文件，其中 2 个废弃候选、20 个待拍板）。
- 决策结论：20 个待拍板孤立文件全部裁定为**废弃（不单独建路由、不迁移）**。若后续模块开工即时对齐最新旧代码时，发现某新提交引用了其中某个子组件（如 `performance/shared/`），则按模块即时对齐规则随模块自然重写带入。
- 状态：已定（Owner 确认，2026-10-29）

### D17 旧系统问题裁定总则、总纲 v2.1 修正与父目录忽略配置
- 日期：2026-10-29
- 背景/依据：`docs/archive/phase0/phase0-summary.md` C1~C5、`docs/legacy-issues.md`（`LI-001`~`LI-048`）。
- 决策结论：
  1. `legacy-issues.md` 48 条问题：纯前端 bug（水印定时器泄漏、预览倒计时泄漏、10 个未注册日期选择器、Quill `:readonly` 失效、无效路由重定向等）在新前端直接按正确实现修复；死代码与死依赖（`Job.js`、`PrintCore.js`、`xlsx`、`ag-grid`、`html2canvas` 等）直接剔除不迁；涉及后端的问题（`LI-002`~`LI-005`、`LI-016`、`LI-025` 签章端口 8888 等）前端保持接口与路由协议兼容，不在前端项目内跨界改后端。
  2. 批准更新 `docs/archive/plans/MASTER-PLAN.md` 至 v2.1，修正 6 处实测数字与事实表述。
  3. 在父仓库 `D:\hf-project\oa\.gitignore` 增加 `/oa-web/` 与 `/oa-wxcx/`。
- 状态：已定（Owner 确认，2026-10-29）

### D17.1 纯前端最小修复接纳口径（D17 子决策）
- 日期：2026-11-12
- 背景/依据：T-0037 迁移绩效 V1 时发现两处纯前端最小修复改变可观察行为/安全口径——① `MutualEvaluation.vue:210,225` 提交 confirm 与成功 toast 拼接部门名读错字段 `org.orgName`→`evaluatedOrgName`（旧可观察行为显示「undefined」）；② 柱状图 tooltip 旧对行字段未转义直拼 HTML（含 XSS 面）→ 新实现转义拼接。worker/reviewer 提请按「D17.1」定性确认（`LI-139`），该子决策此前不存在。
- 决策结论：在 D17 总则下增设子决策——凡**消除 undefined 错显、收敛 XSS 面等不改变业务规则**的纯前端最小修复，新仓直接接纳，并在 `legacy-issues.md` 登记注明可观察行为/安全口径差异；后续实测有差异再按 Owner 裁定调整。`LI-139` 两处修复据此接纳（T-0037 已落地）。本口径不豁免「改变业务规则/查询结果」的行为变更——此类仍须逐项 Owner 裁定。
- 状态：已定（Owner 确认，2026-11-12）

### D18 机器门禁的约束层级
- 日期：2026-10-29
- 背景/依据：`AGENTS.md` §6 硬性规范此前仅靠人工审查；总纲第 9 节要求「CI 机器把关」。
- 决策结论：
  1. **规则层（常驻）**：可机器判定的硬性规范写入 `AGENTS.md` §6「机器门禁」，对所有阶段、所有任务长期有效：`axios` 仅限 `src/core/http/` 导入、`@/core/http` 仅限 `src/api/` 与 `src/core/` 导入；单文件 400 行上限（ESLint `max-lines`）；`src/styles/tokens.scss` 外禁止硬编码色值（`pnpm check:colors`）；Prettier 格式检查。全部并入 `pnpm verify`。
  2. **实现层（任务）**：ESLint 配置与检查脚本由 `T-0001` 首次交付；规则后续增删改属于公共层修改，单独成卡并经 Owner 确认。
  3. **验收层（阶段）**：阶段门禁只要求 `pnpm verify` 全绿，不另设阶段专属规则。
  4. 严禁以 `eslint-disable`、改配置、扩大排除清单等方式绕过；确需例外须在任务汇报中逐条列明理由，经主控审查同意。
- 状态：已定（Owner 确认，2026-10-29）

### D19 本机联调环境与凭据
- 日期：2026-10-29
- 背景/依据：阶段 1 门禁要求「本地连后端真实登录 + E2E 测试账号」，与原 `AGENTS.md` §8「不连接数据库、不使用凭据」字面冲突；只读核实后端 `D:\hf-project\oa\backend\src\main\resources\application.yml:9`（`port: 4890`）、`:12`（`context-path: /oa`）、`:36`（默认 `active: pro`）。
- 决策结论：
  1. 联调后端由 **Owner 在本机启动**，地址 `http://127.0.0.1:4890`（context-path `/oa`），新前端 Vite 代理 `/oa` → `VITE_API_PROXY_TARGET`（默认 `http://127.0.0.1:4890`，不做路径重写）。
  2. **严禁以默认 `pro` profile 启动联调**，必须使用指向非生产库的 profile。
  3. Agent 不启动、不构建后端，不直连数据库/Redis，不读取后端配置中的连接凭据；仅通过 HTTP 接口联调。
  4. 测试账号由 Owner 提供，仅存放 `.env.local` 或会话环境变量（git 忽略），严禁写入代码、文档、核对表、提交信息、截图与日志。
  5. `pnpm verify` 与单元测试不得依赖后端，统一使用 mock/fixture。
  6. `AGENTS.md` §8 同步修订为「本机联调底线」。
- 待补细节：本机联调所用 profile 与数据库是否确为非生产库（Owner 确认）；测试账号（建议普通用户 + 名称含「管理员」用户各 1 个，覆盖 `/sm/menu/nav` 两条菜单分支，台账 §2 第 1 条）。
- 状态：已定（库与账号细节待 Owner 在 T-0003 开工前补充）

### D20 阶段 3 是否按批次部署预览
- 日期：2026-10-29
- 背景/依据：主控评审提出阶段 3 每批部署测试预览以前移问题；Owner 认为批次部署需额外解决部署问题，不够省事。
- 决策结论：不扩展预览频次，维持 D4（阶段 2 试点验收后部署一次测试预览）。整体切换的增量风险由台账基准 commit 与阶段 4 收口 diff 承担。
- 状态：已定（Owner 确认，2026-10-29）

### D21 三角色隔离与独立角色卡机制
- 日期：2026-10-29
- 背景/依据：项目页面与任务卡数量大，若常驻主控直接阅读每张卡的大段业务 diff 并跑门禁，会迅速耗尽上下文、冲淡全局记忆；同时 `AGENTS.md` 会自动注入所有会话，把三套角色操作细则全塞进 `AGENTS.md` 既占上下文也不易维护。
- 决策结论：
  1. **三角色隔离**：常驻「主控（Controller）」只负责规划、写任务卡、维护台账/决策与阶段小结；按卡新建「执行（Worker）」负责独立 worktree 开发、自测汇报与通过后 squash 合并清理；按卡新建独立「审查（Reviewer）」以全新只读上下文复核 diff、旧源码与验证命令，给出 `审查通过` 或 `退回`。
  2. **角色认领与独立角色卡**：`AGENTS.md` 精简为“公共底线 + 角色认领路由表”，细则拆分为 `docs/roles/controller.md`、`docs/roles/worker.md`、`docs/roles/reviewer.md`。
  3. **自然认领与防跑偏**：Agent 按当前实际要承担的工作内容直接认领角色（不抠固定口令或粘贴文本中的历史字眼，避免机械反问），首步必读对应角色卡并在首行回显 `【当前角色：...｜已读：docs/roles/....md】`；单会话锁定单角色不跨角色兼任。
- 状态：已定（Owner 确认，2026-10-29）

### D22 T-0003 审查待裁定三项与核对表打勾口径
- 日期：2026-10-30
- 背景/依据：T-0003 审查会话在复核 `69b4f41` 前提出三项待裁定事项；主控只读核实旧前端（基准 `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`）与后端源码后给出建议，Owner 授权主控把关。
- 决策结论：
  1. **`LI-052` 裁定“修复”**：首页流程卡 `jumpFlowDetail` 改用 `?? ''` 空值保护（旧 `src/views/index/Index.vue:347` 直拼会产出 `undefined`/`null`）；有值时（含 `isH=0`）参数与旧版一致。顶栏 `HeaderDropdownTasks.vue:71` 保持旧 `|| ''`，两处不强行统一。
  2. **`listInfoByBigCates` 对齐旧行为**：字典为空时仍发送 `POST /busi/index/listInfoByBigCates`（旧 `Index.vue:225-231`），遵守接口契约零改动。
  3. **文件地址 token 为空不拼 `token=`，接受新版**：后端 `ShiroConfig.java:86` 将 `/dlfile/**` 设为 `anon`，不校验 token；`/dlid` 由 `OAuth2Filter.java:130-136` 读取 token、`:76-97`（`onAccessDenied`）判定：新版缺省 token 直接返回未授权，旧版字符串 `null` 进入 `executeLogin` 查无此 token 同样未授权，结果等价。
  4. **核对表打勾口径**：核对表用于对照旧源码，测试覆盖由任务卡单测清单另行约束。已对照旧源码、且差异来自任务卡授权或 Owner 裁定的条目可以打勾，并在备注写明依据；未完成的源码核对不得打勾。
- 状态：已定（Owner 授权主控把关，2026-10-30）

### D23 水印只铺内容区并降低密度
- 日期：2026-10-30
- 背景/依据：阶段 1 Owner 本地验收后反馈“如果能更好看些就好了”；主控对照现网截图与视觉基准样板，判定整屏铺满（含侧栏与卡片）的水印是最大视觉干扰。旧 `src/common/js/utils/waterMark.js:15-23` 为 230×100 单元格、`rgba(200,200,200,1)`。
- 决策结论：水印保留（防截图外泄），文字仍为用户名；改为只挂在主内容区，侧栏与顶栏不铺；加大单元格、调淡颜色。`LI-006`～`LI-008` 的修复不回退。由 `T-0005` 实施。
- 状态：已定（Owner 2026-10-30 同意按主控建议写入 T-0005）

### D24 阶段 3「自顶向下、由外及内」四层推进顺序与分阶段人工验收
- 日期：2026-11-05
- 背景/依据：阶段 2 三个试点（`/system/user`、`/flow/holiday`、`/flow/ReimburseApply`）完成联调验收后，Owner 指出流程框架整体无大问题（细节小问题暂不纠结），但从用户实际操作路径来看，应遵循「从高到低、从上到下」原则，优先打通顶层导航、一级菜单列表与各模块管理大厅，将流程内部具体表单放到较后阶段推进，且每完成一阶段均需人工介入验收以防方向跑偏。
- 决策结论：
  1. **阶段 2 正式收口**：阶段 2 已交付的免登预览页（`/notLoginOnlineFilePreview/Index`）及三个试点（`/system/user`、`/flow/holiday`、`/flow/ReimburseApply`）台账状态更新为 `已验收`；流程表单细节微调留待第四层集中打磨。
  2. **阶段 3 四层自顶向下推进顺序**：
     - **第一层（顶层全局枢纽与高频入口）**：`T-0012` 流程中心顶层大厅（新建流程 `/flow/new`、`/flow/newmod` + 我的请求/待办/已办/流程查询/流程监控 `/flow/index`、`/flow/waitdeal`、`/flow/dealed`、`/flow/search`、`/flow/control`）与 `T-0013` 顶栏个人中心（修改密码 `/system/change`、个人信息 `/personal/curruser`、个人日程 `/personal/index`）。
     - **第二层（系统管理与流程配置管理）**：左侧「系统管理」一级菜单下的机构部门、角色与权限矩阵、菜单、字典、企业/区域/日历/短信/日志等（`/system/*`），以及流程引擎配置管理页（`/flow/*` 配置页、`/workflow/*`）。
     - **第三层（各业务域顶层管理列表与台账页）**：按左侧一级菜单模块依次推进信息与资料中心（`info`/`filedown`/`myProfile`）、人事档案与考勤（`crm`/`attendance`/`vacation`）、财务管理台账（`financialManagement`）、行政资产与证照印章（`car`/`licence`/`licenceManage`/`signatureManagement`/`qualInfo`/`drp`/`material`/`administrator`）、投标与项目管理（`bid`/`project`/`detectionServiceManagement`/`management`/`managementinfo`）、统计报表与绩效管理（`stat`/`performance`/`achieve`）。
     - **第四层（流程内部具体表单）**：按业务域分批迁移剩余 75 个非暂缓 `/flow/*` 内部表单，并统一收口表单细节体验。
  3. **人工验收门禁**：每完成一层（或一阶段模块批次）均由 Owner 实机介入验收确认后再进入下一层。
- 状态：已定（Owner 确认，2026-11-05）

### D25 授权 Agent 启动本机隔离验收栈后端并执行含写库闭环的全量 E2E 验收
- 日期：2026-11-16
- 背景/依据：阶段 3 全四层代码与门禁全部收官后进入实机验收阶段。Owner 指出使用 IDEA 启动后端耗费资源过高，且 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar` 内置的是 `pro` 生产配置不可直接使用；同时本机已具备带物理级出站网络阻断的独立验收栈 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011`（含 `LoopbackOnlySecurityManager`、`19021` 黑洞代理、`OaApplicationNoSched` 无定时调度入口、专属隔离库 `oa_v2_realdata_uat_master_accept_20261011@127.0.0.1:13307` 与专属 Redis `16381`，监听 `http://127.0.0.1:14930/oa`）。Owner 明确授权由 Agent 启动验收环境并执行含写库闭环的全面 E2E 测试。
- 决策结论：
  1. **授权隔离栈启动（对 D19 的补充扩展）**：允许执行 Agent 调用 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1 -Action status|start|stop` 在后台拉起与管理该本机隔离验收后端（`http://127.0.0.1:14930`，context-path `/oa`），前端通过 `VITE_API_PROXY_TARGET=http://127.0.0.1:14930` 代理对接。
  2. **生产隔离死线不变**：**严禁直接启动 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（`pro` 配置）**；严禁以 `pro` / `qjPro` profile 启动任何进程；严禁修改 `D:\hf-project\oa\backend`、`D:\hf-project\oa\frontend`、`control-main-20260807` 及 `v2-master-local-acceptance-20261011` 内的受管代码与运行配置；严禁读取或打印 `conf\application-dev.yml`、`restricted\`、`.env.local` 中的数据库/Redis/账号明文凭据。
  3. **全面 E2E 写库授权**：允许在该隔离验收库上执行全面的 Playwright E2E 验收（含各模块查询、弹窗拉取及代表性台账/流程表单的新建、保存、详情回填、撤销/删除等写库闭环，自动化写入数据统一加 `[E2E-AUTO]` 标识以便辨识）；`pnpm verify` 与单元测试保持纯离线 mock/fixture 不依赖后端。
  4. `AGENTS.md` §8 同步补充 `D25` 条款。
- 状态：已定（Owner 确认，2026-11-16）

### D25.1 授权无回显自动解锁对齐 13307 隔离库测试账号并修复 `.env.development` 代理优先级（D25 子决策）
- 日期：2026-11-16
- 背景/依据：`T-0056` 首步基线探针因隔离库 `oa_v2_realdata_uat_master_accept_20261011` 测试账号未重置而在第 5 次尝试触发锁号熔断；同时发现 Vite `loadEnv` 顺序为 `.env` → `.env.local` → `.env.development` → `.env.development.local` → `process.env`，手工执行 `pnpm dev` 时 `.env.development` 的 `4890` 会覆盖 `.env.local` 的 `14930`。Owner 明确授权由 Agent 自动无回显解锁对齐该隔离库账号，并一并修掉 `.env.development` 优先级问题后在原 `T-0056` 会话续作。
- 决策结论：
  1. **专属隔离库测试账号无回显自动解锁对齐**：仅在任务卡（`T-0056`）明确授权时，允许执行 Agent 在内存中解析 `v2-master-local-acceptance-20261011\conf\application-dev.yml` 与 `.env.local`，**先硬性断言目标地址严格为 `127.0.0.1:13307` 且库名严格为 `oa_v2_realdata_uat_master_accept_20261011`**（不满足立即中止，严禁触碰 `3307` 只读源库、`13306` 或任何外部库），通过临时配置文件/标准输入调用本机 `mysql.exe` 仅对 `sm_user` 表 `login_code = E2E_LOGIN_CODE` 单行执行密码哈希对齐（`LOWER(SHA2(CONCAT(IFNULL(salt, ''), LOWER(MD5(plain_pwd))), 256))`）、`curr_login_times = 0`、`lock_state = 0`、`state = 1`、`delete_mark = 0`、`chg_pwd_time = NOW()`。**全程严禁在命令行参数 `-p`、标准输出、日志、文档、快照中暴露任何账号、密码、盐值、哈希或连接串明文**，临时文件必须在 `finally` 块立即清除。
  2. **手工 `pnpm dev` 代理优先级修复**：授权 `T-0056` 注释 `.env.development` 中的 `VITE_API_PROXY_TARGET=http://127.0.0.1:4890`（由 `vite.config.ts:34` 保留 `'http://127.0.0.1:4890'` 默认回退值），使手工 `pnpm dev` 与 `pnpm test:e2e` 均能正常读取 `.env.local` 的 `14930`，并同步修正 `playwright.config.ts` 与 `.env.example` 中的优先级注释表述。
- 状态：已定（Owner 确认，2026-11-16）

### D25.2 授权在 13307 隔离库无回显补齐 E2E 测试账号缺失的 7 条菜单权限（D25 子决策）
- 日期：2026-11-17
- 背景/依据：`T-0056` 全量真机巡检报告第六节第 1 条查明，当前 E2E 测试账号拥有 165 个启用菜单，但缺失 `/stat/projectsealuse`、`/stat/out`、`/material/suppliers`、`/project/contract`、`/flow/stateOutApply`、`/flow/financialInvitationApply`、`/flow/ConstructorLicenceExpense` 共 7 条路由的菜单授权，导致被客户端 `D15` 路由守卫软拦截至 `/auth/noauth`，遮蔽了页面挂载与写库/图表实测。
- 决策结论：
  1. 沿用 `D25.1` 安全规程（硬性断言 `127.0.0.1:13307` 且库名严格为 `oa_v2_realdata_uat_master_accept_20261011`、临时凭据文件 `finally` 删除、全程零凭据明文输出），授权消缺任务卡（`T-0057`、`T-0058`、`T-0059`）按各自分工对上述 7 条路由在隔离库 `sm_menu`（若缺失或未启用则幂等补齐/启用叶子菜单记录，挂入该账号已授权的对应父级菜单之下）及 `sm_user_menu` / `sm_role_menu`（含下挂按钮权限 `menu_type=2`）执行非破坏性幂等补授（各卡使用互不冲突的预留 `menu_id` / `seq_id` 号段）。
  2. 补授后对应真机 E2E 用例必须走通真实 `mounted` 页面断言（不再停留在 `/auth/noauth` 早退分支）。
- 状态：已定（Owner 确认，2026-11-17）

### D25.3 授权在 13307 隔离库无回显创建并收官清理 `[E2E-AUTO]` 多角色辅助测试账号与专属角色（D25 子决策）
- 日期：2026-11-25
- 背景/依据：Phase 2（`T-0082`～`T-0087`）经 Carbon 门禁 #3 `[STAGE_PASS]`（`e665226`）收官后进入 Phase 3（`T-0088`～`T-0091`）破坏性实网验证。现有 `.env.local` 仅配置单套高权限主测试账号，无法支撑 `T-0088` 跨账号流程「发起人 ↔ 审批人」隔离流转与 `T-0089` 低权普通员工越权 URL 直访拦截验证。Carbon 规划评审 `MF-1` 进一步核实后端鉴权双轨机制：`SysMenuController` / `SmMenuMapper.xml` 对 `user_name` 不含 `"管理员"` 的用户不读取 `sm_user_menu` 而仅查 `sm_user_role -> sm_role_menu`（且 `SmMenuServiceImpl` 从 `upper_menu_id = 0` 逐层递归构建菜单树）；`OAuth2Realm.java:50` 对所有非超管用户仅走 `getUserPermissionsFromRole` 校验 `ProcessTaskController` 的 `@RequiresPermissions`；同时 `SmUserMapper.xml` 与流程流转要求账号与员工行具备同 `ent_id` 有效 `org_id` 且 `sm_user.property = 2`。
- 决策结论：
  1. **沿用 `D25.1` 安全红线**：仅在 `T-0088`、`T-0089`、`T-0091` 明确授权时，允许在内存中解析 `v2-master-local-acceptance-20261011\conf\application-dev.yml`，**硬性断言目标地址严格为 `127.0.0.1:13307` 且库名严格为 `oa_v2_realdata_uat_master_accept_20261011`**（不满足立即中止，严禁触碰 `3307` 源库、`13306` 或任何外部库）；经临时 defaults-extra-file / stdin 调用本机 `mysql.exe`，`finally` 必删临时文件；**全程严禁向命令行、终端、日志、截图、报告、测试代码或提交信息输出任何账号口令、盐值、哈希、Token 或连接串明文**。
  2. **零破坏独立建模（严禁修改任何存量真实员工账号或存量业务角色）**：在 `13307` 隔离库幂等创建 2 个带 `[E2E-AUTO]` 标记且 `user_name` **不含 `"管理员"`、非 `sys%` 前缀**的辅助账号（与主测试账号同 `ent_id`、绑定有效同企 `org_id`、`def_staff_base` 独立员工行、`sm_user.user_type = 3`、`property = 2`、`lock_state = 0`、`curr_login_times = 0`、`state = 1`、`delete_mark = 0`、`chg_pwd_time = NOW()` 防 90 天强制改密拦截），并配套新建 2 个带 `[E2E-AUTO]` 标记的专属自定义角色（`sm_role.role_type = 2`，经 `sm_role` + `sm_role_menu` + `sm_user_role` 赋权，严禁动存量业务角色）：
     - **`e2e_auto_staff`（低权普通员工测试号）**：角色仅授予基础门户/个人中心（含自 `upper_menu_id = 0` 起的完整祖先菜单链），**绝对不授 `/info/update`、`/bid/manage`、`/project/maintain`、`/car/caruse`、`/system/user`、`/flow/mod` 等任何管理父菜单**；按 `T-0088` 跨账号发起需要仅在可控发起阶段使用或仅授基本流程发起/撤回所需按钮权限（`menu_type = 2`，不授上述管理父菜单）；
     - **`e2e_auto_approver`（审批/考评辅助测试号）**：角色授予流程大厅（`/flow/new`、`/flow/index`、`/flow/waitdeal`、`/flow/dealed` 等自 `upper_menu_id = 0` 起的完整祖先链）及流程流转按钮权限（`menu_type = 2`：`process:inst:finishTask`、`process:inst:backDirect`、`process:inst:toWfApply`、`process:inst:cancelProcess`）与绩效考评入口。
  3. **临时凭据与 `T-0091` 全量清场闭环**：辅助账号口令仅经内存或受 `.gitignore` 忽略的临时 `.env.local` 扩展键传递给 E2E 运行时；`T-0091` 收官时必须彻底清理上述 2 个 `[E2E-AUTO]` 辅助账号、2 个 `[E2E-AUTO]` 专属角色、对应 `def_staff_base`、`sm_user_role`、`sm_role_menu`、`sm_user_token`、关联的 `stm_user_online` / `stm_login_log` / `stm_sys_log` / `queue_sms` / `stm_file_operation_record` / `[E2E-AUTO]` `stm_msg` 及全部 `[E2E-AUTO]` 业务测试记录（显式豁免历史单条 `wfInstId=1537304693055488`），并移除临时 `.env.local` 扩展键。
- 状态：已定（Owner 批准 + Carbon 规划评审 `MF-1` 核定，2026-11-25）

### D25.4 `13307` 隔离库 `stm_msg_receive` 历史孤儿行误清事故裁定与清场规程收紧（D25 子决策）
- 日期：2026-11-26
- 背景/依据：Phase 3 收官卡 `T-0091` 二轮首次试跑（`sm_user.source=1` 排查轮）收尾阶段，因清场脚本对 `stm_msg_receive` 使用宽泛的“无主孤儿行”删除条件（`msg_id` 在 `stm_msg` 无对应父行）而非仅按本轮新增父行主键成对删除，导致将本机 `13307` 隔离验收库快照中既有的 `129,338` 条非 `[E2E-AUTO]` 无主历史孤儿行一并清除（`316,852 → 187,514`），在 433 表逐表行数对账时被主动发现并披露。该表原未显式列入 `D25.3` 清场清单；全过程严格锁定本机 `127.0.0.1:13307 / oa_v2_realdata_uat_master_accept_20261011` 隔离快照，未触及 `3307` 只读源库与生产环境。Carbon 门禁 #4（`M2`/`M3`）要求正式裁定并修订清场规程。
- 决策结论：
  1. **接受 `13307` 隔离库现状**：Owner 正式接受上述 `13307` 隔离快照 `stm_msg_receive` `129,338` 条无主历史孤儿行清除结果，无需重刷 `13307` 镜像。经门禁 #4 `M3` 授权一次性只读 `SELECT COUNT` 复核实证（见 `docs/archive/checklists/phase3-final-acceptance.md` 第十节附录，运维与清场铁律已汇总至 `docs/handbook/07-destructive-testing-and-gray-release.md`）：`stm_msg = 189,694`、`stm_msg_receive = 187,514`、`stm_msg_receive` 无主孤儿行 `= 0`、`sm_file` `[E2E-AUTO]` 残余 `= 0`、历史豁免单 `inst_wf_info (1537304693055488)` 与 `fm_process_inst (1537304700059648)` 各 `1` 完整留存。
  2. **清场规程永久收紧（补充并约束 `D25.3` 第 3 条）**：
     - 显式将 `stm_msg_receive` 补列进 `D25.3` 允许清场表清单；
     - **精确作用域铁律**：一切针对 `13307` 隔离库的自动化清场，**仅限删除本轮产生且带 `[E2E-AUTO]` 标记的行及其按父表主键（如本轮捕获的 `msg_id`、`wf_inst_id`、`proc_inst_id`、`file_id`、辅助账号 `user_id`/`staff_id`/`role_id`）精确成对关联的子行**；
     - **严禁宽泛条件**：**严禁按孤儿、无主（`LEFT JOIN ... IS NULL`）或无限定时间窗等宽泛模糊条件清理任何存量数据**；
     - **前后计数留档**：每次写库清场前后均须先计数留档核对，出现任何非预期行数偏差立即中止并上报主控与 Owner。
- 状态：已定（Owner 拍板，2026-11-26）

### D26 收官专项行动五阶段总纲（代码质量 + 前后端安全 + 独立 App 解耦 + 后端重写债 + 破坏性验证 + 7 册权威活文档）
- 日期：2026-11-23
- 背景/依据：Wave 1～3 完成全站 36 个业务模块 / 260 个 `*View.vue` 视觉升级与实网巡检（`8880209`）后，进入正式灰度上线前的最终工程加固与架构资产沉淀阶段。经主控起草五阶段总纲并拉起 `Gemini 4 Carbon (High)` 穿透源码独立评议（`[STAGE_PASS]`），Owner 正式批准定板。
- 决策结论：
  1. **五阶段路线图（`T-0073`～`T-0095`）**：依次推进 Phase 0 全仓只读体检定标 → Phase 1 `src/api/` 强类型防腐层三级收口与 `tests/` 假强转清零 → Phase 2 前端安全纵深加固 + `src/core/platform/` 独立 App 薄适配 + 克制质量整改与双主题换皮实证 → Phase 3 `14930` 多角色真写库 + 安全反向渗透 + 真 CSP 响应头破坏性验证 → Phase 4 历史过程工单两步无断链归档 + `docs/handbook/` 7 册权威活文档收官。
  2. **七项硬性红线**：严守 Rule of Three（禁造黑盒 JSON 万能表单引擎）；根治富文本/上传 `?token=` 落库泄露等前端安全隐患并对后端做 100% 只读安全穿透审计（`@security-debt(SEC-xxx)`）；克制收口浏览器耦合至 `src/core/platform/`（零重型跨端包，支持运行时动态换服与异步文件保存）；按 36 模块 100% 覆盖底层接口输出后端重写蓝图（`@backend-debt(BD-xxx)`，严防旧 `ShiroConfig` `/api/**=anon` 陷阱）；清洗纯旧 Vue 2 行号注释但 100% 保留业务规则说明；日常默认启用标准满血算力并发（夜间可按需切静音档）；每一阶段规划与交付强制经 `Gemini 4 Carbon (High)` 只读审查 `[PASS]`/`[STAGE_PASS]` 方可放行。
- 状态：已定（Owner 批准，2026-11-23）

### D27 解禁在用合同审批流程迁入（修订 D9）
- 日期：2026-11-30
- 背景/依据：灰度验收阶段 Owner 巡检新建流程大厅（`/flow/new`）发现“合同管理”分类下 8 个在用合同审批流程仍标“旧版办理 ↗”。主控穿透核查旧前端与后端源码确认：全部 8 个在用自营/合作合同流程均指向 `/flow/contractcachetapplynew`（`ContractCachetApplyNew.vue`，1,728 行），且同目录 `/flow/AlterationOfContract`（1,013 行）与 `/flow/LaborSubcontract`（3,043 行）均无 `localhost:5173` 外部子系统耦合、后端 `PccRecordController` / `ProjectContractChangeController` / `LaborSubcontractController` / `ContractGenerateController` 齐备；而同批原标暂缓的 `ProjectMaterialPurchaseContractApply.vue`（`getDetail() {}` 空方法、无保存提交后端）与 `ContractApproval.vue`（硬编码 `localhost:5173` iframe + `setTimeout` 模拟）属于未完工原型。
- 决策结论：
  1. **解禁 3 条在用合同流程**：将 `/flow/contractcachetapplynew`、`/flow/AlterationOfContract` 编入 `T-0099`，将 `/flow/LaborSubcontract` 编入 `T-0100`（串行于 `T-0099` 合入之后），统一接入 `src/flow/` 框架、电子签章组件与 `@/core/platform/files` 安全 Word 导出，并随各自工单合入逐步移出 `DEFERRED_LEGACY_FLOW_PATHS`；全站迁移流程表单数将由 77 张增至 80 张。
  2. **保留 8 条未完工原型/外部子系统路由继续暂缓**：`/flow/ProjectMaterialPurchaseContractApply`、`/flow/ContractApproval`、`/contractManageRouter`、`/contractManageRouter/SubsystemRedirect` 与 `/documentManage/*`（4 条）维持 `暂缓` 不迁移。
- 状态：已定（Owner 确认，2026-11-30）

### D28 视觉质感、交互动效与产品体验跃迁专项总纲（`T-0101`～`T-0109`）
- 日期：2026-12-01
- 背景/依据：`T-0098`～`T-0100` 合入后全站 316 条在用业务路由（含 80 张流程表单）已完成功能重写。主控通过 14930 隔离验收栈执行全站纯只读扫雷（0 `console.error` / 0 `pageerror` / 0 HTTP≥400 / 0 横向溢出）与 55 张 1440×900 高清实拍，经三路并行视觉审计、Claude Opus 5.5 跨厂异构终审与 Gemini 4 Carbon 全仓代码根因测绘，确立从“功能完工”跃迁为“审美克制高级、动效丝滑、有宏发路桥品牌气场与人情味的标杆产品”的整体方案。
- 决策结论：
  1. **8 项实锤 P0 视觉/交互硬伤全量清零**：
     - `P0-1` 全局 `ElMessage` 经 `App.vue` `ElConfigProvider` 统一设 `:message="{ offset: 72 }"`，消除撞击 60px 顶栏搜索框，并删去切主题冗余 Toast；
     - `P0-2` **安全防泄密优先（方案 A）**：保留水印在顶层（`--z-watermark: 9000`）守护弹窗截屏追溯，同步将画布单元放宽至 `400×240`、浅/深透明度降至 `0.045 / 0.055`（同时修正 `EvaluatorScoreDetailPanel.vue` 异常 `z-index: 1010 → 35`）；
     - `P0-3` 删除首页 KPI 卡穿模压字的 3 段静态假波浪 SVG，修复星夜深色下首页蓝条与登录页主按钮对比度塌陷（深色主按钮提至 `#2563EB` AA 达标 `≥ 5.2:1`）；
     - `P0-4` 流程绘制器 `WfDiagramDesigner` / `wfDiagramGeometry` 改为按文本自适应节点宽兼容存量紧凑坐标，新增缩放/居中条与非破坏性「一键重排」并修复工具箱背景与孤字折行；
     - `P0-5` `OaTable` 补齐表头 `nowrap` 与固定列滚动柔和阴影，修复 `/flow/control` 首列空白（改为 `:disabled`+Tooltip+补全选）、流程中心列宽与全页签标题搜索及签章/付款/出入库列宽裁切；
     - `P0-6` 考勤管理 `useMonthAttendance.ts` 无筛选词时不传空串 `staffName`/`orgName`（避免触发后端 `AttendanceHandle.java:623-636` 模糊分支导致空列表却返 `total=123`），修正文本列左对齐；
     - `P0-7` `element-theme.scss` 覆写深色 `.el-empty` 变量，`chartPalette.ts` 补齐 ECharts 滚动图例 `pageTextStyle` / `pageIconColor` 深色令牌；
     - `P0-8` 新增 `<OaErrorState>` 与 `OaTable` `error` 态（含重试与一键报错）消除 `-1` 伪装假空态，收敛裸“未知错误”文案，补齐 `/info/detail`、`/bid/detail`、`/bid/edit` 无参友好引导与标题修正。
  2. **品牌门面与工程实景图融合（风控从严）**：
     - 永久淘汰海外划线制式图 `p02`；暂不上载分辨率不足或含沪昆高铁桥构图争议的 `p09` 与带贴图穿帮的 `p01`；首发启用 `p05`（S305）+ `p03`（内蒙牙根偏右裁切避开路面裂缝）本地 WebP 与 **「每日一景」策略**（`dayOfYear % n`，首次固定 `p05`，单图 LQIP + 20s 一次性缓推 `scale 1→1.04`，不循环无进度条），未核实项目信息的图不编造铭牌（留可选 `caption` 配置位）；
     - 登录页左上统一红白 `<BrandMark />` 标志、摘除 `/next/` 技术路径词、标语统一全角逗号「取精用宏，踔厉奋发」与 4 向海军蓝 Scrim（`tokens.scss` 纯 rgba 字面量，文字区对比度 `≥ 4.5:1`）；
     - 首页蓝条退场重复矢量桥，采用 `p10` 航拍互通条带离线制作的浅/深双色调 WebP（`≤ 90KB`）右置羽化溶入，右侧克制竖排品牌标语。
  3. **首页压高去噪、60px 顶栏降噪与人情味**：
     - 首页蓝条压至 `160px`、KPI 卡压至 `104px` 让首屏多露 2 行待办，第 4 卡改「我的常用」（直连 `T-0098` 前 3 标星流程），待办等待时长改灰/琥珀/红三级降噪，蓝条引入动态时段问候 + `waitDealCount` 真实摘要 + 2026–2030 预计算施工节气/周五胶囊；
     - 60px 顶栏升级醒目「问题反馈」轻胶囊（无呼吸灯、灰度前 14 天一次性小点）与 `Ctrl+K` 全局命令面板，移除 `/flow/new` 重复 `/` 角标、移除侧栏重复用户卡与底部 `/next/` 卡（切岗/返回旧版/新版导览收入右上头像菜单），修复 `首页/主页` 面包屑、「流程/工作流」同图标与子路由侧栏高亮；
     - 首次登录 3 步聚光灯引导（命令面板 → 问题反馈 → 星夜主题，经 `swStorage` 按 `userId` 记已读），`/flow/new` 首次进入就地展示标星气泡；撤除流程页头重复反馈按钮，统一由顶栏注入流程上下文。
  4. **星夜深色 4 级明度阶梯、克制微动效与表单/详情/日志标杆**：
     - 星夜深色确立 `#0B1220` / `#111A2E` / `#162238` / `#1C2A44` 4 级明度阶梯、AA 达标 `#2563EB` 主按钮、低饱和语义浅底与 `--icon-tertiary: #7B8AA5`；
     - 动效严守 `DEF-P3-004`（`.route-stage` 仅 140ms 淡入、禁 `out-in`/禁祖先 `transform`，遮罩纯色海军蓝无毛玻璃、禁小整数滚数字与表格错峰，全尊重 `prefers-reduced-motion`）；
     - 流程公共框架新增 40px 单行 `<FlowMetaStrip />`、竖向审批时间轴 `FlowLogPanel`、`FlowNavRail`（`0 / N 必填`+单节滚动高亮）、`FlowActionBar`「定位下一项必填 →」与安全按钮间距、显示态 `wfTitle` 去尾 `_` 与中文眉标；项目只读详情（`isScan=1`）升级为头部 3 指标 + 3 列 `ElDescriptions` 档案卡；`OaDialog` 确立 S/M/L/XL 尺寸阶梯。
  5. **两波次 9 工单流水线（`T-0101`～`T-0109`）**：
     - 第一波公共底座串行合入：`T-0101`（令牌/深色/Toast/水印/暗色图表/动效）→ `T-0102`（公共表格/搜索栏/弹窗/异常态/反馈弹窗）→ `T-0103`（顶栏/侧栏/命令面板/3 步导览/导航寻址）→ `T-0104`（`src/flow/` 公共框架升级）；
     - 第二波业务 5 路物理正交并行：`T-0105`（登录/首页/个人中心）、`T-0106`（流程大厅/监控/绘制器）、`T-0107`（高频大表单收敛）、`T-0108`（考勤/无参详情/项目档案卡）、`T-0109`（高密台账/报表/系统管理/绩效 V2）；
     - 每卡独立 `workspace:"share"` Author + 跨厂只读 Reviewer 绑定 40 位 `HEAD` 审查 `[PASS]` + 主控 squash 合入并复跑八段 `pnpm verify`；全部收官后串行核验 `pnpm build:gray` 并在 14930 隔离栈执行同机位 Before/After 实拍终审。
- 状态：已定（Owner 确认全按推荐执行，2026-12-01）

### D29 D28 实机验收精修与体验二期总纲（`T-0110`～`T-0115` 落地及反馈投递通道搁置裁定）
- 日期：2026-12-02
- 背景/依据：D28（`T-0101`～`T-0109`）合入并部署至 14930/5174 供 Owner 实机验收后，Owner 针对字体清晰度、左侧菜单点击死区、切页过渡与进度条、顶栏显眼切回旧版、公司真红标与公司全称、首次流程导览、新建流程分类悬浮快选、流程表单速览模式、右栏审批日志、A4 精简打印及首页红头文件归并四宫格提出 13 项实操反馈。经架构只读测绘与 Owner 逐项拍板（**2A / 3A / 4A**），确立两波 6 张工单（`T-0110`～`T-0115`）并明确反馈投递通道跨仓改动暂缓策略。
- 决策结论：
  1. **公共底座 Wave 1 串行三卡（`T-0110` → `T-0111` → `T-0112`）**：
     - **`T-0110`（`#8` 全局字体清晰度重构与分层毛玻璃令牌底座）**：移除 `body` 无条件 `-webkit-font-smoothing: antialiased`，改为仅在 `2x / 192dpi+` 屏幕启用，恢复 Windows 常规屏原生 ClearType；重排 `--font-family-base`（标准 `Microsoft YaHei` 优先，移出偏细字体）；提浓浅/深双主题墨色阶梯及禁用输入/下拉已填值对比度至 `var(--text-2)`；确立「第 1 层低饱和冷灰底 `--bg: #eef2f8` + 壳层/浮层 `--glass-*` 轻盈毛玻璃 + 第 2 层主体瓷白实体卡」分层令牌（零 `color-mix()`，弹窗/遮罩保持零 `backdrop-filter`）。
     - **`T-0111`（`#1` 选 3A、`#3`、`#10` 选 2A、`#11`、`#12` 导航/动效/品牌/导览升级）**：裁取企业透明原图左侧高清真红标（`105×57` 含 1px 透明抗锯齿边，零混入右侧文字）落盘为 `src/assets/brand/hongfa-mark.png` 并升级 `BrandMark.vue` 圆角瓷白托盘（**3A**）；`SidebarMenuNode.vue` + `AppSidebar.vue` 由外层 `el-menu-item` 整行承接普通左键并保留 `?query` 完整 `target`，对无目标/外链/守卫拦截复位激活态彻底根治点击死区与假高亮；`AppShell.vue` 切回 `out-in` 纯 `opacity`（`90ms` 出/`140ms` 入，严守 `DEF-P3-004`）并新增 `TopbarRouteProgress.vue` `>80ms` 顶栏 `2px` 进度条；在 `src/core/platform/navigation.ts` 新增白名单 `replaceExternalUrl` 并于顶栏搜索框与问题反馈间放置 `↩ 切回旧版` 轻胶囊当前标签页直接切回（**2A**）；首次引导升版为 `oa_onboarding_tour_v2:`，围绕「发起流程 → 审阅与待办 → 全局速搜 → 反馈与主题」4 步重构。
     - **`T-0112`（`#6` 选 4A、`#7`、`#9` 流程双模式/右栏审批日志/A4 精简打印）**：在 `setting.ts` + `useFlowViewMode.ts` 实现 **4A 双场景独立记忆**（填报态 `isFormEdit=true` 默认 `standard`、审阅态 `isFormEdit=false` 默认 `glance`，互不污染），`FlowTabBar.vue` 右侧新增 `[速览 | 标准]` 切换胶囊，经 `flow-shell-glance.scss` 在全站 80 张流程单统一提供紧凑双/三列键值排布；抽离 `useFlowLogs.ts` 单次 `pageSize=50` 共享流程日志源供给右栏内嵌 `<FlowRailLogCard />`、页签 3 `FlowLogPanel` 与底部打印表 `<FlowPrintLogSection />`（独立挂载兼容不变），同步修复 `FlowLogPanel` 耗时黑底 `el-tooltip` 遮挡节点标题问题；重构 `src/styles/print.scss` 声明 `@page A4 portrait 10mm 12mm`，取消 `.form-section { break-inside: avoid }` 消除首屏大空白，跨页签强制展开表单与四列精简审批表，星夜深色打印零循环覆写为纯白底墨黑细线。
  2. **业务正交 Wave 2 并行三卡（`T-0113` / `T-0114` / `T-0115`）**：
     - **`T-0113`（`#1` 选 3A、`#2` 登录页真红标精修与公司全称纠错）**：`LoginPhotoShowcase.vue` 升级 `<BrandMark size="lg" />` 单层瓷白托盘（移除旧 `40×40` 挤压框与重复白底）；`LoginView.vue` 页脚版权全称修正为「江西省宏发路桥建筑工程有限公司」。
     - **`T-0114`（`#2`、`#13` 首页红头归并去重、黄金双栏 `2×2` 重排与全称纠错）**：`HomeHeroBanner.vue` 兜底全称修正为「江西省宏发路桥建筑工程有限公司」；`usePortalHome.ts` 在严守 `POST /busi/index/listInfoByBigCates` 契约前提下将 `bigCate=2/3` 与「红头」归并至 `HomeNoticeCard` 三页签 `[通知 | 公告 | 红头文件]` 并剔除低频冗余栏目（`会议记录`、`收文`）；`PortalHomeView.vue` 移除 `HomeFileCard` 与首页无用 `filedownListApi(0)` 调用，废除 `≥1800px` 三栏空洞规则，桌面端统一黄金双栏并将 `HomeNoticeCard` 并入 `HomeInfoGrid` 形成对称 `2×2` 四宫格（无公告时 3 卡自适应 `is-three-up`）。
     - **`T-0115`（`#5` 新建流程大厅左侧分类毛玻璃悬浮快选面板）**：在 `src/modules/flow/center/` 新增 `useCategoryHoverPopover.ts` 与 `<Teleport to="body">` 毛玻璃悬浮快选面板（`120ms` 展开防抖 / `50ms` 相邻切换 / `180ms` 缓闭、视口底边 `16px` 向上夹紧、`≤5` 单列 / `≥6` 双列、已锁定分类/跨分类搜索/`<1024px`/触屏自动规避、`Esc`/外滚/卸载清理，直达发起与就地标星）。
  3. **`#4` 问题反馈投递通道搁置裁定（预留 `T-0116`）**：
     - 经查后端 `MsgController.java:151-176`（`POST /oa/msg/feedBack`，关联 `BD-171`）硬编码写死 `entId=10L`、`toUserId=1L` 与固定标题「小程序问题反馈」，普通 `sendMsg` 受权限与自发限制，历史邮件定时任务已注释停用。Owner 裁定本轮纯前端闭环暂不跨仓修改后端，搁置 `#4` 投递至 `syshfadmin`/邮箱需求，登记入 `docs/legacy-issues.md` **`LI-198`**，预留 **`T-0116`** 待后续后端联动排期实施。
- 状态：已定（Owner 逐项拍板 2A/3A/4A 与 `#4` 搁置裁定，2026-12-02）

### D30 基于 Flexoki 纸墨色系扩展全站 7 套可实时切换企业主题并设「宣纸墨蓝」为默认主题（`T-0117`）
- 日期：2026-12-02
- 背景/依据：在 `D28` 与 `D29` 确立企业视觉质感与分层毛玻璃底座后，为进一步提升长时办公阅读舒适度并兼顾原「澄空/星夜」使用习惯，批准 `T-0117` 引入 Flexoki 纸墨色系扩展全站主题体系。
- 决策结论：
  1. **7 套受控主题注册与默认主题切换**：`src/stores/setting.ts` 注册 `THEME_PRESETS` 7 套主题——浅色 4 套（默认 `xuanzhi-blue` 宣纸墨蓝、`ivory-blue` 象牙清朗、`xuanzhi-copper` 书卷暖铜、`chengkong` 澄空浅色）与深色 3 套（`obsidian-blue` 曜墨深色、`obsidian-copper` 曜墨鎏金、`dark` 星夜深色）；扩展 `ThemePresetMeta`（`isDark`/`group`/`swatches`/`keywords`），`isDark` 覆盖全部 3 套深色，`toggleTheme()` 兼容既有契约并记忆最近浅/深主题。
  2. **成对令牌与全链路兼容**：`src/styles/tokens.scss` 落地 7 套完整成对令牌（`chengkong` 生效令牌与原 `:root` 100% 等价，严禁 `color-mix()` 与游离变量），新增 14 项恒定双色预览令牌（`--theme-swatch-*`）与 7 项恒定打印白纸墨黑令牌（`--print-*`）；`element-theme.scss`、`print.scss`（全 7 套主题强制白纸墨黑且零循环引用）、`chartPalette.ts`（暗色判定覆盖 3 套深色）及 `HomeHeroBanner.vue`（仅叶子 `.hero-backdrop-img` 绑定 `--hero-photo-filter`，严守 `DEF-P3-004`）全链路对齐。
  3. **四处一键实时切换入口**：新建 `TopbarThemePicker.vue` 替换顶栏单按钮（双分组毛玻璃下拉 + 双色圆点 + 240ms View Transitions + 桌面壳 overlay `no-drag` 豁免），同步升级 `LoginView.vue` 右上角 7 主题下拉、`useCommandPalette.ts` 自动遍历 `THEME_PRESETS` 注册 7 主题直达命令与 `CurrUserQuickPrefs.vue` 7 主题紧凑色卡网格。
- 状态：已定（`T-0117` 合入并通过 `pnpm verify` 与 `pnpm build:gray` 终验，2026-12-02）

### D31 全站内置自托管华为 `HarmonyOS Sans SC` 分片屏显字体、设「象牙清朗」为默认主题并落盘字体合规声明（`T-0118`）
- 日期：2026-12-02
- 背景/依据：为消除全站中西文与数字字体混排割裂（`Segoe UI` / `Bahnschrift` 与汉字字高粗细不齐）并解决纯白与过暖纸底的折中问题，批准 `T-0118` 在零外部 CDN 依赖前提下内置自托管华为 `HarmonyOS Sans SC` 按需分片 WebFont，同时将全站默认主题切换为「象牙清朗（`ivory-blue`）」并落实软件内与构建产物的版权合规声明。
- 决策结论：
  1. **内置自托管 `HarmonyOS Sans SC` 按需分片 WebFont**：引入 `harmonyos-sans-sc-webfont-splitted@1.1.0`，通过 `src/styles/harmonyos-font.scss` 仅按需加载 `400/500/600/700` 四档常用字重（328 片本地 `.woff2`、`unicode-range` 分片、`font-display: swap`，统一映射为 `font-family: "HarmonyOS Sans SC"`，零外部 CDN 地址，兼容 `/` 与 `/next/` 灰度路径）；`src/styles/tokens.scss` 将 `--font-family-base` 与 `--font-family-num` 均调整为 `'HarmonyOS Sans SC'` 领衔，移除 `Segoe UI` 首位与 `Bahnschrift`。
  2. **默认主题切为「象牙清朗（`ivory-blue`）」与速览对比度收深**：`src/stores/setting.ts` 将 `DEFAULT_THEME` 改为 `'ivory-blue'`，浅色组首位排 `ivory-blue`「象牙清朗」、次位排 `xuanzhi-blue`「宣纸墨蓝」；`src/styles/tokens.scss` 将 `:root` 默认令牌对齐 `ivory-blue`，独立保留 `html[data-theme='xuanzhi-blue']` 与 `html[data-theme='xuanzhi-copper']` 原味宣纸块，并将暖浅色三套（`:root`/`xuanzhi-blue`/`xuanzhi-copper`）`--readonly-label` 收深至 `#474642`。
  3. **华为字体许可协议合规声明**：落盘 `public/fonts/HARMONYOS-SANS-LICENSE.txt`（随 Vite `dist/` 打包发布），并在 `src/modules/personal/components/CurrUserQuickPrefs.vue` 色卡网格下方增加浅灰小字署名说明（`var(--font-size-mini)` / `var(--muted)`）。
- 状态：已定（`T-0118` 合入并通过门禁与 `pnpm build:gray` 终验，2026-12-02）

### D32 全站四档无损字号与控件比例自适应体系及默认 `110% 舒适` 档裁定（`T-0119`）
- 日期：2026-12-02
- 背景/依据：为兼顾高分辨率大屏常规办公阅读舒适度与不同年龄/视力员工的个性化密度诉求，批准 `T-0119` 在全站落地四档纯 CSS 自定义属性无损字号与控件比例自适应体系，并将默认比例设为 `110% 舒适` 档。
- 决策结论：
  1. **四档比例与默认 `110% 舒适` 档**：`src/stores/uiScalePresets.ts` 与 `src/stores/setting.ts` 注册四档受控字号比例——`compact`（95% 紧凑）、`standard`（100% 标准）、`comfortable`（110% 舒适，设为 `DEFAULT_UI_SCALE` 默认值）、`large`（120% 大字）；经 `swStorage` `'uiScale'` 持久化，先写 `document.documentElement.dataset.scale` 再更新响应式状态，被动登出 `resetToDefault()` 仅复位内存态与 `dataset.scale` 不回写磁盘（严守 `SEC-032`）。
  2. **纯 CSS 令牌无损缩放与打印/窄屏防越界**：全仓严禁 `zoom` 或违反 `DEF-P3-004` 的容器 `transform: scale()`；`src/styles/tokens.scss` 在 `:root` 与 `html[data-scale='compact|standard|comfortable|large']` 完整定义 13 项排印、控件与宽度令牌，经 `src/styles/element-theme.scss` 桥接 9 项 `--el-font-size-*`/`--el-component-size*` 并覆写内联像素控件；`<=540px` 窄屏自动收束大字上限保障 `375px` 零横向越界；`src/styles/print.scss` 在 `@media print` 下锁定紧凑公文字号与 `--glance-label-width: 96px` 免疫大字缩放。
  3. **四处实时切换入口齐备**：打通顶栏 `TopbarThemePicker.vue`、登录页 `LoginAppearanceMenu.vue`、个人中心 `CurrUserQuickPrefs.vue` 与命令面板 `Ctrl+K`（`commandPaletteModel.ts` / `useCommandPalette.ts`）四处实时切换入口，全流程组件严格控制在 400 行阈值内。
- 状态：已定（`T-0119` 合入并通过门禁与 `pnpm build:gray` 终验，2026-12-02）

### D33 宏发路桥品牌 Logo 方案 B 升级（零白框 1:1 矢量高清红标 + 登录页官网同款全称横排，修订 D29 3A，`T-0120`）
- 日期：2026-12-03
- 背景/依据：为消除原 `D29` 3A 裁取 `hongfa-mark.png` 位图在高分屏与侧栏缩放下的发糊及白色圆角底框割裂感，同时在登录页落地官网同款公司全称横排视觉识别，批准 `T-0120` 实施品牌 Logo 方案 B 升级。
- 决策结论：
  1. **零白框 1:1 官方几何矢量红标**：删除 `src/assets/brand/hongfa-mark.png`，新增纯矢量 `src/assets/brand/hongfa-mark.svg`（`viewBox="0 0 103 55"`、官方红 `#C4261D`，零外部资源依赖）；`src/components/BrandMark.vue` 移除 `.brand-default-plate` 白色圆角底框与固定内边距改为透明直出（22px / 28px / 42px），完整保留动态企业 `logoId` 经 `protectedMedia.ts` 渲染、报错回退与切号复位机制。
  2. **深色主题微柔影令牌与层叠隔离**：`src/styles/tokens.scss` 在 `:root`（浅色 `none`）、`obsidian-blue` / `obsidian-copper` 公共块与 `dark` 星夜深色块补齐 `--brand-mark-drop-shadow` 与 `--login-brand-mark-drop-shadow`（严禁 `color-mix()`）；`filter` 仅挂载于叶子 `<img>`，严守 `DEF-P3-004` 层叠污染防线。
  3. **登录页官网同款全称横排与窄屏收束**：`src/modules/auth/components/LoginPhotoShowcase.vue` 左上角品牌区落地「江西省宏发路桥建筑工程有限公司」+「HONGFA ROAD & BRIDGE · OA 协同办公平台」官网同款横排布局，并在 `<=540px` 窄屏收束至 `34px / 15px / 10px` 保障 `375px` 视口零横向溢出。
- 状态：已定（`T-0120` 合入并通过门禁与 `pnpm build:gray` 终验，2026-12-03）

### D34 首页横幅全员「时段 × 季节」日常暖心话与全新页面 6 步首次导览升级（`T-0121`）
- 日期：2026-12-03
- 背景/依据：首页横幅第 2 行原展示待办汇总文案与下方 `[处理待办]` 按钮徽标重复，且随 `T-0117`～`T-0120` 落地 7 套主题、四档字号比例、切回旧版与意见反馈等新特性，原有 4 步首次导览已无法完整覆盖全新页面核心能力，批准 `T-0121` 同步完成首页横幅文案重构与 6 步聚光灯导览升级。
- 决策结论：
  1. **首页横幅全员「时段 × 季节」日常暖心话**：新增 `src/modules/home/composables/homeWarmCopy.ts` 并由 `homePresentation.ts` 统一 re-export `resolveDailyWarmCopy`（保留 `formatWaitDealSummary`），按公历月份严格映射四季防跨季错配，覆盖 7 精准时段池与 `11:00–11:59` 独立 5 句隔天偶遇午饭话题（`12:00` 后清零），按 `(dayOfYear + slotPrimeOffset) % pool.length` 实现同日同时段稳定轮换；`HomeHeroBanner.vue` 第 2 行切换展示暖心话并完整保留下方 `[处理待办]` 真实待办徽标与第 3 行节气/节日/周五关怀胶囊。
  2. **全新页面 6 步首次导览升级与「上一步」回退**：将 `src/layouts/composables/onboardingTourSteps.ts` 从 `useOnboardingTour.ts` 拆出并统一 re-export（均 ≤400 有效行），存储前缀升版至 `oa_onboarding_tour_v3:`；升级为 6 步导览（`sidebar-nav` 右侧弹出 → `flow-start` → `flow-todo` → `command-palette` → `appearance-scale` 框住 `[data-tour-target="theme"]` 介绍 95%～120% 四档字号与 7 套主题 → `feedback-legacy`），补齐 `findPrevVisibleStepIndex` / `canGoPrev` / `prevStep` 与 `OnboardingTour.vue`「上一步」描边次按钮（纯令牌、零 `backdrop-filter`）及 `AppTopbar.vue` 透传。
- 状态：已定（`T-0121` 合入并通过门禁与 `pnpm build:gray` 终验，2026-12-03）

### D35 登录页全屏 5 帧精选工程实景慢推镜轮播与方案 B 品牌入框悬浮卡片升级（`T-0122`）
- 日期：2026-12-03
- 背景/依据：为进一步强化企业门面视觉气场并落实领导与 Owner 选定的方案 B（品牌红标与公司全称入框、去冗余标签与预览按钮），批准 `T-0122` 将登录页由左右硬分栏升级为全屏精选实景慢推镜轮播加右侧悬浮卡片。
- 决策结论：
  1. **全屏 5 帧精选实景慢推镜轮播**：新增转码 `login-dongpo.webp`、`login-s422.webp`、`login-qingtongxia.webp` 并与既有 `login-yagen.webp`、`login-s305.webp` 组成 5 帧静态清单（含 base64 WebP LQIP），实现 8s 自动 1200ms 交叉淡化、`+0.035` 轻度 Ken Burns 慢推镜、左下项目铭牌与可点击胶囊点、切后台暂停、`prefers-reduced-motion` 静帧保护及加载失败矢量桥兜底。
  2. **方案 B 品牌入框悬浮卡片与全屏构图**：左上释放为极简英文眉标，右上升级半透明深色玻璃外观胶囊（保留 7 套主题与四档字号实时切换）；右侧悬浮登录卡顶部采用横排零白框矢量红标 +「江西省宏发路桥建筑工程有限公司」+「OA 协同办公平台」/ 分割线 /「账号登录」，移除蓝色 `HONGFA OA` 字样与免登文件预览按钮 UI，同时严格保留 `/notLoginOnlineFilePreview/Index` 路由与白名单；在 `tokens.scss` 全部 7 套主题成对补齐 `--login-*` 令牌并保障 `375px` 窄屏零横向溢出。
- 状态：已定（`T-0122` 合入并通过门禁与 `pnpm build:gray` 终验，2026-12-03）

### D36 左侧导航菜单栏「六域单栏增强版」重组与 Owner 菜单展示口径裁定（`T-0123`）
- 日期：2026-12-07
- 背景/依据：原左侧侧栏在单一「工作空间」下平铺 20 余个一级模块，个人日常入口与后台配置混排、缺乏常用置顶与侧栏快筛，且存在停用入口残留与目录层级过深问题；经高保真交互原型评审与 Owner 两批实机口径拍板，批准 `T-0123` 在零改动后端权限树前提下完成前端视图层系统整理。
- 决策结论：
  1. **六大分域单栏重组与默认全折叠**：在 `sidebarDomains.ts` / `useSidebarPrefs.ts` / `AppSidebar.vue` 中将已授权一级菜单按固定顺序归入 **日常办公 / 行政 / 人资 / 工程 / 财务 / 系统** 6 大可折叠分域（无授权空组自动隐藏，单模块分域直接列出页面，桌面 `72px` 折叠态展示授权一级图标防空白，品牌区支持点回 `/index/mfindex`）；首次进入 6 组默认全部折叠、仅展开顶部「我的常用」，分域展开状态与常用收藏按 `userId` 经 `@/core/platform/storage` `getActiveLocalBacking()` 独立持久化（退出登录不丢失）。
  2. **「我的常用」独立置顶区与无 `v-html` 顶部快筛**：`SidebarFavoritesSection.vue` 独立于 `<el-menu>` 渲染避免重复 `:index` 冲突，未自定义时仅从当前账号已授权叶子菜单预置「新建流程（`/flow/new`）」与「待办事项（`/flow/waitdeal`）」（上限 8 项，自定义清空后不复活，透传 `data-tour-target` 兼容 6 步导览）；顶部快筛输入时临时展开匹配分域与祖先子树，经 `sidebarFilter.ts` 纯函数分段 + `<mark>` 渲染高亮（零 `v-html`），清空即还原原折叠态，完整保留 `D29 #11` 整行热区与防假高亮复位。
  3. **Owner 2026-12-07 菜单裁剪/重排/改名裁定与图标消歧**：在 `sidebarMenuRules.ts` / `sidebarMenuTransform.ts` 落地纯前端菜单展示规则——隐藏停用入口 `技术中心`、`菜系添加`、`入退宿申请`、`请款单申请`、`建造师证照费用审批`；将 `物资管理` 与 `文件下载权限申请`（原 `文件权限申请记录`）归入 `行政`；将流程配置类页面（含 `/flow/newmod` `新建流程【模板】` 与原 `工作流`）抽取归并为「系统 › 流程配置」；将 `系统文件操作记录`（`/system/fileoperationrecord`）迁入 `系统管理` 末尾；拍平 `行政管理` 一级目录；一级 `信息管理` 显示为 `公文信息`；并在 `menuIcon.ts` 区分 `信息交流` 与 `信息管理` 图标。
- 状态：已定（`T-0123` 合入并通过八段 `pnpm verify` 与串行 `pnpm build:gray` 终验，2026-12-07）

> 规则：① 每条新决策从 D26 起先入汇总表再展开详情；② Owner 拍板后状态改「已定」并补日期；③ 本文档由主控维护。
