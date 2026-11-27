# 阶段 0 总结：建仓、全面调查与技术定型

> **阶段 0 正式封版（2026-10-29）**：本文第六部分全部决策项已获 Owner 拍板确认，最终结论写入 `docs/decisions.md`（D6.1~D6.6、D11.1~D11.2、D13~D17），总纲已同步修订至 `docs/MASTER-PLAN.md` v2.1，迁移台账 22 个孤立文件与 `docs/legacy-issues.md` 48 条旧问题均已裁定完毕。阶段 0 完成标准全部达成，项目正式进入阶段 1。
>
> **本文是阶段 0 的汇总结论**，对应总纲 `docs/MASTER-PLAN.md`（v2.0）第 7 节阶段 0 与第 11.1 节启动指令第 4 步「汇总所有 Subagent 结论，写出阶段 0 总结与需要 Owner 拍板的决策建议清单」。
>
> **输入**（均为已完成的阶段 0 产物）：
> - 总纲：`docs/MASTER-PLAN.md` v2.0（重点第 1、4、7、10 节）
> - 专题 A（台账）：`docs/migration-ledger.md`（含独立核对记录）
> - 专题 B（接口与类型）：`docs/phase0-api-and-types.md`
> - 专题 C1/C2（流程框架/流程图/动态表单）：`docs/phase0-flow-and-vform.md`
> - 专题 D1/D2（打印/富文本/全局机制）：`docs/phase0-print-and-globals.md`
> - 决策记录：`docs/decisions.md`（本文编写时同步建立）
> - 问题登记：`docs/legacy-issues.md`（LI-001 ~ LI-048，其中 LI-040 ~ LI-048 为本次汇总补登）
>
> **调查基线（只读）**：旧前端 `D:\hf-project\oa\frontend` @ `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（master，2026-10-12）；后端 `D:\hf-project\oa\backend` @ `94e9638baa44a6ed5886b26d25a4f2a48a36b80d`（master，2026-10-12）。两个仓库工作区均有他人未提交改动，各专题引用行号已核对不在改动范围内（`Summary.vue`/`package-lock.json`、`SmsScheduled.java`/`WechatTokenScheduled.java`/`application.yml`）。
>
> **安全底线**（各专题共同遵守，本次汇总复验）：未修改旧前端/后端/控制仓库任何文件；未启动后端、未连数据库、未访问生产环境、未使用任何凭据；未在 `oa-web` 执行 git commit/push（提交由脚本统一完成）。
>
> **小样目录说明**：所有小样工程、只读脚本、截图与证据日志位于 **`D:\hf-project\oa-worktrees\oa-web-phase0-poc`（仓库外）**，包含 `api-types/`、`flow-chart/`、`dynamic-form/`、`print-editor/`、`globals/`、`ledger-scan/`、`ledger-check/`、`scripts/` 八个子目录及各自 `node_modules`。该目录**不在 `oa-web` 仓库内、不进 git**；各专题文档以绝对路径引用其中的证据。阶段 1~3 采纳某项方案时，把结论与依赖精确版本写入 `oa-web` 正式工程，POC 目录整体归档或删除需 Owner 确认（本次不删除）。

---

## 一、技术定型总表

| 事项 | 推荐方案 | 验证状态 | 对应文档章节 |
|---|---|---|---|
| 富文本 | **wangEditor 5**（@wangeditor/editor@5.1.23 + editor-for-vue@5.1.12）+ **quill 适配层**（加载 ql-* class→内联样式、保存回写）；只读展示页纯展示 + quill 兼容 CSS；备选 Tiptap 3.32.0 | 已实测并复核 | `phase0-print-and-globals.md` 第二部分（2.1~2.7） |
| 流程图只读展示 | **@logicflow/core@2.2.5**（Apache-2.0）只读模式（isSilentMode）；旧 `actInfos/moveInfos` → GraphData 纯函数转换 + 单测；配色按旧渲染注释（释放态=白底+红虚线） | 已实测并复核 | `phase0-flow-and-vform.md` 第二部分（2.1~2.5） |
| 流程模板设计器 | **同一栈** @logicflow/core@2.2.5 + @logicflow/extension@2.3.1（阶段 3 安装）；与旧 GoJS `GraphLinksModel` 保存格式双向转换已单测往返无损；能力等价旧版（不含连线条件） | 已实测并复核（保存格式转换实测；**设计器交互扩展未实测**） | `phase0-flow-and-vform.md` 2.1.5 / 2.3 |
| 动态表单 | **不使用 VForm3**（Vue 3 下实测仅渲染空壳、0 控件），**改用自研轻量渲染层**（942 行原型已用真实结构 formJson 验证 API 同构）；绩效模板设计器路线 A/B/C 待拍板 | 已实测但复核存疑（原型零自动化测试、无差分测试；V1 真实 formJson 未获取） | `phase0-flow-and-vform.md` 第三部分（3.1~3.7） |
| 打印 | **C-Lodop 封装 + 浏览器打印兜底双轨**（printWithFallback）；流程表单打印由 `src/flow/` 框架动作栏统一 + `@media print` 令牌化；收据打印（PrintCore 六种纸型）去留待定 | 已实测并复核（**C-Lodop 真实预览/打印未实测**，本机无服务） | `phase0-print-and-globals.md` 第一部分（1.1~1.7） |
| 接口类型 | **源码 + 旧前端 + 手工补齐为主、dev/test swagger 快照为辅**；swagger2openapi@7.0.8 → openapi-typescript@7.13.0 → tsc（typescript@5.9.3）+ axios@1.21.0；`src/api/` 按后端模块分层；生成层只读 + CI 漂移检查 | 已实测但复核存疑（工具链实测可复现；**运行期产物结构未实测**，小样 swagger 为手写） | `phase0-api-and-types.md`（一~三章） |

**验证状态口径**：
- **已实测并复核**：小样实际跑通（命令与退出码有存档），且独立复核员逐条复核通过（复核意见已处理并有回执记录）；
- **已实测但复核存疑**：小样实测跑通，但独立复核员提出了**尚未完全消除的疑点**（证明力边界、口径差异、测试缺口），已在对应文档如实标注，本文不抹平；
- **未实测**：无小样实测的结论（本表中无此项；各事项的未实测子项集中在第五部分「未验证项」列明）。

**各事项关键未确认点**（详见第五部分）：动态表单的 V1 真实 formJson 结构与原型测试缺口；接口类型的运行期 swagger 产物结构；C-Lodop 真实打印效果；实例图与旧版的 5 项视觉差异是否被阶段 2 验收接受。

---

## 二、台账要点与试点候选

### 2.1 台账要点（`docs/migration-ledger.md`，只读脚本全量生成）

- **规模**：36 个路由文件（另 1 个 AGENTS.md）、**329 条路由**（293 条挂组件、31 条纯重定向、5 条 router-view 占位）、**423 个 `.vue`**（`src/views` 口径；全 `src` 为 460 个）、33 个业务目录；被路由直接引用的页面 285 个、被其他页面引用的子组件 116 个。
- **页面类型**（293 条挂组件路由）：列表 111、流程表单 66、其他 47、配置 37、报表 22、详情 9、重定向 1。
- **状态分布**：合同子系统**暂缓 7 条**（D9）、开发测试页**废弃 2 条**（`/test/table`、`/test/excel`）、无路由孤立文件 22 个（废弃候选 2、**待 Owner 拍板 20 个**）。
- **流程表单**：`views/flow/form/` 下实测 **83 个**（含合同 6、非合同 77；总纲「64 个」为更早口径，台账 8.1 已说明并以实测为准）；18 个超 1000 行（与总纲一致）；复杂度分级 A 20 / B 40 / C 23（含合同；非合同 A 16 / B 39 / C 22）。
- **必须保持兼容的硬编码回调路由**：`/#/index/mfindex`（电子签章回调，后端 `EsignServiceImpl.java:386`，注意其端口 8888 ≠ 实际 4890）、`/#/notLoginOnlineFilePreview/Index`（免登文件预览，注意注册子 path 为小写、调用方全用大写，LI-043）。
- **ignoreAuthPage 白名单 46 条**（`Constant.js:44-51`），匹配语义为**子串包含**（非总纲所述「前缀匹配」），其中 2 条无前导斜杠。
- **组件库分布**（293 条挂组件路由）：BootstrapVue 207、ElementUI 30、混用 25、无 30（另根路由 `/` 为纯重定向无组件）；特殊依赖（可多选）：winprint 59、电子签章 10、VForm 7、Quill 6、xlsx 3、ag-grid 1。

