# 任务核对表 T-0017：阶段 3 第二层第 4 卡 —— 系统日志、文件审计记录与开标人员管理（4 路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0017` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第二层（系统管理与流程配置管理，`D24`） |
| **任务分支** | `feat/T-0017-system-audit-bid` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0017`（唯一工作目录，自 `main@82a37db` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（第一轮只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 实测复核无误） |
| **新前端模块目录** | `src/modules/system/audit-bid/`（`types.ts`、`routes.ts`、`composables/auditBidPure.ts`、`components/BidOpenStaffDialog.vue`、`views/` 4 个视图） |
| **新前端接口文件** | `src/api/system/auditBid.ts`（本卡独占，未修改 `src/api/index.ts` 及其他 API 文件） |
| **本表编写与勾选方式** | 第一阶段由并行子代理「核对表」依据 `AGENTS.md` §6「接口契约零改动」与 §7「即时对齐」规则，只读对照旧前端与后端源码逐条整理（复选框初始全为 `[ ]`）；第二阶段（2026-11-09，接 lead「代码已就位，开始勾对」通知）逐项读取新代码与旧源码行为比对后勾选，并在条目后备注新代码 `文件:行` 依据；第三轮（同日，接 lead 补测通知）勾选 §九 末项并同步单测用例总数；第四轮（同日，接 lead 审查升级项「UA 列字段名」修复通知）按实证结论校正 §四/§八/§九/§十一 并同步勾选统计 |

说明：本表只登记已对照旧前端/后端源码 `文件:行` 核实的行为基线；旧前端行号均基于上述基准 commit。任务卡与旧源码不一致处统一在「§八 差异说明」记录，取舍原则为**旧源码与后端实际实现优先**。勾选结果：**99 / 99 条已全部勾选**（含 §九 末项「无打印/导出入口断言」补测勾选，以及审查升级项「UA 列按真实键名 `ua` 渲染」修复后新增的覆盖条目）。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/system/audit-bid/routes.ts` 导出路由数组**：导出 `systemAuditBidRoutes: RouteRecordRaw[]`，集中定义本卡 4 条路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/system/audit-bid/routes.ts:9-38`（4 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import 与 1 行展开（另 1 行中文注释与 T-0015/T-0019 惯例一致）；新实现依据：`src/app/router.ts:17`（`import { systemAuditBidRoutes } from '@/modules/system/audit-bid/routes'`）、`src/app/router.ts:177-178`（注释 + `...systemAuditBidRoutes`，展开于 `...systemRoleAuthRoutes` 之后、兜底路由之前）；未修改 `docs/migration-ledger.md` 与 `docs/legacy-issues.md`。

---

## 三、`/system/log` 系统日志（`views/SystemLogView.vue`）

- [x] **路由与注册**：路径 `system/log`、路由名 `SystemLog`、页面标题（`meta.title`）`系统日志`、无小写 alias（旧路径本身即全小写）；旧对照 `src/router/system/index.js:156-161`、旧组件 `src/views/system/log/Log.vue`（246 行）；新实现依据：`routes.ts:11-15`。
- [x] **筛选字段与默认值**：日志类型下拉 `logType`（默认 `''`，占位「请选择日志类型」，空选项文案「请选择日志类型」，选项取自字典 `logType`，`item.keyValue` 为值、`item.valueName` 为文案）、操作人输入 `userName`（默认 `''`，回车查询）、开始/结束时间（`YYYY-MM-DD HH:mm:ss`，可清空）；旧对照 `Log.vue:11-31,75-85`；新实现依据：`SystemLogView.vue:77-121`（筛选项）、`types.ts:22-32`（`DEFAULT_SYS_LOG_QUERY`）。
- [x] **初始查询参数全量（`paramData`）**：`{ pageNo: 1, pageSize: 10, entId: '', userName: '', logType: '', operation: '', startTime: '', endTime: '', state: '' }`；「重置」整体还原并回第 1 页；旧对照 `Log.vue:75-85,198-202`；新实现依据：`types.ts:22-32`、`SystemLogView.vue:57-60`（`Object.assign(query, DEFAULT_SYS_LOG_QUERY)`）。`operation`/`state`/`entId` 冗余参数按零改动原则原样保留（mapper 仅识别部分，见 `StmSysLogMapper.xml:28-54`）。
- [x] **必填与校验**：无必填项、无表单校验；查询/重置/翻页均直接发请求；旧对照 `Log.vue:157-159,194-197,229-233`；新实现依据：`SystemLogView.vue:51-66`（无任何 rules 校验）；旧版「页码跳转框 + 越界禁用」由 `OaTable` 的 `el-pagination`（layout 含 `jumper`）等价提供，新实现依据：`src/components/table/OaTable.vue:133-144`。
- [x] **表格列顺序与值映射（6 列）**：日志类型 `logTypeName`（字典按 `keyValue` 匹配 `valueName`，未命中空串）、日志内容 `operation`、操作时间 `createTime`、操作人 `userName`、登录账号 `loginCode`、IP地址 `ip`；旧对照 `Log.vue:137-144,235-242`、`StmSysLogMapper.xml:22-26`、`SysLogExtend.java:15-20`；新实现依据：`SystemLogView.vue:133-142`（列顺序一致）、`auditBidPure.ts:135-143`（`formatLogTypeName`）。
- [x] **行主键**：`seqId`；旧对照 `StmSysLogMapper.xml:8,23`；新实现依据：`SystemLogView.vue:130`（`row-key="seqId"`）、`auditBid.ts:41`（`SysLogItem.seqId`）。
- [x] **按钮、操作与确认文案**：仅「查询」「重置」，无新增/删除/审批/批量操作，无确认弹窗；旧对照 `Log.vue:33-36,181-202`；新实现依据：`SystemLogView.vue:76`（`OaSearchBar` 的 search/reset）、`51-60`；旧 `caption` 属性与 `rowClicked/rowDblClicked` 行事件按新仓约定不迁移（页面标题由路由 meta 提供）。
- [x] **分页行为**：分页绑 `pageNo`/`pageSize`，翻页/跳页重新请求；旧对照 `Log.vue:51,62,194-197,229-233`；新实现依据：`SystemLogView.vue:128-131` + `OaTable.vue:66-75,133-144`；差异说明：新仓 `OaTable` 分页layout 为 `total, sizes, prev, pager, next, jumper`，比旧版多「每页条数选择器」（`pageSizes` 默认 `[10,20,50,100]`），属仓库标准组件能力（与 T-0009/T-0015 等既有迁移模块一致），不涉及接口契约。
- [x] **接口契约 —— 日志类型字典**：`GET /sm/dict/getDictValByKeyCode`，参数 `{ keyCode: 'logType' }`；旧对照 `store/modules/system/dict/index.js:110-115`、`Log.vue:162-168`、后端 `SysDictController.java:55-58`；新实现依据：`auditBid.ts:35-37`（`getLogTypeDictApi`，路径与旧源码一致，未采用任务卡的 `getSmDictValByKeyCode`）。
- [x] **接口契约 —— 日志分页查询**：`GET /sm/log/pageSysLog`，参数同「初始查询参数全量」；响应 `PageResult`，行字段 `seqId/userName/loginCode/entId/orgId/logType/operation/method/params/time/ip/createTime/logTypeName`；旧对照 `store/modules/system/log/index.js:14-19`、`Log.vue:187`、后端 `SysLogController.java:37-40` → `StmSysLogServiceImpl.java:31-52` → `StmSysLogMapper.xml:22-57`；新实现依据：`auditBid.ts:77-79`（`pageSysLogApi`）、`auditBid.ts:40-56`（`SysLogItem` 字段）。
- [x] **打印/导出行为**：**无**；旧 `Log.vue` 全文无打印/导出/下载代码；新实现依据：`SystemLogView.vue:1-159` 全文无打印导出入口。

---

## 四、`/system/FileOperationRecord` 文件操作记录（`views/FileOperationRecordView.vue`）

- [x] **路由与注册**：路径 `system/FileOperationRecord`（大小写原样）、路由名 `SystemFileOperationRecord`、页面标题 `文件操作记录`、小写 alias `['/system/fileOperationRecord']`；旧对照 `src/router/system/index.js:177-182`；新实现依据：`routes.ts:17-22`。
- [x] **筛选字段与默认值**：操作类型下拉 `operationType`（默认 `''`，选项 上传 `'0'`/下载 `'1'`/预览 `'2'`/删除 `'3'`）、操作人 `staffName`、开始/结束时间、文件名 `fileName`、客户端 `clientType`（默认 `''`，LI-078 修复新增，选项 web端 `"web"`/小程序端 `'applet'`）；旧对照 `FileOperationRecord.vue:11-13,19-21,24-31,38-40,44-51,183-192,104-113`；新实现依据：`FileOperationRecordView.vue:63-129`、`types.ts:79-90`（`FILE_OPERATION_TYPE_OPTIONS`/`CLIENT_TYPE_OPTIONS`）。
- [x] **初始查询参数全量（`paramData`）**：`{ pageNo: 1, pageSize: 10, entId: '', staffName: '', fileName: '', operationType: '', clientType: '', startTime: '', endTime: '' }`；重置整体还原并回第 1 页；旧对照 `FileOperationRecord.vue:104-113,234-238`；新实现依据：`types.ts:38-48`（`DEFAULT_FILE_OPERATION_QUERY`，含 LI-078 的 `clientType: ''`）、`FileOperationRecordView.vue:44-47`。
- [x] **必填与校验**：无必填项、无表单校验；跳页越界禁用由分页组件等价提供；旧对照 `FileOperationRecord.vue:74-80,201-203,245-248`；新实现依据：`FileOperationRecordView.vue:38-53`（无 rules）、`OaTable.vue:133-144`。
- [x] **表格列顺序与值映射（8 列）**：用户名 `staffName`、所属部门 `orgName`、IP地址 `ipAddr`、客户端 `clientType`、UA `ua`、文件名 `fileName`、操作类型 `operationType`（`0`上传/`1`下载/`2`预览/`3`删除）、操作时间 `operationTime`；旧对照 `FileOperationRecord.vue:61-66,167-177`、`StmFileOperationRecordMapper.xml:19-28`、`FileOperationRecordDto.java:13-23`；新实现依据：`FileOperationRecordView.vue:141-163`（列顺序与旧一致）、`auditBidPure.ts:149-156`。UA 列按**后端真实 JSON 键名 `ua`** 渲染并保留 `uA` 兜底：`FileOperationRecordView.vue:145-150`（插槽 `row.ua ?? row.uA ?? '-'`）、`auditBid.ts:88-96`（字段 `ua`）；实证依据：后端 DTO 属性名为 `uA`（Lombok 生成 `getUA()`），但 ObjectMapper 显式配置 `PropertyNamingStrategy.LOWER_CAMEL_CASE`（`WebMvcConfigurer.java:101`），Jackson 2.11.4 实际序列化键名为小写 `ua`（已用同版本 jar 本地实证）；旧前端列键 `ua` 本就正确，详见 §八 补充差异三。
- [x] **行主键**：响应无主键字段，表格不传 `row-key`；旧对照 `StmFileOperationRecordMapper.xml:19-28`；新实现依据：`FileOperationRecordView.vue:132-140`（注释明示「响应无主键，不传 row-key」）。
- [x] **按钮、操作与确认文案**：仅「查询」「重置」，无行内操作、无批量操作、无确认弹窗；LI-078 移除未定义的 `@row-clicked`/`@row-dblclicked` 绑定；旧对照 `FileOperationRecord.vue:54-57,60,210-250`；新实现依据：`FileOperationRecordView.vue:62`（search/reset）、`:132`（注释「严禁绑定任何行点击/行双击事件」，模板确无行事件绑定）。
- [x] **接口契约**：`GET /sm/fileOperationRecord/listRecord`，参数同「初始查询参数全量」；响应 `PageResult`，行字段 `staffName/orgName/ipAddr/clientType/ua/fileName/operationType/operationTime`（`ua` 为后端真实 JSON 键名，DTO 属性名为 `uA`，见 §八 补充差异三）；旧对照 `FileOperationRecord.vue:225`、后端 `FileOptionRecordController.java:31-37` → `StmFileOperationRecordServiceImpl.java:36-58,60-69` → `StmFileOperationRecordMapper.xml:19-55`；新实现依据：`auditBid.ts:117-121`（`listFileOperationRecordApi`）、`auditBid.ts:82-100`（行契约，`ua` 字段含实证注释）；`clientType` 后端不过滤但按零改动原则原样发送（`auditBid.ts:123` 注释已注明）。
- [x] **打印/导出行为**：**无**；旧 `FileOperationRecord.vue` 全文无打印/导出/下载代码；新实现依据：`FileOperationRecordView.vue:1-174` 全文无打印导出入口。

---

## 五、`/system/FileAccessReqRecord` 文件权限申请记录（`views/FileAccessReqRecordView.vue`）

- [x] **路由与注册**：路径 `system/FileAccessReqRecord`（大小写原样）、路由名 `SystemFileAccessReqRecord`、页面标题 `文件权限申请记录`、小写 alias `['/system/fileAccessReqRecord']`；旧对照 `src/router/system/index.js:183-189`；新实现依据：`routes.ts:24-29`。
- [x] **筛选字段与默认值**：请求人姓名 `requesterName`、请求时间起止 `startTime`/`endTime`、文件名 `fileName`、请求类型 `accessType`（默认 `''`，阅览 `'0'`/下载 `1`）、请求状态 `authorized`（默认 `''`，未处理 `'0'`/允许 `'1'`/拒绝 `'2'`/取消 `'3'`/超时 `'4'`）；旧对照 `FileAccessReqRecord.vue:10-12,15-22,29-31,36-42,47-53,117-127,197-208`；新实现依据：`FileAccessReqRecordView.vue:146-212`、`types.ts:93-105`（下载项旧版即为数字 `1`，原样保留）。
- [x] **初始查询参数全量（`paramData`）**：`{ pageNo: 1, pageSize: 10, requesterName: '', fileName: '', startTime: '', endTime: '', authorized: '', accessType: '' }`；重置整体还原并回第 1 页；旧对照 `FileAccessReqRecord.vue:117-127,270-274`；新实现依据：`types.ts:51-60`（`DEFAULT_FILE_ACCESS_QUERY`）、`FileAccessReqRecordView.vue:104-107`。
- [x] **必填与校验**：无必填项、无表单校验；跳页越界禁用由分页组件等价提供；旧对照 `FileAccessReqRecord.vue:90-95,219-221,281-284`；新实现依据：`FileAccessReqRecordView.vue:98-113`（无 rules）、`OaTable.vue:133-144`。
- [x] **表格列顺序与值映射（10 列）**：请求人姓名 `requesterName`、请求人电话号 `requestPhoneNumber`、文件名 `fileName`、请求类型 `accessType`（`0`阅览/`1`下载）、申请事由 `reason`、请求时间 `createTime`、请求状态 `authorized`（5 态映射）、处理人 `handlerName`、处理时间 `handleTime`、处理 `operation`；旧对照 `FileAccessReqRecord.vue:64-75,180-191`、`StmFileAccessRequestsMapper.xml:32-70`；新实现依据：`FileAccessReqRecordView.vue:224-270`（列顺序一致）、`auditBidPure.ts:162-170,184-189`；`handlerName` 后端不返回、旧代码同为空列，按行为兼容保留空列（见 §八 其他已核实取舍三）。
- [x] **行主键与审批入参**：行标识 `requestId`，审批接口参数名 `reqId`；旧对照 `StmFileAccessRequestsMapper.xml:8`、`FileAccessReqRecord.vue:80-81,287-311`；新实现依据：`FileAccessReqRecordView.vue:221`（`row-key="requestId"`）、`auditBid.ts:177-188`（`allowFileAccessApi/rejectFileAccessApi` 收 `reqId`）。
- [x] **按钮、操作与确认文案**：行内「同意」「拒绝」，`authorized != 0` 时禁用；点击直接调用接口、无确认弹窗（与旧版一致）；成功后提示并刷新；旧对照 `FileAccessReqRecord.vue:56-59,79-82,287-311`；新实现依据：`FileAccessReqRecordView.vue:251-267`（按钮文案「同意」「拒绝」）、`:116-129`（无确认框直接调用 + 刷新）、`auditBidPure.ts:176-178`（`canHandleFileAccess`）。文案差异：旧版 toast 为「恭喜！」+「处理成功！」双段，新实现仅 `ElMessage.success('处理成功！')`（消息体一致，标题未迁移），已作为观察项上报 lead。
- [x] **轮询行为（LI-077）**：3000ms 静默轮询当前页；单一受控定时器（重建前清理、`onUnmounted` 清理）；静默刷新传 `{ showLoading: false, showError: false }`；旧对照 `FileAccessReqRecord.vue:239-268`；新实现依据：`FileAccessReqRecordView.vue:40-58`（`stopPolling`/`startPolling` 先清理再重设）、`:87-95`（静默刷新 + `inFlight` 串行保护）、`:131-137`（`onMounted` 启动、`onUnmounted` 清理）、`auditBid.ts:165-170`（options 透传）。
- [x] **接口契约 —— 分页查询**：`GET /fileAccess/listRecord`，参数同「初始查询参数全量」；响应 `PageResult`，行字段见「表格列」；旧对照 `FileAccessReqRecord.vue:246,260`、后端 `FileAccessController.java:92-96` → `StmFileViewRequestsServiceImpl.java:38-56` → `StmFileAccessRequestsMapper.xml:32-70`；新实现依据：`auditBid.ts:165-170`、`auditBid.ts:124-144`（行契约含 `requestId`/`requesterName`/`requestPhoneNumber`/`reason`/`createTime`/`handler`/`handleTime`/`authorized`/`accessType`/`fileName`/`handlerName`）。
- [x] **接口契约 —— 允许访问**：`GET /fileAccess/allowed`，参数 `{ reqId }`；后端 `FileAccessController.java:98-101,108-137`（仅 `authorized == 0` 可处理）；新实现依据：`auditBid.ts:177-179`、`FileAccessReqRecordView.vue:116-121`。
- [x] **接口契约 —— 拒绝访问**：`GET /fileAccess/rejected`，参数 `{ reqId }`；后端 `FileAccessController.java:103-106,108-137`；新实现依据：`auditBid.ts:186-188`、`FileAccessReqRecordView.vue:124-129`。
- [x] **卡片标题（LI-077）**：固定 `文件访问请求记录`；旧对照 `FileAccessReqRecord.vue:134-137`（误复制「文件操作日志」）；新实现依据：`FileAccessReqRecordView.vue:142-143`（`<h2 class="page-title">文件访问请求记录</h2>`）。
- [x] **打印/导出行为**：**无**；旧 `FileAccessReqRecord.vue` 全文无打印/导出/下载代码；新实现依据：`FileAccessReqRecordView.vue:1-301` 全文无打印导出入口。

---

## 六、`/system/bidopen` 开标人员管理（`views/BidOpenUserView.vue`）

- [x] **路由与注册**：路径 `system/bidopen`、路由名 `SystemBidOpen`、页面标题 `开标人员管理`、无 alias；旧对照 `src/router/system/index.js:86-91`、旧组件 `src/views/system/bid_open_user/BidOpen.vue`（429 行）；新实现依据：`routes.ts:31-35`。
- [x] **筛选字段与默认值**：是否总公司下拉 `isHeadOrg`（默认 `null`，选项 是 `'1'`/否 `'0'`，「请选择」由 clearable 占位表达）、开标人员姓名 `staffName`（默认 `''`，回车查询）；按钮「搜索」「重置」；旧对照 `BidOpen.vue:14-21,25-30,164-165,267-276`；新实现依据：`BidOpenUserView.vue:127-146`、`types.ts:108-111`、`types.ts:63-69`。
- [x] **表格列顺序与值映射（6 列）**：勾选列（多选，按 `seqId` 行键）、开标人员姓名 `staffName`、是否为总公司 `isHeadOrg`（`1`→是，其他→否）、部门 `orgName`、手机号 `mobile`、操作（删除）；旧对照 `BidOpen.vue:36-49,171-178`、`DefOpenManConfigMapper.xml:15-34`；新实现依据：`BidOpenUserView.vue:174-194`（`type="selection"` 替代旧自定义 checkbox，语义等价）、`auditBidPure.ts:195-197`（`formatIsHeadOrg`）。
- [x] **工具栏与操作**：`添加`（打开新增弹窗）、`批量删除`（无选中行时禁用）；行内 `删除`；删除类操作均弹确认框；旧对照 `BidOpen.vue:8-11,47-49,287-292,297-334,372-380`；新实现依据：`BidOpenUserView.vue:160-172`（工具栏 + `:disabled="selectedRows.length === 0"`）、`:188-194`（行内删除）。
- [x] **确认与成功文案**：单行删除确认 `您确认要删除该开标人员?`（标题「提示」），批量删除确认 `您确认删除选中的信息吗？`，成功提示 `删除成功！`，空选拦截 `请选择需要操作的信息！`；删除后回第 1 页并清空选中；旧对照 `BidOpen.vue:287-292,305-310,316-329,372-380`、`util.js:594-627`；新实现依据：`BidOpenUserView.vue:78-93`（单删）、`:96-117`（批删）、`auditBidPure.ts:219-227`（`checkBidOpenBatchOption`）。
- [x] **批量删除选中收集**：多选收集后最终提交 `seqId` 数组；旧对照 `BidOpen.vue:38,184,301-303,338-370`、`util.js:598-614`；新实现依据：`BidOpenUserView.vue:63-65`（`selection-change` → `selectedRows`）、`:111`（`collectBidOpenSeqIds`）、`auditBidPure.ts:203-213`；新实现以 `seqId` 作为行键（`row-key="seqId"`），规避旧代码「按 staffId 维护选中、按 seqId 提交」的不一致（见 §十一-5）。
- [x] **分页行为**：`pageSize` 默认 10，翻页/跳页重新请求；删除成功后回第 1 页；旧对照 `BidOpen.vue:54,179-181,241-244,277-281,372-379`；新实现依据：`BidOpenUserView.vue:57-61,91,113`、`OaTable.vue:133-144`；每页条数选择器为 `OaTable` 标准能力（同 §三 分页行为说明）。
- [x] **接口契约 —— 分页查询**：`POST /staff/base/pageBidOpenMan`，请求体 `{ pageNo, pageSize, staffName, deleteMark: 0, isHeadOrg }`（`isHeadOrg` 为 `null` 表示全部）；响应 `PageResult<OpenManConfigData>`（`seqId/entId/staffId/isHeadOrg/deleteMark/staffName/mobile/orgName/userId`）；旧对照 `BidOpen.vue:246-266,249-255`、后端 `StaffHandler.java:732-742` → `DefOpenManConfigMapper.xml:15-34`；新实现依据：`auditBid.ts:219-223`（`pageBidOpenManApi`）、`auditBid.ts:191-212`（请求体含 `deleteMark`/`isHeadOrg`）、`auditBidPure.ts:100-106`（`deleteMark` 兜底 0、`isHeadOrg` 兜底 null）、`types.ts:63-69`。
- [x] **接口契约 —— 新增开标人员**：`POST /staff/base/addBidOpenMan`，请求体 `{ staffId, staffName, isHeadOrg }`（`isHeadOrg` 默认 `'1'`）；旧对照 `BidOpen.vue:110-128,382-407`、后端 `StaffHandler.java:676-697`；新实现依据：`auditBid.ts:241-243`、`auditBid.ts:230-234`（`AddBidOpenManPayload`）、`BidOpenStaffDialog.vue:112-116`、`types.ts:120-124`（表单模型 `isHeadOrg` 默认 `'1'`）。
- [x] **接口契约 —— 删除开标人员**：`POST /staff/base/removeBidOpenMan`，请求体为 `seqId` 数组（单行 `[row.seqId]`，批量传选中行 `seqId` 数组）；旧对照 `BidOpen.vue:307,372-380`、`src/store/actions.js:26-30`、后端 `StaffHandler.java:704-721`；新实现依据：`auditBid.ts:250-252`（`removeBidOpenManApi(seqIds)`）、`BidOpenUserView.vue:89,111`。
- [x] **新增弹窗结构与表单字段**：标题 `新增开标人员`；表单：开标人员 `staffName`（必填，`开标人员不能为空`，输入框 + 「选择开标人员」按钮切页签）、是否总公司 `isHeadOrg`（必填，默认 `'1'`，选项 是 `'1'`/否 `'0'`，`是否总公司不能为空`）；校验失败仅提示不关闭；旧对照 `BidOpen.vue:73-100,110-128,214-240,382-410`；新实现依据：`BidOpenStaffDialog.vue:128-137`（`OaDialog`，`title="新增开标人员"`、`confirm-text="保存"`）、`:139-157`（员工信息页签表单）、`:104-123`（校验不通过 `ElMessage.warning` 且不关闭）。差异说明：新实现**保留旧版双页签结构**（员工信息 / 开标人员信息库）而非折叠为单表格，行为与旧版逐点对应（见 §八 其他已核实取舍五已按实际实现更正）。
- [x] **选人弹窗（旧 `UserGrid.vue`）**：`GET /staff/base/page`，参数 `{ staffName: '', state: 1, hasUser: 1, deleteMark: 0, pageNo: 1, pageSize: 5 }`；列 姓名 `staffName`/机构 `orgName`；选择后回填 `staffId`/`staffName` 并切回员工信息页签；分页统一绑 `pageNo`（LI-078）；旧对照 `src/views/processEntrust/UserGrid.vue:51-58,109-113,30,145-188`、后端 `StaffHandler.java:72-78` → `DefStaffBaseServiceImpl.java:316-357` → `DefStaffBaseMapper.xml:58-156`；新实现依据：`auditBid.ts:268-279`（`pageBidOpenStaffApi` 固定附带 `state:1/hasUser:1/deleteMark:0`、`pageSize` 兜底 5，委托 `src/api/staff` 的 `pageStaffApi` 避免重复定义 `/staff/base/page`）、`BidOpenStaffDialog.vue:160-190`（信息库页签 + 「选择」按钮）、`:92-97`（回填并切页签）、`:85-89`（分页回写 `pageNo`）、`auditBidPure.ts:112-119`。
- [x] **新增提交与反馈**：校验通过后 `POST /staff/base/addBidOpenMan`，成功提示 `保存成功！`，刷新列表（保留当前页）并关闭弹窗；「取消」直接关闭；旧对照 `BidOpen.vue:382-410`；新实现依据：`BidOpenStaffDialog.vue:104-123`（保存 + `emit('saved')` + 关闭）、`BidOpenUserView.vue:73-75`（`handleSaved` 仅刷新不重置页码）。
- [x] **打印/导出行为**：**无**；旧 `BidOpen.vue` 全文无打印/导出/下载代码；新实现依据：`BidOpenUserView.vue:1-223`、`BidOpenStaffDialog.vue:1-232` 全文无打印导出入口。

---

## 七、`LI-077` / `LI-078` 处置专节（Owner 已裁定，依据 `docs/legacy-issues.md:117-118`）

- [x] **LI-077-① 卡片标题笔误**：旧代码问题 `FileAccessReqRecord.vue:135`（默认 `caption` 误复制为 `"文件操作日志"`）；Owner 裁定：**修**（`docs/legacy-issues.md:117`）；新仓落实：`FileAccessReqRecordView.vue` 标题固定 `"文件访问请求记录"`，新实现依据：`FileAccessReqRecordView.vue:142-143`；验收标准达成：`audit-bid-views.spec.ts:337-358`（断言页面文案包含「文件访问请求记录」）。
- [x] **LI-077-② 轮询定时器叠加泄漏**：旧代码问题 `FileAccessReqRecord.vue:239-268`（每次 `loadData()` 都新建 `setInterval(..., 3000)` 且从不清理、销毁不 `clearInterval`）；Owner 裁定：**修**（`docs/legacy-issues.md:117`）；新仓落实：单一受控定时器，重建前清理、`onUnmounted` 清理，静默刷新传 `{ showLoading: false, showError: false }`，新实现依据：`FileAccessReqRecordView.vue:44-58,87-95,131-137`、`auditBid.ts:163-169`；验收标准达成：`audit-bid-views.spec.ts:418-463`（3000ms 仅 1 次静默拉取且 options 为 `{showLoading:false,showError:false}`；查询/翻页/审批后 3000ms 仅 1 次额外拉取；卸载后 10000ms 零拉取）。
- [x] **LI-078-① `clientType` 初始字段缺失**：旧代码问题 `FileOperationRecord.vue:104-113`（`paramData` 未声明 `clientType`，重置后残留）；Owner 裁定：**修**（`docs/legacy-issues.md:118`）；新仓落实：默认查询状态含 `clientType: ''`，重置完整清空 `staffName/fileName/operationType/clientType/startTime/endTime` 并回第 1 页，新实现依据：`types.ts:38-48`、`FileOperationRecordView.vue:44-47`、`auditBidPure.ts:71-80`（查询构造兜底 `clientType ?? ''`）；验收标准达成：`audit-bid-pure.spec.ts:70-87`、`audit-bid-views.spec.ts:259-301`（重置后各字段空串、`clientType === ''`、`pageNo === 1`）。
- [x] **LI-078-② 未定义行事件绑定**：旧代码问题 `FileOperationRecord.vue:60`（绑定 `@row-clicked`/`@row-dblclicked` 但 `methods`（`:210-250`）未定义）；Owner 裁定：**修**（`docs/legacy-issues.md:118`）；新仓落实：移除无效行事件绑定，新实现依据：`FileOperationRecordView.vue:132-140`（模板无任何行事件，注释明示）；验收标准达成：`audit-bid-views.spec.ts` 文件操作记录 4 条用例挂载与交互均无未定义方法告警。
- [x] **LI-078-③ 选人弹窗分页字段名错位**：旧代码问题 `UserGrid.vue:30`（分页器 `v-model="param.pageNum"`，实际参数为 `pageNo`）；Owner 裁定：**修**（`docs/legacy-issues.md:118`）；新仓落实：弹窗分页统一绑 `pageNo`，新实现依据：`BidOpenStaffDialog.vue:85-89`（`handleStaffPaginationChange` 回写 `staffQuery.pageNo`）、`auditBid.ts:268-279`（请求仅含 `pageNo`/`pageSize`）；验收标准达成：`audit-bid-views.spec.ts:634-647`（翻页后 `pageStaffApi` 收到 `pageNo: 3, pageSize: 5`，无 `pageNum` 字段）。

---

## 八、任务卡 §4.1 与旧源码差异说明专节（取舍依据：`AGENTS.md` §6「接口契约零改动」与 §7 即时对齐规则）

> 凡任务卡与旧源码（基准 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`）及后端实际实现不一致处，**一律以旧源码与后端实现为准**；下列差异均已在新实现中落实并经本轮勾对确认。

