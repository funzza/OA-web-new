# 迁移核对表：流程引擎配置管理（T-0019）

> 模块：环节配置 `/flow/tache`、流程模板 `/flow/procmod`、流程应用 `/flow/apply`、流程规则组 `/flow/manage/ruleGroup`、流程图绘制/查看 `/workflow/wfdraw`、`/workflow/wfshow`
> 旧前端基准 commit：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`
> 新前端目录：`src/modules/flow/engine-manage/`、`src/api/flow/engineManage.ts`
> 打勾口径（D22）：已对照旧源码、且差异来自任务卡授权或 Owner 裁定的条目可打勾并注明依据；测试覆盖由单测清单另行约束。

## 0. 契约偏差与裁定依据（审查必读）

| # | 任务卡/LI 字面 | 旧前端 + 后端实证 | 处置 |
|---|---|---|---|
| 1 | §4.1.2/§4.1.3 名称模糊参数 `procModName` | `ProcessModController.java:110` 读 `modName`；`TfmProcessAppMapper.xml:58` 读 `modName`；旧 `mod/Index.vue:93`、`ProcAppGrid.vue:66` 均发 `modName` | 按 `modName` 实现（接口契约零改动） |
| 2 | §4.1.1 单行删启停参数 `seqId` | 后端 `@RequestParam`：`tacheId`/`modId`/`appId`/`ruleId`（TacheController:120/176/211、ProcessModController:195/241/288、ProcessAppController:196/235/277、TacheRuleController:214/252/294） | 按真实参数名实现 |
| 3 | §4.1.1 环节保存体 `{seqId,tacheName,tacheCode,tacheType:2,state,memo}` | `TfmTache.java` 无 `memo`/`seqId`；旧 `TacheEdit.vue:43-83,198-201` 提交 `tacheName/tacheCode/tacheDesc/tacheType/listenerList/listenerDesc/state` | 按旧字段实现 |
| 4 | §4.1.2 模板保存体 `{seqId,procModName,isUseRuleGroup,state,memo}` | `FmProcessMod.java` 无 `isUseRuleGroup`/`memo`；旧 `ProcModEdit.vue:34-71,209-212` 提交 `modId/entId/modName/state/modType/modListener/modDesc/sort` | 按旧字段实现 |
| 5 | §4.2.2/LI-081 stepType「开始1/工作2/分支3/聚合4/结束5」 | 旧 `flow-desinger.js:6-12` 与 `flow-instshow.js:8-13`：0/1/2/4/5；后端 `workflow-engine` `Activity` 常量 javap 实测 `TYPE_START=0/TYPE_END=1/TYPE_HUMAN=2/TYPE_BRANCH=4/TYPE_MERGE=5`；`ProcessModController.java:368-382` 示例；stage2 `src/flow/diagram/types.ts:11-25` | 按 0/1/2/4/5 实现（否则后端引擎与旧数据全部错位） |
| 6 | `/workflow/wfdraw`、`/workflow/wfshow` 迁移口径 | 旧 `draw/Index.vue:21-24` 硬编码 `modId=10001`、`show/Index.vue:21-23` 硬编码 `wfId="394528203026432"`，全仓无任何链接引用（演示桩） | 新页面读路由 query 参数，无参给空态；不硬编码 ID |

## 1. 环节配置 `/flow/tache`（FlowTacheView）✅ 已交付并自查通过

- [x] 查询栏：环节名称（`tacheName`，回车可查）、启用状态（空值 `null` + 1 启用 + 0 停用）——旧 `tache/Index.vue:8-20,160-164`
- [x] 初始查询参数 `{tacheName:'',state:null,entId:'',deleteMark:0,pageNo:1,pageSize:10}`——旧 `:93-100`
- [x] 工具栏：添加 / 批量删除 / 批量启用 / 批量停用（未选中禁用）——旧 `:26-29`
- [x] 表格列：勾选、环节名称、环节简介（`tacheDesc`）、启用状态（0 未启用/1 已启用）、操作——旧 `:148-154,48-51`
- [x] 操作列：删除（confirm「您确认删除【名称】环节吗？」→「删除成功！」→重置查询）、编辑、停用/启用（confirm「您确定停用/启用【名称】环节吗？」→「已停用！」/「已启用！」）——旧 `:235-244,337-354`
- [x] 批量：`checkEngineBatchOption` 同义校验（空选/重复启停拦截）+ confirm + `*BatchApi(ids)`——旧 `:247-298` 与 `util.js:594-627`
- [x] 分页：`pageNo/pageSize` 联动，查询重置 `pageNo=1`——旧 `:192-196,362-366`
- [x] 接口：`GET /process/tache/page`、`POST /process/tache/add|update`、`GET /process/tache/delete|enable|disable?tacheId=`、`POST /process/tache/deleteBatch|enableBatch|disableBatch`
- [x] 编辑弹窗：环节名称必填「环节名称不能为空」max30；环节编码选填；环节描述选填 max256；启用状态默认 1；监听器/监听器描述选填——旧 `TacheEdit.vue:8-31,43-83`
- [x] 保存分流：有 `tacheId` 走 update 否则 add；成功「修改成功！」/「添加成功！」——旧 `:184-224`
- [x] TacheSelectorDialog：环节查询 + 单选 + 确定，确认传出 `{tacheId,tacheName}`；默认参数按旧 `TacheSelector.vue:64-71` paramData 原值 `{pageNo:1,pageSize:8,tacheName:'',state:1,entId:'',deleteMark:0}`（Lead 裁定选 B）；补「环节类型」列（旧 `:124-130`）
- [x] 打印/导出：无

## 2. 流程模板 `/flow/procmod`（FlowProcModView）

- [x] 双页签：流程模板（列表）/ 流程绘制（设计器），行操作「绘制流程」切页签并带入 `{modId,modName}`——旧 `mod/Index.vue:7-9,80-82,359-362`
- [x] 查询：模板名称（`modName`）+ 启用状态；初始 `{modName:'',state:null,entId:'',deleteMark:0,pageNo:1,pageSize:10}`——旧 `:92-99`
- [x] 工具栏与表格列同环节配置（模板名称/模板描述/启用状态/操作），操作含删除、编辑、停用/启用、绘制流程——旧 `:29-53`
- [x] 批量删启停（`idName:'modId'`）与提示文案——旧 `:248-300`
- [x] 绘制保存后回列表页签并清空绘制目标（同时规避旧版保存成功后误弹错误提示，见第 8 节旧问题登记）——旧 `:365-368`
- [x] 接口：`GET /process/mod/page`、`POST /process/mod/add|update`、`GET /process/mod/delete|enable|disable?modId=`、`POST /process/mod/*Batch`
- [x] 编辑弹窗：模板名称必填 max30、模板描述 max256、是否启用、排序默认 10 必填非负（「无效的数字|大于等于0的数字|排序值超出范围」）——旧 `ProcModEdit.vue:7-21,34-71`
- [x] 流程图详情：`GET /process/mod/infoDetail?modId=`；保存 `POST /process/mod/saveDetail`

## 3. 流程图设计器 `/workflow/wfdraw` 与 procmod 绘制页签（WfDiagramDesigner，LI-081）

- [x] 原生 Vue3 + SVG/DOM，零 `go.js`/`FlowDesigner`/`layer`/jQuery 依赖
- [x] 五类节点（0 开始/2 工作/4 分支/5 聚合/1 结束）添加、拖拽（`loc` 字符串）、选中、删除
- [x] 连线建立与条件文本编辑（`text`/`condition`）——任务卡 §4.2.2 裁定改进（旧版「暂不支持」）
- [x] 双击工作节点弹 TacheSelector 回填 `tacheId`/`text`；开始/结束/分支/聚合双击只读提示——旧 `WfDraw.vue:248-284,362-382`、`flow-desinger.js` 节点模板
- [x] 保存前 `checkFlowDiagramData` 拓扑校验（规则 100% 对齐旧 `checkData`，`engine-manage-pure.spec.ts` 全覆盖）
- [x] 保存载荷五字段（`class`/`modelData`/`modId`/`nodeDataArray`/`linkDataArray`，`modelData.position` 固定 `-5 -5`）——旧 `WfDraw.vue:329-336`
- [x] 无 modId 空态「未找到您所配置的流程模板」——旧 `WfDraw.vue:132-135`
- [x] 绘制指南弹窗——旧 `DrawHelp.vue`
- [x] 颜色全部走令牌（`--flow-mod-start/end/branch`、`--flow-node-wait/text`、`--flow-edge-stroke`）
- [x] `/workflow/wfdraw` 读 `route.query.modId`；无参空态（偏差项 6）

## 4. 模板图查看 `/workflow/wfshow` 与 apply 查看流程图（WfDiagramPreview，LI-081）

- [x] 只读渲染节点/连线（Circle/Diamond/RoundedRectangle + 令牌配色）
- [x] `GET /process/mod/infoDetailByWfId?wfId=` / `infoDetail?modId=` 双入口
- [x] 空参/无数据「未找到您所配置的流程模板」；不得复现旧 `WfModShow.vue:109` 运算符优先级缺陷
- [x] `/workflow/wfshow` 读 `route.query.wfId`（优先）或 `modId`（偏差项 6）

## 5. 流程应用 `/flow/apply`（FlowApplyView，LI-080）

- [x] 左侧流程列表：流程名称 + 流程分类（空值 `null`，严禁 `'null'` 字符串——旧 `FlowGrid.vue:22` 污染已修）；选中 `selectedFlow`
- [x] 右侧三页签：流程模板配置 / 调度规则配置 / 规则组配置（tabIndex 0/1/2 ↔ configType 1/2/3）——旧 `apply/Index.vue:24-53,94-109`
- [x] 配置说明弹窗（关联模板/路由方式/调度规则三段）——旧 `ConfigHelp.vue:9-49`
- [x] 选中应用后「查看流程图」→ WfDiagramPreview（wfId）
- [x] 应用列表：`GET /process/app/page`（`{pageNo,pageSize,wfId,modName,entId,state}`）；列：模板名称/路由方式（默认|机构|规则组）/机构名称/模板描述/启用状态——旧 `ProcAppGrid.vue:65-71,123-131`
- [x] 路由方式派生标签 `resolveRoutingModeLabel`（无机构默认/虚拟机构或规则组/机构）——旧 `ruleGroup/constants.js:82-86`
- [x] 应用增改：路由方式（默认/机构/规则组）、模板选择、机构选择、规则组内嵌创建；保存体不含 routingMode——旧 `ProcAppEdit.vue:121-125,302-349`
- [x] 应用删启停：`{appId: seqId}`；批量删除 ID 数组——旧 `ProcAppGrid.vue:181-273`
- [x] 调度规则：`GET /process/tacherule/page`（`{pageNo,pageSize,appId,wfId}`）、`GET /process/tacherule/listWfTache?appId=`、增改 POST、删启停 `{ruleId}`——旧 `ProcScheduGrid.vue:61-70,184-209`
- [x] 调度弹窗：处理方式 8 项 radio（默认 5）、岗位/机构/处理人条件显隐、是否启用——旧 `ProcScheduEdit.vue:12-61,89-140`
- [x] **LI-080**：无模块级 `context.lock`（组件内 loading + finally）；`ElMessage.warning` 替代未定义 `this.notification.warn`（旧 `:313-318,346,376`）；选择器局部 `state:1`（旧 `ProcModGrid.vue:123-127` 污染已修）
- [x] 调度保存：`validateTacheRuleForm` + `buildTacheRulePayload`（按 ruleType 清理 staffId/orgId/stationId，provincePlace 逗号拼接）——旧 `ProcScheduEdit.vue:405-440`

## 6. 流程规则组 `/flow/manage/ruleGroup`（FlowRuleGroupView / RuleGroupWorkspace）

- [x] 流程类型下拉（`GET /wf/list`，空值 `null`）+ 规则组名称搜索——旧 `ruleGroup/Index.vue:8-22,68-77`
- [x] 规则组列表：`GET /flowGroup/page`（`{pageNo,pageSize,groupName,wfId}`；后端 `DefFlowGroupController.java:57-63` 无 state 形参、旧前端 paramData 亦无 state，故不传）；列：名称/流程类型/虚拟部门/关联员工数/状态（有效|无效）——旧 `RuleGroupGrid.vue` 与 `constants.js:6-13,57-60`
- [x] 规则组增改：名称必填 max50、流程类型必选、虚拟部门必选、说明 max255、状态默认 1——旧 `constants.js:36-43`、`RuleGroupEdit.vue`
- [x] 规则组删停启：`POST /flowGroup/delete|stop|start` 体 `{groupId}`——旧 `RuleGroupGrid.vue:236-268`
- [x] 员工列表：`GET /flowGroup/staffList`；移除 `POST /flowGroup/removeStaff` 体 `{groupId,staffIds}`——旧 `RuleGroupStaffGrid.vue:233-256`
- [x] 添加员工：单个/多选 `POST /flowGroup/addStaff`；按条件 `POST /flowGroup/addStaffByCondition`（机构+岗位）——旧 `RuleGroupStaffEdit.vue:328,365`
- [x] 虚拟部门：分页/增/改/删（`/flowGroup/virtualOrg/*`，`isVirtual:1`）；因 400 行门禁收敛在独立页面「虚拟部门」页签（旧 `VirtualOrgGrid.vue` 为无引用孤儿组件，旧 `RuleGroupConfigPanel` 亦无虚拟部门 UI）
- [x] 内嵌模式（/flow/apply 规则组页签）：已绑 flowGroupId 直接展示员工列表，否则按 wfId 过滤选择——旧 `RuleGroupConfigPanel.vue:10-32`
- [x] 选中规则组提示「选中规则组：【名称】」——旧 `ruleGroup/Index.vue:31-38`

## 7. 路由与工程约束

- [x] 7 条路由经 `routes.ts` 导出并注册于 `src/app/router.ts`（仅 2 行改动）
- [x] 未触碰 `docs/migration-ledger.md` 与 `docs/legacy-issues.md`（并发零冲突）
- [x] 单文件 ≤400 行；零硬编码色值；页面无直调 axios/`@/core/http`
- [x] 单测：`engine-manage-pure.spec.ts`（32 例）+ `engine-manage-views.spec.ts`（50 例）
- [x] `pnpm verify` 全绿（exit 0）

## 8. 旧系统疑似问题登记（只登记未擅改，报 Owner 裁定；路径均为旧前端 `D:\hf-project\oa\frontend`）

| # | 文件:行 | 问题 | 本项目处置 |
|---|---|---|---|
| 1 | `src/views/flow/manage/apply/ProcScheduEdit.vue:84-86,311-329` | 模块级 `context.lock` 在选中缺省时提前 return 不释放 → 弹窗数据永久死锁 | LI-080 已裁定修复（组件内 loading + finally） |
| 2 | `src/views/flow/manage/apply/ProcScheduEdit.vue:376` | `this.notification.warn` 未定义，保存时必抛错 | LI-080 已裁定修复（统一 `ElMessage.warning`） |
| 3 | `src/views/flow/manage/apply/FlowGrid.vue:22` | 流程分类空选项绑定字符串 `'null'`，污染查询参数 | LI-080 已裁定修复（空值 null/''） |
| 4 | `src/views/flow/manage/mod/ProcModGrid.vue:123-127` | 直接修改模块级常量 `paramData.state = 1` | LI-080 已裁定修复（选择器局部状态） |
| 5 | `src/views/flow/manage/apply/ProcScheduEdit.vue:50-58,283-294,434-440` | 地区多选/字典加载/provincePlace 拼接为死代码，且后端 `TfmTacheRule` 无 `provincePlace` 字段 | 按任务卡保留入参（后端忽略），交互不迁移死代码 |
| 6 | `src/views/flow/manage/apply/ProcScheduGrid.vue:61-70` | 分页参数带 `ruleType/tacheId` 但界面无筛选入口，后端亦不读 | 保留参数（契约零改动） |
| 7 | `src/views/flow/manage/apply/ProcAppGrid.vue:65-71` | paramData 有 `modName` 但界面无模板名称查询入口 | 按任务卡保留 `modName` 入参 |
| 8 | `src/views/flow/manage/apply/ProcAppEdit.vue:224` | 删除确认文案拼 `mod.modName + "模板吗？"`，实际删的是「流程模板应用」，文案误导 | 新实现统一为「您确认删除选中的信息吗？」 |
| 9 | `src/views/flow/manage/apply/Index.vue:33,58` | 第二页签 title 用动态 `tabTitle` 且初始为空串，未点「调度规则」前页签无标题 | 新实现固定为「调度规则配置」 |
| 10 | `src/views/flow/manage/apply/ProcScheduEdit.vue:13-22,198-210` | 处理方式 radio value 为字符串 `'1'~'8'`，与后端 Integer 靠松散比较判断 | 新实现改用 number 严格比较 |
| 11 | `src/views/flow/manage/tache/Index.vue:293` | 批量 catch 把 error 对象直接当提示文案，失败时显示 `[object Object]` | 新实现取错误 message |
| 12 | `src/views/flow/manage/tache/Index.vue:239-240` | 单行删除成功后重置全部查询条件，检索状态丢失（与编辑/启停行为不一致） | 按任务卡保持旧行为（删除后重置查询），是否改由 Owner 裁定 |
| 13 | `src/views/flow/manage/tache/TacheEdit.vue:210,221` | 失败分支取 `res.message`，成功时 res 为业务数据致 message 恒 undefined，后端错误信息丢失 | 新实现取错误 message 并兜底默认文案 |
| 14 | `src/views/flow/manage/tache/TacheSelector.vue:13-17,138-142` | 启用状态下拉与 stateOptions 为死代码（模板已注释），paramData 却仍带 `state=1` 隐式过滤 | 新实现按旧 paramData 口径默认 `state=1`（Lead 裁定选 B） |
| 15 | `src/views/flow/manage/mod/Index.vue:342` | 启停确认文案 `'您确定停用【' + mod.modName` 缺右括号「】」 | 新实现已补全 |
| 16 | `src/views/flow/manage/mod/Index.vue:365-368` + `base/draw/WfDraw.vue:94-97` | 绘制保存成功后 `modInfo` 置空触发 WfDraw watch 再弹一次「未找到您所配置的流程模板」错误提示 | 新实现以绘制目标置空 + `v-if` 控制规避 |
| 17 | `src/views/flow/manage/mod/ProcModEdit.vue:87-105` | modTypes 六个选项 value 全为 1 且数组未在模板使用（死代码） | 不迁移死代码，modType 固定 1 |
| 18 | `src/views/flow/manage/mod/Index.vue:59-67` | 页码跳转框 toPage 无数字校验，`isGoOk` 字符串/数字混合比较 | 新实现用 el-pagination jumper |
| 19 | `src/views/flow/base/show/WfModShow.vue:109` | `!modId && !wfId || wfId <= 0` 运算符优先级缺陷，仅传 modId 时误判空参 | stage 2 已修，本次未复现 |
| 20 | `src/views/flow/base/draw/WfDraw.vue:217-218` | 每次 initView 都 new FlowDesigner 且不销毁旧实例（泄漏） | 新实现原生 Vue 组件生命周期管理，无此问题 |
| 21 | `src/views/flow/manage/ruleGroup/RuleGroupEdit.vue:191` | 提交载荷显式排除 `targetOrgId` 且模板无虚拟部门选择，而 constants.js:41 定义其必填 → 后端静默丢失 | 新实现按任务卡补为必选下拉 |
| 22 | `src/views/flow/manage/ruleGroup/VirtualOrgGrid.vue:1` | 孤儿组件，全前端无任何 import，旧系统虚拟部门管理无入口 | 收敛为独立页面页签 |
| 23 | `src/views/flow/manage/ruleGroup/VirtualOrgEdit.vue:152-159` | 前端可编辑 orgCode/upOrgId/orgType/state，后端 `DefFlowGroupController.java:285-293` 防篡改恢复这四个字段，仅 fullName/orgDesc 生效 | 新实现固定 orgType=3/isVirtual=1，仅提交生效字段 |
| 24 | `src/views/flow/manage/ruleGroup/RuleGroupStaffGrid.vue:16-21,288-306` | `!groupId` 时的 pendingStaffList/pendingOrgList 本地暂存分支为死代码（调用方恒传 groupId） | 不迁移死代码 |
| 25 | `src/views/flow/manage/ruleGroup/RuleGroupStaffEdit.vue:194-205` | loadExistingStaffIds 失败时 existingStaffIds 置 null，"组内已有员工禁用勾选"容错后失效 | 新实现依赖后端冲突跳过 + 结果提示 |
| 26 | `src/api/flowRuleGroup.js:63-68` + store `ruleGroup/index.js:51-55` | listAll/pageList 传 `isVirtual`，后端 `virtualOrgPage` 形参不接收（冗余参数） | 按旧口径原样保留 |
| 27 | `src/views/flow/manage/apply/ProcScheduGrid.vue:61-70` 等 | 任务卡记 RuleGroupGrid 372 行/RuleGroupEdit 347 行/RuleGroupStaffGrid 356 行/RuleGroupStaffEdit 382 行，与实际（320/214/325/450）不符 | 核对按实际源码执行 |
