# 任务核对表 T-0018：阶段 3 第二层第 5 卡 —— 流程引擎配置（一）：流程类型与流程信息定义

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0018` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第二层（系统管理与流程配置管理，`D24`） |
| **任务分支** | `feat/T-0018-flow-fm-config` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0018` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表用于对照旧前端与后端源码 `文件:行` 逐项核实。写代码前先建表，编码完成后逐项核对打勾。

---

## 二、路由与页面核对

- [x] **`/flow/flowCate`（`FlowCateConfig`，标题"流程类型"）**：旧 `src/views/flow/form/fm_config/fm_cate/Index.vue:1-377`；新 `src/modules/flow/fm-config/views/FlowCateView.vue`。
- [x] **`/flow/flowCateMod`（`FlowCateModConfig`，标题"流程类型模板"）**：旧 `src/views/flow/form/fm_config/fm_cate_mod/Index.vue:1-266`；新 `src/modules/flow/fm-config/views/FlowCateModView.vue`。
- [x] **`/flow/flowInfo`（`FlowInfoConfig`，标题"流程信息"）**：旧 `src/views/flow/form/fm_config/fm_info/Index.vue:1-421`；新 `src/modules/flow/fm-config/views/FlowInfoView.vue`。
- [x] **`/flow/flowInfoMod`（`FlowInfoModConfig`，标题"流程信息模板"）**：旧 `src/views/flow/form/fm_config/fm_info_mod/Index.vue:1-293`；新 `src/modules/flow/fm-config/views/FlowInfoModView.vue`。
- [x] **路由导出与注册**：`src/modules/flow/fm-config/routes.ts` 导出 `flowFmConfigRoutes: RouteRecordRaw[]`（4 条子路由，懒加载组件，`meta.title` 逐条对齐上表）；`src/app/router.ts` 仅新增 1 行 import 与 1 行 `...flowFmConfigRoutes`（展开于 AppShell children 兜底路由之前）。

---

## 三、HTTP 与后端接口契约核对（接口契约零改动）

### 3.1 流程类型（旧 `src/store/modules/flow/form/fm_config/fm_cate/index.js`）

- [x] **分页查询 `pageFlowCateApi`**：`GET /wf/cate/page`；旧对照 `store .../fm_cate/index.js:16-20`、`fm_cate/Index.vue:92-99,202`；参数 `{ pageNo, pageSize, cateName, state, entId, deleteMark: 0 }`。
- [x] **下拉列表 `listFlowCateApi`**：`GET /wf/cate/list`；旧对照 `store .../fm_cate/index.js:23-27`、`fm_info/Index.vue:199`。
- [x] **从模板库添加 `addFlowCateFromModApi`**：`POST /wf/cate/add`，请求体 `{ cateModIds: string }`；旧对照 `store .../fm_cate/index.js:30-32`、`fm_cate/CateModSelector.vue:221`。
- [x] **新增 `createFlowCateApi`**：`POST /wf/cate/add`（完整分类对象）；旧对照 `store .../fm_cate/index.js:35-37`、`fm_cate/Edit.vue:226`。
- [x] **修改 `updateFlowCateApi`**：`POST /wf/cate/update`，请求体 `{ wfCateId, entId, cateModId, cateName, cateIcon, sort, state, cateDesc }`；旧对照 `store .../fm_cate/index.js:40-42`、`fm_cate/Edit.vue:219`。
- [x] **单行删除 `deleteFlowCateApi`**：`GET /wf/cate/delete`，参数 `{ wfCateId }`；旧对照 `store .../fm_cate/index.js:45-51`、`fm_cate/Index.vue:236`。
- [x] **单行启用/停用 `enableFlowCateApi` / `disableFlowCateApi`**：`GET /wf/cate/enable|disable`，参数 `{ wfCateId }`；旧对照 `store .../fm_cate/index.js:53-67`、`fm_cate/Index.vue:337,342`。
- [x] **批量删/启/停 `deleteFlowCateBatchApi` / `enableFlowCateBatchApi` / `disableFlowCateBatchApi`**：`POST /wf/cate/deleteBatch|enableBatch|disableBatch`，请求体 `Array<number | string>`；旧对照 `fm_cate/Index.vue:254,260,266`。
- [x] **可添加流程类型模板 `listCanAddWfCateModApi`**：`GET /wf/cate/mod/listCanAddWfCateMod`，参数 `{ cateName }`；旧对照 `store .../fm_cate_mod/index.js:30-34`、`fm_cate/CateModSelector.vue:159`。

