# 统计报表与绩效入口迁移核对表（T-0036）

> **任务卡**：`docs/tasks/T-0036.md`
> **任务分支**：`feat/T-0036-stat-achieve`（以任务卡 §1 为准；分节 g2 头部曾误写 `feat/T-0036-stat-performance`，汇编时已勘正）
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0036`
> **参照旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（只读路径 `D:\hf-project\oa\frontend`；四个分组开工时均实测 `master` HEAD 与之一致。旧仓工作区另有与本任务无关的脏改动 `src/views/flow/form/project_manage/BailPayApply.vue` 及若干未跟踪文件，未触碰、原样保留，仅备查）
> **路由范围**：`/stat` 重定向 + 19 个 stat 子路由 + `/achieve` 重定向 + `/achieve/index`，共 **22 条**（20 个挂组件页面路由，其中含 2 组大小写别名；2 条重定向）
> **打勾口径**（`D22`，`docs/decisions.md:130,210`）：已对照旧源码核对即可打勾；与旧实现的差异凡源自任务卡授权（`LI-118` ①②③④、`D17`/`D6` 等）或 Owner 已裁定 LI 的条目也可打勾，但必须在备注注明依据；未完成核对的条目不得打勾；测试覆盖由任务卡单测清单另行约束，不作为打勾条件。
> **收口说明**（收口阶段填写）：一至六节已逐项对照 `src/modules/stat`、`src/api/stat`、`tests/unit/modules/stat` 的真实代码与旧仓基准 commit 源码完成核对。第二、五、六节及 4.1 原无核对框的表格已补「打勾」列。打勾格内**括注即差异依据**（指向第九节条目）；无括注者表示实现与旧源码一致。实现与原描述有出入处已以实现为准修正描述并注明「勘正」。**收口结果：一至八节核对框共 613 项，已全部打勾**——原唯一未打勾项 4.1「起止互斥 watch」（g3 五页单侧实现，见第九节 #19）已按独立预检 B1 意见修复为双侧实现后补勾。
> **汇编说明**：本文件由 `docs/checklists/stat-parts/` 下 4 个分节汇编而成（g1 印章证照组 / g2 考勤外出组 / g3 投标资金组 / g4 流程费用组），原分节目录在确认内容完整并入后删除。各组正文中的候选问题编号（g1·G-xx、g2·①-⑳、g3·各页序号、g4·G-xx）统一收入第十节。除特别说明外，`文件:行` 依据均相对旧仓 `D:\hf-project\oa\frontend\src\`。

---

## 一、路由与页面清单

| # | 路由路径 | 路由名称 | 页面标题 | 旧前端文件（实测） | 路由定义行号 | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|---|
| 1 | `/stat` | —（根） | 统计分析 | —（重定向） | `router/stat/index.js:26-38`（根 redirect） | 重定向至 `/stat/index`（`src/modules/stat/routes.ts`） | [x] |
| 2 | `/stat/index` | `statindex` | 统计 | `views/stat/Index.vue`（52 行，入口卡片页） | `router/stat/index.js:39-46` | `src/modules/stat/views/StatIndexView.vue` | [x]（入口卡片图标以 Element Plus 图标等价承接，见九-#21） |
| 3 | `/stat/projectsealuse` | `statprojectSealUse` | 项目章使用统计 | `views/stat/projectSealUse/Index.vue`（391 行） | `:47-52` | `StatProjectSealUseView.vue` | [x] |
| 4 | `/stat/sealuse` | `statsealUse` | 公章使用统计 | `views/stat/sealUse/Index.vue`（389 行） | `:53-59` | `StatSealUseView.vue` | [x] |
| 5 | `/stat/attenallege` | `statAttenAllege` | 考勤异常统计 | `views/stat/attenAllege/Index.vue:1-360` | `:60-66` | `StatAttenAllegeView.vue` | [x] |
| 6 | `/stat/holiday` | `statHoliday` | 休假统计 | `views/stat/holiday/Index.vue:1-375` | `:67-73` | `StatHolidayView.vue` | [x] |
| 7 | `/stat/overtime` | `statOvertime` | 加班统计 | `views/stat/workOvertime/Index.vue:1-357` | `:74-81` | `StatOvertimeView.vue` | [x] |
| 8 | `/stat/out` | `statOut` | 外出统计 | `views/stat/out/Index.vue:1-317` | `:82-89` | `StatOutView.vue` | [x] |
| 9 | `/stat/bid` | `statBid` | 投标项目统计 | `views/stat/bid/Index.vue`（517 行） | `:90-97` | `StatBidView.vue` | [x] |
| 10 | `/stat/bidresult` | `statBidResult` | 中标项目统计 | `views/stat/bidResult/Index.vue`（503 行） | `:98-103` | `StatBidResultView.vue` | [x] |
| 11 | `/stat/depositpay` | `statDepositPay` | 保证金支付统计 | `views/stat/depositPay/Index.vue`（450 行） | `:104-111` | `StatDepositPayView.vue` | [x] |
| 12 | `/stat/depositback` | `statDepositBack` | 保证金返还统计 | `views/stat/depositBack/Index.vue`（435 行） | `:112-118` | `StatDepositBackView.vue` | [x] |
| 13 | `/stat/licenceback` | `statLicenceBack` | 证照返还统计 | `views/stat/licenceBack/Index.vue`（500 行） | `:119-125` | `StatLicenceBackView.vue` | [x] |
| 14 | `/stat/trip` | `statTrip` | 出差统计 | `views/stat/trip/Index.vue:1-313` | `:126-132` | `StatTripView.vue` | [x] |
| 15 | `/stat/bidpay` | `statBidPay` | 工程款支付统计 | `views/stat/bidPay/Index.vue`（301 行） | `:133-139` | `StatBidPayView.vue` | [x] |
| 16 | `/stat/rollback` | `statRollback` | 流程回退统计 | `views/stat/processRollback/Index.vue`（538 行） | `:140-146` | `StatProcessRollbackView.vue` | [x] |
| 17 | `/stat/timeout` | `statTimeout` | 流程超时统计 | `views/stat/processTimeout/Index.vue`（539 行） | `:147-153` | `StatProcessTimeoutView.vue` | [x] |
| 18 | `/stat/administrative` | `Administrative` | 入退宿统计 | `views/stat/administrative/index.vue`（479 行） | `:154-161` | `StatAdministrativeView.vue` | [x] |
| 19 | `/stat/ConstructorLicenceCost` | `ConstructorLicenceCost` | 建造师证照费用统计 | `views/stat/constructorLicenceCost/index.vue`（406 行） | `:162-169` | `StatConstructorLicenceCostView.vue`（**含小写别名 `/stat/constructorLicenceCost`**） | [x]（小写别名以记录级 alias 注册，任务卡 §3 授权，见九-#23） |
| 20 | `/stat/PerformanceOfContract` | `PerformanceOfContract` | 履约出场费用统计 | `views/stat/PerformanceOfContract/Index.vue`（368 行） | `:170-177` | `StatPerformanceOfContractView.vue`（**含小写别名 `/stat/performanceOfContract`**） | [x]（同 #19，见九-#23） |
| 21 | `/achieve` | —（根） | 绩效管理 | —（重定向） | `router/achieve/index.js:3-13`（根 redirect） | 重定向至 `/achieve/index`（`src/modules/stat/routes.ts`） | [x] |
| 22 | `/achieve/index` | `achieveindex` | 绩效 | `views/achieve/Index.vue`（18 行静态占位） | `:14-21` | `src/modules/stat/views/AchieveIndexView.vue`（保留占位并提供前往 `/performance` 快捷入口） | [x]（占位文案保留 + 任务卡 §3 授权的 /performance 快捷入口，见九-#22） |

（视图均位于 `src/modules/stat/views/`；页面文件行数以任务卡 §3 为准。）

**大小写要点**（g4 分节实测）：`ConstructorLicenceCost`、`PerformanceOfContract` 的 path 与 name 均为**大写驼峰**（`router/stat/index.js:163-164,171-172`），是 stat 路由表中仅有的两条非全小写 path；name 命名不统一（`statindex` 全小写、`statprojectSealUse` 小驼峰、`Administrative`/`ConstructorLicenceCost`/`PerformanceOfContract` 大驼峰）。新仓按任务卡 §3 第 19/20 行为后两者同时注册小写别名路由。 [x]（`routes.ts:155-172` 原样承接 PascalCase path/name 并注册小写 alias）

**入口页要点**：`views/stat/Index.vue` 仅一张 120×120 卡片（图标 `/static/img/favicon.png` + 文案「公章使用统计」），点击 `jumpRpt('sealuse')` 跳 `/stat/sealuse`（`views/stat/Index.vue:5-8,22-26`）；`views/achieve/Index.vue` 为 18 行纯静态占位「我是achieve页面」（`views/achieve/Index.vue:4-6`）。详见 5.8。 [x]（`StatIndexView.vue:26-29` 单卡片跳 `/stat/sealuse`；`AchieveIndexView.vue:22-23` 占位文案保留；图标与快捷入口差异见九-#21/#22）

**免授权白名单**：22 条路由对 `Constant.js:44-51` 的 46 条 `ignoreAuthPage` 白名单**零命中**（`interceptor/index.js:36-45` 小写子串匹配实测），新仓不为这些路由标 `skipMenuAuth`（详见 5.9）。 [x]（全部路由不标 `skipMenuAuth`，`statRoutes.spec.ts:106` 断言）

**行号读数说明**：上表路由定义行号统一采用 g4 分节全表（5.7）读数；g1/g2 分节早期实测存在 ±1 行出入（按 g1/g2 原始记录为 `router/stat/index.js:118-124`（licenceback）、`:61-66`（attenallege）、`:68-73`（holiday）、`:75-80`（overtime）、`:83-88`（out）、`:126-131`（trip）），不影响结论，收口阶段以旧仓实时代码复核为准。

---

## 二、印章证照组

本组路由：`/stat/projectsealuse`、`/stat/sealuse`、`/stat/licenceback`、`/stat/administrative`（第一节 #3、#4、#13、#18）。内容汇编自分节 g1；本组候选旧问题（G-01～G-19）已并入第十节，正文引用编号不变。

### 2.1 组头与公共事实

> **旧源码文件简称**（下文 `文件:行` 均相对 `D:\hf-project\oa\frontend\src\`）：
> - 旧① = `views/stat/projectSealUse/Index.vue`（391 行）
> - 旧② = `views/stat/sealUse/Index.vue`（389 行）
> - 旧③ = `views/stat/licenceBack/Index.vue`（500 行）
> - 旧④ = `views/stat/administrative/index.vue`（479 行）
> - store = `store/modules/stat/index.js`；dict = `store/modules/system/dict/index.js`；licence = `store/modules/licenceManage/index.js`
>
> **公共事实**（已实读核对）：
> - 旧 HTTP 封装：`httpCall.post(url, data)` → `data` 作 JSON 请求体；`httpCall.get(url, data)` → `data` 作 URL 查询参数并追加防缓存随机数；响应 resolve 完整 `Result`（`code==0`），页面取 `res.data`（`common/js/http/httpAdapter.js:22-39`、`common/js/http/http.js:67-83`）。
> - `util.formatTime(value,'yyyy-MM-dd')`：`new Date(value)` 后格式化为 **`yyyy-MM-dd` 字符串（并非时间戳，旧注释"时间转化为时间戳"为误导）**；入参为空时**返回 `undefined`**（`utils/util.js:143-166`），POST JSON 序列化时该字段被丢弃。
> - `util.formatTimeStamp(value)`：转**毫秒时间戳**，空值返回 `''`（`utils/util.js:172-175`）。
> - 权限函数 `checkCurrActionAuthed(code)`：localStorage `authMenus.permissions` 忽略大小写精确匹配（`interceptor/index.js:71-79`）。
> - 导出基址 `Constant.apiBaseUrl = resovleHostIp() + '/' + CONTEXT_PATH`（`Constant.js:56`）。
> - 旧图表组件 `views/stat/charts/BarChart.vue`（props `labels`+`datasets[{label,data}]`，mounted 一次性渲染、随机背景色 `:16-29`）、`views/stat/charts/PieChart.vue`（props `labels`+`data` 数值数组，同样一次性渲染 `:20-38`）——新仓统一改用 `OaChart`/`buildBarOption`/`buildPieOption`（LI-118④）。

**页面顶部视图切换**（旧①②共有）：`type` 0=明细列表 / 1=统计图表，按钮组切换 `handleType`（旧①:10-13,356-358；旧②:10-13,355-357）；旧③「统计图表」按钮被注释，`type` 恒为 0（旧③:10-13，详见候选旧问题 G-06）。 [x]（`SealUseStatPanel.vue:57-60` 本地切换不发请求；证照返还页不设切换）

### 2.2 项目章使用统计（`/stat/projectsealuse`）

对照旧① + `store/modules/stat/index.js` + `store/modules/system/dict/index.js`

#### 2.2.1 筛选字段（折叠面板「高级筛选」内，回车即查询）

> 收口注：新仓筛选项置于 `StatFilterCard`（`src/modules/stat/components/StatFilterCard.vue:18-28`）常显卡片，旧 `b-collapse` 折叠开关未保留（呈现层等价承接，见九-#21）；文本输入保留回车查询（`SealUseStatPanel.vue:90`）。

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `sealDesc` 公章名称 | 下拉（含「请选择」） | 用户字典 `getDictValByKeyCode('sealDesc')` → `GET /custom/dict/getDictValByKeyCode?keyCode=sealDesc`（dict/index.js:192-198）；option `value=keyValue`、显示 `valueName` | `''` | 旧①:23-28, 268-270 | [x] |
| `orgName` 部门名称 | 文本输入 | — | `''` | 旧①:30-34 | [x] |
| `isProject` 是否关联项目 | 下拉 | 静态：`''`请选择 / `'1'`是 / `'0'`否（字符串值） | `''` | 旧①:35-43 | [x] |
| `dateMod` 时间段 | 下拉 | 静态「`''`请选择 / `365`按年份查询（数字）」+ 系统字典 `getSmDictValByKeyCode('dateMod')` → `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod`（dict/index.js:110-115），option `value=keyValue`、显示 `valueName` | `''` | 旧①:45-52, 265-267 | [x] |
| `someYear` 统计年份 | 下拉（`dateMod==365` 时显示） | `someYearList` = 当前年份往前推 20 年的**数字数组**（旧①:271-274）；选 365 时默认置 **2018** | `''` | 旧①:54-60, 285-297 | [x] |
| `startTime` 申请时间 | `vue-datepicker-local`（`YYYY-MM-DD`、clearable；`!param.dateMod` 时显示） | — | `''` | 旧①:61-66 | [x]（LI-118①/D6：el-date-picker，见九-#6） |
| `endTime` 至 | 同上 | — | `''` | 旧①:67-72 | [x]（LI-118①/D6：el-date-picker，见九-#6） |

**dateMod 联动 `dateModChange`**（旧①:285-297）：选非 365 的字典值 → 清空 `startTime/endTime/someYear`；选 365 → 清空 `startTime/endTime` 且 `someYear=2018`（硬编码）；选空 → 仅清 `someYear`。 [x]（`useStatDateRange.ts:59-71` 三分支）

**起止时间 watch 校验**（旧①:247-261）：开始晚于结束 → 清空开始并 warning「开始时间不能晚于结束时间」；结束早于开始 → 对称处理。 [x]（双侧保真，`useSealUseStat.ts:104-119`）

#### 2.2.2 param 完整字段（`paramData`，旧①:152-164）

| 字段 | 值/说明 | 打勾 |
|---|---|---|
| `isProject` | 默认 `''` | [x] |
| `dateMod` | 默认 `''`（可 `365` 或字典值） | [x] |
| `someYear` | 默认 `''` | [x] |
| `startTime` | 默认 `''`；**提交前经 `util.formatTime(v,'yyyy-MM-dd')` 转为 `yyyy-MM-dd` 字符串**，空值变 `undefined` 被 JSON 丢弃（旧①:317-319） | [x] |
| `endTime` | 同上 | [x] |
| `orgName` | 默认 `''` | [x] |
| `statType` | 初始 `''`；**查询链路内部被改为 `1`（按部门）/`2`（按公章）后调 `statTimes`，不影响导出**（旧①:334, 342）；导出 URL 中恒为 `''` | [x] |
| `sealDesc` | 默认 `''` | [x] |
| `pageNo` | 初始 `1`，查询后回写为响应 `pageNum`（旧①:323） | [x] |
| `pageSize` | `10` | [x] |
| `wfCode` | **固定 `'projectSealUse'`**（旧①:163，与旧②的唯一实质差异） | [x] |

#### 2.2.3 接口调用

| action | URL / 方法 | 参数 | 响应取值路径 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `pageSealUse` | `POST /rpt/sealUse/pageSealUse` | 整个 param（深拷贝后含格式化起止时间） | `res.data` = 分页对象（`list/total/pages/pageNum`）；`pageNo` 回写 `res.data.pageNum` | store/index.js:17-21；旧①:321-323 | [x] |
| `sealStatTrend` | `POST /rpt/sealUse/statTrend` | 同 param | `res.data` = 数组 `[{xAxis, yAxis}]` | store/index.js:31-35；旧①:325-332 | [x] |
| `sealStatTimes`（第 1 次） | `POST /rpt/sealUse/statTimes` | param 且 `statType=1`（按申请部门） | `res.data.list`，取 `item.orgName`/`item.times` | store/index.js:24-28；旧①:334-340 | [x] |
| `sealStatTimes`（第 2 次） | `POST /rpt/sealUse/statTimes` | param 且 `statType=2`（按公章名称） | `res.data.list`，取 `item.sealName`/`item.times` | store/index.js:24-28；旧①:342-348 | [x] |
| `getSmDictValByKeyCode` | `GET /sm/dict/getDictValByKeyCode`（query `keyCode=dateMod`） | `{ keyCode }` | `res.data` = 字典值数组 | dict/index.js:110-115；旧①:265-267 | [x] |
| `getDictValByKeyCode` | `GET /custom/dict/getDictValByKeyCode`（query `keyCode=sealDesc`） | `{ keyCode }` | `res.data` = 字典值数组（空兜底 `[]`） | dict/index.js:192-198；旧①:268-270 | [x] |

**查询链路**（旧①:312-354）：`initData()` 清空全部图表/分页状态 → `showLoading` → `pageSealUse` → `sealStatTrend` → `sealStatTimes(statType=1)` → `sealStatTimes(statType=2)` 串行 Promise 链，结束 `showLoading(false)`；任一失败 catch 收 loading。created 即触发整链（旧①:263-275）。 [x]（`useSealUseStat.ts:234-263` 串行四连发；全局 showLoading 改表格局部 loading，见九-#21）

#### 2.2.4 图表（type==1 页签）

| 图表 | 类型 | 数据来源字段 | 序列名 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| 用章申请走势图 | 柱状（BarChart） | labels=`trendLabels`（`item.xAxis`）；datasets=`[{ data: yAxis 数组 }]` | `公章使用次数(次)` | 旧①:123-125, 328-332 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 部门用章占比图(次) | 饼图（PieChart） | labels=`orgLabels`（`item.orgName \|\| '未知'`）；data=`orgData`（`item.times`） | —（饼图无序列名） | 旧①:127-131, 336-340 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 公章占比图(次) | 饼图（PieChart） | labels=`sealLabels`（`item.sealName \|\| '未知'`）；data=`sealData`（`item.times`） | — | 旧①:132-136, 344-348 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |

空数组不渲染（`v-if` 长度判断，旧①:124,129,134）。**无切换维度按钮**（与旧③不同）。 [x]（OaChart 空数据态承接，`useSealUseStat.ts:220-222`）

#### 2.2.5 表格列（type==0 页签，fields 旧①:165-174）

| key | 列名 | 格式化 | 旧源码位置 | 打勾 |
|---|---|---|---|---|
| `applyManName` | 申请人 | — | 旧①:166 | [x] |
| `orgName` | 公章申请部门 | — | 旧①:167 | [x] |
| `sealName` | 公章名称 | — | 旧①:168 | [x] |
| `practiceSeal` | 执业印鉴名称 | — | 旧①:169 | [x] |
| `isProject` | 是否关联项目 | `==1 ? '是' : '否'` | 旧①:170, 89-91 | [x] |
| `projectName` | 项目名称 | `isProject==1 ? projectName : '——'` | 旧①:171, 92-94 | [x] |
| `useDesc` | 用途说明 | — | 旧①:172 | [x] |
| `applyDate` | 申请日期 | `dateFormat('yyyy-MM-dd')` | 旧①:173, 95-97 | [x] |
| （`sealNames`） | — | 插槽存在但 fields 无此列，**恒不渲染（死插槽）** | 旧①:86-88，见候选 G-01 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |

**分页**（旧①:100-117, 308-311, 371-376）：`total-rows=sealUsePage.total`、`per-page=param.pageSize`、`v-model=param.pageNo`、`@change=changeCurrPage`；跳页输入 + 跳转按钮（`isGoOk`：`toPage <= sealUsePage.pages && toPage >= 1`，旧①:214-216）；右侧「`{pageSize}条/页 | 共 {total} 条`」（旧①:113-115）。查询 `onSearch` 回第 1 页并清跳页框（旧①:365-369）；重置 `reloadData` 恢复 `paramData` 默认后重查（旧①:359-364）。 [x]（OaTable 内置 el-pagination jumper 等价承接，见九-#21）

#### 2.2.6 导出与按钮权限

| 项 | 内容 | 旧源码位置 | 打勾 |
|---|---|---|---|
| 导出端点 | `Constant.apiBaseUrl + '/rpt/sealUse/export' + '?token=' + token + query`，`window.open` 直开；query 为 `Object.entries(param)` 逐键拼接 `&field=value`（**全部字段含空值都拼；startTime/endTime 为 Date 对象时拼出本地化字符串，见候选 G-03**） | 旧①:377-387 | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| token 位置 | URL query 明文 `?token=`（LI-118②：新仓改 Blob 鉴权下载，参数集与旧拼接一致） | 旧①:379-384 | [x]（LI-118②：token 改走请求头，URL 无明文 token，见九-#7） |
| 权限码 | `rpt:sealUse:export`（`isDownLoad` = `checkCurrActionAuthed`） | 旧①:217-219 | [x] |
| 按钮显隐 | 导出按钮仅 `v-if='isDownLoad'`，**与 type 无关**（明细/图表页签均显示，与旧③ `type==0` 附加条件不同） | 旧①:16 | [x] |
| 其他按钮 | 「高级筛选」折叠开关、明细/图表切换、查询/重置——无权限码 | 旧①:11-17, 73-76 | [x]（折叠开关未保留，筛选卡片常显，呈现层等价，见九-#21） |

### 2.3 公章使用统计（`/stat/sealuse`）

对照旧②。**与 2.2 节（旧①）逐行同构**（同为 389/391 行的复制件），以下仅列差异与逐项定位，其余条目按 2.2 节等价核对： [x]（两视图共用 `SealUseStatPanel`，仅 wfCode 不同）

| 项 | 差异 | 旧源码位置 | 打勾 |
|---|---|---|---|
| `wfCode` | **固定 `'sealUse'`**（旧① 为 `'projectSealUse'`，全文件唯一实质差异） | 旧②:163 | [x] |
| 明细接口 | 同为 `POST /rpt/sealUse/pageSealUse`（store/index.js:17-21） | 旧②:279, 321 | [x] |
| 走势/占比接口 | 同为 `sealStatTrend` / `sealStatTimes`（statType=1/2） | 旧②:280-281, 325-348 | [x] |
| 导出端点 | **同为 `/rpt/sealUse/export`**（与项目章页共用，仅靠 param 中 `wfCode` 区分） | 旧②:383 | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 权限码 | **同为 `rpt:sealUse:export`** | 旧②:217-219 | [x] |
| 筛选字段/param/图表/表格列/分页/watch 联动 | 与 2.2 节完全一致（仅行号平移） | 旧②:152-174, 247-261, 263-297, 312-376, 377-385 | [x] |
| 组件 `name` | 亦为 `'flow'`（复制痕迹，见候选 G-05） | 旧②:175 | [x]（不复刻；实测行号为 sealUse/Index.vue:176，原记 175 已在 10.2 勘正） |

### 2.4 证照返还统计（`/stat/licenceback`）

对照旧③ + `store/modules/stat/index.js` + `store/modules/licenceManage/index.js`

#### 2.4.1 筛选字段

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `ownerName` 姓名 | 文本输入 | — | `''` | 旧③:22-25 | [x] |
| `professionalName` 专业名词 | 文本输入 | — | `''` | 旧③:27-30 | [x] |
| `cateName` 证照类型 | 点击文本开树（`v-tree`，单选、`halfcheck`） | `getLicenceCateTree({ licenceType: null })` → `GET /licence/cate/cateTree`（licence/index.js:23-27，action 已 `resolve(res.data)`）；页面取**返回体根的 `subCates`** 递归转换（`title=cateName`、`children=subCates`），并手工补「全部」根节点 `{title:'全部', cateId:'0', expanded:true}` | `''` | 旧③:32-38, 164-177, 283-288, 332-338 | [x]（v-tree 改 el-tree-select 等价承接；选「全部」cateName 提交空串，见九-#14/#21） |
| `cateId`（隐含） | 由 `treeSel` 选中节点写入 `param.cateId`（**paramData 未声明该键，动态加入**；选「全部」时 `cateId='0'`） | 同上 | 无（未选时键不存在） | 旧③:339-343 | [x] |
| `dateMod` 时间段 | 下拉 | 同 2.2 节（静态 `''`/`365` + 系统字典 `dateMod`） | `''` | 旧③:40-47, 309-311 | [x] |
| `someYear` 统计年份 | 下拉（`dateMod==365` 时显示） | 当前年往前 20 年；选 365 时默认 **2018** | `''` | 旧③:49-54, 313-316, 345-357 | [x] |
| `startTime`/`endTime` 申请时间/至 | `vue-datepicker-local`（`!param.dateMod` 时显示） | — | `''` | 旧③:56-67 | [x]（LI-118①/D6：el-date-picker，见九-#6） |

**dateMod 联动与起止 watch**：与 2.2 节逐行一致（旧③:291-305, 345-357）。 [x]（`useLicenceBackStat.ts:272-284`）

#### 2.4.2 param 完整字段（`paramData`，旧③:179-190）

| 字段 | 值/说明 | 打勾 |
|---|---|---|
| `dateMod` / `someYear` / `startTime` / `endTime` | 同 2.2 节（起止提交前 `formatTime` 转 `yyyy-MM-dd` 字符串，旧③:377-379） | [x] |
| `ownerName` / `cateName` / `professionalName` | 默认 `''` | [x] |
| `pageNo` | 初始 `1`，回写 `res.data.pageInfo.pageNum`（旧③:383） | [x] |
| `pageSize` | `10` | [x] |
| （`cateId`） | 未选类型时不存在；选中后动态加入，导出 URL 亦会带上 | [x] |
| **无** `statType` / `wfCode` | 本页 paramData 不含这两个键 | [x] |

#### 2.4.3 接口调用

| action | URL / 方法 | 参数 | 响应取值路径 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `pageLicenceBack` | `POST /rpt/licenceBack/pageLicenceBack` | 整个 param | **`res.data.pageInfo`** 为分页对象（与旧①② 的 `res.data` 直接取分页不同）；`sum = res.data`（汇总对象，展示被注释） | store/index.js:172-176；旧③:381-384 | [x] |
| `licenceBackTrend` | `POST /rpt/licenceBack/statTrend` | param | **页面映射了 action 但调用整段被注释，从不发起请求（死映射）** | store/index.js:179-183；旧③:322, 412-420 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |
| `getSmDictValByKeyCode` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | `{ keyCode }` | `res.data` | dict/index.js:110-115；旧③:309-311 | [x] |
| `getLicenceCateTree` | `GET /licence/cate/cateTree` | `{ licenceType: null }` | action `resolve(res.data)`，页面取 `res.subCates` | licence/index.js:23-27；旧③:333-337 | [x]（新仓无参调用，请求与旧一致，见九-#24） |

查询链路（旧③:372-393）：`initData` → `pageLicenceBack` → 成功后调 `getBarDate(1)`（仅重置图表空壳，无请求）→ `showLoading(false)`；catch 收 loading。 [x]（`useLicenceBackStat.ts:180-201` 单发明细；`getBarDate` 图表空壳为死代码不承接，见九-#9）

#### 2.4.4 图表

| 图表 | 类型 | 数据来源字段 | 序列名/维度 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| 证照归还统计走势图 | 柱状（BarChart） | `getBarDate(type)` 切换取值字段：1→`yAxisUseDay`、2→`yAxisTotalFee`、3（默认）→`yAxisTimes`；labels=`item.xAxis \|\| '未知'` | 序列名随维度：`统计使用天数` / `统计费用` / `统计使用次数`；页眉按钮组「统计使用天数(天) / 统计费用(元) / 统计使用次数(次)」 | 旧③:129-141, 394-422 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |

**但「统计图表」页签按钮被注释（旧③:12），`type` 恒 0，图表区块整块不可达**——趋势取数调用亦被注释（旧③:412-420），属死代码（候选 G-06）。`trendType` 未在 `data` 声明（旧③:395）。另有 PieChart 引入与 `sealData/sealLabels/orgData/orgLabels` 图表状态、被注释的占比图模板（旧③:142-146, 158-159, 261-269）——死代码。 [x]（死代码不承接，g1·G-06，见九-#9）

#### 2.4.5 表格列（fields 旧③:191-204）

| key | 列名 | 格式化 | 旧源码位置 | 打勾 |
|---|---|---|---|---|
| `applyManName` | 申请人 | — | 旧③:192 | [x] |
| `applyDate` | 申请日期 | `dateFormat('yyyy-MM-dd')` | 旧③:193, 93-95 | [x] |
| `ownerName` | 姓名 | — | 旧③:194 | [x] |
| `cateName` | 证照类型 | — | 旧③:195 | [x] |
| `professionalName` | 专业名词 | — | 旧③:196 | [x] |
| `useDesc` | 用途 | — | 旧③:197 | [x] |
| `useTime` | 用证时间 | `dateFormat('yyyy-MM-dd')` | 旧③:198, 96-98 | [x] |
| `backTime` | 预计还证时间 | `dateFormat('yyyy-MM-dd')` | 旧③:199, 99-101 | [x] |
| `dayFee` | 日费用（元） | — | 旧③:200 | [x] |
| `useDay` | 天数（天） | — | 旧③:201 | [x] |
| `totalFee` | 总费用（元） | — | 旧③:202 | [x] |
| `finishTime` | 完成时间 | `dateFormat('yyyy-MM-dd')`（另有 `backDate` 死插槽：fields 无该列） | 旧③:203, 102-104, 90-92 | [x]（backDate 死插槽不承接，g1·G-08，见九-#9） |

**行点击**（旧③:461-473，`@row-clicked`）：跳 `/flow/useLicenceApply/` + query `wfInstId&procInstId&tacheCode&taskId&isH&userId`；其中 `isH` 写死 `(1 \|\| '')` 恒为 `1`（候选 G-07）；目标路由存在（`router/flow/index.js:490-496`，name `flowUseLicenceApply`）。 [x]（`useLicenceBackStat.ts:135-147`，isH 恒 1 保真）

**分页**：与 2.2 节同构（旧③:106-124, 368-371, 438-443）。汇总条（申请次数/总费用/使用天数累计）模板被注释（旧③:81-86）。 [x]（OaTable 分页等价承接；被注释的汇总条不迁移）

#### 2.4.6 导出与按钮权限

| 项 | 内容 | 旧源码位置 | 打勾 |
|---|---|---|---|
| 导出端点 | `Constant.apiBaseUrl + '/rpt/licenceBack/export' + '?token=' + token + query`（`window.open`，全 param 逐键拼接，含动态 `cateId`） | 旧③:452-460 | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 权限码 | `rpt:licenceBack:export` | 旧③:247-249 | [x] |
| 按钮显隐 | `v-if='isDownLoad && type==0'`——**因 `type` 恒 0，等效于仅权限判断** | 旧③:16 | [x] |
| 关联流程弹窗 | `RelaProc` 引入并挂载（旧③:152,160,278-280），但唯一触发函数 `onScanRelaFlow` 无任何模板入口——**死代码**（候选 G-06） | 旧③:445-449 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |

### 2.5 入退宿统计（`/stat/administrative`）

对照旧④（页面实际为「员工入退宿台账」增删改查，无任何统计图表/导出）。**本页接口全部为组件内直调 `this.httpCall`，不经 store。** [x]（四接口收敛 `src/api/stat/seal-licence.ts:224-253`，见九-#25）

#### 2.5.1 筛选字段（`staffContractParam`，旧④:136-142）

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `stayPerson` 姓名 | 文本输入（回车查询） | — | `""` | 旧④:5-9, 139 | [x] |
| `inOutStay` 类型 | 下拉 | 静态：`''`请选择 / `'1'`入宿 / `'0'`退宿（字符串值） | `""` | 旧④:10-19, 140 | [x] |
| `remark` | **无对应控件，恒 `""` 随查询提交（冗余死参数）** | — | `""` | 旧④:141，见候选 G-15 | [x] |
| `pageNo` / `pageSize` | 分页 | — | `1` / `10` | 旧④:137-138 | [x] |

查询 `onSearch` 回第 1 页（旧④:410-414）；重置 `onReset` 恢复默认后重查（旧④:420-424）。 [x]（`useAdministrativeStay.ts:201-212`）

#### 2.5.2 接口调用（页面直调 httpCall）

| 接口 | URL / 方法 | 参数 | 响应取值路径 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| 分页列表 | `POST /stay/rpt/pageStay` | `staffContractParam` 整体（含 `remark:''`） | `res.data` = 分页对象（`list/total/pages`）；前端遍历 `list`：`ordNum=index+1`、`inOutStay` 1→`inOutStayName='入宿'`、0→`'退宿'` | 旧④:432-450 | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 新增 | `POST /stay/rpt/save` | `staffContractInfo`（表单展平，见 2.5.4；`seqId` 空时走此分支） | 成功后关弹窗、`getDetail()` 刷新、toast「添加员工信息成功！」 | 旧④:384-399 | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 修改 | `POST /stay/rpt/update` | 同上（`seqId` 非空时） | toast「修改员工合同信息成功！」 | 旧④:385-391 | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 删除 | `GET /stay/rpt/deleteStayRpt` | query `{ seqId }` | confirm「您确认删除该条信息吗？」通过后调用；toast「删除成功！」 | 旧④:463-472 | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |

#### 2.5.3 表格列（fields 旧④:270-282）

| key | 列名 | 格式化/说明 | 旧源码位置 | 打勾 |
|---|---|---|---|---|
| `ordNum` | 序号 | 前端 `index+1` | 旧④:271, 437 | [x] |
| `stayPerson` | 入住人 | — | 旧④:272 | [x] |
| `''`（**空 key**） | 部门 | **该列恒无数据（死列）** | 旧④:273，见候选 G-11 | [x] |
| `goodsName` | 领/退用物资 | — | 旧④:275 | [x] |
| `phone` | 联系方式 | — | 旧④:276 | [x] |
| `inOutStayName` | 入退宿 | 前端 switch 生成（sortable） | 旧④:277, 438-445 | [x] |
| `stayNumber` | 宿舍号 | sortable | 旧④:278 | [x] |
| `stayDate` | 入退宿日期 | `dateFormat('yyyy-MM-dd')`（sortable） | 旧④:279, 41-43 | [x] |
| `remark` | 备注 | — | 旧④:280 | [x] |
| `deal` | 操作 | 「编辑」`updateCarMessage(seqId)` / 「删除」`onDelete(seqId)` | 旧④:281, 44-47 | [x] |

**行点击** `rowClicked`（旧④:452-462）：把行数据按同名字段灌入 `form`（不打开弹窗）；弹窗关闭时 `resetForm` 重置（旧④:302-314, 406-409）。 [x]（`useAdministrativeStay.ts:159-166,237-244`）

#### 2.5.4 弹窗表单（`formData` 旧④:144-223；提交展平取各字段 `.value`，旧④:377-381）

| 字段 | 控件/选项 | 校验 | 旧源码位置 | 打勾 |
|---|---|---|---|---|
| `stayPerson` 入住人姓名 | 文本 | 无 | 旧④:75-78, 177-180 | [x] |
| `deptName` 部门 | 文本（placeholder「员工机构」） | 无（required 被注释） | 旧④:79-82, 153-156, 209-214 | [x] |
| `sex` 性别 | 下拉 静态 `1`男/`0`女（数字值） | required「性别不能为空」 | 旧④:83-88, 163-168, 296-299 | [x] |
| `inOutStay` 入退宿 | 下拉 静态 `1`入宿/`0`退宿（数字值，与筛选项的字符串 `'1'/'0'` 不同） | required「合同类型不能为空」 | 旧④:89-94, 157-162, 286-289 | [x] |
| `isContinue` 是否长期入住 | 下拉 静态 `1`是/`0`否 | 无 | 旧④:95-100, 196-199, 291-294 | [x] |
| `stayNumber` 宿舍号 | 文本 | 无 | 旧④:101-104, 173-176 | [x] |
| `stayDate` 入退宿日期 | `<vue-datepicker-local>`（`YYYY-MM-DD` clearable）——**组件未注册，运行时不渲染（LI-118①/LI-024）** | 无（placeholder 文案称必填但无规则） | 旧④:105-108, 169-172，见候选 G-10 | [x]（LI-118①：el-date-picker；提交仍转毫秒时间戳、空值空串，见九-#6） |
| `goodsName` 领/退物资 | 文本 | 无 | 旧④:109-112, 182-185 | [x] |
| `phone` 联系方式 | 文本 | 无 | 旧④:113-116, 187-190 | [x] |
| `remark` 备注 | textarea | 无 | 旧④:117-120, 219-222 | [x] |
| 隐藏字段 | `seqId`/`staffName`/`state`/`companyState`（默认 `1`）/`orgId`/`stFileId` 随提交体一并上送 | — | 旧④:144-152, 192-218 | [x] |

**提交细节**（旧④:366-401）：`validateForm` 失败 toast（时长 `errMsg.length>12 ? 6000 : 3000`）；`stayDate` 提交前 `util.formatTimeStamp(v)` 转**毫秒时间戳**（空值 `''`）；`seqId` 非空走 `update`、空走 `save`（编辑按钮不回填 seqId 的缺陷见候选 G-12）。 [x]（`useAdministrativeStay.ts:251-276`；toast 时长、毫秒时间戳、seqId 分流均保真）

#### 2.5.5 分页与按钮

| 项 | 内容 | 旧源码位置 | 打勾 |
|---|---|---|---|
| 分页 | `total-rows=total`、`per-page=pageSize`、`v-model=staffContractParam.pageNo`、`@change=getCurPage`；跳页 `goToCurrPage`（`isGoOk`：`toPage<=pages && >=1`） | 旧④:50-67, 329-334, 415-430 | [x]（el-pagination jumper 等价承接，见九-#21） |
| 条数展示 | 「`{pageSize}条/页 \| 共 {total} 条」 | 旧④:63-65 | [x] |
| 工具栏 | 「添加」`addStaffComtract`（开空表单弹窗，title「新增员工合同信息」） | 旧④:33-36, 352-355 | [x] |
| 权限 | **本页无任何 `checkCurrActionAuthed` 权限码**（添加/编辑/删除均无权限控制） | 旧④:1-479 全文 | [x] |
| 导出 | 无 | — | [x] |

