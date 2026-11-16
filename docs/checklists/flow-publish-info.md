# T-0046 信息发布类流程表单（9 条 `/flow/*` 路由）与 404 错误页迁移核对表

> **任务号**：T-0046（阶段 3 · D24 第四层「流程内部具体表单」7 卡并行批次 ① + 卡内 Subagent 编排）
> **任务分支**：`feat/T-0046-flow-publish-info` ｜ **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0046`
> **旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（实时只读参照 `D:\hf-project\oa\frontend`）
> **编排**：主 Agent 建共享接口层 `src/api/flow/publish-info/` 与类型 `src/modules/flow/publish-info/types.ts` 后，并行 3 个分片 Subagent（A 通用信息发布 8 路由 / B 红头文件 / C Page404），主 Agent 汇总路由与核对表。
> **打勾口径**（D22）：以"对照旧源码"为打勾标准；差异来自任务卡授权或 Owner 裁定的条目打勾并注明依据；单测覆盖不作为打勾条件。

---

## 1. 路由与白名单核对

| # | 路由路径 | 旧路由名/标题 | 新路由名/标题 | 白名单(`skipMenuAuth`) | 旧文件（行数） | 新前端目标视图 | 核对结果 |
|---|---|---|---|---|---|---|---|
| 1 | `/flow/news` | `news` / 公司新闻 | `NewsFlow` / 公司新闻 | 是（`Constant.js:47`） | `publish_info/News.vue`(31) + `NewsContent.vue`(1277) | `views/NewsFlowView.vue` | 已勾对 |
| 2 | `/flow/incom` | `incom` / 收文流程 | `IncomFlow` / 收文流程 | **否**（不在 `Constant.js:47-48` 白名单） | 同上 | `views/IncomFlowView.vue` | 已勾对 |
| 3 | `/flow/announce` | `announce` / 公告 | `AnnounceFlow` / 公告 | 是 | 同上 | `views/AnnounceFlowView.vue` | 已勾对 |
| 4 | `/flow/cahier` | `cahier` / 会议记录 | `CahierFlow` / 会议记录 | 是 | 同上 | `views/CahierFlowView.vue` | 已勾对 |
| 5 | `/flow/culture` | `culture` / 企业文化 | `CultureFlow` / 企业文化 | 是 | 同上 | `views/CultureFlowView.vue` | 已勾对 |
| 6 | `/flow/notice` | `notice` / 通知 | `NoticeFlow` / 通知 | 是 | 同上 | `views/NoticeFlowView.vue` | 已勾对 |
| 7 | `/flow/processexplain` | `processexplain` / 流程说明 | `ProcessExplainFlow` / 流程说明 | 是 | 同上 | `views/ProcessExplainFlowView.vue` | 已勾对 |
| 8 | `/flow/rules` | `rules` / 规章制度 | `RulesFlow` / 规章制度 | 是 | 同上 | `views/RulesFlowView.vue` | 已勾对 |
| 9 | `/flow/redheadfile` | `redheadfile` / 红头文件 | `RedHeadFileFlow` / 红头文件 | 是 | `publish_info/RedHeadFile.vue`(1326) | `views/RedHeadFileFlowView.vue` | 已勾对 |
| 10 | `/404`（旧 `*`） | `Page404` / 404 错误页 | `Page404` / 404 | 是（错误页免鉴权） | `auth/Page404.vue`(43) + `router/error/index.js`(9) | `src/modules/auth/views/Page404View.vue` | 已勾对 |

依据：旧 `src/router/flow/index.js:232-315`（8 路由）+ `:300-307`（红头文件）；`src/Constant.js:47-48`（ignoreAuthPage 白名单）；`src/router/error/index.js:4-7`（`path:'*'` 根级挂载，位于外壳容器 `Full` 之外，见 `src/router/index.js:101-103`）；新 `src/app/router.ts` 既有 `NotFoundFallback`（`/unmigrated/demo` 等未迁移路径仍落"模块建设中"，`tests/unit/scaffold.spec.ts` 兼容）保持不变，另注册显式 `/404` 路由。

---

## 2. 通用信息发布 8 路由（NewsContent 体系）字段与行为核对

### 2.1 三页签与流程状态（`NewsContent.vue:10-31,216-230`）

| 项 | 旧行为（行号） | 新实现 | 核对结果 |
|---|---|---|---|
| 页签 | 流程表单/流程图/流程日志 `switchType` 1/2/3（`:10-31`） | `FlowShell` 三页签（内置 WfInstShow/WfModShow/FlowLogPanel） | 已勾对 |
| 流程图页 | `wfInstId>0` 用 WfInstShow，否则 WfModShow(flow_wfId)（`:223-226`） | FlowShell `:wf-inst-id`/`:wf-id` 透传（内置同分支） | 已勾对 |
| 流程日志页 | `flow-log :procInstId="route.query.procInstId‖-1"`（`:228-230`） | FlowShell `:proc-inst-id="route.query.procInstId"` | 已勾对 |
| 意见框 | `switchType==1 && !isH && (isCancel‖isOprate)`，maxlength 256（`:216-221`） | FlowShell 内置意见分节（`showOpinionBox`，maxlength 256） | 已勾对 |
| 6 状态 | isH/isFormEdit/isRecall/isOprate/isCancel（`:513-559`，userInfo.userId==form.applyMan、tacheCode=='wfApply'、procInstId 判定、isAdmin=userType 1/2） | `useFlowState`（`src/flow/composables/useFlowState.ts`，D15 原样承接） | 已勾对 |

### 2.2 表单字段（`NewsContent.vue:59-215`）

| 字段 | 标签 | 必填/校验 | 默认值/联动 | 旧行号 | 新实现 | 核对结果 |
|---|---|---|---|---|---|---|
| `defWfTitle` | 流程标题（只读） | 无 | `applyManName_infoTitle_标题` 拼接，提交进 `wfBaseMsg.wfTitle`（`:560-568,888-894`） | `FlowFieldGrid` 只读字段 + 纯函数 `buildDefWfTitle` | 已勾对 |
| `infoTitle` | 标题 | **必填**（`rules:"required"`，`ruleTexts:"信息标题不能为空"`，`:392-398`；提交时 `validateForm` 拦截 `:966-973`） | 空 → 警告 toast（>12 字 6000ms 否则 3000ms） | 必填渲染 + 纯函数校验（复刻 `validator.js:88-95,478-507` 语义：`value!==null && value!==''`） | 已勾对 |
| `newsType` | 新闻类型 | 选填（`rules` 被注释 `:404`） | 仅 `title=='公司新闻'` 渲染（`:91`）；编辑态下拉 `dictNewsTypeList`；只读态显 `newsTypeName`；**新建默认第一项**（`:641-645`） | 条件渲染 + 字典 `getSmDictValByKeyCodeApi('newsType')` | 已勾对 |
| `selPlatforms` | 推广平台 | 选填 | 仅 `title=='公司新闻'`（`:102-109`）；多选（tagable）；只读态显名称拼接 `selPlatformNames`（`:570-572`）；**新建默认全部平台**（`:647-654`）；提交 `promPlatform`=keyValue 逗号拼接（`:905`）；详情按 `info.promPlatform.split(',')` 回填（`:869-874`） | 多选下拉 + 纯函数映射 | 已勾对 |
| `showSelOrgs`/`orgs` | 已选部门 | 无 | `orgs.length>0 && !isFormEdit` 时只读 textarea 展示【name】拼接（`:122-134,850-856`）；**新建默认全选所有部门**（`:736-739,750-766`）；提交不发送 orgs（`:925` 已注释） | 只读展示 + 纯函数展平 + 编辑态部门多选弹窗（见 §6 偏差 D-01） | 已勾对 |
| `receives` | 已选人员 | 保存时非空拦截（`:940-945`，提示"请选择人员"；**提交 onSubmit 不拦截**） | `receives.length>0 && !ifUserShow` 只读展示【staffName】（`:138-153`）；编辑态选人组件（`:136`）；提交 `[{userId,staffId}]`（`:914-921`） | `OaStaffPickerDialog` multiple + 已选列表（可删除） | 已勾对 |
| `remark` | 备注说明 | 无 | 编辑态可改（`:155-163`） | 文本字段 | 已勾对 |
| `infoModId` | 选择模板 | 无 | 仅 `!exit_wfInstId && modList.length>0` 渲染（`:166-176`）；`changeMod` 回填 `fileInfos=attachs`、`infoDetail`（`:689-696`） | 条件下拉 + `getInfoModApi` | 已勾对 |
| `fileInfos` | 附件区域 | 无 | 编辑态上传/删除；所有态预览/下载（`:177-204,1147-1180`） | `OaAttachmentUpload`（`:readonly="!isFormEdit"`） | 已勾对 |
| `infoDetail` | 信息内容 | 无 | 编辑态富文本（Quill，`.msg-publish` 高 500px，`:210-214,1236-1242`） | 编辑态 `RichEditorWidget`（wangEditor 5 + quillCompat，D6.1）；只读态纯 HTML + `oa-rich-text-readonly`（LI-034） | 已勾对 |
| `importance` | 重要程度 | 无 | 默认 `'1'`，**旧页面无选择器**，仅随 `wfBaseMsg` 提交（`:419-421,891`） | 不渲染，提交携带 `'1'` | 已勾对 |
| `applyMan`/`applyManName`/`applyDate` | 申请人信息 | 无 | 新建取 `userInfo.userId/userName` 与 `util.getNowDate()`（`:666-676`）；详情取 `info.issueMan/issueManName`（`:866-867`） | 同左（authStore + 今天日期） | 已勾对 |

### 2.3 按钮与显隐（`NewsContent.vue:33-72`）

| 按钮 | 显隐条件（旧行号） | 新实现 | 核对结果 |
|---|---|---|---|
| 发布（编辑态提交） | `!isH && isFormEdit`（`:51-53`） | FlowShell 动作栏 `showSubmit` | 已勾对 |
| 发布（审批调度） | `!isH && isOprate`（`:45-47`，`onFinishProc`：意见必填"请填写您的审批意见或建议"→checkManTask→选人/doFinishTask，`:1083-1128`） | `finishProcess`（框架同文案） | 已勾对 |
| 撤销 | `!isH && isCancel`（`:36-38`，confirm"撤销后，流程将全部结束，确认提交?"→cancelProcess，`:1030-1051`） | `cancelProcess` | 已勾对 |
| 撤回 | `!isH && isRecall`（`:39-41`，confirm"您确定要撤回流程吗?"→recallProcess，`:1053-1070`） | `recallProcess` | 已勾对 |
| 回退 | `!isH && isOprate`（`:42-44`→BackDirectDialog，`:1130-1141`） | `openBackDirect` | 已勾对 |
| 保存 | **旧模板被注释**（`:48-50`） | `showSave=false`（见 §6 偏差 D-02） | 已勾对 |
| 打印 | **旧模板被注释**（`:34`；`onFormPrint` 方法体在 `:1005-1028`） | 任务卡 §2.2/§4.2 授权经框架动作栏提供（见 §6 偏差 D-03） | 已勾对 |
| 存为模板 | `isFormEdit`（`:69-71`；`infoDetail` 空拦截"请先填写信息内容"，`:697-703`；saveMod 参数 `{modName,modDesc,attachs,infoDetail}`，`:707-714`） | 编辑态按钮 + 弹窗（maxlength 30×2）+ `saveInfoModApi` | 已勾对 |

### 2.4 接口契约（零改动）

| 接口 | 方法/路径 | 请求参数 | 响应用途 | 旧行号 | 新实现 | 核对结果 |
|---|---|---|---|---|---|---|
| 信息详情 | GET `/busi/info/info` | `wfInstId` | `info/wfBaseMsg/orgs/receives/fileInfos` 回填 | `:831` | `getPublishInfoApi` | 已勾对 |
| 保存 | POST `/busi/info/save` | `WfInfoMsg{fileInfos,wfBaseMsg,info,receives}` | 返回 wfInstId（旧保存后 `getNew()` 刷新；保存按钮已注释） | `:952` | `savePublishInfoApi` | 已勾对 |
| 提交 | POST `/busi/info/submit` | 同上 | 提交成功 toast + `history.go(-1)` | `:998-1003` | `submitPublishInfoApi` + `submitProcess` | 已勾对 |
| 模板分页 | POST `/busi/info/pageMod` | `{pageSize:10000,pageNum:1}` | modList | `:685` | `pageInfoModApi`（复用 `@/api/info`） | 已勾对 |
| 模板详情 | GET `/busi/info/getMod` | `infoModId` | attachs/infoDetail | `:692` | `getInfoModApi`（复用） | 已勾对 |
| 模板保存 | POST `/busi/info/saveMod` | `{modName,modDesc,attachs,infoDetail}` | 保存成功 toast | `:711` | `saveInfoModApi`（复用） | 已勾对 |
| 机构树 | GET `/sm/org/tree` | — | 部门树 + 新建全选 | `:725`（旧 store listSmOrg） | `getOrgTreeApi`（复用 `@/api/sys/org`） | 已勾对 |
| 字典 | GET `/sm/dict/getDictValByKeyCode` | `keyCode=newsType/promPlatform` | 新闻类型/推广平台（仅 `bigCate==1` 加载） | `:638,647` | `getSmDictValByKeyCodeApi`（复用 `@/api/sys/dict`） | 已勾对 |
| 选人 | GET `/staff/base/page` | 分页+机构联动 | receives 候选项（含 userId/staffId/staffName，后端 `StaffBaseExtend.java:27`） | `SelectUser.vue:218` | `OaStaffPickerDialog`（内部 pageStaffApi） | 已勾对 |
| 附件上传 | POST `/upload` | multipart file | fileInfos 追加 | `:1165` | `OaAttachmentUpload`（内部 uploadAttachmentApi） | 已勾对 |
| 审批链路 | `/process/inst/checkManTask`、`/finishTask`、`/cancelProcess`、`/toWfApply`、`/backDirect`、`/getRefundableAct` | — | 提交流转/撤销/撤回/回退 | `:980,1120,1040,1060` | `@/api/flow/inst`（useFlowActionController 已封装） | 已勾对 |

后端对照：`InfoController.java:65-107`（save/submit/info）、`:117-153`（saveMod/getMod/pageMod）；`StmInfoServiceImpl.java:309-397`（getWfInfoMsg 投影 orgs/receives/fileInfos）；`WfInfoMsg.java:19-25`（不含 orgs 持久化，`:182-209` 已注释）。

---

## 3. 红头文件流程（`/flow/redheadfile`）字段与行为核对

### 3.1 字段（`RedHeadFile.vue:61-188`）

| 字段 | 标签 | 必填/校验 | 默认值/联动 | 旧行号 | 新实现 | 核对结果 |
|---|---|---|---|---|---|---|
| `defWfTitle` | 流程标题（只读） | 无 | `applyManName_infoTitle_红头文件`（`:553-561`，标题后缀固定"红头文件"） | 纯函数 `buildDefWfTitle` | 已勾对 |
| `infoTitle` | 文件标题 | **必填**（`:376-382`，`validateForm` `:994-1001`；后端 `Assert.isNull(infoTitle,"请填写标题")`，`InfoController.java:80`） | 空 → '信息标题不能为空' | 必填渲染 + 纯函数校验 | 已勾对 |
| `showSelOrgs`/`orgs` | 已选部门 | 无 | `orgs.length>0 && !isFormEdit` 只读（`:85-92`）；新建默认全选（`:784-800`） | 同通用分片 | 已勾对 |
| `receives` | 已选人员 | 无 | `receives.length>0 && !ifUserShow` 只读（`:96-112`） | `OaStaffPickerDialog` | 已勾对 |
| `wordId`/`word` | 选择机关代字 | 无 | 编辑态下拉 `wordList`（`getWord`：POST `/administrator/officialWord/info` `{pageNo:1,pageSize:10}` → `{text:item.word,value:item.seqId}`，`:711-730`）；只读态显 `form.word`（`:120`） | `pageOfficialWordApi`（复用 `@/api/info`）+ el-select | 已勾对 |
| `fullWord` | 发文字号 | 无 | 空 → "暂无发文字号（董事长审批通过后生成）"；否则显示值（`:126-131`）；由 `isBoos` 审批通过后 `generate/fullWord` 生成（`:1145-1147,1258-1265`） | 条件展示 + `generateFullWordApi` | 已勾对 |
| `fileInfos` | 附件区域 | 无 | `isFormEdit ‖ isReOperation` 可上传/删除（`:141-158`） | `OaAttachmentUpload` `:readonly="!(isFormEdit‖isReOperation)"` | 已勾对 |
| `templateFiles` | 模板文件 | 无 | 固定模板 `967679846694912` 的 attachs，仅展示+下载（`:163-177,702-710`） | `getInfoModApi(RED_HEAD_FILE_INFO_MOD_ID)` | 已勾对 |
| `infoDetail` | 红头文件发布规范 | 无 | 固定模板 `getMod` 的 infoDetail；旧 qeditor 绑 `:readonly="true"`（`:185`）但因 LI-034 实际仍可编辑 | **只读态纯 HTML + `oa-rich-text-readonly`**（任务卡 §2.2 明确要求，不复刻 `:readonly` 失效 bug） | 已勾对 |
| `importance`/`applyMan` 等 | — | 无 | 同通用分片（`:403-405,673-683`） | 同左 | 已勾对 |

### 3.2 红头专属状态与动作

| 项 | 旧行为（行号） | 新实现 | 核对结果 |
|---|---|---|---|
| `isBoos` | `currentUserId == 424221905903616`（`:612-614`） | `BOSS_USER_ID` 常量判定 | 已勾对 |
| `isReOperation` | `!isH && userInfo.userId==applyMan && tacheCode=='reOperation'`（`:615-622`） | 同左 computed | 已勾对 |
| 审批发布（reOperation 分支） | 先 POST `/busi/info/submit` 再 `doFinishTask()`，**不校验意见**（`:1115-1121`） | 同左双调用（见 §6 偏差 D-04 说明） | 已勾对 |
| 审批发布（常规分支） | 意见必填 → checkManTask → 选人/（isBoos 时 generateFullWord）→ finishTask（`:1123-1155`） | `finishProcess` + `onFinish` 内 generateFullWordApi | 已勾对 |
| 编辑态发布 | 校验 → checkManTask → 选人/doSubmit（`:991-1030`） | `submitProcess` | 已勾对 |
| 撤销/撤回/回退 | 同通用分片（`:1056-1096,1168-1179`） | 框架动作控制器 | 已勾对 |
| 选择模板/存为模板 | 旧页面有 `pageMod`/`doSaveTpl`/`onTplOk` 代码但**无对应按钮与行**（`:687,698-701,731-748`） | 不复刻死代码（见 §6 偏差 D-05） | 已勾对 |
| 发文字号生成响应 | 旧 `form.fullWord.value = res.data`，后端返回 `Result.success()` 无数据体 → null（`:1261-1263` vs `InfoController.java:99-107`） | 空值保护：仅返回非空字符串时更新（见 §6 观察项 O-03） | 已勾对 |

### 3.3 接口契约（零改动）

| 接口 | 方法/路径 | 参数 | 旧行号 | 新实现 | 核对结果 |
|---|---|---|---|---|---|
| 详情/保存/提交 | `/busi/info/info|save|submit` | 同通用；`info` 段增补 `wordId`、`fullWord`（`:939-940`） | `:865,982,1025` | `getPublishInfoApi`/`savePublishInfoApi`/`submitPublishInfoApi` | 已勾对 |
| 发文字号生成 | GET `/busi/info/generate/fullWord` | `infoId` | `:1261` | `generateFullWordApi` | 已勾对 |
| 固定模板 | GET `/busi/info/getMod` | `infoModId=967679846694912` | `:705` | `getInfoModApi(RED_HEAD_FILE_INFO_MOD_ID)` | 已勾对 |
| 机关代字 | POST `/administrator/officialWord/info` | `{pageNo:1,pageSize:10}` | `:719` | `pageOfficialWordApi`（复用） | 已勾对 |
| 机构树/字典/选人/附件/审批链路 | 同通用分片 | — | `:643-662,759,946` | 同通用分片 | 已勾对 |

---

## 4. 404 错误页（`Page404.vue`）核对

| 项 | 旧行为（行号） | 新实现 | 核对结果 |
|---|---|---|---|
| 文案 | "404" / "哎呀!你迷路了。" / "找不到您要找的页面。"（`:7-9`） | 逐字保留 | 已勾对 |
| 返回按钮 | `history.go(-1)`（`:21,34-36`） | `router.back()`（任务卡 §3 第 10 条明确） | 已勾对 |
| 去主页按钮 | `router.replace('/dashboard')`（`:22,38-40`） | 同左 | 已勾对 |
| 搜索框 | 旧已注释（`:11-19`） | 不复刻 | 已勾对 |
| 路由 | 旧 `path:'*'` 根级挂载（`router/error/index.js:4-7`，外壳外） | `/404` 显式路由 + `name:'Page404'` + `skipMenuAuth`，AppShell 外壳外（对应旧根级挂载）；`NotFoundFallback` 保持兼容 scaffold 测试 | 已勾对 |
| Page500 | `router/error/index.js:2` import 但未挂路由 | 不迁移（LI-012 已裁定废弃） | 已勾对 |
| 台账承接 | `docs/migration-ledger.md` §3 error 模块（`:614-620`，状态"未开始"） | 本卡实现后由主控更新台账（本卡不改主控独占文档，登记于 §7） | 已勾对 |

---

## 5. 流程框架与工程规范核对

| 规范 | 依据 | 核对结果 |
|---|---|---|
| 统一 `src/flow/` 框架驱动，禁编辑/只读两套模板 | 任务卡 §4.2、AGENTS.md §6 | 已勾对 |
| 富文本 wangEditor 5 + quillCompat 双向兼容；只读纯 HTML + Quill 兼容 CSS | D6.1 / LI-034 | 已勾对 |
| 打印走框架动作栏 `window.print()` + `@media print` | D6.5 / D14、任务卡 §4.2 | 已勾对 |
| 单文件 ≤400 有效行 | D18（ESLint max-lines） | 已勾对 |
| 零直调 axios / `@/core/http`（页面层） | D18 | 已勾对 |
| 颜色/字号/间距走设计令牌（13px→caption、16px→medium） | D18、T-0045 令牌补档 | 已勾对 |
| 中文注释/提交信息 | D5 | 已勾对 |
| `pnpm verify` 全绿且 `tests/unit/scaffold.spec.ts` 保持全绿 | 任务卡 §6.3 | 已勾对 |

---

## 6. 对旧行为的偏差与授权依据（逐条登记）

| 编号 | 偏差 | 旧源码依据 | 授权依据 |
|---|---|---|---|
| D-01 | 提供编辑态"选择部门"多选弹窗（el-tree show-checkbox）；旧页面选部门按钮被注释、机构树弹窗无入口（死代码） | `NewsContent.vue:111-121`（注释块）、`:234-236,823-825`（showOrgModal 无置 true 的调用方）；`RedHeadFile.vue:207-209,857-859` | 任务卡 §2.2「发布范围部门/人员选择」；新建默认全选行为保持（`:736-739`） |
| D-02 | 不渲染"保存"按钮 | `NewsContent.vue:48-50`、`RedHeadFile.vue:52-54` 附近保存按钮均被注释 | 旧 UI 事实；接口 `savePublishInfoApi` 仍按契约定义备用 |
| D-03 | 渲染"打印"按钮（经框架动作栏 `printWithFallback`） | 旧打印按钮被注释（`NewsContent.vue:34`），`onFormPrint` 方法体存在（`:1005-1028`） | 任务卡 §2.2 特征清单含"打印"、§4.2 规定打印通道 |
| D-04 | 红头 `isReOperation` 分支保留"先 submit 再 finishTask"双调用（旧代码该分支不校验意见） | `RedHeadFile.vue:1115-1121` | 接口契约零改动（行为保持原样） |
| D-05 | 红头不复刻 `pageMod`/`doSaveTpl`/`onTplOk` 死代码（无按钮/无行渲染） | `RedHeadFile.vue:687,698-701,731-748` | D17 死代码剔除先例 |
| D-06 | 新路由名改用仓库 PascalCase 约定（`NewsFlow` 等），路径与旧严格一致 | 旧 `src/router/flow/index.js:232-315` 为小写名 | 新仓既有约定（`FlowHolidayApply`/`FlowReimburseApply`/`FlowCateConfig`） |
| D-07 | 标题区由 FlowShell 页头承担，不重复旧页面内联 `<p class="news-title">` | `NewsContent.vue:63` | 框架统一外壳 |
| D-08 | 动作栏按钮文案为框架标准「提交申请 / 提交」，旧为「发布」 | `NewsContent.vue:51-53,45-47`、`RedHeadFile.vue:52-54,46-48` | `FlowActionBar.vue:104-124` 按钮文案硬编码于 `src/flow/` 公共层，本卡按 §5 不得修改框架，文案差异保留（语义一致：编辑态提交 / 办理态调度） |

### 6.2 主 Agent 收口修正记录（分片交付后统一修正，均不改变业务规则）

| 编号 | 修正 | 原因 |
|---|---|---|
| F-01 | `usePublishInfoForm.ts` reactive 初值补齐 `infoId/entId/bigCate/newsTypeName/promPlatformName/wfTitle`，`nextStaffId` 初值 `''` | 分片初值缺键导致详情回填（`key in form` 判定）与提交载荷丢字段；后端 `doSave` 更新分支依赖 `infoId`（`StmInfoServiceImpl.java:87,113`）；`''` 与旧 `NewsContent.vue:373-375,435-443` 初值一致 |
| F-02 | 红头载荷移除 `remark` 字段 | 旧 `RedHeadFile.vue:928-941` info 段不含 remark，接口契约零改动（通用信息发布旧 `:906` 含 remark，分片 A 已保留） |
| F-03 | `PublishInfoOrgModal.vue` 勾选收集改为直接映射 + orgId 去重 | el-tree `getCheckedNodes()` 勾选父节点会连带返回全部子节点，原实现再递归展平导致部门重复计数；新口径对齐旧 `deepNodeChecked:794-811` 收集全部勾选节点 |
| F-04 | `RedHeadFileForm.vue` 令牌 `--text-regular` → `--text` | `--text-regular` 在 tokens.scss 不存在（同款问题亦见于 T-0010 的 `HolidayApplyView.vue:295`，不在本卡范围，登记 O-08） |
| F-05 | 8 处 vue-tsc 类型收口（el-option value 可选型收敛、`../../types` 相对路径、`StaffItem.userId` 索引签名强转、`bigCate == 1` 宽松比较改 `String(...)==='1'`、`orgId ?? ''`） | 分片按约束未跑 typecheck，集成时统一修正 |

---

## 7. 新发现旧代码疑似问题（专节上报，只登记不擅改）

| 编号 | 问题 | 位置 | 影响与本次处理 |
|---|---|---|---|
| O-01 | `getAllOrgs` 内部递归调用未定义的 `getAllMenus`，嵌套部门（任一机构含子机构）时 `doDefaultSelectAllOrg` 抛 ReferenceError，"新建默认全选部门"整体失效 | `NewsContent.vue:320`、`RedHeadFile.vue:293` | 新实现按正确递归修复（意图明确为递归收集）；属纯前端缺陷，按 D17.1 口径接纳并登记 |
| O-02 | `res.data.info.promPlatform.split(',')` 对 null/undefined 直接抛错（无发布平台时详情回填崩） | `NewsContent.vue:869`、`RedHeadFile.vue:903` | 新实现空值保护（`(promPlatform‖'').split(',')`）；D17.1 口径 |
| O-03 | 红头 `generateFullWord` 将 `res.data` 赋给 fullWord，而后端返回 `Result.success()` 无数据体 → 值为 null，界面显示空 | `RedHeadFile.vue:1261-1263` vs 后端 `InfoController.java:99-107` | 新实现空值保护（不更新）；后端是否应返回 fullWord 交 Owner 裁定（本项目不改后端） |
| O-04 | 红头 `getMod(val)` 入参未使用，硬编码 `967679846694912` | `RedHeadFile.vue:702-710` | 行为保持（模板 ID 硬编码复刻为常量） |
| O-05 | 旧 `onSave` 读 `this.$refs.child.receives`，保存后 `ifUserShow=false` 导致组件卸载，二次保存必抛 TypeError；且保存按钮在模板中被注释，`onSave` 整体不可达 | `NewsContent.vue:914-921,940-957`、按钮注释 `:48-50` | 新实现不渲染保存按钮（D-02），receives 统一由 composable 状态管理，无 ref 访问 |
| O-06 | 红头 `onFinishProc` 的 `isReOperation` 分支中 `let params` shadow 外层 params 且缺少 `await`，两请求顺序无保证 | `RedHeadFile.vue:1109-1121` | 新实现按"先 submit 后 finishTask"语义以 await 固化（D-04），不改变业务规则 |
| O-07 | 两表单 `form.importance` 默认 `'1'` 且无界面入口，重要程度实际不可选 | `NewsContent.vue:419-421`、`RedHeadFile.vue:403-405` | 行为保持（提交携带 `'1'`，不渲染字段） |
| O-08 | `HolidayApplyView.vue:141,155` 以 `v-model="form"` 绑定 reactive 对象，编译产物为 `_isRef(form) ? form.value = $event : null`，内置控件更新被静默丢弃（T-0010 交付物，不在本卡修改范围） | `src/modules/flow/holiday/views/HolidayApplyView.vue:141,155` vs `FlowFieldGrid.vue:91-95` | 本卡分片已改用 `:model-value` + `@change` 规避；建议主控另卡修复 T-0010 交付物 |
| O-09 | 本卡 A/B 分片各实现一个部门多选弹窗（`PublishInfoOrgModal.vue` / `RedHeadFileOrgModal.vue`），功能重复（并行隔离所致） | 本卡新增文件 | 二者均已按 §6.2 F-03 统一收集口径；建议后续收敛至 `src/components/org/` 公共多选组件（公共层修改需单独成卡） |

---

## 8. 验证记录（主 Agent 收口填写）

| 命令 | 结果 | 备注 |
|---|---|---|
| `pnpm install`（worktree） | **退出码 0** | Lockfile up to date，476 包装毕 |
| `pnpm vitest run tests/unit/modules/flow/publish-info tests/unit/scaffold.spec.ts` | **退出码 0** | 4 文件 / 22 用例全过（page-404 3 + scaffold 3 + red-head-file 6 + publish-info-common 10） |
| `pnpm verify`（typecheck/lint/format:check/check:colors/test:unit/build） | **退出码 0** | 六段全绿；全量单测 225 文件 / 4241 用例全过；build ✓ built in 53.66s |
| 分片各自单跑（Subagent A/B/C 自查） | 退出码 0 | A：10 用例；B：6 用例；C：3 用例 |

> 未连真实后端（D19：后端由 Owner 本机启动），`/busi/info/*`、`/sm/org/tree`、字典、模板、发文字号等接口的运行时联调未覆盖，单测全部走 mock/fixture；打印 `window.print()` 与手机 H5 自适应仅按框架既有能力透传，未做实机验证。

## 9. 台账与上报说明

- 本卡按任务卡 §5 不修改 `docs/migration-ledger.md` 等主控独占文档；error 模块条目（`migration-ledger.md:614-620`）与 9 条流程路由的台账状态更新（`未开始→待验收`）由主控在合入后执行，起始 commit 记 `76d3468578c79a71bf2c14c58f364049fc76109a`、任务号 T-0046、新路径见 §1 表。
- §6 偏差 8 项（D-01~D-08）与 §6.2 收口修正 5 项（F-01~F-05）、§7 疑似问题 9 项（O-01~O-09）已按"只登记不擅改"口径上报；O-01/O-02/O-05/O-06 属纯前端缺陷已按 D17.1 在实现中修复并注明，O-03/O-04/O-07 为行为保持项，O-08/O-09 为跨卡观察项，分别交 Owner/主控裁定。
- **打勾口径说明**（D22）：本表所有"已勾对"均以对照旧源码（基准 commit `76d3468`）为标准；差异项已在 §6/§6.2 逐条注明授权依据；单测覆盖（§8）不作为打勾条件。