### 3.2 流程类型模板（旧 `src/store/modules/flow/form/fm_config/fm_cate_mod/index.js`）

- [x] **分页查询 `pageFlowCateModApi`**：`GET /wf/cate/mod/page`，参数 `{ pageNo, pageSize, cateName, state, entId, deleteMark: 0 }`；旧对照 `store .../fm_cate_mod/index.js:16-20`、`fm_cate_mod/Index.vue:188`。
- [x] **下拉列表 `listFlowCateModApi`**：`GET /wf/cate/mod/list`；旧对照 `store .../fm_cate_mod/index.js:23-27`、`fm_info_mod/Index.vue:188`。
- [x] **新增/修改 `createFlowCateModApi` / `updateFlowCateModApi`**：`POST /wf/cate/mod/add|update`，请求体 `{ cateModId, cateName, cateIcon, sort, state, cateDesc }`；旧对照 `store .../fm_cate_mod/index.js:37-44`、`fm_cate_mod/Edit.vue:215,222`。
- [x] **单行删/启/停 `deleteFlowCateModApi` / `enableFlowCateModApi` / `disableFlowCateModApi`**：`GET /wf/cate/mod/delete|enable|disable`，参数 `{ cateModId }`；旧对照 `store .../fm_cate_mod/index.js:54-66`、`fm_cate_mod/Index.vue:220,234,239`。

### 3.3 流程信息（旧 `src/store/modules/flow/form/fm_config/fm_info/index.js`）

- [x] **分页查询 `pageFlowInfoApi`**：`GET /wf/page`，参数 `{ pageNo, pageSize, wfName, wfCateId, state, entId, deleteMark: 0 }`；旧对照 `store .../fm_info/index.js:31-35`、`fm_info/Index.vue:98-106,220`。
- [x] **下拉列表 `listFlowInfoApi`**：`GET /wf/list`；旧对照 `store .../fm_info/index.js:38-43`。
- [x] **从模板库添加 `addFlowInfoFromModApi`**：`POST /wf/add`，请求体 `{ wfModIds: string }`；旧对照 `store .../fm_info/index.js:16-18`、`fm_info/FlowModSelector.vue:218`。
- [x] **新增/修改 `createFlowInfoApi` / `updateFlowInfoApi`**：`POST /wf/add`（流程信息对象）/ `POST /wf/update`，请求体 `{ wfId, entId, wfName, wfCateId, state, wfDesc, sort, isCommon }`；旧对照 `store .../fm_info/index.js:21-28`、`fm_info/Edit.vue:218,225`。
- [x] **单行删/启/停 `deleteFlowInfoApi` / `enableFlowInfoApi` / `disableFlowInfoApi`**：`GET /wf/delete|enable|disable`，参数 `{ wfId }`；旧对照 `store .../fm_info/index.js:46-66`、`fm_info/Index.vue:269,376,381`。
- [x] **批量删/启/停 `deleteFlowInfoBatchApi` / `enableFlowInfoBatchApi` / `disableFlowInfoBatchApi`**：`POST /wf/deleteBatch|enableBatch|disableBatch`，请求体 `Array<number | string>`；旧对照 `fm_info/Index.vue:289,295,301`。
- [x] **可添加流程信息模板 `listCanAddWfModApi`**：`GET /wf/mod/listCanAddWfMod`，参数 `{ wfName, cateModId }`；旧对照 `store .../fm_info_mod/index.js:30-34`、`fm_info/FlowModSelector.vue:155`。
- [x] **关联流程接口（保契约完整，UI 不建）**：`listRelaWfApi`（`GET /wf/listRelaWf`，参 `{ wfId }`，`store .../fm_info/index.js:69-76`）、`listCanAddRelaWfApi`（`GET /wf/listCanAddRelaWf`，参 `{ wfId }`，`store .../fm_info/index.js:79-86`）、`addRelaWfApi`（`POST /wf/addRelaWf`，`store .../fm_info/index.js:89-91`）、`clearRelaWfApi`（`GET /wf/clearRelaWf`，`store .../fm_info/index.js:94-96`）。

### 3.4 流程信息模板（旧 `src/store/modules/flow/form/fm_config/fm_info_mod/index.js`）

