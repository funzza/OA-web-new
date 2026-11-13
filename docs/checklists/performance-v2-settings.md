# 绩效V2考核设置迁移核对表（T-0038）

> **任务卡**：`docs/tasks/T-0038.md`
> **任务分支**：`feat/T-0038-perf-v2-settings`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0038`
> **旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（任务卡基准同值；只读 `D:\hf-project\oa\frontend`，各分节 D22 对照均基于该工作区文件）
> **新仓起点 commit**：`36cf51acf7d4d746ecdb5e3f9e0753883f8a4bd1`（`main`；2026-11-12 拼装会话在任务 worktree `git rev-parse HEAD` 实测一致，T-0038 改动尚未提交）
> **路由范围**：`/performance/settings/*` **7 条**（不含 `/performance/settings/templates`）
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。
> **实现口径**（Owner 拍板）：①绑定模板弹窗落 `/performance/settings/templates` 占位（T-0041 边界，见第十一节之二）；②模板接口仅迁 `listTemplates`，其余模板接口/页面归 T-0041。
> **章节追加说明**：模板管理章节由 T-0041 后续追加（已追加为第十四节）。
> **拼装说明**：本核对表由 `docs/checklists/fragments-t0038/` 下 G1~G7 七个分组分节拼装而成（分节目录拼装后已删除）。第二~八节原样保留各分节的打勾与差异汇总（含各分节自己的验证/自测记录）；表格内竖线已按 GFM 规范转义，一处因表格内断行受损的单元格按旧源码修复（见第四节拼装注记）。

---

## 一、路由与页面清单

| # | 路由路径 | 路由名称 | 页面标题 | 旧前端文件（实测路径:行） | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/performance/settings/personal-schemes` | `PersonalSchemes` | 个人考核系数设置 | `src/router/performance/index.js:256-263`（path :257，父 `/performance` :86） | `src/modules/performance-v2-settings/views/PersonalSchemesView.vue`（`routes.ts:26-32`） | [x] |
| 2 | `/performance/settings/department-schemes` | `DepartmentSchemes` | 部门考核系数设置 | `src/router/performance/index.js:264-271`（path :265） | `views/DepartmentSchemesView.vue`（`routes.ts:33-40`） | [x] |
| 3 | `/performance/settings/departments` | `PerformanceV2Departments` | 部门考核设置 | `src/router/performance/index.js:272-279`（path :273） | `views/DepartmentsView.vue`（`routes.ts:41-47`） | [x] |
| 4 | `/performance/settings/employees` | `EmployeeConfigsV2` | 员工考核设置 | `src/router/performance/index.js:280-287`（path :282） | `views/EmployeeConfigsView.vue`（`routes.ts:48-54`） | [x] |
| 5 | `/performance/settings/employees/:staffId` | `EmployeeConfigEditorV2` | 员工考核配置 | `src/router/performance/index.js:289-296`（path :290） | `views/EmployeeConfigEditorView.vue`（`routes.ts:55-62`） | [x] |
| 6 | `/performance/settings/preflight` | `PerfV2Preflight` | 配置完整性检查 | `src/router/performance/index.js:298-305`（path :299） | `views/PreflightView.vue`（`routes.ts:63-69`） | [x] |
| 7 | `/performance/settings/publication-groups` | `PublicationGroupsV2` | 发布组设置 | `src/router/performance/index.js:307-314`（path :308） | `views/PublicationGroupsView.vue`（`routes.ts:70-77`） | [x] |

**路由注册形态说明**：

- 新仓将设置域收口为 `/performance/settings` 父路由（`PerformanceV2SettingsRoot`，redirect 至 `/performance/settings/personal-schemes`，`routes.ts:21-24`）+ 7 条子路由；name/path/meta.title 与旧路由逐条一致（旧 `meta.label` 文案原样承接为新 `meta.title`，见 `routes.ts:1-14` JSDoc）。
- `src/app/router.ts:35` import + `:234` 以 `...performanceV2SettingsRoutes` spread 挂载（置于 bid-detection 之后、`:pathMatch` 兜底之前）。
- 旧 `/performance/settings/templates`（`PerfV2Templates`，`index.js:316-323`，label「考核表模板管理」）**本卡不迁移**（T-0041 边界，`routes.ts:12-13` 注释）；修复跳转目标 `/performance/settings/general` **该路由在旧路由表存在**（`index.js:142-150`，name `GeneralSettings`、label「考核总体设置」、组件 `views/performance/setting/GeneralSettings.vue`，父路径 `/performance`），属 V1 考核总体设置（T-0037 范围），本卡不建，由全局占位承接（见第七节 G6 路由行）。
- 行号口径：本表行号为拼装会话 `grep -n` 对旧前端基准工作区与 worktree `routes.ts` 的实测值；各分节内引用的 `routes.ts` 行号个别 ±1（G1 写 `:27-33`、G3 写 `:46-53`），以本节实测为准。

---

## 二、个人考核系数方案 `/performance/settings/personal-schemes`（G1 分节：列表 / 生命周期 / 详情抽屉 / 成员转移 / 编辑器）

> 对照旧 `src/views/performance/v2/schemes/PersonalSchemes.vue`（575 行）、`PersonalSchemeDetail.vue`（633 行）、`PersonalSchemeEditor.vue`（332 行）及伴生模型；D22 口径：本节各项均对照过旧源码全文后打勾。

### 路由行表格

| 路由路径 | 路由名 / meta | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/personal-schemes` | `PersonalSchemes` / `个人考核系数设置` | 旧 `src/router/performance/index.js:256-263`（父路径 `/performance` 见 :85-96） | `src/modules/performance-v2-settings/views/PersonalSchemesView.vue`（路由记录已由本卡路由层登记于 `src/modules/performance-v2-settings/routes.ts:27-33`，`src/app/router.ts` 仅追加 `...performanceV2SettingsRoutes` 挂载行） | ☑ |
| `/performance/settings/templates` | `PerfV2Templates` | 旧 `src/router/performance/index.js:316-323` | **不迁移**（T-0041 边界，见差异汇总三-9） | ☑（确认不做） |

### 逐项核对表

> 新实现位置缩写：`composable` = `src/modules/performance-v2-settings/composables/usePersonalSchemes.ts`；
> `editor` = `composables/usePersonalSchemeEditor.ts`；`view` = `views/PersonalSchemesView.vue`；
> `drawer` = `components/schemes/PersonalSchemeDetailDrawer.vue`；`panel` = `components/schemes/PersonalSchemeMemberPanel.vue`；
> `transfer` = `components/schemes/PersonalSchemeTransferDialog.vue`；`dialog` = `components/schemes/PersonalSchemeEditorDialog.vue`；
> `地基` = 本卡前置子任务交付的 `composables/useSchemeLifecycle.ts` + `components/schemes/SchemeLifecycleDialog.vue`（只读复用）。

#### 1. 列表页（旧 `schemes/PersonalSchemes.vue`，575 行）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | PersonalSchemes.vue:291-293 | 权限码：canRead=`perf:scheme:read`、canWrite=`perf:scheme:save`（usePermission，与旧 checkCurrActionAuthed 大小写不敏感全等口径一致） | composable:230-231 | ☑ |
| 2 | PersonalSchemes.vue:294-297 | 仅 canRead 才触发周期发现；discover 经共享层注入 `entryClass`（CONFIG 由共享路由表按 `/performance/settings/personal-schemes` 解析） | composable:239-243（periodDiscovery wiring）；单测覆盖 | ☑ |
| 3 | periodDiscoveryMixin.js:572-574/:580-582/:593-603（职责已由 T-0035 地基承接） | 周期发现/选择/`getPeriodParams` 复用 `usePeriodDiscovery`（options.discover 注入本模块 api 的 `discoverPeriods`），严禁本模块重复移植 | composable:239-243 | ☑ |
| 4 | PersonalSchemes.vue:272-277 | canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable（周期域 DRAFT/PREFLIGHTED 才可配置写，后端 PERF_PERIOD_FROZEN 兜底） | composable:253-256；单测覆盖 | ☑ |
| 5 | PersonalSchemes.vue:263-271 | 周期选择器绑定值 `periodType+'\|'+periodKey`；computed set 为空（变更只走 change 事件） | composable:273-280 | ☑ |
| 6 | PersonalSchemes.vue:324-329 | 选择器 change → split 后 `applyPeriodFromDiscovery`（仅发现列表内的周期合法） | composable:282-293 | ☑ |
| 7 | PersonalSchemes.vue:330-340 | 周期切换：current=1、清 schemes/total/周期句、关详情抽屉，再 loadSchemes | composable:295-303；单测覆盖 | ☑ |
| 8 | PersonalSchemes.vue:235-239/:345-347 | 列表迟到响应守卫：`listRequestSeq` 单调序号 + `schemesPeriod` 周期双校验（acceptSchemeListResponse） | composable:259-260（声明）、305-308 | ☑ |
| 9 | PersonalSchemes.vue:361-404 | loadSchemes：hasValidPeriod 门控；params=getPeriodParams()+page/pageSize(+status)；成功仅当接受才回填行/total/周期句；失败不重复 toast（拦截器已提示一次），迟到失败忽略，当期失败仅在行已属同周期时保留、切换后的周期保持空 | composable:338-375；单测覆盖（迟到/同周期失败/切周期失败三态） | ☑ |
| 10 | PersonalSchemes.vue:348-360 | 状态筛选/页容量变更回第 1 页，页码变更直查 | composable:310-327；单测覆盖 | ☑ |
| 11 | PersonalSchemes.vue:299-309/:278-289 | 关联人数表头 tooltip（`render-header` → Element Plus `#header` 插槽，D17）；提示文案点名"已接受响应周期"，句式两态逐字一致 | composable:130-145（associatedCountHintText）+329-331；view:222-232 | ☑ |
| 12 | PersonalSchemes.vue:310-323 | formatPeriodLabel（月度/季度后缀）、状态 tag 类型与中文标签映射（DRAFT/ENABLED/DISABLED/DELETED） | composable:57-88（纯函数导出）；单测覆盖 | ☑ |
| 13 | PersonalSchemes.vue:87-112 | 表格列：方案名称（链接→详情）、状态 tag、版本 `v{n}(启用: vN)(草稿: vN)`、关联人数 `N 人`、生效周期（空显示 `-`） | view:193-239 | ☑ |
| 14 | PersonalSchemes.vue:113-139 | 操作列：查看恒显；复制（canWriteSelectedPeriod）；「编辑新版本」仅 DISABLED 行（:117-123）；更多下拉——DRAFT：编辑/启用/删除，ENABLED：停用（:124-137） | view:240-292 | ☑ |
| 15 | PersonalSchemes.vue:425-430 | handleCommand 分发（edit→编辑、enable/disable/delete→生命周期弹窗） | view:97-102 + composable:449-453 | ☑ |
| 16 | PersonalSchemes.vue:405-424 | 新建（editorSchemeId=null,copyFromId=null）/复制（copyFromId=row.schemeId）/编辑（editorSchemeId=row.schemeId）/查看详情（readOnlyVersion 置 null） | composable:383-399/:403-421 | ☑ |
| 17 | PersonalSchemes.vue:539-558 | 编辑器 saved → 关弹窗+重载；详情内编辑/复制 → 先关抽屉再开编辑器；详情内生命周期事件 → 列表页统一弹窗 | composable:424-444/:390-401 | ☑ |
| 18 | PersonalSchemes.vue:142-152 | 分页 `[10,20,50,100]`、layout `total, sizes, prev, pager, next, jumper`、默认 pageSize 20 | composable:262（reactive 初值）；view:295-304 | ☑ |
| 19 | PersonalSchemes.vue:25-54 | 四态分支顺序：周期加载中 → 周期发现失败（可重试）→ 显式空周期 → 无权限（返回按钮 `$router.go(-1)`）→ 主内容 | view:133-171 | ☑ |
| 20 | PersonalSchemes.vue:57-76 | 状态筛选下拉选项：草稿/已启用/已停用（DRAFT/ENABLED/DISABLED，clearable） | view:171-190 | ☑ |
| 21 | PersonalSchemes.vue:2-23 | 页头标题「个人考核系数设置」+ 周期选择器（periodReady 且有发现项才显示；!canRead 禁用） | view:108-131 | ☑ |

#### 2. 生命周期（旧 PersonalSchemes.vue :431-538 → 地基 SchemeLifecycleDialog + useSchemeLifecycle，注入个人侧 api）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 22 | :431-446 | 启用弹窗：勾选确认（needConfirm）、无原因框；文案逐字承接 | 地基 SchemeLifecycleDialog.vue:82-106 | ☑ |
| 23 | :447-462 | 停用弹窗：原因必填；文案逐字承接 | 同上 | ☑ |
| 24 | :463-478 | 删除弹窗：原因必填；文案逐字承接（"只有还没关联员工、也还没被考核期使用的草稿可以删除。"） | 同上 | ☑ |
| 25 | :444/:460/:476 | 幂等键在弹窗打开（open）时生成一次；失败重试（弹窗未关）沿用同一键；关闭后再 open 才生成新键 | 地基 useSchemeLifecycle.ts:162-176；composable:487-502 注入；单测覆盖（同键重试） | ☑ |
| 26 | :479-514 | confirmLifecycle：needReason 空提示「请输入操作原因」、needConfirm 未勾提示「请勾选确认」；body={effectiveFromPeriod:getPeriodParams(), expectedVersion:rootVersion}，enable 加 `confirm:true`，disable/delete 加 `reason:trim()`；成功「操作成功」+关弹窗+loadSchemes | 地基 useSchemeLifecycle.ts:218-260；单测覆盖（enable/disable body 形状断言） | ☑ |
| 27 | :515-538 | 错误分流逐分支：stale→警告+关+重载；frozen→错误+关（不重载）；inUse→错误+关+重载；PERF_IDEMPOTENCY_PAYLOAD_MISMATCH→警告+关+重载；其余→错误提示（保持弹窗以便同键重试），仅 isMissingResourceResult 额外关+重载 | 地基 useSchemeLifecycle.ts:186-215；单测覆盖（stale/frozen/未分类三路径） | ☑ |
| 28 | 旧 :215-216（schemeApi import）+ 新 http 层差异 | 个人侧 api 适配器注入 `{enable,disable,delete}`；`unwrapResultError` 把新链路 BusinessError 还原为旧口径的原始 Result/未知失败，谓词输入与旧系统一致（见差异汇总三-6） | composable:174-207/:463-484 | ☑ |

#### 3. 详情抽屉（旧 `schemes/PersonalSchemeDetail.vue`，633 行）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 29 | PersonalSchemes.vue:155-173 | 抽屉外壳：title「方案详情」、size 720px、destroy-on-close（新版以 watch(visible) 重置再加载，等价旧"关闭即销毁重建"） | drawer:2-7/:254-265 | ☑ |
| 30 | PersonalSchemeDetail.vue:414-429 | 详情读取 GET /schemes/personal/{schemeId}（periodType/periodKey 必带；viewVersion 非空附加 `version` 走只读历史）；失败仅保留可重试的通用失败态（拦截器已提示一次） | drawer:278-300 | ☑ |
| 31 | PersonalSchemeDetail.vue:365-371 | isHistoricalVersion 恒以 `viewVersion !== null` 判定（GET ?version=N 的响应 version 即 N，与 scheme.version 比较必假阳性——注释语义原样承接） | drawer:267 | ☑ |
| 32 | PersonalSchemeDetail.vue:372-383 | 版本选择器数据源：activeVersion + currentDraftVersion + lifecycleHistory[].targetVersion 去重倒序；「当前版本」选项值为 null（Element Plus value 形参经类型标注，运行时仍 null） | composable:147-164（collectAvailableVersions）；drawer:53-67/:246-252 | ☑ |
| 33 | PersonalSchemeDetail.vue:35-43 | 版本选择器仅在 !readOnlyVersion 时渲染；历史版本显示「历史版本（只读）」tag；切版本即重读（:589） | drawer:48-67/:302-304 | ☑ |
| 34 | PersonalSchemeDetail.vue:11-33 | 基本信息描述项：名称/状态/当前版本/启用版本/草稿版本/生效周期/关联人数（含"按所选考核周期…可能不计入"周期提示，文案逐字） | drawer:16-46 | ☑ |
| 35 | PersonalSchemeDetail.vue:45-56 | 分数区间表：分数区间 `min-max`/等级/系数/说明/排序 + PERSONAL_SCHEME_INTERVAL_LEGEND 图例（scheme-editor-layout 冻结值，地基已移植） | drawer:70-82 | ☑ |
| 36 | PersonalSchemeDetail.vue:145-163 | 操作按钮（canWrite 且非历史版本）：DRAFT→编辑/启用/删除草稿；DISABLED→编辑新版本；ENABLED→停用；恒有复制为新方案；DISABLED 另有引导 alert（文案逐字） | drawer:111-165 | ☑ |
| 37 | PersonalSchemeDetail.vue:127-143/:602-611 | 生命周期历史 timeline：sequenceNo 为 key、命令中文映射（CREATE 创建/UPDATE 更新/ENABLE 启用/DISABLE 停用/DELETE 删除）、tag 类型映射、上海时区时间（解析失败原样） | composable:91-114（映射导出）；drawer:92-111/:335-343；单测覆盖 | ☑ |

#### 4. 成员与转移（旧 PersonalSchemeDetail.vue :58-125/:322-611 + `schemeMembershipModel.js`/`templateSchemeOptions.js` → 地基 models 只读复用）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 38 | PersonalSchemeDetail.vue:409 | 转移授权独立判定：`perf:empcfg:save`（重入员工配置聚合），与方案读写授权分开 | panel:126-128 | ☑ |
| 39 | PersonalSchemeDetail.vue:430-455 | 成员读取 GET /schemes/personal/{schemeId}/members（periodType/periodKey 双必填，缺失不发）；周期双键缺失直接不发（:432）；权限拒绝（isPermissionError）→ 显式无权限态；其余失败 → 可重试行内态；成功后清空勾选 | panel:141-167；单测模型覆盖 mapMemberRows | ☑ |
| 40 | PersonalSchemeDetail.vue:353-356/:579-585 | 一次批量投影读，严禁逐员工 member/detail 请求；命令后刷新=成员批量读+上抛父层列表刷新（associatedCount） | panel:177-183；transfer:427-430 | ☑ |
| 41 | PersonalSchemeDetail.vue:459-462 | memberSelectable：`typeof row.version === 'number'`（无并发身份的行不可选） | panel:173-175 | ☑ |
| 42 | PersonalSchemeDetail.vue:101-124 | 选择列（canTransferStaff && !isHistoricalVersion）；姓名未解析显示「未解析姓名」tag（绝不以 staffId/工号顶替）；已选 N 人 + 转移按钮（无勾选禁用） | panel:14-47 | ☑ |
| 43 | schemeMembershipModel.js:67-98/:109-175（地基 models 移植） | 成员行映射/转移项拆分/canSubmitTransfer 四态门（EMPTY_SELECTION/NO_TARGET/MISSING_VERSION/SAME_TARGET） | import 自 `models/scheme-membership-model.ts`（只读复用，不重复移植） | ☑ |
| 44 | PersonalSchemeDetail.vue:322-336/:463-467 | 转移弹窗状态机 createInitialTransferDialog（11 字段一一对应）；打开即重置并装载目标选项；关闭动画结束复位 | transfer:194-252/:436-439 | ☑ |
| 45 | PersonalSchemeDetail.vue:468-514 | 目标选项装载：GET /schemes/personal 分页递归（pageSize 100、MAX_PAGES=10、超出截断提示）；`hasNext` 时绝不宣称无可用项；冻结 enabledVersionId 字段契约破坏 → 整页 optionsDataInvalid 可重试异常；迟到响应以代际 token 守卫 no-op（旧以 `self.transferDialog !== dialog` 引用比较，语义相同） | transfer:228-229/:255-333；单测模型覆盖 mapOptionPage/mergeOptionPage | ☑ |
| 46 | templateSchemeOptions.js:132-143/:153-205（地基 models 移植） | 选项值=该行 enabledVersionId（内容版本行 id，绝不提交根 id/版本序号）；null→「（本期尚未启用）」禁用行 | import 自 `models/template-scheme-options.ts`；transfer:296-299 补一层封套后按冻结契约校验（见差异汇总三-5） | ☑ |
| 47 | schemeMembershipModel.js:193-216 | 目标选项映射：源方案禁用标记、所选员工当前方案禁用标记、无生效版本行保持禁用 | import 自 `models/scheme-membership-model.ts`（targetOptionsForTransfer） | ☑ |
| 48 | PersonalSchemeDetail.vue:515-547 | confirmTransfer：门校验三文案逐字；payload={period,targetSchemeId,items[{staffId,expectedVersion}]}；POST /schemes/personal/transfer + 幂等键**随每次提交生成**（:537，与编辑器的会话键不同）；成功逐人结果保留至关闭 + 成员刷新 | transfer:358-393 | ☑ |
| 49 | PersonalSchemeDetail.vue:548-578/:349-357 | 转移错误分流：传输未知（isTransportUnknown）→ transportUnknown 态（绝不宣称成功）+安全刷新；stale→警告（兜底文案"成员信息已变化，请刷新后重试"）+刷新；frozen/permission/period→各自文案；仅 missing→刷新 | transfer:395-425；单测模型覆盖 isTransportUnknown/summarizeTransferResults | ☑ |
| 50 | PersonalSchemeDetail.vue:165-288 | 转移弹窗三阶段模板：确认（目标下拉+4 种提示 alert）→ 传输未知（警示文案逐字）→ 逐人结果表（已转移/已在目标方案/未转移/结果缺失 tag + failureText\|\|outcomeText）+ 成功统计句；footer 两态（取消+确认转移 loading/disabled ↔ 关闭） | transfer:2-150 | ☑ |

#### 5. 编辑器（旧 `schemes/PersonalSchemeEditor.vue`，332 行）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 51 | PersonalSchemeEditor.vue:184-199 | isEdit/isCopy/editingDisabledScheme/editing 弹窗标题四态（新建/编辑/编辑新版本（个人考核系数方案）/复制）；coverageValid | editor:154-176 | ☑ |
| 52 | PersonalSchemeEditor.vue:200-248 | 打开即 initForm：清校验/rootVersion/loadedStatus + 生成会话幂等键；编辑/复制先读源方案（GET，period 双键）预填 items；复制名追加「 (副本)」；编辑记录 rootVersion 与 loadedStatus；读取失败仅结束 loading（拦截器已提示） | editor:181-222；单测覆盖（新建默认行/复制后缀/编辑预填） | ☑ |
| 53 | PersonalSchemeEditor.vue:163-166/:244/:249-253 | 默认区间行 {0,120,空,空,空,sort 1}；添加行 sort=最大值+1 且上下限置 null；删除按钮仅剩一行时禁用 | editor:55-65/:224-242；dialog:128-141 | ☑ |
| 54 | PersonalSchemeEditor.vue:167-169 | 名称 blur 即时必填提示（el-form rules），提交期校验归 validateSchemeName | dialog:220-223（formRules）/26（prop="name"）；editor:266-272 | ☑ |
| 55 | PersonalSchemeEditor.vue:254-258 + shared/validation.js:42-149（→performance-shared） | 区间即时校验复用 `validatePersonalSchemeItems`（0~120 全覆盖/断档/重叠/等级/系数 validateCoefficient）；名称校验复用 `validateSchemeName`（≤100 字符） | editor:244-255/:258-264；严禁本模块重复移植 ✓ | ☑ |
| 56 | PersonalSchemeEditor.vue:259-280 | 提交：名称/区间校验不过不发请求（两段提示文案逐字）；body={effectiveFromPeriod, name:trim, items[{min,max,grade:trim,coefficient:String().trim(),description:trim\|\|null,sort}]} | editor:257-300；单测覆盖（载荷字段逐项断言） | ☑ |
| 57 | PersonalSchemeEditor.vue:283-295 | 编辑走 PUT 且 `body.expectedVersion=rootVersion`（乐观锁，契约零改动）；成功文案：停用方案→「已保存新的草稿版本，可在列表中执行启用」，否则「保存成功」/「创建成功」 | editor:301-315；单测覆盖 | ☑ |
| 58 | PersonalSchemeEditor.vue:173-176/:211/:276-277 | 会话幂等键：initForm 生成一次，每次提交尝试沿用（网络超时重试重放同 method/path/scope/payload/key） | editor:143-145/:185/:302；单测覆盖（两次失败提交同键） | ☑ |
| 59 | PersonalSchemeEditor.vue:297-309 | 提交错误：stale→警告「数据已被他人更新，请关闭后重新打开编辑」；其余→错误提示 + 批量校验 details 经 validationDetailsOf（error.data.details，绝非 error.details）渲染进错误列表（message\|\|code） | editor:317-335；单测覆盖（stale 与 details 映射） | ☑ |
| 60 | PersonalSchemeEditor.vue:10/:5-20 | 编辑停用方案的提示 alert（标题「编辑新版本」+文案逐字） | dialog:12-22 | ☑ |
| 61 | PersonalSchemeEditor.vue:21-30 | 表单：名称输入（maxlength 100 show-word-limit，宽 400px）+ 生效周期只读展示 | dialog:23-38 | ☑ |
| 62 | schemeEditorLayout.js:10-110（地基 models 移植） | 等级表列序/列宽/使用说明（G-V2-FE-SCHEME-EDITOR-UX 冻结值）复用 `models/scheme-editor-layout.ts`；系数输入框为 el-input 字符串口径（0~9.9999，严禁二进制浮点） | dialog:41-146；严禁本模块重复移植 ✓ | ☑ |
| 63 | PersonalSchemeEditor.vue:102-122 | 校验错误列表 alert（「请修正以下错误」+err.message 列表）与覆盖可视化（0~120 完整覆盖/存在断档或重叠） | dialog:147-167 | ☑ |
| 64 | PersonalSchemeEditor.vue:126-130 | footer：取消 / 确定（loading=submitting），文案 isEdit?保存:创建 | dialog:170-175 | ☑ |

#### 6. 接口契约（对照旧 `src/api/performanceV2/schemeApi.js` / `schemeMembershipApi.js`，api 层由本卡接口层子任务交付，本组只读消费）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 65 | schemeApi.js:39-56 | GET /performance/appraisal/v2/periods/discover（仅 entryClass/periodType 合法键；resolve 完整 Result 供共享层解析） | api scheme.ts:54-72（消费于 composable:239-243） | ☑ |
| 66 | schemeApi.js:81-89 | GET /schemes/personal（periodType/periodKey/status/page/pageSize，普通读） | api scheme.ts:81-87（消费于 composable:353-358 与 transfer:281-288） | ☑ |
| 67 | schemeApi.js:109-117 | GET /schemes/personal/{schemeId}（version 只读历史） | api scheme.ts:94-103（消费于 drawer:278-300、editor:198-206） | ☑ |
| 68 | schemeApi.js:136-146 | POST /schemes/personal + Idempotency-Key（preserveResultError） | api scheme.ts:110-123（消费于 editor:301-312） | ☑ |
| 69 | schemeApi.js:158-168 | PUT /schemes/personal/{schemeId}（expectedVersion=rootVersion） | api scheme.ts:130-144（消费于 editor:303-308） | ☑ |
| 70 | schemeApi.js:182-192/:206-216/:232-242 | enable（confirm:true）/disable（reason）/delete（DELETE 携 body）+ Idempotency-Key | api scheme.ts:151-207（消费于 composable:463-484 适配器） | ☑ |
| 71 | schemeMembershipApi.js:49-59 | GET /schemes/personal/{schemeId}/members（读带 preserveResultError 供页面分类 denied/retryable） | api schemeMembership.ts:33-44（消费于 panel:146-149） | ☑ |
| 72 | schemeMembershipApi.js:84-96 | POST /schemes/personal/transfer（period/targetSchemeId=enabledVersionId/items[{staffId,expectedVersion=成员行 version}]） | api schemeMembership.ts:55-68（消费于 transfer:381-383） | ☑ |
| 73 | idempotencyKey.js:10-21 | 幂等键 UUID v4（crypto.randomUUID + 旧浏览器回退） | api idempotencyKey.ts:14-25（地基 useSchemeLifecycle 同算法内建缺省） | ☑ |
| 74 | 后端 `PerformanceV2SchemeResource.java:19-57`（只读佐证） | 资源根 id 字段名=`schemeId`（另有 enabledVersionId/associatedCount/items/lifecycleHistory 等）；页面取根 id 一律 `schemeId`（`schemeRowId` 兜底顺序 schemeId→id，见差异汇总三-8） | composable:548-551；drawer:306-308 | ☑ |

#### 7. 单测覆盖（`tests/unit/modules/performance-v2-settings/g1-personal-schemes.spec.ts`，19 用例全绿）

| # | 对照旧文件 | 覆盖点 | 打勾 |
|---|---|---|---|
| 75 | PersonalSchemes.vue:310-323/:278-289/:602-607、PersonalSchemeDetail.vue:372-383 | formatPeriodLabel/状态映射/生命周期映射/collectAvailableVersions/associatedCountHintText/samePeriod | ☑ |
| 76 | httpAdapter.js:55-58 vs core/http/types.ts:35-45 | unwrapResultError 四路径（保留 Result 透传/BusinessError 还原 raw/HTTP≥400 未知/普通 Error 透传） | ☑ |
| 77 | PersonalSchemes.vue:291-297 | 权限码接线与"有读权限才发现周期"（discover 收到 entryClass=CONFIG） | ☑ |
| 78 | PersonalSchemes.vue:272-277 | canWriteSelectedPeriod 三因子（含切到不可写周期翻转） | ☑ |
| 79 | PersonalSchemes.vue:330-340 | 周期切换清空行/total/周期句/关抽屉后重载（params 断言） | ☑ |
| 80 | PersonalSchemes.vue:235-239/:345-347/:361-404 | 迟到响应守卫、同周期失败保留、切周期失败保持空、筛选/分页参数 | ☑ |
| 81 | PersonalSchemes.vue:431-538 | 生命周期：未勾选/空原因拦截、body 形状（confirm/reason/expectedVersion）、幂等键 open 生成+同键重试、stale/frozen 分流（关弹窗+重载与只关不重载） | ☑ |
| 82 | PersonalSchemeEditor.vue:133-319 | 新建默认行/复制 (副本)（create 无 expectedVersion）/编辑（PUT 带 expectedVersion/rootVersion，停用文案）/校验不过不发/会话幂等键复用/stale 警告/details 映射 | ☑ |

### 差异汇总（G1；D17 修复项与 T-0041 边界项，均写明依据）

1. **render-header → `#header` 插槽**（view:222-232）：旧 :299-309 因 Vue 2.5 全局编译器不识别 el-table-column 的 2.6 header 插槽而用 `render-header` 函数；Element Plus（Vue 3）原生支持 `#header`，提示内容与触发语义不变。纯前端形态适配（D17）。
2. **Element Plus 词表替换**：`el-icon-question`→`QuestionFilled`（@element-plus/icons-vue）；`size="mini"`→`size="small"`（EP 无 mini，旧 detail :110 转移结果 tag、:84 加载态等同步）；`type="text"`→`link`（操作列/删除列）；添加区间按钮 `type="dashed"`→默认按钮（EP 无 dashed）。均无行为差异。
3. **硬编码颜色→设计令牌**：旧样式 #999→`var(--muted)`、#c0c4cc→`var(--perf-empty-icon)`、#606266→`var(--perf-muted-title)`、#ebeef5→`var(--line)`、#303133→`var(--text)`、#67c23a→`var(--green)`、#f56c6c→`var(--red)`（tokens.scss:29-46/:209-211，D18 check:colors 达标）。
4. **详情抽屉外壳合并**：旧 view 持 el-drawer + destroy-on-close 重建子组件（created 触发读取）；新版抽屉自持外壳、`watch(visible)` 打开即重置再加载（drawer:254-265）。行为等价，与同卡 G2 部门抽屉同口径。
5. **响应封套剥壳适配**：新 api 层经 `http.request` 已剥壳直接 resolve `Result.data`（src/core/http/instance.ts:221-232）；旧页面消费 `envelope.data`。故列表/详情/成员直接取顶层字段；转移弹窗装载目标选项时把 `SchemePageData` 补一层 `{ data: pageData }` 再交给共享 `mapOptionPage`（transfer:296-299）——冻结的 enabledVersionId 字段契约校验语义不变。
6. **错误形态接线适配（unwrapResultError，composable:174-207）**：旧链路 preserveResultError 失败 reject 的是原始 Result（旧 httpAdapter.js:55-58）；新链路 reject 的是 `BusinessError{code,message,raw}`（src/core/http/types.ts:35-45，原始 Result 在 `.raw`）。performance-shared 谓词直接消费原始 Result，故本组在**模块内**统一还原：业务失败（raw 为含数值 code+data 的 Result）→ 取 raw；传输失败（HTTP≥400 或无响应）→ 还原为仅带 message 的普通 Error（无数值 code），使 `isUnknownResultError` 判为"业务结果未知"——与旧链路对传输失败 reject Error 对象（无数值 code）的语义一致，转移弹窗的 transportUnknown 安全刷新路径（旧 :349-357）因此得以保真。纯前端跨层接线适配，业务规则零改动；未触碰公共层与 performance-shared（并行红线）。
7. **组件拆分**：成员与转移自旧 detail 内嵌拆为 `PersonalSchemeMemberPanel.vue` + `PersonalSchemeTransferDialog.vue`（400 行门禁）；迟到响应守卫由旧的 `self.transferDialog !== dialog` 弹窗对象引用比较改为代际 token 比较（transfer:230-232/:263-333，同为"迟到 no-op"语义）；目标选项合并状态由旧的"新对象整体回赋"（templateSchemeOptions.js:191-205）改为局部 state 逐字段回写（transfer:305-310），合并结果与判定输入一致。
8. **根 id 字段名口径**：后端资源根字段为 `schemeId`（PerformanceV2SchemeResource.java:19），旧页面取 `record.schemeId`（PersonalSchemes.vue:412 等）；但旧共享模型 templateSchemeOptions.js:135-139 用 `record.id` 作行 key（见五-1 疑似问题），本组新增 `schemeRowId`（composable:548-551，schemeId 优先、id 兜底）统一取根 id，页面行为与旧页一致。
9. **T-0041 边界**：`/performance/settings/templates`（旧 index.js:316-323，PerfV2Templates）不迁移，`templateApi`/`templatePresetApi` 不在 G1 消费面——Owner 2026-11-11 拍板拆出 T-0041（任务卡 §1 拆分说明、§7 不做的事）。
10. **周期发现 mixin → `usePeriodDiscovery`**（T-0035 地基）：options.discover 注入本模块 `discoverPeriods`；CONFIG entryClass 由共享路由表解析；`SchemeLifecycleDialog` 的 `periodLabel` 周期辅助行为地基声明过的展示 prop 差异（地基组件 JSDoc :46-48），不改变任何提交行为。
11. **删除列图标**：旧 `el-button type="text" icon="el-icon-delete"`（:94）→ `link` + `Delete` 图标按钮；添加区间保留全宽按钮形态（:98）。

### 新发现旧系统疑似问题（G1；只登记，不擅改）

1. **行 key 与源方案禁用标记疑似失效**：旧 `employees/templateSchemeOptions.js:135-139` 以 `record.id` 作为选项行 key，但冻结资源契约的根字段名是 `schemeId`（后端 PerformanceV2SchemeResource.java:19；旧页 PersonalSchemes.vue:412/:416/:421 亦取 `row.schemeId`；旧 schemeApi.js:68 与 :100 两处 JSDoc 对根 id 字段名的表述自相矛盾：列表语境写 `id`、详情语境写 `schemeId`）。后果：key 永远回退 `'row-'+index`，`schemeMembershipModel.js:205` 的 `option.key === currentSchemeId`（源方案标「（当前方案）」禁用）永不命中；源方案的不可选实际由 :209-211 的"所选员工当前方案"同目标路径兜底（选中成员均绑定源方案，其 personalSchemeId===源方案 enabledVersionId）。属候选疑似缺陷：**登记待 Owner 裁定**；新版按共享模型语义零改动移植（`models/template-scheme-options.ts`），未悄悄"修复"。
2. **旧 PersonalSchemeDetail.vue:31 与 PersonalSchemes.vue:287 关联人数提示文案不一致**（"未来才生效的配置**可能**不计入" vs "**不计入**"）：两处均为旧原文，新版逐字承接未统一，如需统一文案由 Owner 裁定。

### 验证记录（G1 分节会话实际执行）

- `pnpm exec vitest run tests/unit/modules/performance-v2-settings/g1-personal-schemes.spec.ts` → **19 passed**（D19：api 全部 vi.mock/注入，不依赖后端）。
- `pnpm exec eslint <本组 8 个新文件>` → **0 error / 0 warning**（含 max-lines 400 门禁：非空非注释 382/260/358/307/162/391/273/659 行，src 侧全部 ≤400）。
- `pnpm exec vue-tsc --noEmit -p tsconfig.app.json`（过滤本组文件）→ **0 诊断**（该命令为自查；统一门禁 `pnpm verify` 按任务分工由脚本统一执行，本组未单独运行）。
- `pnpm exec prettier --write <本组 8 个新文件>` → 全部格式化完成（核对表行号即定稿后 grep 实测）。

---

## 三、部门考核系数方案 `/performance/settings/department-schemes`（G2 分节：列表 / 详情抽屉 / 编辑弹窗，含连续月阈值）

> 旧源码：`src/views/performance/v2/schemes/DepartmentSchemes.vue`（413 行）、`DepartmentSchemeDetail.vue`（174 行）、`DepartmentSchemeEditor.vue`（269 行）；伴生 `schemes/schemeEditorLayout.js`（101 行）、`shared/validation.js`、`shared/resultReasons.js`、`shared/periodDiscoveryMixin.js`、`src/router/performance/index.js`、`src/api/performanceV2/schemeApi.js`、`src/api/performanceV2/idempotencyKey.js`。
> 新交付：`views/DepartmentSchemesView.vue`、`components/schemes/DepartmentSchemeDetailDrawer.vue`、`components/schemes/DepartmentSchemeEditorDialog.vue`、`composables/useDepartmentSchemes.ts`（生命周期复用地基交付的 `SchemeLifecycleDialog.vue` + `useSchemeLifecycle.ts`，注入部门侧 api）。
> 勾选口径（D22）：全部条目在分节会话逐行读取旧源码对照后勾选；未读不勾。

### ① 路由行

| 路由路径 | 路由名 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| /performance/settings/department-schemes | DepartmentSchemes | src/router/performance/index.js:264-271（path `settings/department-schemes`、label「部门考核系数设置」） | modules/performance-v2-settings/views/DepartmentSchemesView.vue（经 routes.ts:34-40 注册，meta.title 同名承接） | ☑ |

### ② 逐项核对表

#### A. 列表页（新 DepartmentSchemesView.vue + composables/useDepartmentSchemes.ts；源旧 DepartmentSchemes.vue）

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| A1 | DepartmentSchemes.vue:3-23 | 页头「部门考核系数设置」+ 周期选择器（periodReady 且 items 非空才显示；option label=formatPeriodLabel；value=type+key；disabled=!canRead；width 200px） | ☑ |
| A2 | :262-267 | 周期选择变化：value 按 `\|` 拆分后 applyPeriodFromDiscovery（仅发现列表内周期合法） | ☑ |
| A3 | :25-57 | 状态分支顺序：加载中（element-loading-text「加载周期信息...」）→ 周期发现失败（error alert + 重试按钮）→ 无可用周期（el-empty「当前无可用考核周期」+「请联系管理员配置考核周期」）→ 无权限（el-result warning「无访问权限」+ 返回按钮）→ 主内容（periodReady && hasValidPeriod） | ☑ |
| A4 | :244-248 | 权限码：读 `perf:scheme:read`、写 `perf:scheme:save`（与 G1 相同）；canRead 为真才 loadDiscoveredPeriods | ☑ |
| A5 | :237-242 | canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable（平台授权 + 选中周期 + 周期状态允许配置写；后端越期拒绝 PERF_PERIOD_FROZEN） | ☑ |
| A6 | :59-74 | 筛选栏：状态下拉（草稿 DRAFT/已启用 ENABLED/已停用 DISABLED，clearable，width 150px，change 重置页码）；「新建方案」按钮仅 canWriteSelectedPeriod；「刷新」恒显 | ☑ |
| A7 | :77-128 | 表格列：方案名称（el-link → 详情）/状态（tag：DRAFT warning、ENABLED success、DISABLED danger、DELETED info）/版本（v+版本号，附「(启用: vN)」「(草稿: vN)」标注）/根版本/连续月阈值（`N 个月`）/关联部门（`N 个`，缺失按 0）/生效周期（formatPeriodLabel，空显 -）/操作列 fixed right width 190 | ☑ |
| A8 | :95-101 | rootVersion 列（旧列头裸英文，见差异 3）、threshold 列、associatedCount 列 | ☑ |
| A9 | :108-127 | 操作列：查看（恒显）；复制（canWriteSelectedPeriod）；更多下拉（trigger click）：DRAFT → 编辑/启用/删除，ENABLED → 停用（仅 canWriteSelectedPeriod） | ☑ |
| A10 | :131-140 | 分页：pageSizes [10,20,50,100]、默认 pageSize 20、layout total/sizes/prev/pager/next/jumper；size change 重置页码 | ☑ |
| A11 | :272-289 | loadSchemes：hasValidPeriod 否则不发；参数 periodType/periodKey/page/pageSize + 可选 status；普通读失败由全局拦截器提示一次、页面不重复提示 | ☑ |
| A12 | :268 | onPeriodChanged：重置页码并重载（新版按 D17 补齐清行/清总数/清响应周期快照/关详情抽屉，见差异 1） | ☑ |
| A13 | :256-261 | 状态中文映射与 tag 颜色映射（新版收口为 useDepartmentSchemes.ts 的 getStatusType/getStatusLabel，文案逐字一致） | ☑ |
| A14 | :250-255 | formatPeriodLabel：MONTHLY → `key (月度)`、QUARTERLY → `key (季度)`、否则 key（新版收口一份，三页共用） | ☑ |
| A15 | :300-347 | 生命周期三动作弹窗：启用需勾选确认「我确认要启用此方案」；停用/删除原因必填（「请输入操作原因（必填）」rows 3）；标题/确认文案逐字承接；expectedVersion = record.rootVersion；幂等键每次打开生成一次 | ☑ |
| A16 | :348-372 | confirmLifecycle 提交体：effectiveFromPeriod=getPeriodParams()；enable 附 confirm=true；disable/delete 附 reason=trim；成功「操作成功」+重载列表 | ☑ |
| A17 | :373-390 | 错误分流：STALE_VERSION 警告+关弹窗+重载；FROZEN 错误+关弹窗不重载；IN_USE 错误+关弹窗+重载；PERF_IDEMPOTENCY_PAYLOAD_MISMATCH 警告+关弹窗+重载；其余错误提示、仅 MISSING_RESOURCE 关弹窗+重载（复用 useSchemeLifecycle.ts:186-215 逐分支一致） | ☑ |
| A18 | :391-398 | 编辑弹窗 saved → 关弹窗重载；详情 edit/copy → 关抽屉开编辑弹窗；详情 lifecycle → 复用同一生命周期弹窗 | ☑ |
| A19 | :185-196 | 周期发现经 usePeriodDiscovery（options.discover 注入 discoverPeriods；settings/department-schemes → entryClass=CONFIG，periodDiscoveryEntryClass.ts:27-36）；接口与守卫经 useDepartmentSchemes（api 可注入） | ☑ |

#### B. 详情抽屉（新 components/schemes/DepartmentSchemeDetailDrawer.vue；源旧 DepartmentSchemeDetail.vue）

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| B1 | DepartmentSchemes.vue:143-156 | 抽屉外壳：标题「方案详情」、size 720px、destroy-on-close（新版合并入组件，打开时重置状态再加载，行为等价） | ☑ |
| B2 | DepartmentSchemeDetail.vue:118-133 | 读取契约：GET /schemes/department/{schemeId}，query 携带 periodType/periodKey；viewVersion 非空附 version；失败仅保留通用态「部门方案详情加载失败，请重试」+ 重试（全局拦截器已提示一次） | ☑ |
| B3 | :8-21 | 基本信息 7 项：方案名称/状态/当前版本/根版本/连续月阈值（`N 个月`）/关联部门/生效周期 | ☑ |
| B4 | :23-30 | 版本选择器仅 !readOnlyVersion 时显示：「查看版本：」+ 当前版本 + 历史版本列表；历史版本只读 tag | ☑ |
| B5 | :92-99 | isHistoricalVersion 以 viewVersion !== null 判定（GET ?version=N 响应 version 即 N，与 scheme.version 比较必假阳性——旧注释语义原样保留） | ☑ |
| B6 | :103-114 | availableVersions = activeVersion + currentDraftVersion + lifecycleHistory[].targetVersion 去重后倒序 | ☑ |
| B7 | :33-44 | 等级配置表列：编码 100/等级名称 120/系数 100/语义类别 100（tag：REWARD success、NEUTRAL 默认主题、PENALTY danger；文案 奖励/中性/惩罚）/描述/排序 60 | ☑ |
| B8 | :46-48 | 中性等级提示：「中性等级会重置连续链，但中性系数不必等于 1。」（存在 category=NEUTRAL 时显示） | ☑ |
| B9 | :50-65 | 生命周期历史 timeline：key=sequenceNo、命令中文（创建/更新/启用/停用/删除）与颜色映射、→ vN、生效周期、时间戳 formatDateTime（Asia/Shanghai，失败原样） | ☑ |
| B10 | :67-73 | 操作按钮（canWrite && !isHistoricalVersion）：DRAFT → 编辑/启用（primary plain）/删除草稿（danger）；ENABLED → 停用（danger plain）；任意可写态 → 复制为新方案；事件 edit(schemeId)/copy(schemeId)/lifecycle({action, record})。部门侧无「编辑新版本」按钮（见差异 8） | ☑ |
| B11 | :159-162 | formatDateTime：new Date(utc).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })，try/catch 原样返回 | ☑ |
| B12 | :84-90 | props 形态：schemeId/period/canWrite/readOnlyVersion（旧 view 恒传 readOnlyVersion=null，prop 形态保留，见差异 5） | ☑ |

#### C. 编辑弹窗（新 components/schemes/DepartmentSchemeEditorDialog.vue；源旧 DepartmentSchemeEditor.vue）

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| C1 | DepartmentSchemeEditor.vue:151-155 | 标题三态：复制部门考核系数方案 / 编辑部门考核系数方案 / 新建部门考核系数方案；底部主按钮 isEdit ? 保存 : 创建 | ☑ |
| C2 | :11-22 | 表单：名称（maxlength 100 show-word-limit，required blur「请输入方案名称」）；生效周期（disabled 展示 formatPeriodLabel(period)）；全员生效连续月阈值（el-input-number min 1 precision 0 placeholder 正整数，required change「请输入连续月阈值」）；label-width 160px | ☑ |
| C3 | schemeEditorLayout.js:13/36/57/71/94 | 弹窗宽 1120px；列宽/列头/列顺序冻结值（name 140/code 110/category 120/系数 130/说明 200/排序 130/删除 56；等级名称/编码/类别/系数/说明/排序/空）；使用说明 5 条文案逐字（复用 models/scheme-editor-layout.ts，严禁复制） | ☑ |
| C4 | :32-72 | 等级表行编辑：等级名称/编码（el-input）；类别（下拉 奖励 REWARD/中性 NEUTRAL/惩罚 PENALTY）；系数（el-input placeholder 0~9.9999）；说明（可选）；排序（el-input-number min 1 右侧步进器）；删除列（items.length<=1 禁用） | ☑ |
| C5 | :73 | 「添加等级」按钮（icon plus，占满行宽；旧 type="dashed" 非旧 UI 合法类型渲染为默认按钮，新版默认按钮，见差异 6） | ☑ |
| C6 | :192-195 | 添加等级：sort = 现有最大 sort + 1；新行默认 { code:'', name:'', coefficient:'', category:'NEUTRAL', description:'', sort } | ☑ |
| C7 | :197-203 | 校验时机：仅提交时运行 validateDepartmentSchemeItems(items, threshold)，编辑中不为未完成兄弟空行抛阻断错误；错误经 alert 列表渲染「请修正以下错误」+ 逐条 message | ☑ |
| C8 | :161-191 | 预填：编辑/复制打开时 GET 详情（periodType/periodKey）；复制名 + ' (副本)'；编辑记录 rootVersion；普通读失败由全局拦截器提示一次、弹窗不重复提示 | ☑ |
| C9 | :137-141,166-167,215-216 | 幂等键会话语义：initForm 生成一次会话键，每次提交尝试复用；未知结果重试同键重放（绝不产生重复方案）；关闭后重开才生成新键 | ☑ |
| C10 | :204-227 | 提交载荷：effectiveFromPeriod={periodType,periodKey}；name trim；threshold；items 逐项 code/name trim、coefficient String().trim()、description 空发 null、sort 原样；编辑追加 expectedVersion=rootVersion（PUT 乐观锁零改动）；先 validateSchemeName（旧 validation.js:227-235，复用 performance-shared validation.ts:268-276）再 validateLevels，失败 warning 拦截不发请求 | ☑ |
| C11 | :232-249 | 错误分流：STALE_VERSION → warning「数据已被他人更新，请关闭后重新打开编辑」；未知传输结果 → error「网络中断，保存结果未知；请检查网络后重试」（编辑）/「网络中断，创建结果未知；请检查网络后重试」（创建）并保留会话键；其余 → error(messageOf) + validationDetailsOf(Result.data.details) 逐条入错误列表 | ☑ |
| C12 | :228-231 | 成功：isEdit ? 「保存成功」 : 「创建成功」→ emit saved | ☑ |
| C13 | :228-230 | createDepartmentScheme/create 含 threshold（旧 schemeApi.js:316-326；新 api scheme.ts:245-258 已带，body 由本组件组装） | ☑ |
| C14 | validation.js:159-220 | 等级校验规则复用 performance-shared validation.ts:205-265（阈值正整数、code/name 必填且唯一、系数 0~9.9999 4 位小数、类别枚举），未复制函数体 | ☑ |

#### D. 接口与模型（api 层由地基交付，本组只消费 `@/api/performance-v2-settings`）

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| D1 | schemeApi.js:267-275 | listDepartmentSchemes：GET /performance/appraisal/v2/schemes/department（query periodType/periodKey/status/page/pageSize；普通读）→ api/scheme.ts:216-222 | ☑ |
| D2 | schemeApi.js:288-296 | getDepartmentScheme：GET /schemes/department/{schemeId}（query.version 读不可变历史）→ api/scheme.ts:229-238 | ☑ |
| D3 | schemeApi.js:316-326 | createDepartmentScheme：POST /schemes/department，body 含 threshold + Idempotency-Key 头 + preserveResultError/showError:false → api/scheme.ts:245-258 | ☑ |
| D4 | schemeApi.js:338-348 | updateDepartmentScheme：PUT /schemes/department/{schemeId}，body.expectedVersion=rootVersion → api/scheme.ts:265-279 | ☑ |
| D5 | schemeApi.js:362-372/386-396/412-422 | enable（confirm=true）/disable（reason 非空）/delete（DELETE 携带请求体）→ api/scheme.ts:286-342；本组经 useSchemeLifecycle 注入调用 | ☑ |
| D6 | idempotencyKey.js:10-21 | 幂等键 UUID v4 生成 → api/idempotencyKey.ts（编辑器 import generateIdempotencyKey；生命周期 composable 内置同算法） | ☑ |
| D7 | 后端 PerformanceV2SchemeResource.java:19-57 | 列表/详情行字段 schemeId/name/status/version/rootVersion/activeVersion/currentDraftVersion/threshold/associatedCount/effectiveFromPeriod/levels/lifecycleHistory；前端消费字段名一致 | ☑ |
| D8 | periodDiscoveryMixin.js（605 行） | 周期发现职责由 performance-shared usePeriodDiscovery.ts 承接（options.discover 注入），本组未重复移植 | ☑ |

### ③ 差异汇总（G2）

**D17 授权修复（纯前端缺陷，不改任何业务规则与接口契约）**

1. **切周期不清旧行**（缺陷）：旧 DepartmentSchemes.vue:268 `onPeriodChanged` 仅 `pagination.current = 1; loadSchemes()`，上一周期的行在新请求在途期间继续展示。新版 useDepartmentSchemes.ts 的 handlePeriodChanged 对照旧 PersonalSchemes.vue:330-340 补齐：清 schemes、清 total、清响应周期快照（schemesPeriod）、通知页面关闭详情抽屉（onPeriodSwitchCleanup，对应该处 :338 detailVisible=false）。
2. **listDepartmentSchemes 无迟到响应守卫**（缺陷）：旧 DepartmentSchemes.vue:272-289 的 then/catch 均无 seq/周期校验，慢响应会把上一周期的行写进当前周期。新版对照旧 PersonalSchemes.vue:238-239（listRequestSeq/schemesPeriod 状态）、:345-347（acceptSchemeListResponse 双条件）、:380-403（成功拒收迟到行；失败仅清非本周期的残留行）补齐 acceptListResponse 守卫。
3. **rootVersion 列头中文化**：旧 DepartmentSchemes.vue:95 列头裸英文 `rootVersion`（任务点名的纯前端缺陷）；新版列头「根版本」。详情旧 DepartmentSchemeDetail.vue:14 label `Root Version` 为同类裸英文，一并中文化为「根版本」保持一致。
4. **死代码修正**：旧 DepartmentSchemeEditor.vue:11 的 `ref="form"` 从未被 `$refs` 消费（全文无引用）；Vue 3 script setup 下字符串模板 ref 会覆盖同名 setup 状态（挂载实测崩溃），新版移除该死 ref。
5. **死接线移除**：旧 DepartmentSchemes.vue:151 给详情组件绑定 `@refresh="loadSchemes"`，但旧 DepartmentSchemeDetail.vue 从不 emit('refresh')（仅 edit/copy/lifecycle）；新版移除该监听。
6. **Element Plus 升级适配（行为零改动）**：「当前版本」option 旧 `:value="null"`（EP 的 el-option 不接受 null，dev 校验警告且选中态匹配异常）改为哨兵 0 + computed 模型（0 ⇄ null 互转，语义等价）；`el-button type="text"` → `link`；`size="mini"` → `small`；`i.el-icon-*` 类名图标 → @element-plus/icons-vue 组件（项目既有适配口径，见 performance-shared/components/PerformanceEmptyState.vue:17）；旧 :73「添加等级」按钮 `type="dashed"` 非旧 UI 合法类型（渲染为默认白底按钮），新版按实际渲染效果取默认按钮。
7. **三页同构辅助收口**：formatPeriodLabel（旧 DepartmentSchemes.vue:250-255、DepartmentSchemeDetail.vue:135-140、DepartmentSchemeEditor.vue:252-257 三份重复）与状态映射（旧 :256-261、:141-146）收口为 useDepartmentSchemes.ts 导出的一份，文案逐字一致。
8. **与 G1 的有意差异——无「编辑新版本」按钮**：旧部门页（列表 :108-127、详情 :67-73）仅有编辑当前 DRAFT 的入口，无个人方案新版引入的「编辑新版本」按钮；部门侧按旧行为保持，不新增。
9. **详情抽屉不做迟到响应守卫**：任务只要求列表守卫（差异 2）；详情按 schemeId+周期在每次打开时重置加载（destroy-on-close 等价行为），与旧一致，未新增守卫逻辑。
10. **生命周期弹窗周期辅助行**：共享 SchemeLifecycleDialog.vue:47-48（T-0038 地基交付）的 periodLabel 展示 prop 为任务卡指定新增，部门侧传入选中周期文案；不改任何提交行为（旧弹窗无此行，属共享件统一差异）。

**T-0041 边界项**

11. **模板管理不在本组**：routes.ts:12-13 注明 `/performance/settings/templates`（旧 index.js:316-323）已由 Owner 拍板拆至 T-0041；本组未引入任何 templates 路由与模板写接口（api/templates.ts 仅模板列表，本组未消费）。

**单测自测记录（G2 分节会话实际执行）**

- `pnpm -C D:/hf-project/oa-worktrees/oa-web-T-0038 exec vitest run tests/unit/modules/performance-v2-settings/use-department-schemes.spec.ts`：7/7 通过
- `pnpm -C D:/hf-project/oa-worktrees/oa-web-T-0038 exec vitest run tests/unit/modules/performance-v2-settings/department-scheme-editor-dialog.spec.ts`：9/9 通过
- `pnpm -C D:/hf-project/oa-worktrees/oa-web-T-0038 exec vitest run tests/unit/modules/performance-v2-settings/department-scheme-detail-drawer.spec.ts`：10/10 通过
- 三文件合跑（同上三条命令并列一次执行）：26/26 通过、0 unhandled errors
- `pnpm -C D:/hf-project/oa-worktrees/oa-web-T-0038 exec vue-tsc --noEmit`（verify 的 typecheck 同款工具靶向自查）：全仓 exit=0，本组 4 个源文件 0 类型错误
- `pnpm -C D:/hf-project/oa-worktrees/oa-web-T-0038 exec eslint <本组 4 源文件 + 3 测试文件>`：exit=0、0 errors 0 warnings（含 D18 max-lines/no-restricted-imports 规则实跑）
- 行数门禁自测（与 ESLint max-lines 同口径：跳过空行与注释）：view 400 / 抽屉 314 / 弹窗 384 / composable 176 / 三份 spec 147、213、205，全部 ≤400
- `pnpm exec prettier --check`（8 个新增文件含本分节 .md）：全部通过
- 未跑 `pnpm verify` 与全量 vitest（按任务约定由脚本统一跑）；未连真实后端（D19，全部 mock/注入）

---

## 四、部门考核设置 `/performance/settings/departments`（G3 分节：参与 / 考评人 / 互评三视图）

> 旧文件：`src/views/performance/v2/departments/Departments.vue`（1055 行）、`DepartmentConfigEditor.vue`（408 行）、`MutualRelationMatrix.vue`（134 行）、伴生 `departmentConfigModel.js`（413 行）、`mutualRelationModel.js`（349 行）。
> D22 口径：下表每项均对照过旧源码原文后才打勾；打勾处给旧 `文件:行` 依据。
> **拼装注记**：原分节「错误/未知告警」行因表格内断行受损，拼装会话按旧源码 `DepartmentConfigEditor.vue:19`（`:title="errors.join('；')"`）修复为单行表述，语义未改。

### ① 路由行表格

| 路由路径 | 路由名称 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/departments` | `PerformanceV2Departments` | 旧 `src/router/performance/index.js:272-279` | `src/modules/performance-v2-settings/views/DepartmentsView.vue` | ☑ |
| （同页内三视图 Tab，非路由） | — | `Departments.vue:130-134` | `DepartmentsView.vue` 内 `el-tabs`（participation / evaluators / relations） | ☑ |

路由注册核对：`src/modules/performance-v2-settings/routes.ts:46-53` 已按旧
`index.js:272-279`（path/name/meta.title 逐项一致）注册 `DepartmentsView.vue`；
本组不修改 routes.ts（地基已交付）。

### ② 逐项核对表

#### A. 权限与写能力

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 读权限码 | `Departments.vue:510-514` | `created` 内 `canRead = checkCurrActionAuthed('perf:deptcfg:read')`、`canWrite = checkCurrActionAuthed('perf:deptcfg:save')`；`canRead` 才发起周期发现 | ☑ |
| 写权限码 | `Departments.vue:511-513` | 权限码字符串与旧页逐字符一致：`perf:deptcfg:read` / `perf:deptcfg:save` | ☑ |
| canWriteSelectedPeriod | `Departments.vue:454-459` | `canWrite && !writeBlockedCode && hasValidPeriod && selectedPeriodWritable`（平台授权 + 未被写失败封锁 + 已选合法周期 + 周期域状态 DRAFT/PREFLIGHTED 可写，后端 PERF_PERIOD_FROZEN 兜底） | ☑ |
| writeStateMessage | `Departments.vue:460-464` | `writeBlockedCode` → `writeBlockedMessage \|\| '当前周期只读'`；无保存权限 → `'当前账号没有部门配置保存权限'`；否则 `'当前周期只读'` | ☑ |
| 行编辑可用性 | `Departments.vue:796-801` | `canEditRow = canWriteSelectedPeriod && row.selectable && !unknownCommand`；`canEditEvaluators = canEditRow && row.enabled`；`openEditor` 再二次校验（`Departments.vue:802-804`） | ☑ |
| 权限实现方式差异 | `Departments.vue:342,511-512` | 旧页 `checkCurrActionAuthed` 为逻辑判断（按钮禁用而非移除）；新实现以 `usePermission().hasPermission('perf:deptcfg:read'/'perf:deptcfg:save')` 等价承接，不使用 `v-permission`（指令会移除节点，改变禁用交互，见差异汇总 8） | ☑ |

#### B. 页头 / 周期选择 / 状态块 / 告警带

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 页头 | `Departments.vue:3-24` | 标题"部门考核设置"；副标题 `formatPeriodLabel(selectedPeriod)`（仅 hasValidPeriod 时）；右侧周期选择器（periodReady 且有 items 才渲染） | ☑ |
| formatPeriodLabel | `Departments.vue:519-525` | `label` 优先；MONTHLY → `periodKey + '（月度）'`；QUARTERLY → `periodKey + '（季度）'`；其余原样 periodKey | ☑ |
| 周期选择器 | `Departments.vue:8-23,446-453` | option 的 label/value 均为 `periodType + '\|' + periodKey`；`handlePeriodChange` 拆分后 `applyPeriodFromDiscovery` | ☑ |
| 无读权限态 | `Departments.vue:26-30` | `el-result icon=warning`"无访问权限"，extra 返回按钮 `$router.go(-1)` | ☑ |
| 周期加载态 | `Departments.vue:32` | `v-loading` 文案"加载周期信息..." | ☑ |
| 周期失败态 | `Departments.vue:34-43,516-518` | error 告警 + 重试按钮（`retryDiscovery`） | ☑ |
| 无周期空态 | `Departments.vue:45-47` | `noPeriodsAvailable` → el-empty"当前没有可读取的部门配置周期" | ☑ |
| 未选周期空态 | `Departments.vue:49-51` | `!hasValidPeriod` → el-empty"请选择已发现的考核周期" | ☑ |
| 读权限拒绝告警 | `Departments.vue:54-61` | `readPermissionDenied` →"当前数据范围不允许读取部门配置" | ☑ |
| 加载失败告警 | `Departments.vue:63-72,657-661` | `loadError = messageOf(error)`（权限错误走 readPermissionDenied），重试调 `loadPageData` | ☑ |
| 树失败 fail-closed | `Departments.vue:74-87,610-618,629-636` | `getOrganizationTree` 失败 → `treeError='组织架构加载失败，请重试'`（通用文案，不重复后端 message）；`departments=[]` 整体替换为告警+重试，绝不把空树当合法目录 | ☑ |
| 页面加载态 | `Departments.vue:89` | `v-loading` 文案"加载部门配置..." | ☑ |
| 写只读提示 | `Departments.vue:100-107` | `!canWriteSelectedPeriod` → info 告警 `writeStateMessage` | ☑ |
| 未知组织告警 | `Departments.vue:108-115,494-496` | `unknownDirectoryCount`（基于 `departments` 全量，非筛选后）→ warning"N 个组织的详情无法验证，相关操作已禁用" | ☑ |
| 方案加载失败告警 | `Departments.vue:116-123,603-608` | warning"部门方案加载失败；参与状态可查看，方案相关保存已禁用"；置 `schemes=[]` | ☑ |
| 空目录空态 | `Departments.vue:125-127` | el-empty"当前组织范围没有可显示的部门" | ☑ |

#### C. 汇总带 / 筛选栏 / 三 Tab

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 汇总带 | `Departments.vue:92-98,486-493` | 可见组织/参与/未配置/层级冲突四项 + 刷新按钮（`loadPageData`）；conflicts>0 加 warning 高亮；全部基于 `displayDepartments` | ☑ |
| 筛选栏 | `Departments.vue:159-174,472-485` | keyword（trim+小写）匹配 `orgName`、`orgCode`；state 四选项：参与 enabled / 未配置 !persisted / 层级冲突 conflictOrgIds>0 / 不可配置 !selectable；clearable | ☑ |
| 三 Tab | `Departments.vue:130-134,411` | participation"参与配置" / evaluators"未来考评人" / relations"互评关系"，默认 participation | ☑ |
| 互评懒加载 | `Departments.vue:532-536,442` | `handleTabChange` 首次切 relations 且 `!relationLoaded` 才 `loadMutualRelations` | ☑ |

#### D. 参与配置表

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列结构 | `Departments.vue:176-184` | `row-key="orgId"`、border、stripe、empty-text"没有匹配的组织" | ☑ |
| 组织列 | `Departments.vue:185-192` | 深度缩进 `Math.min(depth,5)*16px`；orgName + orgCode | ☑ |
| 参与状态列 | `Departments.vue:193-199` | enabled → success"参与"；!enabled 且 persisted → info"不参与"；否则"未配置" | ☑ |
| 部门方案列 | `Departments.vue:200-205,785-790` | schemeId 非 null/undefined → `schemeName(schemeId)`（`schemeNameForVersion` 按 enabledVersionId 匹配，fallback `'方案 ' + schemeId`）；否则 muted"未选择" | ☑ |
| 考评人列 | `Departments.vue:206-211,791-795` | `evaluatorSummary`：≤2 人全列"Env、…"；>2 人前 2 名 + `" 等 N 人"`；空 →"未配置" | ☑ |
| 根版本列 | `Departments.vue:212-214` | `persisted ? configRoot.version : '0'` | ☑ |
| 关系完整度列 | `Departments.vue:215-221` | relationComplete → success"完整"，否则 warning"待完善" | ☑ |
| 检查列 | `Departments.vue:222-230` | conflictOrgNames 有值 → danger"冲突：A、B"；!selectable → warning(directoryReason)；否则 muted"通过" | ☑ |
| 操作列 | `Departments.vue:231-240,796-797` | "配置"按钮，`:disabled="!canEditRow(row)"`，点击 `openEditor(row,'participation')` | ☑ |

#### E. 未来考评人表

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 组织列 | `Departments.vue:252-259` | 同深度缩进；`!enabled` 加 mini tag"未参与" | ☑ |
| 考评人列 | `Departments.vue:260-269` | tag 列表按序 `N. 姓名（fallback '员工 ' + staffId）`；空 →"未配置" | ☑ |
| 根版本列 | `Departments.vue:270-272` | 同参与表口径 | ☑ |
| 状态列 | `Departments.vue:273-279` | enabled 且有考评人 → success"已配置"；enabled → warning"待配置"；否则 info"不可编辑" | ☑ |
| 操作列 | `Departments.vue:280-289,799-801` | "配置考评人"按钮 `:disabled="!canEditEvaluators(row)"`，`openEditor(row,'evaluators')` | ☑ |

#### F. 部门配置编辑器弹窗（DepartmentConfigEditor）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 弹窗标题 | `DepartmentConfigEditor.vue:240-242` | evaluators →"配置未来考评人"，否则"配置部门参与" | ☑ |
| heading | `DepartmentConfigEditor.vue:10-16` | orgName + orgCode + info tag"根版本 {{ row.expectedVersion }}" | ☑ |
| 错误/未知告警 | `DepartmentConfigEditor.vue:18-33` | errors 逐条以"；"拼接（旧 `errors.join('；')`，DepartmentConfigEditor.vue:19）为 error 告警；unknownResult → warning"保存结果未知，请保持当前内容不变" | ☑ |
| 参与表单 | `DepartmentConfigEditor.vue:36-69` | 参与状态 switch（参与/不参与）；部门系数方案 select（required=draft.enabled，error 文案"请重新选择当前周期可用的部门方案"；`!draft.enabled` 禁用） | ☑ |
| 方案选项 | `DepartmentConfigEditor.vue:243-250,57-66` | `mapDepartmentSchemeOptions`：value=enabledVersionId（提交词表），root schemeId 仅作 key；不可用行 disabled + label+"（本期尚未启用）" + 哨兵值防 null 命中；数据异常 → 0 选项 | ☑ |
| 考评人列表 | `DepartmentConfigEditor.vue:71-119` | required=（evaluators 模式 \|\| draft.enabled）；error"请检查标记的考评人并重新选择"；行 = 序号 + 姓名 + orgName/stationName + 上移/下移/移除（首尾禁用对应方向，danger 移除按钮）；受影响行高亮 `affected-evaluator`（`isAffectedEvaluator` 按 fieldErrors.evaluatorIds） | ☑ |
| 候选人区显隐 | `DepartmentConfigEditor.vue:121,257-259` | `evaluatorEditingEnabled = !formDisabled && (mode==='evaluators' \|\| draft.enabled)` | ☑ |
| 候选人搜索/分页 | `DepartmentConfigEditor.vue:122-172,232,296-316` | staffName 搜索回第一页；`listStaffCandidates`；pageSize=8；错误文案"员工目录加载失败，请重试"；分页 total, prev, pager, next | ☑ |
| 候选人添加 | `DepartmentConfigEditor.vue:317-332` | `isSelected`（String 相等）已选禁用；push `{staffId,name:staffName \|\| name,orgName,stationName,sortNo}` | ☑ |
| 排序维护 | `DepartmentConfigEditor.vue:333-348` | removeEvaluator 后 `renumber`（sortNo=index+1）；moveEvaluator 边界保护 | ☑ |
| 初始化 | `DepartmentConfigEditor.vue:261-288` | visible→true 时 initialize：`initialDraft \|\| row`（stale 后重编辑回填 seedDraft）；`schemeId===undefined→null`；evaluators→copyEvaluators；候选分页复位；evaluators 模式或 enabled 即预加载候选人 | ☑ |
| draft 深度上报 | `DepartmentConfigEditor.vue:265-273` | draft 深度 watch → emit `draft-change`（copyDraft 副本）；`draft.enabled→true` 且候选为空时懒加载候选 | ☑ |
| 表单禁用 | `DepartmentConfigEditor.vue:251-256` | `formDisabled = saving \|\| unknownResult \|\| !canWrite`；`canDismiss = !saving && !unknownResult`（esc/close 同源） | ☑ |
| footer 两态 | `DepartmentConfigEditor.vue:176-185` | unknownResult →"放弃并刷新"(emit refresh-unknown) /"重试原请求"(emit retry-unknown)；普通 →"取消" /"保存"（`:disabled="!canWrite"`，loading=saving） | ☑ |
| 弹窗宽度 | `DepartmentConfigEditor.vue:405-408` | `max-width 860px`、body 内滚动；新实现 `width` 由全局样式承接（模型值 API 见差异汇总 9） | ☑ |

#### G. 互评关系矩阵（MutualRelationMatrix）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 四态结构 | `MutualRelationMatrix.vue:3-9` | loading（"加载互评关系..."）/ loadError+重试 / permissionDenied（"您没有查看互评关系的权限"）/ 正常 | ☑ |
| 完整度带 | `MutualRelationMatrix.vue:11-18,68` | 参与部门数 / 完整度（完整\|待完善）/ 缺少入向数 / 缺少出向数 / 关系版本，warning 高亮规则 + 刷新按钮；`computeCompletenessSummary` | ☑ |
| 只读/首建提示 | `MutualRelationMatrix.vue:19-20` | `!canWrite` → info(readOnlyMessage)；isFirstCreate → info"尚未创建互评关系，当前为首次创建状态（版本 0）" | ☑ |
| 校验告警 | `MutualRelationMatrix.vue:21-22,92-96` | warnings 黄 / errors 红，逐条展示（`validateRelationMatrix` 实时跑） | ☑ |
| 空参与空态 | `MutualRelationMatrix.vue:23` | el-empty"当前周期没有参与部门，无法配置互评关系" | ☑ |
| 矩阵表 | `MutualRelationMatrix.vue:24-29` | 表头"评价方 ＼ 被评方"+ 参与方（>8 字截断+"..."，title 全名）；对角线"—"禁选；checkbox `:disabled="!canWrite \|\| saving"`；`toggleRelation` 跳过对角 | ☑ |
| 编辑矩阵初始化 | `MutualRelationMatrix.vue:76-85` | watch relations(immediate)+participants → `buildRelationMatrix` 后逐行 copy | ☑ |
| 保存条 | `MutualRelationMatrix.vue:30-33,98-102` | `canWrite && participants>0` 才显示；按钮 `:disabled="saving \|\| Boolean(unknownCommand)"`；校验失败更新 errors 不提交；提示"保存将提交完整的关系矩阵（N 条关系）"（relationCount 双循环计数） | ☑ |
| stale 弹窗 | `MutualRelationMatrix.vue:35-39,103-104` | "互评关系已被更新"；warning"已加载服务器最新互评关系；原请求没有被自动重发"；dl 显示提交时/当前版本；"基于最新版本重新编辑"→关弹窗+emit retry；`showStaleDialog(previousVersion,currentVersion)` 经模板 ref 暴露 | ☑ |
| unknown 弹窗 | `MutualRelationMatrix.vue:40-43,74` | "保存结果未知"；"重试原请求"(retry-unknown) /"权威刷新"(refresh-unknown)，均 loading=saving；不可 esc/modal 关闭 | ☑ |

#### H. 主视图数据流（loadPageData / 方案分页 / 写命令）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 三路并发 | `Departments.vue:594-662` | `getDepartmentConfig(period)` + `getOrganizationTree()` + `loadAvailableSchemes()` 并发；无有效周期直接 resolve | ☑ |
| 方案分页 | `Departments.vue:569-593` | `listDepartmentSchemes({...getPeriodParams(), status:'ENABLED', page, pageSize:100})`；`data.items` 非数组 → throw"部门方案响应无效"；`mapDepartmentSchemeOptions(items).ok===false` → throw"部门方案响应缺少已启用版本标识"；`hasNext===true && page<100` 才翻页（100 页上限） | ☑ |
| 方案失败降级 | `Departments.vue:603-608` | catch → `schemeLoadError='部门方案加载失败'`、schemes=[]（不阻断主流程） | ☑ |
| N+1 组织详情 | `Departments.vue:639-645` | 树成功后逐 org `getOrganizationDetail`，单点失败 → detail:null（directoryUnknown），N+1 保持契约原样（登记候选问题 2） | ☑ |
| 配置行解析 | `Departments.vue:637,100-122` | `parseDepartmentConfigResult`：data 必须为数组；period 回显出现必须与所选周期一致（fail closed）；逐行 assertConfigItem（orgId/configRoot.id 非空、configRoot.version 为非负整数） | ☑ |
| 行合并 | `Departments.vue:637-656,125-166` | `mergeDepartmentDirectory(tree, detailByOrgId, configItems)`：目录身份/拓扑 + v2 配置态按 orgId 合并；重复 orgId throw；每行含 directoryKnown/active/temporary/selectable/directoryReason/persisted/configRoot/expectedVersion/enabled/schemeId/evaluators/hierarchyComplete/relationComplete | ☑ |
| 仅重载配置 | `Departments.vue:774-784` | `reloadConfigOnly`：复用已缓存的 organizationTree/detailByOrgId 重 merge（不重拉树/详情） | ☑ |
| 编辑草稿 override | `Departments.vue:465-471,183-221` | `displayDepartments = markHierarchyConflicts(departments, override)`；override 仅在编辑器打开且 mode=participation 时生效：`{orgId, enabled: draft.enabled===true}` | ☑ |
| openEditor | `Departments.vue:802-813` | row/mode/seedDraft 入态；清 editorDraft/editorErrors/editorFieldErrors/unknownCommand；置 editorVisible | ☑ |
| closeEditor | `Departments.vue:814-822` | 全清含 editorSaving | ☑ |
| draft-change | `Departments.vue:823-829` | 记录 editorDraft；无 unknownCommand 时清空错误（unknown 期间保留错误展示） | ☑ |
| 提交校验（参与） | `Departments.vue:834-842,311-341` | `validateParticipationDraft(row, draft, departments, departmentSchemeSelectableValues(schemes))`：白名单=enabledVersionId；enabled 时校验 selectable/方案必选/白名单命中/≥1 考评人/不重复/层级冲突预演（override enabled=true） | ☑ |
| 提交校验（考评人） | `Departments.vue:843-849,343-351` | `validateEvaluatorDraft`：仅参与部门可配置 / ≥1 考评人 / 不重复 | ☑ |
| 方案不可用拒存 | `Departments.vue:850-853` | 参与模式且 draft.enabled 且 schemeLoadError → errors=["部门方案不可用，无法保存参与配置"] | ☑ |
| 命令构造 | `Departments.vue:855-864,353-381` | `buildParticipationBody`（停用时回显行上原 schemeId/evaluators；schemeId ''→null；expectedVersion=configRoot.version\|0）/ `buildEvaluatorsBody`；`createLogicalCommand(mode, orgId, body, generateIdempotencyKey())`（body 深拷贝快照） | ☑ |
| 写执行 | `Departments.vue:866-892` | participation → `saveDepartmentParticipation(orgId, body, idempotencyKey)`；evaluators → `saveDepartmentEvaluators`；editorSaving 置位/复位 | ☑ |
| 成功权威回填 | `Departments.vue:875-887,893-912` | `applyAuthoritativeItem(envelope.data)`：item.orgId 必填否则 throw；替换/追加 configItems 后重 merge；成功关编辑器 + "部门配置已保存"；apply 抛错 → editorSaving=false + unknownCommand=command + "保存已返回，但响应无法确认；只能重试原请求或刷新" | ☑ |
| 写失败分流 | `Departments.vue:913-940,384-412` | unknown → unknownCommand=command + ["网络中断，保存结果未知"]（同键重试保留）；stale → beginStaleReview；frozen → writeBlockedCode=reasonOf + writeBlockedMessage=messageOf + closeEditor + warning；permission → writeBlockedCode=reasonOf\|\|'PERF_FORBIDDEN' + closeEditor + error"当前账号没有此部门配置的保存权限"；其余 → `mapDepartmentValidationError`（PERF_TEMP_ORG_FORBIDDEN/PERF_PARENT_CHILD_CONFLICT→organization；PERF_SCHEME_REQUIRED/PERF_SCHEME_NOT_FOUND/PERF_PERIOD_CONFLICT→scheme；PERF_EVALUATOR_REQUIRED/PERF_DUPLICATE_EVALUATOR/PERF_EVALUATOR_PERMISSION_INVALID/PERF_STAFF_NOT_FOUND→evaluators；details 按 `evaluators?[n]` 定位 evaluatorIds）+ errors=[messageOf] | ☑ |
| unknown 重试 | `Departments.vue:941-944` | `retryUnknownCommand`：同 command（同幂等键）原样重放，attemptedDraft=当前 editorDraft | ☑ |
| unknown 权威刷新 | `Departments.vue:945-963` | `refreshAfterUnknown`：saving/pageLoading 置位 → reloadConfigOnly；成功 → 清 unknownCommand + closeEditor，返回 true；失败 → loadError + errors=["刷新失败，保存结果仍未知；原请求已保留，可继续重试或刷新"] | ☑ |
| stale 复核 | `Departments.vue:964-993` | `beginStaleReview`：关编辑器 → reloadConfigOnly → 找 latest 行 → staleReview={orgId,orgName(latest\|原行),mode,draft,previousVersion=command.body.expectedVersion,currentVersion=latest.expectedVersion\|'-',latestRow}；reload 失败 → loadError；`reviewLatestAfterStale` → openEditor(row, mode, review.draft)（seedDraft 回填） | ☑ |
| stale 弹窗文案 | `Departments.vue:314-336,497-508` | "配置已被更新"；warning"已加载服务器最新配置；原请求没有被自动重发"；dl：组织/提交时版本/当前版本/原修改（staleDraftSummary：evaluators 模式列名单 fallback"未选择考评人"；参与模式"参与\|不参与；方案 X；考评人 N 人"） | ☑ |

#### I. 互评关系数据流

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 加载 | `Departments.vue:663-684,40-78` | `getMutualRelations(period)` → `parseMutualRelationEnvelope`（version 必须非负整数；period 回显一致 fail-closed；items 的 evaluatingOrgId/evaluatedOrgId 映射 source/target）；participants 用 departments 名册富化（fallback `'部门 ' + orgId`）；relationRoot===null → isFirstCreate | ☑ |
| 权限/错误态 | `Departments.vue:679-683` | isPermissionError → relationPermissionDenied；否则 relationLoadError=messageOf | ☑ |
| 保存命令 | `Departments.vue:698-707,255-284` | `buildMutualRelationBody(period, participants, matrix, relationVersion)`（全量有序对、evaluating/evaluated 命名、expectedVersion 非负整数化）+ `createRelationCommand(body, generateIdempotencyKey())`（每次逻辑动作新键，深拷贝） | ☑ |
| 保存执行 | `Departments.vue:708-727,716-718` | `saveMutualRelations(command.body, command.idempotencyKey)`；成功解析后回填 participants/relations/completeness/isFirstCreate=false/relationUnknownCommand=null + "互评关系已保存"；**版本回填口径**：`relationRoot.version` 为整数用之，否则 `当前版本 + 1`（`nextRelationVersionAfterSave` 纯函数） | ☑ |
| 保存失败分流 | `Departments.vue:728-756` | unknown → relationUnknownCommand=command；stale → `loadMutualRelations()` 成功后经模板 ref `showStaleDialog(command.body.expectedVersion, relationVersion)`；frozen → writeBlocked + warning(messageOf)；permission → writeBlockedCode=reasonOf\|\|'PERF_FORBIDDEN' + error"当前账号没有互评关系的保存权限"；其余 → error(messageOf) | ☑ |
| unknown 重试/刷新 | `Departments.vue:757-773` | retry → 同 command 重放；refresh → relationSaving 置位 + loadMutualRelations，成功清 relationUnknownCommand 返回 true，失败返回 false | ☑ |
| 周期切换整体重置 | `Departments.vue:537-568` | beforePeriodChange：unknownCommand \|\| relationUnknownCommand → warning"保存结果仍未知，请先重试原请求或完成权威刷新" + 拒绝；onPeriodChanged：同判定 + warning"保存结果仍未知，不能切换考核周期"（防御性二道，见差异汇总 3）→ closeEditor + 清 writeBlocked + 重置 filters + resetRelationState + loadPageData | ☑ |
| resetRelationState | `Departments.vue:556-568` | 互评 11 个状态字段全量复位（含 relationLoaded=false → 下次进 Tab 重新懒加载） | ☑ |
| canWrite（矩阵） | `Departments.vue:147` | 传给矩阵的是 `canWriteSelectedPeriod && !relationUnknownCommand`；readOnlyMessage=writeStateMessage | ☑ |

#### J. 接口与参数契约（零改动清单）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 周期发现 | `Departments.vue:341,513`（mixin 内 discoverPeriods） | `usePeriodDiscovery({ discover: discoverPeriods, ... })` 注入 `@/api/performance-v2-settings` 的 discoverPeriods | ☑ |
| GET /departments/config | `Departments.vue:621,776` | `getDepartmentConfig(selectedPeriod)`；periodType/periodKey 显式查询，缺省 null 占位 | ☑ |
| PUT /departments/{orgId}/participation | `Departments.vue:872` | `saveDepartmentParticipation(orgId, body, idempotencyKey)`；orgId encodeURIComponent；body={period,enabled,schemeId,evaluators,expectedVersion} | ☑ |
| PUT /departments/{orgId}/evaluators | `Departments.vue:873` | `saveDepartmentEvaluators(orgId, body, idempotencyKey)`；body={period,evaluatorIds,expectedVersion} | ☑ |
| GET /sm/org/tree | `Departments.vue:615` | `getOrganizationTree()` 空对象 query | ☑ |
| GET /sm/org/info | `Departments.vue:640` | `getOrganizationDetail(orgId)` params={orgId} | ☑ |
| GET /staff/base/page | `DepartmentConfigEditor.vue:300` | `listStaffCandidates({pageNo,pageSize:8,staffName})`；state:1/deleteMark:0/valid:0/hasUser:true 由 api 层固定注入（`directory.ts:45-57` 对照旧 directoryApi.js:21-34） | ☑ |
| GET /schemes/department | `Departments.vue:578` | `listDepartmentSchemes({...period,status:'ENABLED',page,pageSize:100})` | ☑ |
| GET /mutual-relations | `Departments.vue:670` | `getMutualRelations(selectedPeriod)` | ☑ |
| PUT /mutual-relations | `Departments.vue:711` | `saveMutualRelations(body, idempotencyKey)`；body={period,relations,expectedVersion} | ☑ |
| 幂等键 | `Departments.vue:359,705,862` | `generateIdempotencyKey()`：每次逻辑命令一个键；unknown 重放复用同一 command 的键；参与/考评人/互评三条写路径口径一致 | ☑ |
| 乐观锁版本语义 | `Departments.vue:362,370,703,978,267` | 参与/考评人 expectedVersion=行 configRoot.version（未持久化 0）；互评 expectedVersion=关系根 version（首建 0）；互评绝不使用 configRoot.version（mutualRelationModel.js:8-9）；stale 弹窗"提交时版本"=command.body.expectedVersion、"当前版本"=最新权威 | ☑ |

#### K. 纯逻辑 import（严禁复制函数体）

| 项 | 新位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 目录/合并/冲突 | `models/department-config-tree.ts` | flattenOrganizationTree / getDirectoryEligibility / parseDepartmentConfigResult / mergeDepartmentDirectory / markHierarchyConflicts / getExpectedVersion / evaluatorIds / mapDepartmentSchemeOptions / schemeNameForVersion / DELIVERED_DEPARTMENT_VIEWS | ☑ |
| 校验/命令/错误映射 | `models/department-config-validate.ts` | departmentSchemeSelectableValues / validateParticipationDraft / validateEvaluatorDraft / buildParticipationBody / buildEvaluatorsBody / createLogicalCommand / mapDepartmentValidationError / DepartmentFieldErrors / LogicalCommand | ☑ |
| 互评模型 | `models/mutual-relation-model.ts` | parseMutualRelationEnvelope / buildRelationMatrix / validateRelationMatrix / buildMutualRelationBody / createRelationCommand / computeCompletenessSummary / nextRelationVersionAfterSave | ☑ |
| 错误谓词 | `performance-shared`（resultReasons） | messageOf / reasonOf / isFrozenError / isPermissionError / isStaleVersionError / isUnknownResultError（旧 `Departments.vue:344-350` import 面） | ☑ |
| 周期发现 | `performance-shared`（usePeriodDiscovery） | loadDiscoveredPeriods / applyPeriodFromDiscovery / getPeriodParams / periodReady / hasValidPeriod / noPeriodsAvailable / selectedPeriodWritable / selectedPeriodItem（旧 mixin 职责承接，`options.discover` 注入） | ☑ |

### ③ 差异汇总（G3；D17 修复项 / 边界项 / 保留说明）

| # | 类别 | 差异 | 依据 |
|---|---|---|---|
| 1 | 死字段不迁移（D17） | 旧 `data.periodWriteCapability: 'PERF_DEPARTMENT_CONFIG_WRITE'`（`Departments.vue:396`）全文无任何读取点，属死数据，新实现不迁移 | 任务卡关键行为明确"死字段 periodWriteCapability（396）不迁移（登记）"；已登记候选问题 1 |
| 2 | 候选问题（不改行为） | 旧 `loadPageData` 对每个组织逐一 `getOrganizationDetail`（`Departments.vue:639-645`）形成 N+1 请求；契约原样保留（单点失败→detail:null），仅登记候选问题，由 Owner 裁定是否批量接口化 | 任务卡关键行为"N+1 保持契约原样并登记候选问题" |
| 3 | 防御性二道检查保留 | 旧 `onPeriodChanged`（`Departments.vue:545-548`）的 unknownCommand 拦截分支在 `beforePeriodChange`（`Departments.vue:538-542`）已拦截后理论不可达（旧 mixin `_commitPeriodSelection` 先 commit 后调 `onPeriodChanged` 且不消费返回值，`periodDiscoveryMixin.js:466-470`），非死代码而是第二道防线，新实现保守保留两道 | 行为零改动原则；新共享层 `usePeriodDiscovery.ts:215,233` 同构 |
| 4 | 弹窗 API 形态差异 | 旧 `:visible.sync`（Vue2）→ 新 `:model-value` + `@update:model-value`（Element Plus/Vue3）；关闭入口（esc/modal/close 按钮）可用性按旧 `canDismiss = !saving && !unknownResult`（`DepartmentConfigEditor.vue:254-256`）逐项承接 | 框架差异，行为等价 |
| 5 | 样式令牌映射 | 旧 scoped 样式硬编码色全部映射设计令牌：#303133→`--text`、#909399→`--perf-neutral-text`、#606266→`--perf-muted-title`、#e4e7ed/#ebeef5→`--line`、#dcdfe6→`--form-table-border`、#f8f9fb/#f5f7fa→`--bg`、#e6a23c→`--perf-warning-hint`、#f56c6c→`--red`、#fef0f0→`--red-light-9`、#c0c4cc→`--perf-empty-icon`（`src/styles/tokens.scss:10-46,205-213`）；间距/布局值原样保留 | D18 机器门禁（check:colors）；语义近似映射，明度一致 |
| 6 | 权限判定入口 | 旧 `checkCurrActionAuthed`（`@/interceptor`）→ 新 `usePermission().hasPermission`（`src/core/permission/index.ts:166-172`，同为大小写不敏感全等匹配）；权限码逐字符一致，禁用式交互不变 | 硬规范"权限统一 usePermission()"；不适用 v-permission（移除节点会改变旧页"禁用"交互） |
| 7 | T-0041 边界 | 本组不含 `/performance/settings/templates` 路由与模板编辑器（Owner 已拍板拆至 T-0041，`routes.ts:12-14` 注释）；本组亦不触碰 employee 配置页 | 任务卡与 routes.ts 注释 |
| 8 | 周期发现注入形态 | 旧页面经 `periodDiscoveryMixin` 隐式获得 `discoverPeriods`；新实现按共享层约定显式注入 `discover: discoverPeriods` + `route` + `beforePeriodChange` + `onPeriodChanged` + `unknownCommand` 函数（`usePeriodDiscovery.ts:57-71`） | 共享层 JSDoc"接口适配（行为等价）" |
| 9 | 矩阵 stale"重新编辑"语义 | 旧矩阵 stale 弹窗按钮"基于最新版本重新编辑"实际执行 `emit('retry')` → 重载权威关系并按 participants/relations watch 重建编辑矩阵（`MutualRelationMatrix.vue:104,76-85`），未保存勾选不保留；文案与行为保持旧样原样承接，不改 | 红线"不擅改业务规则" |
| 10 | 深度缩进/截断等展示常量 | `Math.min(depth,5)*16px` 缩进（`Departments.vue:187,254`）、矩阵名 >8 字截断（`MutualRelationMatrix.vue:97`）、汇总带/完整度带 grid 布局数值均原样保留 | 视觉一致性 |
| 11 | 编辑器弹窗宽度样式 | 旧非 scoped 全局样式 `.department-config-editor{max-width:860px}`（`DepartmentConfigEditor.vue:405-408`）→ 新组件以 `width="min(860px, calc(100% - 32px))"` + scoped `:deep(.el-dialog__body)` 等价声明，不再污染全局 | 单文件组件封装，行为等价 |
| 12 | 周期发现信封适配 | api 层 `discoverPeriods` 剥壳返回 data 本体（`src/core/http/instance.ts:222-232`），共享层 `parsePeriodDiscovery` 按信封取 `.data`（`performance-shared/periodDiscovery.ts:252-256`）；`useDepartments` 注入 `discover` 时以 `asEnvelope` 包回信封（`useDepartmentEditor.ts` 导出）。行为与旧信封链路等价，未改共享层与 api 层 | 链路适配胶水；横切错位已登记候选问题 3 |
| 13 | 失败 rejection 形状适配 | 新 http 层业务失败 reject `BusinessError`（原始 Result 挂 `.raw`，`src/core/http/types.ts:35-45`），旧链路 reject 的就是原始 Result 本体（旧 `http.js:79,104-105`）；共享层 `reasonOf` 等谓词按旧约定读 `rejection.data`（`performance-shared/resultReasons.ts:53-60`）。本模块以 `preservedResultOf()`（`useDepartmentEditor.ts`，鸭子判定还原 `.raw`）统一还原后再喂谓词；网络级失败（raw=原始 axios error，code 为字符串）仍判未知结果，保持同键重放保护 | 链路适配胶水；横切错位已登记候选问题 3 |
| 14 | 读响应剥壳适配 | api 层 `getDepartmentConfig`/`getMutualRelations` 成功时返回 Result.data 本体；解析器 `parseDepartmentConfigResult`/`parseMutualRelationEnvelope` 契约期望信封。调用处以 `asEnvelope` 包回（`useDepartments.ts`/`useDepartmentRelations.ts`）；保存成功响应的权威行直接消费剥壳结果（旧 `:875 envelope.data`） | 链路适配胶水；横切错位已登记候选问题 3 |
| 15 | Vue3 响应式深代理 | staleReview/editorSeedDraft 等经 `ref()` 赋值后为深响应式 proxy，读取内容与旧 Vue2 data 一致但引用不同（旧 stale 复核直接传引用）；草稿内容/回填/重编级行为逐项一致，仅对象身份为 proxy | 框架差异，行为等价 |
| 16 | Element Plus 尺寸 API | 旧 `size="mini"`（Vue2 EP）在新 EP 已无 mini 档，统一 `size="small"`；`:visible.sync` → `:model-value`/`v-model:visible`、`slot="footer"` → `#footer`、`@keyup.enter.native` → `@keyup.enter` | 框架差异，交互等价 |
| 17 | 互评保存体类型口径 | api 类型 `MutualRelationsSaveBody.relations` 注释为 `{sourceOrgId,targetOrgId}`（`types-config.ts:207-218`，沿旧 mutualRelationApi.js JSDoc :52-58 的内部命名笔误口径），实际线上字段为 `{evaluatingOrgId,evaluatedOrgId}`（旧 mutualRelationModel.js:255-269 构造与旧 JSDoc :246-248"never the internal matrix naming"明确）；页面以 `as unknown as` cast 承接 model 产出，不改类型文件 | 类型文档口径问题，登记候选问题 4 |
| 18 | 拆分落点 | 为守 ≤400 行门禁，提交管道自 useDepartments 拆出 `useDepartmentEditor.ts`，互评域拆出 `useDepartmentRelations.ts`，三路并发装载拆出 `useDepartmentDataLoader.ts`；编辑器候选人区拆出 `EvaluatorCandidatePicker.vue`（初始化无条件刷新第一页 = 旧 :287，enable watch 懒加载 = 旧 :271-273，添加候选经 emit 中转 = 旧 :322-331 行为等价）；矩阵 stale/unknown 双弹窗拆出 `RelationStaleDialogs.vue`（文案零改动）；视图经 `reactive(useDepartments(...))` 直接引用返回面（不散包解构，响应性与可写性与解构等价） | 任务卡"可拆"授权 + D18 门禁 |

---

## 五、员工考核设置列表 `/performance/settings/employees`（G4 分节：批量配置）

> 主对照文件：`src/views/performance/v2/employees/EmployeeConfigs.vue`（1049 行，下称"旧页面"）。
> 新交付：`views/EmployeeConfigsView.vue`、`components/employees/BatchConfigDialog.vue`、`composables/useEmployeeConfigs.ts`（均在 `src/modules/performance-v2-settings/` 下）。

### 一、路由行

| 路由路径 | 名称 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| /performance/settings/employees | EmployeeConfigsV2 | frontend/src/router/performance/index.js:279-287（label "员工考核设置"） | src/modules/performance-v2-settings/views/EmployeeConfigsView.vue（routes.ts:48-54 已注册） | ✅ |
| /performance/settings/employees/:staffId | EmployeeConfigEditorV2 | frontend/src/router/performance/index.js:288-296 | 编辑器归 G5，本组仅负责跳转目标（path/query 契约见二-34） | ✅（跳转侧） |

### 二、逐项核对表

#### 页面骨架与状态分支

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 页头标题与副标题 | EmployeeConfigs.vue:3-8,465-467,497-502 | 标题"员工考核设置"；副标题优先 `configServiceHint`（performance-shared `formatConfigServiceHint(selectedPeriod)`），否则有合法周期时 `formatPeriodLabel`（本地函数："月度/季度 + ' ' + periodKey"，非 MONTHLY 一律"季度"，与共享层 `formatHandlingPeriodLabel` 语义不同故本地承接） | ✅ |
| 权限拒绝态 | :28-32 | `!canRead` → el-result icon=warning "无访问权限"/"您没有查看员工考核设置的权限" + "返回"按钮（`router.go(-1)`） | ✅ |
| 周期加载态 | :35 | `periodDiscovery.loading` → v-loading "加载周期信息..." | ✅ |
| 周期错误态 | :38-47,526-528 | `periodDiscovery.error` → el-alert type=error + "重试"（重跑 loadDiscoveredPeriods，失败静默） | ✅ |
| 无可用周期 | :50-52 | `noPeriodsAvailable` → el-empty "当前没有可读取的员工配置周期" | ✅ |
| 未选合法周期 | :55-57 | `!hasValidPeriod` → el-empty "请选择已发现的考核周期" | ✅ |
| 周期选择器 | :9-24,449-457,504-516 | `periodReady && periodDiscovery.items.length` 才渲染；选项 label=formatPeriodLabel，value=`periodType\|periodKey`；change 后在发现项中查找并 `applyPeriodFromDiscovery` | ✅ |
| 首次加载入口 | :486-494 | created 中仅 `canRead` 才 `loadDiscoveredPeriods()`（catch 静默，错误由 mixin 态承载） | ✅ |
| 状态分支顺序 | :28-60,60-87 | !canRead → 周期 loading → 周期 error → 无周期 → !hasValidPeriod → 主内容；主内容内：readPermissionDenied → loadError → listLoading → main（链式互斥） | ✅ |

#### 权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 读权限 | :487 | `canRead = checkCurrActionAuthed('perf:empcfg:read')` → 新 `usePermission().hasPermission('perf:empcfg:read')`，权限码逐字一致 | ✅ |
| 写权限 | :488 | `canWrite = checkCurrActionAuthed('perf:empcfg:save')` → `hasPermission('perf:empcfg:save')` | ✅ |
| 写入口闸门 | :458-464 | `canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable`（平台授权 + 已选发现周期 + 周期域事实 configWritable） | ✅ |
| 只读提示 | :128-135 | 主内容内 `!canWrite` → el-alert info "当前为只读模式，您没有员工配置写入权限"（与周期可写无关，独立提示） | ✅ |

#### 列表加载与分页

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| loadList 参数 | :546-567 | `periodType/periodKey/page/pageSize` 必带；`status`、`staffName`（=staffKeyword）仅非空时附加；`!hasValidPeriod` 时不发请求 | ✅ |
| 响应消费 | :569-582 | `items/total`；`summaryCounts.ready/incomplete` 按当前页行 readiness 统计（本页口径） | ✅ |
| 服务端分页 | :411-415,224-235 | pageSize 默认 20；el-pagination layout "total, sizes, prev, pager, next"，page-sizes [10,20,50,100]；翻页/改页大小均重载（改大小重置 page=1）；仅 total>0 时渲染分页条 | ✅ |
| 数据范围拒绝 | :62-69,586-587 | `isPermissionError(error)` → readPermissionDenied 面板（"当前数据范围不允许读取员工配置"） | ✅ |
| 其他加载失败 | :72-81,588-590 | loadError = messageOf(error) + "重试"按钮（重调 loadList） | ✅ |
| 加载互斥态 | :551-553 | 每次加载先置 listLoading=true、loadError=null、readPermissionDenied=false | ✅ |
| （登记）死状态 hasNext | :573 | `pagination.hasNext` 赋值后模板/逻辑均未消费——不迁移，见差异汇总 2 | ✅ |

#### 筛选

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 配置状态下拉 | :90-101,530-533 | INCOMPLETE"待完善配置"/READY"配置就绪"/FROZEN"已冻结"；clearable；change → page=1 + loadList | ✅ |
| 员工姓名搜索 | :103-113 | el-input append 搜索按钮；enter 与 clear 同样 → page=1 + loadList；参数名 `staffName`（契约见差异汇总 10） | ✅ |
| 刷新按钮 | :115 | icon=el-icon-refresh "刷新" → loadList（不重置页码） | ✅ |
| 周期切换联动 | :518-524 | onPeriodChanged：重置 status/staffKeyword、page=1、loadList | ✅ |

#### 表格列（全部走 models/employee-config-display 纯函数）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 选择列 | :151 | 仅 `canWriteSelectedPeriod` 渲染，width 45 | ✅ |
| 员工列 | :152-157,606-612 | `resolveStaffDisplayName`（live 目录名 staffName 优先，快照 staffNameSnapshot 兜底）；readiness==='INCOMPLETE' 加 warning tag "待完善" | ✅ |
| 部门列 | :158-161,614-619 | `resolveOrgDisplayName`（仅 orgName；departmentImpact 非所属部门） | ✅ |
| 启用列 | :163-169 | enabled → el-tag success"是"/info"否"，width 70 居中 | ✅ |
| 周期类型列 | :170-175,621-627 | `cycleTypeLabel`（cycleType ‖ period.periodType）；空串渲染弱化"未设置"，绝不伪兜底"季度" | ✅ |
| 模板列 | :176-181,629-636 | `bindingCellText(row,'templateId','templateName')`：无绑定→"未选择"，绑定无名称→"不可用"，绝不裸 id | ✅ |
| 个人方案列 | :182-187,638-640 | `bindingCellText(row,'personalSchemeId','personalSchemeName')`，同上 | ✅ |
| 考核人列 | :188-193,646-648 | `evaluatorNamesText`（nameSnapshot 顿号连接，缺失行"姓名缺失"）；空→"未配置" | ✅ |
| 发布组列 | :194-199,642-644 | `bindingCellText(row,'publisherGroupId','publisherGroupName')`，空→"未分组" | ✅ |
| 状态列 | :200-206,594-600 | `parseReadiness` 的 label/type（READY success/FROZEN info/INCOMPLETE+未知 warning"待完善配置"） | ✅ |
| 缺失项列 | :207-214,602-604 | `formatMissingRequirements`（中文标签去重、未知码归"其他配置项"）；空→"-" | ✅ |
| 操作列 | :215-221,668-679 | `rowActionLabel`：`!canWriteSelectedPeriod`→"查看"；readiness==='INCOMPLETE'→"配置考核"；否则"编辑"；`@click.stop` 防止冒泡到行点击 | ✅ |
| 表格外观与行点击 | :141-150,650-652 | border+stripe+size small；`@row-click`→openDetail；cursor pointer | ✅ |

#### 导航

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 行/按钮跳转 | :654-666 | `router.push({ path: '/performance/settings/employees/' + row.staffId, query: { periodType, periodKey } })`——query 仅周期身份，绝不携带周期状态（编辑器自行对服务端重验可写性） | ✅ |

#### 批量入口与错误展示

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 批量操作条 | :238-241 | `canWriteSelectedPeriod && selectedRows.length>0`："已选 X 人" + "批量配置"按钮 | ✅ |
| 选中联动 | :683-685 | `@selection-change` → selectedRows | ✅ |
| 批量错误 alert | :244-258 | type=error closable，标题"批量配置校验失败，全批未保存"；逐行 `staffName‖staffId: reason‖code`；关闭即清空 batchErrors | ✅ |

#### 批量弹窗（BatchConfigDialog）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 弹窗骨架 | :263-264,358-361 | 标题"批量员工配置"，width 500px；footer 取消 / 确认提交（loading=batchSaving） | ✅ |
| 操作类型 | :266-271,429-431 | template"设置模板"/personalScheme"设置个人方案"/publisherGroup"设置发布组"/enabled"启用/停用"；默认 template | ✅ |
| 打开弹窗重置 | :687-709 | 重置表单（含 enabled=true）、清空 batchErrors、复位上次选择；模板/方案选项全新状态并重拉（**不带 status 过滤**，冻结绑定 SPEC：可选性只看行 enabledVersionId）；发布组重拉 | ✅ |
| 模板/方案下拉 | :274-348 | 复用地基 PaginatedOptionSelect+useOptionList：选项值为行 enabledVersionId；"加载更多"伪选项与"本期尚未启用"禁用哨兵拦截并还原上次选择（拦截在地基组件内，行为同旧 :795-821）；加载失败/数据异常行内态可重试；全无可选项提示"本期暂无可用模板，需先创建并启用模板后才能选择"/方案侧同构 | ✅ |
| 发布组下拉 | :349-353,711-718 | `listPublicationGroups({ periodType, periodKey, status:'ENABLED', pageSize:100 })`；选项 label=name value=groupId；仅第一页 100 条为旧限制（候选问题 8），失败静默（候选问题 9） | ✅ |
| 启用开关 | :354-356,434 | el-switch 默认 true | ✅ |
| 提交前置校验 | :823-858 | template→`normalizeEnabledVersionId(templateId).kind==='OK'` 否则 warning"请选择本期可用的模板"；personalScheme 同构（"请选择本期可用的个人方案"）；publisherGroup 非空（"请选择发布组"）；enabled 直接通过；校验失败不发确认框 | ✅ |
| 确认框 | :861-867 | $confirm("确认对已选 X 名员工执行批量配置？全成全败，任一校验失败则全批不保存。","批量配置确认",warning)；取消静默 | ✅ |

#### 提交管道与幂等/版本语义

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| operations 构建 | :880-886 | `selectedRows.map(row => ({ staffId, patch, expectedVersion: row.version }))`——各行乐观锁版本取列表行 `version`，绝不借用 | ✅ |
| 载荷构建 | :888-891 | `buildBatchPayload({periodType,periodKey}, operations)`（models/employee-config-validation.ts:311-329）：operations 仅 staffId+patch，版本单独归 `expectedVersionByStaffId` 映射 | ✅ |
| 幂等键一次生成 | :893-895 | `generateIdempotencyKey()` 一次生成并随 `Idempotency-Key` 头发送；本次提交内绝不重生成 | ✅ |
| 全成全败-响应体 | :895-908 | `data.committed === false` → errors 逐条映射 batchErrors（staffId/staffName/code/reason‖message），弹窗不关；否则关弹窗 + success"批量配置成功" + loadList | ✅ |
| 全成全败-拒绝态 | :909-920 | catch 中 `reasonOf(error)==='PERF_BATCH_VALIDATION_FAILED'` 且 details 非空 → 同映射 batchErrors（details 读 error.data.details，新共享层 `validationDetailsOf` 同源）；否则 error(messageOf(error)) | ✅ |
| 提交中态 | :876-877,896,911 | batchSaving 提交前置 true、终态（成功/失败）复位 | ✅ |

#### 接口与参数契约（零改动）

| 项 | 旧源码位置 | 新 api 文件 | 打勾 |
|---|---|---|---|
| GET /performance/appraisal/v2/employee-configs | 旧页面 :555-567 | api/performance-v2-settings/employeeConfig.ts:38-48（preserveResultError+showError:false） | ✅ |
| POST /performance/appraisal/v2/employee-configs/batch | :888-895 | employeeConfig.ts:97-110（Idempotency-Key 头） | ✅ |
| GET /performance/appraisal/v2/templates（无 status 过滤） | :737-742 | templates.ts:31-37（T-0041 边界见差异汇总 6） | ✅ |
| GET /performance/appraisal/v2/schemes/personal（无 status 过滤） | :769-774 | scheme.ts:81-87 | ✅ |
| GET /performance/appraisal/v2/publication-groups（status ENABLED, pageSize 100） | :711-716 | publicationGroup.ts:47-57 | ✅ |

### 三、差异汇总（G4）

#### D17 修复项（纯前端缺陷 / 框架升级等价改写，均附依据）

1. **死 import `getEmployeeConfig` 不迁移**（旧 EmployeeConfigs.vue:383）：导入后旧文件全文无调用点（员工配置详情读取属编辑器页职责）。新实现不经由本页 import。
2. **死状态 `pagination.hasNext` 不迁移**（旧 :415,:573）：赋值后模板（:225-235）与其余逻辑均未消费；新分页态仅 page/pageSize/total。
3. **弹窗在途响应作废的等价改写**：旧 openBatchDialog 以"全新 createOptionState + 组件级 token 自增"废弃上一弹窗的在途选项响应（:701-709 注释与 :732,:743）；新实现由列表页在打开弹窗时递增 `batchDialogKey` 并以 `:key` 重建 BatchConfigDialog 实例——新实例 useOptionList 请求 token 从 0 起算、旧实例在途响应只写入已卸载实例的隔离状态，语义等价。
4. **Element Plus 升级适配**（非业务变更）：`el-dialog :visible.sync` → `v-model:visible`；`size="mini"` → `size="small"`（el-button/el-tag）；`el-button type="text"` → `text` + `type="primary"`；`@keyup.enter.native` → `@keyup.enter`（Vue3 无 `.native`）；`el-result subTitle` → `sub-title`；append 搜索按钮改 `#append` 插槽。
5. **`buildBatchPatch` 抽为导出纯函数**（useEmployeeConfigs.ts）：操作类型 → patch 的构建与提交前置校验自旧 submitBatch :823-858 抽出，便于单测；文案、顺序（先校验后确认框）与 patch 形状零改动。
6. **`formatPeriodLabel` 本地承接**（旧 :497-502）：共享层 `formatHandlingPeriodLabel`（performance-shared/periodDiscovery.ts:161-173）输出"2026年10月考核"式文案且回落 `label` 字段，与旧列表页"月度 2026-08 / 季度 2026-Q3"语义不同，故在本模块内按旧实现本地实现，不复用也不改共享层。

#### T-0041 边界项

7. 模板列表接口仅本页消费的只读 `listTemplates`（api/performance-v2-settings/templates.ts:1-9 注明）；模板管理/设计器/启停等归 T-0041，本组严禁触及。

#### 候选旧问题（只登记，不擅改）

8. **发布组选项仅取第一页 100 条**（旧 :711-716）：`listPublicationGroups({...,status:'ENABLED',pageSize:100})` 无"加载更多"通道，启用发布组超过 100 个时其余组在批量弹窗不可选；按任务要求保持原样。
9. **发布组选项加载失败被静默吞掉**（旧 :718 `.catch(function () {})`）：失败时下拉静默为空，无提示与重试入口。
10. **列表查询参数 `staffName` 不在旧 API JSDoc 契约内**（旧 employeeConfigApi.js:29-36 未记载该参数，页面 :565-567 运行时附加）：疑似后端实际支持而文档遗漏；接口契约零改动照发。新 `EmployeeConfigListQuery`（types-config.ts:61-70）亦未含该字段，新实现经 `EmployeeConfigListQuery & { staffName?: string }` 交叉类型变量传入，运行时参数不变。

---

## 六、员工考核配置编辑器 `/performance/settings/employees/:staffId`（G5 分节，旧 1635 行拆分）

> 旧主文件：`src/views/performance/v2/employees/EmployeeConfigEditor.vue`（1635 行）。
> 伴生模型：`employees/employeeConfigModel.js`（620 行，已由 T-0038 前置分组移植为 `models/employee-config-validation.ts` / `models/employee-config-display.ts`，直接 import，不复制函数体）、`employees/templateSchemeOptions.js`（已移植为 `models/template-scheme-options.ts`）。
> 新交付：`views/EmployeeConfigEditorView.vue`（状态机+编排）、`components/employees/editor/` 六个子组件、`composables/useEmployeeConfigDetail.ts` / `useStaffRemoteSearch.ts` / `useEmployeeConfigSave.ts`。
> D22 口径：以下逐项均对照旧源码原文后打勾；行号为旧文件实际行号。

### 一、路由行

| 路由路径 | 路由名 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/employees/:staffId` | `EmployeeConfigEditorV2` | `src/router/performance/index.js:289-296`（父 `/performance` 同文件 :85-96） | `src/modules/performance-v2-settings/views/EmployeeConfigEditorView.vue`（已在 `routes.ts:55-62` 注册，`src/app/router.ts:35` 挂载） | ✅ |
| query 契约：仅 `periodType` / `periodKey` | — | `EmployeeConfigEditor.vue:868-875` | `useRoute().query` 同名键原样读取 | ✅ |
| 返回列表目标：`/performance/settings/employees` 回传周期 query | — | `EmployeeConfigEditor.vue:919-932` | `goBack()` 同路径同 query | ✅ |

### 二、逐项核对表

#### 1. 权限（统一 usePermission，权限码与旧页一致）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 1.1 读权限 | `EmployeeConfigEditor.vue:861` | `perf:empcfg:read` → canRead；缺失时 `permissionDenied=true` 并中断初始化（:877-880） | ✅ |
| 1.2 写权限 | `EmployeeConfigEditor.vue:862` | `perf:empcfg:save` → canWrite，参与 isReadOnly/canSave 闸门 | ✅ |
| 1.3 模板权限 | `EmployeeConfigEditor.vue:863-864` | `perf:template:read` + `perf:template:save` → canManageTemplates（:796-798） | ✅ |
| 1.4 方案权限 | `EmployeeConfigEditor.vue:865-866` | `perf:scheme:read` + `perf:scheme:save` → canManageSchemes（:800-802） | ✅ |
| 1.5 读拒绝分类 | `EmployeeConfigEditor.vue:1020-1021` | loadDetail 失败经 `isPermissionError` 归类为 permissionDenied（`resultReasons` 复用） | ✅ |

#### 2. 路由参数与初始化守卫

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 2.1 staffId 来源 | `EmployeeConfigEditor.vue:868` | `route.params.staffId` 原样承接（不做数字化改写） | ✅ |
| 2.2 周期目标 | `EmployeeConfigEditor.vue:869-872` | 仅从 query 读 `periodType`/`periodKey`，组装 `{ periodType, periodKey }` | ✅ |
| 2.3 表单周期种子 | `EmployeeConfigEditor.vue:873-875` | query 带 periodType 时 `form.cycleType` 预置为该类型 | ✅ |
| 2.4 缺参守卫 | `EmployeeConfigEditor.vue:882-885` | staffId / periodType / periodKey 任一缺失 → `loadError='缺少必要的员工或周期参数'`，不发起任何请求 | ✅ |
| 2.5 初始化并发 | `EmployeeConfigEditor.vue:887-889` | 守卫通过后并发发起 loadDetail + loadOptions + verifyPeriodWritable | ✅ |
| 2.6 动态参数复用（D17 修复） | `EmployeeConfigEditor.vue:860`（created 仅一次） | 旧 bug：同路由记录仅 `:staffId` 变化时组件复用、created 不重跑，页面展示上一员工的配置。新版以 `watch` 监听 `route.params.staffId + query.periodType/periodKey` 变化整体重初始化（复位 detail/save/搜索/选项状态后重新发起三路加载）。差异汇总 §3.1 | ✅ |

#### 3. 页头与整体状态（3-38）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 3.1 返回列表按钮 | `EmployeeConfigEditor.vue:5` | 页头"返回列表"→ goBack | ✅ |
| 3.2 标题 | `EmployeeConfigEditor.vue:6,949-951` | `{{ staffName }} - 员工考核配置`；姓名走 `resolveStaffDisplayName`（live staffName 优先、staffNameSnapshot 兜底，绝不从 id 捏造） | ✅ |
| 3.3 配置服务提示 | `EmployeeConfigEditor.vue:7-8,655-657` | `formatConfigServiceHint(period)` 非空显示"X月配置用于Y月考核"，否则显示"配置期：{{ period 标签 }}"（标签统一走模型 `cycleTypeLabel`，差异汇总 §3.4） | ✅ |
| 3.4 就绪徽标与版本 | `EmployeeConfigEditor.vue:10-15,907-913` | readiness tag（`parseReadiness`）+ `版本: {{ config.version }}` | ✅ |
| 3.5 加载态 | `EmployeeConfigEditor.vue:19` | `v-loading` + "加载配置详情..." | ✅ |
| 3.6 加载失败态 | `EmployeeConfigEditor.vue:22-31` | error alert + 内嵌"重试"按钮 → loadDetail | ✅ |
| 3.7 无权限态 | `EmployeeConfigEditor.vue:34-38` | el-result warning"无访问权限/您没有查看该员工配置的权限"+ 返回按钮 → goBack | ✅ |

#### 4. 六告警（EditorAlertStack，42-121）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 4.1 跨周期类型不符 | `EmployeeConfigEditor.vue:42-63` | warning 不可关闭；title 含 `formatCycleTypeName(config.cycleType)`+版本与目标周期标签；正文固定长文案（含"页面未将该跨类型内容预填…阻止提交"）；按钮：重新读取（→reloadDetail）/返回选期（→goBack） | ✅ |
| 4.2 配置不完整 | `EmployeeConfigEditor.vue:65-76` | 仅在非跨类型时显示；`配置不完整：{{ formatMissingRequirements(missingRequirements) }}`（未知码收敛"其他配置项"） | ✅ |
| 4.3 只读原因 | `EmployeeConfigEditor.vue:78-86` | `isReadOnly` 时 info 不可关闭，title=readOnlyReason | ✅ |
| 4.4 版本过期 | `EmployeeConfigEditor.vue:88-98` | staleVersion 时 error"数据已被他人更新，请刷新后重新操作"+刷新数据按钮（→reloadDetail） | ✅ |
| 4.5 保存结果未知 | `EmployeeConfigEditor.vue:100-110` | unknownResult 时 warning 固定文案 + 刷新数据按钮（→reloadDetail） | ✅ |
| 4.6 保存错误 | `EmployeeConfigEditor.vue:112-121` | saveError 时 error 可关闭，@close 置空 saveError | ✅ |

#### 5. 基础配置区（BasicConfigSection，131-288）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 5.1 启用考核开关 | `EmployeeConfigEditor.vue:134-136,547` | `form.enabled` 默认 true | ✅ |
| 5.2 停用提示 | `EmployeeConfigEditor.vue:138-146` | `!form.enabled` 时 info alert："停用仅保存停用状态，不删除已开始考核责任或撤销历史评分。" | ✅ |
| 5.3 周期类型展示 | `EmployeeConfigEditor.vue:148-154,650-653` | tag（月度/季度）+ periodKey + 固定提示"（配置期已由管理列表选定，如需更换配置期请返回列表切换）" | ✅ |
| 5.4 模板下拉（选项加载） | `EmployeeConfigEditor.vue:1078-1085,1133-1165` | `listTemplates` 无状态过滤、pageSize=100、服务端分页、请求 token 防串扰、失败置可重试 loadError；复用 `useOptionList`+`PaginatedOptionSelect` | ✅ |
| 5.5 模板下拉（选择拦截） | `EmployeeConfigEditor.vue:1178-1193` | "加载更多"伪选项恢复上次真实选择并追加下一页；不可用哨兵（enabledVersionId=null 行）恢复原选择且不发请求；真实选择提交行的 enabledVersionId。组件内部承接 | ✅ |
| 5.6 模板三态行 | `EmployeeConfigEditor.vue:179-198` | 加载失败/数据异常可重试行 + 全无可用时"本期暂无可用模板，需先创建并启用模板后才能选择"+（canManageTemplates 时）"前往模板管理" | ✅ |
| 5.7 保留提示行 | `EmployeeConfigEditor.vue:827-841` | 已保存 templateId 不在本期可选项时列头插入禁用行"当前绑定版本 ID X（本期不可选，需核对）"（useOptionList optionsView） | ✅ |
| 5.8 个人方案下拉 | `EmployeeConfigEditor.vue:227-270,1195-1243,843-857` | 与模板同构；`listPersonalSchemes`；提示行前缀"当前绑定方案版本 ID " | ✅ |
| 5.9 发布组下拉 | `EmployeeConfigEditor.vue:272-287,1088-1098` | `listPublicationGroups({ periodType, periodKey, status:'ENABLED', pageSize:100 })`，选项 label=name/value=groupId；失败静默（非致命） | ✅ |
| 5.10 绑定模板入口 | `EmployeeConfigEditor.vue:199-224,774-794` | `boundTemplateEntry`：跨类型拦截（PERIOD_MISMATCH 文案）→ `resolveBoundTemplateEntry(config, canReadTemplate&&canSaveTemplate, periodWritable)`（根标识可用+模板编辑权限+周期可写三闸门）；展示 message/绑定名/版本 ID 诊断 | ✅ |
| 5.11 打开绑定模板（T-0041 边界） | `EmployeeConfigEditor.vue:209-215,1338-1349` | 旧为 `:disabled="false"` 恒假 + 内嵌 TemplateEditor 弹窗；新版按旧闸门（canNavigate）显示按钮，点击改为 `router.push('/performance/settings/templates')`（T-0041 建设中占位），不 import TemplateEditor、不迁 templateApi 其余函数。差异汇总 §3.2 | ✅ |
| 5.12 前往模板管理 | `EmployeeConfigEditor.vue:1251-1262` | $confirm"前往模板管理将离开当前页面，未保存的修改将丢失。是否继续？"→ 跳 `/performance/settings/templates`（T-0041 边界同 §3.2） | ✅ |
| 5.13 前往方案管理 | `EmployeeConfigEditor.vue:1264-1275` | 同口径确认弹窗 → 跳 `/performance/settings/personal-schemes`（真实路由，正常跳转） | ✅ |

#### 6. 考核人配置区（EvaluatorTableSection，291-361 + 校验）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 6.1 权重合计徽标 | `EmployeeConfigEditor.vue:292-297,690-694` | `权重合计: {{ weightSum }}%`，===100 绿 / 否则红；weightSum 仅累加 `typeof weight==='number'` 的行（与校验器口径差异为旧问题，保持旧行为；差异汇总 §3.5） | ✅ |
| 6.2 考核人列 | `EmployeeConfigEditor.vue:300-321` | 远程搜索下拉：filterable remote，`searchStaff`（listStaffCandidates pageSize=20）；空姓名候选展示"未记录姓名" | ✅ |
| 6.3 权重列 | `EmployeeConfigEditor.vue:322-333` | el-input-number min=1 max=100 step=1 controls-position=right | ✅ |
| 6.4 删除列 | `EmployeeConfigEditor.vue:334-344` | 删除按钮受 `isReadOnly` 禁用 | ✅ |
| 6.5 添加考核人 | `EmployeeConfigEditor.vue:347-353,1351-1355` | 仅非只读显示；默认权重：首行 100，其余 0 | ✅ |
| 6.6 搜索乱序保护 | `EmployeeConfigEditor.vue:1277-1298` | 关键词空 → 清空候选；seq 单调递增，迟到的旧响应绝不覆盖新结果；失败保持旧候选列表、仅结束 loading | ✅ |
| 6.7 已选缓存 | `EmployeeConfigEditor.vue:1307-1316,733-753` | 提交行按 String(staffId) 缓存 { staffId, staffName }（首见姓名定格，绝不按姓名回填）；候选列表刷新后已选人经 staffOptionsView 合并去重保持可见 | ✅ |
| 6.8 行校验（含空表） | `EmployeeConfigEditor.vue:720-725` | `form.enabled !== true` → errors 清空（停用豁免）；否则 `validateEvaluators`，空列表也报"至少需要一名考核人" | ✅ |
| 6.9 校验规则集 | `employeeConfigModel.js:54-108`（模型已移植 `models/employee-config-validation.ts:97-151`） | ≥1 人；staffId 字符串口径去重（PERF_DUPLICATE_EVALUATOR）；不得自评（PERF_SELF_EVALUATOR，与 route staffId 比较）；权重正整数（PERF_WEIGHT_SUM_INVALID）；合计恰好 100 同码报"考核人权重合计必须为100，当前合计N" | ✅ |
| 6.10 校验错误展示 | `EmployeeConfigEditor.vue:356-360` | 表格下方 error-item 列表逐条 message | ✅ |

#### 7. 部门影响配置区（DepartmentImpactSection，364-414）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 7.1 启用部门影响开关 | `EmployeeConfigEditor.vue:367-369,556-557` | `departmentImpact.enabled` 默认 false | ✅ |
| 7.2 联动提示 | `EmployeeConfigEditor.vue:371-379` | 启用时 info alert：title"保存即生效：按同周期联动规则自动重新判断本周期结果"+固定 description（含"保存配置是唯一业务操作，没有第二个'应用联动'步骤"） | ✅ |
| 7.3 关联部门级联 | `EmployeeConfigEditor.vue:382-391` | el-cascader options=orgTree，props `{ value:'orgId', label:'orgName', children:'children', checkStrictly:true, emitPath:false }`，clearable+filterable | ✅ |
| 7.4 组织树加载/失败/空态 | `EmployeeConfigEditor.vue:392-401,1112-1124` | `getOrganizationTree` → `toOrgCascaderTree`；失败置可重试错误行；成功但空树显示"暂无可选部门"；两者绝不静默空白 | ✅ |
| 7.5 影响模式 | `EmployeeConfigEditor.vue:404-412` | radio REGULAR"常规影响" / IMMEDIATE"立即影响" + 固定 form-tip 文案；默认 REGULAR（:557） | ✅ |

#### 8. 生效与版本卡（VersionInfoCard，417-429）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 8.1 四字段描述列表 | `EmployeeConfigEditor.vue:419-428` | 当前版本 / 配置状态（parseReadiness tag）/ 下一生效周期（`\|\| '-'`）/ 已冻结周期（snapshotPeriod `\|\| '无'`） | ✅ |

#### 9. 只读闸门与保存能力（isReadOnly / canSave）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 9.1 periodWritable | `EmployeeConfigEditor.vue:631-633` | `periodState.verified && periodState.writable`（fail-closed） | ✅ |
| 9.2 periodTypeMismatch | `EmployeeConfigEditor.vue:640-648` | `config.cycleType && period.periodType && 两者不等` | ✅ |
| 9.3 isReadOnly 四重闸门 | `EmployeeConfigEditor.vue:659-668` | !canWrite → true；!periodWritable → true；跨类型 → true；`readiness==='FROZEN'` → true | ✅ |
| 9.4 readOnlyReason 文案链 | `EmployeeConfigEditor.vue:670-688` | 无写权限 / 校验中"正在校验周期状态…" / 校验失败 reason 兜底 / 不可写"仅草稿/预检周期可配置" / 跨类型长文案 / 冻结"该周期已冻结，只能查看，不能修改" | ✅ |
| 9.5 整表禁用 | `EmployeeConfigEditor.vue:123-129` | el-form `:disabled="isReadOnly"`（上下文级联至全部区块） | ✅ |
| 9.6 canSave 汇总闸门 | `EmployeeConfigEditor.vue:755-766` | canWrite && periodWritable && !跨类型 && !saving && !staleVersion && !unknownResult && evaluatorErrors 为空 | ✅ |

#### 10. 周期可写核验（useEmployeeConfigDetail.verifyPeriodWritable）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 10.1 entryClass=CONFIG | `EmployeeConfigEditor.vue:1045-1052` | `discoverPeriods({ entryClass: PERIOD_ENTRY_CLASS.CONFIG })` 显式声明（不走 COMPAT） | ✅ |
| 10.2 发现项比对 | `EmployeeConfigEditor.vue:1053-1065` | `parsePeriodDiscovery` + `findDiscoveredPeriod(items, route 周期)`；命中读 `isPeriodConfigWritable(item)`（configWritable 或 DRAFT/PREFLIGHTED，共享层同函数）；未命中 → writable=false，reason"当前周期不在可读取的考核周期中，配置为只读" | ✅ |
| 10.3 发现失败 | `EmployeeConfigEditor.vue:1067-1075` | verified=true、writable=false，reason=`messageOf(rejection, '周期状态校验失败，请稍后重试')`（页面拥有单次展示） | ✅ |

#### 11. 详情加载与预填（loadDetail / reloadDetail）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 11.1 请求 | `EmployeeConfigEditor.vue:942-945` | `getEmployeeConfig(staffId, { periodType, periodKey })`，preserveResultError+showError:false 口径在 api 层承接 | ✅ |
| 11.2 表单预填 | `EmployeeConfigEditor.vue:980-1001` | enabled `!== false` 即 true；cycleType 恒取路由目标类型；templateId/personalSchemeId/publisherGroupId `\|\| null`；evaluators 逐行 { staffId, staffName=resolveEvaluatorDisplayName(nameSnapshot 优先), weight }；departmentImpact 三字段回填（mode `\|\| 'REGULAR'`） | ✅ |
| 11.3 跨类型不预填 | `EmployeeConfigEditor.vue:972-979` | 仅将 form.cycleType 对齐目标类型，其余表单输入原样保留（含停用态/空字段），不预填他型模板/方案/考核人 | ✅ |
| 11.4 已选缓存回灌 | `EmployeeConfigEditor.vue:1007-1009` | 加载后逐个 rememberSelectedStaff(evaluator.staffId, staffName) 使保存的考核人在未搜索前即可显示 | ✅ |
| 11.5 失败文案 | `EmployeeConfigEditor.vue:1023` | `employeeConfigFailureText(error)`（PERF_STAFF_NOT_FOUND 替换为员工不可用引导文案，模型承接） | ✅ |
| 11.6 reloadDetail | `EmployeeConfigEditor.vue:1028-1034` | 清 saveError/staleVersion/unknownResult/幂等键后重跑 loadDetail（loadDetail 起始也复位 stale/unknown，:939-940） | ✅ |
| 11.7 employeeOrg 读取 | `EmployeeConfigEditor.vue:953-962` | orgId/orgName 严格读取仅喂 TemplateEditor 同部门源页签——本卡 T-0041 边界不迁 TemplateEditor，该只读投影暂不落地。差异汇总 §3.3 | ✅ |

#### 12. 保存链路（useEmployeeConfigSave + handleSave/doSave）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 12.1 保存前跨类型拦截 | `EmployeeConfigEditor.vue:1365-1372` | mismatch → `saveError='读到的配置周期与当前所选周期不符，已阻止保存；请重新读取或返回选期'` 并中止 | ✅ |
| 12.2 保存前校验 | `EmployeeConfigEditor.vue:1374-1381` | 仅 enabled===true 时校验；失败 join('；') 写入 saveError | ✅ |
| 12.3 差异化确认文案 | `EmployeeConfigEditor.vue:1383-1390` | 启用："确认保存员工"X"的考核配置？"；停用："确认停用员工"X"的考核配置？停用仅保存停用状态，不删除已开始考核责任或撤销历史评分。"；启用且 departmentImpactChanged 追加联动后果长文案 | ✅ |
| 12.4 departmentImpactChanged | `EmployeeConfigEditor.vue:702-707`；`employeeConfigModel.js:196-215` | `departmentImpactDiffers(form.departmentImpact, config.departmentImpact)`（两侧同规则规整，未改动不多报） | ✅ |
| 12.5 幂等键：一命令一钥 | `EmployeeConfigEditor.vue:1419-1422` | currentIdempotencyKey 为空才 `generateIdempotencyKey()`；同键跨重试保持 | ✅ |
| 12.6 载荷构建 | `EmployeeConfigEditor.vue:1424`；`employeeConfigModel.js:237-263` | `buildConfigPayload(form, period, config.version)`：停用即清空契约（evaluators/templateId/personalSchemeId/publisherGroupId/departmentImpact 全部归零）；departmentImpact 启用才携带 orgId/mode（mode 缺省 null）；expectedVersion 原样来自 GET | ✅ |
| 12.7 保存成功 | `EmployeeConfigEditor.vue:1426-1435` | 清幂等键；以返回聚合替换 config（权威版本）；"保存成功" message | ✅ |
| 12.8 失败分流 | `EmployeeConfigEditor.vue:1436-1455` | isStaleVersionError → staleVersion=true、saveError=null、**幂等键不清**（由 reloadDetail 统一清）；isUnknownResultError → unknownResult=true、saveError=null、键不清；isFrozenError/其余 → saveError=employeeConfigFailureText、键清空（校验失败允许新键重试） | ✅ |
| 12.9 unknownResult 锁 | `EmployeeConfigEditor.vue:921-924,763` | 锁保存（canSave=false）与锁返回（goBack warning"上次保存结果未知，请先刷新数据确认状态后再离开"） | ✅ |
| 12.10 操作栏 | `EmployeeConfigEditor.vue:431-452` | 非只读显示；阻断原因列表（save-blockers）在按钮旁逐条展示 evaluatorErrors.message；取消→goBack；保存按钮 loading=saving、disabled=!canSave | ✅ |

#### 13. 选项/组织树加载编排（loadOptions）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 13.1 编排 | `EmployeeConfigEditor.vue:1078-1101` | 模板/方案首屏各自加载第 1 页 + 发布组（ENABLED，pageSize=100，失败静默）+ 组织树 | ✅ |
| 13.2 组织树转换 | `EmployeeConfigEditor.vue:1115-1117` | `toOrgCascaderTree(data)`（共享层同函数，orgId 取值/部门页同 label 规则） | ✅ |

### 三、差异汇总（G5；D17 修复项与 T-0041 边界项，均写明依据）

#### 3.1 D17 修复：动态路由参数变化不重置组件

- 依据：旧 `EmployeeConfigEditor.vue:860-890` 全部初始化位于 `created`；Vue Router 同一
  路由记录仅 `:staffId`（及 query）变化时组件实例复用、created 不重跑，页面将继续展示
  上一员工的配置详情/表单/保存状态——纯前端缺陷（旧系统从列表页连续编辑多名员工时
  事实可复现的错位展示）。
- 修复：新版在 `EmployeeConfigEditorView.vue` setup 中 `watch` `staffId + periodType +
  periodKey` 组合键，变化时整体重初始化（复位 detail/save/员工搜索/选项/组织树状态后
  重新发起详情、选项、周期核验三路加载），并复位表单周期种子（对应旧 :873-875）。

#### 3.2 T-0041 边界（Owner 拍板）：绑定模板入口与模板管理跳转

- 依据：任务卡 §7"不建 `/performance/settings/templates` 路由、不写
  TemplatesView/TemplateEditor"与 G5 派工说明（T-0041 边界）。
- 差异：①旧"打开绑定模板"按钮（`EmployeeConfigEditor.vue:209-215`）点击内嵌打开
  TemplateEditor 弹窗（:1338-1349），新版按旧闸门 `boundTemplateEntry.canNavigate`
  （canReadTemplate&&canSaveTemplate + 根标识可用 + periodWritable，:774-802）显示按钮，
  点击改为 `router.push('/performance/settings/templates')`（T-0041 建设中占位路由）。
  ②"前往模板管理"（:1251-1262）保留确认弹窗，最终跳转同上。③"前往方案管理"
  （:1264-1275）目标 `/performance/settings/personal-schemes` 本卡真实存在，正常跳转。
  ④不 import TemplateEditor、不迁 templateApi 除 listTemplates 外的函数、
  `handleBoundTemplateEditorSaved`（:1347-1349）随之不迁。

#### 3.3 T-0041 边界：employeeOrg 只读投影暂不落地

- 依据：旧 `EmployeeConfigEditor.vue:953-962` 的 `employeeOrg/orgName` 严格读取
  **仅**喂给 TemplateEditor 的同部门源页签 props（:459-462）；TemplateEditor 归 T-0041
  后，本卡保留该读取无消费方。GET 响应字段不受影响（后端契约不变）。

#### 3.4 D17 修正：周期类型/周期标签统一走模型

- 依据：旧 `EmployeeConfigEditor.vue:495-506` 本地 `formatCycleTypeName/formatPeriodLabel`
  与旧 v2 各页重复实现（死代码清单点名）；新实现统一改用模型层
  `models/employee-config-display.ts:cycleTypeLabel`（月度/季度，无事实返回空）。
- 行为差异（仅展示层极端分支）：旧 `formatCycleTypeName` 对未知类型原样展示原始码或
  '-'，`formatPeriodLabel` 对未知 periodType 一律回落"季度"；`cycleTypeLabel` 对未知
  类型返回空串（由调用方回落'-'）。正常 MONTHLY/QUARTERLY 数据展示完全一致；未知码
  不再裸露（与模型"绝不展示原始码"的既有口径一致）。旧 `isPeriodTypeMismatch` 死方法
  （:897-905）与 6 处内联重复判断收敛为单个 computed `periodTypeMismatch`。

#### 3.5 旧问题登记（保持旧行为，待 Owner 裁定）

- 权重徽标口径：旧 `EmployeeConfigEditor.vue:690-694` weightSum 将非数字权重按 0 计入
  合计，而校验器（`employeeConfigModel.js:88-105`）对非数字权重直接报"权重必须为正整数"
  ——徽标可能显示误导性合计（如含空权重行仍显示 100%绿色）。新版保持徽标旧行为
  （仅数字求和），校验口径不变，登记待裁定。
- 回填非数字权重归一：旧 `EmployeeConfigEditor.vue:989-995` 回填考核人行时
  `weight: e.weight` 原样保留线缆值（若为非数字则表单内为脏值）；新版归一为
  null。校验结果（报"权重必须为正整数"）、徽标合计（按 0 计）与保存载荷
  （原样提交）与旧一致，仅展示层有差异，按 D17 展示层修正登记。
- `:disabled="false"` 恒假绑定（`EmployeeConfigEditor.vue:213-214`）：死绑定，新实现不迁。
- `$forceUpdate()`（`EmployeeConfigEditor.vue:1327`）：Vue2 式强制重渲染 hack；新版
  校验错误为响应式 computed，选择变更自动生效，无需强制刷新。
- 旧 created 并发三路请求无竞态防护，依赖组件重建兜底；新版以 watch 重初始化 + 各
  composable token/seq 防串扰（行为增强，见 §3.1）。

#### 3.6 复用与增量说明

- 选项加载/选择拦截复用前置分组交付的 `composables/useOptionList.ts` +
  `components/employees/PaginatedOptionSelect.vue`（模板/方案两下拉各一实例）。
- 为支持 §3.1 的重初始化，在 `useOptionList.ts` **增量新增** `reset()`（复位选项状态并
  递增请求 token 使在途过期响应失效）；对既有 `load/reload` 及既有消费方零改动。
- 结构增量：除派工说明点名的 3 个 composable 外，另交付
  `composables/useEmployeeEditorOptions.ts`（旧 `loadOptions` :1078-1101 编排：模板/
  方案 useOptionList 实例化 + 发布组 ENABLED 选项 + 组织树加载/重试）。依据：D18
  400 行门禁——编辑器视图若内联选项编排将达 418 行（超限 18 行），拆分是硬规范
  规定的处置方式；该 composable 仅编排旧 loadOptions 的既有职责，无新行为。
- 跨类型告警文案（title/servedTypeName/targetTypeName）与缺失项文案在
  `EditorAlertStack.vue` 内部计算（入参为原始 config+period），视图只传原始数据；
  版本卡同理（`VersionInfoCard` 接收 config 自行投影四字段）——均为视图 400 行
  拆减的呈现层归位，行为与旧模板逐字一致。
- 旧 :1251-1275 的"前往模板管理/前往方案管理"两处同构确认弹窗收敛为视图内单个
  参数化函数 `confirmLeaveThen(path, label)`，确认文案、标题与跳转行为逐字一致
  （D17 纯前端结构收敛，无行为差异）。
- 周期核验复用 `performance-shared`：`parsePeriodDiscovery` / `findDiscoveredPeriod` /
  `isPeriodConfigWritable` / `PERIOD_ENTRY_CLASS` / `isPermissionError` / `messageOf` /
  `formatConfigServiceHint`；展示复用 `models/employee-config-display` 与
  `models/employee-config-validation`；组织树转换复用 `performance-shared` 的
  `toOrgCascaderTree`。

---

## 七、配置完整性检查 `/performance/settings/preflight`（G6 分节）

> 旧源码（只读参照基准 `76d3468578c79a71bf2c14c58f364049fc76109a`，路径均相对 `D:\hf-project\oa\frontend`）：
> - `src/views/performance/v2/preflight/Preflight.vue`（804 行）
> - `src/views/performance/v2/preflight/completenessGroups.js`（463 行，已由地基移植为 `src/modules/performance-v2-settings/models/completeness-groups.ts` + `models/completeness-repair.ts`，本组直接 import 不复制函数体）
> - `src/views/performance/v2/shared/periodDiscoveryMixin.js`（605 行，职责已由 `src/modules/performance-shared/usePeriodDiscovery.ts` 承接，本组注入 `discover` 复用）
> - `src/api/performanceV2/preflightApi.js`、`src/api/performanceV2/idempotencyKey.js`（已由 `src/api/performance-v2-settings/preflight.ts`、`idempotencyKey.ts` 承接）
>
> 新交付：`views/PreflightView.vue`、`views/preflight-page.scss`、`composables/usePreflight.ts`、`composables/preflight-contract.ts`（注入契约与返回面类型，D18 行数门禁拆分）、`tests/unit/modules/performance-v2-settings/use-preflight.spec.ts`（28 用例）
>
> 门禁自测（本组实际执行）：`pnpm exec vitest run tests/unit/modules/performance-v2-settings/use-preflight.spec.ts` → 28/28 通过；`pnpm exec eslint <四个代码文件>` → 通过（max-lines：PreflightView.vue 模板+脚本远低于 400，样式拆 `preflight-page.scss`，同 `FlowShell.vue:336` 先例）；`pnpm exec vue-tsc --noEmit` → 无错误；`node scripts/check-hardcoded-colors.mjs` → 通过；`pnpm exec prettier --check <六个新增文件>` → 通过

### ① 路由行

| 路由路径 | 名称 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/preflight` | `PerfV2Preflight` | 旧 `src/router/performance/index.js:297-305`（组件 import 见 :29，`views/performance/v2/preflight/Preflight.vue`；meta.label「配置完整性检查」） | `src/modules/performance-v2-settings/views/PreflightView.vue`（`routes.ts:63-69` 注册，name/path/meta.title 与旧逐字一致） | ☑ |
| `/performance/settings/templates` | `PerfV2Templates` | 旧 `src/router/performance/index.js:316-323` | **本卡不建**：T-0041 边界（`routes.ts:12-13` 注释），修复跳转目标由全局占位承接 | — |
| `/performance/settings/general` | `GeneralSettings` | 旧 `src/router/performance/index.js:142-150`（label「考核总体设置」，组件 `views/performance/setting/GeneralSettings.vue`，父路径 `/performance`；V1 考核总体设置，属 T-0037 范围） | **本卡不建**：由全局占位路由承接（`models/completeness-repair.ts:10-12` 注明，映射值与旧 `completenessGroups.js:46` 逐值一致） | — |

### ② 逐项核对表

> D22 口径：下表每项均已对照旧源码原文后才打勾。行号均为旧 Preflight.vue（另注明者除外）。

**A. 权限（按钮与权限码）**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| A1 | Preflight.vue:384-386 | `canRead` 权限码 `perf:progress:read`；新实现 `usePermission().hasPermission('perf:progress:read')`，码完全一致（旧 `checkCurrActionAuthed`） | ☑ |
| A2 | Preflight.vue:386 | `canRun` 权限码 `perf:preflight:run`；同上方式一致 | ☑ |
| A3 | Preflight.vue:387-392 | 仅 `canRead` 时发起周期发现 `loadDiscoveredPeriods()`（catch 吞掉、错误态由模板渲染） | ☑ |
| A4 | Preflight.vue:28-32 | 无权限态：`el-result icon=warning title=无访问权限` +「返回」按钮 `$router.go(-1)` | ☑ |
| A5 | Preflight.vue:90-101 | 执行按钮显隐：无结果且非加载且非未知结果待定时展示；`:disabled="!canRun \|\| isCycleFrozen \|\| preflightLoading"`；无权限提示语「您没有执行配置完整性检查的权限，请联系管理员开通」（:98）；冻结提示「周期已冻结」（:99）；默认提示「按当前所选周期执行一次完整检查，无需选择检查范围」（:100） | ☑ |

**B. 周期发现与选择器（复用 `usePeriodDiscovery`）**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| B1 | periodDiscoveryMixin.js:193-279（新 usePeriodDiscovery.ts:106-196） | 周期发现加载/错误/重试（retryDiscovery :423-425）；本页注入 `discover=discoverPeriods`（api/scheme.ts），不再移植加载器 | ☑ |
| B2 | periodDiscoveryEntryClass.js CONFIG 表（新 periodDiscoveryEntryClass.ts:26-36 含 `'settings/preflight'`） | 本页 discover 请求携带 `entryClass=CONFIG`（由路由路径解析） | ☑ |
| B3 | periodDiscovery.js:299-308 `chooseConfigInitialPeriod` | CONFIG 页初始周期优先 `configWritable` 项，serverDefault 仅在可写项之间破平，其次下一个未冻结窗口；行为由 usePeriodDiscovery 承接（新 periodDiscovery.ts:315-331），route query 仅兜底（:330） | ☑ |
| B4 | Preflight.vue:8-24 | 周期选择器：`v-if="periodReady && periodDiscovery.items.length"`；`:disabled="unknownResultPending"`；选项 label/value 均为 `periodType + '\|' + periodKey`（:19-21） | ☑ |
| B5 | Preflight.vue:298-306 | `selectedPeriodValue` computed：get 拼 `type\|key`，set 空（由 handlePeriodChange 处理） | ☑ |
| B6 | Preflight.vue:394-399 | `formatPeriodLabel`：`月度/季度/原样` + 空格 + periodKey（页面级文案，未在 shared 中有对应物，本模块实现） | ☑ |
| B7 | Preflight.vue:405-412 | `handlePeriodChange`：`unknownResultPending` 时直接 return；split('\|') 还原 `{periodType, periodKey}` 后 `applyPeriodFromDiscovery`（发现项校验由 shared :201-218 承接） | ☑ |
| B8 | Preflight.vue:419-422 | `beforePeriodChange` 页面否决钩子：`unknownResultPending` 时返回 false（经 usePeriodDiscovery options 注入） | ☑ |
| B9 | Preflight.vue:413-418 | `onPeriodChanged`：先 `resetPreflightState()`（旧 :414-416 注释：上一周期结果在新周期加载前丢弃）再 `loadCycleDetail()` | ☑ |
| B10 | Preflight.vue:35（模板） | 发现加载态「加载周期信息...」；:38-47 发现错误 alert + 重试按钮；:50-52 无周期空态「当前没有可读取的考核周期」；:55-57 未选中空态「请选择已发现的考核周期」 | ☑ |

**C. 周期详情（loadCycleDetail）**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| C1 | Preflight.vue:427-444 | 发起前置：`hasValidPeriod` 才加载；`cycleRequestSeq` 单调递增防过期响应；清空周期态并 `resetPreflightState()` | ☑ |
| C2 | Preflight.vue:446-447 | `getCycleDetail(period.periodKey, { periodType })`，契约零改动（新 api/preflight.ts:30-41：GET `/performance/appraisal/v2/cycles/{periodKey}?periodType=`，`preserveResultError:true, showError:false`） | ☑ |
| C3 | Preflight.vue:450-456 | 响应守卫：`seq !== cycleRequestSeq \|\| !samePeriod(period, selectedPeriod)` 则丢弃；`cycleVersion = data.version` 是唯一 `expectedVersion` 来源（:453-454 注释；`snapshotVersion` 绝不替代，api/preflight.ts:9-10 承接） | ☑ |
| C4 | Preflight.vue:457-474 | 错误分支：记录 `cycleErrorCode = reasonOf(error) \|\| 'UNKNOWN'`；`PERF_PREFLIGHT_GLOBAL_BLOCKED` → 「未保存总体配置前，配置完整性检查不可用。请先保存总体配置后重试」（:465-467）；周期选择器族（`PERF_PERIOD_REQUIRED/PERF_INVALID_PERIOD/PERF_PERIOD_NOT_FOUND/PERF_PERIOD_SELECTOR_INVALID`，:613-621）→「该考核周期尚未建立或已不可用，请切换周期或联系管理员」（:470）；其余 `messageOf(error)` | ☑ |
| C5 | Preflight.vue:328-331 | `cycleErrorType`：`PERF_PERIOD_FROZEN`/`PERF_HARD_LOCKED` → warning，其余 error；错误态重试按钮回调 `loadCycleDetail`（:73） | ☑ |
| C6 | Preflight.vue:79-87 | 周期状态带：`INCOMPLETE`→warning「待完善配置」、`READY`→success「配置就绪」、`FROZEN`→info「已冻结」、其余 info「未知状态」（:310-327）；`FROZEN` 时警示「该周期已冻结，无法执行配置完整性检查」（:84-86） | ☑ |

**D. 执行检查（确认、执行、响应守卫）**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| D1 | Preflight.vue:482-495 | 执行前 `$confirm`：文案「确认对该周期执行一次完整的配置完整性检查？系统将基于当前配置检查全部员工与部门。」标题「配置完整性检查」，确认「确认执行」/取消「取消」/type info；取消静默 | ☑ |
| D2 | Preflight.vue:496-517 | `executePreflight(expectedVersion)`：`generateIdempotencyKey()` 一次；命令快照 `currentCommand = {periodKey, periodType, expectedVersion, idempotencyKey}`（重放期不可变）；`checkRequestSeq+1`；清空结果/错误/未知态 | ☑ |
| D3 | Preflight.vue:519 | `runPreflight(periodKey, expectedVersion, idempotencyKey)`，body 仅 `{ expectedVersion }`，幂等键走 `Idempotency-Key` 头（新 api/preflight.ts:54-67 契约零改动；绝不附加 runMode） | ☑ |
| D4 | Preflight.vue:549-551 | `acceptCheckResponse`：仅当 `seq === checkRequestSeq && samePeriod(period, selectedPeriod)` 才接受响应，乱序/跨周期答案静默丢弃（:543-548 注释语义原样承接） | ☑ |
| D5 | Preflight.vue:529-533 | `isUnknownResultError(error)` → `unknownResultPending = true`，保留不可变命令快照供同键重放，不清错误态以外状态 | ☑ |
| D6 | Preflight.vue:534-540 | 已知业务错误：清命令快照；`preflightErrorCode = reasonOf(error) \|\| 'UNKNOWN'`；周期选择器族 → 冻结文案「该考核周期尚未建立或已不可用，请切换周期或联系管理员」，其余 `messageOf(error)` | ☑ |
| D7 | Preflight.vue:553-589 | `replayUnknownResult`：无命令快照直接 return；以**完全相同的 periodKey/expectedVersion/idempotencyKey** 原样重放（输入变更绝不复用旧键）；重放前 `checkRequestSeq+1`、`unknownResultPending=false`；响应/错误分支与 D4-D6 一致 | ☑ |
| D8 | Preflight.vue:106-117 | 未知结果 alert：「配置完整性检查请求结果未知」warning + 说明「网络异常导致无法确认配置完整性检查是否成功。请保持当前页面，使用相同参数重试。」+「使用相同参数重试」按钮 | ☑ |
| D9 | Preflight.vue:119-130 | 已知业务错误 alert：title=preflightError，`preflightErrorType`（:378-382：PERF_STALE_VERSION/FROZEN/HARD_LOCKED → warning，其余 error）；`PERF_STALE_VERSION` → 「刷新版本并重试」按钮（handleStaleVersion），其余「重新操作」按钮（resetPreflightState） | ☑ |
| D10 | Preflight.vue:591-594 | `PERF_STALE_VERSION` 处理：`resetPreflightState()` + `loadCycleDetail()`（重置并重读周期，要求重新确认） | ☑ |
| D11 | Preflight.vue:595-606 | `resetPreflightState`：先 `checkRequestSeq += 1` 使在途请求永不被接受（:596 注释），再清 loading/结果/错误/未知态/命令快照 | ☑ |

**E. 结果面板（全部委托 `models/completeness-groups`）**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| E1 | Preflight.vue:337-340 | `hasCurrentResult`：仅当结果属于仍选中的周期才展示（`samePeriod(preflightResultPeriod, selectedPeriod)`），切换周期绝不残留上一周期证据 | ☑ |
| E2 | Preflight.vue:341-343 | `resultStatus = runStatusView(result?.status)`（models/completeness-groups.ts:371-374：ELIGIBLE→「检查通过」success；ELIGIBLE_WITH_BLOCKED_SUBJECTS→「存在阻塞项，修复后需重新检查」danger/error；GLOBAL_BLOCKED→「存在全局阻塞项，修复后需重新检查」；未知→「结果状态未识别」warning） | ☑ |
| E3 | Preflight.vue:133-137,140-143 | 结果头部：标题「配置完整性检查结果」+ 状态 tag；检查周期 `resultPeriodLabel`（formatPeriodLabel）；检查记录生成时间 `resultCheckedAt`（`checkedAtLabel`，models/completeness-groups.ts:492-496：截前 16 位 T→空格，正则校验，绝不依赖浏览器时区） | ☑ |
| E4 | Preflight.vue:145-149 | checkedAt 语义说明文案逐字承接：「检查记录生成时间为该次检查的完成时间，不是本次查看时间。已开始办理的周期可能显示当初开办时的检查记录；之后的配置变更不会被该记录重新检查。」 | ☑ |
| E5 | Preflight.vue:152-168 | 五格汇总（`summaryView`，models/completeness-groups.ts:414-447：服务端 summary 权威，subjects 事实回退）：员工·通过/阻塞、部门·通过/阻塞、全局阻塞项（成功绿/危险红） | ☑ |
| E6 | Preflight.vue:170-176 | 结果 alert：title=resultStatus.label、type=resultStatus.alert | ☑ |
| E7 | Preflight.vue:179-182 | 待修复对象说明（仅 `resultBlockedSubjects > 0`）：「待修复对象：`blockedObjectText(subjects)`。」+ `unresolvedSubjectNote()`「这里没有对象名称，不会用对象编号代替；请进入对应配置页查找待修复对象。」 | ☑ |
| E8 | Preflight.vue:185-231 | 分组问题表格（`groupIssues`/`issueTotal`）：标题「问题分组（共 N 项）」；组头 label + 共 N 项 + 组级「前往修复」（`group.repairRoute` 有值时）；表格列：检查项（label 或「未识别的检查项」）/问题说明（explanation 或「未识别的检查结论」+ code 副行）/字段（fieldPath 或「未提供字段」）/问题数量（occurrences）/修复入口（行级 repairRoute 或 —）；`max-height=320` size=small border stripe | ☑ |
| E9 | Preflight.vue:233-235 | 无分组问题空态：「本次检查未返回配置问题」（el-empty） | ☑ |
| E10 | Preflight.vue:237-240 | 结果后动作：「重新检查」按钮 → `resetPreflightState` | ☑ |
| E11 | Preflight.vue:623-633 | `navigateToRepair`：无 repairRoute 直接 return；`router.push({ path: repairRoute, query: { periodType, periodKey } })`——repairRoute 原样 push（绝对 `/performance/settings/...`），query 携带当前选中周期双键 | ☑ |

**F. 接口与参数、幂等键与版本语义**

| # | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| F1 | 旧 preflightApi.js:37-46 | GET `/performance/appraisal/v2/cycles/{periodKey}` + query `periodType`（periodKey encodeURIComponent）；新 api/preflight.ts:30-41 一致 | ☑ |
| F2 | 旧 preflightApi.js:57-66 | POST `/performance/appraisal/v2/cycles/{periodKey}/preflight`，body 仅 `{expectedVersion}`，header `Idempotency-Key`；新 api/preflight.ts:54-67 一致 | ☑ |
| F3 | 旧 preflightApi.js:9-14 | 只有 cycle 聚合 `version` 可作 `expectedVersion`；`snapshotVersion` 是快照内容引用绝不替代；请求绝不点名 runMode（后端 PR #177） | ☑ |
| F4 | 旧 idempotencyKey.js:10-21 | 每次逻辑命令一个键（crypto.randomUUID 回退随机 UUID v4）；未知结果同键原样重放；输入变更绝不复用旧键（新 idempotencyKey.ts:14-25 承接） | ☑ |
| F5 | Preflight.vue:293-294,436-437,503-504,597 | 两组单调请求序号 `checkRequestSeq`/`cycleRequestSeq`：过期/跨周期响应一律丢弃（新实现为 composable 闭包内非响应式计数，行为等价） | ☑ |

### ③ 差异汇总（G6）

**D17 修复项（纯前端缺陷，新实现中修正）**

| # | 旧源码位置 | 差异与依据 |
|---|---|---|
| 1 | Preflight.vue:288-289 | 冗余双状态 `currentIdempotencyKey` 与 `currentCommand.idempotencyKey` 各存一份，executePreflight/replayUnknownResult/成功/失败四处同步（:505-511、:524-525、:535-536、:573-574、:582-583、:604-605）。新实现收敛为单一来源：命令快照 `currentCommand`（含 idempotencyKey）为唯一事实，无独立平行的 key 状态。行为等价：旧代码两值恒同步（同源赋值），收敛不改变任何请求参数与重放语义。 |
| 2 | Preflight.vue:448-451、519-523 | 旧页面拿完整信封后手动 `envelope.data`；新 http 通道统一拆包返回 `data`（`src/core/http/instance.ts:222-232`，`http.request<T>` 返回 `apiResult.data`）。属新工程接口层既有适配（T-0038 接口层交付 `api/preflight.ts` 时已定），本组沿用，页面侧不再二次拆包。 |
| 3 | Preflight.vue:30（`slot="extra"`）、:198-228（`slot-scope`）、:91-97/:128/:191-196/:220-227/:239（`size="mini"`）、:136（el-tag `size="medium"`）、:191-196/:220-227（el-button `type="text"`） | Element UI（Vue 2）旧用法按 Element Plus/Vue 3 等价适配：插槽语法 `slot="extra"`→`#extra`、`slot-scope`→`#default="scope"`；EP 已移除 mini/medium 尺寸，`size="mini"`→`small`、el-tag `size="medium"`→`default`；文本按钮 `type="text"`→`link type="primary"`（对齐本仓先例 `bid-detection/views/BidManageView.vue:270`）。均为组件库适配，无行为差异。 |
| 4 | Preflight.vue:654,679,701,704,709,742,766-767,793-799 等样式 | 旧样式硬编码色值 `#909399/#e6a23c/#c0c4cc/#f5f7fa/#ebeef5/#67c23a/#f56c6c`，新实现全部改为设计令牌 `var(--perf-neutral-text)/var(--perf-warning-hint)/var(--perf-empty-icon)/var(--bg)/var(--line)/var(--green)/var(--red)`（tokens.scss:33,41,211,212,26,36）。语义对位：muted 灰→--perf-neutral-text、警示橙→--perf-warning-hint、浅灰码→--perf-empty-icon、浅灰底→--bg（#f4f7fb≈#f5f7fa）、描边→--line、成功绿/危险红→语义色 --green/--red。 |

**复用与边界项（不属本组新增逻辑）**

| # | 差异 | 依据 |
|---|---|---|
| 1 | 周期发现/选择/守卫全部复用 `performance-shared/usePeriodDiscovery`（注入 `discover=discoverPeriods`、`route=useRoute()`、`beforePeriodChange`、`onPeriodChanged`），不在本模块重复移植旧 mixin | 旧 periodDiscoveryMixin.js 全文 ↔ 新 usePeriodDiscovery.ts:1-21 JSDoc（T-0035 移植声明）；任务卡「旧 periodDiscoveryMixin 的职责已由 usePeriodDiscovery 承接（options.discover 注入本模块 discoverPeriods）」 |
| 2 | 错误原因读取复用 `resultReasons` 的 `reasonOf/messageOf/isUnknownResultError`；周期选择器族固定文案判定在页面级保留旧 `isPeriodSelectorReason` 四码查表（旧 :613-621），与 shared 的 `PERIOD_SELECTOR` 集合等值（resultReasons.ts:84-89）——shared 该谓词面向 Result 对象，页面级是对 code 字符串判定，保持旧函数形状不伪造 Result | Preflight.vue:613-621 ↔ resultReasons.ts:84-89 |
| 3 | 结果面板展示全部委托 `models/completeness-groups.ts` + `models/completeness-repair.ts`（地基已移植），本组不复制函数体 | completenessGroups.js ↔ completeness-groups.ts:1-6 JSDoc |
| 4 | `/performance/settings/templates`（字段级修复路由 `employee.templateId` 的目标）与 `/performance/settings/general`（组级 overall 的目标）两条路由本卡不建：templates 归 T-0041 串行补建、general 由全局占位承接；映射值按旧实现原样保留，跳转后由占位路由承接 | routes.ts:12-13；models/completeness-repair.ts:10-12 |
| 5 | 权限判定从旧 `checkCurrActionAuthed`（interceptor）换为 `usePermission().hasPermission`，权限码 `perf:progress:read`/`perf:preflight:run` 完全一致；判定时机保持「进入页面时一次性判定」 | Preflight.vue:384-392 ↔ src/core/permission/index.ts:168-177 |
| 6 | 本页路由 `settings/preflight` 在 CONFIG entryClass 路径表中，discover 携带 `entryClass=CONFIG`，初始周期优先 `configWritable` 项、route query 仅兜底——行为由 shared 承接、本组不改 | periodDiscoveryEntryClass.ts:26-36；periodDiscovery.ts:299-331 |

**遗留衔接缺口（本组只登记，不在本组修）**

| # | 位置 | 现象 |
|---|---|---|
| 1 | 新 `src/core/http/types.ts:35-45` ↔ `src/modules/performance-shared/resultReasons.ts:105-111` | http 通道失败 reject 的 `BusinessError` 把原始 Result 放在 `raw` 属性，而 `reasonOf` 读 `record.data.reasonCode`：经真实通道到达页面时 `reasonOf(BusinessError)` 恒为 null，`PERF_STALE_VERSION`/`PERF_PREFLIGHT_GLOBAL_BLOCKED`/周期选择器族等 reason 分支文案将退化为 `messageOf` 兜底。属公共层/共享层衔接问题（跨组、涉及只读目录），本组实现保持 shared 契约消费不动，单测以契约形状（plain Result）验证行为；建议 Owner 裁定由公共层或共享层另卡修复。 |

---

## 八、发布组设置 `/performance/settings/publication-groups`（G7 分节：列表 + 编辑 + 恢复）

> 旧文件：`src/views/performance/v2/publicationGroups/PublicationGroups.vue`（2700 行；模板 1-806 / 脚本 808-2418 / 样式 2420-2700）+ 伴生 `publicationGroupModel.js`（1-618）+ `src/api/performanceV2/publicationGroupApi.js` + `src/api/performanceV2/idempotencyKey.js`。
> 对照口径（D22）：下表每项均已对照上述旧源码原文后打勾；行号均为该基准下的 `文件:行`。

### 一、路由行

| 路由路径 | 路由名 | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/publication-groups` | `PublicationGroupsV2` | `src/router/performance/index.js:305-314`（label 发布组设置） | `src/modules/performance-v2-settings/views/PublicationGroupsView.vue`（`routes.ts:70-77` 已注册） | ✅ |
| （entryClass 归类）CONFIG | — | `src/views/performance/v2/shared/periodDiscoveryEntryClass.js` CONFIG 表含 `settings/publication-groups`（新：`performance-shared/periodDiscoveryEntryClass.ts:26-36`） | `usePeriodDiscovery` 经 `route.path` 自动解析 CONFIG | ✅ |

### 二、逐项核对表

#### 1. 页面骨架与状态机（模板 1-60）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 页头 | PublicationGroups.vue:3-25 | 标题「发布组设置」；`hasValidPeriod` 时副标题 `formatPeriodLabel(selectedPeriod)`；周期选择器仅在 `periodReady && items.length` 渲染，`disabled = unknownResultPending \|\| editorSaving`，`@change=handlePeriodChange` | ✅ |
| 无读取权限态 | :28-32 | `!canRead` → el-result warning「无访问权限」+「返回」按钮 `$router.go(-1)` | ✅ |
| 周期加载态 | :35 | `periodDiscovery.loading` → v-loading「加载周期信息...」 | ✅ |
| 周期错误态 | :38-47 | `periodDiscovery.error` → error alert + 「重试」`retryDiscovery` | ✅ |
| 无周期态 | :50-52 | `noPeriodsAvailable` → el-empty「当前没有可读取的考核周期」 | ✅ |
| 未选周期态 | :55-57 | `!hasValidPeriod` → el-empty「请选择已发现的考核周期」 | ✅ |

#### 2. 权限（created :1136-1143）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 读取权限码 | :1137 | `canRead = checkCurrActionAuthed('perf:pubgroup:read')`；新用 `usePermission().hasPermission('perf:pubgroup:read')`，码一致 | ✅ |
| 写入权限码 | :1138 | `canWrite = checkCurrActionAuthed('perf:pubgroup:save')`；新码一致 | ✅ |
| 周期读入口 | :1139-1143 | 仅 `canRead` 时 `loadDiscoveredPeriods()`，错误态由模板承接 | ✅ |
| 写入口闸门 | :1040-1042 | `canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable`（周期域事实 configWritable，共享层 `selectedPeriodWritable`） | ✅ |
| 「恢复发布组」闸门 | :88-92,:1787-1788 | 仅 `canWrite`，**不受**周期可写限制（独立管理动作，资格由服务端 preview/execute 门禁裁定） | ✅ |

#### 3. 列表（:1237-1275、模板 152-226）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列表接口 | :1244-1252 | `GET /performance/appraisal/v2/publication-groups`，params `{periodType, periodKey, page, pageSize, status?}`；status 过滤非空才携带（:1250） | ✅ |
| 列表装配 | :1252-1258 | `items=data.items\|\|[]`；`total=data.total\|\|0`；`hasNext===true`；`checks=parseListChecks(data.checks)`；pageSize 固定 10（:875） | ✅ |
| 列表错误分流 | :1259-1266 | 权限失败→「无权限读取发布组配置」，否则 `messageOf(error)`；alert 带「重试」`loadList` | ✅ |
| 状态过滤 | :80-85,:1268-1271 | 选项 全部状态''/启用 ENABLED/停用 DISABLED/已冻结 FROZEN；change → page=1 + 重载 | ✅ |
| 分页 | :218-226,:1272-1275 | `total, prev, pager, next`；current-change → page=page + 重载；仅有数据时渲染 | ✅ |
| 列序（业务优先） | :152-208 | expand + 组名(min-width 150, overflow-tooltip) + 生效周期(115, `formatPeriodLabel(effectiveFromPeriod)`) + 成员数(75 center) + 发布人(min-width 170) + 状态(90 tag) + 操作(80，仅 `canWriteSelectedPeriod`) | ✅ |
| expand 行 | :157-171 | 版本 v{version}；配置人 `configuredByName`（无权威名→未知，null→'-'，:1194-1197）；配置时间 `{configuredAt\|\|'-'}`；成员（{memberCount}）`formatGroupMemberNames` | ✅ |
| 发布人失效标记 | :177-195 | `publicationPermissionValid === false` → tooltip「发布权限已失效」警示图标；无发布人→'-'（muted） | ✅ |
| 状态标签 | :196-202 | `parseGroupStatus(status, enabled)`（ENABLED 启用/success；FROZEN 已冻结/info；DISABLED 停用/info；回退 enabled 持久化标志） | ✅ |
| 空态 | :211-215 | `!listLoading && items.length===0` → el-empty「当前周期暂无发布组」+（可写）新建按钮 | ✅ |
| 行编辑 | :203-207 | 操作列「编辑」→ `openUpdateDialog(row)`（列仅 `canWriteSelectedPeriod` 渲染） | ✅ |

#### 4. 权威诊断 checks 区（:102-150、模型 :333-377）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 汇总两项 | :106-116 | 未分组员工 `unassignedStaffCount`（>0 警示色+「待分配到发布组」）；重复归组员工 `duplicateMemberStaffIds.length`（>0 危险色） | ✅ |
| 未分组明细 | :118-131 | 逐人 `displayPersonName` +（可写）「新建发布组并分配」→ `openCreateDialog(staff.staffId)` | ✅ |
| 重复归组明细 | :133-149 | `expandDuplicateMemberships(checks.duplicateMemberships, groupRowOnPage)` 每 (员工,组) 一行：人名 + 组名 tag +（可写且组行在当前页）「编辑」→ `openUpdateDialog(row.row)`；不在当前页的组解析为 null 不渲染编辑（模型 :363-377、:1199-1203 按 String(groupId) 匹配） | ✅ |

#### 5. 编辑弹窗（模板 230-455、脚本 1276-1774）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 弹窗形状 | :230-238 | 980px；`close-on-click-modal=false`；标题 编辑/新建发布组；`before-close` 守卫；`closed` 复位 | ✅ |
| unknown 警示 | :239-250 | 「保存请求结果未知」warning；文案「网络异常导致无法确认是否保存成功。请保持当前内容，使用相同参数重试。」；按钮「使用相同参数重试」→ `replayUnknownResult` | ✅ |
| stale 警示 | :252-264 | 「数据已被他人更新」；「您的草稿已保留。刷新权威数据后可重新确认保存。」；`editorRefreshFailed` 时红字「刷新权威数据失败，请稍后重试」；按钮「刷新权威数据」loading=`editorReloading` | ✅ |
| frozen 警示 | :266-274 | 「该周期已冻结，无法修改」 | ✅ |
| 已知错误警示 | :276-287 | `editorErrors.length && !stale && !frozen && !unknownPending` → error ul 列表 | ✅ |
| 基本表单 | :289-310 | 名称（maxlength 100，placeholder 请输入发布组名称，disabled=locked，error=fieldErrors.name）；生效周期（只读 label + 「发布组按所选考核周期生效」，error=fieldErrors.period）；启用 switch（active 启用/inactive 停用，disabled=locked） | ✅ |
| 编辑锁定 | :978-982 | `editorLocked = saving \|\| reloading \|\| stale \|\| frozen \|\| unknownPending` | ✅ |
| 打开-新建 | :1277-1290 | draft `{name:'',enabled:true}`；清选择；`prefillStaffId` 时 memberSelection 预置 `{staffId, name: staffNameFromChecks(id)}`（:1381-1386 从 checks.unassignedStaff 找名，`displayPersonName`） | ✅ |
| 打开-编辑 | :1291-1316 | draft `{name:row.name, enabled:row.enabled!==false}`；预置权威已配置发布人（含 `publicationPermissionValid`，失效者保留并标记）与成员 | ✅ |
| openEditorCommon | :1317-1327 | 清 errors/fieldErrors/stale/frozen/unknownCommand/unknownPending；visible=true；两路候选首页加载 | ✅ |
| 关闭守卫 | :1335-1346 | unknownPending→「保存结果未确认，请先使用相同参数重试」；saving→「正在保存，请稍候」 | ✅ |
| 关闭后复位 | :1347-1379 | draft/错误/锁定态复位；`resetSelections`；`if (!unknownCommand) unknownResultPending=false`（unknown 态存续直至解决） | ✅ |
| 表单校验 | :1548-1570 + 模型 :53-75 | 组名必填≤100；发布人≥1 不重复；成员≥1 不重复；errors→字段映射：`PERF_PUBLISHER_REQUIRED\|PERF_PUBLISHER_PERMISSION_INVALID`→publishers；`PERF_GROUP_MEMBER_REQUIRED\|PERF_STAFF_GROUP_DUPLICATE`→members；其余→name（:1559-1568） | ✅ |
| 保存确认 | :1572-1582 | 更新「确认保存该发布组的新版本？后端将重新校验每位发布人的发布权限。」/创建「确认创建该发布组？…」，type info | ✅ |
| doSave 命令快照 | :1584-1612 | 每个新逻辑命令一个新幂等键；`unknownCommand={mode, groupId, body:JSON 深拷贝, idempotencyKey}`；更新体含 `expectedVersion=editorRow.version`（模型 :122-126，列表行聚合权威 version，绝不臆造）；创建体无 expectedVersion（模型 :95-110） | ✅ |
| 提交成功 | :1614-1619 | 关弹窗 + `loadList()` + 成功消息「发布组已更新」/「发布组已创建」 | ✅ |
| unknown 分支 | :1620-1629 | `isUnknownResultError` → `unknownResultPending=true`（保留冻结命令同参重放）；否则清命令并 `applyEditorError` | ✅ |
| replayUnknownResult | :1631-1661 | 同 method/path/groupId/body/幂等键原样重放；再 unknown → 仍 pending；已知错误 → 清命令分流 | ✅ |
| 错误映射 | :1662-1700 | stale→stale 态+「数据已被他人更新，请刷新权威数据后重新确认」；frozen→frozen 态+messageOf；权限→「无权限执行该操作」；`PERF_PUBLISHER_PERMISSION_INVALID`→publishers「存在发布人发布权限无效，后端已拒绝本次保存」；`PERF_STAFF_GROUP_DUPLICATE`→members「存在员工已属于同周期的其他发布组」；`PERF_GROUP_MEMBER_REQUIRED`→members「发布组至少需要一名员工成员」；`PERF_PERIOD_REQUIRED\|PERF_INVALID_PERIOD\|PERF_PERIOD_NOT_FOUND`→period messageOf；默认→errors messageOf | ✅ |
| stale 刷新链 | :1701-1752 | 保存 statusFilter→`loadList()`；listError→保持锁定+refreshFailed；update 模式在当前页找不到组且有过滤→清过滤回第 1 页无过滤重载；该次仍失败→恢复原过滤+refreshFailed+保持 stale 锁（:1721-1741）；成功→`resolveFreshRowAfterStale` | ✅ |
| stale 解析 | :1753-1774 | 找到 fresh 行→`editorRow=fresh`、stale=false、（有过滤则恢复过滤视图并重载）；找不到→关弹窗+警告「该发布组已不在当前周期列表中」；草稿保留，新权威版本仅在下次显式保存（新命令新键）时生效 | ✅ |
| footer | :445-454 | 取消 disabled=`saving\|\|unknownPending`；主按钮 loading=saving、disabled=`stale\|\|frozen\|\|unknownPending`、文案 保存/创建 | ✅ |

#### 6. 候选选择（发布人/成员；:1387-1531，四处复用归一）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 成员候选接口 | :1395-1400 | `GET …/member-candidates` params `{periodType, periodKey, page, pageSize:20}`（周期双键必填） | ✅ |
| 发布人候选接口 | :1424-1427 | `GET …/publisher-candidates` params `{page, pageSize:20}`（无周期键） | ✅ |
| 分页解析 | 模型 :135-147 | `parseCandidatePage`：page/pageSize/total/hasNext 按返回值原样承接 | ✅ |
| 累计合并 | 模型 :184-202 | `mergeCandidatePage` 按 String(staffId) 去重保持服务端顺序 | ✅ |
| 展示行 | 模型 :215-230 | `candidateRowsForDisplay`：累计行 + 不在累计中的已选行（保留服务端事实） | ✅ |
| 关键字过滤 | 模型 :242-251 | 对 name+staffId 不区分大小写子串匹配；搜索态激活时计数文案「筛选出 N 人」/否则「共 N 人」（:371、:432） | ✅ |
| 加载更多 | :370-379,:431-441 | `hasNext && !loading && !searching` 时渲染 | ✅ |
| 错误行 | :380,:441 | 权限失败→「无权限读取发布人候选/员工候选」否则 messageOf；普通编辑器无重试按钮 | ✅ |
| 勾选/移除 | :1516-1531 | `toggleCandidateSelection` 返回新 map；chips close 删除 | ✅ |
| chips | :345-356,:403-414 | 「已选 N 人」；发布人 chip 按 `publicationPermissionValid===false` danger 否则 success；成员 chip 恒 success | ✅ |
| 失效发布人警示 | :333-344 | `findInvalidConfiguredPublishers(selectedPublisherRows)`（模型 :260-265）非空时 warning「以下已配置发布人的发布权限已失效，后端保存时仍会重新校验」+逐人列表 | ✅ |
| 成员候选"当前发布组"列 | :427-429 | `formatGroupIdentities(row.groups)`（模型 :286-293） | ✅ |
| 权限失效人名规则 | 模型 :303-308 | `displayPersonName` 无权威名→「未知」，绝不 #staffId 充名 | ✅ |

#### 7. 恢复弹窗（模板 457-804、脚本 1775-2415）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 入口与互斥 | :1787-1800 | `canWrite` 守卫；编辑 unknownPending→「保存结果未确认，请先处理后再恢复发布组」；saving→「正在保存，请稍候」；先 `closeEditor()` 再开弹窗并 `retryRecoveryPeriods()` | ✅ |
| unknown 警示 | :470-481 | 「恢复执行结果未知」+「网络异常导致无法确认恢复是否已执行。原命令已冻结，请使用相同参数重试。」+ loading=`recoveryExecuting` 重放按钮 | ✅ |
| 成功警示 | :483-498 | 「发布组恢复已执行」；四项计数 `createdGroupCount/affectedConfigCount/affectedResultCount/affectedMemberCount`；提示通知原发布人去「结果待发布」；按钮「前往结果待发布」→ push `/performance/results/publication`（:2412-2415） | ✅ |
| 弹窗级错误 | :500-510 | `recoveryError && !unknownPending`；`recoveryPeriodLoadFailed` 时带「重试」`retryRecoveryPeriods` | ✅ |
| 草案校验错误 | :512-523 | `recoveryErrors` ul 列表 | ✅ |
| 目标期发现 | :1801-1826 | 专用 `discoverPeriods({entryClass:'HISTORY'})`（:858）；`recoverySeq` 防串扰（过期响应丢弃 :1811,:1819）；过滤非法项（:1813-1815）；无预选（预览是服务端写）；失败：`periodLoadFailed=true`、error=权限?「无权限读取考核周期」:messageOf(error,'读取考核周期失败，请稍后重试') | ✅ |
| 目标期步 | :526-545 | 「恢复目标期」select（disabled=busy、loading、change→`handleRecoveryPeriodChange`）+「恢复只调整目标考核期里尚未发布的发布组。能否恢复，以预览结果为准。」 | ✅ |
| 目标期解析 | :1045-1056 | `periodType\|periodKey` 拆分双键，不完整→null 身份 | ✅ |
| 换期重置 | :1827-1850 | 失效预览；result=null；errors 清空；draft=[]；idx=0；清候选；`recoverySeq++` 后并行三载（种子组+成员候选+发布人候选） | ✅ |
| 种子草案 | :1882-1934 | `listPublicationGroups` pageSize=50（:860）全量翻页（hasNext 逐页续拉 :1914-1918）；`recoveryGroupFromListRow`：`{name, publisherIds[], staffIds[], publisherRows{}, memberRows{}}`（发布人保留 publicationPermissionValid）；seq 过期丢弃；失败 error=权限?「无权限读取目标期发布组」:messageOf(error,'读取目标期发布组失败，请稍后重试') | ✅ |
| 组页签 | :551-575 | `{{name\|\|'未命名组'+(idx+1)}}（{{staffIds.length}}人）`；新增发布组（locked 禁）；`draft.length>0` 时「删除当前组」 | ✅ |
| 新增/删除组 | :2151-2168 | 新增推空组并激活最后一个；删除 splice 后 `idx=min(idx, max(len-1,0))`；两者均 `recoveryDraftChanged` | ✅ |
| 组编辑区 | :577-711 | 名称 maxlength 100（@input→draftChanged）+ 双候选区（发布人（当前组）/员工成员（当前组），max-height 220，错误行带「重试」：恢复候选错误显式重试 `retryRecovery{Publisher,Member}Projection`） | ✅ |
| 草案变更失效预览 | :1855-1859 | 任何草案变更 `if (!recoveryResult) invalidateRecoveryPreview()`；已成功执行的结果保持展示并锁定 | ✅ |
| 候选恢复语义 | :1161-1176,:2022-2146 | 泵闸门 `PumpActive`（首请求起至整轮尝试结束 :2043-2046）；输入处理器带 `!error && !pumpActive`（:2025-2027）；watcher 同（:1166-1175）；重试按最后成功页续拉：首页未成功→从第 1 页重启，否则续缺失页（:2066-2083）；`projectionComplete` 仅在成功响应无后页或整泵成功无错无后页时置位（:1967-1970,:2050-2053）；只有属主轮次释放泵闸门（:2057-2064） | ✅ |
| 预览请求 | :2248-2291 | 守卫 canPreview；`validateRecoveryDraft`（模型 :471-512）失败→`recoveryErrors=errors.map(message)`；成功→`buildRecoveryPreviewPayload`（`{commandDraft:{period,groups}}`，模型 :428-438，无 Idempotency-Key）；round=seq 过期丢弃（仅清 previewing）；`parseRecoveryPreviewData` + 绑定快照 `recoveryPreviewRequestOf(period,draft)`；解析失败→「预览响应无效，请稍后重试」；失败文案 `recoveryFailureText` | ✅ |
| 预览事实区 | :735-743 | 目标期 label（targetCycle）+ 影响员工/配置/待发布结果/成员计数 + `previewAuthority` 时「授权有效期至 {expiresAt\|\|'-'}」 | ✅ |
| 预览双表 | :745-771 | 当前分组：组名/状态/生效周期(`effectivePeriodKey\|\|'-')/引用来源(`config→配置, member→成员, result→结果, 其余 '-' :1781-1786`)；拟恢复分组：组名/发布人数/成员数 | ✅ |
| blockers / 可执行 | :773-790 | blockers 非空→error「当前草案不能执行恢复」逐条；否则 executable && previewAuthority→success「预览可执行：确认执行前请勿修改草案」 | ✅ |
| 执行守卫 | :1115-1134 | canExecute = !busy && !result && preview.executable && preview.previewAuthority && `recoveryPreviewMatchesDraft`（JSON 快照比较，模型 :586-590） | ✅ |
| 执行确认 | :2292-2305 | confirm warning「确认对该考核期执行发布组恢复？恢复将重组目标期未发布关系，不发布成绩、不修改任何分数。」 | ✅ |
| doRecoveryExecute | :2306-2345 | 新幂等键；`buildRecoveryExecutePayload(period, draft, previewAuthority.ref)`（模型 :449-458，previewAuthority 为字符串引用）；冻结 `recoveryUnknownCommand={body 深拷贝, idempotencyKey}`；成功→result=data、失效预览、`loadList()`；unknown→pending 保留命令；stale→失效预览+「预览授权已失效，请重新生成预览后再执行」；其余 recoveryFailureText('执行恢复失败，请稍后重试') | ✅ |
| replayRecoveryUnknown | :2346-2373 | 同 body/键重放，分支同上 | ✅ |
| 关闭守卫/复位 | :2374-2411 | unknownPending→「恢复结果未确认，请先使用相同参数重试」；executing\|\|previewing→「正在执行，请稍候」；closed 后 `recoverySeq++` 全量复位（守卫保证 unknown 态到不了这里） | ✅ |
| busy/locked | :1058-1065 | busy=periodLoading\|\|draftLoading\|\|previewing\|\|executing\|\|unknownPending；locked=busy\|\|Boolean(result) | ✅ |
| footer | :794-803 | 取消 disabled=`executing\|\|unknownPending`；主按钮 loading=executing、disabled=`!canExecute`、文案「确认执行恢复」 | ✅ |

#### 8. 接口与幂等键/版本语义汇总（契约零改动）

| 接口 | 方法与路径 | 幂等/版本语义 | 旧依据 | 打勾 |
|---|---|---|---|---|
| 列表 | GET `/performance/appraisal/v2/publication-groups` | 读 | publicationGroupApi.js:54-63 | ✅ |
| 成员候选 | GET `…/member-candidates` | 读；周期双键 | :81-90 | ✅ |
| 发布人候选 | GET `…/publisher-candidates` | 读；无周期键 | :107-116 | ✅ |
| 创建 | POST `/publication-groups` | 每命令新 `Idempotency-Key`；**无 expectedVersion** | :136-146；模型 :95-110 | ✅ |
| 更新 | PUT `/publication-groups/{groupId}` | 每命令新键；`expectedVersion`=列表行聚合 version | :167-177；模型 :122-126 | ✅ |
| 恢复预览 | POST `…/recovery/preview` | **无 Idempotency-Key**（A 类预览写卡） | :196-204 | ✅ |
| 恢复执行 | POST `…/recovery` | 每命令新键；unknown 同键同载荷重放；`previewAuthority`=服务端签发 ref 字符串 | :221-231；模型 :449-458 | ✅ |
| 周期发现 | GET `…/periods/discover`（页面 CONFIG / 恢复 HISTORY） | 读；共享层注入 `discoverPeriods` | schemeApi.js；periodDiscoveryEntryClass.js | ✅ |

全部走 `preserveResultError:true + showError:false`（读操作页面分类拒绝态），与旧 httpAdapter 语义一致。

### 三、差异汇总（G7）

#### D17 修复项（纯前端缺陷，行为等价或增强，均在旧源码有据）

1. **openCreate/openUpdate 守卫弱于按钮闸门**：旧 :1278、:1292 仅判 `!this.canWrite`，弱于按钮渲染闸门 `canWriteSelectedPeriod`（:94、:124、:143、:203）。新实现统一为 `canWriteSelectedPeriod` 同一闸门（周期无效/不可写周期内拒绝打开编辑器），按钮与动作一致。
2. **普通编辑器候选泵乐观置位 `projectionComplete`**：旧 :1476、:1500 在泵启动**前**置 `publisherProjectionComplete=true`，且泵错误被 `.catch(()=>null)` 吞掉——中途失败后投影被误标完成，搜索只覆盖已载页且无显式重试途径；旧 :1151-1159 的 loading watcher 未查 `error/pumpActive` 可能重复起泵。新 `useCandidateStream` 采用恢复版语义（旧 :2038-2146）：`PumpActive` 闸门、错误显式重试（`retryProjection` 按最后成功页续拉）、`projectionComplete` 仅在成功无后页或整泵成功时置位、watcher 带 `!error && !pumpActive` 守卫。普通编辑器面板随之获得与恢复面板一致的重试按钮（旧普通编辑器错误行无重试按钮 :380/:441——补齐为与恢复一致，属缺陷修复）。
3. **新 http 层拒绝形状归一**：旧 httpAdapter 对保留失败以**裸 Result** reject（旧 `common/js/http/axios.js:58`），页面谓词 `reasonOf/isStaleVersionError/isFrozenError/isUnknownResultError` 直接消费；新 `src/core/http/instance.ts:166` 以 `BusinessError`（原始 Result 在 `.raw`）reject，`reasonOf` 读 `.data.reasonCode`（`performance-shared/resultReasons.ts:105-111`）将取不到值。本组以模块内纯函数 `preservedResultOf`（`models/publication-group-errors.ts`）把 BusinessError 归一化回保留 Result 后再喂共享谓词，恢复旧分类语义；附带修复传输失败误判：旧传输失败 reject 无数值 code → `isUnknownResultError`=true（冻结重放），新层传输失败也包成 BusinessError（数值 code）→ 需对 raw 判定方能保持「未知结果→同键重放」旧语义。**该错位属跨组共性问题，已上报候选问题**（兄弟组 useSchemeLifecycle 直接以 error 消费谓词，运行期分类会静默失效，见候选问题 C8）。
4. **`RecoveryExecuteBody.previewAuthority` 类型修正**：`src/api/performance-v2-settings/types-publication.ts:177-181` 原声明为对象 `PreviewAuthority`，与旧 wire 契约不符——旧 `buildRecoveryExecutePayload` 产出 `previewAuthority: String(ref\|\|'')` 字符串引用（publicationGroupModel.js:449-458）且旧 API JSDoc 明言 body 携带 "the previewAuthority ref"（publicationGroupApi.js:213-216）。已将该字段类型改为 `string`（任务卡 §6 允许修改 `src/api/performance-v2-settings/**`），实际发送载荷零改动。
5. **死代码清理**：`recoveryPeriodError` 为死字段（:925/:1806/:1822/:2395 恒 null，从未读到非空值），新实现不保留该字段；`selectedPeriodValue` 空 setter（:974-976）以「计算属性 get + 空 set + @change 处理器」同形承接（候选问题 C5 已登记原样行为）。

#### 工程分解说明（非行为差异）

1. **超 400 行门禁的内部分解**：ask 指定的 4 个 composable 若单文件承载将突破 D18 max-lines（初版 useGroupEditor 550 / useRecoveryFlow 647 代码行），按"同一状态机、内部分解"拆出 4 个内部文件，公开行为与门面不变，均有单测覆盖：`composables/useGroupEditorSubmit.ts`（提交管道/stale 刷新链）、`composables/useRecoveryCommands.ts`（预览/执行命令管道）、`composables/useRecoveryCandidateArea.ts`（恢复目标期候选区）、`models/recovery-draft.ts`（草案行纯助手）。
2. **vue/no-mutating-props 合规**：控制器门面经 prop 传入弹窗组件，模板 v-model 采用 `const xxx = computed(() => props.xxx)` 别名惯例（同 T-0033 project-ledger 写法，见 `LegalBaseSection.vue:22-25`）；流关键字/草案字段回写另提供 `setKeyword/setDraftName/setPeriodValue/setActiveGroupName` 方法，无 eslint-disable。
3. **旧普通编辑器候选流无重试按钮**（:380/:441）按差异汇总 D17-2 补齐为与恢复面板一致（CandidatePickerPanel `retryable` 统一启用）。

#### verify 第 2 轮 build 门禁修复记录（G7 名下部分）

verify 失败步为 `pnpm build`（`vue-tsc -b`）。关键发现：**`pnpm typecheck`（`vue-tsc --noEmit`）跑在 solution 形 tsconfig.json（`files: []`）上是空检查**——verify 链里真正对 .vue 模板做 Element Plus prop 严格类型检查的只有 build 步。G7 名下错误已全部清零，共 6 类：

1. **`size="mini"` → `size="small"`**（16 处）：Element Plus 2.x 已移除 mini 档位（合法值 `''|small|default|large`），旧页面 mini 承接自 Element UI/EP-beta 时代。视觉近似降档，属 D17 纯前端适配。
2. **el-tag/el-button 类型字面量化**：CandidatePickerPanel `chipType` 返回值、GroupListTable 状态 tag 经 `statusTagType` 收窄为 `'success'|'info'`（parseGroupStatus 仅产出这两种，模型 `GroupStatusView.type: string` 不动——地基文件不修改）。
3. **候选面板 payload 类型**：`displayRows/selectedRows/toggle` 由 `Record<string, unknown>` 改为 `CandidateRow`（消除 TS2345，消除 el-table slot `scope.row: DefaultRow` 向下传递的 4 处同型错误，模板内 `as CandidateRow` 断言）。
4. **类型再导出归位**：`RecoveryDraftRow` 导入改指 `models/recovery-draft.ts`；`RecoveryPreviewModel` 改指 `models/publication-group-recovery.ts`；共享类型（EditorMessager/EditorConfirmBox/UnknownGroupCommand/UseGroupEditorOptions）全部移入 `useGroupEditorSubmit.ts` 单向承载，消除 useGroupEditor↔useGroupEditorSubmit 循环导入（TS2459/TS2303）。
5. **`formatRecoveryReference` 补齐**（useRecoveryFlow.ts:51-63，上轮缺口修复已就位）：旧 :1781-1786 的 referencedAs→「配置/成员/结果」映射。
6. **api 注入参数类型对齐**：`UseRecoveryFlowOptions.api.listMemberCandidates/listPublisherCandidates` 由 `Record<string, unknown>` 改为 `MemberCandidatesQuery/PublisherCandidatesQuery`（strictFunctionTypes 参数逆变）。
7. **spec mock 类型**：零参 `vi.fn(function () {...})` 改 `vi.fn<(params?: ...) => Promise<unknown>>()` 泛型形式（同 use-department-schemes.spec.ts:37 仓库惯例），修 TS2493 元组索引与 TS2352；`useGroupList` spec 的 `getPeriod` 显式可空返回类型。

#### build 门禁剩余错误（兄弟组文件，G7 只读未触碰）

build-r6 共余 66 个 `error TS` + 1 个 lint error，全在非 G7 文件，需归属组修复（清单供派单）：

- G5：`components/employees/PaginatedOptionSelect.vue:4`（TS2322 unknown→EP prop）、`views/PreflightView.vue`×7、`use-preflight.spec.ts:61`、`employees/BatchConfigDialog.vue:51` **lint error**（vue/no-deprecated-filter，本轮新引入）＋BatchConfigDialog TS2322
- G2：`components/schemes/{Department,Personal}SchemeDetailDrawer.vue`（v-for key PropertyKey）、`models/scheme-membership-model.ts`×11（'row' possibly null）
- G3：`models/mutual-relation-model.ts`×8（'matrix' possibly null）、`models/department-config-{tree,validate}.ts`×8（DirectoryRow/HierarchyConflictRow 互斥类型）
- G1：`models/completeness-groups.ts`×6（summary possibly null）、`employee-config-{display,validation}.ts`×4、`template-scheme-options.ts`×1、specs `api-contract`×1/`models-dept-pub`×4/`models-employee-scheme`×14

另：`[@vue/compiler-sfc] v-model cannot update a const reactive binding 'form'`（warnOnce，不构成失败）来自已合入的 `flow/holiday/HolidayApplyView.vue:141` 与 `project-contract/ContractStandingEditDialog.vue:175` 等的 `v-model="form"` 整体绑定写法，非 G7 引入。

> **拼装注记**：上列「剩余错误」为 G7 分节定稿（2026-11-11 23:01，本卡各分节中最晚）时点的 build-r6 记录，仅证明当时其余分组文件存在待修错误；归属组是否已在其各自会话内清零，以脚本统一执行 `pnpm verify` 的结果为准（本拼装会话未运行 build/verify，见第十节）。

#### 候选工程问题（G7 证据补录）

**`pnpm typecheck`（`vue-tsc --noEmit`）是空检查**：根 tsconfig.json 为 solution 形（`{ "files": [], "references": [tsconfig.app.json, tsconfig.node.json] }`，tsconfig.json:1-5），`vue-tsc --noEmit` 在其上不做任何文件检查；verify 链中真正对 `.vue` 模板做 Element Plus prop 严格类型检查的只有 build 步的 `vue-tsc -b`。G7 实证：第 2 轮 `pnpm run typecheck` exit 0 与 `pnpm run build` exit 1（31 个 G7 模板类型错误）并存——类型错误完全穿透 typecheck 步，直到 build 才拦截。建议工程卡把 typecheck 改为 `vue-tsc -b --noEmit`（或等效项目引用检查），使失败左移；主控裁定。

#### T-0041 边界项

1. 「前往结果待发布」push `/performance/results/publication`（旧 :2412-2415）：该路由属办理域（T-0039/T-0040 范围），**不在本卡**；新实现原样 `router.push`，由全局路由占位承接，不新增本模块路由。
2. 模板管理 `/performance/settings/templates` 与 templateApi 不属本组（T-0041），本组未触碰。

#### 保持旧行为的候选问题（只登记不擅改）

见交付汇报 issues 清单（C1~C10）；其中 C6（旧"发布人重复"复用 `PERF_PUBLISHER_PERMISSION_INVALID`）在共享模型 `publication-group-core.ts:139-163` 已按口径原样保留映射（`submitEditor` 字段映射仍将其归入 publishers 区，旧 :1560-1562）。相关条目已并入第十二节候选旧问题清单。

---

## 九、接口契约零改动核验（`src/api/performance-v2-settings/`）

> **数量口径说明**：任务口径为「38 函数清单」；拼装会话以 `grep -n "^export function"` 实测该目录共 **40 个导出函数**（`index.ts:24-65` 聚合出口面一致），多出的 2 个为 `mutualRelation.ts` 的 `getMutualRelations`/`saveMutualRelations`（互评关系读/写接口，按任务卡 §4.2「7 页实际用到的全部」口径纳入交付）。本表如实全列 40 项；其中 `generateIdempotencyKey` 为纯工具函数（非 HTTP 接口），若按「HTTP 接口」口径计数则为 39 个。
> **打勾依据**：本会话对方法/路径/幂等键头的 grep 实测（`grep -n "method: \|url: \|Idempotency-Key"`）+ `tests/unit/modules/performance-v2-settings/api-contract.spec.ts`（48 用例，对照旧 `src/api/performanceV2/*.js`）+ 各分节契约表（二-6 / 三-D / 四-J / 五-接口契约 / 七-F / 八-8）。
> 路径前缀：`V2_BASE_PATH = '/performance/appraisal/v2'`（如 `departmentConfig.ts:26`、`templates.ts:24`、`employeeConfig.ts:30`；对照旧 `schemeApi.js:21` 同值），下表以 `…` 省略该前缀。

| # | 文件 | 函数 | 方法与路径 | 幂等键头 / 备注 | 打勾 |
|---|---|---|---|---|---|
| 1 | scheme.ts | `discoverPeriods` | GET `…/periods/discover`（仅 entryClass/periodType 合法键） | 读 | [x] |
| 2 | scheme.ts | `listPersonalSchemes` | GET `…/schemes/personal`（periodType/periodKey/status/page/pageSize） | 读 | [x] |
| 3 | scheme.ts | `getPersonalScheme` | GET `…/schemes/personal/{schemeId}`（query.version 只读历史） | 读 | [x] |
| 4 | scheme.ts | `createPersonalScheme` | POST `…/schemes/personal` | Idempotency-Key | [x] |
| 5 | scheme.ts | `updatePersonalScheme` | PUT `…/schemes/personal/{schemeId}`（body.expectedVersion=rootVersion） | Idempotency-Key | [x] |
| 6 | scheme.ts | `enablePersonalScheme` | POST `…/schemes/personal/{schemeId}/enable`（confirm:true） | Idempotency-Key | [x] |
| 7 | scheme.ts | `disablePersonalScheme` | POST `…/schemes/personal/{schemeId}/disable`（reason） | Idempotency-Key | [x] |
| 8 | scheme.ts | `deletePersonalScheme` | DELETE `…/schemes/personal/{schemeId}`（携带请求体） | Idempotency-Key | [x] |
| 9 | scheme.ts | `listDepartmentSchemes` | GET `…/schemes/department` | 读 | [x] |
| 10 | scheme.ts | `getDepartmentScheme` | GET `…/schemes/department/{schemeId}` | 读 | [x] |
| 11 | scheme.ts | `createDepartmentScheme` | POST `…/schemes/department`（body 含 threshold） | Idempotency-Key | [x] |
| 12 | scheme.ts | `updateDepartmentScheme` | PUT `…/schemes/department/{schemeId}`（expectedVersion=rootVersion） | Idempotency-Key | [x] |
| 13 | scheme.ts | `enableDepartmentScheme` | POST `…/schemes/department/{schemeId}/enable` | Idempotency-Key | [x] |
| 14 | scheme.ts | `disableDepartmentScheme` | POST `…/schemes/department/{schemeId}/disable` | Idempotency-Key | [x] |
| 15 | scheme.ts | `deleteDepartmentScheme` | DELETE `…/schemes/department/{schemeId}`（携带请求体） | Idempotency-Key | [x] |
| 16 | schemeMembership.ts | `listPersonalSchemeMembers` | GET `…/schemes/personal/{schemeId}/members`（periodType/periodKey 双必填；preserveResultError 供分类 denied/retryable） | 读 | [x] |
| 17 | schemeMembership.ts | `transferPersonalSchemeMembers` | POST `…/schemes/personal/transfer`（period/targetSchemeId=enabledVersionId/items[{staffId,expectedVersion}]） | Idempotency-Key | [x] |
| 18 | departmentConfig.ts | `getDepartmentConfig` | GET `…/departments/config`（periodType/periodKey 显式查询） | 读 | [x] |
| 19 | departmentConfig.ts | `saveDepartmentParticipation` | PUT `…/departments/{orgId}/participation`（orgId encodeURIComponent；body={period,enabled,schemeId,evaluators,expectedVersion}） | Idempotency-Key | [x] |
| 20 | departmentConfig.ts | `saveDepartmentEvaluators` | PUT `…/departments/{orgId}/evaluators`（body={period,evaluatorIds,expectedVersion}） | Idempotency-Key | [x] |
| 21 | employeeConfig.ts | `listEmployeeConfigs` | GET `…/employee-configs`（status/staffName 仅非空附加） | 读 | [x] |
| 22 | employeeConfig.ts | `getEmployeeConfig` | GET `…/employee-configs/{staffId}` | 读 | [x] |
| 23 | employeeConfig.ts | `saveEmployeeConfig` | PUT `…/employee-configs/{staffId}`（expectedVersion=GET 聚合 version） | Idempotency-Key | [x] |
| 24 | employeeConfig.ts | `batchEmployeeConfigs` | POST `…/employee-configs/batch`（operations 仅 staffId+patch；版本归 expectedVersionByStaffId） | Idempotency-Key | [x] |
| 25 | preflight.ts | `getCycleDetail` | GET `…/cycles/{periodKey}?periodType=`（periodKey encodeURIComponent） | 读 | [x] |
| 26 | preflight.ts | `runPreflight` | POST `…/cycles/{periodKey}/preflight`（body 仅 `{expectedVersion}`；键必传不回退生成） | Idempotency-Key | [x] |
| 27 | publicationGroup.ts | `listPublicationGroups` | GET `…/publication-groups`（status 过滤非空才携带） | 读 | [x] |
| 28 | publicationGroup.ts | `listMemberCandidates` | GET `…/publication-groups/member-candidates`（周期双键必填） | 读 | [x] |
| 29 | publicationGroup.ts | `listPublisherCandidates` | GET `…/publication-groups/publisher-candidates`（无周期键） | 读 | [x] |
| 30 | publicationGroup.ts | `createPublicationGroup` | POST `…/publication-groups`（创建体无 expectedVersion） | Idempotency-Key | [x] |
| 31 | publicationGroup.ts | `updatePublicationGroup` | PUT `…/publication-groups/{groupId}`（expectedVersion=列表行聚合 version） | Idempotency-Key | [x] |
| 32 | publicationGroup.ts | `previewPublicationGroupRecovery` | POST `…/publication-groups/recovery/preview`（A 类预览写卡，commandDraft 携带） | **无 Idempotency-Key**（旧契约如此） | [x] |
| 33 | publicationGroup.ts | `executePublicationGroupRecovery` | POST `…/publication-groups/recovery`（previewAuthority=服务端签发 ref 字符串） | Idempotency-Key | [x] |
| 34 | directory.ts | `getOrganizationTree` | GET `/sm/org/tree` | 读 | [x] |
| 35 | directory.ts | `getOrganizationDetail` | GET `/sm/org/info`（params orgId；失败返回 null） | 读 | [x] |
| 36 | directory.ts | `listStaffCandidates` | GET `/staff/base/page`（state:1/deleteMark:0/valid:0/hasUser:true 由 api 层固定注入；Result 成功但 data 空时以 `{list:[],total:0}` 同构兜底） | 读 | [x] |
| 37 | templates.ts | `listTemplates` | GET `…/templates`（无 status 过滤；**仅迁此只读列表**，其余模板接口归 T-0041） | 读 | [x] |
| 38 | mutualRelation.ts | `getMutualRelations` | GET `…/mutual-relations` | 读 | [x] |
| 39 | mutualRelation.ts | `saveMutualRelations` | PUT `…/mutual-relations`（body={period,relations,expectedVersion}；relations 为全量有序对 `{evaluatingOrgId,evaluatedOrgId}`） | Idempotency-Key | [x] |
| 40 | idempotencyKey.ts | `generateIdempotencyKey` | 纯工具函数：UUID v4（crypto.randomUUID + 旧浏览器回退），对照旧 `idempotencyKey.js:10-21` | 非 HTTP 接口 | [x] |

**原样保留的旧契约特征**：

- `runPreflight` 幂等键必传、不回退生成（`preflight.ts:52` JSDoc；与旧 preflightApi.js 口径一致，旧防御缺失已登记第十二节 #2）。
- 恢复预览无幂等键、恢复执行带 `previewAuthority` 字符串引用（`publicationGroup.ts:10-11,136,154`；G7 差异 4 将 api 类型字段修正为 `string`，发送载荷零改动）。
- 方案删除为 DELETE 携请求体（`scheme.ts:200-203,335-338`）。
- `createPublicationGroup` 无 expectedVersion、`updatePublicationGroup` 用列表行聚合 version（模型 :95-110/:122-126）。
- `listStaffCandidates` 固定注入 `state:1/deleteMark:0/valid:0/hasUser:true`（directory.ts，对照旧 directoryApi.js:21-34，见四-J）。
- `listEmployeeConfigs` 运行时附加 `staffName`（不在旧 JSDoc 契约记载内，照发；G4 差异 10、第十二节 #28）。
- `MutualRelationsSaveBody.relations` 类型注释沿旧 JSDoc 内部命名笔误 `{sourceOrgId,targetOrgId}`，线上字段为 `{evaluatingOrgId,evaluatedOrgId}`（G3 差异 17、第十二节 #25）。
- 周期发现 resolve 完整 Result 供共享层解析（`scheme.ts:54-72`；页面注入 `discover` 时以 `asEnvelope` 包回信封，见 G3 差异 12/14）。

---

## 十、门禁与工程规范核验

| 项 | 依据 | 核验情况 | 打勾 |
|---|---|---|---|
| 单文件 ≤ 400 行（跳过空行与注释） | `D18` / ESLint `max-lines` | 各分组分文件实跑：G1 `eslint` 0 error/warning（8 文件非空非注释 382/260/358/307/162/391/273/659 行，src 侧全部 ≤400）；G2 行数门禁自测（view 400/抽屉 314/弹窗 384/composable 176 等）；G5 418 行超限拆出 `useEmployeeEditorOptions.ts`；G7 初版 550/647 行拆 4 个内部文件（详见二/三/六/八节） | [x] |
| 无硬编码色值 | `D18` / `pnpm check:colors` | G6 实跑 `node scripts/check-hardcoded-colors.mjs` → 通过；G1/G3/G6 差异汇总逐项硬编码色→设计令牌映射（tokens.scss），见二/四/七节差异汇总 | [x] |
| 页面不直调 axios / `@/core/http` | `D18` / `no-restricted-imports` | 全部接口收口 `src/api/performance-v2-settings/`（`index.ts:24-65` 唯一聚合出口面）；G2 `eslint` 实跑含该规则 exit=0、0 errors 0 warnings | [x] |
| Prettier 格式 | `D18` | 各分组 `prettier --check/--write` 自测通过（二~八节验证记录）；本拼装会话对成品实跑 `pnpm exec prettier --write docs/checklists/performance-v2-settings.md` | [x] |
| 类型检查 | — | 各分组 `vue-tsc --noEmit` 自测通过；但 G7 第 2 轮实证该命令在 solution 形 tsconfig.json（`files: []`）上为**空检查**，模板级严格类型检查仅在 build 步（`vue-tsc -b`）生效——建议工程卡左移（八节候选工程问题，待主控裁定） | 待主控裁定 |
| 生产构建 / 全量门禁 | 任务卡 | **`pnpm verify` / 全量 vitest / build 按任务分工由脚本统一执行，本拼装会话未运行**。G7 分节记录第 2 轮 build 曾报 66 个 TS error + 1 个 lint error（均在非 G7 文件，清单见八节「build 门禁剩余错误」，G7 定稿 2026-11-11 23:01 时点状态；归属组是否已清零以脚本统一结果为准） | 待脚本统一执行 |
| 单元测试（不依赖真实后端） | `D19` / 任务卡 | `tests/unit/modules/performance-v2-settings/` 18 个 spec、**345 用例**（第十三节 glob+grep 实测）；各分组分文件 vitest 全绿（G1 19、G2 26、G6 28 等，见各节验证记录）；全量合跑本会话未执行 | [x]（分文件自测） |
| 权限码与旧页一致 | `AGENTS.md` §6 | 7 组权限码逐字符对照（见二/三/四/五/六/七/八节权限表）：`perf:scheme:read/save`、`perf:deptcfg:read/save`、`perf:empcfg:read/save`、`perf:template:read/save`、`perf:scheme:read/save`、`perf:progress:read` + `perf:preflight:run`、`perf:pubgroup:read/save`；统一 `usePermission().hasPermission`（禁用式交互与旧一致，不以 v-permission 移除节点） | [x] |
| 复用 performance-shared，不重复移植 | 任务卡 | 周期发现 `usePeriodDiscovery`（options.discover 注入 `discoverPeriods`）、错误谓词 `resultReasons`、`validation`、`formatConfigServiceHint`、`toOrgCascaderTree` 等全部复用；各节 K/复用小节逐项声明「严禁复制函数体」 | [x] |
| 逻辑与视图分离 | `AGENTS.md` §6 | 业务计算/校验/命令构造下沉 models/ 与 composables/ 纯函数；超 400 行的视图/composable 按门禁拆分（G3/G5/G7 拆分说明） | [x] |
| 中文注释与文档 | `D5` | 本核对表与各分节全部中文；代码注释与提交信息中文 | [x] |
| 并发隔离（改动面） | 任务卡 | 本会话 `git status` 实测：`src/app/router.ts`（:35 import、:234 spread 挂载）、`src/components.d.ts`（unplugin-vue-components 自动生成 +4 行 EP 组件声明 ElDrawer/ElResult/ElTimeline/ElTimelineItem，工具链副产物、非手工编辑，如实备注）、`src/api/performance-v2-settings/`、`src/modules/performance-v2-settings/`、`tests/unit/modules/performance-v2-settings/`、`docs/checklists/`（本表+分节目录）；未触碰公共层（src/core、src/components/、src/flow、src/styles、src/layouts、src/stores）、`src/modules/performance-shared`、并行兄弟模块（stat / performance-v1 / performance-v2-eval / performance-v2-hr）、package.json 与主控独占文档（migration-ledger/decisions/legacy-issues/tasks） | [x] |
| 旧问题只登记不擅改 | 红线 | 45 条候选登记（第十二节，任务下发 JSON 原样收录）；D17 修复逐条附旧源码依据（各节差异汇总）；无 eslint-disable / 无门禁规则改动 | [x] |

---

## 十一、与旧实现的差异汇总

### 一）各分节差异汇总（明细以二~八节「差异汇总」为准，此处按组归并）

| 来源分节 | 差异要点（类别见各节标注） | 详见 |
|---|---|---|
| 二（G1） | render-header→`#header` 插槽；EP 词表替换（icon/mini/text/dashed）；硬编码色→令牌；详情抽屉外壳合并（watch(visible)）；响应封套剥壳 asEnvelope；错误形态 unwrapResultError 模块内归一；组件拆分（成员面板/转移弹窗，代际 token）；schemeRowId 根 id 口径（schemeId 优先 id 兜底）；T-0041（templates 不迁）；periodDiscoveryMixin→usePeriodDiscovery；删除列图标 link+Delete | 二-差异汇总 1~11 |
| 三（G2） | D17 修复：切周期清旧行；列表迟到响应守卫；rootVersion 列头中文化（含详情 Root Version）；死 ref="form" 移除；死接线 @refresh 移除。框架适配：EP null 值→哨兵 0、text→link、mini→small、图标组件化、dashed→默认按钮。收口：formatPeriodLabel/状态映射三页同构收口一份。有意差异：部门侧无「编辑新版本」按钮；详情抽屉不加守卫；生命周期弹窗周期辅助行（共享件统一新增展示 prop）；T-0041 | 三-③ 1~11 |
| 四（G3） | 死字段 periodWriteCapability 不迁移；N+1 组织详情契约保留（登记）；周期切换二道防线保守保留；弹窗 API 形态（:visible.sync→model-value）；样式令牌映射；权限判定入口 usePermission；T-0041；周期发现显式注入形态；矩阵 stale「重新编辑」语义原样保留；深度缩进/截断等展示常量保留；弹窗宽度 scoped 化；周期发现信封 asEnvelope；失败 rejection preservedResultOf 鸭子还原；读响应剥壳 asEnvelope；Vue3 深代理对象身份差异；EP 尺寸/插槽 API；互评保存体类型注释口径（cast 承接）；拆分落点（useDepartmentEditor/useDepartmentRelations/useDepartmentDataLoader/EvaluatorCandidatePicker/RelationStaleDialogs） | 四-③ 1~18 |
| 五（G4） | 死 import getEmployeeConfig 不迁移；死状态 hasNext 不迁移；batchDialogKey 重建等价改写（弹窗在途响应作废）；EP 升级适配（visible.sync/mini/text/.native/sub-title/#append）；buildBatchPatch 抽导出纯函数；formatPeriodLabel 本地承接（与共享层 formatHandlingPeriodLabel 语义不同）；T-0041（仅 listTemplates） | 五-三 1~7 |
| 六（G5） | D17：`:staffId` 动态参数变化 watch 组合键整体重初始化（修复 created 不重跑）；周期类型/周期标签统一走模型 cycleTypeLabel（未知码不再裸露，展示层极端分支差异已登记）；isPeriodTypeMismatch 死方法+6 处内联判断收敛为单 computed；`:disabled="false"` 死绑定不迁；`$forceUpdate()` 移除；回填非数字权重归一 null（校验/徽标/载荷与旧一致）。T-0041：绑定模板弹窗改跳 templates 占位、employeeOrg 只读投影暂不落地。增量：useOptionList 新增 reset()（既有消费方零改动）、useEmployeeEditorOptions 拆分（400 行门禁） | 六-三 3.1~3.6 |
| 七（G6） | D17：冗余双状态收敛为命令快照单一来源；信封拆包沿用接口层既有适配；EP 旧用法适配（slot/extra、slot-scope、mini/medium、type=text）；硬编码色→令牌。复用与边界：usePeriodDiscovery/resultReasons（页面级四码查表保持旧函数形状）/结果面板委托地基 models/templates+general 占位承接/权限入口/CONFIG entryClass。遗留衔接缺口：reasonOf 经真实通道恒 null（见第十二节 #37） | 七-③ 三张表 |
| 八（G7） | D17：openCreate/openUpdate 闸门统一为 canWriteSelectedPeriod；普通编辑器候选泵采用恢复版语义（PumpActive 闸门/显式重试/projectionComplete 仅成功置位/补重试按钮）；BusinessError 归一 preservedResultOf（含传输失败误判修复）；previewAuthority 类型修正 string（载荷零改动）；死字段 recoveryPeriodError 清理、selectedPeriodValue 空 setter 同形承接。工程分解：4 个内部 composable/model 拆分；vue/no-mutating-props computed 别名合规。工程发现：typecheck 空检查；第 2 轮 build 修复 7 类（详见八节）。T-0041：结果待发布路由占位承接、templates 不触碰 | 八-三 各小节 |

### 二）T-0041 边界（两项，Owner 拍板）

1. **绑定模板弹窗落 `/performance/settings/templates` 占位**：旧「打开绑定模板」内嵌 TemplateEditor 弹窗（旧 `EmployeeConfigEditor.vue:1338-1349`），新版按旧闸门 `boundTemplateEntry.canNavigate`（canReadTemplate&&canSaveTemplate + 根标识可用 + periodWritable）显示按钮，点击改为 `router.push('/performance/settings/templates')`（T-0041 建设中占位路由），不 import TemplateEditor、`handleBoundTemplateEditorSaved` 不迁；「前往模板管理」保留确认弹窗后同跳转（六节 §3.2）。连带：employeeOrg 只读投影暂不落地（六节 §3.3）；Preflight 字段级修复路由 templates 与组级 general 两目标由占位承接（七节边界 4）；G7「前往结果待发布」跳办理域路由 `/performance/results/publication`（T-0039/T-0040 范围）由全局占位承接（八节 T-0041 边界 1）。
2. **仅迁 `listTemplates`**：`api/performance-v2-settings/templates.ts` 仅交付只读列表 GET `…/templates`（无 status 过滤；五节批量弹窗与六节编辑器模板下拉消费），模板管理/设计器/启停等其余接口与 `/performance/settings/templates` 路由、页面归 T-0041（`routes.ts:12-13` 注释；五-三 7、八节 T-0041 边界 2）。**模板管理章节由 T-0041 后续追加至本核对表。**

### 三）横切适配提示（建议主控统一裁定）

新 http 通道两处与共享层旧约定错位——①失败 rejection 为 `BusinessError`（原始 Result 在 `.raw`）而共享谓词读 `.data`（第十二节 #23/#37/#45）；②api 成功剥壳返回 `Result.data` 而共享解析器按完整信封取 `.data`（第十二节 #24）——各分组已在**模块内**各自适配（G1 `unwrapResultError`、G3 `asEnvelope`+`preservedResultOf`、G7 `preservedResultOf`），语义一致但实现三处并存；公共层与 performance-shared 均在本卡只读禁区，统一方案待主控/Owner 另卡裁定。

---

## 十二、候选旧问题清单（仅上报不修改，由 Owner 逐条裁定）

> 任务下发条目 JSON 原样收录，共 45 条（含跨组重复登记：#8/#42、#9/#41 为同一问题在 G1 与 G7 各自登记的版本；#23/#37、#24/#45 为同一横切错位在不同分节的表述），未做合并或改写。各分节另登记的候选问题（G2 差异、G4 候选 8~10、G5 §3.5、G7 C1~C10 等）已由任务下发 JSON 覆盖并入。

1. `frontend/src/common/js/http/http.js:61-63` —— 旧封装对所有 GET 追加随机数参数防 IE 缓存（doURLNoCache），属旧环境兼容补丁；新工程浏览器范围不含 IE（D7），新实现未承接，登记备案。
2. `frontend/src/api/performanceV2/preflightApi.js:62` —— runPreflight 的 Idempotency-Key 直接取调用方入参不回退生成，与同目录其它写函数（idempotencyKey || generateIdempotencyKey()）口径不一致；调用方漏传时 httpAdapter.js:65-70 的空值头过滤会静默跳过幂等键发出无键请求，疑似旧防御缺失（新实现保持必传签名不变，TS 层强制）。
3. `frontend/src/api/performanceV2/directoryApi.js:33` —— listStaffCandidates 在 Result 成功但 data 为空时静默以 {list:[],total:0} 兜底，可能掩盖数据异常；旧语义已原样承接（新实现同构兜底），是否收紧由 Owner 裁定。
4. `src/views/performance/v2/employees/employeeConfigModel.js:122` —— validateDepartmentImpact 在旧前端 src/** 全库零调用（grep exit 1 核实），死代码候选，本次按交付清单要求原样移植
5. `src/views/performance/v2/employees/employeeConfigModel.js:156` —— validateEmployeeConfig 同为旧页面零调用的死代码候选，原样移植未省略
6. `src/views/performance/v2/employees/employeeConfigModel.js:88-105` —— 考核人权重既非正整数又合计≠100 时累积两条同码 PERF_WEIGHT_SUM_INVALID（文案不同），疑似有意设计，保持原样
7. `src/views/performance/v2/schemes/PersonalSchemes.vue:527` —— PERF_IDEMPOTENCY_PAYLOAD_MISMATCH 未纳入 resultReasons 的 REASON_SETS，页面以 reasonOf 直等比较；移植保持同口径（useSchemeLifecycle.ts:171），后端扩充该家族码时需同步
8. `src/views/performance/v2/publicationGroups/publicationGroupModel.js:64-65` —— validateGroupForm 对"发布人不能重复"复用 PERF_PUBLISHER_PERMISSION_INVALID（发布人权限无效）错误码，语义不符；按任务口径原样保留并有单测固化（models-dept-pub.spec.ts 发布人重复用例）。
9. `src/views/performance/v2/publicationGroups/publicationGroupModel.js:586-590` —— recoveryPreviewMatchesDraft 用 JSON.stringify 做快照比较，相等性依赖对象键的构造顺序；快照与草案若构造键序不同（跨版本/手工构造）会误判漂移；旧语义原样保留并登记。
10. `src/views/performance/v2/departments/departmentConfigModel.js:100-114` —— parseDepartmentConfigResult 的周期回显一致性检查在收敛 wire（data 直接是数组）下实际不可达（数组无 period 属性），属防御性分支；非数组 data 也会抛同一错误，原样保留。
11. `src/views/performance/v2/departments/Departments.vue:716-718` —— 互评保存成功后 relationVersion 在响应缺 relationRoot.version 时用 currentVersion+1 乐观猜测，与服务端实际版本可能漂移（靠下次 GET 纠正）；按任务口径原样提纯为 nextRelationVersionAfterSave 纯函数。
12. `src/views/performance/v2/employees/templateSchemeOptions.js:135-139` —— 选项行以 record.id 作行 key，但冻结资源根字段名是 schemeId（后端 PerformanceV2SchemeResource.java:19；旧 PersonalSchemes.vue:412 取 row.schemeId；旧 schemeApi.js:68 与 :100 两处 JSDoc 对根 id 字段名表述自相矛盾），导致 key 永远回退 row-N，schemeMembershipModel.js:205 的 option.key===currentSchemeId「（当前方案）」禁用标记永不命中，源方案排除实际靠 :209-211 同目标路径兜底——已登记未擅改，新版按共享模型语义零改动移植
13. `src/views/performance/v2/schemes/PersonalSchemeDetail.vue:31` —— 关联人数提示文案与列表页（PersonalSchemes.vue:287）不一致：详情为「未来才生效的配置可能不计入」、列表为「…不计入」，两处均为旧原文，新版逐字承接未擅自统一，待 Owner 裁定
14. `src/views/performance/v2/schemes/DepartmentSchemes.vue:268` —— 切考核周期时 onPeriodChanged 仅重置页码后重载，不清上一周期的旧行/总数/详情抽屉（对照旧 PersonalSchemes.vue:330-340 的正确做法），属纯前端缺陷
15. `src/views/performance/v2/schemes/DepartmentSchemes.vue:272-289` —— loadSchemes 的 then/catch 均无 seq/周期校验，慢响应会把上一周期的行写进当前周期（对照旧 PersonalSchemes.vue:345-347 的守卫），属纯前端缺陷
16. `src/views/performance/v2/schemes/DepartmentSchemes.vue:95` —— 表格列头裸英文 rootVersion（详情 DepartmentSchemeDetail.vue:14 label "Root Version" 同类），面向用户展示未中文化
17. `src/views/performance/v2/schemes/DepartmentSchemeEditor.vue:11` —— el-form 的 ref="form" 全文从未被 $refs 消费（死代码）；在 Vue3 script setup 下字符串模板 ref 与同名 form 状态会互相覆盖导致崩溃
18. `src/views/performance/v2/schemes/DepartmentSchemes.vue:151` —— 给详情组件绑定 @refresh="loadSchemes"，但旧 DepartmentSchemeDetail.vue 从不 emit('refresh')，属死接线
19. `src/views/performance/v2/schemes/DepartmentSchemeEditor.vue:73` —— 「添加等级」按钮 type="dashed" 非旧 Element UI 合法按钮类型，实际渲染为默认白底按钮（视觉无实义）
20. `src/views/performance/v2/schemes/DepartmentSchemeDetail.vue:87` —— readOnlyVersion prop 在旧 view（DepartmentSchemes.vue:293）中恒传 null、无任何非空赋值点，属候选死参数（新版保留 prop 形态未改动）
21. `src/views/performance/v2/departments/Departments.vue:396` —— 死字段 periodWriteCapability 声明后全文无任何读取点（纯死数据），本组未迁移
22. `src/views/performance/v2/departments/Departments.vue:639-645` —— loadPageData 对每个组织逐一 getOrganizationDetail 形成 N+1 请求；契约原样保留（单点失败→detail null），仅登记由 Owner 裁定是否批量接口化
23. `src/core/http/types.ts:35-45 + src/modules/performance-shared/resultReasons.ts:53-60` —— 横切：新 http 失败 rejection 为 BusinessError（原始 Result 挂 .raw），而 T-0035 共享层谓词按旧约定读 rejection.data（旧 http.js:79 reject 的就是原始 Result 本体）——未适配页面的 stale/frozen/permission 错误分流会全部退化为'其余'分支；本组已在页面层 preservedResultOf 鸭子判定适配，建议主控横切裁定统一方案
24. `src/core/http/instance.ts:222-232 + src/modules/performance-shared/periodDiscovery.ts:252-256` —— 横切：api 层 http.request 成功剥壳返回 Result.data 本体，而共享层解析器（parsePeriodDiscovery）与已移植解析器（parseDepartmentConfigResult/parseMutualRelationEnvelope）按完整信封取 .data——直接对接必然运行期抛'响应与所选周期不一致'；本组已在页面层 asEnvelope 适配（含 discoverPeriods 注入包装），建议主控横切裁定统一方案
25. `src/api/performance-v2-settings/types-config.ts:207-218` —— MutualRelationsSaveBody.relations 注释口径为 {sourceOrgId,targetOrgId}（沿旧 mutualRelationApi.js JSDoc :52-58 内部命名笔误），线上保存体字段为 {evaluatingOrgId,evaluatedOrgId}（旧 mutualRelationModel.js:255-269、旧 JSDoc :246-248 明确禁用内部命名）——类型文档口径问题，本组 cast 承接
26. `frontend/src/views/performance/v2/employees/EmployeeConfigs.vue:711-716` —— 批量弹窗发布组选项仅取第一页 100 条（status:ENABLED, pageSize:100，无加载更多通道），启用发布组超过 100 个时其余组不可选；按任务要求保持原样（登记）
27. `frontend/src/views/performance/v2/employees/EmployeeConfigs.vue:718` —— listPublicationGroups 失败被 .catch(function(){}) 静默吞掉，发布组下拉无失败提示与重试入口
28. `frontend/src/api/performanceV2/employeeConfigApi.js:29-36` —— 列表查询参数 staffName 不在该 API 的 JSDoc 契约记载内（页面 EmployeeConfigs.vue:565-567 运行时附加），疑似后端实际支持而文档遗漏；新实现契约零改动照发
29. `frontend/src/views/performance/v2/employees/EmployeeConfigs.vue:569-591` —— loadList 无迟到响应守卫（无请求序号/周期快照校验），周期切换后慢响应可能把上一周期行写入当前列表；未获授权不擅改，保持旧行为登记（对照 G2 组 useDepartmentSchemes 的同类修复系旧 PersonalSchemes 有守卫先例的补齐，员工页无先例）
30. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:690-694` —— weightSum 徽标将非数字权重按 0 计入合计，而校验器（employeeConfigModel.js:88-105）对非数字权重直接报"权重必须为正整数"，徽标可能显示误导性绿色合计；新版保持徽标旧行为并登记待 Owner 裁定
31. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:860-890` —— 旧 bug：全部初始化在 created，:staffId 动态参数变化时组件复用、created 不重跑，页面将展示上一员工的配置；属纯前端缺陷，已按 D17 以 watch 组合键整体重初始化修复并登记（G5.md §3.1）
32. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:213-214` —— "打开绑定模板"按钮 :disabled="false" 恒假死绑定，新实现不迁（D17）
33. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:1327` —— handleEvaluatorChange 末尾 this.$forceUpdate() 为 Vue2 式强制重渲染 hack，新版校验错误为响应式 computed，无需强制刷新（D17）
34. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:495-506` —— 本地 formatCycleTypeName/formatPeriodLabel 与旧 v2 各页重复实现；新实现统一走模型 cycleTypeLabel，未知周期类型不再裸露原始码（展示层 D17 修正，G5.md §3.4）；另 :897-905 isPeriodTypeMismatch 死方法+6 处内联重复判断收敛为单个 computed
35. `src/views/performance/v2/employees/EmployeeConfigEditor.vue:989-995` —— 回填考核人行时 weight 原样保留线缆值（非数字则为表单脏值）；新版归一为 null，校验结果/徽标合计/保存载荷与旧一致，仅展示层差异已登记（G5.md §3.5）
36. `src/views/performance/v2/preflight/Preflight.vue:288-289` —— 冗余双状态：currentIdempotencyKey 与 currentCommand.idempotencyKey 各存一份并在执行/重放/成功/失败四处同步；同源赋值恒相等，属冗余（已按 D17 在新实现收敛为命令快照单一来源，核对表差异汇总登记）。
37. `src/core/http/types.ts:35-45（新工程，非旧源码）` —— 跨层衔接缺口候选：http 通道失败 reject 的 BusinessError 将原始 Result 放在 raw 属性，而 performance-shared/resultReasons.ts:105-111 的 reasonOf 读 record.data.reasonCode，运行时经真实通道到达页面时 reason 恒为 null，PERF_STALE_VERSION/PERF_PREFLIGHT_GLOBAL_BLOCKED/周期选择器族等 reason 分支固定文案将退化为 messageOf 兜底；涉及公共层与 performance-shared（均在本组只读禁区），本组保持 shared 契约消费未动、单测以契约 Result 形状验证行为，报请主控/Owner 裁定另卡修复。
38. `src/views/performance/v2/publicationGroups/PublicationGroups.vue:925` —— recoveryPeriodError 为死字段：:1806/:1822/:2395 只写 null 从未读到非空值（G7 按 D17 不保留，原样登记）
39. `src/views/performance/v2/publicationGroups/PublicationGroups.vue:969-977` —— selectedPeriodValue 计算属性 set 为空函数，选择落地全靠 @change，v-model 与 @change 双轨（新实现同形承接并登记）
40. `src/views/performance/v2/publicationGroups/PublicationGroups.vue:1214-1220` —— onPeriodChanged 切周期无条件清 statusFilter 并回第 1 页（按口径原样保持旧行为，登记待裁定）
41. `src/views/performance/v2/publicationGroups/publicationGroupModel.js:586-590` —— recoveryPreviewMatchesDraft 以 JSON.stringify 全串比较做预览漂移检测，依赖构造键序（按口径保持旧语义并登记）
42. `src/views/performance/v2/publicationGroups/publicationGroupModel.js:64-65` —— validateGroupForm「发布人不能重复」复用 PERF_PUBLISHER_PERMISSION_INVALID 权限码，语义不符；页面 :1560-1562 映射随之把重复发布人归 publishers 区（G7 按口径原样保留）
43. `src/views/performance/v2/publicationGroups/PublicationGroups.vue:1476` —— 普通编辑器候选泵启动前乐观置 projectionComplete 且 .catch 吞错（:1500 同），:1151-1159 loading watcher 又无 error/pumpActive 守卫——中途失败投影被误标完成且无重试途径（G7 按 D17 采用恢复版泵语义修复）
44. `src/views/performance/v2/publicationGroups/PublicationGroups.vue:1278` —— openCreate/openUpdate（:1292）守卫仅 !canWrite，弱于按钮渲染闸门 canWriteSelectedPeriod（:94/:124/:143/:203）——G7 按 D17 统一为同一闸门
45. `src/core/http/instance.ts:166（新仓库，跨组共性问题）` —— 保留失败以 BusinessError（原始 Result 挂 .raw）reject，而共享谓词 performance-shared/resultReasons.ts:105-111 读 .data.reasonCode，二者错位：运行期 reasonOf/stale/frozen 分类会静默失效、传输失败不再判未知。G7 以模块内 preservedResultOf（models/publication-group-errors.ts）归一化；兄弟组 useSchemeLifecycle.ts:187/:204 直接以 error 消费谓词，建议主控统一裁定

---

## 十三、单测覆盖清单

> glob `tests/unit/modules/performance-v2-settings/*.spec.ts`（拼装会话 2026-11-12 实测）：共 **18 个 spec 文件、合计 345 个用例**（用例数为 `grep -cE '^[[:space:]]*(it|test)\('` 锚定统计；各分组分文件 vitest 全绿记录见二~八节验证记录，全量合跑由脚本统一执行，本会话未跑）。**模板管理章节由 T-0041 后续追加。**

| 文件 | 行数 | 用例数 | 归属 / 覆盖要点 |
|---|---|---|---|
| `api-contract.spec.ts` | 731 | 48 | 接口层子任务：设置域接口契约对照旧 `src/api/performanceV2/*.js`（describe 实测含 discoverPeriods、个人方案 8 函数、部门方案 7 函数等） |
| `models-employee-scheme.spec.ts` | 1239 | 60 | 前置（地基）子任务：员工/方案域模型与共享件——考核人/部门影响校验、buildConfigPayload/buildBatchPayload、展示投影、绑定模板标识六态、选项状态机哨兵、scheme-membership 9 函数、useSchemeLifecycle 错误分流、useOptionList 分页合并 |
| `models-dept-pub.spec.ts` | 1129 | 38 | 前置（地基）子任务：部门配置与发布组共享模型——flattenOrganizationTree、markHierarchyConflicts/mergeDepartmentDirectory、parseDepartmentConfigResult/mapDepartmentSchemeOptions、参与/考评人草稿校验与 body、发布人重复映射固化等（describe 实测） |
| `g1-personal-schemes.spec.ts` | 749 | 19 | G1：纯函数映射/unwrapResultError 四路径/权限接线/canWriteSelectedPeriod/周期切换清空/迟到守卫/生命周期分流与幂等键/编辑器保存链（逐项见二-7 表） |
| `use-department-schemes.spec.ts` | 192 | 7 | G2：列表 composable（切周期清行、迟到守卫、筛选分页、生命周期接线） |
| `department-scheme-editor-dialog.spec.ts` | 254 | 9 | G2：部门编辑弹窗（threshold 校验、预填、提交体、错误分流） |
| `department-scheme-detail-drawer.spec.ts` | 250 | 10 | G2：部门详情抽屉（版本选择、等级表、生命周期历史） |
| `t0038-g3-departments-page.spec.ts` | 408 | 18 | G3：部门设置页（目录合并/冲突标记/三视图状态流） |
| `t0038-g3-editor-pipeline.spec.ts` | 428 | 14 | G3：编辑器提交管道（校验/命令构造/写失败分流/unknown 重试刷新/stale 复核） |
| `use-employee-configs.spec.ts` | 564 | 22 | G4：员工列表（loadList 参数/批量载荷 buildBatchPatch/错误映射/周期切换联动） |
| `editor-g5-detail-save.spec.ts` | 370 | 14 | G5：useEmployeeConfigDetail（loadDetail/verifyPeriodWritable/只读闸门）+ useEmployeeConfigSave（doSave 幂等键语义） |
| `editor-g5-options.spec.ts` | 145 | 4 | G5：选项加载编排（模板/方案/发布组/组织树） |
| `editor-g5-staff-search.spec.ts` | 165 | 6 | G5：考核人远程搜索（seq 防串扰/已选缓存） |
| `use-preflight.spec.ts` | 528 | 28 | G6：Preflight（周期详情守卫/执行命令快照/同键重放/错误分流/结果面板投影） |
| `use-group-list.spec.ts` | 157 | 7 | G7：发布组列表（装配/过滤/分页/checks 解析） |
| `use-group-editor.spec.ts` | 375 | 14 | G7：发布组编辑器（对照旧 :1276-1774：打开预置/校验/命令快照/错误映射/stale 刷新链） |
| `use-recovery-flow.spec.ts` | 403 | 14 | G7：恢复流程（目标期发现/种子草案/预览/执行/重放） |
| `use-candidate-stream.spec.ts` | 242 | 13 | G7：候选泵（PumpActive 闸门/续拉/projectionComplete 置位条件） |

---

## 十四、模板管理 `/performance/settings/templates`（T-0041；D13 路线 A 结构化设计器）

> **任务卡**：`docs/tasks/T-0041.md`｜**任务分支**：`feat/T-0041-perf-v2-templates`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0041`｜**新仓起点 commit**：`226ef53e00a70357fc65b3744a46e4d9bc46d225`（`main`）
> **旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（开工实时 `git rev-parse HEAD` 实测，与派发基准一致）
> **旧文件**：`src/views/performance/v2/templates/Templates.vue`（1924 行）、`TemplateEditor.vue`（1557 行）、`TemplateDetail.vue`（315 行）、`templateModel.js`（231 行）、`templatePresetModel.js`（238 行）、`kpi-adjustment-v1-scaffold.json`（245 行）；旧接口 `src/api/performanceV2/templateApi.js`（316 行）、`templatePresetApi.js`（233 行）
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。
> **结构权威补充**：`KPI_ADJUSTMENT_V1` 的形状/绑定/组件 id 规则另只读核对后端 `src/main/java/com/hongfa/oa/app/modules/performance/binding/PerformanceV2KpiAdjustmentV1Binding.java`（`FIXED_NAMES_ORDER:59-70`、业务件类型白名单 `:79-84`、布局件白名单 `:91-95`、id 文本非空唯一 `:528,543,660-676`、4n+14 且 n≥1 `:559-573`、位置名策略 `:585-632`）与 `api/v2/view/PerformanceV2TemplateResource.java:20`（根 id 字段名 `templateId`）——后端只读参考，不修改。

### ① 路由行

| 路由路径 | 路由名 / meta.title | 旧文件:行 | 新组件 | 打勾 |
|---|---|---|---|---|
| `/performance/settings/templates` | `PerfV2Templates` / 考核表模板管理 | 旧 `src/router/performance/index.js:316-323`（path :317，name :318，meta.label :320-322；父路径 `/performance` :86，component :35/:319） | `src/modules/performance-v2-settings/views/TemplatesView.vue`（路由记录追加于 `src/modules/performance-v2-settings/routes.ts` children 末位，对齐旧顺序：publication-groups 之后） | ☑ |

**路由注册形态说明**：

- 新仓 `/performance/settings` 父路由与 spread 挂载由 T-0038 交付（`src/app/router.ts:37` import + `:241` `...performanceV2SettingsRoutes`）。**本卡 `src/app/router.ts` 零改动**：路由记录写在模块 `routes.ts` 内经既有 spread 自动挂载；若再往 `router.ts` 追加一条显式记录会与 spread 形成重复路由（Vue Router 同名冲突）。此为实现方式说明，任务卡 §6「允许修改 `src/app/router.ts`（仅追加本路由）」在本卡为**无需改动**，特此注明。
- 周期发现 entryClass：`settings/templates` 已在 `src/modules/performance-shared/periodDiscoveryEntryClass.ts:29` CONFIG 表中（T-0035 移植），页面经 `usePeriodDiscovery` 自动携带 `?entryClass=CONFIG`，与旧 `periodDiscoveryEntryClass.js:27` 一致；推送目标另走 `entryClass=HANDLING`（旧 `Templates.vue:1525`）。
- `routes.ts:12-13` 原「严禁在本模块新增 templates 路由」注释由本卡改写为 T-0041 已落地说明（T-0038 拆卡边界的收口）。

### ② 逐项核对表

> 新实现位置缩写：`view` = `views/TemplatesView.vue`；`tmodel` = `models/template-model.ts`；
> `kpimodel` = `models/kpi-adjustment-structure.ts`；`pmodel` = `models/template-preset-model.ts`；
> `scaffold` = `models/kpi-adjustment-scaffold.ts`（以 TS 字面量承载旧 `kpi-adjustment-v1-scaffold.json`，JSDoc 记录旧文件 SHA-256；**非字节级复制**，原因见 ⑦ #4）；
> `ulist` = `composables/useTemplateList.ts`；`ulife` = `composables/useTemplateLifecycle.ts`；
> `upush` = `composables/useTemplatePush.ts`；`upre` = `composables/useTemplatePresets.ts`；
> `udesigner` = `composables/useTemplateDesigner.ts`（+ `templateDesignerCommands.ts`）；
> `usource` = `composables/useTemplateSources.ts`；
> `api` = `src/api/performance-v2-settings/{templates,templatePreset,types-template}.ts`；
> `tbl` = `components/templates/TemplateTable.vue`；`fbar` = `components/templates/TemplateFilterBar.vue`；
> `detail` = `components/templates/TemplateDetailDialog.vue`；`lifedlg` = `components/templates/TemplateLifecycleDialog.vue`；
> `pushdlg` = `components/templates/TemplatePushDialog.vue`；`preset` = `components/templates/PresetPanel.vue`；
> `predlg` = `components/templates/PresetDisableDialog.vue`；
> `designer` = `components/template-designer/TemplateDesignerDialog.vue`；
> `kpieditor` = `components/template-designer/KpiStructureEditor.vue`；
> `preview` = `components/template-designer/DesignerPreviewPanel.vue`；
> `srcdlg` = `components/template-designer/TemplateSourcePickerDialog.vue`。

#### 1. 页面骨架与权限（旧 `Templates.vue`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:8-12 | 页头标题「考核表模板管理」+ 管理模式 `el-radio-group`（`TEMPLATE`=考核模板 / `PRESET`=标准母版，size small，`:disabled="!canRead"`，默认 TEMPLATE） | view（同一 radio-group，v-model 管理模式） | ☑ |
| 2 | Templates.vue:14-30 | 周期选择器：仅 `pageMode==='TEMPLATE' && periodReady && items.length>0` 渲染；`value = periodType + '\|' + periodKey`；label=`formatPeriodLabel`；`:disabled="!canRead"` | view + ulist（`selectedPeriodValue` 计算属性） | ☑ |
| 3 | Templates.vue:57-63 | 无读权限 → `el-result`「无访问权限」+ 返回 `$router.go(-1)` | view（无权限面板 + routerBack） | ☑ |
| 4 | Templates.vue:35-54 | 周期三态：loading（`加载周期信息...`）/ error（alert + 重试 `loadDiscoveredPeriods`）/ 无周期（`当前无可用考核周期` + `请联系管理员配置考核周期`） | view（周期发现三态分区） | ☑ |
| 5 | Templates.vue:867-877 | 权限码：`canRead=perf:template:read`、`canWrite=perf:template:save`（旧 `checkCurrActionAuthed`，created 一次性判定） | ulist（`usePermission().hasPermission`，与 T-0038 各页同构） | ☑ |
| 6 | Templates.vue:766-771 | `canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable`（周期域事实取发现项 `configWritable`） | ulist（同构计算属性） | ☑ |
| 7 | Templates.vue:881-884 | 管理模式 watch：进入 PRESET 时加载母版列表，不触碰模板态 | view（watch pageMode） | ☑ |

#### 2. 模板列表·筛选·分页（旧 `Templates.vue`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:82-95 | 状态筛选 `el-select`（clearable，width 150）：`草稿/DRAFT`、`已启用/ENABLED`、`已停用/DISABLED`（**无 DELETED**），`:disabled="!!listError"`，change→回第 1 页重载 | fbar + ulist（`filters.status`） | ☑ |
| 2 | Templates.vue:96-110 | 关联员工姓名搜索 `el-input`（clearable，placeholder「按关联员工姓名搜索」，width 220，append 搜索按钮）；Enter/clear/点击均→`handleStaffNameSearch`（trim，空白视为清除） | fbar + ulist（`filters.staffName`，trim 后重置分页） | ☑ |
| 3 | Templates.vue:111-114 | 「新建模板」`v-if="canWriteSelectedPeriod"` + `:disabled="!!listError"`；「刷新」恒显 | fbar | ☑ |
| 4 | Templates.vue:144-267 | 表格 11 列：名称（el-link→详情）、状态（tag：DRAFT→warning/草稿、ENABLED→success/已启用、DISABLED→danger/已停用、DELETED→info/已删除，:892-899）、版本（`v{version}` + `(启用: v{activeVersion})` + `(草稿: v{currentDraftVersion})`，:163-168）、内容类型（`SCORE_TABLE`→得分表）、评价方式（`SCORE`→打分制）、KPI满分（null→`-`）、适用周期（`formatPeriodLabel`，无→`-`）、关联员工（见 3）、当前关联（`{n} 处`，null→`-`）、创建/更新（优先 updatedBy+updatedAt，退化 createdBy+createdAt，再退化 `-`；人=`person.name \|\| String(staffId)`，时间=`String(t).replace('T',' ').substring(0,16)`，:906-913）、操作（fixed right，width 190） | tbl（列与格式化逐项对齐） | ☑ |
| 5 | Templates.vue:121-129 | 冻结期提示 `frozenPeriodNewVersionHint`（canWrite + hasValidPeriod + 周期不可写 + 存在 ENABLED 且有 currentDraftVersion 的行）→ warning「当前考核周期不可写入，无法启用草稿新版本」+ 描述「…请切换到可写的考核周期后再操作「启用新版本」；「推送到本期」不受影响。」 | ulist（同构 computed）+ view（alert） | ☑ |
| 6 | Templates.vue:131-141 | 列表错误态：`listError` 非空时表格与分页整体隐藏，改显 alert + 重试→`loadTemplates`；文案「模板列表加载失败，请点击重试」 | ulist（fail-closed 清行）+ view（alert） | ☑ |
| 7 | Templates.vue:988-1023 | `loadTemplates`：`hasValidPeriod` 守卫；params=`{...getPeriodParams(), page, pageSize}`，有值才加 `status`/`staffName`；`listRequestSeq` 单调序号丢弃过期响应；成功 `templates=data.items`、`total=data.total`；失败置 listError 并清空 | ulist（同构，含 seq 守卫） | ☑ |
| 8 | Templates.vue:270-280 | 分页：`page-sizes=[10,20,50,100]`，`layout="total, sizes, prev, pager, next, jumper"`，初始 `{current:1,pageSize:20,total:0}`；size 变化改 pageSize 并回第 1 页 | tbl + ulist | ☑ |
| 9 | Templates.vue:914-928 | 周期切换：`handlePeriodSelectChange` 拆 `periodType\|periodKey` → `applyPeriodFromDiscovery`；`onPeriodChanged` 清空 templates/total、current=1、listError=null 后重载 | ulist（`applyPeriodFromDiscovery` 由 performance-shared 周期发现提供） | ☑ |
| 10 | Templates.vue:929-943 | 筛选变化 / 姓名搜索：均重置 current=1 后重载 | ulist | ☑ |

#### 3. 关联员工（associatedStaffs）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:946-953 | 数据来源唯一：列表 GET 每行 `associatedStaffs[{staffId,staffName,orgName}]`；**不做逐行请求、不做客户端 join** | ulist（`staffAssociationView` 纯函数） | ☑ |
| 2 | Templates.vue:954-978 | 视图模型：非数组→`{unavailable}`（「关联员工不可用」）；空数组→`{empty}`（「暂无关联员工」）；否则 all 全量、visible 前 2、overflow 其余 | ulist（同构三态） | ☑ |
| 3 | Templates.vue:189-217 | 渲染：visible 逐个 tag（`staffName \|\| String(staffId)`，max-width 140 省略）；overflow 非空→「+N」text 按钮作 popover reference（placement top、width 240、trigger click），内逐行 `staffName（orgName）` | tbl（同构） | ☑ |
| 4 | Templates.vue:50-59（templateApi.js） | 每行另携 `enabledVersionId`（周期生效 ENABLED 内容版本行 id，正整数或显式 null）——**本页不消费**（仅供员工配置选择器作 templateId 提交），迁移时严禁与根 id 混淆 | 类型透传 + 核对表注明（T-0038 已交付 `template-scheme-options.ts` 归一化语义） | ☑（确认不使用） |

#### 4. 行操作与生命周期（旧 `Templates.vue` + `templateModel.js`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:239、155 | 「查看」按钮与名称链接 → `handleViewDetail`：`currentTemplateId=record.templateId`、`readOnlyVersion=null`、`drawerDetail=null`、开 860px 抽屉 | view + detail | ☑ |
| 2 | Templates.vue:240 | 「复制」`v-if="canWriteSelectedPeriod"` → `editorTemplateId=null; copyFromId=record.templateId; copySourcePeriod=record.effectiveFromPeriod \|\| getPeriodParams()` | view + udesigner | ☑ |
| 3 | Templates.vue:241-248 | DRAFT 行「更多」下拉（`canWriteSelectedPeriod && status==='DRAFT'`）：编辑 / 启用 / 删除 | tbl + ulife | ☑ |
| 4 | Templates.vue:256-264 | ENABLED 行「更多」下拉（`rowMoreVisible = canWrite && status==='ENABLED'`）：启用新版本（`rowNewVersionEnableVisible`）、编辑/停用（`rowConfigWriteVisible`）、推送到本期（divided，无附加条件） | tbl + ulist + upush | ☑ |
| 5 | Templates.vue:1472-1489 | 三个行可见性谓词逐字对齐（`rowMoreVisible`/`rowConfigWriteVisible`/`rowNewVersionEnableVisible`） | ulist（同名纯函数） | ☑ |
| 6 | Templates.vue:1066-1151 | `openLifecycle`：`lifecycleInFlight` 存在→warning「已有生命周期操作正在提交中，请等待其结果」并拒；`lifecycleFrozen` 存在→转冻结重放；预读 `GET /templates/{id}?periodType&periodKey`（period=`record.effectiveFromPeriod \|\| getPeriodParams()`）；详情无效→error「模板详情无效，请刷新后重试」；门不允许→delete 且 associatedCount>0 时 error「模板已关联 N 处使用，无法删除草稿」，否则 error「模板当前状态为「X」，无法执行此操作」+ `loadTemplates()` | ulife（同构，含权威预读与 fail-closed） | ☑ |
| 7 | templateModel.js:171-180 | `canApplyTemplateLifecycle(action, status, associatedCount, currentDraftVersion)`：enable→`DRAFT` 或（`ENABLED` 且 `Boolean(currentDraftVersion)`）；disable→`ENABLED`；delete→`DRAFT && associatedCount===0` | tmodel（逐字移植） | ☑ |
| 8 | Templates.vue:1141-1143、1175-1177、1206-1233 | 标题映射（启用/停用/删除模板；ENABLED 根启用改「启用新版本」）与三条确认文案（enable 两种、disable、delete）逐字承接 | lifedlg + ulife | ☑ |
| 9 | Templates.vue:1263-1270 | 前端校验：disable/delete 原因必填（空→warning「请输入操作原因」）；enable 勾选必填（空→warning「请勾选确认」） | lifedlg | ☑ |
| 10 | Templates.vue:1271-1291 | 三种确认体：enable `{effectiveFromPeriod: getPeriodParams(), expectedVersion, confirm:true}`；disable `{effectiveFromPeriod, expectedVersion, reason}`；**delete 仅 `{expectedVersion, reason}`（不带 effectiveFromPeriod，后端未知字段 fail）** | ulife（按动作分支装配） | ☑ |
| 11 | Templates.vue:1292-1301 | 每次新确认铸造新幂等键并冻结 `{action, body, key, period}` | ulife | ☑ |
| 12 | Templates.vue:1308-1347 | `executeLifecycle`：`lifecycleInFlight` 占位（confirm→settle 单一所有者）；成功→关 modal、清冻结、success「操作成功」、`loadTemplates()` + `rereadChangedDetail(templateId, frozen.period)`（无条件重读；抽屉开着同根则喂 `drawerDetail`） | ulife | ☑ |
| 13 | Templates.vue:1159-1174 | `rereadChangedDetail` 语义（失败不掩盖成功写入） | ulife | ☑ |
| 14 | Templates.vue:1348-1397 | 错误分流六分支：`isStaleVersionError`→warning + 关 + 刷列表；`isFrozenError`→error + 关（不刷）；`isInUseError`→error + 关 + 刷；`PERF_IDEMPOTENCY_PAYLOAD_MISMATCH`→warning + 关 + 刷；`isUnknownResultError`→**页面级冻结** `{action,templateId,body,key,period}` + error「…。结果未知，本次操作已冻结，请重试提交或取消。重试不会重复提交。」；其余→error，`isMissingResourceResult` 时关 + 刷 | ulife（同构六分支） | ☑ |
| 15 | Templates.vue:69-79、1185-1205、1402-1406 | 页面级冻结告警（modal 关闭后仍显示，「存在未决操作（结果未知），已冻结」+「重试提交」）；`openFrozenLifecycleModal` 只重放同 body/key（禁改原因与确认）；`releaseLifecycleFreeze` 按 key 归属解除 | ulife + view | ☑ |
| 16 | Templates.vue:1070-1080 | 冻结态下任何新生命周期动作都被拒，只进重放 | ulife | ☑ |

#### 5. 详情抽屉（旧 `TemplateDetail.vue`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | TemplateDetail.vue:11-51 | 基本信息 `el-descriptions`（2 列 border title「基本信息」）：名称、状态（tag）、当前版本 `v{version}`、Root Version `rootVersion`、启用版本（null→`-`）、草稿版本（null→`-`）、内容类型、评价方式、KPI满分（null→`-`）、生效周期（null→`-`）、当前关联（`{n} 处`，null→`-`）、创建/更新审计格 | detail | ☑ |
| 2 | TemplateDetail.vue:54-61、181-192 | 版本选择器：「当前版本」(value=null) + `availableVersions`（activeVersion + currentDraftVersion + lifecycleHistory.targetVersion 合并去重、数值降序）；选中历史版本显「历史版本（只读）」tag | detail | ☑ |
| 3 | TemplateDetail.vue:164-167 | `isHistoricalVersion = viewVersion !== null`；历史版本下操作按钮区整体隐藏 | detail | ☑ |
| 4 | TemplateDetail.vue:235-258 | 文档预览：`templateDocument` → `tryNormalizeVFormDocument`；非对象→空态「模板文档为空或不可渲染」；失败→`renderError`（`error.userMessage`，兜底「模板文档不是可渲染的表单结构」）；`renderFormData={}`、`renderOptionData={}`（纯设计稿预览，不回填运行值） | detail + preview（复用 T-0035 `VFormJsonRenderer` + `tryNormalizeVFormDocument`） | ☑ |
| 5 | TemplateDetail.vue:84-99 | 生命周期历史 `el-timeline`：字段 `sequenceNo`(key)、`command`、`targetVersion`、`effectiveFromPeriod`、`createdAtUtc`；command 映射 ENABLE→success/启用、DISABLE→danger/停用、DELETE→info/删除、CREATE→primary/创建 | detail | ☑ |
| 6 | TemplateDetail.vue:105-113、176-180 | 冻结提示 `frozenEnableHintVisible = status==='ENABLED' && currentDraftVersion && !canWrite && hasWritePermission`；文案「当前考核周期不可写入，无法启用草稿新版本」+「该考核周期已冻结或已开始，请切换到可写的考核周期后再操作「启用新版本」；「推送到本期」不受影响。」 | detail | ☑ |
| 7 | TemplateDetail.vue:116-123 | 操作按钮（整体 `v-if="canWrite && !isHistoricalVersion"`）：编辑（DRAFT\|ENABLED）、复制为新模板（无 status 条件）、启用（DRAFT）、启用新版本（ENABLED 且有 currentDraftVersion）、停用（ENABLED）、删除草稿（DRAFT）；emit `edit/copy/lifecycle` | detail + view | ☑ |
| 8 | TemplateDetail.vue:201-234 | `loadDetail`：`detail` prop 属于同根同周期则直消费，否则 `GET /templates/{templateId}?periodType&periodKey[&version]`；`created` 与 `watch(detail)` 均触发；失败文案「模板详情加载失败，请重试」 | detail | ☑ |
| 9 | TemplateDetail.vue:262-301 | 标签映射与格式化：`formatPeriodLabel`（MONTHLY→`key (月度)`、QUARTERLY→`key (季度)`）、`formatDateTime`/`formatAuditTime`（`String(t).replace('T',' ').substring(0,16)`）、`formatAuditPerson`（`person.name \|\| String(staffId \|\| '')`）、状态/内容类型/评价方式/生命周期四张映射表 | detail | ☑ |
| 10 | Templates.vue:400-419 | 抽屉挂载：`el-drawer title="模板详情" size="860px" :destroy-on-close`；props `template-id/period/can-write(=canWriteSelectedPeriod)/has-write-permission(=canWrite)/read-only-version/detail(=drawerDetail)` | view + detail | ☑ |
| 11 | Templates.vue:414 | `@refresh="loadTemplates"` 为**死监听**（旧 TemplateDetail 全文只 emit edit/copy/lifecycle，从不 emit refresh） | **不迁**（候选旧问题 #1，见 ⑧） | ☑（确认不做） |

#### 6. 模板编辑器（旧 `TemplateEditor.vue`；D13 路线 A 结构化设计器）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | TemplateEditor.vue:2-12 | 载体 `el-dialog`（width 1420px、top 4vh、close-on-click-modal=false、destroy-on-close、`@close=handleClose`）；标题栏「最大化/还原」 | designer（同构外壳 + 最大化/还原） | ☑ |
| 2 | TemplateEditor.vue:465-480 | 模式判定：`isEdit`（templateId 且非 copy）、`isCopy`（copyFromId）、preset 三态；标题六种（新建/编辑/复制考核表模板、新建/编辑/复制标准母版）；submitLabel（重试提交/确认重新保存/保存/创建） | udesigner | ☑ |
| 3 | TemplateEditor.vue:314-343 | props 面：`visible/templateId/copyFromId/period/copySourcePeriod/discoverablePeriods/presetMode/presetId/presetCopyFromId/sourceOrgId/sourceOrgName/sourceOrgProvided`（员工配置入口的部门上下文，本卡管理页入口不传 org） | designer（同构 props；管理页入口不传 source-org） | ☑ |
| 4 | TemplateEditor.vue:69-71 | 名称输入：maxlength=100、show-word-limit、width 420、replay/stale 期间 disabled；rules blur 必填 | designer | ☑ |
| 5 | TemplateEditor.vue:79-95 | 生效周期：copy 模式显示目标周期 el-select（选项=`writableTargetPeriods`），其余模式只读 el-input；label 文案 copy 为「目标生效周期」否则「生效周期」 | designer + udesigner | ☑ |
| 6 | TemplateEditor.vue:98-119 | 冻结元数据只读：`SCORE_TABLE（得分表） / SCORE（打分制）`、`KPI 声明总分 100`；文档说明两段（普通）/ 母版说明两段（preset）逐字承接 | designer | ☑ |
| 7 | TemplateEditor.vue:564-653 | 初始化：`loadSeq` 单调序号；replay/stale 恢复态优先（从冻结所有者还原名称与文档）；edit/copy→`getTemplate(sourceId, {periodType, periodKey})`（copy 用 copySourcePeriod）→ 名称（copy 为 `原名 + ' (副本)'`）、edit 捕获 `rootVersion`、`setDesignerDocument(data.templateDocument)`；失败文案「模板加载失败，请重试」；create→scaffold 深拷贝 | udesigner | ☑ |
| 8 | TemplateEditor.vue:692-719 | preset 初始化：edit/copy→`getTemplatePreset(sourceId)`（copy 名称 `+' (副本)'`，edit 捕获 rootVersion）；失败文案「标准母版加载失败，请重试」；create→同一 scaffold 深拷贝 | udesigner | ☑ |
| 9 | TemplateEditor.vue:723-750 | 文档注入：`tryNormalizeVFormDocument` → 失败置 `designerLoadError`（`error.userMessage`，兜底「模板文档不是可渲染的表单结构」）；成功进设计器；未就绪重试上限后「模板设计器未就绪，请重试」 | udesigner（结构化编辑态即「设计器」，注入=结构化配置反解析 + 归一化） | ☑（等价改写，见 ⑦ 差异 2） |
| 10 | TemplateEditor.vue:127-135 | 「选择来源」入口栏：按钮 + 提示「可参考标准母版或同部门考核模板的设计，确认后替换当前设计内容；不影响被参考的对象，替换后仍需手动保存。」；`sourceEntryDisabled = replayPending \|\| stalePending \|\| designerLoadError` | designer + usource | ☑ |
| 11 | TemplateEditor.vue:163-273 | 来源面板（嵌套 el-dialog，append-to-body，width 960）：双 tab——标准母版（名称筛选 + 查询 + 表格 + 分页）/ 同部门模板（管理页入口需 el-cascader 显式选部门，`SOURCE_ORG_CASCADER_PROPS`，:304-310） | srcdlg + usource | ☑ |
| 12 | TemplateEditor.vue:1334-1359 | `loadSourcePresets`：params `{status: ENABLED, name: sourcePresetName \|\| undefined, page, pageSize}`；`sourcePresetSeq` 单调丢弃迟响应 | usource | ☑ |
| 13 | TemplateEditor.vue:1360-1427 | `loadSourceDepartments` / `loadSourceOrgTree`：部门 cascader 树（`getOrganizationTree` + `toOrgCascaderTree`）；部门必选后才能查看；加载失败/空态文案逐字 | usource | ☑ |
| 14 | TemplateEditor.vue:1428-1447 | `usePresetSource`：`getTemplatePreset(row.presetId)` → `sourceDetailSeq` 守卫 → 无文档 error「来源内容读取失败，请重试」→ `confirmAndInject('将参考标准母版「name」的设计替换当前设计内容，未保存的修改将丢失。是否继续？', detail.templateDocument)` | usource | ☑ |
| 15 | TemplateEditor.vue:1454-1490 | `useDeptSource`：必须 `templateRootId` + `enabledVersionId` + `activeSourceOrgId` 均非空；`getTemplateReuseSource(rootId, {orgId, periodType, periodKey, versionId: row.enabledVersionId})`（精确版本回传，绝不猜测/取最新）；摘要含部门名；失败 error「来源内容读取失败，请刷新列表后重试」 | usource | ☑ |
| 16 | TemplateEditor.vue:1496-1515 | `confirmAndInject`：`$confirm`（确认按钮「使用来源设计」）→ `sanitizeSourceDocument` → 注入 → 关面板 + success「已参考来源设计，请检查后保存」；取消/关闭不动当前设计 | usource | ☑ |
| 17 | TemplateEditor.vue:762-835 | `handleSubmit`：`submitting` 在途守卫；replay→`replayCommand()`；stale→须 `staleReady` + `staleConfirmed` + `staleCommand` 齐备才重建命令；preset→`handlePresetSubmit`；否则 `validateSubmitInput()` → `getSubmitPeriod()` → 装配命令（edit=PUT /templates/{id} + `buildUpdateBody`；create=POST /templates + `buildCreateBody`）+ 铸 key + `executeCommand` | udesigner（+ `templateDesignerCommands.ts`） | ☑ |
| 18 | TemplateEditor.vue:917-931 | `validateSubmitInput`：名称校验（`validateTemplateName`）、文档非空（「模板文档为空，请先编制模板内容」）、目标周期有效（「请选择有效的目标生效周期」） | udesigner | ☑ |
| 19 | TemplateEditor.vue:1027-1038 | `getSubmitPeriod`：非 copy 返回页面 period；copy 从 `targetPeriodValue` 拆键并在 `writableTargetPeriods` 中复核（复核不过返回 null） | udesigner | ☑ |
| 20 | TemplateEditor.vue:841-882 | `handlePresetSubmit` + `validatePresetSubmitInput`：edit=PUT `/template-presets/{id}` + `buildPresetUpdateBody`；否则 POST `/template-presets` + `buildPresetCreateBody`；名称/文档校验文案（「标准母版内容为空，请先编制设计内容」） | udesigner | ☑ |
| 21 | TemplateEditor.vue:946-1003 | `executeCommand`：`submitting` 占位；kind 路由 preset/template 两套端点；成功→清全部恢复态 + success（PUT「保存成功」/POST「创建成功」）+ `$emit('saved', savedResourceId, command.targetPeriod)`；`isStaleVersionError`→清冻结 + `handleStaleVersion`；`isUnknownResultError`→冻结整条命令 + 还原所有者名称/文档 + error「…。结果未知，本次提交已冻结，请重试提交或取消。重试不会重复提交。」；其余→error(messageOf) | udesigner | ☑ |
| 22 | TemplateEditor.vue:1004-1010 | `resolveSavedResourceId`：`data.templateId` → `data.presetId` → PUT 回退 command id → null | udesigner | ☑ |
| 23 | TemplateEditor.vue:1015-1020 | `replayCommand`：只重放冻结命令（同 key，不再校验、不重读设计器、不铸新键） | udesigner | ☑ |
| 24 | TemplateEditor.vue:1047-1145、893-912 | STALE 恢复：保留未保存文档；`refreshStaleDetail` 重读权威详情（`staleRefreshSeq` 防串扰）；`staleReady` 后勾选确认；`buildStaleReconfirmCommand` 仅从捕获所有者重建（body 深拷贝 + `expectedVersion=refreshedRootVersion` + **新 key**），禁用/放弃入口齐备 | udesigner | ☑ |
| 25 | TemplateEditor.vue:571-600、659-686 | 恢复态跨关闭/重开/周期切换存活（`initForm` 顶部两个分支 + `resetForFreshInit` 清场） | udesigner | ☑ |
| 26 | TemplateEditor.vue:23-63 | 两个恢复告警的文案与交互（replay：`recoveryIdentityText`、`stale`：重新读取按钮/勾选/放弃恢复）逐字承接 | designer | ☑ |
| 27 | TemplateEditor.vue:141-148 | 设计器区 `v-show="designerReady"` + recovery 遮罩 `designer-mask`；加载失败 `designer-error` alert | designer + kpieditor | ☑ |
| 28 | TemplateEditor.vue:154-157 | 底部：取消 / 提交（loading=submitting，文案见 #2） | designer | ☑ |

#### 7. 结构化设计器（D13 路线 A；本卡新增能力，旧无对应实现）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | templateModel.js:23-25 | 冻结事实：前端 fixture 是**唯一**新建外壳，不含正式 KPI 业务内容 | scaffold（`models/kpi-adjustment-scaffold.ts` TS 字面量承载 + 旧 `.json` SHA-256 记录，**非字节级复制**，见 ⑦ #4）+ kpimodel | ☑ |
| 2 | templateModel.js:40-46 | `TEMPLATE_FIXED_BINDINGS` 14 项及文档序（与后端 `FIXED_NAMES_ORDER` 同序） | tmodel（常量移植）+ kpimodel（位置名生成） | ☑ |
| 3 | vformDocumentAdapter.js:275-282 | 动态 KPI 绑定四条正则（`self_kpi_\d+_score/completion`、`evaluator_kpi_\d+_score/remark`） | kpimodel | ☑ |
| 4 | templateModel.js:190-208 | `collectBusinessWidgets`：首个 `type=table` 的 rows→cols→widgetList，跳过 static-text/table-cell/table，按文档序返回 | tmodel（移植） | ☑ |
| 5 | templateModel.js:217-231 | `describeDocumentShape`：`{businessCount, kpiCount=businessCount-fixedCount, fixedCount, marker}` | tmodel（移植）+ kpimodel（n 推导） | ☑ |
| 6 | 后端 `PerformanceV2KpiAdjustmentV1Binding.java:559-573` | 4n+14 且 n≥1 的形状门（业务件总数 = 4n+14，最小 18） | kpimodel（`validateKpiAdjustmentStructure` 镜像） | ☑ |
| 7 | 后端同文件 `:528,543,660-676` | 组件 id 必须为**文本**、非空、全局唯一（含 static-text 与 staffInfo） | kpimodel（生成期保证 + 校验期检查） | ☑ |
| 8 | 后端同文件 `:79-95` | 业务件类型白名单 input/textarea/number/select/date/radio/checkbox；首表内布局件仅 static-text/table-cell/table，其他类型 fail closed | kpimodel（校验镜像） | ☑ |
| 9 | 后端同文件 `:585-632` | 位置名策略：动态段 k=1..n 依次 self_kpi_k_score / self_kpi_k_completion / evaluator_kpi_k_score / evaluator_kpi_k_remark，随后 14 固定名严格按序 | kpimodel（生成期逐位写入） | ☑ |
| 10 | 任务卡 §5.1 | 结构化配置：KPI 行增删、上移/下移、每行「指标名称/权重/考核标准」编辑（序号自动 1..n）；**不做自由拖拽画布、不迁旧 UMD、不引入 vform3-builds** | kpieditor + kpimodel | ☑ |
| 11 | 任务卡 §5.1 | 预览复用 T-0035 `src/flow/dynamic-form/` 渲染层（`VFormJsonRenderer` + `tryNormalizeVFormDocument`），只读 import 不修改 | preview | ☑ |
| 12 | 任务卡 §4.4 | formJson 往返无损：结构化配置→formJson 生成、formJson→结构化配置反解析，`parse(build(cfg))≡cfg`、`build(parse(doc))≡doc`（doc 限 build 产物与归一化 scaffold） | kpimodel + 单测 | ☑ |
| 13 | 任务卡 §4.4 | 14 个绑定字段投影：生成文档业务件文档序末 14 位严格等于 `FIXED_NAMES_ORDER`，且全局唯一 | kpimodel + 单测 | ☑ |
| 14 | 任务卡 §3 | scaffold 适配：`parse(scaffold)`→n=1 且三条占位文本（指标占位/权重占位/标准占位）；`build` → 归一化 scaffold 深相等 | kpimodel + 单测 | ☑ |
| 15 | templateModel.js:76-79、210-214 | 前端只做计数/结构即时反馈，**后端是 4n+14 与组件 id/绑定的最终权威**；旧注释声称 editor 可 surface immediate feedback 但从未接线（候选旧问题 #5） | kpimodel（保存前结构自检，即时反馈） | ☑（补齐既定意图，不改业务规则） |

#### 8. 保存/推送契约（接口契约零改动）

> 路径前缀 `/performance/appraisal/v2`（旧 `templateApi.js:32`、`templatePresetApi.js:30`）。写操作统一 `headers:{'Idempotency-Key': key}` + `preserveResultError:true` + `showError:false`；读操作两开关不设（默认 showError:true，全局拦截器只弹一次）。幂等键 = UUID v4（旧 `idempotencyKey.js:10-21`；新仓复用 T-0038 `api/performance-v2-settings/idempotencyKey.ts`）。

| # | 旧源码位置 | 接口（方法 + 路径 + 参数） | 新实现 | 打勾 |
|---|---|---|---|---|
| 1 | templateApi.js:73-81 | GET `…/templates`：periodType、periodKey、templateType?、status?、staffName?、page?、pageSize? | `listTemplates`（T-0038 已交付，本卡不重复） | ☑（既有） |
| 2 | templateApi.js:106-114 | GET `…/templates/{templateId}`：periodType、periodKey、version?（不可变历史版本） | `getTemplate` | ☑ |
| 3 | templateApi.js:130-140 + templateModel.js:102-111 | POST `…/templates`：`{effectiveFromPeriod{periodType,periodKey}, name(trim), contentType:'SCORE_TABLE', evaluationType:'SCORE', templateDocument, declaredKpiTotal:100}`，**无 expectedVersion** | `createTemplate` + tmodel `buildCreateBody` | ☑ |
| 4 | templateApi.js:158-168 + templateModel.js:121-146 | PUT `…/templates/{templateId}`：`{effectiveFromPeriod, patch{name,contentType,evaluationType,templateDocument,declaredKpiTotal}（五字段白名单，多余字段后端拒收）, expectedVersion=详情 rootVersion}` | `updateTemplate` + tmodel `buildUpdateBody`/`buildUpdatePatch` | ☑ |
| 5 | templateApi.js:182-192 | POST `…/templates/{templateId}/enable`：`{effectiveFromPeriod, expectedVersion, confirm:true}` | `enableTemplate` | ☑ |
| 6 | templateApi.js:206-216 | POST `…/templates/{templateId}/disable`：`{effectiveFromPeriod, expectedVersion, reason(非空白)}` | `disableTemplate` | ☑ |
| 7 | templateApi.js:231-241 | DELETE `…/templates/{templateId}`（携请求体）：**仅 `{expectedVersion, reason}`** | `deleteTemplate` | ☑ |
| 8 | templateApi.js:262-271 | GET `…/templates/{templateId}/push-preview`：periodType、periodKey（推送目标=后端权威 HANDLING 周期） | `previewTemplatePush` | ☑ |
| 9 | templateApi.js:294-304 | POST `…/templates/{templateId}/push`：**恰四字段** `{periodType, periodKey, confirm:true, reason}` | `pushTemplate` | ☑ |
| 10 | templatePresetApi.js:46-54 | GET `…/template-presets`：status?(ENABLED\|DISABLED，省略即全部)、name?、page?、pageSize? | `listTemplatePresets` | ☑ |
| 11 | templatePresetApi.js:68-75 | GET `…/template-presets/{presetId}`（无参数；DISABLED 仍返回最后版本文档；普通模板根被拒 fail closed） | `getTemplatePreset` | ☑ |
| 12 | templatePresetApi.js:92-102 + templatePresetModel.js:71-76 | POST `…/template-presets`：`{name(trim), templateDocument}`（无 period、无 expectedVersion） | `createTemplatePreset` + pmodel `buildPresetCreateBody` | ☑ |
| 13 | templatePresetApi.js:121-131 + templatePresetModel.js:86-92 | PUT `…/template-presets/{presetId}`：`{expectedVersion, name, templateDocument}` | `updateTemplatePreset` + pmodel `buildPresetUpdateBody` | ☑ |
| 14 | templatePresetApi.js:150-160 + templatePresetModel.js:102-108 | POST `…/template-presets/{presetId}/disable`：`{expectedVersion, confirm:true, reason}` | `disableTemplatePreset` + pmodel `buildPresetDisableBody` | ☑ |
| 15 | templatePresetApi.js:185-193 | GET `…/templates/reuse-sources`：orgId、periodType、periodKey 必填，name?、page?、pageSize? | `listTemplateReuseSources` | ☑ |
| 16 | templatePresetApi.js:215-223 | GET `…/templates/reuse-sources/{templateRootId}`：orgId、periodType、periodKey、versionId（=列表行 enabledVersionId 精确回传） | `getTemplateReuseSource` | ☑ |
| 17 | templateApi.js:20-22 | 版本语义：`rootVersion`（详情权威）是 PUT/enable/disable/delete 的唯一 expectedVersion 来源；`activeVersion`/`currentDraftVersion` 是只读内容引用，**绝不**充当 expectedVersion；create 无 expectedVersion | tmodel + ulife + udesigner | ☑ |
| 18 | templateApi.js:26-28 | 幂等语义：每个新逻辑命令铸新键；未知结果用**同一键**重放；推送另按后端幂等（同键重放已提交答案，新键再推发现一切已在目标版本则不写） | udesigner + ulife | ☑ |
| 19 | templatePresetModel.js:162-238 | `sanitizeSourceDocument`：深拷贝（JSON 往返）不别名源对象；`staffInfo` 清空文本；输入件清除 `options.defaultValue`/`options.value`/`textContent` 与顶层 `textContent`/`value`；static-text（除 staffInfo）设计文本保留；组件 id、绑定名、表格布局、展示结构全保留 | pmodel（移植，含 grid/tab 递归路径修正，见 ⑧ #6） | ☑ |

#### 9. 推送弹窗（旧 `Templates.vue`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:477-564 | 弹窗：title「推送到本期考核」、width 560、close-on-click-modal=false；目标行「目标周期:{label} · 目标版本:v{targetVersion}」 | pushdlg | ☑ |
| 2 | Templates.vue:1523-1539 | `resolveHandlingPushTarget`：`discoverPeriods({entryClass:'HANDLING'})` + `parsePeriodDiscovery` + `resolveHandlingPeriod`，带 20000ms 有界超时；拿不到→fail closed，**绝不**回退 CONFIG 选择器、绝不从本地时钟推导 | upush | ☑ |
| 3 | Templates.vue:1550-1589 | `loadPushPreview`：先解析 HANDLING 权威周期，再 `previewTemplatePush`；`counts/items/itemsTruncated/targetTemplateVersion` 投影；预览响应回填 periodType/periodKey（缺省保留发现值）；失败→`previewError = messageOf(error, '影响预览加载失败，请重试')` | upush | ☑ |
| 4 | Templates.vue:507-524 | 五行计数：尚未生成考核表(将直接使用新模板) `noForm`、未开始填写的考核表 `notStarted`、草稿考核表(草稿将丢失) `draft`、已拒绝待重填(重填草稿将丢失) `rejected`、受保护考核表(已提交及之后,不会改动) `protectedForms` | pushdlg | ☑ |
| 5 | Templates.vue:525-532 | `draftsLost > 0` 警告：「将有 N 份未提交草稿被清空，清空后员工需按新模板重新填写。」 | pushdlg | ☑ |
| 6 | Templates.vue:811-832 | `pushZeroImpact`（`impactedStaff === 0`）与 `pushZeroImpactNotice` 三态（protectedForms>0→warning「当期考核表已提交或已开始评分，不能推送」；alreadyOnTargetForms>0→info「当期考核表已使用该模板版本，无需推送」；否则 info「当期没有可推送的关联员工或考核表」） | upush + pushdlg | ☑ |
| 7 | Templates.vue:778-804 | `pushItemLines`：按类别（noForm/notStarted/draft/rejected/protected，计数键 protected 特判 `protectedForms`）取服务端截断后人名，`staffName \|\| String(staffId)` 以「、」连接 | upush + pushdlg | ☑ |
| 8 | Templates.vue:839-850 | `pushDraftNotTarget`（`currentDraftVersion && targetVersion && 不等`）+ `pushDraftWarningText` 逐字 | upush + pushdlg | ☑ |
| 9 | Templates.vue:540 | `itemsTruncated` 提示「影响明细较多，仅展示部分人员。」 | pushdlg | ☑ |
| 10 | Templates.vue:1590-1611 | `confirmPush`：submitting/loading/previewError 守卫；zeroImpact→warning(notice.title) 且不发写；reason 空→「请输入推送原因」；未勾选→「请勾选确认」 | upush | ☑ |
| 11 | Templates.vue:1613-1629 | 推送成功：zeroImpact→info「推送已完成，当前没有需要更新的考核表」，否则 success「推送成功，受影响的考核表已使用新模板」；随后 `loadTemplates()` | upush | ☑ |
| 12 | Templates.vue:1630-1637 | 失败：`modal.submitting=false` + error(messageOf(error, '推送失败，请重试'))，弹窗不关可带新 key 重试（推送**不做**调用方冻结重放，依赖后端幂等） | upush | ☑ |

#### 10. 标准母版（预设）管理（旧 `Templates.vue` + `templatePresetModel.js`）

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:286-397 | PRESET 区：跨周期管理（无周期选择器）；筛选栏（状态 select 仅 `已启用/ENABLED`、`已停用/DISABLED`；名称搜索；「新建标准母版」`v-if="canWrite"`（无周期条件）；刷新） | preset + upre | ☑ |
| 2 | Templates.vue:343-384 | 母版表格：名称（纯文本不可点，min-width 220）、状态（tag，`getPresetStatusType`：ENABLED→success、DISABLED→danger、其他 info；label 取 `PRESET_STATUS_LABELS` 已启用/已停用）、创建/更新（**扁平字段 `updatedByName`/`createdByName` 字符串**，与模板区对象投影不同）、操作（`status==='ENABLED' && canWrite` → 编辑/复制/停用；DISABLED → 灰色「已停用，仅供查看」；其他 `-`） | preset + upre | ☑ |
| 3 | Templates.vue:386-396 | 分页同构；初始 `{current:1,pageSize:20,total:0}` | preset + upre | ☑ |
| 4 | Templates.vue:1682-1711 | `loadPresets`：params `{page,pageSize}` + 可选 `status`/`name`；`presetRequestSeq` 防乱序；失败文案「标准母版列表加载失败，请点击重试」+ 清行 | upre | ☑ |
| 5 | Templates.vue:1717-1740 | 三个入口：新建（三 id 全 null）、编辑（`presetEditorId=record.presetId`）、复制（`presetEditorCopyFromId=record.presetId`）；均先重置对侧 id 空间（`resetPresetEditorProps`，:1646-1650） | view + udesigner | ☑ |
| 6 | Templates.vue:1747-1795 | `handlePresetDisable`：inFlight/frozen 检查同模板；预读 `getTemplatePreset(record.presetId)`；详情无效→error「标准母版详情无效，请刷新后重试」；`canApplyPresetLifecycle('disable', status)` 不通过→error「标准母版当前状态为「X」，无法停用」+ `loadPresets()`；文案「停用标准母版「name」后，它将不能再被取用为设计来源；已创建的考核模板与员工考核不受影响。是否继续？」 | upre | ☑ |
| 7 | Templates.vue:1796-1826 | `confirmPresetDisable`：inFlight/loading 守卫；frozenCommand 直接重放；原因空→「请输入停用原因」；未勾选→「请勾选确认」；`frozenCommand={body: buildPresetDisableBody(rootVersion, reason), key}` | upre | ☑ |
| 8 | Templates.vue:1827-1869 | `executePresetDisable`：成功→success「操作成功」+ `loadPresets()`；stale→warning + 关 + 刷；unknown→页面级冻结 `{presetId,presetName,body,key}` + error「…。结果未知，本次操作已冻结，请重试提交或取消。重试不会重复提交。」；其余→error | upre | ☑ |
| 9 | Templates.vue:1870-1889 | `releasePresetLifecycleFreeze`（按 key 归属）+ `openFrozenPresetDisableModal`（只重放同 body/key） | upre | ☑ |
| 10 | templatePresetModel.js:122-126 | `canApplyPresetLifecycle(action, status)`：edit/disable 均要求 `status==='ENABLED'` | pmodel | ☑ |
| 11 | templatePresetModel.js:134-136 | `isPresetReusable(preset)`：`Boolean(preset) && status==='ENABLED'`（旧为死导出，本卡在来源注入前复查时启用，见 ⑧ #7） | pmodel + usource | ☑（补齐既定意图） |
| 12 | Templates.vue:289-299 | 母版未决操作页面级告警（「存在未决操作（结果未知），已冻结」+「重试提交」；提示文案「…关闭本页不会解除这次未完成的操作。」） | view + upre | ☑ |

#### 11. 页面级编排与编辑器保存后处理

| # | 旧源码位置 | 核对内容 | 新实现位置 | 打勾 |
|---|---|---|---|---|
| 1 | Templates.vue:1024-1059 | 入口分发：`handleCreate`/`handleCopy`/`handleEdit`/`handleViewDetail`/`handleCommand`（edit/enable/enableNewVersion/disable/delete/push 六命令） | view | ☑ |
| 2 | Templates.vue:1407-1441 | `handleEditorSaved(savedResourceId, targetPeriod)`：关编辑器；preset 模式仅 `loadPresets()` 返回；目标周期与页面周期不同→`applyPeriodFromDiscovery`（失败则 `loadTemplates()`），否则 `loadTemplates()`；`savedResourceId` 非空→开详情抽屉（`currentTemplateId`、`readOnlyVersion=null`、`drawerDetail=null`） | view | ☑ |
| 3 | Templates.vue:1442-1463 | 抽屉内入口：`handleEditFromDetail`/`handleCopyFromDetail`（copySourcePeriod=页面周期）/`handleLifecycleFromDetail` | view | ☑ |
| 4 | Templates.vue:886-913 | 页面级格式化函数族（formatPeriodLabel、getStatusType/Label、getContentTypeLabel、getEvaluationTypeLabel、formatAuditPerson、formatAuditTime） | view（或模块内共享格式化） | ☑ |
| 5 | Templates.vue:867-877 | created：一次性权限判定，仅 canRead 才加载周期发现 | ulist | ☑ |

#### 12. 权限码

| 权限码 | 旧使用处 | 新实现 | 打勾 |
|---|---|---|---|
| `perf:template:read` | `Templates.vue:869`（canRead；无权限整页无访问权限面板） | ulist（`usePermission().hasPermission`） | ☑ |
| `perf:template:save` | `Templates.vue:870`（canWrite；模板与母版全部写入口唯一闸门，母版无独立权限码） | ulist/upre（同码） | ☑ |
| 菜单能力 `perfV2Template` | 旧 `templateApi.js:16`、`index.js:34` 注释（非代码硬编码） | 路由鉴权走全局菜单软拦截（D15），页面不另判 | ☑ |

权限码穷举核对结论（对照旧 `src/views/performance/v2/templates/` 全目录 grep）：旧侧**仅此两个码**，在 `Templates.vue:867-873` 的 `created()` 内经 `checkCurrActionAuthed` 一次性求值；`TemplateDetail.vue:137/142` 的 `canWrite`/`hasWritePermission` 均为父级传入的 Boolean prop（非第三码），`TemplateEditor.vue` 无任何权限判定。旧侧全部按钮显隐均由这两个布尔量 + 周期状态派生（`canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable`，:766-770；`canPushCurrentPeriod = canWrite && row.status==='ENABLED'`，:1473；`canEnableNewVersion = canWriteSelectedPeriod && ...`，:1477/:1488）。新侧同构：`useTemplateList.ts:117-118` 求同两码，派生谓词同文件内 `rowXxxVisible`，控制层级同为**按钮显隐**（旧侧亦无接口级权限拦截，契约零改动不含权限字段）。

### ③ 差异汇总（T-0041）

| # | 差异 | 类别 | 依据 |
|---|---|---|---|
| 1 | 设计器由 vendored `v-form-designer`（UMD 3.05MB，`main.js:37-38,57` 全局注册）改为**自研轻量结构化设计器**（KPI 行增删/上下移 + 三文本编辑 + T-0035 渲染层预览） | 任务卡授权（D13 路线 A、D6.4、LI-045/LI-119） | `docs/tasks/T-0041.md` §2/§5；`docs/decisions.md` D6.4/D13 |
| 2 | 设计器文档入口由 `vForm.setFormJson/getFormJson` 组件 API 改为「结构化配置 ⇄ formJson 纯函数」；`designerReady` 重试 5 次 nextTick 的「设计器未就绪」分支不再存在（新设计器无异步插件装载） | 等价改写 | 任务卡 §4.4；旧 `TemplateEditor.vue:723-755` |
| 3 | 「设计器内预览按钮」（旧 `designerConfig.previewFormButton:true`）改为设计器内常驻只读预览面板（T-0035 `VFormJsonRenderer`） | 等价改写（能力保留） | 旧 `TemplateEditor.vue:358` |
| 4 | 保存前新增**前端结构自检**（marker/首表/类型白名单/id 唯一/4n+14/位置名），失败给出可操作提示；后端仍为最终权威 | 增量（补齐旧代码未接线的既定意图，不改业务规则） | 旧 `templateModel.js:76-79,210-214` 注释；后端 `PerformanceV2KpiAdjustmentV1Binding.java` |
| 5 | `readOnlyVersion` 死 prop 与 `@refresh` 死监听不迁 | D17 死代码剔除 | 旧 `TemplateDetail.vue:143`、`Templates.vue:414`（见 ⑧ #1/#8） |
| 6 | `sanitizeSourceDocument` 的 grid/tab 递归路径按 VForm 真实子键（grid→`cols[]`、tab→`tabs[]`）修正（旧按 `widget.widgetList` 递归，命中不了子节点） | 纯前端最小修复（D17.1 口径：不改变业务规则；门禁文档只含 table/table-cell，实际不可达） | 旧 `templatePresetModel.js:205-208` vs `vformDocumentAdapter.js:473-490` |
| 7 | 来源注入前启用 `isPresetReusable(row)` 复查（旧为死导出，过期列表行可注入已停用母版） | 纯前端最小修复（D17.1 口径） | 旧 `templatePresetModel.js:134-136`、`TemplateEditor.vue:1428-1447` |
| 8 | `formatDateTime` 与 `formatAuditTime` 两个完全重复函数合并为一个工具函数；数字时间戳（无 `T`）显式按原样截断，不引入新格式 | 去重（行为等价） | 旧 `TemplateDetail.vue:268-271,276-279` |
| 9 | EP 升级适配（Vue2→Vue3）：`slot=`/`slot-scope`→`#default="{row}"`、`:visible.sync`→`v-model:visible`、`@keyup.enter.native`→`@keyup.enter`、`size="mini"`→`small`、`el-link`/`el-dropdown` 插槽 API、mixin→composable、`data(){}`+`methods`→`<script setup>` | 框架适配 | 旧 `Templates.vue`/`TemplateEditor.vue`/`TemplateDetail.vue` 全文 |
| 10 | 硬编码色值 → 设计令牌：`#ebeef5`→边框令牌、`#303133`→主文本、`#606266`→次文本、`#909399`→占位/弱提示、`#666`/`#999`→辅助文本、`#e6a23c`→警告色 | D18 | 旧 `Templates.vue:1894-1924`、`TemplateEditor.vue:1520-1533`、`TemplateDetail.vue:306-315` |
| 11 | 布局/尺寸常量（列宽 90/110/120/170/190/180、drawer 860px、dialog 480/560/960/1420px、popover 240px、page-sizes [10,20,50,100]、默认 pageSize 20）原样保留 | 保留旧行为 | 旧对应行 |
| 12 | 文案全部逐字承接（含「操作成功」「重试不会重复提交」「已停用，仅供查看」等） | 保留旧行为 | 旧对应行 |
| 13 | `src/app/router.ts` 零改动（路由记录写模块 `routes.ts`，经 T-0038 既有 spread 挂载；避免重复路由） | 实现方式说明 | `src/app/router.ts:241`；任务卡 §6 |
| 14 | 根 id 字段以 `templateId`（母版 `presetId`）为权威读取（后端投影 `PerformanceV2TemplateResource.java:20`），页面侧 `templateId ?? id` 兼容；**不改写任何线上字段** | 契约零改动下的口径校正 | 旧 `Templates.vue:1033,1046,1090,1505,1727`；旧 `templateApi.js:57-59` 文档口径与线上面不一致（见 ⑧ #3） |
| 15 | 复制名称 `原名 + ' (副本)'` 可能超 100 字符上限（旧必败）——本卡按 D17.1 之前口径**保持旧行为原样**（不静默截断），仅在提交前由既有名称校验报出，登记待 Owner 裁定 | 保持旧行为（不擅改业务规则） | 旧 `TemplateEditor.vue:634` + `shared/validation.js:261-263`（见 ⑧ #4） |
| 16 | 生命周期周期口径（旧即双口径，本卡第二轮返工 G3 已按旧补齐）：enable/disable **写体** `effectiveFromPeriod` 取 `getPeriodParams()`（页面当前周期，旧 `Templates.vue:1273,1279`）；**预读 scope 与命令捕获周期**取 `record.effectiveFromPeriod || getPeriodParams()`（旧 `:1100-1104`，命令周期见 `:1299` `modal.period || this.getPeriodParams()`），成功后详情重读与冻结重放 targeting 该捕获周期；delete 不带该字段。第一轮曾漏留捕获周期（仅预读用到），返工已在 `useTemplateLifecycle.open()` 留存 `capturedPeriod` 并供 `handleConfirm`/`openFrozenModal` 使用 | 保持旧行为（接口契约零改动）+ 补齐旧口径 | 旧 `Templates.vue:1100,1273,1279,1283-1290`（见 ⑧ #2） |
| 17 | 复用来源（reuse-sources）接口本卡经编辑器「选择来源」消费；员工配置入口（`EmployeeConfigEditor.vue` 的 source-org props）不在本卡范围（T-0038 已交付页面的绑定模板弹窗改跳本路由占位） | 范围切分 | 旧 `TemplateEditor.vue:335-342`；T-0038 核对表第十一节之二 |
| 18 | 周期发现成功但无有效选中周期时，新增显式空态「请选择已发现的考核周期」（旧 `Templates.vue:35-66` 在该分支下除页头外完全空白） | 增量（纯前端最小修复，不改变任何业务规则；已登记 ⑧ #16） | 旧 `Templates.vue:35-66` 分支穷举 |

### ④ 能力边界对照（旧设计器独有能力 · 业务未用 · 不承接）

| # | 旧 bundle 能力 | 业务未用依据 | 处置 |
|---|---|---|---|
| 1 | 自由拖拽画布 / 任意组件类型（grid、grid-col、tab、tab-pane、card、sub-form、radio、date、input、number、select、checkbox…） | 业务文档只允许 static-text + textarea（`templatePresetModel.js:24-26` 门禁证明）；后端首表内非白名单类型 fail closed（`PerformanceV2KpiAdjustmentV1Binding.java:91-95,548-554`） | 不承接（任务卡 §5.1 明令） |
| 2 | `designerConfig` 九项关闭能力：`languageMenu`/`externalLink`/`formTemplates`/`eventCollapse`/`clearDesignerButton`/`importJsonButton`/`exportJsonButton`/`exportCodeButton`/`generateSFCButton`/`resetFormJson`（全 false） | 旧 `TemplateEditor.vue:352-364` | 不承接 |
| 3 | 事件函数体系（`formConfig.functions`/`onFormCreated`/`onFormMounted`/`onFormDataChange`） | 仅作 adapter 缺省补齐（`vformDocumentAdapter.js:35-39`），scaffold 不含（`scaffold.json:2-6`） | 不承接 |
| 4 | undo/redo 历史、节点树抽屉 | bundle 内置（`VFormDesigner.umd.js:72333`），业务无交互依赖 | 不承接 |
| 5 | bundle 内置「保存表单」按钮（`saveFormToServer`，带 legacy actor 传输） | 旧 `TemplateEditor.vue:756-761` 注释明确忽略该传输，改走自有冻结命令 | 不承接 |
| 6 | 运行值回填 `options.defaultValue` | 业务在来源注入时主动清除（`templatePresetModel.js:20-23,225-238`） | 不承接 |
| 7 | `v-form-render` 只读渲染组件 | 仅详情预览用；新仓以 T-0035 `VFormJsonRenderer` 等价承接 | 等价承接 |
| 8 | V1 考核表设计器（`/performance/FormDesigner`） | T-0037 范围 | 不做 |
| 9 | 权重合计 100 校验、KPI 行数上下限、重复绑定查重 | 旧模板设计器**没有**这些前端校验（`declaredKpiTotal` 恒为常量 100；权重是 static-text 占位；后端权威） | 不新增（严禁臆造业务规则） |
| 10 | 硬编码流程表单改 formJson | 任务卡 §7 明令不做 | 不做 |

### ⑤ 门禁与工程规范核验

| 项 | 依据 | 核验情况 | 打勾 |
|---|---|---|---|
| 单文件 ≤400 行（跳过空行与注释） | D18 / ESLint `max-lines` | 第一轮 39 个文件逐一实测无一超标（最高 `useTemplateDesigner.ts` 397、`TemplatesView.vue` 398）。第二轮返工（B2 关闭面 + G10 等）令 `TemplatesView.vue` 增至 411 有效行，按「先拆分再增长」拆出 `composables/templateOverlayClose.ts`（五个 overlay 关闭面）与 `composables/templateRowCommands.ts`（行命令分发，旧 `Templates.vue:1053-1059`）；`useTemplateLifecycle.ts` 增长前先拆出 `composables/templateLifecycleTypes.ts`（纯类型）。最终 35 个改动/新增 src+tests 文件逐一用 `max-lines` 规则实测，无一超标 | ☑ |
| 无硬编码色值 | D18 / `pnpm check:colors` | 旧硬编码色全部映射设计令牌（见 ③ #10）；`check:colors` 扫描 1004 文件通过 | ☑ |
| 无硬编码字号 | AGENTS.md §6 / 人工审计（无机器门禁） | 24 处 `font-size:12px` 收敛为 `var(--font-size-mini)`（tokens.scss:247 同值，零视觉差异）；3 处 13px + 1 处 16px 无对应令牌，原样保留并登记 ⑧ #20 待 Owner 裁定 | ☑ |
| 页面不直调 axios / `@/core/http` | D18 / `no-restricted-imports` | 全部接口收口 `src/api/performance-v2-settings/`（`index.ts` 聚合导出）；eslint 实跑 0 error | ☑ |
| 写命令错误归一化（BusinessError → 共享谓词） | 任务卡 §6 / T-0038 #23/#37/#45 同案 | 新增 `models/template-write-error.ts` 的 `normalizeTemplateWriteError`（按 `.raw` 形状判别，不复用 `preservedResultOf` 的漏冻结与 `unwrapResultError` 的 `code>=400` 误冻结两条路线）；`useTemplateLifecycle` / `useTemplateDesignerSubmit` / `useTemplatePresets` 三处 catch 入口一次性归一化后再喂谓词；删除 `useTemplatePresets` 本地重复的 `isUnknownResult` 改共享层 `isUnknownResultError`；单测以**真实 BusinessError 形态**锁定 stale / frozen / inUse / 幂等不符 / 未知结果五分支 | ☑ |
| Prettier 格式 | D18 | `prettier --check .` 全仓通过 | ☑ |
| 类型检查 / 生产构建 / 全量门禁 | 任务卡 §9 | `vue-tsc -b --force` 全仓 0 error；`pnpm verify` 退出码 0 | ☑ |
| 单元测试（不依赖真实后端） | D19 / 任务卡 | 第一轮新增 11 个 spec 共 173 用例；第二轮返工新增 `use-template-sources`(15)、`designer-recovery`(15)、`preset-disable-dialog`(9)、`ep-controlled-input`(3)、`template-row-commands`(6) 5 个 spec 共 48 例，并扩充 `use-template-list`/`use-template-presets`/`use-template-lifecycle`/`template-preset-model`/`template-model`/`use-template-designer`/`templates-view` 既有 spec。全部 mock/fixture，无网络依赖；模块目录 **34 spec / 596 用例全绿**，全仓 189 spec / 3592 用例全绿 | ☑ |
| 权限码与旧页一致 | AGENTS.md §6 | `perf:template:read` / `perf:template:save` 逐字符一致，统一 `usePermission().hasPermission` | ☑ |
| 复用 performance-shared / flow/dynamic-form，不重复移植 | 任务卡 §6 | 周期发现 `usePeriodDiscovery`、`entryClassForPath`、错误谓词 `resultReasons`、`toOrgCascaderTree`、`VFormJsonRenderer`、`tryNormalizeVFormDocument` 全部只读复用；**未复制任何函数体** | ☑ |
| 逻辑与视图分离 | AGENTS.md §6 | 业务计算/校验/命令构造下沉 `models/` 与 `composables/` 纯函数 | ☑ |
| 中文注释与文档 | D5 | 代码注释、提交信息、核对表全中文 | ☑ |
| 并发隔离（改动面） | 任务卡 §6 | 仅改 `src/api/performance-v2-settings/**`、`src/modules/performance-v2-settings/**`、`tests/unit/modules/performance-v2-settings/**`、`docs/checklists/performance-v2-settings.md`（追加）、`docs/migration-ledger.md`（仅本路由行）；未触碰公共层、performance-shared、并行兄弟模块、package.json 与主控独占文档 | ☑ |
| 旧问题只登记不擅改 | 红线 | ⑧ 节专条登记；D17.1 口径最小修复 3 处（③ #6/#7/#8）均注明依据 | ☑ |

### ⑥ 单测覆盖清单（T-0041 新增）

| 文件 | 覆盖要点 |
|---|---|
| `template-model.spec.ts` | 四个常量与白名单；`validateTemplateFormName` 边界（空/纯空格/100/101/非字符串）；`buildCreateBody`（无 expectedVersion、trim、冻结元数据）；`buildUpdatePatch` 恰五字段；`buildUpdateBody`（patch + expectedVersion）；`canApplyTemplateLifecycle` 真值表；`cloneTemplateDocument` 不别名；`isCompleteDocument`；`collectBusinessWidgets`（跳过布局件/无表返回空）；`describeDocumentShape` 计数与 marker |
| `kpi-adjustment-structure.spec.ts` | 结构化→formJson 生成；formJson→结构化反解析；往返无损（n=1/2/3/5）；14 绑定字段投影（末 14 位严格等于 FIXED_NAMES_ORDER 且唯一）；scaffold 适配（parse→n=1 占位文本；build→归一化 scaffold 深相等）；后端不变量镜像（marker/首表/类型白名单/id 文本非空唯一/4n+14 且 n≥1/位置名精确）；非法文档 fail-closed（缺 marker、缺表、未知类型、id 重复、业务件数非 4n+14、位置名错位） |
| `template-preset-model.spec.ts` | 三体（create 无 period/expectedVersion；update 三字段；disable 三字段）；`canApplyPresetLifecycle`；`isPresetReusable`；`sanitizeSourceDocument`（staffInfo 清空、输入件三处运行值清除、静态设计文本保留、深拷贝不别名、非文档入参返回 null、grid/tab 子键递归） |
| `template-api-contract.spec.ts` | 16 个函数逐个断言 method/url/params/data/headers（Idempotency-Key）/showError/preserveResultError；delete 不带 effectiveFromPeriod；push 恰四字段；读操作不设两个开关 |
| `use-template-list.spec.ts` | 权限与 `canWriteSelectedPeriod`；参数装配（status/staffName 有值才带）；seq 迟到守卫；fail-closed 清行；筛选/分页重置；周期切换清空；三个行可见性谓词；`staffAssociationView` 三态 |
| `use-template-lifecycle.spec.ts` | 权威预读与门（delete 关联数>0 文案、状态不符文案）；三种确认体形状；错误分流六分支；未知结果页面级冻结 + 同 key 重放；冻结期拒新命令；`rereadChangedDetail` 无条件重读与抽屉投喂；**新 http 通道 `BusinessError` 形态五分支**（stale warning+刷新 / frozen error 不刷新 / inUse error+刷新 / 幂等不符 warning+刷新 / 传输失败→`pageFrozen` 置位且弹窗不关、消息含「结果未知」） |
| `use-template-push.spec.ts` | HANDLING 周期解析与 fail-closed；预览投影；`pushZeroImpact`/`pushZeroImpactNotice` 三态；`pushDraftNotTarget`；`pushItemLines`；确认前三道守卫；成功双文案；失败保持弹窗 |
| `use-template-designer.spec.ts` | 四态初始化与 loadSeq 乱序防护；命令装配与 kind 路由（template/preset 两 id 空间）；STALE 恢复链（重读→勾选→新 key 重建）；冻结重放；来源注入（消毒 + `isPresetReusable` 复查）；`resolveSavedResourceId` 优先序；**`BusinessError` 形态两分支**（包 `PERF_STALE_VERSION` → `stalePending` 为真进入恢复链；传输失败 → `replayPending` 置位、`loading` 复位、消息含「结果未知」并同键重放） |
| `templates-view.spec.ts` | 管理模式切换与互不污染；无读权限面板；周期三态；冻结告警；详情/编辑器/推送/母版停用弹窗挂载与事件接线；内含 `describe('TemplateDetailDialog')` 覆盖详情弹窗基本信息字段渲染、版本下拉与历史只读、`detail` prop 直消费条件、渲染失败降级、操作按钮显隐与冻结提示条件（旧 `TemplateDetail.vue` 的组件级覆盖并入本 spec，不单列文件） |
| `template-write-error.spec.ts` | `normalizeTemplateWriteError` 三路径 + 旧形状透传；**全部以真实 `BusinessError`（`@/core/http`）造错**：code 400 且 `.raw` 为 Result → 还原 `.raw` 且 `isStaleVersionError===true`；code 500 且 `.raw` 为 Result → 仍走 `.raw`（证明不做 code 量级误判）且 `isInUseError===true`；code -1 且 `.raw` 为 AxiosError / HTML 体 / null → 还原为不带数值 code 的 Error 且 `isUnknownResultError===true`；普通 Error / 字符串 / 裸 Result 原样透传；各形态下 `messageOf` 取文 |

### ⑦ 验证记录（T-0041 会话实际执行）

> 全部命令在 worktree `D:\hf-project\oa-worktrees\oa-web-T-0041`（分支 `feat/T-0041-perf-v2-templates`，基线 `226ef53e00a70357fc65b3744a46e4d9bc46d225`）内实跑；后端未启动，单测全部 mock/fixture（D19）。表中为**最终态**退出码；开发过程中经两轮收敛（第一轮组件/页面类型错误清零，第二轮写命令错误归一化 + 字号令牌），每轮均复跑下表全部命令。

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm install` | 0 | Done in 9.3s（Ignored build scripts 提示为仓库既有配置，非本卡引入） |
| `pnpm exec vue-tsc -b --force` | 0 | 全仓库 0 error（本卡新增/修改文件全部清零） |
| `pnpm verify` | 0 | `typecheck`（`vue-tsc --noEmit`）→ `lint`（`eslint .`）→ `format:check` → `check:colors` → `test:unit` → `build`（`vue-tsc -b && vite build`）逐项通过，`✓ built in 29.18s` |
| `pnpm vitest run tests/unit/modules/performance-v2-settings` | 0 | 29 个 spec 全过，527 用例全过（其中本卡新增 11 spec / 173 用例：template-model 19、kpi-adjustment-structure 20、template-preset-model 12、template-api-contract 14、use-template-list 15、use-template-lifecycle 24、use-template-push 15、use-template-designer 25、use-template-presets 16、templates-view 13、template-write-error 9；`api-contract.spec.ts` 由 7 条路由断言扩到 8 条） |
| `pnpm vitest run`（全量回归，附加） | 0 | 184 个 spec / 3523 用例全绿 |
| `pnpm exec eslint`（本卡全部改动路径：`src/modules/performance-v2-settings`、`src/api/performance-v2-settings`、`tests/unit/modules/performance-v2-settings`） | 0 | 0 error / 0 warning |
| `pnpm exec prettier --check .` | 0 | All matched files use Prettier code style! |
| `pnpm check:colors` | 0 | 通过：未在 src/ 中发现硬编码色值（共扫描 1000 个文件） |
| `pnpm exec eslint <文件> --rule '{"max-lines":["error",{"max":400,"skipBlankLines":true,"skipComments":true}]}'`（39 个新增/修改文件逐一实测） | 0 | 全部 ≤400 有效行，无一触发 |

#### 未验证项（如实上报）

1. **真实后端运行时未验证**（D19）：后端未由本会话启动，全部单测为 mock/fixture；「接口契约零改动」仅经静态比对（旧 `templateApi.js` / `templatePresetApi.js` 逐函数对照）+ 单测对 method/url/params/data/headers 的断言保证，未经真实 HTTP 往返。需 Owner 起本机联调后端后由人工走查。
2. **`vue-tsc --noEmit` 在本仓库为空跑**：根 `tsconfig.json` 为 `files: []` + references 的解决方案式配置，`--listFilesOnly` 返回 0 个文件、恒 exit 0。因此 `pnpm verify` 的 `typecheck` 步不构成实质类型门禁；本卡以 `pnpm exec vue-tsc -b --force`（与 `pnpm build` 同口径）为权威类型门禁并已实跑通过。建议后续任务卡验证命令直接写 `vue-tsc -b`（已向主控上报）。
3. **结构化设计器 `k≥2` 的组件 id 命名约定为前端推导**：后端 `PerformanceV2KpiAdjustmentV1Binding.java` 只要求 id「文本、非空、唯一」，未规定命名格式；`k=1` 沿用旧 scaffold 既有 id，`k≥2` 由本卡按 `biz_kpi{k}_{role}` / `statictext_kpi_row_{k}_{j}` 推导。已登记待 Owner 与后端确认（不影响通过性，后端不校验格式）。
4. **旧 scaffold `.json` 未字节级复制**：`kpi-adjustment-v1-scaffold.json` 因 Prettier 会重排 JSON 格式而无法原样落盘（D18 禁止扩大 `.prettierignore`），改为在 `kpi-adjustment-scaffold.ts` 中以 TS 字面量承载，JSDoc 记录旧文件 SHA-256 `9804697FC53B2B39BDFC4E626B735C2D2F442CF4B3D87AC11AEEF81F053D590E` 以备比对。语义等价经单测断言（parse→build 往返归一化 scaffold 深相等）。
5. **首轮 `use-template-lifecycle.spec.ts` 的 inUse 用例实际未覆盖 inUse 分支**（自报）：该用例以 `disable` + `DRAFT` 详情触发，写命令在域门处已被拦下，断言通过但走的是域门分支。第二轮新增的 `BusinessError` inUse 用例已改用 `enable` 从 DRAFT 根放行以真实覆盖该分支；既有用例按「不删不改」原则原样保留，建议后续另卡修正。
6. **13px / 16px 字号无令牌可映射**：tokens.scss 仅有 12/14/15 三档，取最接近档有 1px 视觉差异，新增档位属公共层修改须单独成卡，故原样保留（见 ⑧ #20）。

### ⑧ 候选旧问题清单（仅上报不修改，由 Owner 逐条裁定）

1. `frontend/src/views/performance/v2/templates/Templates.vue:414` —— 给 `<template-detail>` 绑 `@refresh="loadTemplates"`，但 `TemplateDetail.vue:117-122` 全文只 emit `edit/copy/lifecycle`，从不 emit `refresh`：死监听，永不被触发；详情内操作后的列表刷新实际依赖生命周期成功路径的 `loadTemplates()`。新实现不迁该绑定。
2. `frontend/src/views/performance/v2/templates/Templates.vue:1100,1104` vs `:1273,1279` vs `:1283-1290` —— 生命周期写入口周期口径不一致：预读与冻结命令用 `record.effectiveFromPeriod || getPeriodParams()`，enable/disable 确认体用 `this.getPeriodParams()`（页面当前选中周期），delete 则不带 `effectiveFromPeriod`。行/详情周期与页面周期不同（例如抽屉以另一 scope 打开后触发）时，写入口周期与预读 scope 可能不一致。新实现按「接口契约零改动」原样承接三种形状，提请与后端逐字段核对。
3. `frontend/src/api/performanceV2/templateApi.js:57-59` vs `PerformanceV2TemplateResource.java:20`（后端只读） —— 文档口径称根 id 字段为 `id`，而旧页面全程读 `record.templateId`/`detail.templateId`、后端投影字段名也是 `templateId`；`templatePresetApi.js:183` 又出现第三种命名 `templateRootId`。三处命名混存，若后端列表 JSON 实际字段与文档不符则旧页面取值为 undefined。新实现以 `templateId` 为权威并做 `templateId ?? id` 兼容，**未改写任何线上字段**，提请 Owner/后端确认后统一文档。
4. `frontend/src/views/performance/v2/templates/TemplateEditor.vue:634` + `frontend/src/views/performance/v2/shared/validation.js:261-263` —— 复制名称 `原名 + ' (副本)'` 在源名接近 100 字符时必然超过上限，被名称校验拒绝而输入框 maxlength=100，保存必败且后缀硬编码。新实现保持旧行为（不静默截断），提请裁定是否截断或改后缀策略。
5. `frontend/src/views/performance/v2/templates/templateModel.js:210-214` —— `describeDocumentShape` 注释承诺「so the editor can surface immediate feedback」，但全仓无生产调用方（仅定义处与单测），4n+14 反馈用户从未看到。新实现补齐保存前结构自检（后端仍权威），属完成既定意图。
6. `frontend/src/views/performance/v2/templates/templatePresetModel.js:205-208` —— `sanitizeWidget` 对 grid/tab 按 `widget.widgetList` 递归，而 VForm 真实子键是 grid→`cols[]`、tab→`tabs[]`（同仓 `vformDocumentAdapter.js:473-490` 佐证）：含 grid/tab 文档的内部输入件运行值不会被消毒。当前门禁文档只含 table/table-cell，属防御性死路径；新实现按真实子键修正（D17.1 口径最小修复，行为等价）。
7. `frontend/src/views/performance/v2/templates/templatePresetModel.js:134-136` + `TemplateEditor.vue:1428-1447` —— `isPresetReusable` 为死导出；`usePresetSource` 用行 `presetId` 直接取详情，使用前未复查 `status==='ENABLED'`，列表加载后该母版可能已被停用（后端对 DISABLED 仍返回文档），过期列表行可把已停用母版注入编辑器。新实现注入前启用该复查（D17.1 口径最小修复）。
8. `frontend/src/views/performance/v2/templates/TemplateDetail.vue:143` —— `readOnlyVersion` prop 声明后组件内再无读取（历史只读实际由 `viewVersion !== null` 决定），调用方 `Templates.vue:1047,1437` 也只置 null；其存在使版本选择器 `v-if="!readOnlyVersion"` 恒真。新实现按 D17 删除该死 prop。
9. `frontend/src/views/performance/v2/templates/TemplateDetail.vue:268-271` 与 `:276-279` —— `formatDateTime` 与 `formatAuditTime` 实现完全重复；且 `String(time).replace('T',' ').substring(0,16)` 对数字时间戳（无 `T`）会原样吐长数字。新实现合并为一个函数并显式处理（行为等价）。
10. `frontend/src/views/performance/v2/templates/TemplateDetail.vue:205-218` vs 父级 `Templates.vue:414` —— 死监听与「详情页缺推送到本期入口」并存：详情冻结提示文案（`TemplateDetail.vue:112`）明说「推送到本期」不受影响，但抽屉按钮区（`:116-123`）没有该按钮（仅列表页有），用户可能在详情页找不到操作。新实现按旧交互原样承接（不加按钮），提请裁定。
11. `frontend/src/views/performance/v2/templates/TemplateDetail.vue:191` —— `availableVersions` 排序 `b-a` 对数字版本号正确，若后端改发字符串版本号会得 NaN 比较（顺序错乱不抛错）；`lifecycleHistory` 缺失时只能切启用/草稿两个版本。新实现保持旧排序并在核对表注明降级形态。
12. `frontend/src/views/performance/v2/templates/Templates.vue:778-788` vs `templateApi.js:249-250` —— 推送预览人名行按 `items.noForm/notStarted/draft/rejected/protected` 取键，计数却用 `protectedForms`（countKey 特判）；API 注释只称 "capped per-category staff details" 未给键名。若后端 items 键名不同，人名行静默不显示而计数仍准确。新实现按旧键名原样读取，提请与后端 preview 响应核对。
13. `frontend/src/views/performance/v2/templates/Templates.vue:1159-1174` —— `rereadChangedDetail` 在生命周期成功后无条件发一次详情 GET，即使抽屉未打开（仅按 `detailVisible && currentTemplateId===templateId` 决定是否消费结果）：非缺陷，可优化点，新实现原样承接。
14. `frontend/src/views/performance/v2/templates/TemplateEditor.vue:609-618` —— 复制默认目标周期在 `discoverablePeriods` 为空或页面周期不可写时静默为 `''`，直到提交才报「请选择有效的目标生效周期」，提示滞后。新实现保持旧行为（提交期校验），登记待裁定。
15. `frontend/src/views/performance/v2/templates/TemplateEditor.vue:742-747,751-755,922-925` —— 设计器未就绪（旧为全局插件未注册或 nextTick 重试耗尽）时 `getDesignerDocument()` 返回 null，提交提示「模板文档为空，请先编制模板内容」，与实际（设计器加载失败）不符；排障信息不足。新实现因自研设计器无异步装载，该分支自然消失（③ #2），此处仅登记旧缺陷。
16. `frontend/src/views/performance/v2/templates/Templates.vue:35-66`（周期状态分区）—— 若 CONFIG 发现成功、items 非空但全部不可写且 route query 也不匹配任何项，则无有效周期时模板主内容分支与 PRESET 分支都不成立，页面除页头外完全空白（`noPeriodsAvailable` 只覆盖 items 为空）。新实现按旧行为承接并补一个「有周期但无可选周期」显式空态（纯前端最小修复，不改变任何业务规则）。
17. `frontend/src/views/performance/v2/templates/TemplateEditor.vue:1646-1650`（`resetPresetEditorProps`）—— 两个 id 空间（templateId/presetId）每次进入互重置，设计正确但依赖调用方自觉；新实现以「一次打开只装配一个 mode 的命令对象」在 composable 层结构性保证（kind 路由），不依赖页面自觉重置。
18. 横切（已知 E①，归 T-0043）：新 http 通道失败 rejection 为 `BusinessError`（原始 Result 挂 `.raw`），而 `performance-shared/resultReasons` 谓词按旧约定读 `.data`（T-0038 核对表第十二节 #23/#37/#45）。本卡在模块内适配：新增 `models/template-write-error.ts` 的 `normalizeTemplateWriteError`，在 `useTemplateLifecycle.handleError`、`useTemplateDesignerSubmit.execute` catch、`useTemplatePresets.execute` catch 三处入口一次性归一化后再喂谓词，**不修改共享层与公共层**，如实上报待 T-0043 统一裁定（含下文 #19/#20 两条不得照抄的既有路线缺陷）。
19. `src/modules/performance-v2-settings/composables/usePersonalSchemes.ts:188`（T-0038 G1 已交付代码，非旧源码）—— `unwrapResultError` 以 `candidate.code >= 400` 判别「传输失败」，但后端 `BaseExceptionHandler.java:94/104/119/134/147/157/167/177/187` 会以 **HTTP 200 + 顶层 code 400/404/405/500** 发业务失败（`Result.error(HttpStatus.*)`，`ResultStatus.UNKNOW_ERROR` 亦为 500 档）。凡后端用 ≥400 业务码拒绝的写命令（如参数校验失败族），该 helper 会还原为不带数值 code 的普通 Error，使 `isUnknownResultError` 误判为「业务结果未知」→ 命令被误冻结、用户须取消重来（安全方向，但非旧行为）。**只登记不擅改**：修正会改变 T-0038 已审查行为，须另卡并经 Owner 确认。T-0041 未复用该 helper，改用按 `.raw` 形状判别的 `models/template-write-error.ts`（见 ⑤ 门禁表与 ⑦ 验证记录）。
20. 硬编码字号（违反 AGENTS.md §6「字号一律使用设计令牌」，但 `check:colors` 只查色值故无机器门禁）：本卡新增 .vue 经 grep 实测共 28 处——`font-size:12px` 24 处（`views/TemplatesView.vue:457`；`components/templates/{TemplateTable:234,238,259,262; TemplatePushDialog:199,213; PresetPanel:201,211,218; TemplateDetailDialog:385,391; TemplateLifecycleDialog:87; TemplateLifecycleHistory:77; TemplateMainPanel:126; PresetDisableDialog:77}`；`components/template-designer/{KpiStructureEditor:149,157,163; TemplateDesignerDialog:300,333,343; TemplateSourcePickerDialog:281,289}`）、`font-size:13px` 3 处（`TemplatePushDialog:168,181`、`TemplateSourcePickerDialog:275`）、`font-size:16px` 1 处（`TemplateDesignerDialog:352`）。`src/styles/tokens.scss:247` 的 `--font-size-mini` 恰为 12px，故 24 处 12px 已收敛为 `var(--font-size-mini)`（同行内同值替换，零视觉差异）；**13px 与 16px 在 tokens.scss 中无对应档位**（现有 `--font-size-base:15px`/`--font-size-small:14px`/`--font-size-mini:12px`），取最接近档会有 1px 视觉变化，新增档位属公共层修改须单独成卡，故原样保留并上报待 Owner 裁定。模块目录内 T-0038 名下文件另有 16 处 12px 与 8 处 13px（分布于 `components/departments/`、`components/schemes/`、`components/publication-groups/`、`views/DepartmentsView.vue`、`views/PublicationGroupsView.vue`、`views/preflight-page.scss`），非本卡范围未动，建议随公共层字号令牌补档另卡统一收敛。间距/宽高硬编码不在规范枚举（颜色/字号/间距）内，且 tokens.scss 未定义任何间距令牌（全仓 `var(--spacing` 零命中），属仓库级缺口，已在 ③ #11 登记「布局常量原样保留」。
21. `frontend/src/views/performance/v2/templates/templatePresetModel.js:205-208` 的 grid/tab 递归键名错误（见 #6）——第一轮已按真实子键（grid→`cols[]`、tab→`tabs[]`）修正，但 `sanitizeWidgetList` 仍把 col/tab 容器当叶子，未继续递归容器自身的 `widgetList`，嵌套子控件的运行值仍不被消毒。第二轮返工（G6）已改为「递归到叶子」。**需 Owner 裁定口径**：当前 `KPI_ADJUSTMENT_V1` 门禁文档只含 static-text/textarea（无 grid/tab），该分支实际不可达，属防御性修正；新旧行为差异为「容器自身 options 是否也不该清」。若裁定保持旧行为，回退 `models/template-preset-model.ts` 的 grid/tab 两个分支即可（约 8 行）。
22. Element Plus 受控 prop 误用（EP 2.14.7：`el-input`/`el-select` 只声明受控 prop `modelValue`，`input.mjs:36`/`select.mjs:26`；`el-input` 另有 `inheritAttrs:false` + `v-bind="$attrs"`（`input.vue:63,431`）使**初始值仍能显示**，但 `nativeInputValue` 恒空导致 `showClear` 恒假（`input.vue:138`）、`show-word-limit` 计数恒 `0/N`（`:140-148`），且输入框并非真受控——父级重渲染会把陈旧值贴回 DOM）：第一轮本卡自有 5 处（`TemplateDesignerDialog` 名称框/只读生效周期框/两个冻结元数据框、`TemplateSourcePickerDialog` 母版名称框），第二轮已全部改 `:model-value`，并以**真实 EP DOM 断言**锁定（`ep-controlled-input.spec.ts`：字数计数 `3 / 100`、清空图标 `visibility:visible`；两者在未受控源码上实测失败）。审查退回的 B1（筛选栏两处）属同族。**其他模块（T-0038/T-0039/T-0040 名下页面）是否残留未逐一核查**，建议主控另卡做一次全仓扫描（可 grep `<(el-input|el-select)[^>]*:value=` 或增设 ESLint 规则），本卡不越界修改。

---

## 第十五节 审查退回返工记录（第二轮）

**审查结论**：`退回`（绑定分支 `feat/T-0041-perf-v2-templates` / HEAD `d8cc68c5fcc087c213747dc1cc773892e3744ba0`）。机器门禁全绿，但页面接线层存在 7 项阻塞缺陷（B1~B7）与 13 项一般缺陷（G1~G13），多项核心功能实际不可用；527 例单测全绿未能发现，根因是视图层单测把 Element Plus 交互组件全部 stub、只断言「组件已挂载」（S1）。

**执行方式**：主程统筹，5 个 subagent 并行返工（写范围互不相交：P1 视图接线 / P2 来源面板 / P3 设计器与提交恢复 / P4 生命周期与消毒 / P5 母版停用弹窗），主程负责定向核实、范围边缘项与收口。

### ① 阻塞缺陷逐条修复

| # | 根因（新代码现场） | 修复位置 | 旧源码依据 | 回归测试 |
|---|---|---|---|---|
| B1 | `useTemplateList.ts:122-123`、`useTemplatePresets.ts:148-149` 的 `filters`/`pagination` 为**普通对象**（无响应式，筛选值与分页无法回显）；两处 handler 无参且从不写 `filters.*`；视图 4 个事件全部丢弃载荷；`TemplateFilterBar.vue:5,21,29`、`PresetPanel.vue:23,36,44` 用 `:value=`（EP 只认 `modelValue`）且新增 `@input` 逐键重载 | `useTemplateList.ts`（reactive + `handleFilterChange(status?)`/`updateStaffNameFilter`/`handleStaffNameSearch(value?)`）、`useTemplatePresets.ts`（同构 + `updateNameFilter`）、`TemplateFilterBar.vue`/`PresetPanel.vue`（`:model-value` + `@update:model-value` 只写不重载，重载仅 Enter/clear/按钮）、`TemplatesView.vue:94-96,124-126`（载荷透传） | `Templates.vue:83-110,929-943,988-1023` | `use-template-list.spec.ts` / `use-template-presets.spec.ts` 各 3 例（值进 GET、清空回全量、页码重置、键入不重载、reactive 回显） |
| B2 | `TemplateDialogStack.vue:84,105,121,151,246` emit 五个关闭事件，`TemplatesView.vue` 一个都没绑 → 打开后无法关闭 | `TemplatesView.vue:169-173` 绑定到五个命名处理器；实现拆至新建 `composables/templateOverlayClose.ts`（`closeIfHidden` 只受理 false 载荷 + `handleDetailVisibleChange` 经函数赋值） | 旧 `:visible.sync`（`Templates.vue:402,440,479,571`） | `templates-view.spec.ts` B2 2 例（驱动型：先置 visible=true 再 emit false，断言四态/抽屉态真的变 false） |
| B3 | `PresetDisableDialog.vue:48-60,19,26,65-71` props/emits 未声明 reason/confirmed/update:visible，v-model 只写本地 ref → 恒弹「请输入停用原因」、取消无效 | `PresetDisableDialog.vue`（补 props/emits、改受控、删除本地 ref、关闭一律回传） | `Templates.vue:569-605` | `preset-disable-dialog.spec.ts`（受控回传、关闭 emit、frozen 态、端到端 reason 进体） |
| B4 | `useTemplatesPage.ts:309-320` 构造 `useTemplateSources` 未注入周期，全仓 `setPeriod` 零调用 → 同部门参考整链静默空列表 | `useTemplatesPage.ts:322-330`（注入 `getPeriod`/`isPresetMode`）、`useTemplateSources.ts:91-93,224-245`（open 内 `setPeriod` + 按守卫加载） | `TemplateEditor.vue:1317-1319` | `use-template-sources.spec.ts` B4 5 例 |
| B5 | `KpiStructureEditor.vue:96` 一次性深拷贝无 props 监听；`useTemplateDesigner.ts:261-281` 不复位 structure/document → 权威 GET resolve 后表格不同步，任一次 onEdit 以陈旧行覆盖权威文档 | `KpiStructureEditor.vue:110-128`（watch + 逐字段深比较区分外部载入/自我回流）、`useTemplateDesigner.ts:274-275`（reset 清空） | `TemplateEditor.vue:723-755` | `designer-recovery.spec.ts` B5 |
| B6 | 三处裸读 `body.templateDocument`，而 PUT 体是 `{effectiveFromPeriod, patch:{...}, expectedVersion}` → 恢复即丢内容 | `models/template-model.ts:156-169` 新增 `getCommandDocument`（旧 `getCommandDocument` 口径：先 patch 后顶层），三处改用 | `TemplateEditor.vue:1240-1247` | `designer-recovery.spec.ts` B6 |
| B7 | `useTemplateDesignerSubmit.ts:293-308` 无条件进 stale 门禁 → copy(POST) 收到 stale 会发 `GET /templates/null` | 同文件 `:309-316` 非 PUT 早退（warning「数据状态已变化，请重新提交」） | `TemplateEditor.vue:1066-1072` | `designer-recovery.spec.ts` B7 + `use-template-designer.spec.ts` 1 例 |

### ② 一般缺陷逐条修复

| # | 修复位置与要点 |
|---|---|
| G1 | `useTemplateDesignerSubmit.ts:318-324`：stale 入口补 `loading=false`、所有者名称/文档还原、自动 `refreshStaleDetail()`（旧 `:1097-1100`） |
| G2 | 同文件 `:335-355`：刷新只用所有者周期（删 live input 兜底）；`!data.rootVersion` → 「系统内部错误，请稍后重试」且不置 `staleReady`（旧 `:1116-1119,1126-1128`） |
| G3 | `useTemplateLifecycle.ts:110-116,142-143,157-158,329-347,375-376`：`open()` 留存 `capturedPeriod`，`handleConfirm` 用「捕获周期 ?? 页面周期」装配命令周期，`openFrozenModal` 以冻结命令周期刷新（旧 `:1100-1104,1299`）；写体周期仍取页面周期（旧 `:1273/:1279`）。核对表 ③ #16 口径同步细化 |
| G4 | `templateLifecycleCopy.ts:89` 改用模块内 `templateStatusLabel`（旧 `:1130` + `:896-899`），不再输出原始状态码 |
| G5 | `TemplateMainPanel.vue` / `PresetPanel.vue` 冻结告警补 `!modalVisible` 条件，新增 prop 由 `TemplatesView.vue:79,115` 传入（旧 `:70,290`） |
| G6 | `template-preset-model.ts:233-250`：grid→`cols[]`、tab→`tabs[]` 后继续递归每项自身 `widgetList` 到叶子；口径待 Owner 裁定（⑧ #21） |
| G7 | `models/template-model.ts:135` 空名文案改「模板名称不能为空」（旧提交路径 `shared/validation.js:257-259`；`templateModel.js:56` 为旧死函数），5 处既有断言同步更新 |
| G8 | `useTemplateSources.ts:224-269`：`open()` 重置 `activeTab`、清三个错误、按 `!presetMode` 守卫懒加载部门树/部门列表；新增 `changeOrg()` 递增 `detailSeq` + 重置 `deptPage`（旧 `:1306-1320,554-561`） |
| G9 | `TemplateDesignerDialog.vue:102,118`：复制目标周期选择器补 `!recoveryActive` 守卫，恢复态改显只读周期（旧 `:495-497`） |
| G10 | 新建 `models/template-recovery-display.ts`（旧 `formatRecoveryIdentity`/`formatPeriodLabel`/两条告警标题纯函数化），`useTemplateDesigner.ts:220` 改用；视图 `TemplatesView.vue:422-427` 改用 `formatPeriodLabel` 并感知所有者周期 |
| G11 | 核对表 `:1476` 缩写表与 ② 第 1 行「scaffold 字节级复制 / `fixtures/*.json`」改为「TS 字面量承载 + 旧 `.json` SHA-256 记录」，消除与 ⑦ #4 的矛盾 |
| G12 | `src/app/router.ts:240` 陈旧注释更正为「T-0038 7 条 + T-0041 templates 1 条，共 8 条路由」（**仅注释，零功能改动**，属任务卡允许面内的注释级修正，已披露待 Owner 确认） |
| G13 | 保留 `TemplatesView.vue:71-73` 的「请选择已发现的考核周期」空态分支，按审查意见在核对表 ③ #18 与 ⑧ #16 登记为增量 |

### ③ 主程自查追加项（审查清单未覆盖，同族缺陷）

1. **EP 受控 prop 误用 5 处**（详见 ⑧ #22）：`TemplateDesignerDialog.vue` 名称框/只读生效周期框/两个冻结元数据框、`TemplateSourcePickerDialog.vue` 母版名称框原用 `:value=`/`value=`。经读 EP 2.14.7 源码 + 实埋探针核实：因 `inheritAttrs:false` + `v-bind="$attrs"`，**初始值仍能显示**（非「渲染为空」），但 `nativeInputValue` 恒空使 `showClear` 恒假、`show-word-limit` 计数恒 `0/N`，且非真受控（父级重渲染贴回陈旧值）。已全部改 `:model-value`，并以真实 EP DOM 断言锁定（`ep-controlled-input.spec.ts`：`3 / 100` 与清空图标 `visibility:visible`，两者在未受控源码上实测失败）。
2. **`loadDepartments` 无周期分支补回错误文案**（P2 交付，主程已读旧源码核实）：旧 `TemplateEditor.vue:1372-1376` 会置「当前周期不可用，无法读取同部门模板」，第一轮实现为静默清空；已按旧口径补回，属「有旧源码依据的规格外对齐」。
3. **`useTemplateSources.ts` 返回面收敛**：删除末尾 `as UseTemplateSourcesReturn & {...}` 断言，把 `setPeriod`/`setSourceOrgContext`/`changeOrg` 收进正式接口（`TemplateDialogStack.vue`/`TemplatesView.vue` 零改动）。
4. **`setSourceOrgContext` 无调用方**：员工部门上下文注入面为预留能力（旧 props 等价），未删改，已上报待 Owner 裁定。
5. **B2 首版修复自身两处缺陷（由测试实测发现后修正，写法已写进 `templateOverlayClose.ts` JSDoc 钉住）**：
   - 原 `(v) => !v || xxx.close()`：真实关闭载荷为 `false` 时 `!v` 为真而短路，`close()` 永不执行（逻辑写反，只在打开方向执行）；
   - 原 `(v) => (detailVisible.value = v)`：`detailVisible` 是 `<script setup>` 顶层 ref，模板表达式中被自动解包为布尔，`.value =` 运行期抛 `TypeError`；
   - 另发现 Vue 编译器把 `@x="closeIfHidden(f)"` 这类**表达式**编译为 `$event => closeIfHidden(f)`——只求值并返回内层闭包、**从不调用它**，故关闭处理器必须在 setup 期创建后以**字符串字面量**绑定。
6. **第二轮新增/改动的测试**：新建 `use-template-sources.spec.ts`(15)、`designer-recovery.spec.ts`(15)、`preset-disable-dialog.spec.ts`(9)、`ep-controlled-input.spec.ts`(3)、`template-row-commands.spec.ts`(6) 共 5 spec / 48 例；`templates-view.spec.ts` 追加 B2×2 + G5×4；`use-template-list`/`use-template-presets` 各 +3；`use-template-lifecycle` +5（G3×3、G4×2）；`template-preset-model` +3（G6）；`template-model` +1（G7 文案）；`use-template-designer` +1（B7 非 PUT）。模块目录 **34 spec / 596 例**，全仓 189 spec / 3592 例全绿。
7. **验证命令（第二轮终态，全部退出码 0）**：`pnpm install`；`pnpm exec vue-tsc -b --force`（权威类型门禁，0 error）；`pnpm verify`（`✓ built in 25.91s`）；`pnpm exec vitest run tests/unit/modules/performance-v2-settings`（34 spec / 596 例）；`pnpm exec vitest run`（189 spec / 3592 例）；`pnpm exec eslint`（`src/modules/performance-v2-settings`、`src/api/performance-v2-settings`、`tests/unit/modules/performance-v2-settings`、`src/app/router.ts`，0 error / 2 warning）；`pnpm exec prettier --check .`；`pnpm check:colors`（1004 文件）；35 个改动/新增文件逐一 `max-lines` 实测无超标；`git merge-tree a735dd6 <新HEAD>` 只读模拟无冲突。**`vue-tsc --noEmit` 仍为本仓空跑，不作为门禁**（见 ⑦ 未验证项 #2）。
8. **已知残留（不阻断，如实上报）**：`designer-recovery.spec.ts` 有 2 条 `vue/one-component-per-file` **warning**——该规则在本仓为既有容忍模式（T-0037 名下 spec 有 6 处同类 warning，`eslint .` exit 0），本卡未加 `eslint-disable` 绕过。
