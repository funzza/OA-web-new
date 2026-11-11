# 任务核对表 T-0034：阶段 3 · 项目合同台账、开票收款与归档管理（`/project/*` 7 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0034` |
| **所属阶段** | 阶段 3（业务模块批量迁移 · `D24` 第三层“投标与项目管理”子集 ⑤） |
| **任务分支** | `feat/T-0034-project-contract` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0034`（自 `main@6584516bcbc6223d808d907730c105a802b0e8d4` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核一致） |
| **新前端模块目录** | `src/modules/project-contract/`（`types.ts`、`routes.ts`、`composables/`、`components/`、`views/`） |
| **新前端接口文件** | `src/api/project/contract.ts` + `src/api/project/contractTypes.ts`（本卡独占；只读复用 `src/api/project/build.ts`，**未修改**） |
| **后端对照（只读）** | `ProjectConbookController.java`、`ProjectContractController.java`、`ProjectDetailController.java`、`ContractController.java`、`PccRecordController.java`（接口契约零改动） |
| **本表编写与勾选方式** | 先只读通读旧前端 7 个页面 + `src/router/project/index.js` + 相关 util/validator + 5 个后端 Controller/DTO，整理行为基线；再按新实现逐项读取代码与旧源码比对勾选，条目后附旧 `文件:行` 与新代码依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§十四 差异说明」记录（口径见 `docs/decisions.md` D22）。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/project-contract/routes.ts` 导出 7 条路由**：`/project/contractIndex`、`/project/contract`、`/project/contractTest`、`/project/ticket`、`/project/invoice`、`/project/contractRegister`、`/project/ContractArchive`；旧对照 `src/router/project/index.js:108-176`。
- [x] **`/project/ContractArchive` 大小写兼容别名**：`alias: ['/project/contractArchive']`（LI-113）；旧路径大小写混合，旧系统书签依赖原样路径。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行 `...projectContractRoutes`，展开于其他业务模块之后、兜底路由之前；`git diff --stat` 该文件仅 3 insertions。
- [x] **7 个页面均懒加载**：`component: () => import('@/modules/project-contract/views/...')`。
- [x] **并发零冲突**：未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/api/project/build.ts`、`src/core/**`、`src/components/**`、`src/flow/**`、`src/styles/**`、`src/layouts/**`、`src/stores/**` 及兄弟卡路径。

---

## 三、`/project/contractIndex` 合同台账（`views/ProjectContractIndexView.vue` + `components/ProjectIndexFilterBar.vue`、`ProjectIndexTable.vue`）

- [x] **筛选字段与默认值**：项目名称关键字（`param.projectName`）、工程类别多选（字典 `projectProperty` → `mutiProjectCate`）、项目经理（`param.manager`）、中标年（`param.bidDate`，1999~今年）、工程状态（`param.projectState`，1 在建/2 完工/3 竣工）、中标日期起止（`param.startTime`/`param.endTime`）；旧 `ContractIndex.vue:5-113,293-313,370-391`。
- [x] **日期联动校验**：开始晚于结束清空开始并 warning「开始时间不能晚于结束时间」；结束早于开始清空结束并 warning「结束时间不能早于开始时间」；旧 `ContractIndex.vue:334-351`。
- [x] **查询参数组装**：`projectCates` 逗号拼接（`mutiProjectCate` 的 `value`）、`bidDate` 去掉「年」、起止日期格式 `yyyy-MM-dd`；旧 `ContractIndex.vue:402-425`。
- [x] **分页查询**：`POST /project/build/page`，返回 `{ pageInfo, sumBidPrice }`；序号按 `(pageNo-1)*pageSize+index+1`；旧 `ContractIndex.vue:426-464`；新接口只读复用 `pageBuildProjectApi`（`src/api/project/build.ts:56-58`）。
- [x] **表格列**：序号/档号/中标时间/合同编号/工程类别/项目名称/合同价(万元)/合同签订日期/工期/合同签约地点/项目经理/业主/项目状态/备注；旧 `ContractIndex.vue:229-244`；项目状态 1/2/3 文案映射（旧 `:148-152`）。
- [x] **项目名称跳转**：`/project/contract?projectId=<row.projectId>&projectName=<row.projectName>`；旧 `ContractIndex.vue:502-510`。
- [x] **导出（任务卡 §6.1 补齐）**：`GET /project/build/outPutProject` 走 Blob 鉴权下载，参数用当前查询条件（`cleanQueryParams` 清空值）；旧页面导出方法存在但按钮被注释（旧 `ContractIndex.vue:116-128,485-496`），新实现按任务卡补齐并记入差异说明。
- [x] **分页器**：`OaTable` 内置分页，pageNo/pageSize 与旧 10 条/页一致（旧 `:168-205`）。

---

## 四、`/project/contract` 合同项目台账 V1（`views/ProjectConbookView.vue` + `ConbookFilterBar.vue`、`ConbookTable.vue`、`ConbookEditDialog.vue`）

### 4.1 列表页

- [x] **筛选字段**：合同台账ID（`conbookId`）、合同名称（`contractName`）、签约人（`contractor`）；查询/重置；旧 `Contract.vue:252-293,824-833`。
- [x] **工具栏**：导出、新增、批量删除（无勾选禁用）、下载模板、导入；旧 `Contract.vue:294-318`。
- [x] **表格列（19 列）**：勾选/合同台账ID/项目名称/合同编号/合同名称/品种/单价/数量/合同价(元)/合同签订日期/合同有效期间/结算方式/签约人及联系方式/合同履行地点/开票金额(元)/付款金额(元)/结算价(元)/备注/操作；旧 `Contract.vue:643-663`。
- [x] **项目名称跳转**：`/project/detail?projectId=<row.projectId>`；旧 `Contract.vue:351-357,800-804`。
- [x] **开票金额穿透**：`/project/invoice?conbookId=<id>&projectId=<row.projectId>&projectName=<row.projectName>&contractPrice=<row.contractPrice>&from=/project/contract`；旧 `Contract.vue:373-378,786-792`。
- [x] **付款金额穿透**：`/project/ticket?...&from=/project/contract`；旧 `Contract.vue:379-384,793-799`。
- [x] **批量/单条删除**：`POST /project/conbook/delConbook`，请求体为 ID 数组，成功后回第 1 页并清空勾选；旧 `Contract.vue:891-930`。
- [x] **分页查询**：`POST /project/conbook/pageConbook`，参数含 `projectId/projectName`（来自路由 query 初始化）；旧 `Contract.vue:722-730,805-819`。

### 4.2 编辑弹窗

- [x] **字段与必填**：项目名称（点击选择，`ruleTexts` 存在但旧无 `rules`，不强制）、合同名称*、合同编号*、合同价(元)、合同签订日期（旧为文本输入，新仓统一 `el-date-picker` `YYYY-MM-DD`）、合同有效期间、合同履约地点、签约人及联系方式*、结算方式*、结算价(元)、备注；旧 `Contract.vue:15-248,548-628`。
- [x] **品种明细行**：品种/单价/数量，支持增加/删除（首行不可删）；旧 `Contract.vue:223-247,731-741`。
- [x] **附件**：上传多选（`POST /upload`）、预览、下载、删除；保存时 `fileIds` 取附件 `fileId`；旧 `Contract.vue:178-206,742-779,987-994`。
- [x] **编辑回填**：`GET /project/conbook/getConbook`（`{id}`）回填附件与品种；旧 `Contract.vue:854-872`。
- [x] **保存**：有 `conbookId` → `POST /project/conbook/modConbook`，否则 `POST /project/conbook/addConbook`；载荷字段含 `projectId/projectName/species/fileIds`；旧 `Contract.vue:965-1015`。
- [x] **模板下载**：`GET /project/conbook/conbookTplDownload` 改 Blob 鉴权下载（LI-113）；旧 `Contract.vue:689-697`。
- [x] **导入**：`POST /project/conbook/importConbook`（multipart 字段 `file`），成功后刷新；旧 `Contract.vue:698-721`。
- [x] **导出**：`GET /project/conbook/exportConbook` Blob（复刻旧页面无参数）；旧 `Contract.vue:839-844`。

---

## 五、`/project/contractTest` 合同项目台账 V2（`views/ProjectContractStandingView.vue` + `ContractStandingFilterBar.vue`、`ContractStandingSummaryBar.vue`、`ContractStandingTable.vue`、`ContractStandingEditDialog.vue`、`ContractStandingBaseForm.vue`、`ContractStandingExecuteForm.vue`、`ContractAttachDialog.vue`）

### 5.1 列表页

- [x] **筛选字段**：项目名称、合同编号、合同名称、签约方、合同履约状态、成本费用归集、合同类别；查询/重置；旧 `ContractTest.vue:458-526,1989-1998`。
- [x] **汇总条**：按大类展示工费/材料费/机械费/其他费份数与总金额，按当前 `contractBigCategory` 过滤显示（空显示全部）；旧 `ContractTest.vue:527-616,1880-1921`。
- [x] **表格列**：勾选/序号/操作/项目名称/成本费用归集/合同类别/合同名称/合同编号/签约方/签约方负责人/签约方负责人电话/合同暂估含税总价款（元）/合同价款结算支付开票约定/数量是否以实际结算为准/合同签约日期/合同生效日期/合同期限/合同已终止/合同已解除/合同终止结算款项/清欠确认书/合同执行状态/备注；旧 `ContractTest.vue:1356-1396,617-733`。
- [x] **行内映射**：`contractBigCategory` 1 工费/2 材料费/3 机械费/4 其他费；`contractEnd/contractRelieve/confirmationLetter/listingCount` 1 → √；`numTentative` 1 是/2 否；`contractState` 1 履行中/2 已解除/3 已终止/4 履行完毕；序号计算；旧 `ContractTest.vue:1922-1965`。
- [x] **操作列**：修改、删除、附件（`attach.length>0` 才显示）；批量删除按钮无勾选禁用；旧 `ContractTest.vue:712-731,529-533`。
- [x] **分页查询**：`POST /project/contract/pageContract`，返回 `{ pageInfo, sunContractData }`；旧 `ContractTest.vue:1868-1970`（旧取数层级 `res.data.data.pageInfo` 与 `httpCall` 契约不符，新实现按后端 `Result.data.pageInfo` 读取，记入差异说明）。
- [x] **导出**：`GET /project/contract/outputContract` Blob，参数为当前筛选（`projectName/contractNo/contractName/contractBigCategory/contractCategory/signatory/contractState`）；旧 `ContractTest.vue:1480-1490`。

### 5.2 编辑/详情

- [x] **合同签约备案信息**：项目名称（选择项目）、台账登记人（只读，登录用户 `userName`）、备案日期（默认今日）、上次修改人/修改时间（只读）、成本费用归集（1/2/3/4）、合同类别（按大类联动字典 `humanContract/materialContract/mechanicalContract/otherContract`）、合同名称*、合同编号*、签约方、签约方负责人、签约方负责人电话；旧 `ContractTest.vue:15-128,1146-1342,1806-1824`。
- [x] **合同履约执行信息**：税率及发票性质、合同含税暂估总价款（元）、合同价款结算支付开票约定、数量是否以实际结算为准（是/否）、合同签约日期（日期控件）、合同生效日期（日期控件）、合同期限、合同已终止（√）、合同已解除（√）、合同终止结算（√）、清欠确认书（√）、合同执行状态（履行中/已解除/已终止/履行完毕）、备注；旧 `ContractTest.vue:255-437`。
- [x] **金额分析**：展示合同金额、结算金额（`receiveAccount`）、已开票（`receiveInvoice`）、未开票（合同金额-已开票）、已付款（`receiveAccount`）、未付款（合同金额-已付款），计算函数见 `useProjectContractPure.ts`；任务卡 §6.3。
- [x] **详情只读**：点击合同名称进入详情，全部字段只读，附件可预览/下载；旧 `ContractTest.vue:1830-1867`。
- [x] **编辑回填**：`GET /project/contract/getContract`（`{id}`）回填附件/品种；日期格式 `yyyy-MM-dd`；旧 `ContractTest.vue:2028-2065`。
- [x] **保存**：有 `contractId` → `POST /project/contract/modContract`，否则 `POST /project/contract/saveContract`；`contractSingnDate`/`contractOperantDate` 用 `toTimestamp` 转毫秒；`fileIds`、`species`、`otherSpecies`、`projectId` 按旧载荷；旧 `ContractTest.vue:2145-2204`。
- [x] **附件弹窗**：`GET /project/contract/getContractAttach`（`{contractId}`）列表；勾选批量删除 `POST /project/contract/removeContract`（attachId 数组）；旧 `ContractTest.vue:805-857,1727-1749,1971-1984`。
- [x] **拆分达标**：旧 2207 行 `ContractTest.vue` 拆为视图 + 6 个子组件 + 纯函数，全部 ≤400 行（LI-113 ①）。

---

## 六、`/project/ticket` 付款信息（`views/ProjectTicketDetailView.vue` + `TakeFilterBar.vue`、`TakeTable.vue`、`TakeEditDialog.vue`）

- [x] **路由参数**：`conbookId/projectId/projectName/contractPrice` 读取；旧 `TicketDetail.vue:481-487`。
- [x] **筛选字段**：付款账号、转款人、收款单位、付款日期起止；旧 `TicketDetail.vue:137-204,344-352`。
- [x] **工具栏**：新增、批量删除、下载模板、导入、返回；旧 `TicketDetail.vue:205-222`。
- [x] **表格列**：勾选/合同台账ID/项目名称/合同价(元)/付款账号/付款金额(元)/转款人/付款时间/收款单位/备注/操作；旧 `TicketDetail.vue:459-471`。
- [x] **分页查询**：`POST /project/conbook/pageTake`，参数固定 `conbookId`，日期起止；旧 `TicketDetail.vue:583-600`。
- [x] **编辑字段与校验**：付款账号*、付款金额（`is_positive`）、付款时间、转款人*、收款单位*、付款委托书附件、备注；旧 `TicketDetail.vue:396-444`。
- [x] **保存**：`payDate` 转时间戳、`conbookId`、`fileIds`；有 `takeId` → `modTake`，否则 `addTake`；旧 `TicketDetail.vue:718-760`。
- [x] **删除**：批量/单条 `POST /project/conbook/delTake`（ID 数组）；旧 `TicketDetail.vue:661-696`。
- [x] **模板下载**：`GET /project/conbook/takeTplDownload` Blob（LI-113 ③）；旧 `TicketDetail.vue:508-514`。
- [x] **导入**：`POST /project/conbook/importTake`；旧 `TicketDetail.vue:515-535`。
- [x] **返回导航（LI-113 ②）**：优先 `route.query.from`（`/project/contractTest` 或 `/project/contract`），其次历史 back，兜底 `/project/contract`，保留 `conbookId/projectId/projectName/contractPrice`；旧 `TicketDetail.vue:541-545` 固定跳 `/project/contract`。

---

## 七、`/project/invoice` 开票信息（`views/ProjectInvoiceDetailView.vue` + `InvoiceFilterBar.vue`、`InvoiceTable.vue`、`InvoiceEditDialog.vue`）

- [x] **路由参数**：`conbookId/projectId/projectName/contractPrice` 读取；旧 `InvoiceDetail.vue:504-510`。
- [x] **筛选字段**：货物名称、开票单位、发票种类（字典 `invoiceCate`）、开票时间起止；旧 `InvoiceDetail.vue:137-220,365-373`。
- [x] **工具栏**：新增、批量删除、下载模板、导入、返回；旧 `InvoiceDetail.vue:221-243`。
- [x] **表格列**：勾选/合同台账ID/项目名称/合同价(元)/货物名称/开票金额（元）/发票种类/发票代码/开票时间/开票单位/备注/操作；旧 `InvoiceDetail.vue:481-494`。
- [x] **分页查询**：`POST /project/conbook/pageInvoice`，参数固定 `conbookId`，日期起止；旧 `InvoiceDetail.vue:580-601`。
- [x] **编辑字段与校验**：货物名称*、发票代码*、发票种类*、开票金额（`is_positive`）、开票时间、开票单位*、备注；旧 `InvoiceDetail.vue:417-466`。
- [x] **保存**：`invoiceDate` 转时间戳、`conbookId`；有 `invoiceId` → `modInvoice`，否则 `addInvoice`；旧 `InvoiceDetail.vue:723-763`。
- [x] **删除**：批量/单条 `POST /project/conbook/delInvoice`；旧 `InvoiceDetail.vue:662-701`。
- [x] **模板下载**：`GET /project/conbook/invoiceTplDownload` Blob（LI-113 ③）；旧 `InvoiceDetail.vue:542-550`。
- [x] **导入**：`POST /project/conbook/importInvoice`；旧 `InvoiceDetail.vue:551-574`。
- [x] **返回导航（LI-113 ②）**：同 `/project/ticket`；旧 `InvoiceDetail.vue:532-536`。

---

## 八、`/project/contractRegister` 合同登记（`views/ProjectContractRegisterView.vue` + `RegisterFilterBar.vue`、`RegisterProjectTable.vue`、`ContractRegisterViewDialog.vue`、`ContractRegisterEditDialog.vue`）

- [x] **筛选字段**：项目名称关键字 + 高级筛选（项目经理/项目总工/承包责任人/省内外 1 省内 0 省外/项目归属地/中标年/工程状态/登记日期起止）；旧 `ContractRegister.vue:5-145,335-349`。
- [x] **项目列表查询**：`POST /project/build/page`（分页 10），列：项目名称/登记人/登记日期/操作；旧 `ContractRegister.vue:350-355,573-608`。
- [x] **项目名称跳转**：`/project/detailProjectEdit?projectId=<id>&switchType=2&readMode=0`；旧 `ContractRegister.vue:167-169,675-679`。
- [x] **查看合同弹窗**：按合同类型 0 分包类/1 材料类/2 机械类/4 劳务类/3 其它类别分组展示合同名与附件，附件预览/下载；仅展示已有类型（`existContractType`）；旧 `ContractRegister.vue:220-250,428-434,713-737`。
- [x] **编辑合同弹窗**：每类型「添加合同」→ 合同名称 + 附件上传 → `POST /project/detail/save/contract`（`{projectId,type,contractName,fileInfos}`）；旧 `ContractRegister.vue:252-324,647-672`。
- [x] **已有合同附件上传**：`POST /project/detail/save/contractAttach`（`{contractId,attachId}`）；旧 `ContractRegister.vue:783-811`。
- [x] **删除合同**：`GET /project/detail/remove/contract`（`{contractId}`，二次确认）；旧 `ContractRegister.vue:739-753`。
- [x] **删除附件**：`GET /project/detail/remove/contractAttach`（`{contractAttachId}`）；旧 `ContractRegister.vue:755-773`。
- [x] **查询合同列表**：`GET /project/detail/get/contract`（`{projectId}`），返回 `ContractAttachDto[]`（含 `type/contractName/flag/fileInfos`）；旧 `ContractRegister.vue:727-737`。
- [x] **死代码清理**：旧 `type=2` 维护列无勾选插槽与删除处理器、`onDetail` 引用未定义 `contractForm`、`onUpdateOk` 引用未定义 `deleteContractList`，按 D17 剔除并在差异说明登记。

---

## 九、`/project/ContractArchive` 合同归档（`views/ProjectContractArchiveView.vue` + `ArchiveStateTabs.vue`、`ArchiveTable.vue`）

- [x] **状态页签**：已备案(0)/未备案(1)/已取消(2)/未提交(3)，默认读取 `sessionStorage.state`，切换写回并重置 pageNo=1；旧 `ContractArchive.vue:4-10,124-134,161-169`。
- [x] **表格列**：序号/相关流程/合同编号/签约人/合同名称/合同价/合同签订日期/发起时间/发起人/备注；旧 `ContractArchive.vue:97-108,14-21`。
- [x] **相关流程跳转**：`/flow/contractCachetApplyNew?wfInstId=<row.wfInstId>`；旧 `ContractArchive.vue:17-19,150-155`。
- [x] **分页查询**：`POST /busi/pccrecord/pageList`，参数 `{pageNo,pageSize,state}`（后端要求 `state` 必传）；序号按 `startRow` 起算；旧 `ContractArchive.vue:137-149`。
- [x] **导出所有数据**：`GET /busi/pccrecord/downExcel` Blob 鉴权下载（LI-113 ③）；旧 `ContractArchive.vue:170-175`。
- [x] **别名**：`/project/contractArchive` 与 `/project/ContractArchive` 均可访问。

---

## 十、`LI-113` 落实情况

- [x] **LI-113 ① 超大组件拆分**：`ContractTest.vue` 2207 行、`Contract.vue` 1018 行、`ContractRegister.vue` 860 行、`TicketDetail.vue` 763 行、`InvoiceDetail.vue` 766 行均拆为视图 + 表格/筛选/弹窗子组件 + 纯函数；所有 `.vue`/`.ts` 文件去除空行与注释后 ≤400 行（ESLint `max-lines` 强制）。
- [x] **LI-113 ② 返回导航**：`ProjectTicketDetailView`、`ProjectInvoiceDetailView` 返回按钮按 `from`/历史/兜底解析；`ProjectConbookView` 穿透时带 `from=/project/contract`，`ProjectContractStandingView` 穿透时带 `from=/project/contractTest`。
- [x] **LI-113 ③ Blob 鉴权下载**：`conbookTplDownload`、`takeTplDownload`、`invoiceTplDownload`、`exportConbook`、`outputContract`、`downExcel`、`outPutProject` 全部 `downloadAndSaveBlob`；页面/组件无 `window.open` 拼接模板/导出 `?token=`。

---

## 十一、单文件行数与门禁

- [x] **所有新增 `.vue`/`.ts` 单文件 ≤400 行**（去空行与注释）：`pnpm lint` 的 `max-lines` 规则实测 0 error。
- [x] **零 `eslint-disable`**：新文件中无任何 `eslint-disable` 注释。
- [x] **零硬编码颜色**：`pnpm check:colors` 通过；样式仅使用设计令牌变量。
- [x] **零页面直调 axios / `@/core/http`**：页面与组件只从 `@/api/project/contract`、`@/api/file`、`@/components` 引入。
- [x] **接口契约零改动**：路径、方法、请求参数、字段名与旧页面/后端逐条一致（见 §三~九）。

---

## 十二、单元测试覆盖

- [x] **`tests/unit/modules/project-contract/useProjectContractPure.spec.ts`**：合同分类选项、结算比例/未开票/未收款计算、四套表单校验、汇总计算（含 `bigInvocie`/`bigInvoice` 兼容）、返回路径解析、查询参数清洗与组装、行装饰、时间戳转换。
- [x] **`tests/unit/modules/project-contract/projectContractViews.spec.ts`**：7 条路由与别名、7 个视图列表加载与筛选、Conbook/Standing 编辑保存与必填拦截、Ticket/Invoice 保存载荷与返回导航、Register 合同/附件 CRUD、Archive 状态与导出、LI-113 Blob 下载回归（断言 `window.open` 未被用于模板/导出）。
- [x] **全量回归**：`pnpm test:unit` 全部通过（含本卡新增用例）。

---

## 十三、验证命令与结果（worktree 内实跑）

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 退出码 0（`vue-tsc --noEmit` 无错误） |
| `pnpm lint` | 退出码 0（0 error；3 条 warning 均为 `src/modules/info/views/InfoDetailView.vue` 既有 `v-html` 提示，非本卡引入） |
| `pnpm format:check` | 退出码 0（Prettier 全通过） |
| `pnpm check:colors` | 退出码 0（扫描 530 个文件，无硬编码色值） |
| `pnpm test:unit` | 退出码 0（78 个测试文件 / 1703 例全绿；本卡新增 50 例） |
| `pnpm build` | 退出码 0（`vue-tsc -b && vite build`，✓ built；仅既有的 chunk 体积提示） |
| `pnpm verify` | 退出码 0（上述六步串行全绿） |

---

## 十四、差异说明（与旧源码/任务卡不一致处）

1. **`/project/contractIndex` 导出按钮**：旧 `ContractIndex.vue:116-128` 工具栏整体被注释、`:485-496 onOutput` 为不可达方法；任务卡 §6.1 明确要求支持导出，新实现补齐导出按钮与 Blob 下载。
2. **`/project/ContractArchive` 筛选项**：任务卡 §6.7 列举合同名称/编号、项目名称、申请人、部门、用印类型、归档状态、日期区间等筛选；当前基准旧源码 `ContractArchive.vue` 仅有 4 个状态页签，无其他筛选项。按旧源码实现并在本节登记。
3. **`/project/contractTest` 分类树/页签**：任务卡 §6.3 描述“左侧/顶部按合同大类与子类型切换”；旧 `ContractTest.vue` 为“成本费用归集/合同类别”下拉 + 大类汇总条。新实现以汇总条点击筛选 + 下拉联动等价承接，不新增旧版不存在的左侧树。
4. **`/project/contractTest` 已开票/已付款展示**：旧表未展示，任务卡 §6.3 要求；新实现使用后端 `ContractVo.receiveInvoice`/`receiveAccount` 字段在编辑/详情弹窗的金额分析区展示，公式见纯函数。
5. **V2 旧取数层级**：旧 `ContractTest.vue:1877-1878` 使用 `res.data.data.pageInfo`/`res.data.data.sunContractData`，与旧 `httpCall` 返回 `Result`（`res.data` 即载荷）不符；新实现按 `res.pageInfo`/`res.sunContractData` 读取。
6. **`/project/contractRegister` 类型树**：任务卡 §6.6 描述“按合同类型树切换”；旧页面以固定 `contractTypeList` 分组弹窗呈现。新实现以分组区块（分包/材料/机械/劳务/其它）承接，各类型独立添加合同与附件。
7. **旧 V2 品种/工程名称弹窗**：旧 `ContractTest.vue:129-254,858-943` 相关 UI 与 `addSpec/addOth` 均为注释死代码，不迁移；`contractRemark` 旧字段（模板未使用）不迁移，统一 `remark`。
8. **旧 V1 合同签订日期**：旧 `Contract.vue:87-100` 使用 `b-form-textarea` 自由文本（原日期控件被注释）；新实现统一 `el-date-picker` `YYYY-MM-DD`，与后端 `ConbookDto.contractDate: Date` 契约一致。
9. **旧 `ContractRegister` 死代码**：`type=2` 维护列无勾选插槽/删除处理器、`onDetail` 引用未定义 `contractForm`、`onUpdateOk` 引用未定义 `deleteContractList`，按 D17 不迁移并登记候选问题。
10. **V2 开票/付款穿透的台账 ID**：任务卡 §6.3 要求 V2 支持穿透 `/project/invoice`、`/project/ticket`；后端 `ContractVo` 无 `conbookId` 字段（V2 `stm_project_contract` 与 V1 `stm_conbook` 无外键映射），新实现优先取 `row.conbookId`（后端后续若补充则生效），否则回退 `row.contractId` 透传并携带 `from=/project/contractTest`，实际明细是否可查取决于后端数据关联，已在汇报“未验证说明”列明。
11. **`/project/contractIndex` 筛选字典与省市区级联**：任务卡 §6.1 表述为“省市区级联与系统字典（projectManType、projectStatus、projectCate）”；当前基准旧源码 `ContractIndex.vue:370-382` 使用 `projectProperty` 字典、`:30-43` 为工程类别多选、无省市区级联控件。按旧源码与 D22 实现，任务卡所列 `projectManType/projectStatus/projectCate` 与省市区级联未在旧源码中出现，记录待 Owner/主控确认。
12. **合同登记删除接口 HTTP 方法**：任务卡 §6.6 写 `POST /project/detail/remove/contract` 与 `POST /project/detail/remove/contractAttach`；旧 `ContractRegister.vue:745,766` 与后端 `ProjectDetailController.java:223,253` 均为 `@GetMapping`。按接口契约零改动采用 GET 实现。

---

## 十五、旧系统疑似问题上报（候选，未擅改）

1. **`ContractTest.vue:1877-1878` 取数层级错误**：`res.data.data.pageInfo` / `res.data.data.sunContractData` 与旧 `httpCall` 返回 `Result`（`res.data` 即载荷）不符，按代码推断列表加载会抛 TypeError；新实现按 `res.pageInfo` 读取。
2. **`ContractTest.vue:1883-1890` 汇总字段名不一致**：后端 `SumContractData` 字段为 `bigInvocie`（Java 拼写），旧前端读 `bigInvoice`，导致「累计发票金额」恒 undefined（当前 UI 该段被注释，影响隐藏）。
3. **`ContractTest.vue:2085-2099` 单条删除重复入参**：`param.push(id)` 后 `else` 分支再次 `param.push(id)`，单条删除提交 `[id,id]`；新实现提交 `[id]`。
4. **`ContractRegister.vue:835-846` `onDetail` 引用未定义 `this.contractForm`**：点击合同名称会抛 TypeError；新实现以只读展示替代，不迁移该处理。
5. **`ContractRegister.vue:814-827` `onUpdateOk` 引用未定义 `this.deleteContractList`**：未绑定任何入口的死方法，新实现不迁移。
6. **`ContractTest.vue:1492-1523` 模板下载/导入为复制粘贴死方法**：V2 页面模板从未引用 `onDownloadContract`/`onImportContract`（契约指向 conbook 接口），新实现不迁移。
7. **`ContractArchive.vue:170-175` 导出 URL 明文 token**：LI-113 ③ 已裁定新仓统一 Blob 鉴权下载；同 `Contract.vue:691,840`、`ContractTest.vue:1482`、`TicketDetail.vue:510`、`InvoiceDetail.vue:544`。

---

## 十六、新实现文件定位（供审查复核）

| 能力 | 新实现文件 |
|---|---|
| 7 条路由与 `/project/contractArchive` 别名 | `src/modules/project-contract/routes.ts:17-56` |
| 全部接口函数与 Blob 下载/导入封装 | `src/api/project/contract.ts`（`pageConbookApi` 等 30 个函数）；契约类型 `src/api/project/contractTypes.ts` |
| 路由挂载（仅 3 行） | `src/app/router.ts:30,218-219` |
| 纯函数（分类树/金额/校验/汇总/返回路径/查询清洗） | `src/modules/project-contract/composables/useProjectContractPure.ts`（290 行） |
| 查询参数与表单默认值 | `src/modules/project-contract/composables/contractQueryPure.ts`（287 行） |
| 保存载荷与行装饰 | `src/modules/project-contract/composables/contractPayloadPure.ts`（196 行） |
| 附件预览/下载 | `src/modules/project-contract/composables/useProjectContractFiles.ts` |
| 项目索引 | `src/modules/project-contract/views/ProjectContractIndexView.vue` + `ProjectIndexFilterBar.vue`、`ProjectIndexTable.vue` |
| V1 合同台账 | `src/modules/project-contract/views/ProjectConbookView.vue` + `ConbookFilterBar.vue`、`ConbookTable.vue`、`ConbookEditDialog.vue`、`ConbookSpeciesEditor.vue` |
| V2 合同台账 | `src/modules/project-contract/views/ProjectContractStandingView.vue` + `ContractStandingFilterBar.vue`、`ContractStandingSummaryBar.vue`、`ContractStandingTable.vue`、`ContractStandingEditDialog.vue`、`ContractStandingBaseForm.vue`、`ContractStandingExecuteForm.vue`、`ContractAttachDialog.vue` |
| 付款信息 | `src/modules/project-contract/views/ProjectTicketDetailView.vue` + `TakeFilterBar.vue`、`TakeTable.vue`、`TakeEditDialog.vue` |
| 开票信息 | `src/modules/project-contract/views/ProjectInvoiceDetailView.vue` + `InvoiceFilterBar.vue`、`InvoiceTable.vue`、`InvoiceEditDialog.vue` |
| 合同登记 | `src/modules/project-contract/views/ProjectContractRegisterView.vue` + `RegisterFilterBar.vue`、`RegisterProjectTable.vue`、`ContractRegisterViewDialog.vue`、`ContractRegisterEditDialog.vue`、`SimpleFileUploadButton.vue` |
| 合同归档 | `src/modules/project-contract/views/ProjectContractArchiveView.vue` + `ArchiveStateTabs.vue`、`ArchiveTable.vue` |
| 公共导入/选择组件 | `ExcelImportButton.vue`、`ProjectPickerDialog.vue` |
| 单元测试 | `tests/unit/modules/project-contract/useProjectContractPure.spec.ts`（32 例）、`projectContractViews.spec.ts`（18 例） |