### 2.6 给实现组的注意事项（本组特有行为）

1. **日期提交格式**：旧①②③ 的 `startTime/endTime` 提交前经 `util.formatTime` 转为 `yyyy-MM-dd` **字符串**（非时间戳）；空值语义为**字段不传**（旧实现因 `undefined` 被 JSON 丢弃）。旧④ 的 `stayDate` 则为**毫秒时间戳**（`formatTimeStamp`）。新仓 el-date-picker 统一 `value-format` 后按上述两种形态分别提交。
2. **`someYear` 默认 2018** 与 `someYearList`（当前年前推 20 年、数字值）原样保留（G-02 已上报，Owner 裁定前保持旧行为）。
3. **响应取值路径不同**：`pageSealUse` → `res.data` 直接是分页；`pageLicenceBack` → `res.data.pageInfo` 才是分页（`sum=res.data` 的汇总展示已注释，不迁移）。
4. **`sealStatTimes` 一鱼两吃**：同一 action 以 `param.statType=1`（部门，取 `orgName/times`）与 `=2`（公章，取 `sealName/times`）各调一次；导出参数中 `statType` 恒 `''`。图表装配建议抽纯函数（trend：`xAxis/yAxis`；org：`orgName||'未知'`+`times`；seal：`sealName||'未知'`+`times`）。
5. **旧①② 仅 `wfCode` 不同**（`'projectSealUse'` vs `'sealUse'`），接口/导出端点/权限码全部共用——新实现应抽公共 composable（或同组件 props 区分），但**两条路由、两个视图文件**按任务卡 §3 落位。
6. **旧③只迁明细列表**：图表页签不可达（G-06），趋势 action 与 `RelaProc` 死代码不承接（任务卡 §7「不新增旧代码没有的」+死代码上报口径）；导出按钮显隐条件 `isDownLoad && type==0` 等效权限判断；行点击跳 `/flow/useLicenceApply/`（`isH=1` 恒定）。
7. **旧④直调接口四条**（`POST /stay/rpt/pageStay`、`POST /stay/rpt/save`、`POST /stay/rpt/update`、`GET /stay/rpt/deleteStayRpt?seqId=`）旧在组件内直调 `httpCall`，新仓必须收敛到 `src/api/stat/`（D18）；查询体含冗余 `remark:''` 原样保留（G-15）。
8. **旧④编辑流程保真**：先点行再点编辑的怪交互与「未点行编辑 → 误走新增」行为按旧保真迁移（G-12 已上报）；日期控件按 LI-118① 换 `el-date-picker`，提交仍转毫秒时间戳。
9. **导出统一改 Blob 鉴权下载**（LI-118②）：端点 `/rpt/sealUse/export`、`/rpt/licenceBack/export`，参数集与旧 `window.open` 拼接逐键一致（含 `wfCode`、动态 `cateId`、空值键），URL 不再出现明文 token。
10. **图表渲染**：BarChart 需 `datasets[{label,data}]` + labels；PieChart 需 labels + 数值 data；新仓用 `OaChart`/`buildBarOption`/`buildPieOption` 令牌色盘替代随机色（LI-118④）。
11. **本组无 `bidResult` 预设金额区间逻辑**（该逻辑属 stat 其他分组的 bidResult 页），勿误加。
12. 旧前端工作区的无关脏改动（`BailPayApply.vue`）未动、不上报为问题，仅备查。

**收口核对**：以上 12 条注意事项已逐条对照实现落实——1/9 见 `useSealUseStat.ts:126-173`、`useLicenceBackStat.ts:85-132`；2 见 `useStatDateRange.ts:119`；3 见 `useLicenceBackStat.ts:196`；4 见 `useSealUseStat.ts:256-259` 与 `statChartAssembly.ts`；5 见 `SealUseStatPanel.vue` 与两个视图文件；6 见 `StatLicenceBackView.vue`；7 见 `seal-licence.ts:224-253`；8 见 `useAdministrativeStay.ts:231-234` 与 `AdministrativeStayDialog.vue:139-146`；10 见各 `OaChart` 渲染点；11 本组无金额区间逻辑；12 旧仓全程只读未触碰。[x]

---

## 三、考勤外出组

本组路由：`/stat/attenallege`、`/stat/holiday`、`/stat/overtime`、`/stat/out`、`/stat/trip`（第一节 #5-#8、#14）。内容汇编自分节 g2；本组候选旧问题（①-⑳）已并入第十节，正文引用编号不变。下文 store 指旧 `store/modules/stat/index.js`，dict 指旧 `store/modules/system/dict/index.js`。

### 3.1 五页共用行为（先读此节，各页只列差异）

以下 8 项行为在 5 个旧页面中**逐字一致**（复制同源），新实现建议抽公共 composable，但接口参数仍逐页原样提交：

| 项 | 旧源码位置（每页同构） | 核对内容 | 打勾 |
|---|---|---|---|
| 时间段下拉 `dateMod` | 如 `attenAllege/Index.vue:38-45` | 选项固定三段：`''`「请选择」、`365`「按年份查询」（**数字字面量**）、字典 `dateMod` 动态项（`item.keyValue` / `item.valueName`）；`@change` 触发 `dateModChange` | [x] |
| `dateMod` 字典 | 如 `attenAllege/Index.vue:246-248` | `getSmDictValByKeyCode('dateMod')` → 旧 `dict/index.js:110-115`：**GET** `/sm/dict/getDictValByKeyCode`，query `keyCode=dateMod`，token 走 header；响应取 `res.data` 数组 | [x] |
| 统计年份 `someYear` | 如 `attenAllege/Index.vue:46-52,249-252` | 仅 `param.dateMod == 365` 显示；下拉选项 `someYearList` = 当前年起**往前推 20 年**（`parseInt(util.format(util.getNowDate(),'yyyy')) - i`）；默认值由 `dateModChange` 设为 **2018（硬编码）** | [x] |
| 起止时间 `startTime`/`endTime` | 如 `attenAllege/Index.vue:53-64` | 仅 `!param.dateMod` 显示；旧用 `vue-datepicker-local`，`format="YYYY-MM-DD"`、`clearable`（新仓用 Element Plus 日期选择等价承接） | [x]（LI-118①/D6：el-date-picker，见九-#6） |
| `dateModChange` 联动 | 如 `attenAllege/Index.vue:263-275` | 选字典项（非 365）→ 清空 start/end/someYear；选 365 → 清空 start/end 且 `someYear=2018`；选回「请选择」→ 仅清空 someYear | [x] |
| 起止互斥 watch | 如 `attenAllege/Index.vue:228-242` | 开始晚于结束 → 回写开始并 toast「开始时间不能晚于结束时间」(warning)；结束早于开始 → 对称处理。注意 attenAllege 页回写 `null`、其余四页回写 `''`（见各页） | [x]（双侧对称保真；attenAllege 回写 null 统一为空串，g2·③，见九-#16） |
| 提交前时间格式化 | 如 `attenAllege/Index.vue:294-297` | `util.deepCopy(param)` 后 `param.startTime = util.formatTime(startTime,'yyyy-MM-dd')`（`util.js:143-166`：Date → `'yyyy-MM-dd'` **字符串**；空值 → `undefined`，序列化时该字段**实际不上送**）。空串字段（如 `dateMod=''`、`someYear=''`）**原样上送**，接口契约零改动 | [x] |
| 导出 URL 拼接 | 如 `attenAllege/Index.vue:346-355` | `window.open(Constant.apiBaseUrl + '<端点>' + '?token=' + localStorage.token + Object.entries(param).map('&k=v').join(''))`；**遍历的是原始 `this.param`（Date 对象会被 JS 默认字符串化）而非格式化副本**（候选旧问题⑰）；`Constant.apiBaseUrl = resovleHostIp() + '/' + env.CONTEXT_PATH`（`Constant.js:56`） | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 权限判定 | 如 `attenAllege/Index.vue:201-203` | `checkCurrActionAuthed('<码>')`（`src/interceptor/index.js:71-79`）：读 localStorage `authMenus.permissions`，**大小写不敏感**精确匹配 | [x]（usePermission().hasPermission 等价承接，权限码不变） |
| 明细/统计切换 | `attenAllege:323-325`、`holiday:338-340`、`workOvertime:316-318`、`out:283-285`（trip 无） | `handleType(type)` 仅切本地 `type`（0 明细 / 1 统计），**不重新发请求**（数据每次查询时一并拉取）；attenAllege/holiday 的 tab 2 文案为「统计图表」，workOvertime/out 为「统计列表」 | [x] |

### 3.2 考勤异常统计（`/stat/attenallege`）

对照旧 `src/views/stat/attenAllege/Index.vue:1-360` + `store/modules/stat/index.js:40-58`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选字段 | `:22-64` | 申请人 `applyManName`（input 回车查询）、原因 `reason`（input）、部门名称 `orgName`（input）、时间段 `dateMod`、统计年份 `someYear`、申请时间 `startTime`/`endTime`（见 3.1 共用行为） | [x] |
| `paramData` 完整字段 | `:140-150` | `applyManName:''`、`dateMod:''`、`someYear:''`、`startTime:''`、`endTime:''`、`orgName:''`、`reason:''`、`pageNo:1`、`pageSize:10`（无 statType/wfCode 等其他固定值） | [x] |
| 查询/重置 | `:327-336` | 查询：`pageNo=1` + 清跳页输入后重查；重置：恢复 `paramData` 深拷贝 + 清跳页 + 重查 | [x] |
| 明细接口 | `store/index.js:40-44` + `:299-302` | `pageAttenAllege` → **POST** `/rpt/attenAllege/page`，body = 格式化后的 param 全量对象；响应取 `res.data` → 本地 `sealUsePage`（含 `list/total/pages/pageNum`），并回写 `param.pageNo = res.data.pageNum` | [x] |
| 走势接口 | `store/index.js:54-58` + `:304-309` | `attenAllegeStatTrend` → **POST** `/rpt/attenAllege/statTrend`，同 param；响应 `res.data` 数组逐项 `{xAxis, yAxis}` | [x] |
| 部门占比接口 | `store/index.js:47-51` + `:311-317` | `attenAllegeStatTimes` → **POST** `/rpt/attenAllege/statTimes`，同 param；响应 `res.data` 数组 `{orgName, times}` | [x] |
| 调用时序 | `:299-320` | 明细 → 走势 → 部门占比**链式 then**，共用同一 param；任一失败 `catch` 关 loading；每次查询前 `initData()` 清空全部列表/图表数据 | [x] |
| 表格列 | `:151-158` + `:77-90` | `applyManName` 申请人、`orgName` 部门、`clockDate` 考勤异常日期（`dateFormat('yyyy-MM-dd')`）、`clockTime` 未打卡时间（原样）、`clockReason` 原因、`applyDate` 申请日期（`dateFormat('yyyy-MM-dd')`）；无序号/操作列 | [x] |
| 图表-走势 | `:113-118` + `:305-309` | 柱状图（旧 `BarChart`，新仓 `OaChart`/`buildBarOption`）标题「考勤异常走势图(次)」；x 轴 `trendLabels = item.xAxis`；单序列 `barDatasets[0] = { label:'异常次数(次)', data:[item.yAxis] }`；`v-if` 数据非空才渲染 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 图表-占比 | `:119-123` + `:313-316` | 饼图（旧 `PieChart`）标题「部门考勤异常占比图(次)」；`orgLabels = item.orgName || '未知'`、`orgData = item.times` | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 图表切换维度 | `:11-12` | 仅「明细列表 / 统计图表」两 tab；图表无维度切换控件 | [x] |
| 分页 | `:91-109,198-200,286-289,338-343` | `b-pagination`（上/下页）+ 跳页输入（`isGoOk`：`1 <= toPage <= sealUsePage.pages`，越界禁用）；右下「pageSize条/页 \| 共 total 条」 | [x]（el-pagination jumper 等价承接，见九-#21） |
| 导出 | `:16,201-203,346-355` | 按钮显隐 `isDownLoad && type==0`；权限码 `rpt:attenAllege:export`；端点 `/rpt/attenAllege/export`，token 拼 query 首位 | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |

本页候选旧问题 ①-③ 已并入第十节（g2·①-③）。

### 3.3 休假统计（`/stat/holiday`）

对照旧 `src/views/stat/holiday/Index.vue:1-375` + `store/modules/stat/index.js:77-95`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选字段 | `:21-64` | 申请人 `applyManName`、部门名称 `orgName`（input）、时间段 `dateMod`、统计年份 `someYear`、申请时间 `startTime`/`endTime`；**无原因筛选**（与 attenAllege 差异） | [x] |
| `paramData` 完整字段 | `:145-154` | `applyManName:''`、`dateMod:''`、`someYear:''`、`startTime:''`、`endTime:''`、**`statType: 1`（固定值，始终随 param 提交）**、`pageNo:1`、`pageSize:10`；**无 `orgName` 键**（部门筛选为动态属性，见候选旧问题⑤） | [x]（orgName 动态键按「非空才携带」等价承接，g2·⑤/⑪，见九-#18） |
| 查询/重置 | `:341-351` | 同 attenAllege（查询回第 1 页清跳页；重置深拷贝 paramData 重查） | [x] |
| 明细接口 | `store/index.js:77-81` + `:310-313` | `pageHoliday` → **POST** `/rpt/holiday/page`，body = param；响应取 `res.data`（`list/total/pages/pageNum`），回写 `param.pageNo = res.data.pageNum` | [x] |
| 走势接口 | `store/index.js:84-88` + `:315-323` | `holidayTrend` → **POST** `/rpt/holiday/statTrend`；响应 `res.data` 数组 `{xAxis, yAxisTimes, yAxisTotalDays}` | [x] |
| 类别统计接口 | `store/index.js:91-95` + `:325-333` | `holidayStat` → **POST** `/rpt/holiday/statHoliday`；响应 `res.data` 数组（`holidayTypeName/times/totalDays`），整表赋给 `listHolidayType` | [x] |
| 调用时序 | `:310-336` | 明细 → 走势 → 类别统计链式 then，共用 param；`initData()` 先清空；catch 关 loading | [x] |
| 明细表格列 | `:155-164` + `:72-85` | `applyManName` 申请人、`orgName` 部门、`holidayTypeName` 休假类型、`tripReason` 休假原因、`startToEnd` 起止时间（**插槽拼接** `beginDate - endDate`，均 `dateFormat('yyyy-MM-dd')`，容器定宽 168px）、`totalDays` 休假天数、`applyDate` 申请日期（`dateFormat('yyyy-MM-dd')`） | [x]（起止拼接列定宽 168px 改 width 180，呈现层等价，见九-#21） |
| 图表-走势 | `:108-113` + `:316-323` | 柱状图标题「休假统计走势图」；x 轴 `item.xAxis`；**双序列**：`barDatasets[0] = {label:'休假次数(次)', data:[item.yAxisTimes]}`、`barDatasets[1] = {label:'休假天数(天)', data:[item.yAxisTotalDays]}` | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 统计视图表格 | `:124-129` + `:233-237` | 「休假类别统计」表：`holidayTypeName` 休假类别、`times` 休假次数(次)、`totalDays` 休假天数(天)，数据 = `holidayStat` 的 `res.data` | [x] |
| 图表切换维度 | `:11-12` | 「明细列表 / 统计图表」两 tab；无图表维度切换 | [x] |
| 分页 | `:86-104,204-206,297-300,353-358` | 同 attenAllege（`isGoOk` 基于 `holidayPage.pages`） | [x]（el-pagination jumper 等价承接，见九-#21） |
| 导出 | `:16,207-209,360-370` | 按钮显隐 `isDownLoad && type==0`；权限码 `rpt:holiday:export`；端点 `/rpt/holiday/export` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |

本页候选旧问题 ④-⑦ 已并入第十节（g2·④-⑦）。

### 3.4 加班统计（`/stat/overtime`）

对照旧 `src/views/stat/workOvertime/Index.vue:1-357` + `store/modules/stat/index.js:203-213`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选字段 | `:21-72` | 申请人 `applyManName`、部门名称 `orgName`、**是否节假日 `isHoliday`（下拉 `''`请选择/`1`是/`0`否，数字字面量）**、时间段 `dateMod`、统计年份 `someYear`、申请时间 `startTime`/`endTime` | [x] |
| `paramData` 完整字段 | `:134-143` | `applyManName:''`、**`isHoliday:''`**、`dateMod:''`、`someYear:''`、`startTime:''`、`endTime:''`、`pageNo:1`、`pageSize:10`；**无 `orgName` 键**（同⑤动态属性） | [x]（orgName 动态键按「非空才携带」等价承接，g2·⑤/⑪，见九-#18） |
| 查询/重置 | `:319-329` | 查询回第 1 页清跳页；重置深拷贝 paramData 重查 | [x] |
| 明细接口 | `store/index.js:203-207` + `:299-302` | `pageOvertime` → **GET** `/rpt/overtime/pageDetail`，**参数走 query string**（`httpAdapter.js:22-29` + `http.js:61-66`：GET 时 data 转 axios `params`；空值 `undefined` 的 startTime/endTime 不上送）；响应取 `res.data`（`list/total/pages/pageNum`） | [x] |
| 统计接口 | `store/index.js:209-213` + `:303-311` | `overtimeStat` → **GET** `/rpt/overtime/pageStat`（同 query 形态）；响应取 **`res.data.list`**（数组：`applyManName/orgName/times/totalHours`） | [x] |
| 调用时序 | `:299-314` | 明细 → 统计链式 then，共用 param；统计 tab 无独立分页（后端一次返回） | [x] |
| 明细表格列 | `:144-152` + `:81-88` | `applyManName` 申请人、`orgName` 部门、`workReason` 加班原因、`isHolidayName` 是否法定假日（原样取 `isHolidayName` 字段，非前端转换）、`startToEnd` 起止时间（**拼接 `beginTime - endTime`，格式 `yyyy-MM-dd hh:mm`（24 时制：旧过滤器 `"h+"` 映射 `date.getHours()`，实测 `filter/time-filter.js:56`；原汇编误记「12 时制」，收口勘正）**，定宽 168px）、`workHours` 加班时长(小时)、`applyDate` 申请日期（`yyyy-MM-dd`） | [x]（时分为 24 时制，原记「12 时制」已按旧过滤器实测勘正） |
| 统计视图表格 | `:110-119` + `:221-226` | 「加班统计」表：`applyManName` 申请人、`orgName` 申请部门、`times` 加班次数(次)、`totalHours` 加班总时长(小时)；数据 = `res.data.list` | [x] |
| 图表 | `:110-119` | **无图表**（tab 文案为「统计列表」）；`BarChart/PieChart` 仅导入注册未使用（见候选⑨） | [x] |
| 分页 | `:89-107,192-194,286-289,331-336` | 同 attenAllege（`isGoOk` 基于 `overtimePage.pages`） | [x]（el-pagination jumper 等价承接，见九-#21） |
| 导出 | `:16,195-197,338-352` | 按钮显隐 **仅 `isDownLoad`（不限 type==0，两 tab 均显示）**；权限码 `rpt:overtime:exportDetail`；端点按 type 分流：`type==0` → `/rpt/overtime/exportDetail`，`type==1` → `/rpt/overtime/exportStat` | [x]（LI-118②：Blob 鉴权下载，端点按 type 分流与显隐仅 isDownLoad 均保真，g2·⑩，见九-#7/#10/#18） |