- [x] **§4.1.1 字典接口路径差异**：任务卡写 `GET /sm/dict/getSmDictValByKeyCode`；旧前端 `store/modules/system/dict/index.js:110-115` 与后端 `SysDictController.java:55` 实际为 `GET /sm/dict/getDictValByKeyCode` → **采用旧源码路径**；新实现依据：`auditBid.ts:35-37`（本卡接口文件内本地定义 `getLogTypeDictApi`，路径 `'/sm/dict/getDictValByKeyCode'`，参数 `{ keyCode: 'logType' }`）。
- [x] **§4.1.1 表格列差异**：任务卡写 `logId`/`result`/`remark`；旧 `Log.vue:137-144` 实际列为 `logTypeName/operation/createTime/userName/loginCode/ip`，mapper `StmSysLogMapper.xml:22-26`（`sl.*`）亦无 `result`/`remark` → **采用旧源码列**；行主键用 `seqId`；新实现依据：`SystemLogView.vue:133-142`、`SystemLogView.vue:130`（`row-key="seqId"`）。
- [x] **§4.1.2 筛选参数与选项差异**：任务卡写 `userName` 与 `clientType`（`''`/`'PC端'`/`'移动端'`）；旧 `FileOperationRecord.vue:104-113,183-192` 实际为 `staffName` 与 `web/applet`（web端/小程序端），mapper `StmFileOperationRecordMapper.xml:45-53` 只识别 `staffName/fileName/operationType/startTime/endTime/entId` → **采用旧源码参数与选项**；`clientType: ''` 为 LI-078 修复新增并保留旧 `web/applet` 选项；新实现依据：`types.ts:38-48,87-90`、`FileOperationRecordView.vue:63-129`。
- [x] **§4.1.2 `fileName` 参数遗漏**：任务卡参数清单未列 `fileName`；旧 `FileOperationRecord.vue:38-40,104-113` 存在文件名筛选项且 mapper `StmFileOperationRecordMapper.xml:45-47` 识别 → **采用旧源码（保留 `fileName`）**；新实现依据：`types.ts:38-48`（`fileName: ''`）、`FileOperationRecordView.vue:109-117`（文件名输入框）、`auditBid.ts:98-109`（参数含 `fileName`）。
- [x] **§4.1.2 表格列差异**：任务卡写 `userName/orgName/stationName/operationTime/operationType/fileName/clientType/deviceName/deviceIp`；旧 `FileOperationRecord.vue:167-177` 实际列为 `staffName/orgName/ipAddr/clientType/ua/fileName/operationType/operationTime` → **采用旧源码列**；新实现依据：`FileOperationRecordView.vue:141-163`（8 列与旧顺序一致，UA 列按后端真实 JSON 键名 `ua` 渲染并保留 `uA` 兜底，见 §八 补充差异三）。
- [x] **§4.1.3 筛选参数差异**：任务卡写 `userName`/`status`；旧 `FileAccessReqRecord.vue:117-127` 与 mapper `StmFileAccessRequestsMapper.xml:46-68` 实际为 `requesterName/authorized/accessType/fileName` → **采用旧源码**；新实现依据：`types.ts:51-60`、`FileAccessReqRecordView.vue:146-212`、`auditBid.ts:147-157`。
- [x] **§4.1.3 表格列与状态映射差异**：任务卡写列 `reqId/userName/orgName/stationName/reqTime/deviceName/deviceIp`、状态仅 3 项；旧 `FileAccessReqRecord.vue:180-191` 实际列为 `requesterName/requestPhoneNumber/fileName/accessType/reason/createTime/authorized/handlerName/handleTime(+operation)`，状态映射 `0`未处理/`1`允许/`2`拒绝/`3`取消/`4`超时（后端 `FileAccessController.java:29-35` 为 5 项）→ **采用旧源码**；行标识字段为 `requestId`，审批接口参数名为 `reqId`；新实现依据：`FileAccessReqRecordView.vue:224-270`、`types.ts:93-99`（5 项状态选项）、`auditBid.ts:124-144`。
- [x] **§4.1.4 分页请求体差异**：任务卡写 `{ pageNo, pageSize, staffName }`；旧 `BidOpen.vue:249-255` 实际另传 `deleteMark: 0` 与 `isHeadOrg`（后端 `StaffHandler.java:732-742` 读取、`DefOpenManConfigMapper.xml:28-30` 消费）→ **采用旧源码全量参数**；新实现依据：`types.ts:63-69`（`DEFAULT_BID_OPEN_QUERY` 含 `deleteMark: 0` 与 `isHeadOrg: null`）、`auditBidPure.ts:100-106`、`auditBid.ts:205-212`。
- [x] **§4.1.4 新增请求体差异**：旧版传 `{ staffId, staffName, isHeadOrg }`（`isHeadOrg` 默认 `'1'`，`BidOpen.vue:110-128,396-400`），任务卡写 `{ staffId, staffName }` → **采用旧源码**；新实现依据：`BidOpenStaffDialog.vue:112-116`、`auditBid.ts:230-234`、`types.ts:120-124`；单测断言请求体为 `{ staffId: 11, staffName: '张三', isHeadOrg: '1' }`（`audit-bid-views.spec.ts:699-703`）。
- [x] **§3.1 选人弹窗旧路径差异**：任务卡写 `src/views/flow/processEntrust/UserGrid.vue`；实际为 `src/views/processEntrust/UserGrid.vue:1-192`（`BidOpen.vue:109` import 印证；glob 实测 `src/views/` 下无 `flow/processEntrust` 目录）→ **采用实际路径**；新实现依据：`auditBid.ts:10,254-279` 与 `BidOpenStaffDialog.vue:4-6` 的对照注释均指向 `src/views/processEntrust/UserGrid.vue`。
- [x] **其他已核实取舍一**：日志表格行主键用 `seqId`（`sl.*` 无 `logId`，`StmSysLogMapper.xml:8,23`）；新实现依据：`SystemLogView.vue:130`。
- [x] **其他已核实取舍二**：文件操作记录响应无主键，表格不传 `row-key`（`StmFileOperationRecordMapper.xml:19-28`）；新实现依据：`FileOperationRecordView.vue:132-140`（未传 `row-key`）。
- [x] **其他已核实取舍三**：文件权限申请记录「处理人 `handlerName`」后端 SQL 未返回该字段（`StmFileAccessRequestsMapper.xml:32-70` 仅 `sfar.*` + `fileName`；`FileAccessController.java:133` 处理人赋值被注释），旧代码同样为空列 → **保持行为兼容（保留空列）**，并作为旧系统疑似问题候选上报（见 §十一-2）；新实现依据：`FileAccessReqRecordView.vue:249`（保留 `handlerName` 列）、`auditBid.ts:141-142`（类型注释说明为旧前端表格列展示用扩展字段）。
- [x] **其他已核实取舍四**：LI-077 轮询静默刷新传 `{ showLoading: false, showError: false }`；新实现依据：`FileAccessReqRecordView.vue:87-95`、`auditBid.ts:163-169`；单测断言：`audit-bid-views.spec.ts:425-428`。
- [x] **其他已核实取舍五（按实际实现更正）**：新增开标人员弹窗**保留旧版双页签结构**（页签 0「员工信息」表单 + 页签 1「开标人员信息库」内嵌搜索与分页选择表格），而非折叠为单一表格——与旧 `BidOpen.vue:73-98` 逐点对应；选人交互由旧版整行单击（`UserGrid.vue:174-177`）改为信息库行内「选择」按钮（功能等价）；新实现依据：`BidOpenStaffDialog.vue:138-192`（双页签）、`:92-97`（选择回填并切回页签 0）、`:144`（「选择开标人员」按钮切到页签 1）。
- [x] **补充差异一（本轮新核实）**：任务卡 §4.1.1 日志分页参数写 `ip`；旧 `Log.vue:75-85` `paramData` 无 `ip` 字段，mapper `StmSysLogMapper.xml:22-57` 亦无 `ip` 过滤条件 → **采用旧源码（不传 `ip`）**；`operation`/`state`/`entId` 旧代码原样透传，按零改动原则保留；新实现依据：`types.ts:22-32`（无 `ip`，含 `operation`/`state`/`entId`）、`auditBid.ts:59-70`（`SysLogPageParams` 无 `ip`）。
- [x] **补充差异二（已按新实现回填）**：任务卡 §4.1.3 操作列按钮写「允许」「拒绝」且「点击弹出确认框」；旧 `FileAccessReqRecord.vue:79-82,287-311` 实际文案为「同意」「拒绝」且**无确认框**直接调用 → **新实现采用旧源码：按钮文案「同意」「拒绝」，点击直接调用接口无二次确认**（任务卡的「允许/拒绝 + 确认框」未采用）；新实现依据：`FileAccessReqRecordView.vue:259,266`（按钮文案）、`:116-129`（无确认框）、`:115,123`（注释「与旧版一致，无二次确认弹窗」）；单测断言：`audit-bid-views.spec.ts:381,390-400`。
- [x] **补充差异三（本轮新核实，经审查升级项实证后改写）**：后端 `FileOperationRecordDto.java:19` 的 DTO 属性名为 `uA`（Lombok 生成 `getUA()`），但后端 ObjectMapper 显式配置 `PropertyNamingStrategy.LOWER_CAMEL_CASE`（`WebMvcConfigurer.java:101`），Jackson 2.11.4 实际序列化出的 JSON 键名为小写 `ua`（已用同版本 `jackson-databind-2.11.4.jar` 本地实证：`getUA()` → `{"ua": ...}`；旁证 `getHType()`→`htype`、`getCEquipmentName()`→`cequipmentName`，即开头连续大写串整体降为小写）。**真实差异是「后端 DTO 属性名 `uA` 与 JSON 键名 `ua` 的命名差异（命名策略所致）」，旧前端 `FileOperationRecord.vue:173` 列键 `ua` 本就正确、旧系统 UA 列展示正常**（原「旧表格 UA 列实际取不到值」的判断经实证不成立，已删除该错误表述）；新实现按真实键名 `ua` 读取并保留 `uA` 兜底，新实现依据：`FileOperationRecordView.vue:145-150`（插槽 `row.ua ?? row.uA ?? '-'`）、`auditBid.ts:88-96`（字段 `ua` 及实证长注释）、`audit-bid-views.spec.ts:49,59,69,79,312-313`（UA 桩字段改为 `ua` 并新增 `Chrome/120` 断言锁死渲染）。

