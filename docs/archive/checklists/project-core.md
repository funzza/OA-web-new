# 在建项目核心管理与详情成本库迁移核对表（T-0032）

> **任务卡**：`docs/tasks/T-0032.md`
> **任务分支**：`feat/T-0032-project-core`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0032`
> **参照旧前端基准 commit**：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 一致）
> **新仓基线 commit**：`6584516bcbc6223d808d907730c105a802b0e8d4`（`main`）
> **路由范围**：`/project`、`/project/index`、`/project/maintain`、`/project/edit`、`/project/detail`、`/project/detailIndex`、`/project/detailProjectEdit`，共 **7 条路由**（挂组件页面 5 个）
> **打勾口径**（`D22`）：以「对照旧源码 + 后端实际 Controller」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在「§十五 差异说明」写明依据；单测覆盖由任务卡单测清单另行约束。

---

## 一、基本信息与并行边界

| 项 | 内容 | 打勾 |
|---|---|---|
| 旧前端基准 | `git -C D:\hf-project\oa\frontend rev-parse HEAD` = `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`，与任务卡一致 | [x] |
| 新仓基线 | 主工作区 `main` = `6584516bcbc6223d808d907730c105a802b0e8d4`，开工时 `git status` 干净 | [x] |
| 隔离环境 | 独立分支 `feat/T-0032-project-core` + 独立 worktree `D:\hf-project\oa-worktrees\oa-web-T-0032`，严禁在主工作区改码 | [x] |
| 只读参考 | 旧前端 `D:\hf-project\oa\frontend`、后端 `D:\hf-project\oa\backend` 全程只读，未写入、未构建、未 git 写操作 | [x] |
| 主控文档 | 未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`docs/MASTER-PLAN.md`、`docs/decisions.md` | [x] |
| API 复用边界 | 只读复用 `src/api/project/build.ts`，未修改/删除；本卡接口全部集中在 `src/api/project/core.ts` / `coreTypes.ts` | [x] |
| 公共层边界 | 未修改 `src/core/**`、`src/components/**`、`src/flow/**`、`src/styles/**`、`src/layouts/**`、`src/stores/**` | [x] |
| 兄弟卡边界 | 未修改 `src/api/project/ledger.ts`、`src/api/project/contract.ts`、`src/api/bid-detection/**`、`src/api/management/**`、`src/modules/bid-detection/**`、`src/modules/management/**`、`src/modules/project-ledger/**`、`src/modules/project-contract/**` | [x] |
| 旧仓脏改动 | 旧前端存在与本任务无关的既存脏改动（`package-lock.json`、`src/views/performance/v2/summary/Summary.vue` 等），保留现场、只读不清理 | [x] |

---

## 二、路由与页面清单

| # | 路由路径 | 路由名 | 页面标题 | 旧前端依据 | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/project` | `project` | 项目管理 | `src/router/project/index.js:22-34`（父级 redirect `/project/index`） | `src/modules/project-core/routes.ts` 重定向 | [x] |
| 2 | `/project/index` | `projectindex` | 项目查询 | `src/router/project/index.js:35-41`；`src/views/project/Index.vue:1-643` | `views/ProjectListView.vue`（查询模式 `type=1`） | [x] |
| 3 | `/project/maintain` | `projectMaintain` | 项目维护 | `src/router/project/index.js:42-48`；`src/views/project/Index.vue:1-643` | `views/ProjectListView.vue`（维护模式 `type=2`） | [x] |
| 4 | `/project/edit` | `projectEdit` | 项目登记 | `src/router/project/index.js:49-56`；`src/views/project/Edit.vue:1-1893` | `views/ProjectEditView.vue` | [x] |
| 5 | `/project/detail` | `projectDetail` | 项目详情 | `src/router/project/index.js:57-63`；`src/views/project/Detail.vue:1-3007` | `views/ProjectDetailView.vue` | [x] |
| 6 | `/project/detailIndex` | `detailIndex` | 项目详情首页 | `src/router/project/index.js:154-161`；`src/views/project/ProjectDetail.vue:1-452` | `views/ProjectDetailIndexView.vue` | [x] |
| 7 | `/project/detailProjectEdit` | `detailProjectEdit` | 项目详情 | `src/router/project/index.js:162-168`；`src/views/project/projectEdit.vue:1-119` | `views/ProjectSubItemManageView.vue` | [x] |

**路由补充核对**：

| 项 | 旧源码依据 | 核对内容 | 打勾 |
|---|---|---|---|
| 路由懒加载 | 旧路由 `import()` 分包 | 7 条路由全部 `component: () => import(...)`（重定向项除外） | [x] |
| 免授权白名单 | `src/Constant.js:50` 含 `'project/detail'`；旧 `src/interceptor/index.js:36-45` 用 `includes` 子串匹配 | `/project/detail`、`/project/detailIndex`、`/project/detailProjectEdit` 均命中；新仓三路由 `meta.skipMenuAuth: true` | [x] |
| 路由名兼容 | 旧 `name` 字段 | 全部保持旧路由名（`project`、`projectindex`、`projectMaintain`、`projectEdit`、`projectDetail`、`detailIndex`、`detailProjectEdit`） | [x] |
| 根路径重定向 | `src/router/project/index.js:25` | `/project` → `/project/index` | [x] |
| 路由挂载 | `src/app/router.ts` | 仅在 `AppShell` children 内、兜底路由前展开 `...projectCoreRoutes`，不改变既有路由 | [x] |

---

## 三、项目查询与项目维护（`/project/index` & `/project/maintain` → `ProjectListView.vue`）

对照旧 `src/views/project/Index.vue:1-643`。

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 模式判定 | `:377`、`:446-448` | 旧仅取 `route.query.type`；新仓改为 query 优先、路径兜底（`/project/maintain`→`2`，`/project/index`→`1`），并监听 query/path 切换重载（差异 #9） | [x] |
| 主查询 | `:9-22` | 项目名称关键字输入 `param.projectName`，回车/按钮查询 | [x] |
| 高级筛选-项目类别 | `:30-42` | `v-select multiple taggable`，选项字典 `projectProperty`，多选值以 `projectCates` 逗号拼接 | [x] |
| 高级筛选-项目经理 | `:44-53` | `param.manager` 文本 | [x] |
| 高级筛选-项目总工 | `:54-63` | `param.engineer` 文本 | [x] |
| 高级筛选-承包责任人 | `:64-73` | `param.contractor` 文本 | [x] |
| 高级筛选-省内外 | `:74-87` | `param.isProvince`：`''` 全部 / `1` 省内 / `0` 省外 | [x] |
| 高级筛选-项目归属地 | `:88-97` | `param.areaName` 文本 | [x] |
| 高级筛选-中标年 | `:98-108` | `param.bidDate` 年份下拉，选项从当前年倒推至 1999 年（`:472-477`） | [x] |
| 高级筛选-工程状态 | `:109-122` | `param.projectState`：`''` 全部 / `1` 在建 / `2` 完工 / `3` 竣工 | [x] |
| 高级筛选-登记日期 | `:123-144` | `param.startTime` / `param.endTime`，`vue-datepicker-local` → 新仓 `el-date-picker`，格式 `YYYY-MM-DD` | [x] |
| 日期先后校验 | `:417-434` | 开始晚于结束提示“开始时间不能晚于结束时间”并清空；结束早于开始提示“结束时间不能早于开始时间”并清空 | [x] |
| 查询/重置按钮 | `:145-152` | 查询重置回第 1 页；重置恢复 `paramData` 并清空多选类别 | [x] |
| 导出 | `:161-163,569-580` | `GET /project/build/outPutProject` 携带完整查询参数；旧 `window.open` 明文 `?token=` → 新仓 `downloadAndSaveBlob` | [x] |
| 新增 | `:164-166,581-585` | 仅维护模式 `type==2` 显示，跳 `/project/edit` | [x] |
| 批量删除 | `:167-174,610-632` | 仅维护模式显示；无勾选禁用；`POST /project/build/removeBatch` 传项目 ID 数组 | [x] |
| 合计展示 | `:175-183` | 中标金额合计 `sumBidPrice`（万元）、项目数量合计 `buildPage.total`（项） | [x] |
| 表格列 | `:306-327` | 项目名称 / 项目归属地 / 承包责任人 / 中标日期 / 中标价(万元) / 合同工期 / 质量要求 / 项目性质技术等级 / 投标项目经理 / 投标项目总工 / 工程状态 / 开工日期 / 竣工日期 / 登记人 / 登记日期；维护模式追加勾选列与操作列（`:398-415`） | [x] |
| 勾选列 | `:198-211,592-608` | 维护模式复选框，`projectIds` 选中集合；全选由表格 selection 承接 | [x] |
| 项目名称跳转 | `:212-214,586-591` | 点击项目名跳 `/project/detail?projectId=<id>&isScan=<type==1?1:0>` | [x] |
| 工程状态渲染 | `:215-219` | 1 在建 / 2 完工 / 3 竣工 | [x] |
| 归属地渲染 | `:220` | `provinceName + cityName` 拼接 | [x] |
| 日期渲染 | `:221-232` | `regDate` 以 `yyyy-MM-dd` 格式化；`openDate`/`bidDate`/`finishDate` 原样 | [x] |
| 行操作 | `:233-242` | 维护模式显示“修改”“删除”；修改按旧行为跳详情编辑态；删除单条 `GET /project/build/remove?projectId=` | [x] |
| 分页 | `:246-283` | `limit=10`、上页/下页、页码输入跳转（越界禁用）、`pageSize 条/页 | 共 N 条` | [x] |
| 查询参数缓存 | `:376-396,517-525` | 键 `projectSearchParams_project${type}`，每次查询写入全部参数；模式切换读取对应缓存 | [x] |
| 列表数据缓存 | `:381-383,539-543` | 键 `projectPageData_project${type}`，请求成功后写入 pageInfo；返回页面时先展示缓存 | [x] |
| 序号补算 | `:532-536` | 行 `orderNum = (pageNo-1)*pageSize + index + 1` | [x] |
| 接口-分页 | `src/store/modules/project/index.js:16-18` | `POST /project/build/page`（复用 `src/api/project/build.ts#pageBuildProjectApi`） | [x] |
| 接口-登记人 | `src/api/project/build.ts:44-50` | 旧 `Index.vue` 无登记人筛选、未调用 `listRegistrant`；本卡按旧源码不新增该筛选项（任务卡 §6.1 差异见 §十三 #7），`listBuildRegistrantApi` 仅保留既有导出（只读复用） | [x] |
| 接口-删除 | `src/store/modules/project/index.js:26-33` | 单条 `GET /project/build/remove`；批量 `POST /project/build/removeBatch` | [x] |
| 删除权限 | 任务卡 §6.1；后端 `BuildProjectController.java:142,164` | `v-permission="['project:build:remove', 'project:maintain:delete']"`（兼容任务卡码与后端真实码，差异 #8） | [x] |
| 空状态/加载 | `:186-197` | 加载中“正在加载”，无数据“没有数据” | [x] |

---

## 四、项目登记与修改（`/project/edit` → `ProjectEditView.vue`）

对照旧 `src/views/project/Edit.vue:1-1893`。

### 4.1 页面动作与数据加载

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 保存按钮 | `:4-9` | 非只读显示“保存”，点击 `onSave` | [x] |
| 页面初始化 | `:1425-1461` | 依次加载字典 `qualityRequirement`、`projectProperty`、`attachType`、`metericalType`、`unit`，省份 `GET /sys/area/listProvince` | [x] |
| 新增 | `:1452-1460` | 无 `projectId` 时取当前用户 `userInfo.provinceId` 作为默认省并加载市 | [x] |
| 修改回填 | `:1452-1455,1490-1569` | 有 `projectId` 调 `GET /project/build/get?projectId=`，回填 `projectBase`、`atts`、`projectManagePersons`、`projectPriceChanges`；新仓同时回填 `outputLists`/`materialCostLists`（旧 Edit 未加载，差异 #12） | [x] |
| 省市区联动 | `:1633-1647` | 省变化调 `GET /sys/area/listSubArea?upAreaId=`，清空市；回填时 `action=0` 保留市 | [x] |
| 只读态 | `:1375-1377` | `route.query.isScan==1` 时只读；编辑页无 isScan 时为可编辑 | [x] |
| 保存成功跳转 | `:1862-1872` | 新增 `POST /project/build/save`、修改 `POST /project/build/update`，成功提示“保存成功！”/“修改成功！”并跳 `/project/index?type=1` | [x] |

### 4.2 项目基本信息区块

| 字段/项 | 旧源码位置 | 必填与校验 | 打勾 |
|---|---|---|---|
| 项目名称 | `:18-24`、`:781-787` | 必填“项目名称不能为空” | [x] |
| 项目归属地-省 | `:25-34`、`:793-799` | 必填“省不能为空” | [x] |
| 项目归属地-市 | `:35-41`、`:800-806` | 必填“市不能为空” | [x] |
| 中标日期 | `:42-48`、`:813-819` | 必填“中标日期不能为空” | [x] |
| 中标价格(万元) | `:49-55`、`:820-826` | 必填 + 非负“中标价格不能为空|中标价格不可为负” | [x] |
| 合同工期 | `:56-62`、`:827-833` | 必填“合同工期不能为空” | [x] |
| 质量要求 | `:63-73`、`:849-855` | 必填“质量要求不能为空”，字典 `qualityRequirement` | [x] |
| 项目性质/技术等级 | `:74-86`、`:856-862` | 必填“项目类别不能为空”，字典 `projectProperty`；选“其他”显示自定义类别输入 | [x] |
| 开工日期 | `:87-93`、`:898-904` | 必填“开工日期不能为空” | [x] |
| 竣工日期 | `:94-100`、`:905-910` | 非必填“竣工日期不能为空”（仅提示文案） | [x] |
| 工程状态 | `:101-114`、`:911-917` | 必填“工程状态不能为空”：1 在建 / 2 完工 / 3 竣工 | [x] |
| 决算价(万元) | `:115-121`、`:834-838` | 非必填 | [x] |
| 其他项目类别 | `:84-85`、`:1462-1475` | 项目类别名含“其他”时显示，保存时 `projectCate|other`，空值提示“您选择的其他工程，请填写项目类别” | [x] |

### 4.3 投标人员 / 变更人员 / 项目内容 / 承包方

| 区块 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 投标项目经理 | `:125-131`、`:863-869` | 必填“投标项目经理不能为空” | [x] |
| 投标项目总工 | `:132-138`、`:876-882` | 必填“投标项目总工不能为空” | [x] |
| 投标管理人员 | `:139-145`、`:870-875` | 非必填，textarea rows=3 | [x] |
| 变更项目经理 | `:149-155`、`:883-887` | 非必填 | [x] |
| 变更项目总工 | `:156-162`、`:893-897` | 非必填 | [x] |
| 变更管理人员 | `:163-169`、`:888-892` | 非必填 | [x] |
| 发包人 | `:173-179`、`:921-927` | 必填“发包人不能为空”，textarea maxlength=1000 | [x] |
| 合同签订日期 | `:180-186`、`:928-933` | 非必填 | [x] |
| 工程主要内容 | `:187-193`、`:934-940` | 必填“工程主要内容不能为空”，textarea maxlength=1000 | [x] |
| 项目归属详细地址 | `:194-200`、`:941-946` | 非必填，textarea maxlength=1000 | [x] |
| 施工合同变更情况 | `:201-207`、`:947-951` | 非必填，textarea maxlength=1000 | [x] |
| 项目专用重要条款 | `:208-214`、`:952-956` | 非必填，textarea maxlength=1000 | [x] |
| 承包责任人 | `:218-224`、`:957-963` | 必填“承包责任人不能为空”，textarea maxlength=1000 | [x] |
| 承包人联系电话 | `:225-231`、`:964-970` | 必填“承包人联系电话不能为空” | [x] |
| 承包合同签订日期 | `:232-238`、`:971-975` | 非必填 | [x] |
| 承包合同总价(万元) | `:239-245`、`:976-982` | 必填 + 非负“承包合同总价不能为空|承包合同总价不可为负” | [x] |
| 承包合同工期 | `:246-252`、`:983-989` | 必填“承包合同工期不能为空” | [x] |

### 4.4 管理费 / 费用明细 / 保证金

| 字段 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 公司管理费率(不含税金) | `:256-262`、`:1054-1058` | 非必填 | [x] |
| 暂定管理费(万元) | `:263-269`、`:1059-1063` | 非必填 | [x] |
| 管理费收缴约定 | `:270-276`、`:1064-1068` | 非必填 textarea | [x] |
| 公司实验母体资质管理费率 | `:280-286`、`:1069-1074` | 默认 `'0'`，非必填 | [x] |
| 母体资质管理费(万元) | `:287-293`、`:1075-1080` | 默认 `'0'`，非必填 | [x] |
| 办外经证费率 | `:294-300`、`:1081-1086` | 默认 `'0'`，非必填 | [x] |
| 应缴外经证费用(万元) | `:301-307`、`:1087-1092` | 默认 `'0'`，非必填 | [x] |
| 其他 | `:308-314`、`:1093-1097` | 非必填 | [x] |
| 投标保证金(万元) | `:315-321`、`:1098-1103` | 默认 `'0'`，非必填 | [x] |
| 履约保证金(万元) | `:322-328`、`:1104-1109` | 默认 `'0'`，非必填 | [x] |
| 农民工工资保证金(万元) | `:329-335`、`:1110-1115` | 默认 `'0'`，非必填 | [x] |
| 农民工权益保证金 | `:336-342`、`:1116-1120` | 默认 `'0'`，非必填 | [x] |
| 银行保函 | `:343-349`、`:1121-1125` | 默认 `'0'`，非必填 | [x] |

### 4.5 公司派驻管理人员 / 工程变更价格 / 产值 / 成本预算 / 主材用料

| 区块 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 派驻管理人员表格 | `:350-391`、`:1272-1281` | 列：派驻人员/联系电话/进场时间/退场时间/工资标准(公司应收)/工资标准(公司实发)/派驻人员工资收入情况/操作；新增、删除（确认后删）；日期控件改 `el-date-picker` | [x] |
| 派驻人员校验 | `:1807-1833`、`:1812` | 姓名必填；电话正则 `^((\+?[0-9]{1,4})|(\(\+86\)))?(13[0-9]|14[57]|15[012356789]|17[03678]|18[0-9])\d{8}$`；错误文案“请填写派驻人员！”“公司派驻管理人员的联系电话不正确！” | [x] |
| 工程变更价格表格 | `:392-421`、`:1303-1312` | 列：变更时间/变更原因/变更费用/备注/操作；新增、删除；保存校验时间、原因、费用完整 | [x] |
| 产值情况表格 | `:422-450`、`:1282-1290` | 列：产值月份/产值/计量/实际支付工程款(元)/操作；产值月份 `YYYY-MM` | [x] |
| 开累产值/累计计量/累计支付 | `:451-471`、`:1391-1414` | 只读自动合计：产值、计量、实际支付分别求和并 `toFixed(2)` | [x] |
| 成本预算-人工费 | `:482-512`、`:990-1005` | 合同图纸数量/变更数量/备注 3 字段 | [x] |
| 成本预算-机械费 | `:513-538`、`:1006-1021` | 合同图纸数量/变更数量/备注 3 字段 | [x] |
| 成本预算-材料费 | `:539-564`、`:1022-1037` | 合同图纸数量/变更数量/备注 3 字段 | [x] |
| 成本预算-其他费 | `:565-590`、`:1038-1053` | 合同图纸数量/变更数量/备注 3 字段 | [x] |
| 主材用料表格 | `:591-633`、`:1291-1302` | 列：名称/类型/单位/合同图纸数量/变更数量/备注/操作；类型字典 `metericalType`、单位字典 `unit`；新增、删除 | [x] |
| 项目说明 | `:648-678`、`:1126-1149` | 项目设立银行账户情况说明 / 网银开通情况 / 公司配发项目用章 / 项目备注说明，textarea maxlength=1000 | [x] |
| 项目附件 | `:679-700`、`:1570-1624` | 按附件类型分组；上传（多选）/预览/下载/删除；附件类型弹窗从字典 `attachType` 选择 | [x] |
| 附件上传 | `:1604-1624` | 旧 `util.uploadFile(Constant.apiBaseUrl + '/upload')` → 新仓 `uploadAttachmentApi`（`POST /upload`，字段 `file`） | [x] |
| 附件下载/预览 | `:1595-1602` | 旧 `util.downLoadFile` / `util.previewFile` → 新仓 `useProjectFileActions`（`src/api/file` 链路，无明文 token） | [x] |
| 金额万元提示模态 | `:714-717`、`:764` | 旧 `limitModal` 定义但全页无触发点（死代码）→ 新仓不迁移 | [x] |

---

## 五、项目详情（`/project/detail` → `ProjectDetailView.vue`）

对照旧 `src/views/project/Detail.vue:1-3007`。

### 5.1 顶部动作与页签

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 保存 | `:6-9` | `!isScan && switchType==1` 显示保存 | [x] |
| 删除 | `:10-12` | 有 `projectId>0` 显示删除，确认后 `GET /project/build/remove` | [x] |
| 页签组 | `:15-22` | 项目台账(7) / 项目详情(1) / 保证金查询(2) / 合同台账查询(3) / 发票台账查询(4) / 项目资金台账查询(5)；新仓用 `el-tabs` 等价实现 | [x] |
| 只读判定 | `:2138-2140` | `route.query.isScan==1` 只读 | [x] |
| 初始加载 | `:2180-2230` | 字典 `qualityRequirement`/`projectProperty`/`attachType`/`metericalType`/`unit`、省份、项目详情、冻结数据、产值统计、总台账 | [x] |
| 无 projectId | `:2213-2222` | 取 `userInfo.provinceId` 初始化省市区，无保存/删除按钮 | [x] |

### 5.2 项目详情表单（switchType=1）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 字段集合 | `:26-705` | 与 `Edit.vue` 项目基本信息/投标人员/变更人员/项目内容/承包方/管理费/费用明细/保证金/派驻人员/变更价格/产值/成本预算/主材/项目说明/附件完全一致，复用同一套字段组件；只读态显示纯文本 | [x] |
| 派驻人员 | `:363-407` | 表格同上；详情只读时显示文本 | [x] |
| 价格变更 | `:408-440` | 表格同上 | [x] |
| 产值情况 | `:441-490` | 表格 + 开累产值/累计计量/累计支付自动合计 | [x] |
| 主材用料 | `:600-642` | 表格同上；类型/单位显示名称 | [x] |
| 项目附件 | `:674-703` | 附件分组预览/下载，只读无删除上传 | [x] |
| 保存载荷 | `:2813-2907` | `projectBase` + `projectManagePersons` + `projectPriceChanges` + `outputLists` + `materialCostLists` + `atts`；旧 Detail 含 materialCostLists，Edit 不含（差异 #12） | [x] |

### 5.3 项目台账（switchType=7）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询条件 | `:885-944` | 起始日期/截至日期（`vue-datepicker-local`→`el-date-picker`）、合同名称、合同大类（1工费/2材料费/3机械费/4其他费）、合同类别（1物资采购合同/2上述其他合同/3劳务分包类/4其合同）、查询/重置 | [x] |
| 固定汇总卡片 | `:945-1047` | 项目名称/所在地/中标时间/中标价/决算价/开累完成产值/开累完成比例/开累批复计量/开累支付/人工费/材料费/机械费/其他费/法务案件数量/冻结金额 | [x] |
| 开累比例 | `:2103-2110` | `((output/100)/bidPrice).toFixed(2) + '%'`；bidPrice 为 0 时新仓返回 `0.00%` 防 NaN | [x] |
| 法务跳转 | `:2410-2414` | 案件数量点击跳 `/project/legal?projectId=` | [x] |
| 合同跳转 | `:2415-2429` | 合同名→`/project/contractTest?projectId=`；应税服务名→`/project/invoicepay?projectId=`；供应金额→`/project/materialPurchase?projectId=` | [x] |
| 总台账表格 | `:1049-1103` | 列：合同名称/合同大类/签约方/合同含税暂估总价款/实际到货数量/供应合计金额/应税服务商品名称/发票金额/结算单数量/结算单金额/讼诉时间/诉讼金额/冻结时间；分页 | [x] |
| 查询接口 | `:2572-2599,2622-2639` | `POST /project/build/getProjectAllData` + `GET /project/build/getOutputStat` | [x] |

### 5.4 台账页签（switchType=2/3/4/5/6）

| 页签 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 保证金查询 | `:707-734`、`:2466-2492` | 表格列 `fieldsDeposit`（`:1848-1860`）；`POST /project/finance/pageDeposit`；导出 `GET /project/finance/outPutDeposit`（Blob） | [x] |
| 项目资金台账 | `:737-765`、`:2527-2541` | 表格列 `fieldsAccount`（`:1869-1884`）；`POST /project/finance/pageAccount`；导出 `GET /project/finance/outPutAccount`（Blob） | [x] |
| 合同台账 | `:767-814`、`:2543-2556` | 列 `fieldsContract`（`:1899-1934`），含品种/数量/单价多行嵌套；`POST /project/contract/pageContract`；导出 `GET /project/conbook/exportConbook`（Blob） | [x] |
| 发票台账 | `:816-845`、`:2558-2570` | 列 `fieldsInvoices`（`:1938-1964`）；`POST /project/invoice/getInvoice`；旧导出按钮误调合同导出（无发票导出接口）→ 新仓不显示该导出按钮（旧 bug 修复已记录） | [x] |
| 物资结算单 | `:847-876`、`:2601-2615` | 列 `fieldsMaterial`（`:1975-1993`）；`POST /project/goosPur/pageGoodsPur`；旧无页签入口（switchType=6 不可达）→ 新仓保持数据能力不新增可见页签，差异说明记录 | [x] |
| 分页 | `:714-733` 等 | 上页/下页、页码跳转、每页条数、总条数 | [x] |

### 5.5 弹窗与修改记录

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 派驻人员弹窗 | `:1118-1147` | 新增/编辑派驻人员（旧 `showManagePersonsModal` 但模板未引用编辑入口）；新仓保留行内编辑，不迁移死弹窗 | [x] |
| 价格变更弹窗 | `:1148-1165` | 旧 `showPriceChangesModal` 无触发入口；新仓保留行内编辑，不迁移死弹窗 | [x] |
| 附件类型弹窗 | `:1166-1174` | 选择附件类型，确认后加入附件分组 | [x] |
| 材料清单弹窗 | `:1184`、`show/MaterialsList.vue:1-258` | `MaterialsWindowDialog.vue`：`POST /project/build/getMaterialWindow`，列：名称/类型/图纸应耗量/实耗量；单选；分页；修复规格型号输入绑定（见 §十三） | [x] |
| 人机材其他费明细弹窗 | `:1185-1190`、`:2263-2274` | `POST /project/build/getWindowData` 传 `{projectId, contractBigCategory}`，展示“累计收到发票金额” | [x] |
| 修改记录列表 | `:2040-2048`（fieldsLog 死配置）、`:2166-2179`（mapActions）、`:2509-2525`（scanLogDetail） | 任务卡要求修改记录对比；旧列表接口 `GET /project/build/listProjectRec?projectId=` 已存在但页面未接线；新仓补“修改记录”弹窗列出 `projectName/modifyUserName/modifyTime`，点击 `POST /project/build/getProjectRec`（`seqId`）查看快照 | [x] |
| 冻结数据 | `:2225-2228` | `GET /project/build/getFrozenData?projectId=`；旧 `res.data.data.frozenNum` 双层取值错误 → 新仓按 payload `{frozenNum, frozenAccount}` 读取（差异 #11） | [x] |
| 万元提示弹窗 | `:1177-1182` | 旧 `limitModal` 死代码，无触发点 → 不迁移 | [x] |
| 关联流程 | `:713`、`:1183` | 旧 Edit 仅渲染 `RelaProc` 组件、无打开入口（`showRelaProcModal` 无赋值，死代码），Detail 已注释；新仓不迁移该死入口（任务卡未要求，差异说明记录） | [x] |

---

## 六、项目详情首页（`/project/detailIndex` → `ProjectDetailIndexView.vue`）

对照旧 `src/views/project/ProjectDetail.vue:1-452`。

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询-项目名称 | `:8-22` | `param.projectName` 关键字查询 | [x] |
| 高级筛选 | `:32-147` | 项目经理、项目总工、承包责任人、省内外、项目归属地、中标年、工程状态、登记日期起止（无项目类别多选） | [x] |
| 新增项目 | `:25-28,435-437` | 跳 `/project/detailProjectEdit`（无 projectId，新增） | [x] |
| 列表列 | `:258-263` | 项目名称 / 登记人 / 登记日期 / 操作 | [x] |
| 查看项目 | `:171-178,439-443` | 跳 `/project/detailProjectEdit?projectId=<id>&readMode=0` | [x] |
| 编辑项目 | `:176-178,439-443` | 跳 `/project/detailProjectEdit?projectId=<id>&readMode=1` | [x] |
| 分页 | `:184-222` | 上页/下页、页码跳转、每页条数 | [x] |
| 接口 | `:303-320,379-414` | `POST /project/build/page`，复用 `pageBuildProjectApi`；查询参数同列表 | [x] |
| 死计算清理 | `:341-343` | 旧 `hasContract` 引用未定义 `existType`（未被模板使用）→ 新仓不迁移 | [x] |
| 日期控件 | `:118-135` | `vue-datepicker-local` 未注册（`LI-024`）→ 新仓 `el-date-picker` | [x] |

---

## 七、项目详情分项管理（`/project/detailProjectEdit` → `ProjectSubItemManageView.vue`）

对照旧 `src/views/project/projectEdit.vue:1-119` 及 `src/views/project/manageSubItem/`。

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 页签外壳 | `projectEdit.vue:5-62` | 7 个按钮：基本信息 / 成本/工作量清单 / 材料清单 / 合同列表 / 对上成本数据 / 对下成本数据 / 法务详情；默认基本信息 | [x] |
| 动态组件 | `projectEdit.vue:60-62,66-110` | 按 `switchType` 切换子组件，`projectId` 由 query 透传 | [x] |
| 基本信息 | `manageSubItem/BasicInfo.vue:1-350` | 按后端 `ProjectFormInfoDto` 实际字段实现：项目名称、项目归属地省市区、详细地址、项目性质/技术等级、项目类别/运营方式、中标日期/价格、业主方、承包责任人及电话、合同计划开工日期、合同工期、项目状态、竣工日期、备注；旧模板重复错绑的「合同计划交工日期/实际开工日期/已开工天数/决算价」无后端字段，不迁移（详见 §十三 #12）；旧未接后端、日期组件未注册（`:74`）→ 新仓接 `GET /project/detail/get/formInfo`、`POST /project/detail/update/formInfo`，日期 `el-date-picker` | [x] |
| 成本与工作表 | `manageSubItem/CostAndWorkTable.vue:1-669` | Excel 上传、章节类目/子目名称查询、重置、添加行、行内编辑/完成/取消/删除、展开材料/人工/机械明细、分页；`POST /billOfCostExcel/excel/upload`、`/pageList`、`/addRow`、`/deleteRow` | [x] |
| 材料清单 | `manageSubItem/BillOfMaterials.vue:1-269` | 材料名称查询/重置、详单/归总切换、排序（数量/单价/合价）、分页；`POST /billOfCostExcel/billOfMaterialPageList`、`/billOfMaterialGroup` | [x] |
| 合同列表 | `manageSubItem/Contract.vue:1-428` | 合同编号/名称/签约方/费用归集/合同类别/执行状态筛选；列：合同附件/成本费用归集/合同类别/合同名称/合同编号/签约方及负责人/合同暂估含税总价款/签约日期/生效日期/合同期限/执行状态；附件预览/下载；排序、分页；`POST /busi/pccrecord/getContractList` | [x] |
| 对上成本数据 | `manageSubItem/UpStreamCost.vue:1-15` | 旧仅 `<p>对上成本数据</p>` 静态占位；新仓保留汇总占位与跳转入口 | [x] |
| 对下成本数据 | `manageSubItem/DownStreamCost.vue:1-13` | 旧仅 `<p>对下成本数据</p>` 静态占位；新仓保留汇总占位与跳转入口 | [x] |
| 法务详情 | `manageSubItem/LegalCase.vue:1-13` | 旧仅 `<p>法务管理</p>` 静态占位；新仓保留汇总占位与 `/project/legal?projectId=` 跳转 | [x] |
| 只读态 | `projectEdit.vue:99-109` | 旧未使用 `readMode`；新仓按 `readMode=1` 可编辑、`readMode=0` 只读、无 readMode 默认新增可编辑 | [x] |

---

## 八、`LI-024` 与 `LI-111` 专项落实

| 编号 | 旧问题依据 | 新仓落实 | 打勾 |
|---|---|---|---|
| `LI-024` / `LI-111` ② | `ProjectDetail.vue:118,129`、`manageSubItem/BasicInfo.vue:74` 使用 `<vue-datepicker-local>` 未 import/注册（任务卡写 `ProjectDetail.vue:46`、`BasicInfo.vue:28,39`，实测行号以本表为准） | 新仓全模块零 `vue-datepicker-local`，统一 `<el-date-picker>`；日期格式 `YYYY-MM-DD`，月份 `YYYY-MM` | [x] |
| `LI-111` ① | `Detail.vue` 3007 行、`Edit.vue` 1893 行 | 拆分为 ≤400 行组件与纯函数；`pnpm lint` 通过 `max-lines`；测试内附行数扫描 | [x] |
| `LI-111` ③ | `show/MaterialsList.vue:15` 规格型号/主材名称输入误绑 `param.contractName`，`:115` 传 `typeName`（后端实际过滤键 `metericalType`） | `MaterialsWindowDialog.vue` 输入 `v-model="param.typeName"`，API 层映射请求体 `metericalType`；搜索实际生效 | [x] |
| `LI-111` ④ | `CostAndWorkTable.vue:596-601` 手写 XHR 上传并硬编码 `path:'/auth/login'`；`Index.vue:569-579`、`Detail.vue:2487-2507` 导出直拼 `?token=` | 上传统一 `uploadCostExcelApi`/`uploadFiles`；导出统一 `downloadAndSaveBlob`；全模块无 `window.open(...token=...)`、无视图 `new Blob(`、无硬编码登录地址 | [x] |

---

## 九、接口契约清单

| 序 | 接口函数（`src/api/project/core.ts`） | 方法/路径 | 请求参数 | 响应/说明 | 旧源码/后端依据 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `getProjectApi` | GET `/project/build/get` | `projectId` | `{ projectBase, projectManagePersons, projectPriceChanges, outputLists, materialCostLists, atts }` | `store/modules/project/index.js:46-48`；`BuildProjectController.java:179-185` | [x] |
| 2 | `saveProjectApi` | POST `/project/build/save` | `BuildProjectExtend` | 新项目 ID | `:36-38`；`BuildProjectController.java:68-72` | [x] |
| 3 | `updateProjectApi` | POST `/project/build/update` | `BuildProjectExtend` | Result | `:40-43`；`:80-84` | [x] |
| 4 | `removeProjectApi` | GET `/project/build/remove` | `projectId` | Result | `:26-29`；`:141-154` | [x] |
| 5 | `removeBatchProjectApi` | POST `/project/build/removeBatch` | `number[]` | Result | `:30-33`；`:163-172` | [x] |
| 6 | `exportProjectApi` | GET `/project/build/outPutProject` | 查询参数（含 pageNo/pageSize） | Blob xls“项目清单” | `Index.vue:569-580`；`:194-221` | [x] |
| 7 | `getProjectFrozenDataApi` | GET `/project/build/getFrozenData` | `projectId` | `{ frozenNum, frozenAccount }` | `Detail.vue:2225-2228`；`:372-375` | [x] |
| 8 | `getProjectOutputStatApi` | GET `/project/build/getOutputStat` | `projectId/startTime/endTime` | `{ output, metering, realrojectfunds }` | `Detail.vue:2622-2639`；`:330-344` | [x] |
| 9 | `getProjectAllDataApi` | POST `/project/build/getProjectAllData` | `{pageNo,pageSize,projectId,contractName,contractBigCategory,contractCategory}` | PageInfo | `Detail.vue:2572-2599`；`:362-365` | [x] |
| 10 | `getProjectWindowDataApi` | POST `/project/build/getWindowData` | `{projectId,contractBigCategory}` | `{ account }` | `Detail.vue:2263-2274`；`:357-360` | [x] |
| 11 | `getProjectMaterialWindowApi` | POST `/project/build/getMaterialWindow` | `{projectId,metericalType,pageNo,pageSize}` | `{pageInfo}` | `show/MaterialsList.vue:210-223`；`:346-350` | [x] |
| 12 | `listProjectRecApi` | GET `/project/build/listProjectRec` | `projectId` | 修改记录列表 | `store:50-53`；`:238-260` | [x] |
| 13 | `getProjectRecApi` | POST `/project/build/getProjectRec` | `seqId` | 修改快照 | `store:55-58`；`:267-271` | [x] |
| 14 | `listProjectProcApi` | GET `/project/build/listBidProc` | `projectId` | 关联流程列表 | `store/modules/flow/index.js:88-90`；`:228-232` | [x] |
| 15 | `pageProjectDepositApi` | POST `/project/finance/pageDeposit` | `{pageNo,pageSize,projectId}` | PageInfo | `Detail.vue:2466-2477`；`ProjectFinanceController.java:141-166` | [x] |
| 16 | `exportProjectDepositApi` | GET `/project/finance/outPutDeposit` | 无 | Blob xls“项目保证金” | `Detail.vue:2487-2492`；`:175-187` | [x] |
| 17 | `pageProjectAccountApi` | POST `/project/finance/pageAccount` | `{pageNo,pageSize,projectId}` | PageInfo | `Detail.vue:2527-2541`；`:346-364` | [x] |
| 18 | `exportProjectAccountApi` | GET `/project/finance/outPutAccount` | 无 | Blob xls“项目台帐” | `Detail.vue:2493-2498`；`:373-385` | [x] |
| 19 | `pageProjectContractApi` | POST `/project/contract/pageContract` | `{pageNo,pageSize,projectId}` | PageInfo | `Detail.vue:2543-2556`；`ProjectContractController.java:88-110` | [x] |
| 20 | `exportProjectContractApi` | GET `/project/conbook/exportConbook` | `projectId` | Blob xls | `Detail.vue:2499-2508`；`ProjectConbookController.java:450-475` | [x] |
| 21 | `pageProjectInvoiceApi` | POST `/project/invoice/getInvoice` | `{pageNo,pageSize,projectId}` | PageInfo | `Detail.vue:2558-2570`；`ProjectInvoicePayController.java:63-95` | [x] |
| 22 | `pageProjectGoodsPurApi` | POST `/project/goosPur/pageGoodsPur` | `{pageNo,pageSize,projectId}` | PageInfo | `Detail.vue:2601-2615`；`ProjcetGoodsPurController.java:56-81` | [x] |
| 23 | `getProjectFormInfoApi` | GET `/project/detail/get/formInfo` | `projectId` | `ProjectFormInfoDto` | `BasicInfo.vue` 未接线；`ProjectDetailController.java:82-116` | [x] |
| 24 | `updateProjectFormInfoApi` | POST `/project/detail/update/formInfo` | `ProjectFormInfoDto` | Result | 同上；`:74-80` | [x] |
| 25 | `uploadProjectCostExcelApi` | POST `/billOfCostExcel/excel/upload` | multipart `file` + `projectId` | `{importedCount,totalRowCount,skippedRowCount}` | `CostAndWorkTable.vue:487-508`；`BillOfCostsExcelController.java:49-80` | [x] |
| 26 | `pageProjectCostWorkApi` | POST `/billOfCostExcel/pageList` | `{pageNo,pageSize,projectId,chapterCategory,subItemDescription}` | PageInfo | `CostAndWorkTable.vue:414-423`；`:155-165` | [x] |
| 27 | `saveProjectCostRowApi` | POST `/billOfCostExcel/addRow` | `ProjectWorkItems` | Result | `CostAndWorkTable.vue:344-360`；`:167-177` | [x] |
| 28 | `deleteProjectCostRowApi` | POST `/billOfCostExcel/deleteRow` | 裸 `rowId` | Result | `CostAndWorkTable.vue:380-397`；`:179-183` | [x] |
| 29 | `pageProjectBillMaterialApi` | POST `/billOfCostExcel/billOfMaterialPageList` | `{pageNo,pageSize,projectId,searchMaterialName,sortBy,sortOrder}` | PageInfo | `BillOfMaterials.vue:237-252`；`:187-196` | [x] |
| 30 | `pageProjectBillMaterialGroupApi` | POST `/billOfCostExcel/billOfMaterialGroup` | 同上 | PageInfo | 同上；`:201-211`（后端标 `@Deprecated`，仅按旧契约保留） | [x] |
| 31 | `pageProjectSubItemContractApi` | POST `/busi/pccrecord/getContractList` | `{pageNo,pageSize,projectId,contractNumber,contractName,signer,contractBigCategory,contractCategory,contractExecutionStatus,sortBy,sortOrder}` | PageInfo | `Contract.vue:319-342` | [x] |
| 32 | 复用 `listProvinceApi` / `listSubAreaApi` | GET `/sys/area/listProvince`、`/sys/area/listSubArea` | `upAreaId` | `AreaItem[]` | `Edit.vue:1436,1633-1647`；`src/api/system/entConfig.ts:257-268` | [x] |
| 33 | 复用 `uploadAttachmentApi` | POST `/upload` | multipart `file` | 文件元数据 | `Edit.vue:1604-1624`；`src/api/file/index.ts:41-59` | [x] |

---

## 十、权限、按钮与导出/上传/下载

| 项 | 旧源码依据 | 新仓实现 | 打勾 |
|---|---|---|---|
| 列表导出 | `Index.vue:161-163` | 按钮“导出”常显（旧版无按钮级权限），Blob 下载 | [x] |
| 列表新增 | `Index.vue:164-166` | 维护模式可见，跳 `/project/edit`；`project:build:save` 权限（后端码） | [x] |
| 列表批量删除 | `Index.vue:167-174` | 维护模式可见，无勾选禁用，`project:build:remove` 权限 | [x] |
| 列表单条删除 | `Index.vue:238-240` | 维护模式行操作，权限同批量 | [x] |
| 编辑保存 | `Edit.vue:6-9` | 只读态隐藏，`project:build:save` / `project:build:update` 权限（后端码） | [x] |
| 详情保存/删除 | `Detail.vue:6-12` | 只读/无 projectId 隐藏保存；删除按钮常显（旧版无按钮级权限），后端接口仍按 `project:build:remove` 校验 | [x] |
| 附件上传 | `Edit.vue:686-688` | `el-upload` 多选，`POST /upload` | [x] |
| 附件下载 | `Edit.vue:696` | `useProjectFileActions.download`，同源免登预览链路 | [x] |
| 附件预览 | `Edit.vue:691-694` | `useProjectFileActions.preview`，`/onlinePreview` 同源 | [x] |
| 成本表上传 | `CostAndWorkTable.vue:487-508` | 仅 `.xls/.xlsx`，`uploadProjectCostExcelApi` | [x] |
| 成本表导出 | 旧无导出 | 新仓无成本表导出（任务卡 `outPutMaterialWindow` 不存在，不臆造） | [x] |
| 保证金/资金/合同导出 | `Detail.vue:2487-2508` | `downloadAndSaveBlob` 三个导出函数 | [x] |
| 打印 | 旧项目页无打印 | 无打印按钮（D14 H5/打印由流程框架承接） | [x] |

---

## 十一、单元测试覆盖清单

| 测试文件 | 覆盖点 | 打勾 |
|---|---|---|
| `tests/unit/modules/project-core/useProjectCorePure.spec.ts` | 模式判定、查询构建、状态/省内外标签、地址拼接、表单校验、人员/价格校验、产值合计与比例、其他类别拆分回填、材料查询映射、缓存读写 | [x] |
| `tests/unit/modules/project-core/projectCoreViews.spec.ts` | 7 路由注册、列表查询/维护/删除/导出、编辑新增/回填/校验/省市区/附件、详情冻结/产值/台账/保存/删除、详情首页跳转、7 子页签、成本表 CRUD、材料清单、合同列表 | [x] |
| `projectCoreViews.spec.ts` LI 回归 | 零 `vue-datepicker-local`、零 `window.open(...?token=)`、零视图 `new Blob(`、`typeName`→`metericalType`、文件行数 ≤400 | [x] |
| 后端独立性 | 全部接口经 `httpClient.defaults.adapter` mock，不依赖本机后端（D19） | [x] |

---

## 十二、行数与门禁自查

| 项 | 标准 | 实测/打勾 |
|---|---|---|
| 单文件行数 | 所有 `src/modules/project-core/**`、`src/api/project/core*.ts` 去空行/注释 ≤400 | [x]（实测最大 384 行：`views/ProjectDetailView.vue`） |
| 页面零直调 axios | 视图/组件不 import `axios`、不 import `@/core/http` | [x] |
| 颜色令牌 | 无十六进制/rgb/rgba/hsl 硬编码（`pnpm check:colors` 通过） | [x] |
| 格式 | `pnpm format:check` 通过 | [x] |
| 类型 | `pnpm typecheck` 0 error | [x] |
| Lint | `pnpm lint` 0 error、无新增 warning、无 `eslint-disable` | [x] |
| 构建 | `pnpm build` 成功 | [x] |
| 全量门禁 | `pnpm verify` 退出码 0 | [x] |

---

## 十三、任务卡与旧源码/后端契约差异说明（D22 备注）

| # | 任务卡表述 | 实测依据 | 本卡采用与理由 |
|---|---|---|---|
| 1 | `/project/build/listProjectProc` | 后端 `BuildProjectController.java:228-232` 实际 `GET /project/build/listBidProc` | 采用真实路径 |
| 2 | 删除 `POST /project/build/remove` | `BuildProjectController.java:141` 为 `@GetMapping` | 采用 GET，契约零改动 |
| 3 | `GET /project/build/getProjectRec?recId` | `BuildProjectController.java:267-271` 为 `@PostMapping`，参数 `seqId` | 采用 POST + `seqId` |
| 4 | `outPutWindowData` / `outPutMaterialWindow` / `saveOutputValue` / `get/basicInfo` / `save/basicInfo` | 后端均不存在；同类真实接口为 `getWindowData` / `getMaterialWindow` / `ProjectDetailController.get/formInfo` / `update/formInfo` | 仅封装真实存在接口，不臆造 |
| 5 | `MaterialsList.vue:15` 规格型号绑 `param.typeName`，`:115` 读取 `typeName` | 旧 `MaterialsList.vue:15` 实际绑 `param.contractName`；`:163-165` 只定义 `typeName` 未使用；后端 `StmProjectBaseMapper.xml:361-363` 过滤键为 `metericalType` | UI 绑 `typeName`，API 映射 `metericalType`，搜索真正生效 |
| 6 | `LI-111④` 称 `CostAndWorkTable.vue:199,289` 手写 Blob 下载与 `location.href='/#/auth/login'` | 实测 `CostAndWorkTable.vue:596-601` 为硬编码登录跳转；该文件无 Blob 下载；导出明文 token 在 `Index.vue:569-579`、`Detail.vue:2487-2507` | 按问题实质整改：上传/下载统一 API 层 |
| 7 | 任务卡 §6.1 列表筛选项 `projectNo` / `projectSite` / `manageMode` / `projectStatus` / `projectType` / `creator` / 合同金额区间 | 旧 `Index.vue:291-305,489-512` 与 `StmProjectBaseMapper.xml:96-163` 无这些字段/参数 | 按旧源码与后端实际实现，不新增无依据筛选 |
| 8 | `v-permission="'project:maintain:delete'"` | 后端 `BuildProjectController.java:142,164` 权限码为 `project:build:remove`；旧 UI 无按钮级权限 | 数组兼容两套码 |
| 9 | `/project/maintain` 无 query 时的模式 | 旧 `Index.vue:446-448` 只读 query，访问 `/project/maintain` 会错走查询模式 | 按任务卡意图修复为路径兜底，作为候选旧问题上报 |
| 10 | `ProjectDetail.vue:46` / `BasicInfo.vue:28,39` 日期控件 | 实测 `ProjectDetail.vue:118,129` / `BasicInfo.vue:74` 使用 `vue-datepicker-local`，均未 import/注册 | 统一 `el-date-picker`，行号以实测为准 |
| 11 | 详情页“统计看板/卡片穿透弹窗”描述 | 旧 `Detail.vue` 实为“项目台账”页签顶部固定汇总卡片 + 多个台账表格 + 材料/明细弹窗 | 按旧页面结构与功能实现，命名采用 `ProjectDetailSummaryCards` / `ProjectDetailWindowDialog` / `MaterialsWindowDialog` |
| 12 | `BasicInfo` 基本信息接口 | 旧 `BasicInfo.vue` 无任何后端调用，字段重复错绑（`:113,120,136` 均绑 `form.openDate`；`:143,178` 均绑 `form.period`） | 新仓接真实 `get/formInfo`/`update/formInfo` 并修正错绑；作为候选旧问题上报 |
| 13 | 旧 `Detail.vue:2226` 冻结数据 | `httpCall` 已返回 Result 本体，`res.data` 即 payload；旧 `res.data.data.frozenNum` 多套一层 | 新 API 直接返回 payload，修复为 `res.frozenNum`；作为候选旧问题上报 |
| 14 | 旧 `Edit.vue` 编辑态子表 | `Edit.vue` 未加载 `outputLists`/`materialCostLists`，保存也未提交 `materialCostLists`，修改会覆盖丢失 | 新仓加载并提交两子表；作为候选旧问题上报 |

---

## 十四、未验证说明

| 项 | 说明 | 打勾 |
|---|---|---|
| 真实后端联调 | 本卡未连接本机后端（D19：由 Owner 启动非生产 profile），所有接口仅经 Vitest axios adapter mock 验证；运行时真实响应结构、权限菜单数据未实测 | [x] |
| E2E | 任务卡验证命令不含 `pnpm test:e2e`；未执行 Playwright | [x] |
| 视觉验收 | 旧页面为 BootstrapVue 旧样式，新仓为 Element Plus + 设计令牌；未做像素级视觉对比，留待 Owner 阶段验收 | [x] |
| 旧仓脏改动 | 旧前端既存脏改动不属于本卡，未清理、未覆盖、未提交 | [x] |

---

## 十五、核对汇总

- 条目总数：241 项，全部 `[x]`（241/241）。
- 开发完成后逐项复核：**全部通过**。
- 差异条目：均在上表「§十三 差异说明」列明依据，按 `D22` 口径可打勾。
