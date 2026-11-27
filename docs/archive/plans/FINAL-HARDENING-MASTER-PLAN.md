# `oa-web` 收官专项行动：整体五阶段总纲与分步骤落地方案（v1.1 正式定板）

> **编制与总控**：主控（Controller）  
> **独立架构与安全评议**：`Gemini 4 Carbon (High)` → **`[STAGE_PASS]`**（2026-11-23，已完整合入 `MF-1`～`MF-9`、`SE-1`～`SE-5` 及 Owner 算力并发策略）  
> **Owner 拍板状态**：已批准（2026-11-23，对应 `docs/decisions.md` `D26`）  
> **基线锚点**：`D:\hf-project\oa\oa-web` 本地 `main` @ `8880209654d8d93e4f8ab7c63761e7549cb9640a`（36 个业务模块 / 260 个 `*View.vue` / 365 份单测 / 6,252 用例全绿）  
> **任务卡编号区间**：承接既有 `T-0001` ～ `T-0072`，本专项行动统一编制 **`T-0073` ～ `T-0095`（共 23 张标准任务卡）**  
> **台账单一事实源**：保留 `docs/legacy-issues.md`（`LI-001` ～ `LI-186+` 历史兼容裁定），新增源码双向锚点 **`@backend-debt(BD-xxx)`**（归口第 6 册新 REST 契约）与 **`@security-debt(SEC-xxx)`**（归口第 4 册安全审计与基线）

---

## 一、专项行动总目标、七大治理红线与算力双档策略

1. **防改不动 & 防过度设计（Rule of Three 铁律）**：
   - 严守「跨业务模块 `0` 乱 import」「`src/` `0 any` / `0` 硬编码色值」与「77 张流程表单各自独立清晰的 `View + Composable`」；**严禁发明黑盒 JSON 万能表单配置引擎或大一统上帝组件**。
   - 仅当跨模块重复代码**真正同构 ≥ 3 处且变更同频**时才下沉收敛；2 处业务演进独立的相似弹窗保持自治。