### 2.2 试点候选（总纲 D11）

| 试点 | 候选 | 状态 |
|---|---|---|
| ① 请假流程（含 H5） | `HolidayApply.vue`（1519 行，A 级 7 分） | 总纲已定 |
| ② 超 1000 行复杂流程表单 | **首推 ReimburseApply**（2103 行，非暂缓之首，15 个子组件，总纲认证范本，覆盖明细表格/模态/附件/打印）；**次推 StaffEntryApply**（1414 行，覆盖电子签章回调） | **待 Owner 确认（decisions.md D11.1）** |
| ③ 标准列表管理模块 | 候选尚未推荐 | 待阶段 2 任务卡明确 |

### 2.3 台账核对的出入（独立核对 consistent=false，如实记录）

台账经独立核对员全量复现（329/293/46 等数字一致、293 个挂组件行的文件路径与路由 component 源全部一致、0 处不一致），但存在 8 处出入，均已记录在案、不影响迁移范围结论：

| 级别 | 出入 |
|---|---|
| 中 | `/flow/contractcachetapply`（ContractCachetApply.vue）特殊依赖标了「电子签章」，但该文件在 commit 87d191f7 上无任何签章相关字样（8.1「电子签章 20 条」应为 19，仅高估无漏报） |
| 中 | `/performance/EmployeeSetting`（EmployeeSetting.vue）特殊依赖标了「VForm」，但该文件无 vform 字样（8.1「VForm 10 条」应为 9，仅高估无漏报） |
| 低 | ReimburseApply 子组件数台账称 14、实测 15 个 .vue import（不影响分级，≥5 同为 +2 分） |
| 低 | 17 个文件行数按「文本行数」计比 `wc -l` 多 1（末行无换行符，不跨分级阈值） |
| 低 | `/performance/summaries` 的 Summary.vue 台账 641 行取自工作区未提交修改（commit 版 640 行），与台账 0 节「以 commit 为准」声明矛盾（已披露并提示开工实时读取） |
| 低 | 5(a) 表头称「真正孤立 22 个」，其中 Page500.vue 被 `router/error/index.js:2` import（未使用），判定方法中只披露了 Dashboard.vue 的同类边界 |
| 低 | legacySuspects 第 4 条文件笔误：`auth/index.js:55` 应为 `interceptor/index.js:55`（实质结论属实，本次汇总已按实测更正并登记为 LI-041） |
| 口径说明 | `/` 路由兼具 redirect 与 component，台账计「挂组件」、独立解析器计「重定向」，总数 329 不变（自洽） |