本页候选旧问题 ⑧-⑩ 已并入第十节（g2·⑧-⑩）。

### 3.5 外出统计（`/stat/out`）

对照旧 `src/views/stat/out/Index.vue:1-317` + `store/modules/stat/index.js:215-224`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选字段 | `:21-63` | 申请人 `applyManName`、部门名称 `orgName`（动态属性，同⑤）、时间段 `dateMod`、统计年份 `someYear`、申请时间 `startTime`/`endTime`；无其他筛选 | [x] |
| `paramData` 完整字段 | `:117-125` | `applyManName:''`、`dateMod:''`、`someYear:''`、`startTime:''`、`endTime:''`、`pageNo:1`、`pageSize:10`；**无 `orgName` 键**（见候选⑪） | [x]（orgName 动态键按「非空才携带」等价承接，g2·⑤/⑪，见九-#18） |
| 查询/重置 | `:286-294` | 查询回第 1 页；重置深拷贝 paramData 重查；**无 `toPage` 清理**（本页无跳页控件） | [x] |
| 明细接口 | `store/index.js:215-219` + `:271-273` | `pageOut` → **GET** `/rpt/busiOut/page`，参数走 query string；响应取 `res.data`（`list/total/pages/pageNum`），回写 `param.pageNo = res.data.pageNum` | [x] |
| 统计接口 | `store/index.js:220-224` + `:274-278` | `outStat` → **GET** `/rpt/busiOut/stat`；响应取 **`res.data.list`**（数组：`applyManName/orgName/times/sumTotalHours`） | [x] |
| 调用时序 | `:262-282` | 明细 → 统计链式 then，共用 param；`initData()` 先清空；catch 关 loading | [x] |
| 明细表格列 | `:126-133` + `:72-79` | `applyManName` 申请人、`orgName` 部门、`outReason` 外出原因、`startToEnd` 起止时间（**拼接 `beginDate - endDate`，格式 `yyyy-MM-dd hh:mm`**）、`totalHours` 外出时长(小时)、`applyDate` 申请日期（`yyyy-MM-dd`） | [x] |
| 统计视图表格 | `:93-102` + `:197-203` | 「外出统计」表：`applyManName` 申请人、`orgName` 申请部门、`times` 外出次数(次)、**`sumTotalHours`** 外出总时长(小时)（注意与加班页 `totalHours` 字段名不同） | [x] |
| 图表 | `:93-102` | **无图表**；`BarChart/PieChart` 导入注册未使用（死代码） | [x] |
| 分页 | `:80-90,296-300` | 仅 `b-pagination`（上/下页）+ 条数展示；**无跳页输入框、无 `isGoOk`**（与 attenAllege/holiday/overtime/trip 差异） | [x]（layout 不含 jumper，保真） |
| 导出 | `:16,173-175,302-312` | 按钮显隐 `isDownLoad && type==0`；权限码 `rpt:busiOut:export`；端点 `/rpt/busiOut/export`（无 type 分流） | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |

本页候选旧问题 ⑪-⑬ 已并入第十节（g2·⑪-⑬）。

### 3.6 出差统计（`/stat/trip`）

对照旧 `src/views/stat/trip/Index.vue:1-313` + `store/modules/stat/index.js:188-192`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 视图形态 | `:9-14,64,99` | **无明细/统计切换 tab**（按钮组被注释）、无图表；单一明细列表页 | [x] |
| 筛选字段 | `:21-58` | 申请人 `applyManName`、时间段 `dateMod`、统计年份 `someYear`、申请时间 `startTime`/`endTime`；**无部门筛选** | [x] |
| `paramData` 完整字段 | `:114-122` | `dateMod:''`、`someYear:''`、`startTime:''`、`endTime:''`、`applyManName:''`、`pageNo:1`、`pageSize:10`（`applyManName` 行注释误写「部门名称」，见候选⑮） | [x] |
| 查询/重置 | `:281-291` | 查询回第 1 页清跳页；重置深拷贝 paramData 重查 | [x] |
| 明细接口 | `store/index.js:188-192` + `:258-276` | `pageTrip` → **POST** `/rpt/trip/page`，body = 格式化 param；**响应结构特殊**：`res.data = { pageInfo: { list/total/pageNum/... }, sumTotalDays }`，取 `res.data.pageInfo.list` 渲染、`res.data.pageInfo.total` 作总数、回写 `param.pageNo = res.data.pageInfo.pageNum`（与同族页 `res.data.list` 直取不同） | [x] |
| 累计天数栏 | `:66-69,68` | 表格上方工具栏「出差累计天数：{`tripPage.sumTotalDays`} 天」（红色强调，`c-red`） | [x] |
| 表格列 | `:123-133` + `:71-78` | `applyManName` 申请人、`orgName` 申请部门、`dest` 目的地、`beginDate` 出差开始时间（`dateFormat('yyyy-MM-dd')`）、`endDate` 出差结束时间（同）、`totalDays` 出差天数(天)、`vehicleName` 交通工具、`tripReason` 出差事由、`together` 同行人员；无 startToEnd 拼接（两列分列） | [x] |
| 图表 | — | **无图表**（无图表相关模板；`barDatasets/sealLabels/sealData/orgLabels/orgData` 均为死数据，见候选⑭⑯） | [x] |
| 分页 | `:79-97,173-175,254-257,293-298` | `b-pagination` + 跳页输入；`isGoOk` 写作 `toPage <= tripPage.pages`，但响应结构是 `tripPage.pageInfo.*`（`tripPage.pages` 恒 `undefined`）→ **跳页按钮永远禁用**（见候选⑭） | [x]（g2·⑭ 跳页恒禁用真 bug 按 D17 修复为可跳页，见九-#15） |
| 导出 | `:16,176-178,299-309` | 按钮显隐仅 `isDownLoad`（页面无 tab，等价恒显）；权限码 `rpt:trip:export`；端点 `/rpt/trip/export` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |

本页候选旧问题 ⑭-⑯ 已并入第十节（g2·⑭-⑯）；全组共通候选旧问题 ⑰-⑳ 亦在第十节。

---

## 四、投标资金组

本组路由：`/stat/bid`、`/stat/bidresult`、`/stat/depositpay`、`/stat/depositback`、`/stat/bidpay`（第一节 #9-#12、#15）。内容汇编自分节 g3；各页候选旧问题（bid 1-7、bidResult 1-5、depositPay 1-3、depositBack 1-4、bidPay 1-4）已并入第十节（标注 g3·bid-x 等），正文引用编号不变。

**响应约定**：旧 `httpCall` 成功时 resolve 完整 `Result`（`{code, data, …}`，`code==0`），页面统一取 `res.data`（`common/js/http/http.js:72-94`）。

### 4.1 公共契约速览（五页共用）

| 项 | 旧源码位置 | 内容 | 打勾 |
|---|---|---|---|
| HTTP 语义 | `common/js/http/httpAdapter.js:21-39`、`common/js/http/http.js:51-69` | `httpCall.post(url, data)` → axios POST，`data` 为 JSON 请求体；`httpCall.get(url, data)` → `data` 转 **URL query 参数**并追加防缓存随机数（`http.js:61-66` `doURLNoCache`）；baseURL = `Constant.apiBaseUrl`（`host + '/' + CONTEXT_PATH`，`Constant.js:56`） | [x] |
| 日期提交格式 | `common/js/utils/util.js:143-166` | 明细分页接口：`param = util.deepCopy(this.param)` 后 `param.startTime = util.formatTime(this.param.startTime, 'yyyy-MM-dd')`（**空值返回 `undefined`，JSON 序列化后键被丢弃**；`deepCopy` 会把 Date 复制成 `{}` 但随即被 formatTime 结果覆盖，`util.js:290-311`）。**走势/统计接口则把 `this.param` 原样提交**：日期保持 Date 对象，axios JSON 序列化为 ISO 字符串（如 `2025-11-10T16:00:00.000Z`）——两组接口日期形态不一致，接口契约按此保真 | [x] |
| 时间段四件套 | 各页模板与方法（分节详列） | `dateMod`（'' 请选择 / `365` 按年份查询 / 字典项）+ `someYear`（`dateMod==365` 时显示，选 365 时默认置 **2018**）+ `startTime`/`endTime`（`!dateMod` 时显示，`vue-datepicker-local` 已正确注册可用，`format="YYYY-MM-DD"`，v-model 为 Date 对象） | [x]（el-date-picker 不设 value-format，v-model 仍为 Date 对象，见九-#6） |
| `dateModChange` 公共行为 | 如 `stat/bid/Index.vue:342-354` | 选 `365`：清 start/end 且 `someYear=2018`；选其他非空：清 start/end/someYear；清空('')：仅清 `someYear` | [x] |
| 起止互斥 watch | 如 `stat/bid/Index.vue:296-311` | 开始>结束 → 清开始并 warning「开始时间不能晚于结束时间」；结束<开始 → 清结束并 warning「结束时间不能早于开始时间」 | [x]（B1 修复后与旧一致：`checkStatDateRange` 改为区分触发侧的对称双分支（清空触发侧、两侧文案与旧逐字一致），五页两控件 `@change` 分别传 `checkInverted('startTime')` / `checkInverted('endTime')`；双侧单测见 `useStatDateRange.spec.ts`。修复记录见九-#19） |
| `someYearList` | 如 `stat/bid/Index.vue:327-330` | `parseInt(util.format(util.getNowDate(),'yyyy'))` 当前年起往前推 20 年（降序） | [x] |
| `dateMod` 字典 | `store/modules/system/dict/index.js:110-115` | `getSmDictValByKeyCode('dateMod')` → `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod`；option value=`keyValue`、label=`valueName` | [x] |
| 导出公共形态（LI-118② 改造对象） | 各页 `onOutput`（分节详列） | `Constant.apiBaseUrl + '/rpt/<模块>/export' + '?token=' + util.storage.local.get('token')` + `Object.entries(param)` 逐项 `'&'+field+'='+value` 拼接后 `window.open(url)`——**token 明文进 URL，新仓统一改 `src/core/http` 的 `downloadAndSaveBlob`（带鉴权头 Blob 下载，`src/core/http/transfer.ts:200`），URL 不得出现 token**；参数键与取值形态仍按旧页保真 | [x]（已落实，见九-#7/#11/#12） |
| 按钮权限 | `interceptor/index.js:71-79` | `checkCurrActionAuthed(permissionCode)`：从 `authMenus.permissions` 大小写不敏感匹配；新仓用 `usePermission()`/`v-permission`，权限码不变 | [x]（usePermission 等价承接，权限码不变） |
| 导出按钮显隐 | 各页模板 `:16` | `v-if='isDownLoad && type==0'`（`type` 为明细/图表页签态，默认 0；`/stat/bidpay` 的页签切换被注释，`type` 恒 0 → 恒显示） | [x] |
| 关联流程弹窗 | `views/flow/base/rela_proc/RelaProc.vue:1-157`、`store/modules/flow/index.js:83-85` | `listBidProc` → `GET /busi/bid/listBidProc?bidId=`（bidId>0 才发起）；列：流程类型 `wfCateName`/流程名称 `wfName`/流程标题 `wfTitle`/是否归档 `isH`（`==1?'已归档':'未归档'`）/发起人 `createMan`/发起时间 `createTime`；行点击 `router.push(row.baseUrl + '?wfInstId&procInstId&tacheCode&taskId&isH&userId')`（`RelaProc.vue:141-153`）；标题「【项目名】所关联项目」，仅「我知道了」关闭 | [x]（复用 @/flow 的 RelaProcDialog 与 listBidProcApi） |
| 图表承接（LI-118④） | `views/stat/charts/BarChart.vue:1-32`、`PieChart.vue:1-49` | 旧 `vue-chartjs` + 每次随机色；新仓统一 `OaChart` + `buildBarOption`/`buildPieOption`（`src/components/charts/chartPresets.ts:66,95`，令牌色盘），数据装配逻辑抽纯函数 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 分页控件 | 各页 `:109-134` 等 | `b-pagination`（total=响应 total、per-page=pageSize、v-model pageNo）+ 跳页输入框（`isGoOk`：`toPage<=pages && >=1` 才可跳）+「N条/页 \| 共 M 条」展示；新仓由表格组件分页承接 | [x]（el-pagination jumper 等价承接，见九-#21） |
| 页码回写 | 各页 `getPageInfo` | `this.param.pageNo = res.data.pageNum`（bidResult 为 `res.data.pageInfo.pageNum`） | [x] |

### 4.2 投标项目统计（`/stat/bid` → `src/modules/stat/views/StatBidView.vue`）

对照旧 `stat/bid/Index.vue:1-517` + `store/modules/bid/index.js:16-18` + `store/modules/stat/index.js:62-72`。路由 `statBid`，标题「投标项目统计」（`router/stat/index.js:90-97`）。

#### 4.2.1 页签与筛选字段

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 明细/图表页签 | `stat/bid/Index.vue:10-13,463-465` | `type` 0 明细列表 / 1 统计图表，按钮组切换，默认 0 | [x] |
| 项目类别 | `:22-29,:319-321` | `param.projectCate` 下拉；选项 `getDictValByKeyCode('projectCate')` → `GET /custom/dict/getDictValByKeyCode?keyCode=projectCate`（用户字典，`store/modules/system/dict/index.js:192-198`）；value=`keyValue`/label=`valueName`；默认 `''` | [x] |
| 招标方式 | `:30-37,:322-325` | `param.tenderMethod` 下拉；`getDictValByKeyCode('tenderMethod')` → `GET /custom/dict/getDictValByKeyCode?keyCode=tenderMethod`；默认 `''` | [x] |
| 省 | `:38-45,:449-453` | `param.province` 下拉；选项页面直调 `httpCall.get('sys/area/listProvince', {})`（无前导斜杠，axios 拼接后等价 `/oa/sys/area/listProvince`）→ `res.data` 为 `[{areaId, areaName}]`；value=`areaId`；change 联动 `getCurCities` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 市 | `:46-53,:454-461` | `param.city` 下拉；`httpCall.get('sys/area/listSubArea', {upAreaId: 省areaId})`；value=`areaId` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 时间段四件套 | `:54-81,:342-354` | `dateMod`/`someYear`/`startTime`/`endTime`（见公共速览；本页日期组件已注册可用） | [x]（el-date-picker 承接；起止倒置校验除外，见 4.1「起止互斥 watch」未打勾项） |
| 查询/重置 | `:82-85,:471-481` | 查询回第 1 页并清空跳页输入；重置恢复 `paramData` 深拷贝后重查 | [x] |

#### 4.2.2 `param` 对象（`stat/bid/Index.vue:189-201`）

| 字段 | 默认值 | 说明 | 打勾 |
|---|---|---|---|
| `dateMod` | `''` | 时间段类型 | [x] |
| `someYear` | `''` | 统计年份 | [x] |
| `startTime` / `endTime` | `''` | 申请起止（Date 对象） | [x] |
| `statType` | `1` | 饼图维度（1 项目类别/2 招标方式/3 省/4 市），**随明细请求一并提交** | [x] |
| `pageNo` / `pageSize` | `1` / `10` | 分页 | [x] |
| `projectCate` / `tenderMethod` / `province` / `city` | `''` | 筛选条件 | [x] |

（本页 `param` **无 `wfCode`**，全组五页均无 `wfCode`。） [x]

#### 4.2.3 接口调用

| action | 旧源码位置 | URL / 方法 | 参数与响应取值 | 打勾 |
|---|---|---|---|---|
| `bidPage`（明细） | `Index.vue:367-388`、`store/modules/bid/index.js:16-18` | `POST /busi/bid/page`（**注意：明细走 bid 业务 store，非 /rpt**） | 请求体 = deepCopy(param) + `startTime`/`endTime` 转 `yyyy-MM-dd` 字符串（空→键丢弃）；响应 `res.data` 为 `PageInfo{list,total,pages,pageNum}`，`pageNo=res.data.pageNum` | [x] |
| `bidTrend`（走势） | `Index.vue:389-417`、`store/modules/stat/index.js:62-66` | `POST /rpt/bid/statTrend` | **`this.param` 原样提交**（日期为 Date→ISO）；响应 `res.data[]`：`{xAxis, yAxisNum, yAxisCost}` | [x] |
| `bidStat`（占比） | `Index.vue:418-448`、`store/modules/stat/index.js:68-72` | `POST /rpt/bid/statBid` | `this.param` 原样；响应 `res.data[]`：`{projectCateName, tenderMethodName, provinceName, cityName, num}` | [x] |
| `getSmDictValByKeyCode('dateMod')` | `Index.vue:315-317` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | `res.data` 字典值数组 | [x] |
| `getDictValByKeyCode('projectCate'/'tenderMethod')` | `Index.vue:319-325` | `GET /custom/dict/getDictValByKeyCode?keyCode=…` | 同上 | [x] |
| `sys/area/listProvince`（页面直调 httpCall） | `Index.vue:449-453` | `GET sys/area/listProvince`（无前导斜杠） | 无参；`res.data=[{areaId,areaName}]`；新仓收敛进 `src/api/` | [x]（收敛 src/api，路径加前导斜杠等价，见九-#25） |
| `sys/area/listSubArea`（页面直调 httpCall） | `Index.vue:454-461` | `GET sys/area/listSubArea?upAreaId=` | `res.data=[{areaId,areaName}]` | [x]（收敛 src/api，路径加前导斜杠等价，见九-#25） |
| `listBidProc`（RelaProc 内部） | `RelaProc.vue:101-117`、`store/modules/flow/index.js:83-85` | `GET /busi/bid/listBidProc?bidId=` | `res.data` 流程数组；行为见公共速览 | [x] |

加载时序：`created` 先 `getPageInfo()`（明细成功后串联 `getBarDate(1)` + `getPieDate()`）+ `getProvinces()` + 字典 ×3 + `someYearList`（`Index.vue:312-331`）。 [x]（`useBidStatView.ts:92-106,187-217`）

#### 4.2.4 图表

| 图 | 旧源码位置 | 类型 | 数据来源 | 切换维度 | 打勾 |
|---|---|---|---|---|---|
| 投标项目统计走势图 | `Index.vue:137-150,:389-417` | 柱状（BarChart） | labels=`item.xAxis`；data=`yAxisNum` 或 `yAxisCost`；序列名「项目总数量」/「项目总造价」 | `trendType` 1 项目总数量(个) / 2 项目总造价(万元)，`getBarDate(type)` | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 投标项目类别占比图(个) | `Index.vue:157-170,:418-448` | 饼图（PieChart） | labels=`item[field] \|\| '未知'`（field 按 statType 取 `projectCateName`/`tenderMethodName`/`provinceName`/`cityName`）；data=`item.num` | `param.statType` 1 项目类别/2 招标方式/3 省份/4 市，`handleStatType` 切换即重查 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |

两图均 `v-if` 数据非空才渲染；新仓换 `OaChart` 令牌色盘（LI-118④）。 [x]（OaChart 空数据态，LI-118④）

#### 4.2.5 表格列（`stat/bid/Index.vue:202-213`）

| key | label | 格式化/特殊 | 打勾 |
|---|---|---|---|
| `registrantName` | 登记人 | — | [x] |
| `projectCateName` | 项目类别 | — | [x] |
| `projectCode` | 项目编号 | `max-width:10rem` 受限展示（`:101-103`） | [x]（show-overflow-tooltip 等价承接受限展示，见九-#21） |
| `projectName` | 项目名称 | 蓝色链接 → `onScanRelaFlow(item)`（`:104-106,:489-494`，取 `item.bidId`/`item.projectName` 开 RelaProc 弹窗） | [x] |
| `projectCost` | 工程造价（万元） | — | [x] |
| `tenderee` | 招标人 | — | [x] |
| `provinceName` | 省份 | — | [x] |
| `cityName` | 所在地 | — | [x] |
| `createTime` | 登记时间 | `dateFormat('yyyy-MM-dd')`（`:95-97`，filter 注册于 `filter/index.js:7`） | [x] |

#### 4.2.6 导出与权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 导出端点 | `Index.vue:497-512` | `Constant.apiBaseUrl + '/rpt/bid/export' + '?token=' + token` + `&dateMod=&someYear=&startTime=&endTime=&statType=1&pageNo=1&pageSize=10&projectCate=&tenderMethod=&province=&city=`（Object.entries 按 paramData 键序拼接）；`window.open`；**新仓改 Blob 鉴权下载** | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 导出日期形态 | `:502-509` | **本页导出前做了 `formatTime` 格式化**（yyyy-MM-dd；空值拼成 `undefined` 字面量）；且 `let param = this.param` 引用赋值，格式化结果写回污染了组件 `param`（见候选问题 3） | [x]（旧写回污染与 undefined 字面量不承接，D17，g3·bid-3/5，见九-#11/#15） |
| 权限码 | `:256-258` | `rpt:bid:export`（`checkCurrActionAuthed`） | [x] |
| 按钮显隐 | `:16` | `v-if='isDownLoad && type==0'` | [x] |

本页候选旧问题 1-7 已并入第十节（g3·bid-1…7）。

### 4.3 中标项目统计（`/stat/bidresult` → `src/modules/stat/views/StatBidResultView.vue`）

对照旧 `stat/bidResult/Index.vue:1-503` + `store/modules/stat/index.js:100-118,165-169`。路由 `statBidResult`，标题「中标项目统计」（`router/stat/index.js:98-104`）。

#### 4.3.1 页签与筛选字段

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 明细/图表页签 | `Index.vue:10-13,462-464` | `type` 0/1，默认 0 | [x] |
| 项目名称 | `:22-26` | `param.bidName` 输入框，回车查询 | [x] |
| 项目编号 | `:27-31` | `param.projectCode` 输入框 | [x] |
| 本公司中标 | `:32-41` | `param.isBided` 下拉：`''` 请选择 / `'1'` 是 / `'0'` 否 | [x] |
| 省内外 | `:42-51` | `param.isProvince` 下拉：`''` 请选择 / `'1'` 省内 / `'0'` 省外 | [x] |
| 开标人员 | `:52-60` | `param.bidOpenManName` 输入框（人员下拉方案被注释 `:55-58`） | [x] |
| 中标单位 | `:61-65` | `param.bidedOrg` 输入框 | [x] |
| 时间段四件套 | `:66-93,:375-387` | 同公共速览 | [x]（el-date-picker 承接；起止倒置校验除外，见 4.1「起止互斥 watch」未打勾项） |
| 中标金额预设 | `:94-100,:304-311,:366-374` | `bidMoney`（**不在 param 内**）下拉 `bidMoneyList`：`1` 全部 / `2` 1亿以上(min 10000,max `''`) / `3` 5000万-1亿(5000,10000) / `4` 1000万-5000万(1000,5000) / `5` 1000万以下(min `''`,max 1000) / `''` 自定义；默认 `1`；`bidMoneyChange` 以 `e-1` 作数组索引把 min/max 写入 `param.minPrice`/`param.maxPrice` | [x] |
| 自定义金额区间 | `:101-110` | `!bidMoney` 时显示 `param.minPrice`/`param.maxPrice` 数字输入（`@mousewheel.prevent`） | [x]（@mousewheel.prevent 以 @wheel.prevent 等价承接） |
| 查询/重置 | `:111-114,:465-475` | 同公共行为；重置不重置 `bidMoney`（仅恢复 paramData） | [x] |

#### 4.3.2 `param` 对象（`stat/bidResult/Index.vue:208-222`）

| 字段 | 默认值 | 说明 | 打勾 |
|---|---|---|---|
| `isBided` | `''` | 本公司中标 | [x] |
| `dateMod` / `someYear` / `startTime` / `endTime` | `''` | 四件套 | [x] |
| `projectCode` | `''` | 项目编号 | [x] |
| `statType` | `2` | 固定值（注释「2 开标人名称」），随所有请求提交 | [x] |
| `bidName` / `bidedOrg` / `isProvince` | `''` | — | [x] |
| `pageNo` / `pageSize` | `1` / `10` | 分页 | [x] |
| `bidOpenManName` | `''` | 开标人员 | [x] |
| `minPrice` / `maxPrice` | **初始无此二键** | 选过金额预设后动态追加（值可为数字/空串/undefined） | [x] |

#### 4.3.3 接口调用

| action | 旧源码位置 | URL / 方法 | 参数与响应取值 | 打勾 |
|---|---|---|---|---|
| `pageBidResult`（明细） | `Index.vue:402-421`、`store/modules/stat/index.js:100-104` | `POST /rpt/bidResult/page` | deepCopy+formatTime 日期；**响应 `res.data.pageInfo` 为分页对象**（`list/total/pages/pageNum`），`res.data.sumBidPrice` 为中标金额合计；`pageNo=res.data.pageInfo.pageNum` | [x] |
| `bidResultTrend`（走势） | `Index.vue:434-461`、`store/modules/stat/index.js:107-111` | `POST /rpt/bidResult/statTrend` | `this.param` 原样（Date→ISO）；`res.data[]`：`{xAxis, yAxisNum, yAxisBidPrice}`；labels 取 `item.xAxis \|\| '未知'` | [x] |
| `bidResultStat`（开标人员统计/占比） | `Index.vue:420-427`、`store/modules/stat/index.js:114-118` | `POST /rpt/bidResult/statBidResult` | `this.param` 原样；`res.data[]`：`{bidOpenManName, num, bidPrice}`；同一响应喂「开标人员统计」表 + 占比饼图 | [x] |
| `getSmDictValByKeyCode('dateMod')` | `Index.vue:345-347` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | 同公共 | [x] |
| `listBusiDepartStaff` | `Index.vue:348-350,:363`、`store/modules/stat/index.js:165-169` | `GET /staff/base/listBusiDepartStaff` | **死映射**：唯一调用点已被注释，新仓不承接 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |
| `listBidProc`（RelaProc） | `RelaProc.vue:101-117` | `GET /busi/bid/listBidProc?bidId=` | 行链接取 `item.bidId`（`:484-488`） | [x] |

加载时序：`created` → `getPageInfo()`（明细 → `getBarDate(1)` → `bidResultStat` 链式）+ dateMod 字典 + `someYearList`（`:343-355`）。 [x]（`useBidResultStatView.ts:94-109,185-194`；明细成功后发起走势与开标人员统计，请求与结果一致）

#### 4.3.4 图表与统计表

| 图/表 | 旧源码位置 | 类型 | 数据来源 | 切换维度 | 打勾 |
|---|---|---|---|---|---|
| 中标项目统计走势图 | `Index.vue:164-177,:434-461` | 柱状 | labels=`xAxis\|\|'未知'`；data=`yAxisNum`/`yAxisBidPrice`；序列名「中标项目数量」/「中标价格」 | `trendType` 1 中标项目数量(个) / 2 中标价格(万元) | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 开标人员统计 | `Index.vue:178-183,:319-324` | **表格**（fieldsOpenBid） | 列：`bidOpenManName` 开标人员 / `num` 开标次数(次) / `bidPrice` 合计中标价格(万元)；数据 = `bidResultStat` 响应 | 无 | [x] |
| 开标人员占比图(次) | `Index.vue:184-188,:423-426` | 饼图 | labels=`bidOpenManName\|\|'未知'`；data=`num` | 无 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |

#### 4.3.5 表格列与汇总（`stat/bidResult/Index.vue:223-234`）

| key | label | 格式化/特殊 | 打勾 |
|---|---|---|---|
| `projectCode` | 项目编号 | `max-width:10rem`（`:139-141`） | [x]（show-overflow-tooltip 等价承接受限展示，见九-#21） |
| `bidName` | 项目名称 | 蓝色链接 → RelaProc（`:136-138`） | [x] |
| `bidedOrg` | 中标单位 | — | [x] |
| `bidPrice` | 中标价格（万元） | — | [x] |
| `bidOpenManName` | 开标人员 | — | [x] |
| `finalOpenDate` | 开标时间 | `dateFormat('yyyy-MM-dd')`（`:133-135`） | [x] |
| `provinceName` | 省 | — | [x] |
| `cityName` | 市 | — | [x] |
| `createTime` | 创建日期 | `dateFormat('yyyy-MM-dd')`（`:130-132`） | [x] |
| 工具栏合计 | `:123-127,:416` | 「中标金额合计：{{sumBidPrice}} 万元」，取 `res.data.sumBidPrice`，初始 0 | [x] |