---

## 九、单元测试覆盖清单（按两个 spec 实际用例勾选）

**`tests/unit/modules/system/audit-bid-pure.spec.ts`（实际 24 条用例，全部通过）**

- [x] 时间归一化 `normalizeTimeValue`：Date 补零格式化 / 非空字符串 trim / `null`·`undefined`·空串 / number 按空值处理（`audit-bid-pure.spec.ts:22-42`）
- [x] `buildSysLogQuery`：归一化起止时间并透传其余字段（含 `entId`/`operation`/`state` 冗余参数）（`:45-68`）
- [x] `buildFileOperationRecordQuery`：`clientType` 缺失兜底 `''`（LI-078）与已选 `web`/`applet`/`''` 保留（`:70-87`）
- [x] `buildFileAccessReqQuery`：归一化起止时间并透传 `requesterName/fileName/authorized/accessType`（`:89-108`）
- [x] `buildBidOpenManQuery`：`deleteMark` 兜底 0、`isHeadOrg` 兜底 `null`/保留 `'1'`/`'0'`（`:110-123`）
- [x] `buildBidOpenStaffQuery`：`pageSize` 缺失兜底 5、显式值保留（`:125-133`）
- [x] `formatLogTypeName`：命中返回 `valueName`、未命中/空字典/空入参返回 `''`（`:136-155`）
- [x] `formatFileOperationType`：`0`上传/`1`下载/`2`预览/`3`删除，其他 `'-'`（`:157-174`）
- [x] `formatFileAccessStatus` + `canHandleFileAccess` + `formatFileAccessType`：5 状态全部分支、仅 `0`/`'0'` 可处理、阅览/下载映射（`:176-205`）
- [x] `formatIsHeadOrg`：`1`/`'1'`→是，`0`/`'0'`/`undefined`/`null`→否（`:207-216`）
- [x] `collectBidOpenSeqIds` + `checkBidOpenBatchOption`：顺序保留、空 `seqId` 过滤、空选拦截文案 `请选择需要操作的信息！`、非空返回 `seqId` 数组（`:218-255`）
- [x] `validateBidOpenStaffForm`：合法通过、`staffName` 空/纯空白拦截、`isHeadOrg` 空拦截（`:257-292`）