---

## 三、公共框架要点

### 3.1 流程表单公共框架 `src/flow/`（阶段 2 重中之重，总纲 6.3）

- **三页签外壳 FlowShell**：props 注入审批态 6 个 query 参数（`wfInstId/procInstId/tacheCode/taskId/isH/userId`——待办/已办/关联流程跳转均只传这 6 参，**不含 wfId**；`wfId`/`wfModId` 仅出现于新建入口且必带 `tacheCode=wfApply`），插槽：form/actions/legend，桌面与 H5 两套布局。
- **审批动作栏 FlowActionBar**：以旧 `WorkflowActionBar.vue`（10 props + 9 事件）为原型；显隐规则实现为纯函数 `resolveFlowActions` 并配单测；**打印按钮归属框架**（旧原型即有 print 按钮），「打印前隐藏动作栏/意见区、打印后恢复」编排以内置 beforefn/afterfn 实现，底层打印封装在 `src/core/`（依赖 D6.5 结论）。
- **状态机 useFlowState**：`isH/isFormEdit/isOprate/isCancel/isRecall/isAdmin` 六状态量规则逐条来自 `HolidayApply.vue:354-386`（60 个表单逐字复制的同一套）；「草稿」派生态**无旧代码依据**（`isFormEdit` 同时覆盖未发起与发起节点编辑），是否保留待阶段 2 核对表确认。
- **业务表单约定**：每个表单固定「三件套」`GET busi/<模块>/info?wfInstId=` / `POST save` / `POST submit`，保存/提交参数结构 `{ <业务实体>, wfBaseMsg:{wfInstId,wfId,wfTitle,importance,nextStaffId}, attachs:[] }`；框架应把这套约定做成类型与 composable（94 个表单共 170 个不同接口调用，脚本实测）。
- **公共件迁移清单**：FlowChart（只读流程图）、FlowLog、TaskLog、BackDirectDialog、SelDealManDialog、RelaProcDialog、打印入口；公共流程接口 `/process/inst/*`、`/process/mod/*` 清单见 `phase0-flow-and-vform.md` 1.1.4。
- **规模警示**：60 个表单逐字复制按钮显隐 computed（LI-030）；`isCancel` 含 `isAdmin` 兜底分支（管理员任何未归档页可撤销），原样保留但建议 Owner 确认是否有意为之。

### 3.2 工程基座与全局机制 `src/core/`（阶段 1，来自专题 D2）

| 机制 | 旧事实（文件:行） | 新前端落点与关键决策 |
|---|---|---|
| 登录/storage | 前缀 `_SW_<ENV 大写>_`、值 `{value,expires,time}`（expires 为时长非时间戳）；`removeAll()` = `localStorage.clear()` 清整个域（`auth/index.js:104`） | `src/core/storage.ts`（本次汇总复跑 `pnpm test` 35 例全过，含新旧双向兼容）；**登出只清本前缀**（待 Owner 确认）；token 走 `token` 头（非 Authorization，LI-001） |
| 菜单/权限 | `GET /sm/menu/nav` 返回 `{menus, permissions}`，`menuUrl` 即 hash 路由、`permissions` 即按钮权限码；路由级鉴权整段注释（LI-042）；`ignoreAuthPage` 46 条子串匹配 | `src/core/permission.ts` + `usePermission()`/`v-permission`；软拦截加严待 Owner 确认；权限码大小写不敏感（旧语义） |
| 水印 | `main.js:41-45` afterEach 每次跳转泄漏 500ms interval、zIndex='1' 基本不可见、匿名页抛 TypeError（LI-006/007/008） | 单例幂等 + 销毁即清 + ResizeObserver + z-index 令牌 + 文本不带时间戳；匿名页不挂 |
| 全局 Loading | 请求链路只负责关不负责开；页面手动 `showLoading(true)` 实测 678 处/236 文件 | 请求计数自动开合（150ms 防闪烁）；轮询/下载不触发；阶段 1 先整页遮罩与旧一致 |
| 定时任务 | `TASK_TIMER_SWITCH=true`，6 秒轮询 `/msg/getNewestMsg`（`App.vue:60-110`）；`src/task/Job.js` 死代码（LI-017） | composable 重写（in-flight 互斥、可见性暂停、不触发登出）；不迁移 Job.js；mp3 迁 `public/media/` |
| 免登录预览 | 申请 + 3 秒轮询；预览页由后端 freemarker 渲染；`authorized===3` 空分支、倒计时 interval 永不清理（LI-013） | 匿名可达申请页；只做下载（预览按钮旧代码已注释）；interval 随组件销毁清理；不挂水印/遮罩 |
| 电子签章 | 回调硬编码 `https://oa.jxhflq.com:8888/#/index/mfindex`（LI-025）；前端无签署 SDK，全部走后端 + 平台托管页 + 状态查询；8 个文件调 esign 端点（管理端 3 + 业务表单 5） | **必须保留 `#/index/mfindex` 路由**（建议首页/门户固定该路径）；端口缺陷另开维护任务 |
| ag-grid / xlsx | 全站仅 1 页用 ag-grid（devDeps 17.1.0/19.1.4，dependencies 两包死依赖 LI-019）；xlsx 全仓 0 import（LI-018），导入 3 端点全上传后端、导出全 `window.open` | **不引入 ag-grid**（el-table 替代）；**不引入 SheetJS**（申请修正总纲第 4 节）；`src/core/download.ts` 统一 blob + RFC5987 文件名解析 |