- [x] **分页查询 `pageFlowInfoModApi`**：`GET /wf/mod/page`，参数 `{ pageNo, pageSize, wfName, cateModId, state, entId, deleteMark: 0 }`；旧对照 `store .../fm_info_mod/index.js:16-20`、`fm_info_mod/Index.vue:92-100,206`。
- [x] **新增/修改 `createFlowInfoModApi` / `updateFlowInfoModApi`**：`POST /wf/mod/add|update`，请求体 `{ wfModId, wfName, wfCode, cateModId, baseUrl, mobUrl, state, tacheType: 2, wfDesc, sort, isCommon }`；旧对照 `store .../fm_info_mod/index.js:37-44`、`fm_info_mod/Edit.vue:281,288`。
- [x] **单行删/启/停 `deleteFlowInfoModApi` / `enableFlowInfoModApi` / `disableFlowInfoModApi`**：`GET /wf/mod/delete|enable|disable`，参数 `{ wfModId }`；旧对照 `store .../fm_info_mod/index.js:47-59`、`fm_info_mod/Index.vue:247,261,266`。

---

## 四、表单字段、校验与默认值核对

- [x] **流程类型/流程类型模板编辑表单（`CateEditDialog.vue`，mode 区分）**：
  - 字段与默认值：`entId`('')、`wfCateId`('')、`cateModId`('')、`cateName`('')、`cateIcon`('')、`sort`(10)、`state`(1)、`cateDesc`('')（cate 模式）；cateMod 模式无 `entId/wfCateId`；旧对照 `fm_cate/Edit.vue:44-84`、`fm_cate_mod/Edit.vue:46-78`；
  - `cateName` 必填，提示"流程类型名称不能为空"（`fm_cate/Edit.vue:60`）；
  - `sort` 规则 `required|is_positive|max_length(10)`，提示"无效的数字|大于等于0的数字|排序值超出范围"（`fm_cate/Edit.vue:73`；`is_positive` 语义见旧 `src/common/js/utils/validator.js:84-86,54`：0 与正数通过，负数与非数字拒绝）；
  - 输入长度：`cateName` maxlength 30、`sort` maxlength 10、`cateDesc` maxlength 256（`fm_cate/Edit.vue:8,22,26`）；
  - 图标下拉：旧 `v-select` taggable + `iconCls.json`（`fm_cate/Edit.vue:12,42,102`）；新用 `el-select` filterable + allow-create，选项集 519 项自 `src/common/js/data/iconCls.json` 整体迁移（`CATE_ICON_OPTIONS`）。
- [x] **流程信息编辑表单（`FlowInfoEditDialog.vue`）**：
  - 字段与默认值：`entId`('')、`wfId`('')、`wfName`('')、`wfCateId`(null)、`state`(1)、`wfDesc`('')、`sort`(10)、`isCommon`(1)（`fm_info/Edit.vue:47-86`）；
  - `wfName` 必填"流程名称不能为空"（`fm_info/Edit.vue:56-61`）；`wfCateId` 必填"流程类型不能为空"（`fm_info/Edit.vue:62-67`）；`sort` `required|is_positive` 提示"无效的数字|大于等于0的数字"（`fm_info/Edit.vue:76-81`）；
  - **LI-079②**：`wfCateId` 下拉占位改为空值（旧 `fm_info/Edit.vue:26` 绑 `:value="'null'"`），并经 `isEmptySelectValue` 拦截 `'null'` 字符串。
- [x] **流程信息模板编辑表单（`FlowInfoModEditDialog.vue`）**：
  - 字段与默认值：`wfModId`('')、`wfName`('')、`wfCode`('')、`cateModId`(null)、`baseUrl`(null)、`mobUrl`(null)、`state`(1)、`tacheType`(2)、`wfDesc`('')、`sort`(10)、`isCommon`(1)（`fm_info_mod/Edit.vue:88-143`）；
  - 必填提示：`wfName`"业务流程名称不能为空"（:96）、`wfCode`"业务流程编码不能为空，且全局唯一"（:102）、`cateModId`"业务流程类型不能为空"（:108）、`baseUrl`"web入口URL不能为空"（:114）；`sort` `required|is_positive`（:133-138）；
  - 输入长度：`wfName` maxlength 30、`sort` maxlength 10、`wfDesc` maxlength 256（`fm_info_mod/Edit.vue:11,51,74`）；
  - **LI-079②**：`cateModId` 下拉占位改为空值（旧 `fm_info_mod/Edit.vue:42` 绑 `:value="'null'"`），并经 `isEmptySelectValue` 拦截 `'null'` 字符串。
- [x] **新增/修改主键判定（LI-079①）**：流程类型编辑按 `Boolean(form.wfCateId)` 分流 `updateFlowCateApi`/`createFlowCateApi`（修复旧 `fm_cate/Edit.vue:218` 误用 `params.cateModId` 判断）；cateMod 按 `cateModId`、flowInfo 按 `wfId`、flowInfoMod 按 `wfModId` 分流（后三者旧实现本就正确，保持）。