**`tests/unit/modules/system/audit-bid-views.spec.ts`（实际 29 条用例，全部通过）**

- [x] 系统日志（3 条）：初始加载按旧契约传参（`pageNo/pageSize/entId/userName/logType/operation/startTime/endTime/state`）+ 字典拉取与列文案映射；查询/重置（重置后各字段回空并回第 1 页）；日志类型下拉选中参与查询（`:188-248`）
- [x] 文件操作记录（4 条，LI-078）：初始加载与查询均携带 `clientType: ''`；重置后全部筛选回空并回第 1 页；操作类型列 `0/1/2/3` 文案映射；操作类型与客户端下拉文案来自常量 `text` 字段（`:259-324`）
- [x] UA 列按后端真实 JSON 键名 `ua` 渲染（审查升级项修复，非 LI-077/078）：`mockFileOperationList` 4 条桩数据 UA 字段由 `uA` 改为 `ua`，「操作类型列按 0上传/1下载/2预览/3删除 映射」用例新增 `expect(text).toContain('Chrome/120')` 锁死 UA 列按真实键名渲染（`audit-bid-views.spec.ts:49,59,69,79,312-313`）
- [x] 文件权限申请记录（3 条，LI-077）：初始加载参数与页面标题「文件访问请求记录」；请求状态 5 项与请求类型下拉文案；同意/拒绝按钮可用性由 `authorized` 决定、走对应接口且无二次确认（`:337-402`）
- [x] 轮询定时器（3 条，LI-077）：挂载后 3000ms 触发一次静默拉取（`showLoading/showError` 均为 false）；查询/翻页/审批后定时器不叠加仅 1 次额外拉取；卸载后 10000ms 零拉取（`:418-463`）
- [x] 开标人员管理（6 条）：初始加载 `isHeadOrg: null`；批量删除空选中被 warning 拦截（置灰断言 + 经 `selection-change` 的确定性路径）；批量删除传 `seqId` 数组 `[301, 302]`；单行删除确认文案与 `[301]`；是否总公司筛选项文案与参与查询；打开新增弹窗按旧选人参数拉取员工分页（`state:1/hasUser:1/deleteMark:0/pageSize:5`）（`:477-590`）
- [x] 新增开标人员弹窗（6 条，LI-078）：打开重置表单并拉取员工分页第 1 页；弹窗内翻页绑 `pageNo`；查询/重置回传 `pageNo` 与 `staffName`；是否总公司表单项文案；选择员工回填并保存（请求体 `{ staffId, staffName, isHeadOrg }`、`emit saved`、关闭）；员工为空时保存被拦截且弹窗不关闭（`:615-721`）
- [x] **4 个视图「无打印/导出入口」的回归防护断言**：lead 补测后在 `audit-bid-views.spec.ts` 末尾新增 describe「T-0017 视图单测：无打印/导出入口回归防护（旧源码 4 页均无打印导出能力）」，含 4 条 it（`SystemLogView` / `FileOperationRecordView` / `FileAccessReqRecordView` / `BidOpenUserView` 各断言渲染出的按钮中不含 `打印|导出|下载` 文案），新实现依据：`audit-bid-views.spec.ts:724-773`；对应旧源码依据：4 个旧页面全文均无打印/导出/下载代码（`Log.vue`、`FileOperationRecord.vue`、`FileAccessReqRecord.vue`、`BidOpen.vue`）。