#### 4.3.6 导出与权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 导出端点 | `Index.vue:491-499` | `'/rpt/bidResult/export' + '?token=' + token` + `Object.entries(this.param)` 逐项拼接（**未做日期格式化**，Date 直接 toString 拼入 URL）；新仓改 Blob 鉴权下载 | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 权限码 | `:277-279` | `rpt:bidResult:export` | [x] |
| 按钮显隐 | `:16` | `v-if='isDownLoad && type==0'` | [x] |

本页候选旧问题 1-5 已并入第十节（g3·bidResult-1…5）。

### 4.4 保证金支付统计（`/stat/depositpay` → `src/modules/stat/views/StatDepositPayView.vue`）

对照旧 `stat/depositPay/Index.vue:1-450` + `store/modules/stat/index.js:122-140`。路由 `statDepositPay`，标题「保证金支付统计」（`router/stat/index.js:105-111`）。

#### 4.4.1 页签与筛选字段

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 明细/图表页签 | `Index.vue:9-13,408-410` | `type` 0/1，默认 0 | [x] |
| 项目名称 | `:22-26` | `param.projectName` 输入框 | [x] |
| 项目编号 | `:27-31` | `param.projectCode` 输入框 | [x] |
| 申请人 | `:32-36` | `param.applyManName` 输入框 | [x] |
| 时间段四件套 | `:37-64,:290-302` | 同公共速览（选 365 → `someYear=2018`） | [x]（el-date-picker 承接；起止倒置校验除外，见 4.1「起止互斥 watch」未打勾项） |
| 查询/重置 | `:65-68,:411-421` | 同公共行为 | [x] |

#### 4.4.2 `param` 对象（`stat/depositPay/Index.vue:156-167`）

| 字段 | 默认值 | 说明 | 打勾 |
|---|---|---|---|
| `dateMod` / `someYear` / `startTime` / `endTime` | `''` | 四件套 | [x] |
| `projectCode` | `''` | 项目编号 | [x] |
| `statType` | `1` | 固定值（注释照抄公章模板「1 按申请部门 2 按公章名称」，本页实际无维度切换语义），随请求提交 | [x] |
| `projectName` / `applyManName` | `''` | — | [x] |
| `pageNo` / `pageSize` | `1` / `10` | 分页 | [x] |

#### 4.4.3 接口调用

| action | 旧源码位置 | URL / 方法 | 参数与响应取值 | 打勾 |
|---|---|---|---|---|
| `pageDepositPay`（明细） | `Index.vue:317-336`、`store/modules/stat/index.js:122-126` | `POST /rpt/depositPay/page` | deepCopy+formatTime；`res.data` 为 `PageInfo`；`pageNo=res.data.pageNum` | [x] |
| `depositPayTrend`（走势） | `Index.vue:338-374`、`store/modules/stat/index.js:129-133` | `POST /rpt/depositPay/statTrend` | `this.param` 原样；`res.data[]`：`{xAxis, yAxisTimes, yAxisDeposit, yAxisTransferAmount, yAxisBidAmount}` | [x] |
| `depositPayStat`（占比） | `Index.vue:375-407`、`store/modules/stat/index.js:136-140` | `POST /rpt/depositPay/statDepositPay` | `this.param` 原样；`res.data[]`：`{depositTypeName, times, deposit, transferAmount, bidAmount}` | [x] |
| `getSmDictValByKeyCode('dateMod')` | `Index.vue:271-275` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | 同公共 | [x] |
| `listBidProc`（RelaProc） | `RelaProc.vue:101-117` | `GET /busi/bid/listBidProc?bidId=` | 行链接取 `item.bidId`（`:429-434`） | [x] |

加载时序：`created` → `getPageInfo()`（明细成功后 `getBarDate(1)` + `getPieData(1)`）+ dateMod 字典 + `someYearList`（`:271-279`）。 [x]（`useDepositPayBackStatView.ts:122-135,206-215`）

#### 4.4.4 图表

| 图 | 旧源码位置 | 类型 | 数据来源 | 切换维度 | 打勾 |
|---|---|---|---|---|---|
| 保证金支付统计走势图 | `Index.vue:109-124,:338-374` | 柱状 | labels=`xAxis`（无 `'未知'` 兜底）；data 按 trendType 取 `yAxisTimes`/`yAxisDeposit`/`yAxisTransferAmount`/`yAxisBidAmount`；序列名「申请次数」/「保证金金额」/「工程转款合计」/「项目金额」 | 1 申请次数(次) / 2 保证金金额(万元) / 3 工程转款合计(万元) / 4 项目金额(万元) | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 保证金类型占比图 | `Index.vue:125-138,:375-407` | 饼图 | labels=`depositTypeName\|\|'未知'`；data 按 pieType 取 `times`/`deposit`/`transferAmount`/`bidAmount` | 1 申请次数(次) / 2 保证金金额(万元) / 3 工程转款合计(万元) / 4 项目金额(万元)，`getPieData(type)` 参数驱动 | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |

#### 4.4.5 表格列（`stat/depositPay/Index.vue:168-178`）

| key | label | 格式化/特殊 | 打勾 |
|---|---|---|---|
| `applyManName` | 申请人 | — | [x] |
| `projectCode` | 项目编号 | `max-width:10rem`（`:84-86`） | [x]（show-overflow-tooltip 等价承接受限展示，见九-#21） |
| `bidName` | 项目名称 | 蓝色链接 → RelaProc（`:81-83`） | [x] |
| `depositTypeName` | 保证金类型 | — | [x] |
| `deposit` | 保证金金额（万元） | — | [x] |
| `transferAmount` | 工程转款（万元） | — | [x] |
| `bidAmount` | 项目金额（万元） | — | [x] |
| `projectCateName` | 工程类型 | — | [x] |
| `applyDate` | 申请时间 | `dateFormat('yyyy-MM-dd')`（`:78-80`） | [x] |

#### 4.4.6 导出与权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 导出端点 | `Index.vue:436-445` | `'/rpt/depositPay/export' + '?token=' + token` + `Object.entries(this.param)` 拼接（**未格式化日期**）；新仓改 Blob 鉴权下载 | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 权限码 | `:219-223` | `rpt:depositPay:export` | [x] |
| 按钮显隐 | `:16` | `v-if='isDownLoad && type==0'` | [x] |

本页候选旧问题 1-3 已并入第十节（g3·depositPay-1…3）。

### 4.5 保证金返还统计（`/stat/depositback` → `src/modules/stat/views/StatDepositBackView.vue`）

对照旧 `stat/depositBack/Index.vue:1-435` + `store/modules/stat/index.js:145-163`。路由 `statDepositBack`，标题「保证金返还统计」（`router/stat/index.js:112-118`）。

#### 4.5.1 页签与筛选字段

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 明细/图表页签 | `Index.vue:9-13,393-395` | `type` 0/1，默认 0 | [x] |
| 项目名称 / 项目编号 / 申请人 | `:22-35` | `param.projectName` / `param.projectCode` / `param.applyManName` 输入框 | [x] |
| 时间段四件套 | `:37-64,:288-300` | 同公共速览 | [x]（el-date-picker 承接；起止倒置校验除外，见 4.1「起止互斥 watch」未打勾项） |
| 查询/重置 | `:65-68,:396-406` | 同公共行为 | [x] |

#### 4.5.2 `param` 对象（`stat/depositBack/Index.vue:155-166`）

与 `/stat/depositpay` 完全同构：`dateMod/someYear/startTime/endTime/projectCode` 默认 `''`、`statType: 1`、`projectName/applyManName` 默认 `''`、`pageNo: 1`、`pageSize: 10`（注释同样照抄公章模板）。[x]

#### 4.5.3 接口调用

| action | 旧源码位置 | URL / 方法 | 参数与响应取值 | 打勾 |
|---|---|---|---|---|
| `pageDepositBack`（明细） | `Index.vue:315-335`、`store/modules/stat/index.js:145-149` | `POST /rpt/depositBack/page` | deepCopy+formatTime；`res.data` 为 `PageInfo`；`pageNo=res.data.pageNum` | [x] |
| `depositBackTrend`（走势） | `Index.vue:336-364`、`store/modules/stat/index.js:152-156` | `POST /rpt/depositBack/statTrend` | `this.param` 原样；`res.data[]`：`{xAxis, yAxisTimes, yAxisBackAmount}`；labels=`xAxis\|\|'未知'` | [x] |
| `depositBackStat`（占比） | `Index.vue:365-392`、`store/modules/stat/index.js:159-163` | `POST /rpt/depositBack/statDepositBack` | `this.param` 原样；`res.data[]`：`{depositTypeName, times, backAmount}` | [x] |
| `getSmDictValByKeyCode('dateMod')` | `Index.vue:269-273` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | 同公共 | [x] |
| `listBidProc`（RelaProc） | `RelaProc.vue:101-117` | `GET /busi/bid/listBidProc?bidId=` | 行链接取 `item.bidId`（`:414-419`） | [x] |

#### 4.5.4 图表

| 图 | 旧源码位置 | 类型 | 数据来源 | 切换维度 | 打勾 |
|---|---|---|---|---|---|
| 保证金返还统计走势图 | `Index.vue:112-125,:336-364` | 柱状 | labels=`xAxis\|\|'未知'`；data=`yAxisTimes`/`yAxisBackAmount`；序列名「申请次数」/「返还金额」 | 1 申请次数(次) / 2 返还金额(万元) | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |
| 保证金类型占比图 | `Index.vue:126-138,:365-392` | 饼图 | labels=`depositTypeName\|\|'未知'`；data=`times`/`backAmount` | 1 申请次数(次) / 2 返还金额(万元) | [x]（LI-118④：OaChart 令牌色盘，见九-#8） |

#### 4.5.5 表格列（`stat/depositBack/Index.vue:167-176`）

| key | label | 格式化/特殊 | 打勾 |
|---|---|---|---|
| `applyManName` | 申请人 | — | [x] |
| `projectCode` | 项目编号 | `max-width:10rem`（`:84-86`） | [x]（show-overflow-tooltip 等价承接受限展示，见九-#21） |
| `bidName` | 项目名称 | 蓝色链接 → RelaProc（`:87-89`） | [x] |
| `depositTypeName` | 保证金类型 | — | [x] |
| `backAmount` | 返还金额（万元） | — | [x] |
| `backDate` | 返还日期 | `dateFormat('yyyy-MM-dd')`（`:78-80`） | [x] |
| `projectCateName` | 工程类型 | — | [x] |
| `applyDate` | 申请时间 | `dateFormat('yyyy-MM-dd')`（`:81-83`） | [x] |

#### 4.5.6 导出与权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 导出端点 | `Index.vue:421-430` | `'/rpt/depositBack/export' + '?token=' + token` + `Object.entries(this.param)` 拼接（**未格式化日期**）；新仓改 Blob 鉴权下载 | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 权限码 | `:219-223` | `rpt:depositBack:export` | [x] |
| 按钮显隐 | `:16` | `v-if='isDownLoad && type==0'` | [x] |

本页候选旧问题 1-4 已并入第十节（g3·depositBack-1…4）。

### 4.6 工程款支付统计（`/stat/bidpay` → `src/modules/stat/views/StatBidPayView.vue`）

对照旧 `stat/bidPay/Index.vue:1-301` + `store/modules/stat/index.js:196-200`。路由 `statBidPay`，标题「工程款支付统计」（`router/stat/index.js:132-139`）。**本页无图表页签、无 RelaProc 弹窗、无图表接口，仅明细分页。**

#### 4.6.1 筛选字段

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 申请人 | `Index.vue:22-26` | `param.applyManName` 输入框，回车查询 | [x] |
| 时间段四件套 | `:27-54,:232-244` | 同公共速览（选 365 → `someYear=2018`） | [x]（el-date-picker 承接；起止倒置校验除外，见 4.1「起止互斥 watch」未打勾项） |
| 查询/重置 | `:55-58,:270-280` | 同公共行为 | [x] |
| 页签切换 | `:9-14,:267-269` | 明细/图表按钮组**整体被注释**，`handleType` 不可达，`type` 恒 0 | [x] |

#### 4.6.2 `param` 对象（`stat/bidPay/Index.vue:107-115`）

| 字段 | 默认值 | 说明 | 打勾 |
|---|---|---|---|
| `dateMod` / `someYear` / `startTime` / `endTime` | `''` | 四件套 | [x] |
| `applyManName` | `''` | 申请人 | [x] |
| `pageNo` / `pageSize` | `1` / `10` | 分页 | [x] |

（**本页无 `statType`**，是五页中唯一不带固定统计维度的 param。） [x]

#### 4.6.3 接口调用

| action | 旧源码位置 | URL / 方法 | 参数与响应取值 | 打勾 |
|---|---|---|---|---|
| `pageBidPay`（明细） | `Index.vue:249-265`、`store/modules/stat/index.js:196-200` | `POST /rpt/bidPay/page` | deepCopy+formatTime；`res.data` 为 `PageInfo`；`pageNo=res.data.pageNum`；成功/失败均 `showLoading(false)` | [x] |
| `getSmDictValByKeyCode('dateMod')` | `Index.vue:215-219` | `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod` | 同公共 | [x] |
| `getDictValByKeyCode` | `Index.vue:230-231` | — | **死映射**：已映射 `getDictValByKeyCode` 但全页无调用，新仓不承接 | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |

#### 4.6.4 图表

无（旧页无任何图表；`barDatasets`/`trendLabels`/`sealLabels`/`sealData` 等为照抄公章页的死数据，见候选问题）。[x]

#### 4.6.5 表格列（`stat/bidPay/Index.vue:116-127`）

| key | label | 格式化/特殊 | 打勾 |
|---|---|---|---|
| `applyManName` | 申请人 | — | [x] |
| `projectName` | 项目名称 | —（**无链接**） | [x] |
| `projectCode` | 项目编号 | `max-width:10rem`（`:71-73`） | [x]（show-overflow-tooltip 等价承接受限展示，见九-#21） |
| `oldPrice` | 原合同价格（万元） | — | [x] |
| `newPrice` | 现变更后总价（万元） | — | [x] |
| `nature` | 本期来款性质 | — | [x] |
| `currRec` | 本期到款金额（万元） | — | [x] |
| `currPay` | 本期支付金额（万元） | — | [x] |
| `applyDate` | 申请日期 | `dateFormat('yyyy-MM-dd')`（`:68-70`） | [x] |

#### 4.6.6 导出与权限

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 导出端点 | `Index.vue:288-297` | `'/rpt/bidPay/export' + '?token=' + token` + `Object.entries(this.param)` 拼接（**未格式化日期**）；新仓改 Blob 鉴权下载 | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 权限码 | `:170-172` | `rpt:bidPay:export` | [x] |
| 按钮显隐 | `:16` | `v-if='isDownLoad && type==0'`；因 `type` 恒 0，**实质只看权限** | [x] |

本页候选旧问题 1-4 已并入第十节（g3·bidPay-1…4）。

### 4.7 本组契约与权限码汇总

本组接口契约（原 g3 分节第六节 24 条）已并入第六节总表第 #29-#50 号；权限码清单：`rpt:bid:export`、`rpt:bidResult:export`、`rpt:depositPay:export`、`rpt:depositBack:export`、`rpt:bidPay:export`（均经 `checkCurrActionAuthed`，新仓换 `usePermission()`）。 [x]（五个权限码与实现一致，见 4.2.6～4.6.6）

---

## 五、流程费用组

本组路由：`/stat/rollback`、`/stat/timeout`、`/stat/ConstructorLicenceCost`、`/stat/PerformanceOfContract`（第一节 #16、#17、#19、#20；另按分工核对 stat/achieve 全部路由记录、`ignoreAuthPage` 白名单与两个入口页，见 5.7-5.9）。内容汇编自分节 g4；本组候选旧问题（G-01～G-11）已并入第十节，正文引用编号不变。

### 5.1 组头与公共事实