---

## 五、页面交互与文案核对

- [x] **查询/重置/分页**：四页均为查询（pageNo 重置 1）+ 重置（恢复默认参数）+ 分页（pageSize 10，默认 `deleteMark: 0`、`entId: ''`、`state: null`）；旧对照 `fm_cate/Index.vue:194-220,370-374`、`fm_cate_mod/Index.vue:176-203,259-263`、`fm_info/Index.vue:213-239,413-417`、`fm_info_mod/Index.vue:204-229,286-290`。
- [x] **查询区启用状态下拉（逐页保持旧文案）**：流程类型页为「请选择.../启用/停用」（`fm_cate/Index.vue:162-166` → `CATE_STATE_OPTIONS`），流程类型模板/流程信息/流程信息模板三页为「请选择.../已启用/未启用」（`fm_cate_mod/Index.vue:147-151`、`fm_info/Index.vue:173-177`、`fm_info_mod/Index.vue:164-168` → `STATE_OPTIONS`）；占位项值使用空串 `''`（对齐仓库既有 T-0009 系统用户页惯例，规避 el-option 空值告警），首次加载仍发 `state: null`（缺省），后端 `WfCateController.java:82-83` 以 `StringUtils.isEmpty` 守卫，空串与缺省等效。
- [x] **流程类型页工具栏**：「从流程类型库中添加」（开模板选择器，`fm_cate/Index.vue:27`）、「批量删除/批量启用/批量停用」（`selectLists` 为空时禁用，`fm_cate/Index.vue:28-30`）。
- [x] **流程类型模板页工具栏**：「添加」（开编辑弹窗新增态，`fm_cate_mod/Index.vue:26,206-209`）。
- [x] **流程信息页工具栏**：「添加」（开流程信息模板选择器，`fm_info/Index.vue:34,242-244`）、批量删/启/停（`fm_info/Index.vue:35-37`）。
- [x] **流程信息模板页工具栏**：「添加」（开编辑弹窗新增态，`fm_info_mod/Index.vue:35,232-236`）。
- [x] **表格列**：
  - 流程类型：勾选/图标(`<i :class="cateIcon">`)/类型名称/类型简介/排序/启用状态/操作（`fm_cate/Index.vue:147-155,42-44`）；
  - 流程类型模板：图标/类型名称/类型简介/排序/启用状态/操作（`fm_cate_mod/Index.vue:135-142,31-33`）；
  - 流程信息：勾选/流程名称/流程类型(`wfCateName`)/创建日期(`createTime`)/流程简介/状态/操作（`fm_info/Index.vue:156-165`）；
  - 流程信息模板：流程名称/流程类型(`wfCateModName`)/创建日期/流程简介/启用状态/操作（`fm_info_mod/Index.vue:148-156`）。