---

## 十、门禁清单（由 lead 在 worktree 内实跑后回填）

- [x] `pnpm typecheck`：退出码 **0**（lead 实跑；注意：根 `tsconfig.json` 为 `files: []` + 项目引用，该命令实际纳入 0 个文件，真实类型门禁由 `pnpm build` 的 `vue-tsc -b` 承担，详见 §十一-7）
- [x] `pnpm lint`：退出码 **0**（lead 实跑）
- [x] `pnpm format:check`：退出码 **0**（lead 实跑）
- [x] `pnpm check:colors`：退出码 **0**（lead 实跑）
- [x] `pnpm test:unit`：退出码 **0**（lead 实跑定稿；54 个测试文件、625 条用例全部通过，含本卡 `audit-bid-pure.spec.ts` 24 条 + `audit-bid-views.spec.ts` 29 条，其中 4 条「无打印/导出入口回归防护」为补测新增）
- [x] `pnpm build`：退出码 **0**（lead 实跑；内含 `vue-tsc -b`，本卡 4 处 el-table 槽位 row 类型（TS2345）修复后通过）
- [x] `pnpm verify`：退出码 **0**（lead 实跑；串联 typecheck → lint → format:check → check:colors → test:unit → build 全绿）

---

## 十一、旧代码疑似问题候选与知识沉淀（只登记不擅改，供 Owner 裁定）