### 3.3 接口与类型体系（专题 B）

- `src/api/` 按后端模块分层（sys/busi/performance/staff/project/wf/esign/file…），页面只 import api 函数与类型（总纲 6.2）；生成层 `src/types/api/oa-api.ts` 只读 + CI 漂移检查；`ApiResult<T>` 泛型装配。
- 请求封装规范：baseURL `/oa`、timeout 60000、POST 默认 JSON 体、GET `params`、令牌 `token` 头、code 0/1/2 分发（1→回登录页、2→无权限处理）、`showError`/`skipInterceptor`/`preserveResultError` 三开关原样承接（绩效 V2 依赖）、上传 `FormData` 字段名 `file`、下载 `responseType:'blob'` + 双编码文件名解析、幂等 `Idempotency-Key` 头。
- **登录链 5 接口**已补齐：`POST /sm/login`、`POST /sm/logout`、`GET /sm/checkLogin`（anon，无 token 返 success(false) 而非 code=1）、`GET /sm/user/getCurrUser`、`GET /sm/menu/nav`。
- **类型体系边界**：签章回调不走 `Result`（`ResponseEntity<ResponseData{code,message}>`，HTTP 200 + `{code:200,message:'success'}`）、blob 下载导出无 JSON 体、59 个 Controller 的 `@RequestParam Map` 参数不可见——均需单独类型化/手工补齐。

### 3.4 动态表单渲染层归属（未确认）

C2 报告建议渲染层下沉 `src/flow/dynamic-form/` 或 `src/components/dynamic-form/` 公共层（绩效与未来流程表单共用；64 个硬编码流程表单**不改造**为 formJson，总纲 6.3 的「字段配置」是配置对象而非 VForm formJson）；与专题 C1 的最终分层边界**待 Owner 确认**（已列入决策清单）。

---

## 四、主要风险

1. **实例图与旧版存在 5 项视觉/布局差异**（`phase0-flow-and-vform.md` 2.2.5）：BFS 分层 vs 旧自研拓扑推算、diamond vs FORK/JOIN gif 图标+矩形、fitView vs 定高 520px 横滑、带字 circle vs 16×16 gif、折线 vs 直线棕箭头。小样证明「数据与状态语义正确」，非像素级复现；阶段 2「新旧并排一致」验收若要求视觉一致，需追加 1-2 天复现工作。
2. **动态表单 V1 真实结构未知 + 原型零测试**：V1 模板文件在后端服务器本地路径（不可访问）；942 行原型零 Vitest/零类型检查/零差分测试，「API 同构」仅靠 bundle 行号 + 旧 spec + 浏览器点击三重佐证；生产化需先补测试框架；sub-form 为最大单点（约 300-500 行）。
3. **接口类型人工补齐量大**：注解覆盖率极低（`@ApiOperation` 6.0%、`@ApiModel` 11.2%）、`Result.data` 为 `Object`（生成结果为 `Record<string, never>`）、59 个 Controller 的 Map 参数不可见；「以手工补齐为主」的推断前提是源码实测（覆盖率 + data 类型），**运行期 swagger 产物结构未实测**。
4. **打印与总纲表述不符 + 收据打印去留未定**：Lodop 封装零导入者（死代码，LI-032），总纲「约 66 个表单引用 LODOP」不成立；照总纲迁移可能迁移生产已不用的能力；C-Lodop 装机依赖与 https 混合内容策略需灰度实测；H5 移动端 C-Lodop 天然不可用。
5. **富文本适配器覆盖度未知**：样例覆盖旧工具栏全部格式，但真实历史内容格式分布未统计；保存 HTML 的微小结构变化（尾分号、data-href、`<li><p>`）需灰度前并排验证；`v-html` XSS 净化责任边界未定。
6. **同域灰度登录态互相清理**：旧 `removeAll()` 清空整个域，新旧前端任一登出都会清掉对方登录态（LI-009）；新前端必须只清本前缀（行为改进，待 Owner 确认）。
7. **客户端权限加严会改变行为**：旧路由级鉴权是注释状态（LI-042），白名单子串匹配且 2 条无前导斜杠；新前端若加硬拦截可能挡住过去靠手输 URL 能进的页面（需 46 条逐条回归）。
8. **GoJS 授权状态不明**（仅旧前端风险）：1460KB 商业软件随包分发、授权无法从代码判断；新前端改用 Apache-2.0 的 LogicFlow 后彻底消除（LI-031）。
9. **电子签回调端口 8888 与灰度 `/next/`（:4890）非同一入口**：新前端保留 `#/index/mfindex` 路由即可承接，但联调需与 Owner 确认回调是否需要同步调整（LI-025）。
10. **springfox 2.9.2 已 EoL 且生产禁用 api-docs**：不能从生产拉取；后端升级 Spring Boot 2.6+ 会失效需换 springdoc（LI-005，后端维护事项）。
11. **台账与总纲数字有出入**：流程表单 64 vs 实测 83、`vue-datepicker-local` 97 vs 实测 118、423 个 `.vue` 口径（src/views）、打印机制表述、SheetJS 表述、ignoreAuthPage「前缀匹配」表述——建议一并修正总纲（决策清单 C 组）。
12. **LogicFlow 2.x 节点级样式无文档**（`properties.style`/`textStyle.fill`/尺寸参数均读 node_modules 源码得出），升级 minor 前需重跑单测+截图；fitView 在视口变化后不自动重算（截图 05 实证）。