- [x] **启用状态展示**：`state == 0` 红色"未启用"，`state == 1`"已启用"（`fm_cate/Index.vue:46-49`、`fm_cate_mod/Index.vue:35-38`、`fm_info/Index.vue:48-51`、`fm_info_mod/Index.vue:48-51`）。
- [x] **行操作按钮**：删除/编辑/启停（`state == 1` 显示"停用"success 样式，否则"启用"warning 样式；`fm_cate/Index.vue:51-55`）。
- [x] **单行删除确认与提示**：流程类型/模板"您确认删除【X】流程类型吗？"（`fm_cate/Index.vue:235`、`fm_cate_mod/Index.vue:219`），流程信息/模板"您确认删除【X】业务流程吗？"（`fm_info/Index.vue:268`、`fm_info_mod/Index.vue:246`）；成功后"删除成功！"（各 Index.vue 对应行）。
- [x] **启停确认与提示**："您确定停用|启用【X】流程类型|业务流程吗？"（`fm_cate/Index.vue:334-335`、`fm_cate_mod/Index.vue:231-232`、`fm_info/Index.vue:373-374`、`fm_info_mod/Index.vue:258-259`）；成功后"已停用！"/"已启用！"。
- [x] **删除后分页行为（逐页对齐旧实现）**：流程类型/模板删除后保持当前页重载（`fm_cate/Index.vue:238`、`fm_cate_mod/Index.vue:222`）；流程信息/模板删除后重置回第 1 页（`fm_info/Index.vue:271`、`fm_info_mod/Index.vue:249`）。
- [x] **批量操作确认与提示**：删除"您确认删除选中的信息吗？"/启用"您确认启用选中的信息吗？"/停用"您确认停用选中的信息吗？"（`fm_cate/Index.vue:255,262,268`、`fm_info/Index.vue:289,296,302`）；成功"删除成功！/启用成功！/停用成功！"；批量删除后流程类型页重置第 1 页（`fm_cate/Index.vue:282-284`）、流程信息页重置第 1 页（`fm_info/Index.vue:319-321`），启停后保持当前页。
- [x] **批量操作前置校验（复刻 `util.checkBatchOption`，旧 `src/common/js/utils/util.js:594-627`）**：空选报"请选择需要操作的信息！"；批量启用时存在 `state != 0` 报"不能启用已经启用的信息！"；批量停用时存在 `state != 1` 报"不能停用已经停用的信息！"。
- [x] **从模板库添加双表选择**：待选/已选双表，已选项从待选列表过滤（按 `cateModId`/`wfModId` 去重，`CateModSelector.vue:120-153`、`FlowModSelector.vue:116-149`）；右移添加、左移移除；确定后去重拼接逗号分隔 ID（`CateModSelector.vue:212-220`、`FlowModSelector.vue:209-217`）。
- [x] **LI-079③ 空选拦截**：两个选择器未勾选任何模板点确定时提示"请至少选择一条模板记录"并拦截，严禁发送空串 `cateModIds: ""` / `wfModIds: ""`（旧 `CateModSelector.vue:209-229`、`FlowModSelector.vue:206-227` 可直接提交空串）。
- [x] **选择器添加成功/失败行为**：成功后提示"添加成功！"并关闭刷新列表；失败时不关闭、由统一拦截器提示错误（旧实现成功失败均关闭并刷新，`CateModSelector.vue:221-229`、`FlowModSelector.vue:218-226`；本次收敛为仅成功关闭，核对表备注）。
- [x] **无全选**：旧四页表格均无表头全选框（仅行级勾选），新实现勾选列表头置空保持一致。
- [x] **空数据文案**："没有数据"（旧 `emptyText` 默认值，`fm_cate/Index.vue:135` 等）。

---

## 六、死代码与差异说明（只登记不悄悄改）

- [x] **关联流程入口不建 UI**：旧 `fm_info/Index.vue:56` "关联流程"按钮已注释、`LinkFlow.vue` 无有效入口；本卡仅按任务卡要求在 `src/api/flow/fmConfig.ts` 保留 4 个关联流程接口契约，不建弹窗组件。
- [x] **死复选框列不迁移**：旧 `fm_cate_mod/Index.vue:40-46` 与 `fm_info_mod/Index.vue:40-46` 的复选框列无任何事件绑定（死代码），新页面不再呈现。
- [x] **分页条数**：旧为固定 10 条/页 + 页码跳转输入；新用 `OaTable` 标准分页（`pageSizes [10,20,50,100]` + jumper），默认仍为 10 条/页。
- [x] **选择器失败时保持打开**：见第五节对应条目（旧实现失败也关闭刷新，新实现失败保持打开可重试）。
- [x] **查询区状态下拉占位空串化**：见第五节「查询区启用状态下拉」条目（`STATE_OPTIONS` / `CATE_STATE_OPTIONS`，占位值 `''`，首次加载 `state: null`）。

---

## 七、纯函数与单测核对

- [x] **`composables/fmConfigPure.ts`**：四组表单校验、`isEmptySelectValue`、四个主键 edit/create 判定、`buildCateModIds`/`buildWfModIds`、`extractBatchIds` 全部为纯函数并可单测。
- [x] **`tests/unit/modules/flow/fm-config-pure.spec.ts`**：覆盖上述纯函数全部分支，含 LI-079 主键判断、`wfCateId`/`cateModId` 防 `'null'` 校验、模板选择器非空校验、批量 ID 提取（空选/启停状态拦截/正常）。
- [x] **`tests/unit/modules/flow/fm-config-views.spec.ts`**：覆盖四页查询参数、从模板库添加（含空选拦截不发请求）、新增/编辑按主键分流、单行/批量删除与启停用全链路。
- [x] **`pnpm verify` 全绿**：typecheck / lint / format:check / check:colors / test:unit / build 退出码均为 0。

---

## 八、核对结论

- [x] 全部条目核对打勾完成，无未项。
- [x] 未发现新的旧系统疑似问题（如有，另行上报 Owner 裁定，不在本卡修改）。
