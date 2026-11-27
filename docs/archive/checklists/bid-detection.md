# 投标管理与检测业务管理迁移核对表（T-0030）

> **任务卡**：`docs/tasks/T-0030.md`
> **任务分支**：`feat/T-0030-bid-detection`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0030`
> **参照旧前端基准 commit**：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（只读路径 `D:\hf-project\oa\frontend`，开工时实测 `master` HEAD 一致）
> **新仓基线 commit**：`6584516bcbc6223d808d907730c105a802b0e8d4`（`main`）
> **路由范围**：`/bid/*` 6 条 + `/detectionServiceManagement/*` 3 条，共 **9 条**（挂组件页面 6 个 + 重定向 3 条）
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。
> **实现口径**：任务卡 §6 的字段/接口描述与实测旧源码存在系统性偏差（见第十一节），本卡一律以**实测旧源码**为接口契约与行为依据（`AGENTS.md` §5.2 即时对齐、§6 接口契约零改动、`D22`）。

---

## 一、路由与页面清单

| # | 路由路径 | 路由名称 | 页面标题 | 旧前端文件（实测路径:行） | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/bid` | `BidRoot` | 投标管理 | `src/router/bid/index.js:7-17`（根 redirect `/bid/index`） | 重定向至 `/bid/manage`（`LI-109①`） | [x] |
| 2 | `/bid/index` | `BidIndexRedirect` | 投标 | `src/views/bid/Index.vue:1-18`（18 行 `<div>我是bid页面</div>` 空占位） | 重定向至 `/bid/manage`（`LI-109①`） | [x] |
| 3 | `/bid/manage` | `BidManage` | 投标项目管理 | `src/views/bid/Manage.vue:1-355` | `src/modules/bid-detection/views/BidManageView.vue` | [x] |
| 4 | `/bid/log` | `BidLog` | 投标修改日志 | `src/views/bid/Log.vue:1-183`（静态壳） | `src/modules/bid-detection/views/BidLogView.vue`（`LI-109②`） | [x] |
| 5 | `/bid/detail` | `BidDetail` | 项目详情 | `src/views/bid/Detail.vue:1-750` | `src/modules/bid-detection/views/BidDetailView.vue`；命中 `ignoreAuthPage` 白名单（`meta.skipMenuAuth`） | [x] |
| 6 | `/bid/edit` | `BidEdit` | 项目修改 | `src/views/bid/Edit.vue:1-749` | `src/modules/bid-detection/views/BidEditView.vue`；命中 `ignoreAuthPage` 白名单（`meta.skipMenuAuth`） | [x] |
| 7 | `/detectionServiceManagement` | `DetectionRoot` | 检测业务管理 | `src/router/detectionServiceManagement/index.js:6-16`（根仅 router-view 容器，无 redirect） | 重定向至 `/detectionServiceManagement/index`（任务卡 §2 第 7 行授权） | [x] |
| 8 | `/detectionServiceManagement/index` | `DetectionIndex` | 首页 | `src/views/detectionServiceManagement/index.vue:1-296` | `src/modules/bid-detection/views/DetectionListView.vue` | [x] |
| 9 | `/detectionServiceManagement/detail` | `DetectionDetail` | 详情 | `src/views/detectionServiceManagement/detail.vue:1-425` | `src/modules/bid-detection/views/DetectionDetailView.vue` | [x] |

**免授权白名单核验**：`src/core/permission/whitelist.ts:31,62` 已含 `/bid/detail`、`/bid/edit`（旧 `Constant.js` 46 条白名单原样承接），新仓对应路由标记 `skipMenuAuth: true`（先例：`src/modules/car-qual/routes.ts:29-34`）。

---

## 二、投标项目管理（`/bid/manage`）

对照旧 `src/views/bid/Manage.vue:1-355` + `src/store/modules/bid/index.js:16-23` + `src/common/js/business/projectUtil.js:1-38`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选条件 | `:8-42` | 项目名称 `projectName`、项目编号 `projectCode`、项目类别 `projectCate`（字典）、登记人 `registrantName`、登记起始 `startTime`、登记结束 `endTime`；回车触发查询 | [x] |
| 项目类别字典 | `:231-233` | `getDictValByKeyCode('projectCate')` → 旧走 `/custom/dict/getDictValByKeyCode`（`store/modules/system/dict/index.js:191-198`）；option value 取 `item.keyValue`、展示 `item.valueName` | [x] |
| 常驻查询参数 | `:111-121` | `paramData` 恒带 `finishState: 1`、`pageNo: 1`、`pageSize: 10`，与筛选项合并后整体提交（空串一并提交，接口契约零改动） | [x] |
| 查询/重置 | `:264-273` | 查询回第 1 页并清空跳页输入；重置恢复 `paramData` 默认值后重查 | [x] |
| 分页接口 | `store/modules/bid/index.js:16-18` | `POST /busi/bid/page`（表单对象体）；响应 `PageInfo`（`list/total/pages`） | [x] |
| 工具栏 | `:51-53` | 「批量删除」按钮，未勾选时禁用 | [x] |
| 表格列 | `:172-184` | 勾选 `bidId`、项目类别 `projectCateName`、项目编号 `projectCode`、项目名称 `projectName`、招标人 `tenderee`、省份 `provinceName`、所在地 `cityName`、工程造价 `projectCost`、登记人 `registrantName`、登记时间 `createTime`、操作 `oprate`（**旧无序号列**） | [x] |
| 登记时间格式 | `:64` | `createTime` 截取 `yyyy-MM-dd`（旧 `dateFormat('yyyy-MM-dd')`） | [x] |
| 行内操作 | `:66-70` | 「修改」→ `/bid/edit?bidId=`；「查看关联流程」→ 弹窗；「删除」→ 确认后删除 | [x] |
| 项目名称跳转 | `:74-76` `:279-283` | 点击项目名称跳 `/bid/detail?bidId=` | [x] |
| 勾选语义 | `:302-317` | 复选框多选集合 `bidIds`；每次 `getList` 前清空 | [x] |
| 删除确认与接口 | `:319-337` | 批量文案「您确认要删除选中的数据?」、单条「您确认要删除该条数据?」；`POST /busi/bid/removeBid`，**请求体为裸 id 数组**（`store/modules/bid/index.js:21-23`，后端 `@RequestBody List<Long>`）；成功后清空勾选、`onReset` 重查、toast「删除成功！」 | [x] |
| 关联流程弹窗 | `:101` `:340-344` + `views/flow/base/rela_proc/RelaProc.vue:1-157` | `GET /busi/bid/listBidProc?bidId=`（旧 `store/modules/flow/index.js:83-85`）；列：流程类型/流程名称/流程标题/是否归档/发起人/发起时间；行点击跳 `${baseUrl}?wfInstId&procInstId&tacheCode&taskId&isH&userId`；标题「【项目名称】所关联项目」 | [x] |
| 起止联动 | `:195-208` | 开始晚于结束 → 清空开始并 warning「开始时间不能晚于结束时间」；结束早于开始 → 对称处理 | [x] |
| 查询条件缓存 | `:162-170` `:240-263` + `projectUtil.js:6-35` | 进入页读取 `projectSearchParams_manage` 合并默认查询；每次查询前逐键更新缓存 | [x] |
| 列表数据缓存 | `:168` `:259` | 进入页读取 `projectPageData_manage` 作首屏数据；查询成功后更新（从详情/修改返回时恢复） | [x] |
| 跳页输入 | `:83-90` `:236-239` | 页码输入 + 跳转按钮（越界禁用）；新仓由 `OaTable` 的 `jumper` 承接（`src/components/table/OaTable.vue:133-144`） | [x] |
| 条数展示 | `:93` | 「N条/页 \| 共 M 条」；新仓由 `OaTable` 分页 `total` 承接 | [x] |

---

## 三、投标修改日志（`/bid/log`，静态壳页保真 + `LI-109②`）

对照旧 `src/views/bid/Log.vue:1-183`（`name: 'licence'`，从 `licence/Search.vue` 复制的静态壳：`items: []`、`onSearch(){}`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选项 | `:8-37` | 项目编号、工程类型、修改人、项目名称、开始时间（date）、结束时间（date）共 6 项（旧多处绑定到同一变量，为静态壳特征） | [x] |
| 查询/重置按钮 | `:38-40` | 「查询」仅回第 1 页、不发请求（旧 `onSearch(){ this.currentPage = 1 }`）；重置按钮旧页没有，按新仓 `OaSearchBar` 规范补齐（仅清空本地筛选项） | [x] |
| 表格列 | `:110-116` | 项目类别、项目编号、项目名称、修改人、修改日期共 5 列，数据恒为空数组 | [x] |
| 分页 | `:48-57` | 上页/下页 + 「共 N 条」（总数为 0）；新仓由 `OaTable` 承接，其契约为 `total>0` 才渲染分页条 | [x] |
| `LI-109②` 提示 | 任务卡 §5.2 | 页面顶部醒目提示本页为静态壳 + 「前往投标项目管理（`/bid/manage`）」快捷跳转按钮 | [x] |
| 路由保留 | `src/router/bid/index.js:33-38` | 保留 `/bid/log` 路由记录，不 404 | [x] |

---

## 四、投标项目详情（`/bid/detail`，只读）

对照旧 `src/views/bid/Detail.vue:1-750` + 后端 `BidController.java:87-93`、`BidDto.java`、`StmBid.java`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 只读态 | `:471` | `isFormEdit: false` 恒只读；保存按钮在旧模板中被注释（`:8`），本页仅「返回项目列表」 | [x] |
| 初始化并行加载 | `:534-548` | 字典 `tenderMethod`、`projectCate` + 详情 `GET /busi/bid/getBid?bidId=`；字典完成后加载省份 `GET /sys/area/listProvince` | [x] |
| 城市联动 | `:553` `:629-636` | 依 `res.data.province` 调 `GET /sys/area/listSubArea?upAreaId=` | [x] |
| 立项主信息 | `:17-139` | 项目名称、登记人（`registrantName`）、项目编号、招标人、招标方式（字典）、项目类别（字典 + 「其他」附加输入）、工程造价（万元）、项目所在地（省/市）、开标时间、其他要求、项目概况、招标公告链接 | [x] |
| 「其他」类别回填 | `:579-586` | `projectCate` 含 `\|` 时拆分：`value=arr[0]`、附加输入展示 `arr[1]`（本卡统一为纯函数，三页一致） | [x] |
| 开标时间格式 | `:603-605` | 只读态 `util.format(value,'yyyy-MM-dd')` | [x] |
| 链接可访问判断 | `:138` `:513-522` | `isUrl` 正则通过时渲染「前往{url}」外链 | [x] |
| 招标公告截图 | `:142-159` | `attachs` 附件列表：点击文件名/「预览」→ `onlinePreview`；「下载」→ 同源免登下载；只读态不展示上传与删除 | [x] |
| 费用支出明细 | `:160-196` `:435-464` | 其他费用 `ohterFee`、费用收入 `costIncome`、合作方单位 `partnerUnit`、合作方联系人 `partnerRela`（来自 `outfee`） | [x] |
| 公章明细 | `:198-238` `:589-597` | `sealUses` 列表：申请时间 `sealUse.applyDate`、申请人 `sealUse.applyManName`、申请部门 `sealUse.orgName`、公章名称（`sealDescsName` 以两个空格拼接）、用途说明 `sealUse.useDesc`、附件 `fileInfos`（预览/下载） | [x] |
| 证照明细 | `:239-270` | `licUses` 列表：申请时间/申请人/申请部门/用途说明 + `licences` 表（证照名称 `ownerName_professionalName_cateName`、数量 `licenceNum`、是否需要原件 `needOriginal==1?'是':'否'`、备注 `remark`） | [x] |
| 金额万元提示 | `:488-496` | `String(projectCost).length>=5` 且无 `wfInstId` 时 warning「金额单位为万元，您确定输入金额正确吗？」 | [x] |
| 返回按钮 | `:7` `:730-734` | 「返回项目列表」→ `/bid/manage` | [x] |

---

## 五、投标项目修改（`/bid/edit`，可编辑）

对照旧 `src/views/bid/Edit.vue:1-749` + 后端 `BidController.java:132-138`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 编辑态 | `:470` | `isFormEdit: true`；保存按钮 `:disabled='!ok'`（`ok = validateForm(form)`） | [x] |
| 初始化 | `:535-548` `:550-595` | 字典 `tenderMethod`/`projectCate` + 省份 + `GET /busi/bid/getBid?bidId=`；`applyManName=registrantName`、`applyMan=registrant`；`wfBaseMsg`/`outfee` 子对象回填 | [x] |
| 省/市两级联动 | `:80-93` `:612-624` | 仅省/市两级下拉（`StmBid` 无县/详细地址字段；任务卡 §6.1.3 的三级联动+详细地址为偏差，见第十一节） | [x] |
| 开标时间 | `:94-101` `:587-590` | `el-date-picker`（旧 `vue-datepicker-local`，`YYYY-MM-DD`）；回填为 `YYYY-MM-DD` 字符串（新仓 `value-format` 契约，提交时再转时间戳） | [x] |
| 表单字段集 | `:318-465` | 与详情页同集合（第四表「立项主信息」+ 费用支出明细 + 公章/证照明细只读展示） | [x] |
| 「其他」类别 | `:596-609` `:696-704` | 选择含「其他」时展示附加输入；提交时 `projectCateName=otherProjectCate`；本卡补齐旧缺失的 `\|` 拆分回填（`LI-109③`） | [x] |
| 校验规则（6 个顶层字段） | `:350-356,362-368,384-390,391-397,412-418,419-425` + `validator.js:357-412,478-507` | `tenderee` required「招标人不能为空」；`projectName` required「项目名称不能为空」；`projectCost` required\|is_positive\|max_length(16)「工程造价必须为有效数字\|工程造价必须为有效数字\|工程造价超出范围」；`bidOpenDate` required「开标时间不能为空」；`projectOverview` required「项目概况不能为空」；`biddingUrl` required\|is_url「链接地址不能为空\|请输入正确的链接地址」 | [x] |
| 死校验说明 | `:435-463` | `outfee` 4 条 required 规则在旧页**不生效**（`validateForm` 仅遍历顶层、`formatField` 对 `outfee` 子字段名查找失败即 return）；新仓按旧有效行为实现，仅校验上 6 字段（候选旧问题上报） | [x] |
| 提交体组装 | `:679-710` | 展平表单值 + `outfee`/`wfBaseMsg` 子对象；`bidOpenDate` 转时间戳；`POST /busi/bid/updateBid` | [x] |
| 提交校验提示 | `:711-720` | 失败 toast 时长 `errMsg.length>12 ? 6000 : 3000`；成功 toast「修改成功！」后 `window.history.go(-1)`（新仓 `router.back()`） | [x] |
| 附件上传 | `:144-148` `:637-656` | 上传按钮（图片类型）→ `POST /upload`；上传后插入 `attachs`；编辑态可删除 | [x] |
| 返回按钮 | `:7` `:729-733` | 「返回项目列表」→ `/bid/manage` | [x] |

---

## 六、检测业务列表（`/detectionServiceManagement/index`）

对照旧 `src/views/detectionServiceManagement/index.vue:1-296` + 后端 `LabccController.java:121-140,189-197,199-257`、`StmLabCcMapper.xml:46-73`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 筛选条件 | `:5-58` `:135-144` | 项目名称 `projectName`、业务负责人 `projectLeader`、合同类别 `contractType`（`''/0合同/1委托单`）、业务状态 `projectFinishState`（`''/0进行中/1已结束`）、合同签订起始 `dateContractBegin`、结束 `dateContractEnd` + `pageNo/pageSize` | [x] |
| 列表接口 | `:225` | `POST /busi/lab/getList`（JSON 体，后端 `Map<String,String>`；mapper 条件键与旧传参逐字一致） | [x] |
| 表格列 | `:181-189` | 项目名称、合同类别、合同签订时间、项目金额 `totalServiceFee`、业务负责人、项目状态、操作 | [x] |
| 合同类别展示 | `:92-96` | `''→/`、`0→合同`、`1→委托单` | [x] |
| 业务负责人/签订时间空值 | `:80-83` `:97-100` `:230-234` | 空串展示 `/`；`dateContract` 非空时格式化 `yyyy-MM-dd` | [x] |
| 项目状态展示 | `:84-87` | `0→进行中`、`1→已结束` | [x] |
| 「查看详情」 | `:88-90` `:262-267` | 跳 `/detectionServiceManagement/detail?wfInstId=<row.wfInstId>` | [x] |
| 「结束项目」 | `:90` `:269-278` | 确认「结束后将无法继续提交该项目下检测合同审批流程」；`GET /busi/lab/finishProject?projectId=<row.wfInstId>`（**旧将 wfInstId 作 projectId 传，原样保留并上报**）；成功后刷新列表 | [x] |
| 导出明细表 | `:66-68` `:279-286` | `GET /busi/lab/detailDown`，参数为当前全部筛选项（旧 `obj2String(param)`）；`LI-109④`：旧 `window.open` + URL 明文 `?token=` → 新仓 `downloadAndSaveBlob`（token 请求头），文件名取响应头（后端下发「检测报告明细表.xlsx」） | [x] |
| loading 时序 | `:222-238` | `LI-109④`：旧 `showLoading(false)` 在 Promise `.then()` 之外提前调用 → 新仓 `try/finally` 正确控制 | [x] |
| 操作列标签 | `:88-91` `:97-100` | 旧 `:88-91` 的 `operation` 插槽拼写正确、可正常渲染；`LI-109④` 所指拼写错误实际在 `:97` 的 `<templage>`（影响 `dateContract` 插槽，致合同签订时间空值 `/` 展示与格式化不生效）→ 新仓日期列与操作列均改标准 `el-table-column` 作用域插槽（空值 `/` + `yyyy-MM-dd`；「查看详情」「结束项目」，按钮文案随旧页，任务卡作「完结项目」） | [x] |
| 分页 | `:106-123` | 上页/下页 + 跳页输入 + 「N条/页 \| 共 M 条」；新仓由 `OaTable` 承接 | [x] |

---

## 七、检测业务详情（`/detectionServiceManagement/detail`）

对照旧 `src/views/detectionServiceManagement/detail.vue:1-425` + 后端 `LabccController.java:143-197`、`LabCcSubjectReportController.java:67-142`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 初始化门槛 | `:303-312` | 仅当 `route.query.wfInstId` 存在时并发加载：项目详情、科目列表、报告明细列表；否则不请求（旧行为原样保留） | [x] |
| 项目基本信息 | `:14-79` `:314-331` | `GET /busi/lab/getDetail?wfInstId=`；展示项目名称、项目地址、合同签订时间（格式化 `yyyy-MM-dd`）、合同金额、支付方式、合同类别 `contractTypeName`、项目负责人、备注 `projectContents`、合同附件 `attaches`（预览/下载） | [x] |
| 面板切换 | `:96-105` `:378-386` | 「查看检测范围」「查看检测报告」两个链接按钮互斥切换；切回范围时重载报告明细列表 | [x] |
| 检测科目表 | `:106-133` `:264-271` `:346-357` | `POST /busi/lab/getSubjectList`（体 `{projectId: wfInstId}`，旧未传分页参数，原样保留）；列：检测类别 `typeName`、检测金额 `amount`、备注 `note`、状态 `finishState`（0 进行中/1 已结束）、报告（`reportState===1` 显示「查看报告」按钮，否则「报告未提交或未通过审核」）、操作（「结束」，`finishState===1` 禁用） | [x] |
| 「查看报告」 | `:123-126` `:359-376` | `POST /busi/lab/subjectReport/getReportList`（体 `{subjectId}`）→ 以该科目报告填充报告面板并切换；`outputTime` 格式化 | [x] |
| 报告明细表 | `:137-153` `:276-282` `:333-344` | `POST /busi/lab/subjectReport/getReportDetailList`（体 `{projectId: wfInstId}`）；列：报告编号 `reportCode`、检测类别 `typeName`、报告出具时间 `outputTime`、委托单位 `client`、操作（「查看附件」） | [x] |
| 「查看附件」 | `:149-151` `:388-395` | `GET /busi/lab/subjectReport/getAttach?wfInstId=<row.wfInstId>` → 二级弹窗展示附件列表（预览/下载） | [x] |
| 「结束科目」 | `:128-130` `:396-407` | 确认文案按 `reportState` 二选一（无已通过审核报告/已有）；`GET /busi/lab/subjectReport/finishSubject?subjectId=<row.seqId>`；成功后刷新科目列表 | [x] |
| 报告/科目状态来源 | 后端 `LabccController.java:161-175` | `reportState` 由后端依报告 `finishState` 计算后随科目返回，前端仅消费 | [x] |

---

## 八、`LI-109` 已裁定修复项逐条核验

| 编号 | 旧源码位置 | 裁定内容 | 新仓落实 | 打勾 |
|---|---|---|---|---|
| `LI-109①` | `src/router/bid/index.js:9`、`src/views/bid/Index.vue:1-18` | `/bid` 跳 18 行空占位页，访问显示空白文字 | `/bid` 与 `/bid/index` 均 `redirect: '/bid/manage'`（`src/modules/bid-detection/routes.ts`），内存路由解析回归单测 | [x] |
| `LI-109②` | `src/views/bid/Log.vue:1-183` | 复制自证照查询的静态壳（`items: []`、`onSearch(){}`），无任何数据 | 保留 `/bid/log` 路由与筛选/表格结构；顶部醒目提示 + 「前往投标项目管理」按钮（`BidLogView.vue`） | [x] |
| `LI-109③` | `src/views/bid/Edit.vue:550-595`（对照 `Detail.vue:579-586`） | 修改页缺失 `projectCate` 含 `\|` 时的拆分回填，导致「其他」类别下拉值与 `bid.projectCate` 无法匹配 | 统一纯函数 `splitProjectCateValue`/`parseDictCodeValue`/`joinProjectCateName`，列表/详情/修改三处项目分类编码完全一致 | [x] |
| `LI-109④` | `src/views/detectionServiceManagement/index.vue:97,283,237` | `:97` `<templage>` 拼错（**实际致 `dateContract` 插槽不渲染**，合同签订时间空值 `/` 与格式化失效；`operation` 插槽 `:88-91` 拼写正确）；导出 URL 直拼明文 `?token=`；`showLoading(false)` 在 Promise 外提前调用 | 日期列与操作列均改标准 `el-table-column` 作用域插槽（空值 `/` + `yyyy-MM-dd`；「查看详情」「结束项目」）；导出走 `downloadAndSaveBlob`（token 请求头，URL 无明文 token）；loading 由 `try/finally` 控制 | [x] |

> 行号与细节说明：`docs/legacy-issues.md` `LI-109` 行引用的 `Edit.vue:579`/`Manage.vue:299`/`Detail.vue:630`/`index.vue:217` 与实测不符（实测旧代码无 `codeValue.split('\|')[0]` 写法、导出在 `:283`；`<templage>` 拼错实际在 `:97` 的 `dateContract` 插槽，`operation` 插槽 `:88-91` 拼写正确）；本卡按实测内容落实裁定意图，偏差记入第十一/十二节（按并发约定不修改该文件，上报主控合并后统一勘误）。

---

## 九、接口契约零改动核验（`src/api/bid-detection/`）

| 模块 | 接口 | 方法 | 打勾 |
|---|---|---|---|
| 投标管理 | `/busi/bid/page` | POST | [x] |
| 投标管理 | `/busi/bid/removeBid`（裸 id 数组体） | POST | [x] |
| 投标管理 | `/busi/bid/getBid`（`bidId` 查询参数） | GET | [x] |
| 投标管理 | `/busi/bid/updateBid` | POST | [x] |
| 关联流程 | `/busi/bid/listBidProc`（`bidId`） | GET | [x] |
| 数据字典 | `/custom/dict/getDictValByKeyCode`（`keyCode=tenderMethod\|projectCate`） | GET | [x] |
| 省市区 | `/sys/area/listProvince`、`/sys/area/listSubArea`（`upAreaId`） | GET ×2 | [x] |
| 检测业务 | `/busi/lab/getList` | POST | [x] |
| 检测业务 | `/busi/lab/detailDown`（全量筛选参数，Blob） | GET | [x] |
| 检测业务 | `/busi/lab/finishProject`（`projectId`） | GET | [x] |
| 检测业务 | `/busi/lab/getDetail`（`wfInstId`） | GET | [x] |
| 检测业务 | `/busi/lab/getSubjectList`（`{projectId}`） | POST | [x] |
| 检测报告 | `/busi/lab/subjectReport/getReportDetailList`（`{projectId}`） | POST | [x] |
| 检测报告 | `/busi/lab/subjectReport/getReportList`（`{subjectId}`） | POST | [x] |
| 检测报告 | `/busi/lab/subjectReport/getAttach`（`wfInstId`） | GET | [x] |
| 检测报告 | `/busi/lab/subjectReport/finishSubject`（`subjectId`） | GET | [x] |

**原样保留的旧传参特征**：
- `POST /busi/bid/page` 恒带 `finishState: 1`，空筛选项以空串提交（旧 `Manage.vue:111-121,240-263`）。
- `POST /busi/bid/removeBid` 请求体为**裸 id 数组**（旧 `store/modules/bid/index.js:21-23`；后端 `BidController.java:146-151` 为 `@RequestBody List<Long>`）。
- 检测科目/报告明细两个 POST 均以 `projectId = wfInstId` 传参且不带分页参数（旧 `detail.vue:333-350`；后端默认 `pageNo=1/pageSize=10`）。
- `GET /busi/lab/finishProject` 传 `projectId=<行.wfInstId>`（旧 `index.vue:269-277`）。
- `POST /busi/bid/updateBid` 体中 `bidOpenDate` 为毫秒时间戳、`outfee`/`wfBaseMsg` 为嵌套子对象（旧 `Edit.vue:679-710`）。

**权限码核验**：对旧 `src/views/bid`、`src/views/detectionServiceManagement` 全目录 grep `permission|v-perm|hasPerm`，**实测 0 处命中**；新仓同样不引入 `v-permission`（任务卡 §6.1.1 所述 `bid:manage:delete` 权限码旧页不存在，见第十一节）。

---

## 十、门禁与工程规范核验

| 项 | 依据 | 结果 | 打勾 |
|---|---|---|---|
| 单文件 ≤ 400 行（跳过空行与注释） | `D18` / ESLint `max-lines` | `pnpm lint` exit 0 | [x] |
| 无硬编码色值 | `D18` / `pnpm check:colors` | exit 0 | [x] |
| 页面不直调 axios / `@/core/http` | `D18` / `no-restricted-imports` | 全部接口收口于 `src/api/bid-detection/` 或既有 `src/api/**` | [x] |
| Prettier 格式 | `D18` | `pnpm format:check` exit 0 | [x] |
| 类型检查 | — | `pnpm typecheck` exit 0 | [x] |
| 生产构建 | 任务卡 §7.1 | `pnpm build` exit 0（`vue-tsc -b && vite build`，9 个新视图均产出懒加载 chunk） | [x] |
| 全量门禁 | 任务卡 §7.1 | `pnpm verify` exit 0（含上列全部子命令 + 1741 个单测全绿） | [x] |
| 逻辑与视图分离 | `AGENTS.md` §6 | 字典解析/校验/参数组装/状态文案全部下沉 `composables/useBidDetectionPure.ts` 与 `composables/detectionPure.ts` | [x] |
| 中文注释与提交信息 | `D5` | 全部中文 | [x] |
| 并发隔离 | 任务卡 §5 | 未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/core`、`src/components`、`src/flow`、`src/styles`、`src/layouts`、`src/stores` 及其他 `src/modules/*`、既有 `src/api/**` | [x] |
| 路由注册改动面 | 任务卡 §4 | `src/app/router.ts` 仅 +1 import、+1 spread（源码断言单测） | [x] |
| 单元测试 | 任务卡 §4.4 | `tests/unit/modules/bid-detection/` 两个 spec 全绿 | [x] |

---

## 十一、与旧实现的差异汇总（均已在对应章节备注依据）

| # | 差异 | 依据 |
|---|---|---|
| 1 | 任务卡 §6.1.1 筛选条件写作 `projectAddress/tenderUnit/creatorName`、列表字段含 `openTime/money/projectAddress/state(1申请中/2未中标/3已中标)`/序号列；实测旧页为 `projectName/projectCode/projectCate/registrantName/startTime/endTime(+finishState:1)` 与 `projectCateName/projectCode/projectName/tenderee/provinceName/cityName/projectCost/registrantName/createTime`，无序号列与 state 列 | `AGENTS.md` §5.2/§6、`D22`；以实测旧源码为准 |
| 2 | 任务卡 §6.1.2 详情字段（资质要求/工期/质量要求/评标办法/投标保证金/保函/主办人/联营人/中标结果反馈区块）在旧 `Detail.vue` 中不存在 | 同上 |
| 3 | 任务卡 §6.1.3 省市区三级联动 + 详细地址拼接 + 中标结果条件必填；实测 `StmBid` 仅 `province/city`，旧页仅两级下拉、无该等校验 | 同上 |
| 4 | 任务卡 §6.2.1 检测筛选 `entrustUnit/status`、跳转/完结用 `id`；实测为 `projectLeader/contractType/projectFinishState/dateContractBegin/dateContractEnd` 与 `wfInstId` | 同上 |
| 5 | 任务卡 §6.2.2 报告用印状态 `1→用印中/2→用印完成/3→用印退回` 与 `subjectName/status` 筛选项；实测旧页无该映射与筛选项（后端实体亦无该字段） | 同上；不虚构映射 |
| 6 | 删除按钮权限码 `bid:manage:delete`：旧页 0 权限码，新仓不引入 `v-permission` | `AGENTS.md` §6（权限码与旧系统一致） |
| 7 | 导出兜底文件名采用后端实际下发的「检测报告明细表.xlsx」而非任务卡所写「工程项目检测明细表.xlsx」 | 后端 `LabccController.java:222-229` 响应头 |
| 8 | `outfee` 4 条 required 为旧死校验，新仓按旧有效行为只校验 6 个顶层字段 | `validator.js:478-507` + `Edit.vue:658-678` 实证 |
| 9 | 保存成功后的返回用 `router.back()` 等价旧 `window.history.go(-1)` | `Edit.vue:726`、`Detail.vue:727` |
| 10 | 分页「跳页输入/条数展示」由 `OaTable` 的 `jumper`/`total` 承接，交互等价 | 新仓通用组件契约 |
| 11 | 旧 `<vue-datepicker-local>` 统一替换为 `<el-date-picker value-format="YYYY-MM-DD">` | `D6`（Element Plus 统一替代） |
| 12 | 附件上传/预览/下载收敛至 `OaAttachmentUpload` 与 `src/api/file`，不拼明文 token | `LI-027`/`LI-054`/`D17` |
| 13 | 投标修改日志页按新仓查询栏规范补充「重置」按钮（旧页仅有「查询」） | `OaSearchBar` 通用组件契约 |
| 14 | 表单主键类字段（`bidId`/`wfInstId`/`province`/`city`/`applyMan`）保留后端原始数值类型透传，不做字符串化 | 旧 Edit.vue:573-577 直接赋 `res.data` 原值（接口契约零改动） |
| 15 | 检测详情「检测范围/检测报告」双面板切换沿用旧 `v-show` 显隐语义，切回范围时重载项目维度报告明细 | 旧 detail.vue:100-101,378-386 |
| 16 | `LI-109④` 中 `<templage>` 拼错实际影响 `dateContract` 插槽（合同签订时间空值 `/` 与格式化失效），而非任务卡/`legacy-issues` 所述 `operation` 插槽（旧 `:88-91` 拼写正确）；新仓两列均按标准作用域插槽实现 | 实测旧 `index.vue:88-91,97-100`；独立审查结论指正 |

---

## 十二、候选旧问题清单（供 Owner 裁定，本卡未修改 `docs/legacy-issues.md`）

| # | 候选问题 | 位置 | 本卡处置 |
|---|---|---|---|
| 1 | `finishProject(data.item.wfInstId)` 将 `wfInstId` 当 `projectId` 传给 `GET /busi/lab/finishProject`，疑似参数错位 | `src/views/detectionServiceManagement/index.vue:262-267,269-277` | 接口契约零改动原样保留，仅上报 |
| 2 | 检测详情 `getSubjectList`/`getReportDetailList` 均以 `projectId = wfInstId` 传参且不带分页参数，疑似参数错位 | `src/views/detectionServiceManagement/detail.vue:333-350` | 原样保留，仅上报 |
| 3 | 投标修改页缺失 `projectCate` 含 `\|` 的拆分回填，「其他」类别回显失灵 | `src/views/bid/Edit.vue:550-595`（对照 `Detail.vue:579-586`） | 已按 `LI-109③` 修复（已裁定项） |
| 4 | `outfee` 4 条 required 规则为死校验（`validateForm` 仅遍历顶层 + `formatField` 子字段名查找失败），旧页可空保存 | `src/views/bid/Edit.vue:435-463,679-694` | 按旧有效行为实现，待 Owner 裁定是否加严 |
| 5 | 投标列表/详情/修改三页项目分类字典 option 直接用 `item.keyValue`，若字典值形如 `1\|房建` 则下拉值携带冗余后缀 | `src/views/bid/Manage.vue:22`、`Detail.vue:67`、`Edit.vue:67` | 新仓统一 `parseDictCodeValue` 纯函数解析，三处一致（`LI-109③` 意图） |
| 6 | `docs/legacy-issues.md:149` `LI-109` 行引用的旧源码行号与细节失准（`Edit.vue:579`/`Manage.vue:299`/`Detail.vue:630`/`index.vue:217`；实测导出在 `:283`、全仓无 `codeValue.split` 写法；`<templage>` 实为 `:97` 的 `dateContract` 插槽而非 `operation` 插槽） | `docs/legacy-issues.md:149` | 本卡按实测落实；按并发约定不修改该文件，上报主控合并后统一勘误 |
| 7 | 任务卡 §6 与实测旧源码的 7 项字段/接口偏差（第十一节 #1~#5、#7） | `docs/tasks/T-0030.md` §6 | 以实测为准实现，上报主控 |
| 8 | `/detectionServiceManagement` 根路由旧仅 router-view 容器无 redirect，直接访问渲染空白外壳 | `src/router/detectionServiceManagement/index.js:6-16` | 按任务卡 §2 第 7 行补齐 redirect 至 `/detectionServiceManagement/index` |

---

## 十三、单测覆盖清单

| 文件 | 覆盖内容 |
|---|---|
| `tests/unit/modules/bid-detection/useBidDetectionPure.spec.ts` | 纯函数 **41 例**：`parseDictCodeValue`/`toDictOptions`（`LI-109③`）、`splitProjectCateValue`/`resolveOtherProjectCateName`、`formatDateText`/`toTimestamp`、`buildBidManageQuery`（含 `finishState:1` 常参）、`checkBidBeginDate`/`checkBidEndDate`、投标编辑校验引擎（6 字段 × 各规则分支与全部错误文案、首字段顺序）、`buildBidUpdatePayload`（时间戳/嵌套子对象/附件/其他类别回写/空名称报错）、`buildSaveErrorMessage`、`shouldWarnCostInWan`、`isBiddingUrlLinkable`、`buildSealUseNames`、`formatLicenceName`/`needOriginalText`；检测域状态文案、查询/导出参数组装、完结确认文案二分支；查询条件与列表数据缓存读写 |
| `tests/unit/modules/bid-detection/bidDetectionViews.spec.ts` | 视图与回归 **47 例**：9 条路由注册与 3 条重定向（内存路由解析）、`skipMenuAuth`、懒加载组件、`src/app/router.ts` 改动面源码断言；`LI-109` 源码级回归（无 `<templage>`、无 `window.open`+token、无 `vue-datepicker-local`、导出 Blob 断言）；16 个接口契约（含裸数组体、`finishState:1`、检测 `projectId=wfInstId`）；投标管理 9 例（分页常参/列渲染/跳转/删除重置/关联流程/缓存恢复/起止校验）、投标日志 2 例（`LI-109②`）、投标详情 4 例、投标修改 4 例（`LI-109③`+校验+提交体）、检测列表 4 例（`LI-109④`）、检测详情 6 例 |