---

## 五、未验证项（未实际执行，不作为结论；标注「未确认」的不得抹平）

1. **未启动后端、未连数据库、未访问生产环境、未使用任何凭据**（四个专题共同底线）：所有后端结论来自只读源码；`/process/*`、`/performance/formBuilder/*` 等接口真实返回字段为依据旧前端消费代码与 Controller 签名的推断。
2. **`/oa/v2/api-docs` 真实 JSON 结构未实测**（Map 参数、泛型嵌套、allOf 呈现）；小样 swagger 为**手写文档**，流水线实跑通过只证明 swagger2openapi→openapi-typescript→tsc 工具链可用可复现，**不证明真实 springfox 运行期产物可同等转换**——这是「以手工补齐为主」结论的推断前提之一（另一前提为注解覆盖率 6% 与 `Result.data` 为 Object，均为源码实测）。
3. **未发任何真实请求**：登录/提交/上传/下载的运行时行为与字段对齐未验证（小样仅类型层）。
4. **同域灰度登录态共享未确认**：小样只证明键名 `_SW_PRODUCTION_` 与 `{value,expires,time}` 格式可逐字节兼容（本次汇总复跑 `pnpm test` 35 例全过），真实同域共享需部署+登录验证（总纲 5.3 允许「验证有阻碍则退回各自登录」）。
5. **C-Lodop 真实预览/直接打印未实测**：本机 8000/18000 无监听（curl exit=7）；生产是否安装 C-Lodop、PrintCore 收据打印是否仍在用**未确认**（代码零导入者无法验证，生产部署是否有外部注入也未完全排除）。
6. **手机浏览器 `window.print` 行为未实测**（无移动端实测环境）；H5 打印按钮取舍待定。
7. **真实历史富文本内容格式分布未统计**（全部基于本地构造的典型 HTML）；video/formula/表格等样例外格式未测。
8. **V1 绩效 formJson 真实 widget 分布未获取**（后端模板文件在服务器本地路径）；sub-form、file-upload、picture-upload、rich-editor、button(functions)、slot 的旧数据兼容未验证。
9. **未用真实流程模板数据做往返转换验证**（小样用按旧格式手工构造的数据）；释放态(5)/补偿等待(7)只有单测覆盖、无截图样例。
10. **@logicflow/extension 未安装验证**；X6 方案未做小样（「转换更难」为推断）；Playwright 用系统 Edge channel，未执行 playwright install、未验证 Chromium/Firefox 通道。
11. **菜单树真实形态未拉取**（无凭据）：`menuUrl` 是否都带 `#`/query 为代码推断；`.*管理员.*` 分支对测试账号的影响未验证。
12. **旧前端 `dev.env` 包（`_SW_DEVELOPMENT_` 前缀）是否仍在生产域使用未确认**；若并存两种前缀登录态，灰度兼容策略需调整。
13. **10 个「日期选择器未注册」页面为启发式脚本 + 人工核实结论**（未运行旧前端构建/lint，非编译器结论；理论上仍可能漏掉 mixin/动态注册场景）。
14. **截图说明（如实）**：`api-types` 与 `globals` 两个小样无 GUI 环节，无截图（未伪造）；`flow-chart` 5 张、`dynamic-form` 9 张、`print-editor` 7 张截图均在 POC 目录留存，路径见各专题文档。
15. **专题 D 整体闭环待本次汇总后由 Owner 确认**（D2 报告 3.11.1 第 4 条）：本文生成后该状态变化，但 Owner 对阶段 0 的确认本身仍未完成。