2. **前后端安全纵深防御（贯穿 Phase 0～4）**：
   - **前端**：闭环根治 **富文本/上传控件将当前登录人明文 `?token=` 拼入 HTML/JSON 落库导致跨用户会话泄露与 2h 裂图（P0）**、`sanitizeHtml` DOM Clobbering 与 CSS `url()` 外带、`quillCompat` 未净化直通、登录 `?redirect=//` 与 `/\` 开放重定向及数组参数崩溃、46 条 `IGNORE_AUTH_PAGES` 前缀碰撞、登出内存/缓存残留、只读态 PII 脱敏（支持授权详情按需显隐，零污染编辑 `v-model`）、`pnpm audit` 与**真实 HTTP CSP 响应头零违规就绪**。
   - **后端（100% 只读穿透审计）**：覆盖全部 215+ Controller/Rpt（共 2,894 个 Java 类）、Service、Entity、Shiro/MVC 配置与 384+ 份 MyBatis XML，重点清查已实锤及潜在高危面（免登文件申请自审批+路径穿越、选岗接口免密签发任意账号 Token、JSON `XssFilter` 因 `charset=UTF-8` 100% 旁路失效、e签宝回调零验签、上传 HTML/SVG 同源执行、内嵌 `kkFileView` SSRF、`${}` 注入、IDOR/`ent_id` 逃逸、Mass Assignment、`LI-171`② AES 密钥缺陷等），统一编号 `SEC-xxx`。
3. **克制的独立 App 架构解耦（薄适配层、零重型跨端包）**：
   - 不引入 Electron / Tauri / Capacitor 重型依赖，在 `src/core/platform/` 建立轻量平台桥（**支持打包后运行时动态切换私有化后端地址**、异步 `Promise` 文件保存适配移动端 WebView、11 处免登预览 `window.open` 跨端收口、受保护图片 Blob ObjectURL 过渡、可关停 C-Lodop 本地端口探针的 `PrintAdapter`、`hash/history` 路由模式配置与安全区令牌），并在后端重写蓝图中明确去浏览器化契约。
4. **后端重写债做深做透（100% 接口覆盖门禁）**：
   - 交付「系统性坏设计总纲 + 36 模块逐接口重写契约与绞杀者过渡方案」，通过 `scripts/check-debt-anchors.mjs` 静态提取 `src/api/**` 全部底层请求调用点，强制验证 **100% 接口映射覆盖率与双向零断链**。
5. **精细化考古注释清洗（禁整行盲删）**：
   - 仅剥离纯旧 Vue 2 行号考古噪音；**凡同一句中包含业务规则、异常哨兵、`LI-xxx`/`Dxx` 口径的说明必须完整保留语义或转化为 `@backend-debt(BD-xxx)` / `@security-debt(SEC-xxx)`**。
6. **双档算力并发策略 & 会话隔离底线**：
   - **日常标准满血档（默认）**：充分释放本机硬件算力——单任务卡内启用 **3 个物理正交 Subagent**（或按卡授权更多只读分片）并行执行，跨无依赖正交任务卡支持 **2～3 个独立 worktree 会话并行推进**，离线 `pnpm verify` / Vitest 正常满速运行（并在 Phase 1 消除 `pnpm verify` 重复跑两次 `vue-tsc -b` 的冗余耗时，提速约 35%）。
   - **夜间静音档（Owner 休息时段按需口令切换）**：收敛至 1～2 路轻量并发、错峰串行执行重型编译，抑制风扇高转噪音。
   - **三角色与 Git 铁律**：主控会话常驻 `main` 负责规划、出卡、台账维护与调度 Carbon 阶段门禁；具体 `T-xxxx` 另开独立 Worker / Reviewer 会话执行；**严禁未经 Owner 明确指令执行 `git push`**。
7. **Carbon 全程双门禁**：每一阶段的**规划方案**与**交付成果**均须经 **`Gemini 4 Carbon (High)`** 独立只读审查输出 `[PASS]` / `[STAGE_PASS]` 后方可推进。

---

## 二、总体编排拓扑与子目录级防撞编号字典

```mermaid
flowchart TD
  P0["Phase 0：全仓只读深度体检与红线定标<br/>(T-0073 ~ T-0075 | 756处API弱类型 + 全栈安全穿透 + 平台耦合清册)"]
  G0{"Carbon 门禁 #1<br/>Phase 0 清册完备度与子目录号段审查"}
  P1["Phase 1：src/api 强类型防腐层三级收口 & 假 Mock 清零<br/>(T-0076 底座 -> T-0077 高扇出串行 -> T-0078/79 并行 -> T-0080 flow -> T-0081 门禁)"]
  G1{"Carbon 门禁 #2<br/>Phase 1 Java 源码真实对齐与门禁审查"}
  P2["Phase 2：串行安全/App 薄适配底座 + 业务质量收口 & 换皮实证<br/>(T-0082 ~ T-0084 串行公共层 -> T-0085 ~ T-0087 正交业务批 + 门禁)"]
  G2{"Carbon 门禁 #3<br/>Phase 2 解耦克制度、P0安全修复与双主题审查"}
  P3["Phase 3：14930 多角色真写库 + 安全反向渗透 + CSP/App 破坏性验证<br/>(T-0088 ~ T-0091 | 角色会话隔离写库 + 渗透实证 + 真CSP头0违规 + 清场)"]
  G3{"Carbon 门禁 #4<br/>Phase 3 实网证据链与零残留停栈审查"}
  P4["Phase 4：两步无断链文档归档 + 7 份权威活文档体系收官<br/>(T-0092 ~ T-0095 | 归档历史工单 + 7册活文档 + 100%接口锚点对账)"]
  G4{"Carbon 门禁 #5<br/>全项目收官终审 [STAGE_PASS]"}

  P0 --> G0 --> P1 --> G1 --> P2 --> G2 --> P3 --> G3 --> P4 --> G4
```

### 子目录级细粒度锚点号段分配（彻底消除多卡/多 Subagent 并行撞号）

> **门禁避坑铁律**：`scripts/check-hardening-gates.mjs` 规则 4（`scanGateBypass`）扫描未剥离注释的原始源码行，所有 JSDoc 与代码注释中**严禁出现 `eslint-disable`、`@ts-ignore`、`@ts-expect-error` 字面量字符串**！

| 号段范围（`BD-xxx` 与 `SEC-xxx` 同构对齐） | 独占归属范围（精确到 `src/api/` 子目录 / 横切域） |
|---|---|
| **`001 ~ 099`** | 全局横切机制：`001~039` HTTP/序列化/分页/雪花ID（`BD`）与前端全局安全（`SEC`）；`040~099` Shiro/MVC/过滤器/文件/SSO/kkFileView/运维底座 |
| **`100 ~ 199`** | 高扇出公共支撑 API：`sys`(100-119)、`system`(120-149)、`staff`(150-159)、`file` & `file-url`(160-169)、`msg` & `home`(170-179)、`profile-entrust`(180-184)、`info`(185-192)、`signature`(193-199) |
| **`200 ~ 399`** | 流程全域 API：`flow` 根级 `center/inst/task/mod/form-factory/fmConfig/engineManage`(200-249)、`holiday` & `reimburse`(250-264)、`admin-general`(265-279)、`admin-seal-licence`(280-299)、`publish-info`(300-314)、`hr-attendance`(315-329)、`hr-staff`(330-349)、`fin-expense`(350-369)、`project-bid`(370-399) |
| **`400 ~ 499`** | 项目与招投标域 API：`project/core*`(400-429)、`project/ledger*`(430-449)、`project/contract*` & `build`(450-469)、`bid-detection`(470-499) |
| **`500 ~ 599`** | 人事资产财务行政域 API：`crm/hr*`(500-524)、`crm/attendance*`(525-539)、`licence`(540-554)、`car-qual`(555-564)、`drp-material`(565-579)、`financial`(580-589)、`administrator` & `management`(590-599) |
| **`600 ~ 699`** | 统计与绩效全域 API：`stat`(600-624)、`performance-v1`(625-649)、`performance-v2-settings`(650-669)、`performance-v2-eval`(670-684)、`performance-v2-hr`(685-699) |

---

## 三、分阶段实施细则与 23 张任务卡拆解总表

### Phase 0：全仓代码质量 + 前后端安全威胁面 + 浏览器耦合点只读体检与红线定标

- **`T-0073`**（独占输出 `docs/checklists/phase0-code-and-type-baseline.md`）：锁定《36 业务模块 ↔ `src/modules/` ↔ `src/api/` ↔ 旧前端 ↔ Java 后端权威映射表》；精确扫描 `src/api/` 466 处显式 `Promise<unknown>` + 290 处裸 `http.*(` 调用 + `uploadFiles` 弱类型；分类盘点 `tests/` 1,221 处暴力强转与 **20 份通过 `readFileSync` 读 `src/` 源码断言的单测映射表**；完成 Rule-of-Three 同构核验、287 个 `≥ 350` 行文件职责拆分筛选与内联 `style` 动静态分级。
- **`T-0074`**（独占输出 `docs/checklists/phase0-fullstack-security-audit.md`）：前端全量排查富文本/上传 `?token=` 落库泄露、`?redirect=` 开放重定向、46 条白名单前缀碰撞、`sanitizeHtml` / `quillCompat` / ECharts Tooltip XSS 面、只读态 PII 脱敏位、`logout` 清理与 `pnpm audit`；后端只读穿透 2,894 个 Java 类与 384+ 份 Mapper XML（覆盖 `ShiroConfig` 全部 `anon` 陷阱、无 `@RequiresPermissions` 裸接口、IDOR/`ent_id` 逃逸、`${}` 注入、绕过失效的 `XssFilter`/`SqlInjectInterceptor`、文件自审批+路径穿越、选岗免密直登、e签宝回调零验签、`kkFileView` SSRF、弱哈希/AES 密钥与 Mass Assignment），产出按子目录号段编码的 `SEC-xxx` / `BD-001~099` 注册底表。
- **`T-0075`**（独占输出 `docs/checklists/phase0-platform-decoupling-spec.md`）：精确盘点全仓浏览器环境强耦合（静态 `baseURL`、35 处 `window.open`、散落 `location.*`/`localStorage`、`<img :src="buildFileUrlById">`、C-Lodop 动态脚本注入、`document.title`、纯 `:hover` 交互与安全区样式缺口），输出 `src/core/platform/` 跨端薄适配 TS 接口设计规格书。

### Phase 1：`src/api/` 强类型防腐层三级收口 + 假 Mock 清零 + `BD/SEC` 全景标注

- **`T-0076`（串行底座）**：补齐 `src/types/api/` 通用分页 `PageInfo<T>`、`OaEmptyResult`、`preserveResultError` 统一异常守卫；升级 `createFlowFormApi` 第 3 泛型参数；收紧 `uploadFiles` `extraData`；建立 `tests/helpers/` 强类型桩工厂与 `scripts/check-debt-anchors.mjs` 原型。
- **`T-0077`（串行高扇出公共层）**：收口 `src/api/{sys,system,staff,file,file-url,msg,home,profile-entrust,info,signature,index.ts}` 及其公共层/门户/个人中心调用点与单测强转清零，完成 `100~199` 号段标注与接口底稿。
- **`T-0078`（并行域 A）**：收口 `src/api/{crm,licence,car-qual,drp-material,financial,administrator,management}/**`、调用点对账与单测强转清零，完成 `500~599` 号段标注与接口底稿。
- **`T-0079`（并行域 B）**：收口 `src/api/{project,bid-detection,stat,performance-v1,performance-v2-settings,performance-v2-eval,performance-v2-hr}/**`、调用点对账与单测强转清零，完成 `400~499`、`600~699` 号段标注与接口底稿。
- **`T-0080`（串行汇聚层）**：收口 `src/api/flow/**`（77 张流程单与引擎管理）、调用点对账与单测强转清零，完成 `200~399` 号段标注与接口底稿。
- **`T-0081`（串行门禁落锁与构建提速）**：升级 `check-hardening-gates.mjs` 与 `eslint.config.mjs` 锁死 `src/api/**` 零显式/隐式 `unknown`、`tests/**` 零业务强转及 `oa-api.ts` 防手改；增设 `"build:vite": "vite build"` 消除 `pnpm verify` 重复执行两次 `vue-tsc -b` 的耗时。

### Phase 2：前端安全纵深加固 + `src/core/platform/` 独立 App 薄适配 + 克制质量整改与换皮实证

- **`T-0082`（串行公共卡 1）**：落地 `src/core/platform/` 薄适配层（运行时动态换服 `resolveApiBaseUrl()` + 登出 `AbortController`、统一 `storage`、异步 `Promise` `saveBlob` + `openProtectedFilePreview` + 协议白名单外链、`/dlfile` 去冗余 token + `useProtectedFileObjectUrl`、默认关停 C-Lodop 本地端口探针的 `PrintAdapter`、`VITE_ROUTER_MODE` 与 `env(safe-area-inset-*)` 安全区令牌）。
- **`T-0083`（串行公共卡 2）**：根治富文本/上传控件会话 `?token=` 落库泄露（P0）；落地 `sanitizeRedirect` 阻断 `//` 与 `/\` 外跳及数组崩溃；加固 `sanitizeHtml`（剥离 `id`/`name`、禁绝 `style url()`）、`quillCompat` 净化闭环与 `escapeHtml`；新增支持授权详情按需显隐的只读 `<OaSensitiveText>`（零污染编辑 `v-model`）；完成 `pnpm audit` 消缺与生产级 CSP 基准策略。
- **`T-0084`（串行公共卡 3）**：Rule-of-Three 真同构纯函数/状态机/选择器收敛；落地第二套可即时切换并持久化的企业主题预设（含 wangEditor `--w-e-*` 变量映射，全链路零硬编码色值联动）。
- **`T-0085`（业务批次 2A）**：流程全家族（12 个 `flow/*` 子模块）平台 API 收口、精细考古注释清洗、超长文件按自然职责瘦身及关联读源码单测同步更新。
- **`T-0086`（业务批次 2B）**：人事、财务、项目、招投标、证照印章、进销存与行政门户域（18 个模块）平台收口、精细注释清洗、静态内联 `style` 令牌化、只读 `<OaSensitiveText>` 接入及读源码单测同步。
- **`T-0087`（业务批次 2C + 串行门禁落锁）**：系统管理、统计与绩效全域（6 个模块）收口；开启 `src/core/**` 外禁裸 `localStorage`/`sessionStorage`/`document.cookie`/`window.open`/`<a download>` 硬门禁。

### Phase 3：多角色真写库 + 反向安全渗透 + 真 CSP / 独立 App 兼容的全面破坏性验证与缺陷清零

- **实网护栏**：Windows `IsDaemon: true` 保活启停 `14930` 隔离栈；因后端单 `userId` 单活覆盖 Token，实网 E2E 锁定 `workers: 1` 并按角色物理隔离 `BrowserContext`（预检 90 天改密拦截，登出测试置末）；严守 `D25`（禁连续错密 ≥ 3 次锁号、禁读含凭据配置文件、禁改存量非测试数据）。
- **`T-0088`**：多角色（管理员/员工/审批人/考评人）真写库台账 CRUD、跨账号流程「提交→退回→重提→通过→撤回」全闭环（避开受 `LI-171`② 影响的 `ReimburseApply` 撤销）、绩效 V2 全链、文件上传入库零 `?token=` 核验与导入导出魔数校验。
- **`T-0089`**：专项安全反向渗透测试（低权账号越权 URL 直访拦截、`14930` 裸接口与 IDOR 实网探测取证、富文本/备注/Tooltip 存储型 XSS 与 DOM Clobbering 真机注入、`?redirect` 畸形载荷拦截、`LI-088` 过期缓存冷启动深链恢复）。
- **`T-0090`**：`/next/` 灰度预览服注入真实 HTTP `Content-Security-Policy` 响应头验证 `0` 违规、双主题高清实拍、跨域无 Cookie 绝对 `baseURL` 独立 App 模式及 `1680 / 1280 / 375(H5)` 多视口兼容验证。
- **`T-0091`**：实网发现前端缺陷清零与离线回归单测固化、`[E2E-AUTO]` 全量清场（显式豁免历史单条 `wfInstId=1537304693055488`）及停栈四端口（`14930 / 18096 / 16381 / 19021`）释放核验。

### Phase 4：两步无断链历史文档归档 + 7 份权威活文档体系收官

- **`T-0092`**：第一步归档 `T-0001`～`T-0091` 及历史过程文档至 `docs/archive/`（保护 `AGENTS.md` 当前引用与 `swagger-snapshot.json`），建立 `docs/README.md`，交付 `docs/handbook/` **第 1 册《总体架构与工程治理白皮书》**、**第 2 册《全站 36 业务模块全景维护地图》**、**第 3 册《开发规范、组件复用与换皮定制指南》**。
- **`T-0093`**：交付 **第 4 册《前后端安全架构与全量安全审计报告》**（`SEC-xxx` 唯一权威源 + 新后端安全基线）与 **第 5 册《独立桌面端 / 移动端 App 架构解耦与演进指南》**。
- **`T-0094`**：交付 **第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》**（`BD-xxx` 唯一权威源：系统性反模式总纲 + 64 位雪花 ID `string` 序列化契约 + **`ShiroConfig` `/api/**=anon` 网关切流铁律** + 按业务域分卷的 **36 模块 100% 底层接口重写契约全表**）。
- **`T-0095`**：交付 **第 7 册《全面破坏性验证报告与同域灰度发布运维手册》**（含 1 分钟秒级回退预案）；归档 `T-0092`～`T-0095` 等收尾过程文档并原子更新 `AGENTS.md` 与 `docs/roles/*.md`；实跑 `scripts/check-debt-anchors.mjs`（验证 `src/api/**` **100% 接口覆盖率**与双向零孤儿）、活文档 `0` 死链、`pnpm verify` 与 `pnpm build:gray` 全绿收官。