> **旧源码文件简称**（下文 `文件:行` 均相对 `D:\hf-project\oa\frontend\src\`）：
> - 旧① = `views/stat/processRollback/Index.vue`（538 行）
> - 旧② = `views/stat/processTimeout/Index.vue`（539 行）
> - 旧③ = `views/stat/constructorLicenceCost/index.vue`（406 行）
> - 旧④ = `views/stat/PerformanceOfContract/Index.vue`（368 行）
> - store = `store/modules/stat/index.js`；flow = `store/modules/flow/index.js`；fmCate = `store/modules/flow/form/fm_config/fm_cate/index.js`；dict = `store/modules/system/dict/index.js`
>
> **公共事实**（已实读核对）：
> - 旧①与旧②为**同一模板的孪生页**：模板、`paramData`、表格列、分页、导出完全一致，仅三处不同——列表 action（`pageProcBack` vs `pageProcOvertime`，旧①:391 / 旧②:392）、导出 `fromFlag`（`"5"` vs `"6"`，旧①:418 / 旧②:419）、data 中 `dateTypeList` 与 `flowPage` 声明顺序（旧②:311-312）。
> - 旧 HTTP 封装：`httpCall.post(url, data)` → `data` 作 JSON 请求体；`httpCall.get(url, data)` → `data` 作 URL 查询参数且 URL 追加防缓存随机数（`common/js/http/http.js:61-69`）；响应 resolve 完整 `Result`（`code==0`），页面取 `res.data`（`common/js/http/http.js:88-93`、`httpAdapter.js:21-39`）。`this.httpCall` 由 `Vue.prototype` 挂载（`common/js/http/index.js:10-16`）。
> - **GET 查询参数序列化**：axios `0.17.1` 的 `buildURL` 对 `null`/`undefined` 值**直接跳过**（`node_modules/axios/lib/helpers/buildURL.js:38`），空字符串保留为 `key=`。故旧①② `isH: null`（全部）时 query 中**不出现 `isH` 键**，而 `beginDate=&endDate=` 等空串键会原样出现。
> - `vue-datepicker-local@1.0.19`：`value: [Date, Array, String]`，选中后 `$emit('input', dates[0])` 即 **Date 对象**，清空 emit `''`（`node_modules/vue-datepicker-local/src/VueDatepickerLocal.vue:32,106-112`）。**但旧③④模板使用 `<vue-datepicker-local>` 却未 import/注册（候选旧问题 G-03），控件实际未渲染**，`startTime/endTime` 恒为初始 `''`。
> - `util.obj2String(obj)`：`new URLSearchParams([[k,v],...]).toString()` → `a=1&b=2`（`utils/util.js:633-638`）。
> - `util.format(str, 'yyyy-MM-dd')`：入参按**字符串**处理（先 `.replace(/-/g,'/')`，`utils/util.js` format 段），空值返回 `undefined`；传 Date/数字会抛错——旧③后端返回字符串日期故可运行。
> - `util.getNowDate()` → `'yyyy-MM-dd'` 当前日期字符串（`utils/util.js:544-556`）；`checkCurrActionAuthed(code)` → localStorage `authMenus.permissions` 忽略大小写精确匹配（`interceptor/index.js:71-79`）；`isIgnoreAuthPage` → **路由 path 小写子串包含白名单条目**（`interceptor/index.js:36-45`）；导出基址 `Constant.apiBaseUrl`（`Constant.js:56`）。
> - 附件预览/下载：`util.previewFile(fileId)` → `window.open(apiBaseUrl + '/onlinePreview?fileId=&token=&c=staffId&b=entId&clientType=web')`（`utils/util.js:519-542`）；`util.downLoadFile(fileId)` → 先 `GET /getFileName` 取文件名再 `window.open(buildFilePreviewUrl(...))`（`utils/util.js:468-485`）。

**大小写要点**：`ConstructorLicenceCost`、`PerformanceOfContract` 的 path 与 name 均为**大写驼峰**（`router/stat/index.js:163-164,171-172`），是 stat 路由表中仅有的两条非全小写 path（任务卡 §3 第 19/20 行要求新仓同时注册小写别名）。两页 `ignoreAuthPage` 白名单均**零命中**（见 5.9 结论）。 [x]（见第一节 #19/#20 与九-#23）

### 5.2 流程回退统计（`/stat/rollback`）

对照旧① + `store/modules/stat/index.js` + `store/modules/flow/index.js` + `store/modules/flow/form/fm_config/fm_cate/index.js`

#### 5.2.1 筛选字段

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `isH` 归档按钮组（全部/未归档/已归档） | bootstrap 按钮组（span.btn） | 常量 `null`/`0`/`1`，点击即重查（`handleIsH`） | `null` | 旧①:9-25,497-500 | [x] |
| `wfTitle` 流程标题（type≠3 时显示） | `b-form-input` 文本，回车查询 | — | `''` | 旧①:82-91 | [x] |
| `wfCateId` 流程类型 | `b-form-select`（高级筛选折叠面板内） | `getCateLists` → `GET /wf/cate/list`（无参，action 内已取 `res.data`），option 值 `wfCateId`、文案 `cateName`，首项「全部」`''` | `''` | 旧①:49-65,399-402 | [x] |
| `wfId` 流程名称 | `b-form-select` | `getWfList({state:1})` → `GET /wf/list`（`flow/index.js:15-17`），option 值 `wfId`、文案 `wfName`，首项「全部」`''`；`wfCateId` 切换时按 `{state:1,deleteMark:0,wfCateId}` 重查并清空 `wfId` | `''` | 旧①:66-81,401-404,513-523 | [x] |
| `createTimeType` 创建日期 | `b-form-select` | 本地常量：`''`全部/`1`今天/`2`本周/`3`本月/`4`本季度/`5`本年/`6`指定日期范围 | `''` | 旧①:92-101,311-319 | [x] |
| `beginDate` 发起时间（`createTimeType==6` 时显示） | `b-form-input type="date"`（**非** vue-datepicker-local） | — | `''` | 旧①:102-111 | [x]（原生 date 输入改 el-date-picker，值仍为 yyyy-MM-dd 字符串，见九-#6） |
| `endDate` 至（同上） | `b-form-input type="date"` | — | `''` | 旧①:112-121 | [x]（同上，见九-#6） |
| 起止联动 watch | 字符串比较：开始>结束 → 清空开始 + toast「开始时间不能晚于结束时间」；对称处理结束侧 | — | — | 旧①:330-348 | [x]（清空回写统一空串且任一侧为空不比较，D17 修复，见九-#16） |

高级筛选面板 `b-collapse id="collapseFilter"` 由「高级筛选」按钮开合（旧①:44,47）；「查询」`onSearch` 回第 1 页并清空跳页输入，「重置」`reloadData` 恢复 `paramData` 后重查（旧①:122-129,502-511）。[x]（收口注：查询/重置保真，见 `useProcessRollbackStat.ts:244-253`；折叠开关未保留、筛选卡片常显，呈现层等价，见九-#21）

#### 5.2.2 param 对象完整字段（`paramData`，旧①:226-238）

| 字段 | 固定值/默认值 | 说明 | 打勾 |
|---|---|---|---|
| `importance` | `''` | 重要性，页面无控件，**冗余参数原样提交** | [x] |
| `beginDate` / `endDate` | `''` | `yyyy-MM-dd` 字符串（date input 原生值，**未转时间戳**，转换代码被注释 旧①:446-451） | [x] |
| `wfCateId` / `wfId` | `''` | | [x] |
| `createTimeType` | `''` | | [x] |
| `isH` | `null` | **null 在 GET query 中不出现**（axios 0.17.1 跳过 null） | [x] |
| `wfTitle` | `''` | | [x] |
| `pageNo` / `pageSize` | `1` / `10` | | [x] |

#### 5.2.3 接口调用

| 用途 | action/直调 | URL·方法·参数 | 响应取值 | 打勾 |
|---|---|---|---|---|
| 流程回退分页 | `pageProcBack`（旧①:391,453；`store/modules/stat/index.js:227-231`） | `GET /rpt/proc/pageProcBack`，query=param 全字段 | `res.data` → `flowPage`（`list`/`total`/`pages`） | [x] |
| 流程分类列表 | `getCateLists`（旧①:392,398-402；`fmCate/index.js:71-76`） | `GET /wf/cate/list`，无参 | action 内取 `res.data`，页面直接得数组 | [x] |
| 流程名称列表 | `getWfList`（旧①:393,401-404,520-522；`flow/index.js:15-17`） | `GET /wf/list`，query=`{state:1}`（初始化）或 `{state:1,deleteMark:0,wfCateId}`（联动） | `res.data` → `wfList` | [x] |
| 导出 | 页面拼 URL `window.open`（旧①:412-442） | `GET {apiBaseUrl}/process/inst/exportProc?fromFlag=5&beginDate=…&endDate=…&wfCateId=…&wfId=…&createTimeType=…&isH=…&wfTitle=…&token={localStorage token}`（**顺序固定、值未 URL 编码、token 明文在 query**） | 浏览器下载 | [x]（LI-118②：Blob 鉴权下载；isH 为 null 时键不上送，见九-#7/#13） |

#### 5.2.4 图表

**无图表**（全页仅表格）。 [x]

#### 5.2.5 表格列（`fieldsData`，旧①:241-251）

| key | 列名 | 格式化/特殊渲染 | 打勾 |
|---|---|---|---|
| `wfCateName` | 流程类型 | 原样 | [x] |
| `wfName` | 流程名称 | **slot 实际渲染 `data.item.wfTitle`（流程标题）**；`backFlag` 为真时标红 + title「此流程有回退记录」（旧①:149-155，见候选旧问题 G-01） | [x]（保真渲染 wfTitle、缺失回退 wfName，T-0012 先例，g4·G-01，见九-#18） |
| `wfTitle` | 流程标题 | 蓝色链接，点击 `rowClicked` → 跳 `row.baseUrl?wfInstId&procInstId&tacheCode&taskId&isH&userId`（baseUrl 已含 `?` 则改拼 `&`）（旧①:156-163,472-496） | [x] |
| `isH` | 是否归档 | `==1 ? '已归档' : '未归档'`（旧①:164-166） | [x] |
| `createMan` | 发起人 | 原样 | [x] |
| `createTime` | 发起时间 | 原样（class `table-date`） | [x] |
| `actName` | 当前节点 | 原样 | [x] |
| `userName` | 当前处理人 | 原样 | [x] |
| `processStateName` | 流程状态 | 原样 | [x] |

分页：`b-pagination` + 页码跳转输入（`isGoOk`: `toPage<=pages && toPage>=1`，越界禁用）+「N条/页 \| 共 M 条」（旧①:172-211,374-377,525-535）。 [x]（OaTable 内置 jumper 等价承接，见九-#21）

#### 5.2.6 按钮权限码

| 按钮 | 权限码 | 显隐/校验位置 | 打勾 |
|---|---|---|---|
| 导出 | `process:inst:exportProc` | `isDownLoad` computed 控制按钮显隐（旧①:356-358,41）；`onOutput` 内**再次**校验，无权限弹「下载提示/没有权限，请联系管理员授权」（旧①:413-417） | [x] |

### 5.3 流程超时统计（`/stat/timeout`）

与旧①孪生（差异见 5.1 公共事实）。仅列差异项，其余（筛选字段/param/表格列/分页/权限码/起止联动 watch）**与 5.2 节逐项相同**： [x]（`ProcessRollbackStatPanel` 以 kind 区分两页）

| 项 | 差异内容 | 旧源码位置 | 打勾 |
|---|---|---|---|
| 列表 action | `pageProcOvertime` → `GET /rpt/proc/pageProcOvertime`（query 同 5.2.2） | 旧②:392,454；`store/modules/stat/index.js:232-236` | [x] |
| 导出 `fromFlag` | `"6"`（旧①为 `"5"`），其余拼接与权限码 `process:inst:exportProc` 完全一致 | 旧②:419 | [x] |
| data 声明顺序 | `flowPage` 与 `dateTypeList` 先后互换，无行为差异 | 旧②:311-312 | [x] |

图表：**无**。行点击跳转、归档按钮组、`type` computed（`$route.query.type || 4`，旧②:367-369）均与旧①一致。 [x]（`type` 死逻辑不承接，g4·G-06）

### 5.4 建造师证照费用统计（`/stat/ConstructorLicenceCost`）

对照旧③ + `store/modules/system/dict/index.js`（接口为页面内 `this.httpCall` 直调，不经 store）

#### 5.4.1 筛选字段

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `cateName` 证照名称 | 文本，回车查询 | — | `''` | 旧③:8-12 | [x] |
| `ownerName` 姓名 | 文本 | — | `''` | 旧③:14-18 | [x] |
| `orgName` 部门名称 | 文本 | — | `''` | 旧③:20-24 | [x] |
| `payMode` 计费周期 | 下拉 | 常量：`''`请选择/`'0'`月/`'1'`年/`'2'`三年/`'3'`五年 | `''` | 旧③:26-37 | [x] |
| `isCompany` 是否为公司标准 | 下拉 | 常量：`''`/`'0'`**是**/`'1'`**否**（0=是，语义反转注意） | `''` | 旧③:39-48 | [x] |
| `addItems` 是否增项 | 下拉 | 常量：`''`/`'0'`是/`'1'`否 | `''` | 旧③:50-59 | [x] |
| `payOut` 是否已过计费时效 | 下拉 | 常量：`''`/`'0'`是/`'1'`否 | `''` | 旧③:61-70 | [x] |
| `dateMod` 时间段 | 下拉 | `''`请选择 / `365`按年份查询（**硬编码常量**）/ 字典 `getSmDictValByKeyCode('dateMod')` 各项 `keyValue`（文案 `valueName`） | `''` | 旧③:72-80,304-306 | [x] |
| `someYear` 统计年份（`dateMod == 365` 时显示） | 下拉 | 本地生成 `[今年 … 今年-19]` 共 20 个数字（`util.getNowDate()` 取年） | `''`；`dateModChange` 切到 365 时置 **2022（硬编码）** | 旧③:81-87,307-310,325-337 | [x] |
| `startTime` 审批时间（`!dateMod` 时显示） | `<vue-datepicker-local format="YYYY-MM-DD" clearable>`——**未注册，实际未渲染** | — | `''`（恒空，见候选旧问题 G-03） | 旧③:88-93 | [x]（LI-118①/LI-024：el-date-picker；未选仍提交空串、选中提交 yyyy-MM-dd，见九-#6） |
| `endTime` 至（同上） | 同上 | — | `''` | 旧③:94-99 | [x]（LI-118①/LI-024：el-date-picker；未选仍提交空串、选中提交 yyyy-MM-dd，见九-#6） |
| `dateModChange` 联动 | 选字典值（非 365）→ 清空起止与 `someYear`；选 365 → 清空起止、`someYear=2022`；清空 → 仅清 `someYear` | — | — | 旧③:325-337 | [x] |

「查询」`onSearch` 直接 `loadData`（**不回第 1 页**）；「重置」`reloadData` 恢复 `paramData` 后重查（旧③:100-103,377-383）。 [x]（`useConstructorLicenceCost.ts:264-275`）

#### 5.4.2 param 对象完整字段（`paramData`，旧③:189-205）

`pageNo:1`、`pageSize:10`、**`entId:'1'`（固定字符串）**、`cateName:''`、`ownerName:''`、`orgName:''`、`payMode:''`、`isCompany:''`、`addItems:''`、`payOut:''`、`dateMod:''`、`startTime:''`、`endTime:''`、`someYear:''`、**`wfCode:'constructorLicenceCost'`（固定值）**。 [x]（`useConstructorLicenceCost.ts:107-129` 逐键一致）

#### 5.4.3 接口调用（页面 `this.httpCall` 直调，旧③:350,358,390）

| 用途 | URL·方法·参数 | 响应取值 | 打勾 |
|---|---|---|---|
| 费用汇总（人数/证照数/种类/累计费用） | `POST /rpt/constructorLicenceCost/countCost`，JSON body=param 全字段 | `res.data.numPeople`/`numLicence`/`numCate`/`numCost` → 顶部 4 个统计位（旧③:110-123,350-356） | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 费用明细分页 | `POST /rpt/constructorLicenceCost/pageCost`，JSON body=param 全字段（与 countCost **并发同参双发**） | `res.data` → `licenceAccountPage`；`res.data.list` → `licenceAccount`（旧③:358-374） | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 时间段字典 | `getSmDictValByKeyCode('dateMod')` → `GET /sm/dict/getDictValByKeyCode?keyCode=dateMod`（`dict/index.js:110-115`；注意是 `/sm/dict/` 系统字典，非 `/custom/dict/`） | `res.data` → `dateTypeList`（元素 `keyValue`/`valueName`） | [x] |
| 导出「导出费用明细」 | `window.open(apiBaseUrl + '/rpt/constructorLicenceCost/downCost?token=' + token + '&' + util.obj2String(param))`——**token 在 query 首位**，后接 param 的 `URLSearchParams` 串（Date 若出现会被 toString，本页因控件未注册恒为空串） | 浏览器下载（旧③:385-392） | [x]（LI-118②：Blob 鉴权下载；恒显示无权限码保真，g4·G-07，见九-#7/#18） |

#### 5.4.4 图表

**无图表**（顶部为 4 个文本统计位，非图表卡片）。 [x]（`StatSummaryBar` 承接 4 统计位）

#### 5.4.5 表格列（`fields`，旧③:252-271）与格式化

| key | 列名 | 格式化/特殊渲染 | 打勾 |
|---|---|---|---|
| `upCateName` | 所属类别名称 | 原样 | [x] |
| `cateName` | 类别名称 | 原样 | [x] |
| `ownerName` | 姓名 | 原样 | [x] |
| `idCard` | 身份证号 | 原样 | [x] |
| `constructorOrg` | 所属部门 | 原样 | [x] |
| `catePrice` | 标准金额（年） | 原样 | [x] |
| `payMode` | 计费周期 | `===0`月/`===1`年/`===2`三年/`===3`五年（**严格等于数字**，后端须返回数值，旧③:132-137） | [x] |
| `isCompany` | 是否为公司标准 | `===0`是/`===1`否（旧③:139-142） | [x] |
| `companyStandard` | 公司标准 | `toPercent`：`(Number(x*100)).toFixed(1)+'%'`；`isCompany===0` 红色/`===1` 灰色（旧③:144-147,366,394-398） | [x] |
| `addItems` | 是否增项 | `===0`是/`===1`否（旧③:149-152） | [x] |
| `addItemsStandard` | 增项标准 | `toPercent` + `addItems===0` 红/`===1` 灰（旧③:154-157,367） | [x] |
| `amount` | 参考金额 | 原样 | [x] |
| `realAmount` | 实际金额 | 原样 | [x] |
| `payRemark` | 计费说明 | 原样 | [x] |
| `dateStart` / `dateEnd` | 计费起始/结束时间 | `util.format(x,'yyyy-MM-dd')`（字符串入参，空值得 `undefined`）（旧③:369-370） | [x]（formatCostDate 容错增强，D17，g4·G-10，见九-#15） |
| `applyManName` | 流程发起人 | 原样 | [x] |
| `finishTime` | 审批时间 | 原样 | [x] |

分页与跳页同 5.2 节模式（`isGoOk` 对 `licenceAccountPage.pages`；`goToCurrPage` 读取的 `this.toPage` 与输入框变量一致，无旧④的错绑问题）（旧③:163-180,298-301,320-343）。**收口勘正**：原汇编称本页跳页无缺陷有误——实测旧③:320-323 `goToCurrPage` 赋值 `pageNo` 后调用的是未定义的 `this.getPageInfo()`（本组件 methods 仅有 `loadData`，旧③:346），点击「跳转」即抛 TypeError、跳页实际失效；新仓由 `OaTable` 内置 `el-pagination` jumper 正常跳页（`useConstructorLicenceCost.ts:278-282`），纯前端缺陷按 `D17` 不复刻，登记于 10.6 #85。[x]（D17 修复，见九-#15）

#### 5.4.6 按钮权限码

**无权限码**：「导出费用明细」按钮恒显示、`outputAccount` 无 `checkCurrActionAuthed` 校验（旧③:124-126,385-392，见候选旧问题 G-07）。 [x]（保真，g4·G-07，见九-#18）

### 5.5 履约出场费用统计（`/stat/PerformanceOfContract`）

对照旧④（接口全部为页面内 `this.httpCall` 直调）

#### 5.5.1 筛选字段

| 字段 | 控件 | 选项来源 | 默认值 | 旧源码位置 | 打勾 |
|---|---|---|---|---|---|
| `applyManName` 申请人 | 文本，回车查询 | — | `''` | 旧④:8-12 | [x] |
| `orgName` 申请人所在部门 | 文本 | — | `''` | 旧④:14-18 | [x] |
| `projectName` 项目名称 | 文本 | — | `''` | 旧④:20-24 | [x] |
| `cause` 事由 | 下拉 | 常量：`''`请选择/`'0'`约谈法定代表人/`'1'`配合项目部履约检查/`'2'`项目开销户及办理分公司 | `''` | 旧④:28-38 | [x] |
| `dateMod` 时间段 | 下拉 | 同旧③：`''`/`365`/字典 `dateMod`（`GET /sm/dict/getDictValByKeyCode?keyCode=dateMod`） | `''` | 旧④:44-52,259-261 | [x] |
| `someYear` 统计年份（`dateMod == 365` 时显示） | 下拉 | `[今年 … 今年-19]` 20 个数字 | `''`；切 365 时置 **2022（硬编码）** | 旧④:53-59,262-265,348-360 | [x] |
| `startTime` 申请时间（`!dateMod` 时显示） | `<vue-datepicker-local>`——**未注册，实际未渲染** | — | `''` | 旧④:60-65 | [x]（LI-118①/LI-024：el-date-picker；未选仍提交空串、选中提交 yyyy-MM-dd，见九-#6） |
| `endTime` 至（同上） | 同上 | — | `''` | 旧④:66-71 | [x]（LI-118①/LI-024：el-date-picker；未选仍提交空串、选中提交 yyyy-MM-dd，见九-#6） |

「查询」`onSearch` 不回第 1 页；「重置」恢复 `paramData` 重查（旧④:72-75,337-344）。 [x]（`usePerformanceOfContract.ts:171-182`）

#### 5.5.2 param 对象完整字段（`paramData`，旧④:147-157）

`pageNo:1`、`pageSize:10`、`applyManName:''`、`orgName:''`、`projectName:''`、`dateMod:''`、`startTime:''`、`endTime:''`、`someYear:''`。**注意两点**：① 筛选控件另有 `param.cause`（事由，旧④:35），但 `paramData` **未声明该键**，由 `v-model` 动态添加（见候选旧问题 G-11），选择后随 body 一并提交；② 无 `entId`/`wfCode`（与旧③不同）。 [x]（`usePerformanceOfContract.ts:88-106`；cause 动态键仅 `!== undefined` 才附加）

#### 5.5.3 接口调用

| 用途 | URL·方法·参数 | 响应取值 | 打勾 |
|---|---|---|---|
| 主分页 | `POST /rpt/performanceOfContract/pageInfo`，JSON body=param 全字段 | `res.data` → `dataPage`；`res.data.list` → `dataList`（旧④:277-284） | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 费用明细弹窗 | `POST /rpt/performanceOfContract/detailPageInfo`，JSON body=`{wfInstId}`（仅此一键） | `res.data` **直接为数组** → `detailList`，随后开弹窗（旧④:305-317） | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 附件弹窗 | `GET /rpt/performanceOfContract/getAttaches`，query=`{wfInstId}` | `res.data` 直接为数组 → `attaches`（旧④:319-326） | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 附件预览/下载 | `util.previewFile(fileId)` / `util.downLoadFile(fileId)`（见 5.1 公共事实） | —（旧④:329-335） | [x]（复用 @/api/file；预览 URL 含 token 与旧一致、非导出，见九-#20） |
| 导出 | **本页无导出** | — | [x] |

#### 5.5.4 图表

**无图表**。 [x]

#### 5.5.5 表格列与弹窗

主表 `fields`（旧④:202-212）：`applyManName` 申请人、`orgName` 申请人所在部门、`createTime` 申请时间（原样）、`projectName` 履约项目、`causeName` 履约事由（后端返显）、`users` 出场人、`totalCost` 总费用、`detail` 费用明细（行按钮「查看费用明细」→ `showDetail(wfInstId)`，旧④:82-84）、`attach` 附件（行按钮「查看附件」→ `showAttach(wfInstId)`，旧④:85-87）。 [x]（`StatPerformanceOfContractView.vue:163-188`）

明细弹窗 `detailFields`（旧④:213-225）：`name` 出场人姓名、`standard` 费用标准、`airFee` 机票费用、`trainFee` 火车票费用、`taxiFee` 打车费用、`hotelFee` 住宿费用、`mealFee` 餐费、`oilFee` 油费、`otherFee` 其他费用、`subtotal` 小计、`remark` 备注——均为原样展示、无格式化。 [x]（`PerformanceOfContractDetailDialog.vue:31-41` 共 11 列）

附件弹窗（旧④:121-137）：文件名点击与「预览」均调 `onPreview(fileId)`、「下载」调 `onDownload(fileId)`；文件类型徽标被注释，仅显示 `fileName` 文本。 [x]（`PerformanceOfContractAttachDialog.vue:34-59`；预览/下载见九-#20）

分页：跳页输入框绑定 `dataToPage`（旧④:96），但 `goToCurrPage` 读 `this.toPage`（未声明）→ `Number(undefined)=NaN`（旧④:292-295，候选旧问题 G-02）；`changeCurrPage` 内也误清 `this.toPage`（旧④:288）。 [x]（NaN 缺陷按 D17 修复，页码归一，见九-#15）

#### 5.5.6 按钮权限码

**无权限码**（查看明细/附件/无导出按钮均无校验）。 [x]

### 5.6 两页孪生差异速查（旧① vs 旧②）

| 维度 | 旧① `/stat/rollback` | 旧② `/stat/timeout` | 打勾 |
|---|---|---|---|
| 列表接口 | `GET /rpt/proc/pageProcBack` | `GET /rpt/proc/pageProcOvertime` | [x] |
| 导出 `fromFlag` | `5` | `6` | [x] |
| 其余（筛选/param/列/分页/权限码/行跳转） | 完全一致 | 完全一致 | [x] |

### 5.7 stat / achieve 全部路由记录核对（额外任务①）

#### 5.7.1 `src/router/stat/index.js`（26-179 行，根 `/stat` redirect `/stat/index`，label「统计分析」，`breadlink:false`，子路由 19 条——分节原文误计 18 条，实列 19 行含 index 入口页，汇编时勘正）

| path | name | label | 行号 | 备注 | 打勾 |
|---|---|---|---|---|---|
| `index` | `statindex` | 统计 | 39-46 | 入口卡片页（见 5.8） | [x] |
| `projectsealuse` | `statprojectSealUse` | 项目章使用统计 | 47-52 | | [x] |
| `sealuse` | `statsealUse` | 公章使用统计 | 53-59 | | [x] |
| `attenallege` | `statAttenAllege` | 考勤异常统计 | 60-66 | | [x] |
| `holiday` | `statHoliday` | 休假统计 | 67-73 | | [x] |
| `overtime` | `statOvertime` | 加班统计 | 74-81 | | [x] |
| `out` | `statOut` | 外出统计 | 82-89 | | [x] |
| `bid` | `statBid` | 投标项目统计 | 90-97 | | [x] |
| `bidresult` | `statBidResult` | 中标项目统计 | 98-103 | | [x] |
| `depositpay` | `statDepositPay` | 保证金支付统计 | 104-111 | | [x] |
| `depositback` | `statDepositBack` | 保证金返还统计 | 112-118 | | [x] |
| `licenceback` | `statLicenceBack` | 证照返还统计 | 119-125 | | [x] |
| `trip` | `statTrip` | 出差统计 | 126-132 | | [x] |
| `bidpay` | `statBidPay` | 工程款支付统计 | 133-139 | | [x] |
| `rollback` | `statRollback` | 流程回退统计 | 140-146 | 本组 | [x] |
| `timeout` | `statTimeout` | 流程超时统计 | 147-153 | 本组 | [x] |
| `administrative` | `Administrative` | 入退宿统计 | 154-161 | **name 大写开头、path 小写** | [x] |
| `ConstructorLicenceCost` | `ConstructorLicenceCost` | 建造师证照费用统计 | 162-169 | 本组；**path/name 均大写驼峰** | [x] |
| `PerformanceOfContract` | `PerformanceOfContract` | 履约出场费用统计 | 170-177 | 本组；**path/name 均大写驼峰** | [x] |

大小写差异结论：除 `ConstructorLicenceCost`、`PerformanceOfContract` 两条 path 为大写驼峰外，其余 path 全小写；name 命名不统一（`statindex` 全小写、`statprojectSealUse` 小驼峰、`Administrative`/`ConstructorLicenceCost`/`PerformanceOfContract` 大驼峰）。新仓按任务卡 §3 为后两者补小写别名路由。 [x]

#### 5.7.2 `src/router/achieve/index.js`（3-24 行，根 `/achieve` redirect `/achieve/index`，label「绩效管理」，`breadlink:false`）

| path | name | label | 行号 | 打勾 |
|---|---|---|---|---|
| `index` | `achieveindex` | 绩效 | 14-21 | [x] |

仅 2 条路由（根 + index），无其他子页。 [x]

### 5.8 入口页内容要点（额外任务②）

#### 5.8.1 `views/stat/Index.vue`（52 行，name `stat`）

- 单张 120×120 卡片：图标 `/static/img/favicon.png` + 文案「公章使用统计」，点击 `jumpRpt('sealuse')` → `$router.push('/stat/sealuse')`（`views/stat/Index.vue:5-8,22-26`）。
- **仅此一张卡片**，无其他报表入口、无占位文案；卡片样式为内联 SCSS 白底方块（`views/stat/Index.vue:30-51`）。
- 新仓入口页应至少保留该跳转（其余报表入口按任务卡/主控口径由菜单直达）。 [x]（5.8.1 三条：`StatIndexView.vue:17-19,26-29` 已保留单卡片与跳转）

#### 5.8.2 `views/achieve/Index.vue`（18 行，name `achieve`）

- 纯静态占位：`<div class="col-md-6">我是achieve页面</div>`，无任何交互、接口与跳转（`views/achieve/Index.vue:4-6`）。
- 任务卡 §3 第 22 行：新仓保留占位并提供前往 `/performance` 快捷入口。 [x]（5.8.2 两条：`AchieveIndexView.vue:14-16,22-23`）

### 5.9 `ignoreAuthPage` 白名单核对结论（额外任务①）

- 匹配逻辑：`isIgnoreAuthPage` = 路由 path 小写化后 `includes` 白名单条目（子串包含，`interceptor/index.js:36-45`）。
- 白名单共 46 条（`Constant.js:44-51`），全部为 `/dashboard`、`/system/*`、`/personal/*`、`/car/*`、`/flow/*`、`/info/*`、`/bid/*`、`project/detail`、`info/index`、`/filedown/index` 等前缀。
- **实测（node 脚本逐一比对 46 条白名单 × 22 条 `/stat/*`+`/achieve/*` 路由，双向小写子串匹配）：零命中**。即 `/stat`、`/stat/index`、`/stat/rollback`、`/stat/timeout`、`/stat/ConstructorLicenceCost`、`/stat/PerformanceOfContract`、`/achieve`、`/achieve/index` 及其余 stat 子路由**均不享受免授权**，仍须通过 `checkCurrPageAuthed` 的 `authMenuList` 菜单权限校验（`interceptor/index.js:48-69`）——新仓**不**为这些路由标 `skipMenuAuth`。 [x]（5.9 三条：新仓全部不标 `skipMenuAuth`，`statRoutes.spec.ts:106`）

---

## 六、接口契约零改动核验清单

> 汇总四组 contracts，逐条列 action/URL/方法/参数/响应取值路径，共 **64 条**（含 15 条旧 `window.open` 导出契约，新仓统一改 Blob 鉴权下载；死映射 4 处标注「新仓不承接」——表内专行 #5、#45，trip/bidPay 两处见 #63「使用页」备注）。简称与第二～五节各组组头一致（`旧①` 等、`store`=`store/modules/stat/index.js`、`dict`=`store/modules/system/dict/index.js`、`flow`=`store/modules/flow/index.js`、`fmCate`=`store/modules/flow/form/fm_config/fm_cate/index.js`、`licence`=`store/modules/licenceManage/index.js`；g2/g3 各页以页面目录名引用）。

| # | 组 | action（旧 vuex）/调用方 | URL | 方法 | 参数 | 响应取值路径 | 使用页 | 依据 | 打勾 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | g1 | `pageSealUse` | `/rpt/sealUse/pageSealUse` | POST | 整个 param（deepCopy 后 `startTime/endTime` 转 `yyyy-MM-dd` 字符串、空值丢键；含 `wfCode:'projectSealUse'/'sealUse'`） | `res.data` = 分页对象（`list/total/pages/pageNum`），`pageNo` 回写 `res.data.pageNum` | /stat/projectsealuse、/stat/sealuse | `store:17-21`；`旧①:321-323`、`旧②:279,321` | [x] |
| 2 | g1 | `sealStatTrend` | `/rpt/sealUse/statTrend` | POST | 同 param | `res.data` = 数组 `[{xAxis, yAxis}]` | 同上两页 | `store:31-35`；`旧①:325-332` | [x] |
| 3 | g1 | `sealStatTimes` | `/rpt/sealUse/statTimes` | POST | param 且 `statType=1`（部门）/`=2`（公章）各调一次 | `res.data.list`，取 `orgName/times`（=1）或 `sealName/times`（=2） | 同上两页 | `store:24-28`；`旧①:334-348` | [x] |
| 4 | g1 | `pageLicenceBack` | `/rpt/licenceBack/pageLicenceBack` | POST | 整个 param（格式化起止；`cateId` 动态键） | **`res.data.pageInfo`** 为分页对象；`sum=res.data`（汇总展示被注释） | /stat/licenceback | `store:172-176`；`旧③:381-384` | [x] |
| 5 | g1 | `licenceBackTrend` | `/rpt/licenceBack/statTrend` | POST | **死映射**：页面映射 action 但调用整段被注释，新仓不承接 | — | /stat/licenceback | `store:179-183`；`旧③:322,412-420` | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |
| 6 | g1 | （页面直调 httpCall） | `/stay/rpt/pageStay` | POST | `staffContractParam` 整体（含冗余 `remark:''`） | `res.data` = 分页对象（`list/total/pages`） | /stat/administrative | `旧④:432-450` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 7 | g1 | （页面直调） | `/stay/rpt/save` | POST | `staffContractInfo` 表单展平（`stayDate` 毫秒时间戳；`seqId` 空） | 成功 toast 后 `getDetail()` 刷新 | /stat/administrative | `旧④:384-399` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 8 | g1 | （页面直调） | `/stay/rpt/update` | POST | 同 #7（`seqId` 非空） | toast「修改员工合同信息成功！」 | /stat/administrative | `旧④:385-391` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 9 | g1 | （页面直调） | `/stay/rpt/deleteStayRpt` | GET | query `seqId` | confirm 后调用，toast「删除成功！」 | /stat/administrative | `旧④:463-472` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 10 | g1 | （导出，旧 `window.open`） | `/rpt/sealUse/export` | GET（URL 直开） | `?token=` + 全 param 逐键拼接（含 `wfCode`、空值键、Date 本地化串）；LI-118② 改 Blob 鉴权，参数集不变 | 浏览器下载 | /stat/projectsealuse、/stat/sealuse | `旧①:377-387`；`旧②:383` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 11 | g1 | （导出） | `/rpt/licenceBack/export` | GET（URL 直开） | `?token=` + 全 param（含动态 `cateId`） | 浏览器下载 | /stat/licenceback | `旧③:452-460` | [x]（LI-118②：Blob 鉴权下载；cateName 差异见九-#7/#14） |
| 12 | g2 | `pageAttenAllege` | `/rpt/attenAllege/page` | POST | 格式化后的 param 全量对象（空串字段原样上送） | `res.data` = 分页（`list/total/pages/pageNum`），回写 `pageNo` | /stat/attenallege | `store:40-44`；`attenAllege:299-302` | [x] |
| 13 | g2 | `attenAllegeStatTrend` | `/rpt/attenAllege/statTrend` | POST | 同 param | `res.data[]` `{xAxis, yAxis}` | /stat/attenallege | `store:54-58`；`attenAllege:304-309` | [x] |
| 14 | g2 | `attenAllegeStatTimes` | `/rpt/attenAllege/statTimes` | POST | 同 param | `res.data[]` `{orgName, times}` | /stat/attenallege | `store:47-51`；`attenAllege:311-317` | [x] |
| 15 | g2 | `pageHoliday` | `/rpt/holiday/page` | POST | param（含 `statType:1`） | `res.data` 分页，回写 `pageNo` | /stat/holiday | `store:77-81`；`holiday:310-313` | [x] |
| 16 | g2 | `holidayTrend` | `/rpt/holiday/statTrend` | POST | 同 param | `res.data[]` `{xAxis, yAxisTimes, yAxisTotalDays}` | /stat/holiday | `store:84-88`；`holiday:315-323` | [x] |
| 17 | g2 | `holidayStat` | `/rpt/holiday/statHoliday` | POST | 同 param | `res.data[]` `{holidayTypeName, times, totalDays}` | /stat/holiday | `store:91-95`；`holiday:325-333` | [x] |
| 18 | g2 | `pageOvertime` | `/rpt/overtime/pageDetail` | GET（query） | param 转 query string（空值 `undefined` 不上送） | `res.data` 分页（`list/total/pages/pageNum`） | /stat/overtime | `store:203-207`；`workOvertime:299-302` | [x] |
| 19 | g2 | `overtimeStat` | `/rpt/overtime/pageStat` | GET（query） | 同 #18 | **`res.data.list`** `{applyManName, orgName, times, totalHours}` | /stat/overtime | `store:209-213`；`workOvertime:303-311` | [x] |
| 20 | g2 | `pageOut` | `/rpt/busiOut/page` | GET（query） | 同 #18 | `res.data` 分页，回写 `pageNo` | /stat/out | `store:215-219`；`out:271-273` | [x] |
| 21 | g2 | `outStat` | `/rpt/busiOut/stat` | GET（query） | 同 #18 | **`res.data.list`** `{applyManName, orgName, times, sumTotalHours}` | /stat/out | `store:220-224`；`out:274-278` | [x] |
| 22 | g2 | `pageTrip` | `/rpt/trip/page` | POST | 格式化 param | **`res.data.pageInfo.{list,total,pageNum}` + `res.data.sumTotalDays`** | /stat/trip | `store:188-192`；`trip:258-276` | [x] |
| 23 | g2 | （导出） | `/rpt/attenAllege/export` | GET（URL 直开） | `?token=` + 原始 `this.param` 逐键拼接（Date 未格式化，见候选 g2·⑰） | 浏览器下载 | /stat/attenallege | `attenAllege:346-355` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 24 | g2 | （导出） | `/rpt/holiday/export` | 同上 | 同 #23 | 浏览器下载 | /stat/holiday | `holiday:360-370` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 25 | g2 | （导出） | `/rpt/overtime/exportDetail` | 同上 | 同 #23（`type==0` 分支） | 浏览器下载 | /stat/overtime | `workOvertime:338-352` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 26 | g2 | （导出） | `/rpt/overtime/exportStat` | 同上 | 同 #23（`type==1` 分支） | 浏览器下载 | /stat/overtime | `workOvertime:338-352` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 27 | g2 | （导出） | `/rpt/busiOut/export` | 同上 | 同 #23 | 浏览器下载 | /stat/out | `out:302-312` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 28 | g2 | （导出） | `/rpt/trip/export` | 同上 | 同 #23 | 浏览器下载 | /stat/trip | `trip:299-309` | [x]（LI-118②：Blob 鉴权下载；日期值形态见九-#7/#10） |
| 29 | g3 | `bidPage` | `/busi/bid/page` | POST | deepCopy(param) + 日期转 `yyyy-MM-dd`（空丢键）；含 `statType:1`（明细走 bid 业务 store，非 /rpt） | `res.data` = `PageInfo{list,total,pages,pageNum}` | /stat/bid | `store/modules/bid:16-18`；`bid:367-388` | [x] |
| 30 | g3 | `bidTrend` | `/rpt/bid/statTrend` | POST | **`this.param` 原样**（Date→ISO；`statType` 一并提交） | `res.data[]` `{xAxis, yAxisNum, yAxisCost}` | /stat/bid | `store/stat:62-66`；`bid:389-417` | [x] |
| 31 | g3 | `bidStat` | `/rpt/bid/statBid` | POST | `this.param` 原样 | `res.data[]` `{projectCateName, tenderMethodName, provinceName, cityName, num}` | /stat/bid | `store/stat:68-72`；`bid:418-448` | [x] |
| 32 | g3 | `pageBidResult` | `/rpt/bidResult/page` | POST | param（含 `statType:2`；`minPrice/maxPrice` 动态键；日期格式化） | **`res.data.pageInfo`** 分页 + `res.data.sumBidPrice` 中标金额合计 | /stat/bidresult | `store/stat:100-104`；`bidResult:402-421` | [x] |
| 33 | g3 | `bidResultTrend` | `/rpt/bidResult/statTrend` | POST | `this.param` 原样（Date→ISO） | `res.data[]` `{xAxis, yAxisNum, yAxisBidPrice}` | /stat/bidresult | `store/stat:107-111`；`bidResult:434-461` | [x] |
| 34 | g3 | `bidResultStat` | `/rpt/bidResult/statBidResult` | POST | `this.param` 原样 | `res.data[]` `{bidOpenManName, num, bidPrice}` | /stat/bidresult | `store/stat:114-118`；`bidResult:420-427` | [x] |
| 35 | g3 | `pageDepositPay` | `/rpt/depositPay/page` | POST | param（含 `statType:1`；日期格式化） | `res.data` = `PageInfo`，回写 `pageNo` | /stat/depositpay | `store/stat:122-126`；`depositPay:317-336` | [x] |
| 36 | g3 | `depositPayTrend` | `/rpt/depositPay/statTrend` | POST | `this.param` 原样 | `res.data[]` `{xAxis, yAxisTimes, yAxisDeposit, yAxisTransferAmount, yAxisBidAmount}` | /stat/depositpay | `store/stat:129-133`；`depositPay:338-374` | [x] |
| 37 | g3 | `depositPayStat` | `/rpt/depositPay/statDepositPay` | POST | `this.param` 原样 | `res.data[]` `{depositTypeName, times, deposit, transferAmount, bidAmount}` | /stat/depositpay | `store/stat:136-140`；`depositPay:375-407` | [x] |
| 38 | g3 | `pageDepositBack` | `/rpt/depositBack/page` | POST | 同 #35 | `res.data` = `PageInfo` | /stat/depositback | `store/stat:145-149`；`depositBack:315-335` | [x] |
| 39 | g3 | `depositBackTrend` | `/rpt/depositBack/statTrend` | POST | `this.param` 原样 | `res.data[]` `{xAxis, yAxisTimes, yAxisBackAmount}` | /stat/depositback | `store/stat:152-156`；`depositBack:336-364` | [x] |
| 40 | g3 | `depositBackStat` | `/rpt/depositBack/statDepositBack` | POST | `this.param` 原样 | `res.data[]` `{depositTypeName, times, backAmount}` | /stat/depositback | `store/stat:159-163`；`depositBack:365-392` | [x] |
| 41 | g3 | `pageBidPay` | `/rpt/bidPay/page` | POST | param（**无 `statType`**；日期格式化） | `res.data` = `PageInfo`，回写 `pageNo` | /stat/bidpay | `store/stat:196-200`；`bidPay:249-265` | [x] |
| 42 | g3 | （页面直调 httpCall） | `sys/area/listProvince` | GET | 无参（URL 无前导斜杠，等价 `/oa/sys/area/listProvince`） | `res.data[]` `{areaId, areaName}` | /stat/bid | `bid:449-453` | [x]（收敛 @/api/system/entConfig，路径加前导斜杠等价，见九-#25） |
| 43 | g3 | （页面直调） | `sys/area/listSubArea` | GET | query `upAreaId=<省 areaId>` | `res.data[]` `{areaId, areaName}` | /stat/bid | `bid:454-461` | [x]（同 #42，见九-#25） |
| 44 | g3 | `listBidProc` | `/busi/bid/listBidProc` | GET | query `bidId`（RelaProc 弹窗内，bidId>0 才发起） | `res.data` 流程数组（列与行跳转见 4.1 速览） | /stat/bid、/stat/bidresult、/stat/depositpay、/stat/depositback（licenceback 挂载但为死代码，见 g1·G-06） | `flow:83-85`；`RelaProc.vue:101-117` | [x] |
| 45 | g3 | `listBusiDepartStaff` | `/staff/base/listBusiDepartStaff` | GET | **死映射**：唯一调用被注释，新仓不承接 | — | /stat/bidresult | `store/stat:165-169`；`bidResult:348-350,363` | [x]（死映射/死代码不承接，LI-118③ 口径/D17，见九-#9） |
| 46 | g3 | （导出） | `/rpt/bid/export` | GET（URL 直开） | `?token=` + param（**本页导出前 `formatTime` 且写回污染 param**，见 g3·bid-3/5） | 浏览器下载 | /stat/bid | `bid:497-512` | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 47 | g3 | （导出） | `/rpt/bidResult/export` | 同上 | `?token=` + 原始 `this.param`（Date.toString 形态） | 浏览器下载 | /stat/bidresult | `bidResult:491-499` | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 48 | g3 | （导出） | `/rpt/depositPay/export` | 同上 | 同 #47 | 浏览器下载 | /stat/depositpay | `depositPay:436-445` | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 49 | g3 | （导出） | `/rpt/depositBack/export` | 同上 | 同 #47 | 浏览器下载 | /stat/depositback | `depositBack:421-430` | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 50 | g3 | （导出） | `/rpt/bidPay/export` | 同上 | 同 #47 | 浏览器下载 | /stat/bidpay | `bidPay:288-297` | [x]（LI-118②：Blob 鉴权下载；日期对齐 yyyy-MM-dd、空值键不上送、键序差异见九-#7/#11/#12） |
| 51 | g4 | `pageProcBack` | `/rpt/proc/pageProcBack` | GET（query） | param 全字段 query（`isH:null` 时键不出现；空串键保留 `key=`） | `res.data` → `flowPage`（`list/total/pages`） | /stat/rollback | `store/stat:227-231`；`旧①:391,453` | [x] |
| 52 | g4 | `pageProcOvertime` | `/rpt/proc/pageProcOvertime` | GET（query） | 同 #51 | 同 #51 | /stat/timeout | `store/stat:232-236`；`旧②:392,454` | [x] |
| 53 | g4 | `getCateLists` | `/wf/cate/list` | GET | 无参 | action 内取 `res.data`，页面直接得数组 | /stat/rollback、/stat/timeout | `fmCate:71-76`；`旧①:392,398-402` | [x] |
| 54 | g4 | `getWfList` | `/wf/list` | GET | query `{state:1}`（初始化）或 `{state:1,deleteMark:0,wfCateId}`（联动） | `res.data` → `wfList` | /stat/rollback、/stat/timeout | `flow:15-17`；`旧①:393,401-404,520-522` | [x] |
| 55 | g4 | （导出） | `/process/inst/exportProc` | GET（URL 直开） | 固定键序 `fromFlag=5/6&beginDate&endDate&wfCateId&wfId&createTimeType&isH&wfTitle&token=`（值未 URL 编码） | 浏览器下载 | /stat/rollback（`fromFlag=5`）、/stat/timeout（`fromFlag=6`） | `旧①:412-442`；`旧②:419` | [x]（LI-118②：Blob 鉴权下载；isH 为 null 时键不上送，见九-#7/#13） |
| 56 | g4 | （页面直调 httpCall） | `/rpt/constructorLicenceCost/countCost` | POST | param 全字段（`entId:'1'`、`wfCode:'constructorLicenceCost'`） | `res.data.{numPeople, numLicence, numCate, numCost}` | /stat/ConstructorLicenceCost | `旧③:110-123,350-356` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 57 | g4 | （页面直调） | `/rpt/constructorLicenceCost/pageCost` | POST | 同 #56（与 countCost 并发同参双发） | `res.data` → `licenceAccountPage`；`res.data.list` → `licenceAccount` | /stat/ConstructorLicenceCost | `旧③:358-374` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 58 | g4 | （导出） | `/rpt/constructorLicenceCost/downCost` | GET（URL 直开） | `?token=` + `util.obj2String(param)`（token 在 query 首位） | 浏览器下载 | /stat/ConstructorLicenceCost | `旧③:385-392` | [x]（LI-118②：Blob 鉴权下载，见九-#7） |
| 59 | g4 | （页面直调） | `/rpt/performanceOfContract/pageInfo` | POST | param 全字段（`cause` 动态键：未选过则整个键不存在） | `res.data` → `dataPage`；`res.data.list` → `dataList` | /stat/PerformanceOfContract | `旧④:277-284` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 60 | g4 | （页面直调） | `/rpt/performanceOfContract/detailPageInfo` | POST | JSON body `{wfInstId}`（仅此一键） | `res.data` 直接为数组 | /stat/PerformanceOfContract | `旧④:305-317` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 61 | g4 | （页面直调） | `/rpt/performanceOfContract/getAttaches` | GET | query `{wfInstId}` | `res.data` 直接为数组 | /stat/PerformanceOfContract | `旧④:319-326` | [x]（旧页面直调，收敛 src/api/stat，见九-#25） |
| 62 | 公共 | `getSmDictValByKeyCode` | `/sm/dict/getDictValByKeyCode` | GET | query `keyCode=dateMod` | `res.data` = 字典值数组（`keyValue`/`valueName`） | 15 个含 `dateMod` 筛选页（g1×3、g2×5、g3×5、g4×2） | `dict:110-115`（各页调用处见第二～五节） | [x] |
| 63 | 公共 | `getDictValByKeyCode` | `/custom/dict/getDictValByKeyCode` | GET | query `keyCode=sealDesc`（g1 两页）/ `keyCode=projectCate`、`tenderMethod`（/stat/bid） | `res.data` = 字典值数组（空兜底 `[]`） | /stat/projectsealuse、/stat/sealuse、/stat/bid（trip、bidpay 为死映射，见 g2·⑮、g3·bidPay-4） | `dict:192-198`；`旧①:268-270`；`bid:319-325` | [x] |
| 64 | 公共 | `getLicenceCateTree` | `/licence/cate/cateTree` | GET | `{ licenceType: null }` | action `resolve(res.data)`，页面取根 `subCates` 递归转换 | /stat/licenceback | `licence:23-27`；`旧③:333-337` | [x]（新仓无参调用，请求与旧一致，见九-#24） |

**死映射 4 处（新仓不承接，关联 LI-118③ 与第七节③）**：`licenceBackTrend`（`旧③:322,412-420`）、trip 页误映射的 `sealStatTimes`/`sealStatTrend`/`getDictValByKeyCode`（`trip/Index.vue:236-239`，即 g2·⑮）、`listBusiDepartStaff`（`bidResult:348-350,363`）、bidPay 页死映射 `getDictValByKeyCode`（`bidPay/Index.vue:230-231`）。 [x]（新仓零定义零调用，见第七节③）

**原样保留的旧传参特征**：

- POST 明细接口日期为 `yyyy-MM-dd` 字符串、空值因 `undefined` 被 JSON 丢键（`util.formatTime`，`utils/util.js:143-166`）；g3 五页的走势/统计接口则把 `this.param` 原样提交（Date→ISO 字符串），与明细形态不一致——按旧保真（g3·bid-4 等）。 [x]（`bidStatReportPure.ts:298-328`）
- rollback/timeout 走 GET query：`isH:null` 时键不出现（axios 0.17.1 `buildURL` 跳过 null），空串键保留 `key=`（g4 公共事实）。新仓列表请求同此（`useProcessRollbackStat.ts:213`）；导出侧旧拼接会出现字面量 `isH=null`、新仓键不上送，后端等价，见九-#13。 [x]
- 导出 15 条端点旧均 `window.open` + `?token=` 明文（LI-118②）：新仓统一 `downloadAndSaveBlob` 带鉴权头 Blob 下载（`src/core/http/transfer.ts:200`），URL 不再出现 token。**收口勘正**（原记「参数键集与拼接顺序逐键一致」不完全准确，以实现为准）：① g1（#10、#11）、g2（#23-#28）、g4（#55、#58）键集与键序均与旧拼接一致（例外仅两处：g2 三页 `orgName` 动态键为空串时不携带，见九-#18；#55 的 `isH` 为 null 时该键不上送，见九-#13）；② g3 五条（#46-#50）键集一致但四件套位于对象末尾（旧在开头），且空值日期键、`undefined` 动态键不上送（旧为空串键或 `undefined` 字面量）——后端判空等价，详见九-#11、#12。 [x]
- 响应取值路径三类形态并存：`res.data` 直取分页（多数页）、`res.data.pageInfo`（`pageLicenceBack`/`pageBidResult`/`pageTrip`）、`res.data.list`（`overtimeStat`/`outStat`）——实现时逐页对齐，勿统一。 [x]（`useLicenceBackStat.ts:196`、`useBidResultStatView.ts:98`、`StatTripView.vue:56-57`，加班/外出统计取 `.list`）
- overtime/out 两页明细走 GET query（其余明细页为 POST）；administrative、constructorLicenceCost、PerformanceOfContract、bid 省市两组为页面直调 `httpCall`，新仓一律收敛 `src/api/stat/`（D18 零直调 axios）。 [x]（`attendance.ts:274-287,320-331`）
- 汇总/合计：`pageBidResult` 附带 `res.data.sumBidPrice`（中标金额合计栏）、`pageTrip` 附带 `res.data.sumTotalDays`（出差累计天数栏）。 [x]（`useBidResultStatView.ts:102`、`StatTripView.vue:60-67`）

**权限码清单（汇总）**：`rpt:sealUse:export`（projectsealuse+sealuse 两页共用，见 g1·G-19）、`rpt:licenceBack:export`、`rpt:attenAllege:export`、`rpt:holiday:export`、`rpt:overtime:exportDetail`（exportStat 无独立权限码，见 g2·⑩）、`rpt:busiOut:export`、`rpt:trip:export`、`rpt:bid:export`、`rpt:bidResult:export`、`rpt:depositPay:export`、`rpt:depositBack:export`、`rpt:bidPay:export`、`process:inst:exportProc`（rollback/timeout 共用，按钮显隐 + onOutput 双重校验）；administrative、constructorLicenceCost、PerformanceOfContract 三页无任何权限码（见 g1·G-17、g4·G-07）。 [x]（13 个权限码与实现逐一一致，grep `hasPermission(` 实测）

---

## 七、LI-118 ①②③④ 落实对照

> 收口阶段填写。新仓 `文件:行` 相对 `D:\hf-project\oa-worktrees\oa-web-T-0036\`，旧仓 `文件:行` 相对 `D:\hf-project\oa\frontend\src\views\stat\`（另注者除外）。裁定原文见 `docs/legacy-issues.md:158`（LI-118）、`:64`（LI-024）。

| 项 | 任务卡 §5 要求（摘要） | 核对依据锚点（本表 survey 实测） | 落实情况（新 文件:行 ／ 旧 文件:行 ／ 结论） | 打勾 |
|---|---|---|---|---|
| ① 日期控件 | `administrative`、`constructorLicenceCost`、`PerformanceOfContract` 旧用未注册 `<vue-datepicker-local>`（LI-024/LI-118①），统一替换 `<el-date-picker>`，提交参数格式与旧页实际生效行为一致 | 未注册实证：旧④:106,320-322（g1·G-10）、旧③:91,97 与 旧④:63,69（g4·G-03；components 无注册：旧③:185-188、旧④:142-145）；旧实际生效行为：旧③④ 起止恒空串提交；旧①②③与 g2 五页组件已注册可用、提交前 `formatTime` 转 `yyyy-MM-dd` 字符串（空值丢键）；旧④ `stayDate` 转毫秒时间戳 | **新**：`src/modules/stat/components/AdministrativeStayDialog.vue:139-146`（el-date-picker）+ `src/modules/stat/composables/useAdministrativeStay.ts:145-154`（`toStayDateTimestamp` 转毫秒时间戳、空值空串）；`src/modules/stat/views/StatConstructorLicenceCostView.vue:149-166` + `composables/useConstructorLicenceCost.ts:124-125`；`views/StatPerformanceOfContractView.vue:123-140` + `composables/usePerformanceOfContract.ts:100-101`（两页未选提交空串、选中提交 `yyyy-MM-dd`）。**旧**：`administrative/index.vue:106`（模板使用）、`:320-322`（components 仅注册 `StaffGrid`）；`constructorLicenceCost/index.vue:91,97`（script 导入段 `:185-188` 无该组件）；`PerformanceOfContract/Index.vue:63,69`（导入段 `:142-145` 无该组件）。单测：`tests/unit/modules/stat/g1-seal-licence-administrative.spec.ts:153-164`、`g4-process-cost-pure.spec.ts:360,535`。**结论**：三页未注册日期控件全部换为可用的 `el-date-picker`，提交形态与旧页实际生效行为一致——已落实。 | [x] |
| ② 导出鉴权 | 14 处统计导出旧 `window.open` 直拼 `?token=`（LI-118②），统一改带鉴权头 Blob 下载，URL 严禁出现明文 token | 分节实测导出触发点共 **16 处 / 15 条端点**（第六节 #10、#11、#23-#28、#46-#50、#55、#58；rollback 与 timeout 共用 `/process/inst/exportProc` 仅 `fromFlag` 不同）；任务卡 §5.2 记「14 处」，口径差异登记于九-#1 | **新**：15 个导出函数全部调用 `downloadAndSaveBlob`——`src/api/stat/seal-licence.ts:194,216`、`attendance.ts:223,264,298,310,342,369`、`bid-finance.ts:234,281,324,371,394`、`process-cost.ts:213,253`；公共实现 `src/core/http/transfer.ts:157-172,200-209`（GET + `params` + `responseType:'blob'`），token 由 `src/core/http/instance.ts:97-101` 注入请求头。**旧**：16 处 `window.open`——`attenAllege/Index.vue:354`、`holiday:369`、`workOvertime:351`、`out:311`、`trip:308`、`projectSealUse:386`、`sealUse:384`、`licenceBack:459`、`bid:511`、`bidResult:498`、`depositPay:444`、`depositBack:429`、`bidPay:296`、`processRollback:441`、`processTimeout:442`、`constructorLicenceCost/index.vue:389`。**结论**：16 页 / 15 端点导出全部改为带鉴权头的 Blob 下载，导出 URL 零明文 token——已落实（实测 `src/modules/stat`、`src/api/stat` 内 `window.open` 仅 `usePerformanceOfContract.ts:223,233` 两处，均为履约附件预览/下载而非导出，见九-#20）。 | [x] |
| ③ 无用 action 清理 | trip 误映射未使用的 `sealStatTimes`/`sealStatTrend` 不承接（LI-118③） | `trip/Index.vue:236-239`（g2·⑮）；另发现同类死映射 3 处：`licenceBackTrend`（旧③:322,412-420）、`listBusiDepartStaff`（bidResult:348-350,363）、`getDictValByKeyCode`（bidPay:230-231）——均不承接并在第六节标注 | **新**：`src/modules/stat/views/StatTripView.vue:24`（接口层仅导入 `exportTripApi`/`pageTripApi`）；`src/api/stat/attendance.ts:372-375`、`seal-licence.ts:255-259`、`bid-finance.ts:397-401`（三处均以注释声明不定义）；grep 实测上述 action 名在新仓仅出现于注释，零定义零调用。**旧**：`trip/Index.vue:236-237`（`sealStatTimes`/`sealStatTrend`）、`:239`（`getDictValByKeyCode`）。**结论**：trip 页误映射的公章统计 action 及同类 3 处死映射均未承接——已落实。 | [x] |
| ④ 图表令牌色盘 | 11 个报表页的柱状/饼图统一经 `OaChart` 渲染（令牌色盘替代旧 `vue-chartjs` 随机色，LI-118④），数据装配抽纯函数并单测 | 旧 BarChart/PieChart 随机色 + mounted 一次性渲染（`BarChart.vue:16-29`、`PieChart.vue:20-38`；撞色 `_this` 隐患见探-01/g1·G-18）；分节实测**存活图表页 8 个**（projectsealuse、sealuse、attenallege、holiday、bid、bidresult、depositpay、depositback），licenceback 图表为死代码（探-10/g1·G-06）、overtime/out/trip/bidpay 图表死代码或无图表；任务卡 §5.3 记「11 个」，口径差异登记于九-#2 | **新**：装配纯函数 `src/modules/stat/composables/statChartAssembly.ts:52-70,79-93`（不注入颜色）；`OaChart` 渲染点 14 处——`components/SealUseStatPanel.vue:206,215,224`（项目章/公章两页共用）、`views/StatAttenAllegeView.vue:266,270`、`StatHolidayView.vue:259`、`StatBidView.vue:243,265`、`StatBidResultView.vue:288,313`、`StatDepositPayView.vue:228,246`、`StatDepositBackView.vue:221,239`；预设 `buildBarOption`/`buildPieOption` 调用见 `composables/useSealUseStat.ts:176-190`、`attenAllegeReportShared.ts:374-401` 及四个 g3 视图。**旧**：`charts/BarChart.vue:15-29`（随机色 `:17,26`）、`charts/PieChart.vue:20-45`（随机色 `:24,40-45`，`:43` 引用未定义 `_this`）。单测：`statChartAssembly.spec.ts`（13 例）、`g2-attendance-charts.spec.ts`（7 例）、`g1-seal-licence-seal-use.spec.ts:258-296`、`g3-bid-finance-pure.spec.ts:273-322`。**结论**：旧仓存活的 8 个图表页全部经 `OaChart` 令牌色盘渲染，数据装配抽为纯函数并有单测——已落实（任务卡所记「11 页」与实测 8 页的口径差异见九-#2）。 | [x] |

---

## 八、门禁与工程规范核验

> 收口阶段填写。命令均在 worktree `D:\hf-project\oa-worktrees\oa-web-T-0036` 根目录实测；「脚本实测」指派发收口任务时由工作流脚本给出的门禁事实（任务书明示直接采信），「收口复跑」为本收口会话亲自执行的同一命令。

| 项 | 依据 | 结果 | 打勾 |
|---|---|---|---|
| 单文件 ≤ 400 行（跳过空行与注释） | `D18` / ESLint `max-lines` | `pnpm verify`（含 ESLint `max-lines`，`eslint.config.mjs:46` 作用域 `src/**/*.{ts,vue}`）退出码 0——脚本实测 3 轮 + 收口复跑 1 轮均 0；另实跑 `pnpm exec eslint src/modules/stat src/api/stat tests/unit/modules/stat src/app/router.ts` 退出码 0。stat 范围 `src/**` 门禁口径最大 325 行（`StatBidResultView.vue`）；`tests/` 不在 `max-lines` 作用域（仓库既有先例如 `tests/unit/modules/bid-detection/bidDetectionViews.spec.ts` 约 1026 行均已合入），本卡两个用例文件按同口径估算约 464/486 行，如实登记备查 | [x] |
| 无硬编码色值 | `D18` / `pnpm check:colors` | 收口实跑 `pnpm check:colors`：`通过：未在 src/ 中发现硬编码色值（共扫描 726 个文件）`，退出码 0（verify 内含同一检查）；另 grep 实测 `src/modules/stat`、`src/api/stat` 无 `#hex/rgb()/rgba()/hsl()` 样式值（`StatIndexView.vue:9` 注释文本提及旧值 `#FFFFFF` 属注释非样式） | [x] |
| 页面不直调 axios / `@/core/http` | `D18` / `no-restricted-imports` | grep 实测 `src/modules/stat` 零 `axios`/`@/core/http` 导入；旧页面直调的接口全部收敛 `src/api/stat/`——administrative 四接口（`seal-licence.ts:224-253`）、constructorLicenceCost 两接口（`process-cost.ts:223-241`）、performanceOfContract 三接口（`process-cost.ts:263-293`）、bid 省市两接口（转发 `@/api/system/entConfig`，`src/api/stat/index.ts:36-43`）；仅 `src/api/stat/*.ts` 四个文件导入 `@/core/http`（`seal-licence.ts:14`、`attendance.ts:12`、`bid-finance.ts:17`、`process-cost.ts:13`） | [x] |
| Prettier 格式 | `D18` / `pnpm format:check` | `pnpm verify` 内含 `pnpm format:check` 退出码 0；`docs/**` 与 `*.md` 在 `.prettierignore` 中（本核对表不受其约束） | [x] |
| 类型检查 | `pnpm typecheck` | `pnpm verify` 首步即 `vue-tsc --noEmit`，退出码 0（脚本实测 3 轮 + 收口复跑 1 轮） | [x] |
| 生产构建 | 任务卡 §9 | `pnpm build`（verify 末步）退出码 0，`✓ built in 1m 35s`（收口复跑输出）；20 个视图均按 `() => import()` 懒加载注册（`routes.ts` 共 20 处），`dist/assets` 实测产出 `Stat*View`/`AchieveIndexView` chunk 共 20 个（dist 已被 git 忽略） | [x] |
| 全量门禁 | 任务卡 §9 | `pnpm verify`（= typecheck + lint + format:check + check:colors + test:unit + build，`package.json:29`）**退出码 0：脚本实测 3 轮、收口会话复跑 1 轮** | [x] |
| 单元测试 | 任务卡 §4.4/§9 | 收口实跑 `pnpm exec vitest run tests/unit/modules/stat`：**13 个测试文件全部通过，退出码 0**（收口时 209 个用例；B1 修复后净增起止倒置双侧用例 2 个，门禁修复轮复跑为 **211 个用例全部通过**）；用例清单见第十一节 | [x] |
| 逻辑与视图分离 | `AGENTS.md` §6 | 日期格式化/参数组装（`useStatDateRange.ts`、`attenAllegeReportShared.ts`、`bidStatReportPure.ts`、`useSealUseStat.ts:80-173` 等）、图表数据装配（`statChartAssembly.ts`）、跳页边界（`processRollbackReportShared.ts:45-49`）、四组状态容器（use*View/composable）均为纯函数或 composable，视图仅做绑定 | [x] |
| 中文注释与提交信息 | `D5` | 接口层与 composables 全部文件通读、视图与组件逐文件核对：注释/文档统一中文；无 `eslint-disable`/`@ts-ignore`/`@ts-expect-error`（grep 实测零命中）。提交信息：本阶段未执行 git commit（由工作流脚本统一提交），不在本项核验范围 | [x] |
| 并发隔离 | 任务卡 §6 | `git status` 实测：`src/core`、`src/components`、`src/flow`、`src/styles`、`src/layouts`、`src/stores`、`package.json`、`src/modules/performance-*` 及四份主控独占文档**零改动**；改动面为 `src/modules/stat/**`、`src/api/stat/**`、`tests/unit/modules/stat/**`、`docs/checklists/stat.md`、`src/app/router.ts`（+3 行）与 `src/components.d.ts`（**+1 行已声明例外，主控书面认可随提交保留，最终去留交独立审查裁定**）。例外五要素：① 自动生成机制——`vite.config.ts:21` 配置 `dts: 'src/components.d.ts'`，unplugin-vue-components 在构建时按模板扫描重写该文件，本行由 `LicenceBackCateTreeSelect.vue` 的 `<el-tree-select>` 触发；② 剔除不可行实证——门禁修复轮 `git checkout main -- src/components.d.ts` 还原后执行 `pnpm exec vite build`（成功），`git diff main` 立即再次出现同一 +1 行，verify 的 build 阶段每次都会自动回写；③ `vite.config.ts` 属公共层、本卡禁改（调整 dts 配置须另行公共层卡）；④ 业务必需——el-tree-select 对齐旧 licenceBack 页证照类型树选择，无等价替代（重写组件属为绕一行生成声明而重写业务，不做）；⑤ 先例——main 已合入的 T-0029（+1 行）、T-0024（+1 行）、T-0035（+6 行）同类自动生成增量（主控独立核实）。若独立审查最终裁定剔除，救济路径为另开公共层卡调整 dts 配置或重写该业务组件，本卡不擅自处理 | [x] |
| 路由注册改动面 | 任务卡 §4.3 | `git diff src/app/router.ts` 实测仅 2 处：`:35` 追加 `import { statRoutes }`、`:233-234` 追加注释行与 `...statRoutes` 展开行，无其他改动 | [x] |

---

## 九、与旧实现的差异汇总

> #1-#5 为汇编期已登记的核对表层面口径差异；#6-#25 为收口阶段逐项对照 `src/modules/stat`、`src/api/stat` 实现登记的差异（均注明依据，`D22`）。**原 #19 为唯一未获授权差异，已按独立预检 B1 意见修复为双侧实现并补勾 4.1**。新仓 `文件:行` 相对 worktree 根；`backend/...` 为只读后端仓实读依据。

| # | 差异 | 依据 |
|---|---|---|
| 1 | 任务卡 §5.2 记「14 处」`window.open` 导出；分节实测 16 个导出触发点 / 15 条端点（第六节） | 任务卡 §5.2 vs 四组分节实测 |
| 2 | 任务卡 §5.3 记「11 个报表页」柱/饼图；分节实测存活图表页 8 个（licenceback 图表整块死代码、overtime/out/trip/bidpay 无图表或死代码） | 任务卡 §5.3 vs 四组分节实测 |
| 3 | g4 分节原文「stat 子路由 18 条」为误计，实列 19 行（含 index 入口页），已在 5.7.1 勘正 | g4 §7.1 表逐行清点 |
| 4 | g2 分节头部任务分支误写 `feat/T-0036-stat-performance`，以任务卡 §1 `feat/T-0036-stat-achieve` 为准 | 任务卡 §1 |
| 5 | g1/g2 与 g4 对同一批路由定义行号存在 ±1 行读数出入（见第一节「行号读数说明」）；收口另勘正：g1·G-05 所记 `sealUse:175` 实测为 `:176`，且 administrative 实测无组件 `name` 声明（详见 10.2 勘正） | 三组分节实测记录 + 收口实测（本表 #9） |
| 6 | 日期控件统一 `el-date-picker`：administrative、constructorLicenceCost、PerformanceOfContract 三页（旧控件未注册、不渲染）与其余已注册可用的各页（旧 v-model 为 Date 对象）全部替换；`stayDate` 提交仍转毫秒时间戳（空值空串）、其余未选提交空串、选中提交 `yyyy-MM-dd`（明细请求空值丢键语义不变） | LI-118① / LI-024（`docs/legacy-issues.md:64`）/ D6 / 任务卡 §5.1；行号见第七节① |
| 7 | 16 页 / 15 端点导出全部改 `downloadAndSaveBlob` 带鉴权头 Blob 下载，URL 零明文 token（token 走请求头 `src/core/http/instance.ts:97-101`） | LI-118② / 任务卡 §5.2；行号见第七节② |
| 8 | 图表全部经 `OaChart` 令牌色盘 + `buildBarOption`/`buildPieOption` 预设渲染（14 个渲染点），旧 `vue-chartjs` 随机色与 `getRandomColor` 撞色 `_this` 缺陷不承接；数据装配抽纯函数 `statChartAssembly.ts` 并单测 | LI-118④ / 任务卡 §5.3 / T-0035 公共层；行号见第七节④ |
| 9 | 死映射与死代码不承接：`licenceBackTrend`、trip 误映射 `sealStatTimes`/`sealStatTrend`/`getDictValByKeyCode`、`listBusiDepartStaff`、bidPay `getDictValByKeyCode`；licenceback「统计图表」页签/`RelaProc` 死挂载（g1·G-06）、`sealNames`/`backDate`/`startToEnd`/`isProject`/`projectName` 死插槽、`orgLabels`/`orgData`/`trendData`/`pieLabels` 等死数据、rollback/timeout `type` 恒 4 不可达分支（g4·G-06）；组件 `name:'flow'` 不复刻——收口实测 15 页：attenAllege:160、bid:215、bidPay:129、bidResult:236、depositBack:178、depositPay:180、holiday:166、licenceBack:206、out:135、processRollback:253、processTimeout:253、projectSealUse:176、sealUse:176、trip:135、workOvertime:154（administrative 无 name 声明、constructorLicenceCost=`'index'`、PerformanceOfContract=`'Index'`） | LI-118③ / D17（`docs/decisions.md:125`）；对应候选条目见第十节 |
| 10 | g1/g2 导出日期值形态：空值回填空串（键保留，同旧默认态）、选中日期提交 `yyyy-MM-dd` 字符串——替代旧 Date 对象被 JS 字符串化拼 URL（含空格括号未编码）；键集与键序仍逐键一致 | LI-118②（Blob 重造）+ g1·G-03 / g2·⑰ 值形态变更报 Owner 知悉；`useSealUseStat.ts:154-173`、`attenAllegeReportShared.ts:183-191,225-366` |
| 11 | g3 五页导出：非空日期对齐明细 `yyyy-MM-dd`（旧 bidResult/depositPay/depositBack/bidPay 为 `Date.toString()` 形态、bid 为 `yyyy-MM-dd` 但写回污染）；**空值日期键与 `undefined` 动态键不上送**（旧四页拼 `&startTime=` 空串键、bid 页拼 `&startTime=undefined` 字面量、「全部」金额拼 `&minPrice=undefined`）——只读实读后端五张 Mapper 判空条件均为 `startTime != null and startTime != ''`（`backend/src/main/resources/mapper/busi/StmBidMapper.xml:93`、`StmBidResultMapper.xml:100`、`StmBidPayMapper.xml:70`、`StmDepositPayMapper.xml:148`、`StmDepositBackMapper.xml:142`），键省略与空串过滤行为等价 | LI-118② + D17（`undefined` 字面量属旧缺陷 g3·bid-5、bidResult-4）+ 后端实读佐证；`bidStatReportPure.ts:298-306`（withStatDetailDates） |
| 12 | g3 五页请求参数键序：四件套（`dateMod/someYear/startTime/endTime`）位于对象末尾，旧 `paramData` 中位于开头——**键集逐键一致、仅键序不同**（JSON body 与 query 均按键名绑定，语义与键序无关）；导出 URL 同此键序 | 接口契约零改动以「键集/字段名一致」为实质；如实登记；`bidStatReportPure.ts:246-254` |
| 13 | rollback/timeout 导出 `isH`：旧 `"&isH=" + this.param.isH`（`processRollback/Index.vue:435-436`，processTimeout 同构）在「全部」时拼出字面量 `isH=null`；新仓传 `null` 由 axios 不上送该键——只读实读后端 `exportProc(@RequestParam Map)` 先 `filter.remove("isH")` 再按 `"0"`/`"1"` 分支（`backend/.../process/controller/ProcessTaskController.java:952-998`），`"null"` 与缺省同落「全部」分支，行为等价 | D17 口径（字面量拼接属旧缺陷）+ 后端实读佐证；`useProcessRollbackStat.ts:142-152`；登记 10.6 #88 |
| 14 | licenceback 选「全部」根节点：旧 `treeSel` 写入 `undefined`（POST 丢键、导出拼 `cateName=undefined` 字面量）；新仓统一提交 `cateName:''`——语义等价「不过滤」，与旧导出拼接字面不一致，报 Owner 裁定 | D17 口径 + g1 新发现（10.6 #84）；`useLicenceBackStat.ts:74-79,117-131` |
| 15 | 纯前端缺陷按 D17 修复不复刻：trip 跳页按钮恒禁用（g2·⑭→`StatTripView.vue:208-214` 可跳页）；履约页 `goToCurrPage` 读未声明变量致 `NaN`（g4·G-02→`processRollbackReportShared.ts:45-49` 归一，含 NaN 回归单测）；证照费用 `goToCurrPage` 调用未定义 `this.getPageInfo()`（新发现，10.6 #85→OaTable jumper）；bid 导出 `formatTime` 写回污染查询参数（g3·bid-3→导出参数以纯函数构造、不改写查询态 `useBidStatView.ts:169-177`）；bidResult `|| ''` 恒不生效（g3·bidResult-3→随 Blob 重造消亡）；out 页无跳页控件按无 jumper 承接（g2·⑬） | D17（`docs/decisions.md:125`） |
| 16 | 起止倒置回写与空值比较统一：attenAllege 旧回写 `null` → 新统一回写空串（g2·③，el-date-picker 值域下无可见差异）；rollback/timeout 旧回写 `null` 且空串参与比较致清空结束侧误告警（新发现，10.6 #86）→ 新实现清空侧统一空串、任一侧为空不比较 | D17；`attenAllegeReportShared.ts:106-139`、`useProcessRollbackStat.ts:121-136`（checkProcDateRange 单测覆盖） |
| 17 | `someYear` 默认年保真：`dateMod` 切 365 时 13 页置 **2018**（`useStatDateRange` 缺省）、constructorLicenceCost 与 PerformanceOfContract 两页置 **2022**（显式传入，`useConstructorLicenceCost.ts:55`、`usePerformanceOfContract.ts:51`；旧③:333、旧④:356 实读） | g1·G-02 / g2·⑱ / g4·G-04 待 Owner 裁定前保持旧行为 |
| 18 | 旧怪行为逐项保真（未顺手纠正）：`isCompany/addItems/payOut` 0=是 1=否语义反转（g4·G-08）；`payMode` 列严格 `===` 数字比较（g4·G-09，TS 按 `number \| string` 兼容声明）；`toPercent` null→`'0.0%'`、undefined→`'NaN%'`；licenceback「全部」`cateId='0'` 随查询/导出上送（g1·G-09）；overtime `exportStat` 无独立权限码且导出显隐仅 `isDownLoad`（g2·⑩，`StatOvertimeView.vue:50,168`）；`isHoliday` 空串原样上送（g2·⑳）；administrative / constructorLicenceCost 无任何权限码（g1·G-17、g4·G-07，恒显示可点）；「流程名称」列渲染 `wfTitle \|\| wfName`（g4·G-01，按已合入 T-0012 流程中心同模板先例 `src/modules/flow/center/views/FlowCenterListView.vue:163-172`（收口实读），待 Owner 裁定）；编辑按钮不按 seqId 回填、未点行误走新增的怪交互（g1·G-12，含行点击冒泡行为）；holiday/overtime/out 三页 `orgName` 动态键按「非空才携带」（g2·⑤/⑪）；`statType` 固定值 1/2 原样提交；bidResult 重置不重置金额预设 | 契约零改动 + 对应候选条目（第十节）+ T-0012 先例 |
| 19 | **【已按预检 B1 修复】** 原 g3 五页起止倒置校验为**单侧**实现（`@change` 共用无参 `checkInverted`，命中倒置一律清空开始侧）——与旧双侧 watch（`bid/Index.vue:296-311` 实读：改开始侧清开始+「开始时间不能晚于结束时间」；改结束侧清结束+「结束时间不能早于开始时间」）不一致。修复：`useStatDateRange.ts` 的 `checkStatDateRange` 改为区分触发侧的对称双分支、`checkInverted(trigger)` 按触发侧清空并提示（两侧文案与旧逐字一致），五页开始/结束控件 `@change` 分别传 `'startTime'` / `'endTime'`；双侧行为单测补入 `useStatDateRange.spec.ts`。4.1 核对框已补勾 | 独立预检 B1 修复指令（对照旧仓 `bid/Index.vue:296-311` 双侧 watch）；`useStatDateRange.ts` `checkStatDateRange`/`checkInverted`、五页视图模板 |
| 20 | 履约出场附件预览/下载复用公共 `@/api/file`：预览 URL 含 `token` query（`api/file/index.ts:96-103`，与旧 `util.previewFile`（`utils/util.js:519-542`）同形态）、下载先 `GET /getFileName` 再开免登查阅页——属在线预览能力而非统计导出，不在 LI-118②「导出 URL 无 token」范围（15 条报表导出均无 token）；公共层先例 bid-detection | 旧 `PerformanceOfContract/Index.vue:329-335` + `usePerformanceOfContract.ts:214-238`；如实登记供审查知悉 |
| 21 | 呈现层等价承接（Bootstrap-Vue → Element Plus + 设计令牌，无业务行为变化）：`b-collapse`「高级筛选」折叠开关 → `StatFilterCard` 常显卡片；`b-table` 列 `max-width:10rem` → `show-overflow-tooltip`；起止拼接列定宽 168px → `width 180`；入口卡片图标 `/static/img/favicon.png` → Element Plus `Stamp` 图标（新仓 `public/` 无该静态资源，`StatIndexView.vue:26-29`）；`b-pagination` + `isGoOk` 跳页输入 → `el-pagination` / OaTable 内置 jumper；全局 `showLoading` → 表格局部 `v-loading`；`v-tree` → `el-tree-select` | 新仓视觉基准与 Element Plus 组件范式（总纲阶段 2 成果）；逐项已在对应核对行括注 |
| 22 | achieve 入口页保留占位文案并新增「前往绩效管理」按钮跳 `/performance`（`AchieveIndexView.vue:14-16,23`） | 任务卡 §3 第 22 行明文授权 |
| 23 | 大小写别名实现方式：`constructorLicenceCost`/`performanceOfContract` 两个小写别名以**记录级 `alias`** 注册（`src/modules/stat/routes.ts:159,168`），而非另建独立记录或 redirect 记录——实测（`tests/unit/modules/stat/statRoutes.spec.ts:92,143`）`createRouter` 配置 `sensitive:false`（`src/app/router.ts:250-251`）下，同分记录以先注册者胜出，后注册的小写独立记录会被 PascalCase 记录永久遮蔽成死记录；`alias` 同记录双路径、两种拼写均可解析且 URL 原样保留 | 任务卡 §3 第 19/20 行授权 + 路由行为实测 |
| 24 | licenceback 类型树接口无参调用：新仓 `getLicenceCateTreeApi()` 不传旧 `{ licenceType: null }`——axios 默认对 null 值 GET 参数不上送键，发出的请求与旧完全一致（单测断言 `g1-seal-licence-licence-back.spec.ts:252`） | 契约实质一致；`useLicenceBackStat.ts:206-211` |
| 25 | 旧页面直调接口全部收敛（收口实测直调行号）：administrative 四接口（`administrative/index.vue:385,393,434,466`）、constructorLicenceCost 两接口（`constructorLicenceCost/index.vue:350,358`）、performanceOfContract 三接口（`PerformanceOfContract/Index.vue:277,310,322`）与 bid 省市两接口（`bid/Index.vue:450,458`）旧由组件内 `this.httpCall` 直调，新仓统一收敛 `src/api/stat/` 或复用既有 `@/api` 转发（`src/api/stat/index.ts:27-72`）；调用路径、方法、参数逐字一致（`sys/area/*` 补前导斜杠后等价） | D18 零直调 axios + 任务卡 §4.2 |

---

## 十、候选旧问题清单（供 Owner 裁定，本卡未修改 `docs/legacy-issues.md`）

> **收口结果：本节共 88 条登记行**（汇编期 83 条逐条保留 + 收口新增 5 条见 10.6；探-01～探-10 共 10 条与分组条目同源，去重后独立问题 78 条）。**本卡处置统一为「仅上报不改旧仓」**——未修改旧前端/后端任何文件，未修改 `docs/legacy-issues.md`（主控独占文档）。各表末列「本卡处置」注明新仓承接方式：死代码类按「不承接死代码」口径（LI-118③+D17）；纯前端缺陷按 `D17` 在新仓修好；其余疑似问题一律按旧有效行为保真迁移，待 Owner 裁定后才允许偏离（需 Owner 裁定或知悉的条目已在各行「本卡处置」标明「待 Owner 裁定」/「报 Owner」）。
> 编号说明：**探-xx** 为探索阶段已登记条目（任务派发给定的汇总，部分与分组条目同源，交叉引用见「关联」）；**g1·G-xx / g2·①-⑳ / g3·〈页〉-〈序号〉 / g4·G-xx** 为四组分节原始编号，正文引用处编号不变。g2 分节登记说明：①-⑳ 按发现顺序统一编号，供主控汇总进 `docs/legacy-issues.md` 时取舍编号；本文件不替代主控台账。

### 10.1 探索阶段已登记条目（探-01～探-10）

| # | 编号 | 位置（文件:行，相对旧仓 src/） | 问题描述 | 关联 | 本卡处置 |
|---|---|---|---|---|---|
| 1 | 探-01 | `stat/charts/PieChart.vue:43`（组分节实测 41-45） | 撞色递归分支引用未定义的 `_this`（ReferenceError 隐患），且两图表组件不响应 props 更新 | 同 g1·G-18 | 仅上报不改旧仓；新仓：由 OaChart 令牌色盘替代，不承接（LI-118④） |
| 2 | 探-02 | `stat/PerformanceOfContract/Index.vue:292-295` | 跳页读 `this.toPage`，但 data 字段实际为 `dataToPage`，页码为 NaN | 同 g4·G-02 | 仅上报不改旧仓；新仓：纯前端缺陷按 D17 不复刻（页码归一，含 NaN 回归单测） |
| 3 | 探-03 | `stat/bidPay/Index.vue:67,137-140` | b-table 传入不存在的 `:sbidPayed` 属性与无用 props 定义 | 同 g3·bidPay-2 | 仅上报不改旧仓；新仓：不承接（OaTable `stripe` 默认 false，等价旧实际渲染） |
| 4 | 探-04 | stat 15 个报表页（收口实测：`attenAllege:160`、`bid:215`、`bidPay:129`、`bidResult:236`、`depositBack:178`、`depositPay:180`、`holiday:166`、`licenceBack:206`、`out:135`、`processRollback:253`、`processTimeout:253`、`projectSealUse:176`、`sealUse:176`、`trip:135`、`workOvertime:154`；另 `administrative` 实测无组件 `name` 声明、`constructorLicenceCost` 为 `'index'`、`PerformanceOfContract` 为 `'Index'`，原记「g1×4」有误已在 g1·G-05 勘正） | 组件 `name:'flow'` 与流程模块页面重名 | 同 g1·G-05、g2·⑲；g3 五页与 rollback/timeout 两页实例并入本条清单 | 仅上报不改旧仓；新仓：不复刻（Vue3 `<script setup>` 无需组件 name） |
| 5 | 探-05 | `stat/sealUse` 族 `dateModChange`（g1·G-02 所列行号）vs `constructorLicenceCost:333`、`PerformanceOfContract:356` | `dateMod=365` 时 `someYear` 默认硬编码 2018，而 constructorLicenceCost/PerformanceOfContract 为 2022，行为不一致 | 同 g1·G-02、g2·⑱、g4·G-04 | 仅上报不改旧仓；新仓：保持旧行为 2018 / 2022（按页配置），待 Owner 裁定 |
| 6 | 探-06 | `stat/bidResult/Index.vue:495` | 导出拼接 `query += '&' + field + '=' + value \|\| ''` 中 `\|\|` 不生效，null 会拼成字符串 null | 同 g3·bidResult-3 | 仅上报不改旧仓；新仓：不承接（随 Blob 导出重造消亡） |
| 7 | 探-07 | `stat/processRollback`、`stat/processTimeout`（components 重复定义处） | 两页 components 选项定义两次（后者覆盖前者），computed.ok 引用不存在的 `this.backParam` | 同 g4·G-05 | 仅上报不改旧仓；新仓：死代码不承接 |
| 8 | 探-08 | `stat/administrative/index.vue`（列 :273、按钮/弹窗文案 :33-36,352-355、isGoOk :329-334、编辑 :44-47） | 表格「部门」列 key 恒空白、按钮/弹窗文案为「员工合同」与入退宿业务不符、`isGoOk` 重复定义、编辑函数名 `updateCarMessage` 为复制残留 | 同 g1·G-11、g1·G-13、g1·G-12 | 仅上报不改旧仓；新仓：「部门」空列、「员工合同」文案与编辑怪交互按旧保真；`isGoOk` 重复定义不复刻 |
| 9 | 探-09 | stat 多数导出 `onOutput`（g1·G-03、g2·⑰、g3 各条所列行号） | 直接序列化 `this.param`，起止日期为 Date 对象时拼出 JS 日期字符串（仅 bid 页先 `formatTime`，且写回污染 param） | 同 g1·G-03、g2·⑰、g3·bid-3、g3·bidResult-2、g3·depositPay-2、g3·depositBack-3（原关联误写 depositBack-2 为死数据条，收口勘正）、g3·bidPay-5（10.6 #87） | 仅上报不改旧仓；新仓：导出改 Blob 鉴权下载；日期以 yyyy-MM-dd 提交且不改写查询态（九-#10/#11） |
| 10 | 探-10 | `stat/licenceBack/Index.vue`（:12,127-148,322,412-420 等） | 统计图表按钮与走势图调用整段被注释成死代码，但 `licenceBackTrend` 仍 mapActions 映射 | 同 g1·G-06 | 仅上报不改旧仓；新仓：死代码与死映射不承接（LI-118③ 口径） |

### 10.2 印章证照组（g1·G-01～G-19）

| # | 编号 | 位置 | 问题描述 | 本卡处置 |
|---|---|---|---|---|
| 11 | g1·G-01 | 旧①:86-88、旧②:86-88 | `sealNames` 具名插槽存在但 `fieldsData` 无 `sealNames` 列，插槽恒不渲染（死插槽）。 | 仅上报不改旧仓；新仓：死插槽不承接 |
| 12 | g1·G-02 | 旧①:290-293、旧②:290-293、旧③:350-353 | `dateMod` 选「按年份查询(365)」时 `someYear` 硬编码默认 **2018**，非当前年份；且 `someYearList` 由当前年生成，2018 仅因当前 2026 仍在 20 年列表内才可选。 | 仅上报不改旧仓；新仓：保持旧行为 2018，待 Owner 裁定 |
| 13 | g1·G-03 | 旧①:377-387、旧②:377-385、旧③:452-460 | 导出 `onOutput` 直接 `Object.entries(this.param)` 拼 URL：`startTime/endTime` 为 `vue-datepicker-local` 的 **Date 对象**时被拼成本地化字符串（如 `Mon Nov 10 2026 00:00:00 GMT+0800`，含空格/括号且未编码），带日期筛选导出时后端难以解析；`statType` 恒 `''` 一并拼入。 | 仅上报不改旧仓；新仓：导出改 Blob 鉴权下载；键集键序与旧一致，日期以空串或 yyyy-MM-dd 提交（值形态变更报 Owner） |
| 14 | g1·G-04 | 旧①:316-319、旧②:316-319、旧③:376-379 | 注释写「时间转化为时间戳」，实际 `util.formatTime(v,'yyyy-MM-dd')` 输出字符串；且入参为空时返回 `undefined`（`utils/util.js:143-144`），POST 体中该字段被 JSON 序列化丢弃——语义为「不传」而非「传空串」。 | 仅上报不改旧仓；新仓：等价承接（空值键不上送）；误导性注释不复刻 |
| 15 | g1·G-05 | 旧①:176、旧②:176、旧③:206（**收口勘正**：原记旧②:175 实测为 :176；原记「旧④:224」有误——`administrative/index.vue` 实测无组件 `name` 声明，:224 处为 `export default ({`） | 组件 `name` 均为 `'flow'`（复制自流程页痕迹），与业务无关且同名易混淆；本组实为 3 页（旧①②③），全模块 15 页实测清单见探-04。 | 仅上报不改旧仓；新仓：不复刻 |
| 16 | g1·G-06 | 旧③:12、127-148、158-159、261-269、322、394-422、445-449 | 「统计图表」页签按钮被注释，`type` 恒 0：走势图三维度切换、`BarChart`/`PieChart` 渲染、`getBarDate` 图表装配、`licenceBackTrend` action 映射（调用被注释）、`RelaProc` 弹窗及 `bidId/bidName/showRelaProcModal` 状态全部为不可达死代码。 | 仅上报不改旧仓；新仓：死代码不承接；导出按钮等效仅权限判断 |
| 17 | g1·G-07 | 旧③:463 | 行点击跳转 query `'&isH=' + (1 \|\| '')` 恒为 `1`（表达式冗余，`(1 \|\| '')` 无意义）。 | 仅上报不改旧仓；新仓：有效行为 `isH=1` 保真承接 |
| 18 | g1·G-08 | 旧③:90-92 | `backDate` 具名插槽存在但 `fieldsData` 无 `backDate` 列，恒不渲染（死插槽，与 G-01 同型）。 | 仅上报不改旧仓；新仓：死插槽不承接 |
| 19 | g1·G-09 | 旧③:339-343 | `treeSel` 动态写 `param.cateId`，但 `paramData` 未声明该键且无「清空已选类型」交互（重置按钮可间接清除）；「全部」根节点 `cateId='0'` 也会作为查询/导出参数上送。 | 仅上报不改旧仓；新仓：`cateId` 动态键与 `0` 上送行为保真；不设清空交互 |
| 20 | g1·G-10 | 旧④:106、320-322 | `<vue-datepicker-local>` 在模板使用但 `components` 仅注册 `StaffGrid`，**组件未注册**（LI-118①，与 LI-024 同源）：`stayDate` 控件不渲染、v-model 不生效，新增/修改提交的 `stayDate` 恒为 `''`。 | 仅上报不改旧仓；新仓：LI-118① 已裁定——换 el-date-picker，提交仍转毫秒时间戳（空值空串） |
| 21 | g1·G-11 | 旧④:273 | 表格「部门」列 `key` 为空字符串 `''`，该列恒空（死列）。 | 仅上报不改旧仓；新仓：空列按旧保真保留 |
| 22 | g1·G-12 | 旧④:44-47、402-405、452-462、384-399 | 「编辑」按钮 `updateCarMessage(seqId)` 收到 seqId 但不回填表单；表单数据完全依赖先 `rowClicked` 点行灌入。若未点行直接点「编辑」，`seqId` 为空 → 保存误走**新增** `/stay/rpt/save`（非 update）。 | 仅上报不改旧仓；新仓：怪交互保真（含同次点击冒泡灌行数据） |
| 23 | g1·G-13 | 旧④:329-334 | `computed` 中 `isGoOk` 定义两次（逻辑相同，后者覆盖前者）。 | 仅上报不改旧仓；新仓：不复刻（单一分页器承接跳页） |
| 24 | g1·G-14 | 旧④:128-133、249-344、349-351、356-359、468、473-475 | 死代码群：`validateField`/`storage`/`Constant` 导入未用；`StaffGrid` 引入注册未用；`mapGetters selectedUserStaff/editingUser` 与 `mapMutations SAVE_USER_SELECTED_STAFF/SAVE_EDITING_USER`（定义于 `store/modules/system/user/index.js:106-119`）与本页业务无关；`updateStaffContract`/`onStaffInputSelect`/`changeState` 无调用；`onDelete` 成功后 `showModal=false` 无意义；`title` 未在 `data` 声明（非响应式）。 | 仅上报不改旧仓；新仓：死代码不承接 |
| 25 | g1·G-15 | 旧④:141 | 查询参数 `remark: ""` 无对应控件，恒空串随 `pageStay` 提交（冗余参数，接口契约要求原样保留）。 | 仅上报不改旧仓；新仓：冗余参数原样保留随查询上送 |
| 26 | g1·G-16 | 旧④:426-430 | `goToCurrPage` 对 `pageNo` 连续赋值两次（第 427 行被 428 行立即覆盖）。 | 仅上报不改旧仓；新仓：不复刻（分页器承接） |
| 27 | g1·G-17 | 旧④:全文 | 添加/编辑/删除按钮无任何权限码控制（stat 模块其他页导出按钮均有 `rpt:*:export` 权限码），与权限体系统一口径不符。 | 仅上报不改旧仓；新仓：保持旧行为（无权限码），待 Owner 裁定 |
| 28 | g1·G-18 | `views/stat/charts/PieChart.vue:41-45` | `getRandomColor` 去重分支引用未定义变量 `_this`，颜色一旦碰撞即抛 `ReferenceError`（该分支执行概率低，属潜在缺陷；新仓由 OaChart 令牌色盘替代，LI-118④）。 | 仅上报不改旧仓；新仓：由 OaChart 令牌色盘替代，不承接（LI-118④） |
| 29 | g1·G-19 | 旧①:218/384、旧②:217-219/383 | 项目章使用统计页复用公章统计的导出端点 `/rpt/sealUse/export` 与权限码 `rpt:sealUse:export`（无独立 `rpt:projectSealUse:*` 权限码），两页仅靠 param `wfCode` 区分数据来源——按契约原样保留，但需后端确认导出按 `wfCode` 过滤。 | 仅上报不改旧仓；新仓：契约原样保留（共用端点与权限码、`wfCode` 区分），需后端确认导出按 `wfCode` 过滤 |

### 10.3 考勤外出组（g2·①～⑳）

| # | 编号 | 位置 | 问题描述 | 本卡处置 |
|---|---|---|---|---|
| 30 | g2·① | `attenAllege/Index.vue:81-86` vs `:151-158` | 模板定义了 `isProject`、`projectName` 两个表格插槽（`isProject==1?'是':'否'` / `isProject==1?projectName:'——'`），但 `fields` 中无对应列 → 死模板（自公章使用统计页复制残留） | 仅上报不改旧仓；新仓：不复刻 |
| 31 | g2·② | `attenAllege/Index.vue:140,147,208,216-219,278-283` | 公章页复制残留命名：分页变量叫 `sealUsePage`、`reason` 注释「公章名」、`sealLabels/sealData` 初始化后无任何消费（死数据）；功能不受影响，仅误导 | 仅上报不改旧仓；新仓：按考勤语义重命名，死数据不复刻 |
| 32 | g2·③ | `attenAllege/Index.vue:232,239` | 起止互斥 watch 回写 `null`（其余四页回写 `''`）；`dateModChange` 的「请选择」分支只清 `someYear` 不清 start/end，与另两分支不对称（见 `:263-275`，五页一致） | 仅上报不改旧仓；新仓：统一回写空串；「请选择」分支不对称原样承接 |
| 33 | g2·④ | `holiday/Index.vue:151` | `statType: 1` 固定提交且行注释为「公章名」（复制残留），`statType` 语义无任何页面侧消费；后端 `/rpt/holiday/statHoliday` 是否使用该值待 Owner 与后端确认 | 仅上报不改旧仓；新仓：契约零改动原样提交 `statType:1`，后端语义待 Owner 与后端确认 |
| 34 | g2·⑤ | `holiday/Index.vue:28-30` vs `:145-154` | 模板有「部门名称」筛选 `v-model='param.orgName'`，但 `paramData` 未声明 `orgName` 键 → Vue2 非响应式动态属性；深拷贝提交与导出拼接仍会带上该键，但重置（`deepCopy(paramData)`）后键消失 | 仅上报不改旧仓；新仓：按「非空才携带该键」等价承接 |
| 35 | g2·⑥ | `holiday/Index.vue:114-123` vs `:328-331` | 「休假类别次数/天数占比图」两个 PieChart 在模板中被注释停用，但 `pieLabels/TimesData/totalDaysDate` 的填充代码仍在执行 → 死数据代码（`PieChart` 组件 `:140` 导入注册后无消费） | 仅上报不改旧仓；新仓：死数据不复刻 |
| 36 | g2·⑦ | `holiday/Index.vue:73-78` vs `:155-164` | 同候选①：`isProject/projectName` 死插槽（fields 无对应列） | 仅上报不改旧仓；新仓：不复刻 |
| 37 | g2·⑧ | `workOvertime/Index.vue:260` | `mapActions` 映射 `holidayTrend`（休假走势接口 `/rpt/holiday/statTrend`）但**从未调用** → 死映射，误引他页 action | 仅上报不改旧仓；新仓：死映射不承接（LI-118③ 口径） |
| 38 | g2·⑨ | `workOvertime/Index.vue:128-129,155,209-215,279-283,306-310` | `BarChart/PieChart` 导入注册但模板无图表；`trendLabels/barDatasets/totalHours/TimesData/pieLabels` 全部初始化+填充却无 UI 消费（死数据）；且 `:307` `pieLabels.push('加班次数')` 在循环内对每个 item 重复推入同一字符串 | 仅上报不改旧仓；新仓：不复刻，本页无图表 |
| 39 | g2·⑩ | `workOvertime/Index.vue:16,195-197,345-350` | 导出按钮无 `type==0` 限定：统计列表 tab 也显示导出，且此时走 `/rpt/overtime/exportStat`，但权限码只校验 `rpt:overtime:exportDetail`（exportStat 无独立权限码校验）→ 与同族页（仅明细 tab 可导出）行为不一致，疑似有意或遗漏需 Owner 裁定 | 仅上报不改旧仓；新仓：逐字复刻（显隐仅 isDownLoad、端点按 type 分流），exportStat 无独立权限码待 Owner 裁定 |
| 40 | g2·⑪ | `out/Index.vue:28-30` vs `:117-125` | 「部门名称」筛选绑定动态属性 `param.orgName`（`paramData` 未声明）：Vue2 下非响应式预声明，回显行为可疑；重置后键消失。深拷贝提交/导出拼接仍会带上非空值（同⑤，独立列出因跨两页） | 仅上报不改旧仓；新仓：按「非空才携带」等价承接 |
| 41 | g2·⑫ | `out/Index.vue:111-113,136,185-192,254-260` | `BarChart/PieChart` 导入注册未使用；`trendLabels/barDatasets/totalHours/TimesData/pieLabels` 初始化清空均无消费 → 死代码（自休假页复制残留） | 仅上报不改旧仓；新仓：不复刻 |
| 42 | g2·⑬ | `out/Index.vue:286-294` | `reloadData`/`onSearch`/`changeCurrPage` 均无 `toPage` 清理逻辑——本页本无跳页控件，属同族页复制时删控件的残留不对称（实现时按本页无跳页即可） | 仅上报不改旧仓；新仓：分页 layout 不含 jumper 等价承接 |
| 43 | g2·⑭ | `trip/Index.vue:173-175` vs `:271` | `isGoOk` 引用 `tripPage.pages`，实际响应为 `res.data.pageInfo`（无 `tripPage.pages`）→ `toPage <= undefined` 恒 `false`，**跳页按钮永久禁用**（真 bug；新仓应按 `tripPage.pageInfo.pages` 实现并在此登记） | 仅上报不改旧仓；新仓：真 bug 按 D17 修复为可跳页 |
| 44 | g2·⑮ | `trip/Index.vue:119,236-239` | `applyManName` 注释误写「部门名称」；`mapActions` 映射 `sealStatTimes/sealStatTrend`（公章统计接口）与 `getDictValByKeyCode`（用户自定义字典）**均从未调用** → 死映射（自公章使用统计页复制残留；LI-118③） | 仅上报不改旧仓；新仓：误注释不复刻；死映射不承接（LI-118③） |
| 45 | g2·⑯ | `trip/Index.vue:185,189-204,259-261,278-280` | `type/handleType` 切换残留（按钮组已注释）、`sealDescList/sealLabels/sealData/orgLabels/orgData/barDatasets/trendLabels` 死数据 → 死代码 | 仅上报不改旧仓；新仓：死代码不复刻 |
| 46 | g2·⑰ | 五页 `onOutput`（`attenAllege:346-355`、`holiday:360-370`、`workOvertime:338-352`、`out:302-312`、`trip:299-309`） | 导出 URL 遍历**原始 `this.param`**：用户已选日期时 `startTime/endTime` 为 Date 对象，被 JS 默认字符串化成 `Mon Jan 01 2018 00:00:00 GMT+0800 (中国标准时间)` 拼 URL（且未 encodeURIComponent），与查询接口上送的 `yyyy-MM-dd` 形态不一致；后端如何容错未验证。新仓建议导出前同样格式化为 `yyyy-MM-dd`（行为对齐查询语义，是否算「改动契约」请 Owner 裁定） | 仅上报不改旧仓；新仓：导出改 Blob 鉴权下载，日期改 yyyy-MM-dd（键集键序保持），值形态变更报 Owner |
| 47 | g2·⑱ | 五页 `dateModChange`（`attenAllege:271`、`holiday:283`、`workOvertime:272`、`out:248`、`trip:249`） | `dateMod=365` 时 `someYear` 硬编码 `2018`（而非当前年）——统计年份下拉默认停在 2018，用户不手动改年时查询/导出均按 2018 过滤；疑为历史遗留常量 | 仅上报不改旧仓；新仓：保持旧行为 2018，待 Owner 裁定 |
| 48 | g2·⑲ | 五页组件声明（`attenAllege:159-161`、`holiday:165-167`、`workOvertime:153-155`、`out:134-136`、`trip:134-136`） | 5 个页面 `name` 均为 `'flow'`（复制残留，与流程模块组件同名），无 keep-alive 场景下不影响运行，仅影响 DevTools 辨识 | 仅上报不改旧仓；新仓：不复刻 |
| 49 | g2·⑳ | `workOvertime/Index.vue:34-38` vs 后端 | `isHoliday` 下拉提交 `''/1/0`，其中 `''`（请选择）也原样上送——空串语义由后端解释，实现时保持原样（契约零改动），无需前端转换 | 仅上报不改旧仓；新仓：保持原样上送（契约零改动） |

### 10.4 投标资金组（g3·bid 1-7 / bidResult 1-5 / depositPay 1-3 / depositBack 1-4 / bidPay 1-4）

| # | 编号 | 位置 | 问题描述 | 本卡处置 |
|---|---|---|---|---|
| 50 | g3·bid-1 | `stat/bid/Index.vue:98-100`（对照 `fieldsData :202-213`） | **死模板槽 `startToEnd`**：定义了 `beginDate - endDate` 拼接插槽，但 `fieldsData` 无 `startToEnd`/`beginDate`/`endDate` 键，b-table 永不渲染该槽——死代码。 | 仅上报不改旧仓；新仓：不承接 |
| 51 | g3·bid-2 | `stat/bid/Index.vue:285-289`、`:151-156` | **死数据**：`trendData`、`fieldsHolidayType` 与被注释的「投标项目类别统计」表配套，均为死代码。 | 仅上报不改旧仓；新仓：不承接 |
| 52 | g3·bid-3 | `stat/bid/Index.vue:502-504` | **导出污染查询参数**：`onOutput` 中 `let param = this.param` 引用赋值并把 `formatTime` 结果写回，导出一次后组件 `param.startTime/endTime` 由 Date 变字符串（或 `undefined`），影响之后走势/统计请求与日期控件回显——疑似旧 bug。 | 仅上报不改旧仓；新仓：不承接旧污染行为（导出参数以纯函数构造，不改写查询态） |
| 53 | g3·bid-4 | `stat/bid/Index.vue:373-374` vs `:407,:439` | **两组接口日期形态不一致**：明细 `POST /busi/bid/page` 收 `yyyy-MM-dd` 字符串，而 `bidTrend`/`bidStat` 直接提交 `this.param`，日期为 Date 对象（JSON 序列化为 ISO 字符串）——疑似旧 bug，新仓按旧有效行为保真并上报。 | 仅上报不改旧仓；新仓：按旧保真（明细 yyyy-MM-dd、走势/统计 ISO 字符串，单测断言与 toISOString 一致） |
| 54 | g3·bid-5 | `stat/bid/Index.vue:503-509`（`util.js:144`） | **导出空日期拼成 `undefined`**：`formatTime('')` 返回 `undefined`，URL 出现 `&startTime=undefined`。 | 仅上报不改旧仓；新仓：不承接（空值键不上送） |
| 55 | g3·bid-6 | `stat/bid/Index.vue:318` | 注释错误：「获取保证金类型 静态值」实为项目类别字典（低危）。 | 仅上报不改旧仓；新仓：不承接 |
| 56 | g3·bid-7 | `stat/bid/Index.vue:450,:458` | 风格问题：页面直调 `httpCall.get('sys/area/listProvince')` URL 无前导斜杠，axios baseURL 拼接后行为等价 `/oa/sys/...`，功能正常。 | 仅上报不改旧仓；新仓：收敛为 `@/api/stat` 转发的 listProvinceApi/listSubAreaApi（路径等价） |
| 57 | g3·bidResult-1 | `stat/bidResult/Index.vue:348-350,363,300` | **死映射 `listBusiDepartStaff`**：唯一调用被注释、`:363` 仍映射；`bidOpenManList`（`:300`）死数据——与 LI-118③（trip 页）同类问题，本页未在 LI-118 登记，属**新发现**。 | 仅上报不改旧仓；新仓：不承接（LI-118③ 口径） |
| 58 | g3·bidResult-2 | `stat/bidResult/Index.vue:494-496` | **导出 URL 日期为 Date.toString() 形态**：`onOutput` 未 `formatTime`，`&startTime=Mon Nov 10 2025 ...` 与 POST 查询行为不一致——疑似旧 bug。 | 仅上报不改旧仓；新仓：不承接，导出日期对齐明细 yyyy-MM-dd；是否需后端兼容待 Owner 裁定 |
| 59 | g3·bidResult-3 | `stat/bidResult/Index.vue:495` | **`query += '&' + field + '=' + value \|\| ''` 运算符优先级**：`\|\|` 恒不生效（拼接结果恒真值）——死代码。 | 仅上报不改旧仓；新仓：不承接（随 Blob 导出重造消亡） |
| 60 | g3·bidResult-4 | `stat/bidResult/Index.vue:366-374` | **`bidMoneyChange` 用 `e-1` 作数组索引**：隐含 keyValue 必须等于 index+1；选「全部」时把 `minPrice`/`maxPrice` 覆写为 `undefined`（POST 丢键，但导出 URL 拼出 `&minPrice=undefined`）；「1亿以上」的 `maxPrice` 为空串提交。 | 仅上报不改旧仓；新仓：语义承接（resolveBidMoneyRange 单测覆盖）；仅导出 `undefined` 字面量不承接 |
| 61 | g3·bidResult-5 | `stat/bidResult/Index.vue:420,:452` vs `:408-409` | **走势/统计接口日期原样提交**（Date→ISO），与明细接口 `yyyy-MM-dd` 不一致——同 g3·bid-4。 | 仅上报不改旧仓；新仓：按旧保真（同 g3·bid-4） |
| 62 | g3·depositPay-1 | `stat/depositPay/Index.vue:240-242`、`:309-310` | **死数据 `orgLabels`/`orgData`**：定义、清空，但从未填充、模板无引用（照抄公章页模板残留）。 | 仅上报不改旧仓；新仓：不承接 |
| 63 | g3·depositPay-2 | `stat/depositPay/Index.vue:440-442` | **导出 URL 日期为 Date.toString() 形态**——同 g3·bidResult-2。 | 仅上报不改旧仓；新仓：不承接（处置同 g3·bidResult-2） |
| 64 | g3·depositPay-3 | `stat/depositPay/Index.vue:364,:398` | **走势/统计接口日期原样提交**——同 g3·bid-4。 | 仅上报不改旧仓；新仓：按旧保真 |
| 65 | g3·depositBack-1 | `stat/depositBack/Index.vue:1` | **首行注释错写**：「保证金支付报表」，实为保证金返还统计（低危，复制残留）。 | 仅上报不改旧仓；新仓：不承接 |
| 66 | g3·depositBack-2 | `stat/depositBack/Index.vue:238-240`、`:307-308` | **死数据 `orgLabels`/`orgData`**——同 g3·depositPay-1。 | 仅上报不改旧仓；新仓：不承接 |
| 67 | g3·depositBack-3 | `stat/depositBack/Index.vue:425-427` | **导出 URL 日期为 Date.toString() 形态**——同 g3·bidResult-2。 | 仅上报不改旧仓；新仓：不承接（处置同 g3·bidResult-2） |
| 68 | g3·depositBack-4 | `stat/depositBack/Index.vue:354,:382` | **走势/统计接口日期原样提交**——同 g3·bid-4。 | 仅上报不改旧仓；新仓：按旧保真 |
| 69 | g3·bidPay-1 | `stat/bidPay/Index.vue:1` | **首行注释错写**：「公章使用报表」，实为工程款支付统计（复制残留，低危）。 | 仅上报不改旧仓；新仓：不承接 |
| 70 | g3·bidPay-2 | `stat/bidPay/Index.vue:67,137-140` | **b-table 非法 prop `:sbidPayed="sbidPayed"`**：传入 b-table 一个不存在的属性（对照其他页应为 `:striped`，且 `sbidPayed` prop 定义 `:137-140` 默认 false），疑似 `striped` 拼写错误。 | 仅上报不改旧仓；新仓：不承接（OaTable `stripe` 默认 false，等价旧实际渲染） |
| 71 | g3·bidPay-3 | `stat/bidPay/Index.vue:182-196` | **死数据**：`barDatasets/trendLabels/sealLabels/sealData/orgLabels/orgData/sealDescList` 全页无使用（照抄公章页残留）。 | 仅上报不改旧仓；新仓：不承接 |
| 72 | g3·bidPay-4 | `stat/bidPay/Index.vue:230-231` | **死映射 `getDictValByKeyCode`**：映射但无调用——新仓不承接。 | 仅上报不改旧仓；新仓：不承接（LI-118③ 口径） |

### 10.5 流程费用组（g4·G-01～G-11）

| # | 编号 | 位置 | 问题描述 | 本卡处置 |
|---|---|---|---|---|
| 73 | g4·G-01 | `views/stat/processRollback/Index.vue:149-155`、`views/stat/processTimeout/Index.vue:149-155` | **「流程名称」列渲染错值**：旧①② `slot="wfName"` 内显示 `data.item.wfTitle`（流程标题）而非 `wfName`，导致「流程名称/流程标题」两列内容重复、流程名称实际丢失。 | 仅上报不改旧仓；新仓：按 T-0012 流程中心先例保真渲染 `wfTitle`（缺失回退 `wfName`），待 Owner 裁定是否改为 `wfName` |
| 74 | g4·G-02 | `views/stat/PerformanceOfContract/Index.vue:96,288,292-295` | **履约页跳页变量错绑**：跳页输入框 `v-model="dataToPage"`（`:96`），但 `goToCurrPage` 读 `this.toPage`（未在 data 声明）→ `Number(undefined)=NaN`，`pageNo=NaN` 查询失效；`changeCurrPage` 也误清 `this.toPage`（`:288,292-295`）。 | 仅上报不改旧仓；新仓：纯前端缺陷按 D17 不复刻（页码归一，含 NaN 回归单测） |
| 75 | g4·G-03 | 旧③:91,97、旧④:63,69（components 定义：旧③:185-188、旧④:142-145 无注册） | **未注册组件（LI-024/LI-118① 的本组实例）**：旧③④模板使用 `<vue-datepicker-local>` 但两文件均未 import/注册该组件，运行时不渲染、控制台告警 Unknown custom element，`startTime/endTime` 筛选**实际不可用、恒提交空串**。任务卡 §5.1 已授权统一替换 `el-date-picker`，提交格式按「旧页实际生效行为」（空串为主，控件可用后为 `yyyy-MM-dd`）。 | 仅上报不改旧仓；新仓：LI-024/LI-118① 已裁定——换 el-date-picker，未选仍提交空串、选中提交 yyyy-MM-dd |
| 76 | g4·G-04 | 旧③:333；旧④:356 | **`someYear` 硬编码 2022**：`dateModChange` 切到「按年份查询」时 `someYear = 2022` 而非当前年，与 `someYearList`（今年起倒推 20 年）不一致，默认查询年份固定在 2022。 | 仅上报不改旧仓；新仓：保持旧行为 2022，待 Owner 裁定 |
| 77 | g4·G-05 | 旧①:218-223,304-311,353-372,383-387；旧②同位置 | **孪生页死代码**：旧①② computed `ok()` 引用未声明的 `this.backParam.toActInstId`（模板未用，一旦求值即 TypeError）；`loginUserId`、`taskIds`、`wfInstIds`、`switchType`、`import flowUtil`、`import VueDatepickerLocal`（注册但模板未用）、`mounted` 中无意义的 `scrollTop` 读取均为死代码。 | 仅上报不改旧仓；新仓：死代码不承接 |
| 78 | g4·G-06 | 旧①:367-369；旧②:367-369（v-else 分支旧①:26-38） | **孪生页残留 `type` 逻辑**：`type = $route.query.type \|\| 4`，本路由从不携带 `type`，`type!=3` 恒真——归档按钮组、流程标题输入恒显示，`v-else` 的关键字查询输入框为不可达死分支（自流程中心列表页复制的残留）。 | 仅上报不改旧仓；新仓：不承接，归档按钮组与流程标题输入恒显示 |
| 79 | g4·G-07 | 旧③:124-126,385-392 | **证照费用导出无权限控制**：「导出费用明细」按钮无 `checkCurrActionAuthed` 校验且恒显示，与旧①② `process:inst:exportProc` 的双重校验不一致；是否有意为之待裁定（迁移按旧行为保留恒显）。 | 仅上报不改旧仓；新仓：保持旧行为（恒显示、无权限码），待 Owner 裁定 |
| 80 | g4·G-08 | 旧③:39-70,139-157 | **语义反转的取值约定**：旧③ `isCompany`/`addItems`/`payOut` 筛选与列显示均为 `0=是、1=否`，与常规 `0=否` 相反；实现组须原样保留，避免"顺手纠正"。 | 仅上报不改旧仓；新仓：原样保留（0=是），未顺手纠正 |
| 81 | g4·G-09 | 旧③:132-137 | **`payMode` 列严格等于数字**：列模板 `data.item.payMode === 0` 等严格比较，若后端返回字符串则四类文案全部不显示（后端现返回数值可正常）；新仓按后端实际类型定义 TS 类型即可，不改判断逻辑。 | 仅上报不改旧仓；新仓：判断逻辑原样保留，TS 类型按 number/string 兼容声明 |
| 82 | g4·G-10 | `utils/util.js` format 段；旧③:369-370 | **`util.format` 假定字符串入参**：内部对入参调 `.replace`，传 Date/数值会抛 TypeError；旧③ `dateStart/dateEnd` 依赖后端返回字符串日期。后端若改返回时间戳此页即崩，仅登记。 | 仅上报不改旧仓；新仓：formatCostDate 容错增强（D17），字符串路径等价旧语义 |
| 83 | g4·G-11 | `views/stat/PerformanceOfContract/Index.vue:35` vs `:147-157` | **履约页 `cause` 键未在 `paramData` 声明**：筛选控件 `v-model="param.cause"`（`:35`）但 `paramData`（`:147-157`）无此键，Vue 2 动态新增属性非响应式（下拉选中值与视图可能不同步）；提交时 `cause` 有值则随 body 出现、未选过则整个键不存在。新仓应在参数类型中显式声明 `cause?: string` 以对齐「未选不提交」的实际行为。 | 仅上报不改旧仓；新仓：类型显式声明可选 `cause`，仅 `cause !== undefined` 才附加（单测覆盖） |

### 10.6 收口阶段新增条目（收口·N-01～N-05）

> 以下 5 条为实现与收口阶段对照旧源码新发现、汇编期 83 条未覆盖的问题（均已收口实读旧仓基准 commit 源码确认）。

| # | 编号 | 位置 | 问题描述 | 本卡处置 |
|---|---|---|---|---|
| 84 | 收口·N-01（g1） | `views/stat/licenceBack/Index.vue:283-288,339-343` | 手工补的「全部」根节点对象无 `cateName` 字段，`treeSel` 选中后把 `param.cateName` 写成 `undefined`——POST 体丢该键、导出 URL 拼出字面量 `cateName=undefined`。 | 仅上报不改旧仓；新仓：选「全部」统一提交 `cateName:''`（语义等价「不过滤」），与旧导出拼接字面不一致，报 Owner 裁定（九-#14） |
| 85 | 收口·N-02（g4） | `views/stat/constructorLicenceCost/index.vue:320-323`（methods 仅有 `loadData`，`:346`） | `goToCurrPage` 赋值 `pageNo` 后调用未定义的 `this.getPageInfo()`，点击「跳转」即抛 TypeError，跳页功能实际失效（原 5.4.5 描述未覆盖此缺陷，已勘正）。 | 仅上报不改旧仓；新仓：纯前端缺陷按 D17 不复刻，由 OaTable 内置 jumper 正常跳页（九-#15） |
| 86 | 收口·N-03（g4） | `views/stat/processRollback/Index.vue:330-348`（processTimeout 同位置） | 起止 watch 两处问题：a) 倒置清空回写 `null` 而非空串（回写后 GET query 中该键消失，而默认态为 `key=` 空串，形态不一致）；b) 空串参与比较——清空结束时间且开始非空时 `'' < beginDate` 为真，误弹「结束时间不能早于开始时间」并回写 `null`。 | 仅上报不改旧仓；新仓：清空侧统一空串且任一侧为空不比较（`checkProcDateRange` 单测覆盖，九-#16） |
| 87 | 收口·N-04（g3·bidPay-5） | `views/stat/bidPay/Index.vue:290-298` | 导出 `onOutput` 遍历原始 `this.param` 拼 URL，Date 对象以 `toString()` 形态拼入，与 POST 查询的 `yyyy-MM-dd` 形态不一致（与 g3·bidResult-2、depositPay-2、depositBack-3 同型，汇编期漏登本页）。 | 仅上报不改旧仓；新仓：不承接，导出日期对齐明细形态（九-#11） |
| 88 | 收口·N-05（g4） | `views/stat/processRollback/Index.vue:435-436`（processTimeout 同构） | 导出 URL 以 `"&isH=" + this.param.isH` 拼接，归档态为「全部」（`isH=null`）时拼出字面量 `isH=null`（后端按字符串 `"0"`/`"1"` 分支、其余落「全部」，故未显现为故障）。 | 仅上报不改旧仓；新仓：`isH` 为 null 时键不上送，后端行为等价（九-#13） |

---

## 十一、单测覆盖清单

> 收口实跑 `pnpm exec vitest run tests/unit/modules/stat`：**13 个测试文件 / 211 个用例全部通过，退出码 0**（收口时 209 例；B1 修复后净增起止倒置双侧专项用例 2 例，门禁修复轮与独立审查复跑均为 211 例，与八节记录一致）。单测一律使用 mock（`pnpm verify` 不依赖后端，`D19`）。用例数为各文件 `it()` 实数。

| 文件（`tests/unit/modules/stat/`） | 用例数 | 覆盖内容 |
|---|---|---|
| `useStatDateRange.spec.ts` | 24 | 骨架纯函数与 composable：`buildSomeYearList`（20 项降序、跨年边界）；`formatStatDate`（Date/字符串/空值返回 undefined/非法值）；`resolveDateModChange` 三分支联动（365 数字与字符串宽松等价、默认年 2018/2022 按页、切回「请选择」仅清 someYear）；`checkStatDateRange` 倒置校验（区分触发侧的对称双分支、两侧提示文案，B1 修复后补入双侧专项回归 2 例）；`useStatDateRange` 集成（`toDateRangeParam` 丢键语义、`checkInverted('startTime'/'endTime')`、`reset`） |
| `statChartAssembly.spec.ts` | 13 | 图表装配纯函数（LI-118④）：`buildTrendBarInput` 单/双序列、`unknownLabel` 兜底与缺省不兜底、空数组/null 响应、空值点 null 占位、labels 与 data 等长；`buildStatPieInput`「未知」兜底与空响应；`toStatOptionList` |
| `statRoutes.spec.ts` | 8 | 22 条路由记录逐行一致（path/name/title）且无死记录；2 条 PascalCase 路径记录级 alias；2 条父级 redirect；全部不标 `skipMenuAuth`；懒加载 component 可解析；`/stat`、`/stat/index`、`/achieve`、`/achieve/index` 路由实例下可解析；小写别名与原路径解析到同一路由 |
| `g1-seal-licence-seal-use.spec.ts` | 21 | 公章/项目章：查询请求体（全键在位、statType 链路 1/2、起止丢键与 yyyy-MM-dd）；导出参数（空值键保留、wfCode 区分）；`checkStatDateSide` 双侧倒置；表格日期列；走势/部门/公章三图 option（不注入颜色）；`StatSealUseView` 挂载冒烟（四连发串行、pageNo 回写、两字典、无权限隐藏导出、查询回第 1 页、切图表页签渲染三图不重发）；`StatProjectSealUseView` 以 wfCode=projectSealUse 发起 |
| `g1-seal-licence-licence-back.spec.ts` | 13 | 证照返还：类型树「全部」根节点；`treeSel` 落值（`'0'` 上送、cateName 置空）；明细请求体（无 statType/wfCode、cateId 动态键）；导出参数全键保留；行点击跳转 isH 恒 1；视图冒烟（取 `res.data.pageInfo`、不发走势请求、类型树与字典加载、行点击、权限显隐与 Blob 导出） |
| `g1-seal-licence-administrative.spec.ts` | 15 | 入退宿：查询体冗余 `remark`；列表装饰；默认表单；必填校验（0 不算空、键序保真）；`toStayDateTimestamp` 毫秒时间戳（LI-118①）；提交体；行点击灌表单；视图冒烟（挂载查询、新增必填拦截与 save、行点击+编辑走 update、直接点编辑冒泡灌行、删除 confirm） |
| `g2-attendance-params.spec.ts` | 23 | 考勤外出组纯函数：单元格日期（yyyy-MM-dd、hh:mm 24 时制、ISO 去 T/Z、空值）与起止拼接列；起止倒置双侧对称互斥、null 归一；五页查询/导出参数构造（键序对齐 paramData、查询空值丢键与导出回填空串、statType:1 固定、orgName 动态键、isHoliday 原样、someYear 2018） |
| `g2-attendance-charts.spec.ts` | 7 | 考勤异常走势柱图（单序列、null 占位、空返回 undefined、不注入颜色）；部门占比饼图（未知兜底）；休假走势双序列 |
| `g2-attendance-views.spec.ts` | 12 | 五视图挂载冒烟：考勤异常（明细→走势→占比链、图表 tab、导出权限与 type==0）；休假（statType:1、无 orgName 键、类别统计表）；加班（明细+统计、统计列表无图表、导出不限 tab 走 exportDetail）；外出（sumTotalHours、分页无跳页输入）；出差（键序、累计天数、导出恒显） |
| `g3-bid-finance-pure.spec.ts` | 18 | 投标资金组纯函数：维度切换定义与 default 回落；中标金额预设 `resolveBidMoneyRange`；四页 paramData 默认值；请求参数构造（键集一致、`withStatDetailDates` 丢键、`withStatTrendDates` 与 toISOString 等价）；图表装配组合（xAxis 兜底差异、statType 维度字段、pieType 切换） |
| `g3-bid-finance-views.spec.ts` | 5 | 五视图挂载冒烟：投标（明细日期丢键、走势/占比日期空串、无权限隐藏导出）；中标（sumBidPrice、statType:2、链式）；保证金支付/返还（列渲染、statType:1、返还日期格式化）；工程款支付（无页签无图表、无 statType、导出按明细日期形态） |
| `g4-process-cost-pure.spec.ts` | 36 | 流程费用组纯函数：行键与页码归一（含履约页 NaN 缺陷回归 g4·G-02）；回退/超时（默认 param 逐键、fromFlag 5/6、`checkProcDateRange` 双侧与空值、导出参数键集键序、行跳转三形态、`procWfNameText`）；证照费用（0=是 常量、请求体逐键与 LI-118① 日期、百分比、日期容错、payMode 严格数字、汇总位）；履约（事由下拉、无 cause/entId/wfCode、cause 追加末尾与空串） |
| `g4-process-cost-views.spec.ts` | 16 | 字典兜底；回退视图（初始化链、行点击六键 query、导出 fromFlag=5 与键集、无权限不渲染、归档按钮组不回第 1 页、流程类型联动）；超时视图（pageProcOvertime、fromFlag=6）；证照费用视图（双发同参、列格式化、导出无权限码、查询不回第 1 页）；履约视图（默认无 cause、重置后键消失、费用明细弹窗 11 列、附件弹窗预览/下载） |
| **合计** | **211** | 13 个文件：纯函数专项 6 个（`useStatDateRange`、`statChartAssembly`、`g2-attendance-params`、`g2-attendance-charts`、`g3-bid-finance-pure`、`g4-process-cost-pure`）、纯函数 + 视图冒烟混合 3 个（g1 三文件）、视图冒烟 3 个（g2/g3/g4 views）、路由 1 个，对应任务卡 §4.4「纯函数 + 关键视图」 |

**覆盖缺口与未验证说明（如实登记）**：

- 投标资金组五页的起止倒置校验已按预检 B1 修复为与旧双侧 watch（`bid/Index.vue:296-311`）一致的对称实现：`useStatDateRange.ts` 的 `checkStatDateRange` 区分触发侧、清空触发侧且两侧文案与旧逐字一致，五页开始/结束控件 `@change` 分别传 `checkInverted('startTime')` / `checkInverted('endTime')`，双侧专项回归用例已补入 `useStatDateRange.spec.ts`（修复记录见九-#19，4.1 核对框已补勾）。
- 全部用例基于 mock/fixture，未连接真实后端联调（`D19`）；未做浏览器端到端点测。九-#11、#13 的「后端行为等价」结论来自只读实读后端 Controller/Mapper 源码，非运行期验证。