---

## 六、需要 Owner 拍板的决策建议清单

> 汇总四个专题的待确认项，去重后按主题分四组。**建议**列为主控汇总倾向；拍板后由主控同步更新 `docs/decisions.md` 与各专题文档。

### A 组：技术选型定型（D6 相关）

| # | 事项 | 建议 | 备选 | 影响 |
|---|---|---|---|---|
| A1 | 富文本选型 | wangEditor 5 + quill 适配层（加载/保存双向） | Tiptap 3.32.0（需自组装 7+ 扩展，保存 HTML 有 `<li><p>` 结构变化） | 5 个编辑页 + 只读展示；决定依赖与适配层工作量 |
| A2 | 流程图定型（只读 + 设计器同一栈） | @logicflow/core@2.2.5（Apache-2.0），放弃 X6 备选；同时确认「重写版不再引入商业图库」（GoJS 授权状态请 Owner 知悉） | 保留 X6 评估（MIT，未做小样） | 消除 GoJS 合规风险、体积 -72%；设计器阶段 3 |
| A3 | 实例图视觉口径 | 接受「数据与状态语义一致」，5 项差异登记为不复刻 | 按 2.2.5 复现旧算法与形态（+1-2 天） | 阶段 2「新旧并排一致」验收标准 |
| A4 | 设计器范围 | 等价旧能力（节点+连线+tacheId+checkData），连线条件/监听器不做（LI-029） | 补齐连线条件编辑（范围蔓延） | 阶段 3 流程模板管理页工作量 |
| A5 | 动态表单渲染层 | 自研轻量渲染层（VForm3 实测不可用，已无可行备选） | —（第三方 fork 停更、旧 bundle 无法重新打包） | 绩效 V1/V2 迁移的地基 |
| A6 | 绩效模板设计器路线 | A：自研轻量结构化设计器（KPI_ADJUSTMENT_V1 结构固定 4n+14 + 14 绑定） | B：迁移期临时保留旧设计器页（需豁免「不互相跳转」）；C：放弃在线设计、离线生成导入 | 绩效模板管理页；与总纲隔离原则的张力 |
| A7 | 动态表单渲染层归属 | 下沉 `src/flow/dynamic-form/` 公共层（绩效与未来流程表单共用） | 放 `src/modules/performance/form/` | 目录结构与 C1 框架边界 |
| A8 | 打印双轨 | 保留 C-Lodop + 浏览器打印兜底；流程表单打印由 `src/flow/` 框架统一 | 纯浏览器打印（放弃 C-Lodop） | 客户端装机依赖；动作栏设计 |
| A9 | 收据/票据打印（PrintCore 六种纸型） | 若确认仍在用：重构为 HTML 模板 + `ADD_PRINT_HTM`（不移植 400 行绝对坐标）；若不再用：不迁移 | 整体移植坐标代码 | 需 Owner 确认生产实际打印方式（LI-032） |
| A10 | H5 打印策略 | H5 仅 `window.print`（存 PDF）或与旧系统一致隐藏入口 | 保持 PC/H5 同策略 | H5 流程表单验收 |
| A11 | 接口类型主策略 | 源码+旧前端+手工补齐为主、dev/test swagger 快照为辅 | 另开后端维护任务推动补注解/换 springdoc（LI-005） | 阶段 1~3 每模块工作量与出错面 |
| A12 | Excel 方案 | 不引入 xlsx/SheetJS，导入导出全走后端（并申请修正总纲第 4 节） | 按总纲引入 SheetJS（+800KB、CVE 面） | 依赖体积与安全面 |

### B 组：行为口径（影响验收与兼容）

| # | 事项 | 建议 | 备选 | 影响 |
|---|---|---|---|---|
| B1 | 登出清理范围 | 只清 `_SW_<ENV>_` 本前缀（小样已提供 clearOwnPrefix） | 完全复刻旧行为清空整个域 | 灰度期同域登录态（LI-009） |
| B2 | 路由级权限是否加严 | 软拦截：未命中菜单且不在白名单→建设中/无权限页（文档明确后端才是安全边界） | 与旧一致不拦 | 行为变更；需 46 条白名单逐条回归（LI-042） |
| B3 | ignoreAuthPage 匹配语义 | 按 `/` 分段前缀匹配（消除 `/flow/holidayXxx` 类子串泄漏） | 子串包含 100% 复刻 | 上线前回归；总纲表述修正 |
| B4 | code=2 无权限全局行为 | 保留 `/auth/noauth` 专用页（与旧一致） | 统一 toast | 路由表与请求封装 |
| B5 | 全局 Loading 形态 | 阶段 1 先整页遮罩与旧一致 | 区块 loading | 阶段 1 体验 |
| B6 | 状态机口径 | `isCancel` 的 isAdmin 兜底、`isRecall`/`isOprate` 判定原样保留；「草稿」派生态不保留（无旧代码依据） | 显式引入草稿概念 | useFlowState 单测基线 |
| B7 | 富文本 XSS 净化责任边界 | 后端入库前净化 + 前端输出净化双责 | 仅前端输出净化 | 安全边界，需明确 |
| B8 | 免登预览功能范围 | 只做下载（与旧现状一致，预览按钮旧代码已注释） | 恢复预览按钮（需先确认后端 `/authorizedFilePreview` 链路可用） | 申请页功能范围 |