1. **后端 DTO 属性名与 JSON 键名命名差异（知识沉淀，非缺陷）**：`FileOperationRecordDto.java:19` Lombok 属性名为 `uA`（生成 `getUA()`），但后端 ObjectMapper 显式配置 `PropertyNamingStrategy.LOWER_CAMEL_CASE`（`WebMvcConfigurer.java:101`）后，Jackson 2.11.4 实际序列化键名为小写 `ua`（旁证：`getHType()`→`htype`、`getCEquipmentName()`→`cequipmentName`；已用同版本 jar 本地实证）。旧前端 `FileOperationRecord.vue:173` 列键 `ua` 与真实键名一致、展示正常；新实现按 `row.ua ?? row.uA` 兼容读取（`FileOperationRecordView.vue:145-150`、`auditBid.ts:88-96`）。**原登记「旧系统 UA 列恒为空」经实证不成立，特此更正为知识沉淀，不再作为疑似问题。**
2. `src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue:188`「处理人 `handlerName`」后端不返回（`FileAccessController.java:133` 赋值被注释、`StmFileAccessRequestsMapper.xml:32-70` 仅 `sfar.*` + `fileName`），该列恒为空。
3. `src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue:226`（`entId` 赋值被注释）叠加 `FileAccessController.java:92-96`（未注入 `entId`）与 `StmFileAccessRequestsMapper.xml:41-43`，企业过滤条件实际不生效，列表不过滤企业。
4. `src/views/system/fileOperationRecord/FileOperationRecord.vue:196-200`、`src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue:214-218`：`mapGetters` 映射了未使用的 `smLogPage`（死代码）。
5. `src/views/system/bid_open_user/BidOpen.vue:301-303,338-355`：选中态按 `staffId` 维护、删除按 `seqId` 提交，同一员工存在多条开标配置时勾选与删除对象可能不一致。
6. `src/views/system/log/Log.vue:81,84`：`paramData` 透传 `operation`/`state` 但 UI 无对应筛选项（按 `AGENTS.md` §6 零改动原则保留，仅备注，不计问题）。
7. **仓库工程配置问题（本轮新发现，2026-11-09）**：`pnpm typecheck`（`vue-tsc --noEmit`）因根 `tsconfig.json` 为 `files: []` + 项目引用（project references）而实际纳入 0 个文件（已用 `--listFilesOnly` 实证），真实类型检查仅由 `pnpm build` 内的 `vue-tsc -b` 承担；本卡 4 处 TS2345（el-table 槽位 `row` 为 `DefaultRow`，不满足具名必需属性）即由 build 门禁捕获而非 typecheck。属工程配置层问题，建议单独成卡评估（如将 `typecheck` 改为 `vue-tsc -b --noEmit` 或为根配置增加 `include`）。

