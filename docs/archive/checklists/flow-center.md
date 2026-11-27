# 任务核对表 T-0012：阶段 3 第一层第 1 卡 —— 流程中心顶层大厅（/flow/new、/flow/newmod、五合一列表）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0012` |
| **所属阶段** | 阶段 3：业务模块批量迁移（第一层：顶层全局枢纽与高频入口，`D24`） |
| **任务分支** | `feat/T-0012-flow-center-hub` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0012` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表用于对照旧前端与后端源码 `文件:行` 逐项核实。写代码前先建表，编码完成后逐项核对打勾。

---

## 二、HTTP 与后端接口契约（旧源码与后端对照）

- [x] **新建流程分类列表接口（`listCateWfApi`）**：
  - 路径与方法：`GET /wf/listCateWf`；
  - 旧前端对照：`src/views/flow/new/New.vue:95-100`；
  - 参数：`{ wfFlag: number }`（`0` 全部流程，`1` 常用流程）；
  - 响应类型：`FlowCateWfGroup[]`（包含 `wfCateId, wfCate, wfCount, wfInfos`）。
- [x] **新建流程模板分类列表接口（`listModCateWfApi`）**：
  - 路径与方法：`GET /wf/mod/listCateWf`；
  - 旧前端对照：`src/views/flow/new/NewMod.vue:92-96`；
  - 参数：`{ wfFlag: number }`（`0` 全部流程，`1` 常用流程）；
  - 响应类型：`FlowModCateWfGroup[]`（包含 `cateModId, wfCate, wfCount, wfInfos`）。
- [x] **流程分类下拉字典接口（`listFlowCateApi`）**：
  - 路径与方法：`GET /wf/cate/list`；
  - 旧前端对照：`src/store/modules/flow/form/fm_config/fm_cate/index.js:71-75`；
  - 响应类型：`FlowCateItem[]`（包含 `wfCateId, cateName, cateIcon, ...`）。
- [x] **流程定义列表下拉字典接口（`listWfInfoApi`）**：
  - 路径与方法：`GET /wf/list`；
  - 旧前端对照：`src/store/modules/flow/index.js:15-17`；
  - 参数：`{ state?: number; deleteMark?: number; wfCateId?: number | string }`；
  - 响应类型：`FlowInfoSimpleItem[]`（包含 `wfId, wfName, wfCateId, baseUrl, ...`）。
- [x] **我的请求分页接口（`pageReqProcApi`，`type = 1`）**：
  - 路径与方法：`GET /process/inst/pageReqProc`；
  - 旧前端对照：`src/store/modules/flow/index.js:40-42`、`src/views/flow/Index.vue:478`；
  - 参数：`FlowCenterQueryParams`；
  - 响应类型：`FlowTaskPageResult`（`list, total, pageNum, pageSize, pages`）。
- [x] **流程活动与查询/监控分页接口（`pageProcActApi`，`type = 4` / `type = 5`）**：
  - 路径与方法：`GET /process/inst/pageProcAct`；
  - 旧前端对照：`src/store/modules/flow/index.js:30-32`、`src/views/flow/Index.vue:484-486`；
  - 参数：`FlowCenterQueryParams`；
  - 响应类型：`FlowTaskPageResult`。
- [x] **待办与已办分页接口（复用既有接口）**：
  - 待办：`pageWaitDealTaskApi`（`GET /process/inst/pageWaitDealTask`，`src/api/flow/task.ts:69`）；
  - 已办：`pageDealedTaskApi`（`GET /process/inst/pageDealedTask`，`src/api/flow/task.ts:77`）。
- [x] **待办批量审批与批量知晓接口（`finishTaskBatchApi`，修复 `LI-063`）**：
  - 路径与方法：`POST /process/inst/finishTaskBatch`；
  - 旧前端对照：`src/views/flow/Index.vue:685,702`；
  - 后端对照：`ProcessTaskController.java:1152-1178`（`@PostMapping("/finishTaskBatch")`，接收 `List<Map<String, String>> params`）；
  - 请求体：`Array<{ taskId: number | string; note: string }>`；
  - 修复 `LI-063`：在循环外仅调用 1 次，移除 `debugger`。
- [x] **催办任务接口（`urgeTaskApi`，修复 `LI-064`）**：
  - 路径与方法：`POST /process/inst/urgeTask`；
  - 旧前端对照：`src/views/flow/Index.vue:425,713-723`；
  - 请求体：`{ isSendSms: number; content: string; urgeMsgs: Array<Record<string, unknown>> }`；
  - 修复 `LI-064`：成功后正确重置 `insturgeTaskParam` 的 `isSendSms`、`content` 与 `urgeMsgs`。
- [x] **流程数据导出接口（`exportProcApi`）**：
  - 路径与方法：`GET /process/inst/exportProc`；
  - 旧前端对照：`src/views/flow/Index.vue:442-465`；
  - 后端对照：`ProcessTaskController.java:950-960`（`@RequiresPermissions("process:inst:exportProc")`）；
  - 下载封装：走 `@/core/http` 的二进制流下载封装，附带 `token` 头与文件名自动解析（落实 `LI-004`、`LI-015`、`D17`）。

---

## 三、纯函数与缓存机制核对（`flowCenterPure.ts` 与 `useFlowCenterCache.ts`）

- [x] **路由类型解析 `resolveFlowCenterType`（修复 `LI-065`）**：
  - 优先识别 `query.type`（`1 | 2 | 3 | 4 | 5`）；
  - URL 无 `query.type` 时自动根据 `route.path` 兜底映射：
    - `/flow/index` → `1`（我的请求）
    - `/flow/dealed` → `2`（已办事项）
    - `/flow/waitdeal` → `3`（待办事项）
    - `/flow/search` → `4`（流程查询）
    - `/flow/control` → `5`（流程监控）
    - 其他未匹配 → `4`（兜底为流程查询）。
- [x] **发起流程 URL 拼接 `buildFlowLaunchPath`**：
  - `/flow/new`：`baseUrl` 不含 `?` 拼接 `?wfId=${wfId}&tacheCode=wfApply`，含 `?` 拼接 `&wfId=${wfId}&tacheCode=wfApply`（对照 `New.vue:106-116`）；
  - `/flow/newmod`：`baseUrl` 不含 `?` 拼接 `?wfModId=${wfModId}&tacheCode=wfApply`，含 `?` 拼接 `&wfModId=${wfModId}&tacheCode=wfApply`（对照 `NewMod.vue:102-112`）。
- [x] **流程详情跳转 URL 拼接 `buildFlowDetailPath`**：
  - 查询串：`wfInstId=${row.wfInstId || ''}&procInstId=${row.procInstId || ''}&tacheCode=${row.tacheCode || ''}&taskId=${row.taskId || ''}&isH=${row.isH ?? ''}&userId=${row.userId || ''}`（对照 `Index.vue:561-574`）；
  - 按 `baseUrl` 是否含 `?` 相应使用 `?` 或 `&` 拼接。
- [x] **批量审批参数构造 `buildBatchFinishPayload`（修复 `LI-063`）**：
  - 映射 `taskIds.map(id => ({ taskId: id, note }))`，输出完整数组供单次 POST 请求消费。
- [x] **导出来源标志映射 `resolveExportFromFlag`**：
  - `type === 1` → `1`；`type === 2` → `3`；`type === 3` → `2`；其余 → `4`（对照 `Index.vue:449-457`）。
- [x] **日期先后校验 `validateDateRange`**：
  - 当 `beginDate` 与 `endDate` 均非空且 `beginDate > endDate` 时返回无效提示。
- [x] **本地存储缓存机制 `useFlowCenterCache`**：
  - 对齐旧 `src/common/js/business/flowUtil.js`；
  - 隔离键：`flowSearchParams_${type}` 与 `flowPageData_${type}`；
  - 读写使用 `@/core/storage`（`swStorage`），支持同域隔离与有效期控制。

---

## 四、新建流程大厅视图核对（`/flow/new` 与 `/flow/newmod`）

- [x] **全部/常用流程切换**：
  - 提供「全部流程」（`wfFlag = 0`，默认激活）与「常用流程」（`wfFlag = 1`）按钮组；
  - 切换时重新拉取对应接口并刷新卡片。
- [x] **分类卡片网格 `FlowCategoryLaunchGrid`**：
  - 卡片头部展示分类名称与数量：`${item.wfCate?.cateName ?? ''}(${item.wfCount ?? 0})`；
  - 卡片内部列出 `item.wfInfos`，展示 `itemInfo.wfName`，底部带虚线分隔，支持主题色悬浮可点击；
  - 样式使用 `src/styles/tokens.scss` 设计令牌（严禁硬编码色值）；
  - 数据为空时展示 `el-empty`（文案「没有数据」）。
- [x] **路由跳转**：
  - 点击流程项调用 `buildFlowLaunchPath` 拼装路由并通过 `router.push` 跳转发起页。

---

## 五、流程中心五合一列表视图核对（`FlowCenterListView.vue`）

- [x] **顶部筛选栏 `FlowCenterFilterBar`**：
  - 当 `type !== 3`：渲染「全部（`null`）/ 未归档（`0`）/ 已归档（`1`）」按钮组，点击保留 `thisYear` 并重置其余参数调用 `getList()`；
  - 当 `type === 3`：渲染关键字输入框（`placeholder="输入流程名称关键字查询"`，绑定 `param.wfTitle`，回车触发搜索）与「查询」按钮；
  - 导出按钮：检查 `hasPermission('process:inst:exportProc')` 权限，点击调起下载；
  - 高级筛选折叠区：
    - `流程类型`：`param.wfCateId`，切换联动拉取 `listWfInfoApi` 刷新流程名称下拉；
    - `流程名称`：`param.wfId`；
    - `流程标题`（`type !== 3` 显示）：文本输入；
    - `创建日期`：`param.createTimeType`（全部/今天/本周/本月/本季度/本年/指定日期范围）；
    - 指定日期范围（`createTimeType === 6`）：两个日期选择器（`YYYY-MM-DD`）+ 日期先后校验；
    - 「查询」、「重置」按钮；
    - 右侧年份范围切换按钮：「全部数据」（`param.thisYear === true`，primary）/「近一年数据」（`param.thisYear === false`，warning）。
- [x] **表格工具栏与弹窗交互**：
  - **催办（`type === 4 || type === 5`）**：
    - 「催办」按钮（`wfInstIds.length === 0` 时禁用）；
    - 表格首列「勾选」：仅在 `row.isH != 1 && row.userId && String(row.userId) !== String(loginUserId)` 时渲染复选框；
    - 催办弹窗 `FlowUrgeDialog`（是否发短信单选 `1/0` 默认 `0`，催办提示多行文本）；
    - 确认提交后重置 `insturgeTaskParam`（修复 `LI-064`），清空选中，刷新列表。
  - **批量审批 / 批量知晓（`type === 3`）**：
    - 「批量审批」（`type="success"`）与「批量知晓」（`type="danger"`）按钮（`taskIds.length === 0` 时禁用）；
    - 表格首列「勾选」：为每行待办任务渲染绑定 `row.taskId` 的复选框；
    - 批量知晓：确认框提示 `您将【${taskIds.length}】条知晓，确认继续吗？`，确认后组装完整数组并循环外单次调用接口（修复 `LI-063`）；
    - 批量审批：Prompt 弹窗提示 `您将【${taskIds.length}】条流程，确认继续吗？` 并输入审批意见，确认后组装完整数组并循环外单次调用接口，无 `debugger`（修复 `LI-063`）。
- [x] **表格数据列与行点击跳转**：
  - 列顺序对齐 `fieldsData`：勾选列、归属企业、流程类型、流程名称（回退高亮与 title 提示）、流程标题（可点击链接）、是否归档、发起人、发起时间、当前节点、当前处理人、流程状态；
  - 点击流程标题调用 `buildFlowDetailPath` 跳转流程详情。
- [x] **分页与页码跳转**：
  - 分页控件：分页切换、每页条数、页码输入框 `toPage` 与「跳转」按钮（`isGoOk` 边界校验）及右侧汇总文案。

---

## 六、机器门禁与测试验收

- [x] **路由注册（`src/app/router.ts`）**：
  - 注册 `/flow` 重定向及 7 条流程中心路由。
- [x] **台账更新（`docs/migration-ledger.md`）**：
  - 将 8 条路由状态从「开发中」更新为「待验收」。
- [x] **单元测试（`tests/unit/modules/flow/`）**：
  - `flow-center-pure.spec.ts` 覆盖全部纯函数、缓存与修复逻辑；
  - `flow-center-views.spec.ts` 覆盖视图交互与组件行为。
- [x] **机器门禁（`pnpm verify`）全绿**：
  - `pnpm typecheck`（0 错误）；
  - `pnpm lint`（0 错误、0 警告，单文件 ≤ 400 行）；
  - `pnpm format:check`（Prettier 全过）；
  - `pnpm check:colors`（0 硬编码色值）；
  - `pnpm test:unit`（单元测试全部通过）；
  - `pnpm build`（生产构建成功）。