### C 组：范围、总纲修正与问题裁定

| # | 事项 | 建议 | 备选 | 影响 |
|---|---|---|---|---|
| C1 | 总纲数字/表述修正（6 处） | 一并修正：①`vue-datepicker-local` 97→118；②「423 个 .vue」写明 src/views 口径（全 src 460）；③打印机制改 winprint（66 表单 Lodop 表述不成立）；④第 4 节 SheetJS 改「仅后端」；⑤ignoreAuthPage「前缀匹配」改「子串包含（迁移时收紧）」；⑥流程表单 64→实测 83（非合同 77） | 维持原表述、在台账记录出入 | 总纲权威性；后续 Agent 以总纲为准 |
| C2 | 台账 20 个孤立文件（5(a)「待 Owner 拍板」） | 逐批裁定废弃/保留（含 FinancialInvitationApply20200317.vue 997 行历史版本、managementinfo/Index1.vue 609 行、performance/resultManagement/ 三个旧实现等） | — | 阶段 3 范围（D10） |
| C3 | legacy-issues.md 48 条裁定 | 逐条裁定「修/保持/另开维护任务」；其中后端缺陷（LI-002/003/004/005/016/025）建议另开维护任务 | 批量默认「保持原样」 | 阶段 4 处理项 |
| C4 | 电子签回调端口 8888 | 新前端保留 `#/index/mfindex` 路由即可；后端端口修正另开维护任务 | 本项目内推动后端改配置 | 签章回调联调（LI-025） |
| C5 | springfox/注解覆盖率 | 本项目不依赖运行期产物；是否推动后端补注解或换 springdoc 由 Owner 另立维护任务 | 本项目内等待 | 接口类型生成策略的长期成本 |

### D 组：试点与阶段计划

| # | 事项 | 建议 | 备选 | 影响 |
|---|---|---|---|---|
| D1（D11.1） | 阶段 2 第二试点候选 | ReimburseApply（2103 行、15 子组件、覆盖最广） | StaffEntryApply（1414 行、覆盖电子签章） | 阶段 2 工作量与框架覆盖维度 |
| D2（D11.2） | 阶段 2 第三试点（标准列表模块） | 阶段 2 任务卡明确时推荐（高频管理列表优先） | — | 阶段 2 范围 |
| D3 | 阶段 1 是否预埋 `pnpm api:gen` + `docs/api/` swagger 快照机制 | 是（与工程基座一并落地） | 阶段 2 再建 | 类型生成维护流程起点 |
| D4 | 阶段 0 完成标准第 3 条（Owner 确认选型） | 拍板 A 组后进入阶段 1 | — | 阶段推进门禁 |

---

## 七、对照总纲第 7 节阶段 0 完成标准逐条核对

### 7.1 完成标准（验收门禁）逐条

| # | 总纲阶段 0 完成标准 | 达成情况 | 证据/说明 |
|---|---|---|---|
| 1 | `oa-web` 仓库结构就绪，与控制仓隔离 | **基本达成**（初始 commit 由脚本统一执行，本任务无 commit 授权） | `D:\hf-project\oa\oa-web` 已建仓（git 已初始化、`main` 分支、尚无 commit）；`AGENTS.md`（按总纲第 6/9 节编写）、`README.md`、`docs/MASTER-PLAN.md`（v2.0）、`docs/visual-baseline/`（视觉基准文档 + controller-prototype 样板）、`docs/migration-ledger.md`、`docs/legacy-issues.md`、`docs/decisions.md`（本次建立）、`docs/tasks/`、`docs/checklists/` 就绪；`src/` 工程属阶段 1。隔离：未修改控制仓库任何文件，控制仓库本阶段零写入 |
| 2 | 迁移台账初稿生成（标注模块、路由、旧文件、暂缓项） | **达成** | `docs/migration-ledger.md`（1011 行）：36 路由文件、329 条路由、293 挂组件页面按 36 个模块分组，每行含路由/旧文件/行数/页面类型/组件库/特殊依赖/标记/状态；合同暂缓 7 条、废弃 2 条、孤立 22 个（待拍板 20）；46 条白名单；83 个流程表单分级；独立核对员全量复现（8 处出入已记录，见 2.3） |
| 3 | 技术选型尾项结论写入 `docs/decisions.md`，Owner 确认 | **部分达成（待 Owner 确认）** | `docs/decisions.md` 已建立：D1~D12 摘录、D6 拆分 D6.1~D6.6（富文本/流程图只读/设计器/动态表单/打印/接口类型，每项「建议：xxx（待 Owner 确认）」）、D11.1 第二试点候选（待确认）。**Owner 确认尚未完成——本条门禁未完全达成，需 Owner 拍板本文第六部分决策清单后进入阶段 1** |

### 7.2 阶段 0 核心任务逐条