> 本卡 4 个页面在旧源码中均无打印/导出能力，无需就此登记问题。

---

## 十二、本轮勾对发现的行为差异观察项（不影响接口契约，已上报 lead 裁定）

1. 提示 toast 标题未迁移：旧版成功提示为「恭喜！」+ 消息体双段（`FileAccessReqRecord.vue:294,307`、`BidOpen.vue:323,376,402`），新实现仅保留消息体「处理成功！」/「删除成功！」/「保存成功！」（`FileAccessReqRecordView.vue:119,127`、`BidOpenUserView.vue:90,112`、`BidOpenStaffDialog.vue:117`）。
2. 弹窗关闭方式：旧 `BidOpen.vue:73` 设 `hideHeaderClose`/`noCloseOnEsc`/`noCloseOnBackdrop`；新实现经 `OaDialog` 仅对齐「遮罩点击不关闭」（`closeOnClickModal` 默认 `false`，`src/components/dialog/OaDialog.vue:32`），ESC 与右上角关闭按钮未禁用（`el-dialog` 默认能力）。
3. 分页每页条数选择器：`OaTable` 分页 layout 含 `sizes`（`pageSizes` 默认 `[10,20,50,100]`，`OaTable.vue:32,137`），旧 4 页均为固定 `per-page = pageSize`；属仓库标准组件能力，与既有迁移模块一致。
4. 选人交互：旧版信息库整行单击选人（`UserGrid.vue:17,174-177`），新实现改为行内「选择」按钮（`BidOpenStaffDialog.vue:185`），功能等价。
5. §八「其他已核实取舍五」原写「双页签等价实现为内嵌搜索+分页选择表格」，实际实现保留旧版双页签结构（页签 1 内嵌搜索 + 分页选择表格），已在 §八 该条按实际实现更正说明。