| # | 总纲阶段 0 核心任务 | 达成情况 |
|---|---|---|
| 1 | 创建 `oa-web` 本地仓库，迁入总纲与视觉基准，写好 `AGENTS.md`（11.1 另要求初始化 `docs/decisions.md`、`docs/legacy-issues.md`） | **达成**（commit 待脚本统一执行） |
| 2 | 从旧前端 `src/router/` 与 `ignoreAuthPage` 自动提取路由级页面清单，生成 `docs/migration-ledger.md` 初稿 | **达成**（只读脚本全量生成，非人工估算） |
| 3 | 完成富文本、流程图、动态表单（VForm3）、C-Lodop 打印、Swagger 类型生成的最小验证并定型 | **达成**：五项全部小样实测（命令与退出码有存档）；其中 **VForm3 验证结论为「不可用」**（Vue 3 下仅渲染空壳），动态表单改推自研渲染层——属 D6 范围内的定型结论变化，需 Owner 确认（decisions.md D6.4） |

### 7.3 总纲 11.1 专题 D 硬性要求

「将调查中发现的旧前端明显 bug、死代码、未注册组件、硬编码地址等汇总写入 `docs/legacy-issues.md`」——**达成**：现有 **48 条**（LI-001~LI-039 由四个专题登记，LI-040~LI-048 由本次汇总补登并逐条复核文件:行），状态均为「待裁定」。

### 7.4 遗留动作（进入阶段 1 前）

1. Owner 拍板第六部分决策清单（重点 A 组 12 项）→ 主控同步更新 `decisions.md` 状态与各专题文档；
2. `oa-web` 初始 git commit 由脚本统一完成（本地提交，不推送远端；本任务未获 commit 授权）；
3. 编写阶段 1 任务卡（工程基座、外壳、登录、`src/core/` 各机制——依赖 B 组口径拍板结果）；
4. 若 Owner 批准 C1，修正总纲对应表述（总纲修订属 Owner 权限，主控不擅自改）；
5. POC 目录 `D:/hf-project/oa-worktrees/oa-web-phase0-poc` 的归档/删除需 Owner 确认（本次保留）。

---

## 八、小样资产说明（仓库外，不进 git）

| 小样目录 | 内容 | 关键实测证据 |
|---|---|---|
| `api-types/` | Swagger 2→OpenAPI 3→TS 类型流水线 + axios 封装小样（三开关含 preserveResultError） | `pnpm exec tsc --noEmit` exit=0；负向测试 exit=2（TS2353）；pnpm-lock 锁定 axios@1.21.0/openapi-typescript@7.13.0/swagger2openapi@7.0.8/typescript@5.9.3 |
| `flow-chart/` | 旧流程数据 → LogicFlow GraphData 转换 + 只读渲染 + 三页签外壳演示 | `pnpm test` 14 例全过；`pnpm build` 452.18 kB/gzip 124.47 kB；`pnpm screenshot` 5 张 |
| `dynamic-form/` | VForm3 挂载取证 + 自研渲染层 942 行原型 + 真实结构 fixture | `pnpm build` exit=0；9 张截图 + DOM 统计（0 页面 JS 错误）；fixture sha256 与旧前端源文件一致 |
| `print-editor/` | lodop.ts 草案 + quill 适配器 + 富文本三栏对比 + 打印兜底验证 | `tsc --noEmit`/`vite build` exit=0；保真度复算 15/15；C-Lodop 探测 service-not-running；CSSOM 翻转成对截图 |
| `globals/` | storage 兼容层 + 菜单/权限匹配小样 | 本次汇总复跑 `pnpm test` 35 例全过（authMatch 18 + storageCompat 17）、`pnpm typecheck` exit=0；只读计数脚本输出存档。注：D2 报告文件级拆分记 authMatch 19 条，本次实测 18 条，总数 35 不变（已在本文按实测记录） |
| `ledger-scan/`、`ledger-check/` | 专题 A 台账生成脚本与独立核对脚本（含 git HEAD 只读副本） | 329 路由重建、293 行全量比对、孤立判定全量复现 |
| `scripts/` | 跨专题只读脚本（flow 统计、html-diff 证据、保真度复算、legacy-issues 追加等） | 各脚本输出存档于对应小样目录 |

以上目录均在 `D:\hf-project\oa-worktrees\oa-web-phase0-poc` 下（仓库外），**不进 `oa-web` git**；各专题文档以绝对路径引用。阶段 1~3 采纳方案时，仅把结论、规范与依赖精确版本落入 `oa-web` 正式工程。

---

*本文由阶段 0 汇总生成（2026-10-28）。文中「已验证」均来自各专题 2026-10-28 在本机的实际执行（命令与退出码以各小样目录存档日志为准）；**本次汇总自身实际执行的复验仅两项**：① 在 `D:\hf-project\oa\frontend` 内对 LI-040~LI-048 逐条只读核实文件:行（过程与差异见 `docs/legacy-issues.md` 文末「阶段 0 汇总去重与核实说明」）；② 复跑 `globals` 小样 `pnpm test`（35 例全过，exit=0）。未执行项已在第五部分列明，未确认项均已标注。旧前端/后端/控制仓库未做任何修改；未在 `oa-web` 执行 git commit/push。*
