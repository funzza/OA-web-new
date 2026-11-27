# 任务核对表 T-0050：行政车辆、办公用品、采购、请款与后勤类流程表单（6 条 `/flow/*` 路由）迁移

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0050`（阶段 3 · `D24` 第四层「流程内部具体表单」7 卡并行批次 ⑤，卡内 Subagent 编排） |
| **任务分支** | `feat/T-0050-flow-admin-general` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0050`（基于 `main`@`6462419` 创建） |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实，与任务卡记载一致） |
| **执行方式** | 主 Agent（Worker）统筹：先建共享接口层与公共类型/纯函数/共享弹窗，再并行调度 3 个分片 Subagent（A 车辆类 / B 物资采购类 / C 请款与住宿类）开发与单测，主 Agent 汇总路由、核对表与验证 |
| **废弃文件排除（D16）** | 无路由孤立文件 `src/views/flow/form/admin_office/FinancialInvitationApply20200317.vue` 已裁定废弃，不迁移（任务卡 §4.2） |

说明：核对表严格对照旧前端 6 个 `.vue` 源码及 `src/store/modules/flow/form/admin_office/index.js`、`src/views/drp/list/GoodsInfoGrid.vue`、`src/components/Business/BuildModal/BuildModal.vue`、`src/views/project/show/ProjectList.vue`、`src/common/js/utils/{validator,util}.js`，逐项记录 `文件:行` 依据；打勾口径按 `D22`（对照旧源码实现即打勾，差异来自任务卡授权或 Owner 裁定的注明依据）。

---

## 二、路由清单（任务卡 §3，路径/名称/标题逐条对齐）

| # | 路由路径 | 路由名 / 标题 | 旧前端文件（行数） | 白名单 `skipMenuAuth` | 新前端视图 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/flow/usecarapply` | `flowUseCarApply` / 用车申请 | `src/views/flow/form/admin_office/UseCarApply.vue`（754） | 是（旧 `Constant.js` ignoreAuthPage，新仓 `whitelist.ts` 的 `/flow/useCarApply` 大小写不敏感命中） | `src/modules/flow/admin-general/views/UseCarApplyView.vue` | [x] |
| 2 | `/flow/CarSpotting` | `CarSpotting` / 车辆调配申请 | `src/views/flow/form/admin_office/CarSpotting.vue`（991） | 否 | `src/modules/flow/admin-general/views/CarSpottingView.vue` | [x] |
| 3 | `/flow/officetoolapply` | `flowOfficeToolApply` / 办公用品领取 | `src/views/flow/form/admin_office/OfficeToolApply.vue`（730） | 是（同上，`/flow/officeToolApply`） | `src/modules/flow/admin-general/views/OfficeToolApplyView.vue` | [x] |
| 4 | `/flow/purchaseApply` | `purchaseApply` / 采购申请 | `src/views/flow/form/admin_office/PurchaseApply.vue`（834） | 否 | `src/modules/flow/admin-general/views/PurchaseApplyView.vue` | [x] |
| 5 | `/flow/financialInvitationApply` | `flowfinancialInvitationApply` / 请款单申请 | `src/views/flow/form/admin_office/FinancialInvitationApply.vue`（1067） | 否 | `src/modules/flow/admin-general/views/FinancialInvitationApplyView.vue` | [x] |
| 6 | `/flow/stateOutApply` | `stateOutApply` / 入退宿申请 | `src/views/flow/form/admin_office/StateOutApply.vue`（710） | 否 | `src/modules/flow/admin-general/views/StateOutApplyView.vue` | [x] |

挂载方式：6 条路由统一定义于 `src/modules/flow/admin-general/routes.ts`，由 `src/app/router.ts` 在 AppShell 子路由下 `...flowAdminGeneralRoutes` 展开（仅追加 import 与 spread 两处，未改动其他路由）。

---

## 三、HTTP 与业务接口契约（旧前端与后端对照，接口契约零改动）

共享接口层：`src/api/flow/admin-general/{index,car,tool-purchase,finpay-stay}.ts`（T-0050 独占；未修改 `src/api/index.ts` 及其他模块 API 文件；对 `@/api/car-qual`、`@/api/drp-material` 仅只读复用 re-export）。

| 表单 | 详情 | 保存 / 提交 | 载荷形状（旧源码依据） | 打勾 |
|---|---|---|---|---|
| 用车申请 | `GET /busi/caruse/info?wfInstId` → `{wfBaseMsg, carUse}` | `POST /busi/caruse/save`\|`submit` | `{ carUse: {…表单值，删 applyManName/applyDate，beginTime/expectBackTime/endTime 转毫秒时间戳（空→''），carNo 按 carId 匹配回填}, wfBaseMsg:{wfInstId,wfId,wfTitle,importance,nextStaffId} }`（`UseCarApply.vue:554-589`） | [x] |
| 车辆调配 | `GET /busi/carSpotting/info` → `{wfBaseMsg, carSpottingExtend, attaches}` | `POST /busi/carSpotting/save`\|`submit` | `{ carSpottingExtend:{…表单值，删 applyDate，wfCode='carSpotting'，handoverTime/annualInspectionTime/durationInsurance 转时间戳}, wfBaseMsg:{wfInstId,wfId,wfTitle,importance,isHide,nextStaffId}, attaches }`（`CarSpotting.vue:815-852`） | [x] |
| 办公用品领取 | `GET /busi/osUse/listOsUse?wfInstId` → `{wfBaseMsg, resultList, …平铺}` | `POST /busi/osUse/save`\|`submit` | 平铺 `{…表单值(删 applyDate), wfBaseMsg:{wfId,wfTitle,importance,nextStaffId}（不含 wfInstId，原样保留）, lists: 明细[] }`（`OfficeToolApply.vue:519-537`） | [x] |
| 采购申请 | `GET /busi/purchase/info` → `{wfBaseMsg, osList, …平铺}` | `POST /busi/purchase/save`\|`submit` | 平铺 `{…表单值(删 applyDate，含 attachs), wfBaseMsg:{wfId,wfTitle,nextStaffId}, osList: 明细[] }`（`PurchaseApply.vue:661-678`） | [x] |
| 请款单 | `GET /busi/finPay/info` → `{wfBaseMsg, finPay, attachs}` | `POST /busi/finPay/save`\|`submit` | `{ finPay:{…表单值(删 applyMan/applyDate，含 attachs，并内嵌同一 wfBaseMsg 冗余键——旧 :837 行为原样保留), }, attachs, wfBaseMsg:{wfId,wfTitle,importance,nextStaffId,wfInstId} }`（`FinancialInvitationApply.vue:823-848`） | [x] |
| 入退宿 | `GET /busi/stay/info` → `{wfBaseMsg, stay, fileInfos}` | `POST /busi/stay/save`\|`submit` | `{ stay:{…表单值(删 applyManName/applyDate，wfCode='stateOutApply')}, wfBaseMsg:{wfInstId,wfId,wfTitle,nextStaffId}, fileInfos }`（`StateOutApply.vue:518-542`） | [x] |

- [x] **save 响应语义**：各 save 接口响应 `data` 为新 `wfInstId`，回写表单（旧各页 `form.wfInstId.value = res.data`：`UseCarApply.vue:646`、`CarSpotting.vue:871`、`OfficeToolApply.vue:620`、`PurchaseApply.vue:730`、`FinancialInvitationApply.vue:957`、`StateOutApply.vue:599`）。
- [x] **详情合并规则**：仅合并表单已声明键（旧 `form.hasOwnProperty(n)` 守卫）；`applyDate` 一律 `yyyy-MM-dd`（`formatDateStr`，兼容 Date/毫秒/秒/字符串，语义与 T-0025 已合入的 `carQualPure.formatDateSafe` 一致）。
- [x] **辅助接口（只读复用）**：可用车辆 `GET /busi/caruse/listCanUseCar`（`@/api/car-qual`）；用车类型字典 `GET /sm/dict/getDictValByKeyCode?keyCode=carUserType`（`UseCarApply.vue:437`，经 `@/api/sys/dict` 绑定 keyCode）；子公司 `GET /busi/carSpotting/subCompanyList`（`CarSpotting.vue:759`）；物资选择 `GET /drp/goodsbase/info`（`GoodsInfoGrid.vue:180`，`@/api/drp-material`）；项目选择 `POST /project/build/page` + `GET /project/build/listRegistrant`（`@/api/project/build`，双形态参数见 §四）；合同备案字典 `contant`（`FinancialInvitationApply.vue:649`）。
- [x] **流程公共动作**：保存/提交/调度（`checkManTask`→选办理人→`finishTask`）、回退、撤回、撤销、打印均走 `src/flow/` 框架；6 状态机走 `useFlowState`（D15，LI-030 收敛）。

---

## 四、共享层建设（主 Agent 先行，Subagent 只读消费）

| 文件 | 内容 | 打勾 |
|---|---|---|
| `src/api/flow/admin-general/index.ts` | 桶导出（car/tool-purchase/finpay-stay） | [x] |
| `src/api/flow/admin-general/car.ts` | 用车 + 车辆调配接口与类型；`listCanUseCarApi` 只读复用；`getCarUserTypeDictApi` 绑定 `carUserType` | [x] |
| `src/api/flow/admin-general/tool-purchase.ts` | 办公用品 + 采购接口与类型；`pageGoodsSelectorApi` 只读复用 | [x] |
| `src/api/flow/admin-general/finpay-stay.ts` | 请款单 + 入退宿接口与类型（`FinPayEntity.wfBaseMsg` 冗余键按契约保留） | [x] |
| `src/modules/flow/admin-general/types.ts` | 6 个表单模型（键集与旧 form 一一对应）+ 共享选项常量 | [x] |
| `src/modules/flow/admin-general/utils/adminGeneralPure.ts` | 日期/时间戳/校验/汇总/标题生成共享纯函数（复刻旧 util.js、validator.js 语义） | [x] |
| `src/modules/flow/admin-general/components/ProjectSelectDialog.vue` | 双形态项目选择弹窗（flag=2 BuildModal 形态 / 无 flag ProjectList 形态，参数逐字复刻） | [x] |
| `tests/unit/modules/flow/admin-general/admin-general-pure.spec.ts` | 共享纯函数单测（18 用例） | [x] |

---

## 五、分片开发与单测（卡内 Subagent 并行）

| 分片 | 独占文件 | 单测文件 | 打勾 |
|---|---|---|---|
| A 车辆类 | `composables/{useUseCarForm,useCarSpottingForm,carFlowsPure}.ts`、`views/{UseCarApplyView,CarSpottingView}.vue` | `tests/unit/modules/flow/admin-general/car-flows.spec.ts`（28 例） | [x] |
| B 物资采购类 | `composables/{useOfficeToolForm,usePurchaseApplyForm,toolPurchasePure}.ts`、`views/{OfficeToolApplyView,OfficeToolGoodsTable,OfficeToolGoodsSelectDialog,PurchaseApplyView,PurchaseItemsTable,PurchaseItemEditDialog}.vue` | `tests/unit/modules/flow/admin-general/tool-purchase-flows.spec.ts`（28 例） | [x] |
| C 请款与住宿类 | `composables/{useFinancialInvitationForm,useStateOutApplyForm,finPayStayPure}.ts`、`views/{FinancialInvitationApplyView,FinPayAttachSections,StateOutApplyView}.vue` | `tests/unit/modules/flow/admin-general/finpay-stay-flows.spec.ts`（29 例） | [x] |

三路并行无文件重叠；`git status` 收口时核实无越界修改。

---

## 六、逐表单核对表

### 6.1 用车申请（UseCarApplyView.vue，旧 UseCarApply.vue 754 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页内标题/流程标题只读（span 2） | :33、:36-44 | [x] 按任务卡路由标题"用车申请"（差异⑪） |
| 6 状态机与动作栏（保存/提交/撤销/撤回/回退/打印显隐） | :389-414、:17-23 | [x] `useFlowState`+`resolveFlowActions({canPrint:true})` |
| wfTitle 生成式 `${userName}_${useReason}_用车申请`，渲染即覆盖 | :370-375 | [x] watch(useReason) 重算 + 详情回填后显式覆盖（差异③） |
| 默认值：importance='1'（UI 不展示）、wfId/wfInstId 取路由、applyDate=当天、申请人取当前用户 | :236-238、:451-457 | [x] importance 仍随载荷下发 |
| 申请用途 useType 必选（字典 carUserType），只读态回显 useTypeName | :70-81、:437-438 | [x] change 同步 useTypeName（差异⑧，补旧缺陷） |
| 车牌号 carId 编辑态下拉（listCanUseCar），只读态回显 carNo，无车显示"不限" | :82-94 | [x] |
| 目的地 destination 必填 maxlength 30 | :96-103 | [x] |
| 出发/预计返回时间必选日期，实际返回时间选填 | :104-130、:280-286 | [x] el-date-picker value-format="YYYY-MM-DD" |
| 外出/返回/实际用车公里数（is_positive） | :131-154、:287-307 | [x] |
| 用车事由 useReason 必填 textarea rows 3 | :155-162 | [x] |
| 日期联动 watch 三条（文案逐字，含旧 beginTime 比较对象错位保真） | :340-368 | [x] 见 LI-156 |
| 提交校验：5 必填 + 3 里程（按旧 form 声明序，wfTitle→useType→destination→beginTime→expectBackTime→里程→useReason） | :603-629 + validator.js:486-488 | [x] 顺序已由主 Agent 按旧声明序校正（原分片序将 useReason 提前） |
| 保存不校验（旧校验被注释） | :631-640 | [x] |
| 详情回填（wfBaseMsg+carUse 合并守卫、日期格式化、wfTitle 覆盖） | :484-530 | [x] |
| 载荷 `{ carUse, wfBaseMsg }`（18 键、时间戳、carNo 匹配回填、松比较保真） | :554-589、:565-569 | [x] 单测锁键集与形状 |
| 提交流程 checkManTask→选人/直提，nextStaffId 经载荷下发 | :619-628、:684-693 | [x] 单测覆盖两分支 |
| 撤销/撤回/回退/调度（意见必填） | :652-741 | [x] 框架统一 |
| 打印（旧按钮被注释不可达，按任务卡统一提供） | :16、:463-481 | [x] `printWithFallback()`（差异⑨） |
| 填表说明 2 条（保留旧"用表说明"原字） | :168-175 | [x] |
| 无附件区域、无 orgName 字段 | 全文 | [x] |

### 6.2 车辆调配申请（CarSpottingView.vue，旧 CarSpotting.vue 991 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页内标题"车辆调配申请"；wfTitle 只读=`${applyManName}_车辆调配用审批申请表` | :34、:42-44、:506-508 | [x] 取申请人姓名而非当前用户 |
| 6 状态机与动作栏（打印旧常显） | :481-505、:15-23 | [x] |
| 默认值：importance='1'、isHide='0'（UI 不展示）、申请人/部门取当前用户 | :332-337、:546-553 | [x] 仍随载荷下发 |
| 借用人/接收人必填 | :70-83 | [x] |
| 车辆原所在地/调配目的地必选（公司总部 1/分公司 2/项目部 3），只读态名称映射 | :84-90、:116-123、:443-448、:803-813 | [x] "请选择"空项改 clearable（差异⑥） |
| original=2 → 所在分公司必选（subCompanyList，text/value 均 fullName） | :93-101、:510-512、:758-769 | [x] |
| original=3 → 所在项目部必填（项目弹窗，ProjectList 形态不传 flag） | :103-114、:513-515、:252-253 | [x] |
| destination=2/3 → 调配分公司/项目部条件必填（同上） | :134-155、:517-521 | [x] |
| 项目确认仅回填项目名不回填 id（保真） | :743-755 | [x] 见 LI-160 |
| 交接/年检/保险到期时间必选日期；车牌号必填；违章数量选填；借调事由必填 rows 5 | :124-199 | [x] |
| checkForm 13 步（顺序与文案逐条复刻，保存不跑） | :920-983 | [x] 空值口径改 isEmptyValue（差异⑤，见 LI-161） |
| 保存不校验（旧字段无 rules，validateForm 恒真） | :855-864 | [x] |
| 详情回填（合并守卫、三日期格式化、originalName/destinationName 映射、attaches） | :771-801 | [x] |
| 载荷 `{ carSpottingExtend(27 键+wfCode), wfBaseMsg(含 isHide), attaches }` | :815-852 | [x] |
| 附件上传/预览/下载/删除（OaAttachmentUpload，带鉴权头） | :201-219、:616-633 | [x] 差异⑮（不再硬编码 apiBaseUrl） |
| 提交流程/撤销/撤回/回退/调度/打印 | :635-715、:560-578 | [x] |
| 无填表说明 | 全文 | [x] 单测断言 |

### 6.3 办公用品领取（OfficeToolApplyView.vue，旧 OfficeToolApply.vue 730 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页内标题"办公用品领用登记"；wfTitle 只读=`${userName}_办公用品领用登记` | :33、:41、:307-310 | [x] |
| 领用人/领用部门/领取日期只读；importance='1' 随载荷 | :45-66、:239-241 | [x] |
| 明细列：序号/物资名称/单价/单位/领用数量/备注说明/操作 | :77-95、:209-218 | [x] |
| neckNum/note 仅编辑态可编；删除仅编辑态（confirm 后 splice） | :82-92、:463-469 | [x] |
| 添加打开物资选择弹窗（查询参数与旧 paramData 逐字一致） | :470-475；GoodsInfoGrid.vue:54-59,180 | [x] |
| 弹窗列：勾选(多选)/物资名称/单价/单位/仓库名称/库存数量；跨页勾选保持；查询/重置/分页 | GoodsInfoGrid.vue:114-121,178-247 | [x] |
| 确定合并：长度比较分支 + goodsId 去重 push（逐条复刻） | :441-458 | [x] 见 LI-169（旧 else 分支清空缺陷保真） |
| 行初始化 neckNum=0、note=''（旧行点击时初始化） | :433-439 | [x] 收敛到确定时刻，结果一致（B 差异③） |
| 表格删除同步弹窗勾选态（旧 delId 监听） | :463-468；GoodsInfoGrid.vue:144-153 | [x] removedGoodsId 驱动 |
| 提交校验①空明细 → '请添加领用明细信息' | :542-545 | [x] |
| 提交校验②每行 `Number(neckNum)>0 且 <=Number(allNum)`（半角逗号文案逐字） | :547-550、:580-598 | [x] 见 LI-170 |
| 提交校验③ validateForm（wfTitle required 恒满足） | :554-561 | [x] |
| 保存不校验 | :613-624 | [x] |
| 详情回填（resultList、平铺键合并守卫、applyDate 格式化） | :408-431 | [x] |
| 载荷：平铺 + 内嵌 wfBaseMsg 4 字段（不含 wfInstId）+ lists | :519-537 | [x] |
| 提交流程/撤销/撤回/回退/调度；打印（旧按钮注释，统一提供） | :562-577、:389-407 | [x] |
| 无填表说明、无附件区 | 全文 | [x] |

### 6.4 采购申请（PurchaseApplyView.vue，旧 PurchaseApply.vue 834 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页内标题"采购申请"；15 键表单模型；isProject 默认 '0' | :32、:263-327、:290-293 | [x] |
| 是否与项目关联（是'1'/否'0'），只读态回显 isProjectName | :65-76、:499 | [x] |
| 关联项目名称：isProject==1 展示，编辑态点击打开共享弹窗（flag=2），confirm 回填 projectId/projectName | :78-89、:194、:569-582 | [x] |
| isProject 联动：非 '1' 清空项目并重算 wfTitle | :377-386 | [x] watch 复刻副作用（差异②） |
| wfTitle 生成式两形态（`_采购原因:_` 逐字） | :379、:383 | [x] |
| 采购原因 reason textarea rows 3 | :90-97 | [x] 只读态随框架只读（B 差异⑦） |
| 合计(元) totalMoney 只读 = sum(Number(account)).toFixed(2) | :129-136、:396-403 | [x] watch(deep) 同步 |
| 附件 OaAttachmentUpload，随平铺载荷提交 | :98-118 | [x] |
| 明细列：序号/拟采购物品/单价/数量/总额/操作(修改/删除) | :119-148、:255-262 | [x] |
| 明细弹窗校验：purchaseName 必填+≤30、price 选填≤30、num/account 必填+is_positive；5 条旧文案逐字 | :151-177、:329-357 | [x] 按旧规则 30 统一（差异，见 LI-165） |
| 校验不过 warning 并保持弹窗（旧 preventDefault） | :507-517 | [x] |
| 修改回填 editRow、确定覆盖 4 字段；删除 confirm+splice | :530-539、:553-560、:562-567 | [x] |
| 提交校验①空明细 → '请添加采购明细'；②validateForm 恒满足 | :680-693 | [x] |
| 保存不校验 | :723-734 | [x] |
| 详情回填（osList、平铺合并、isProjectName、attachs 兜底 []、applyDate 格式化） | :483-505 | [x] |
| 载荷：平铺（删 applyDate，含 attachs）+ 内嵌 wfBaseMsg 3 字段 + osList | :661-678 | [x] |
| 打印（旧按钮注释，统一提供） | :464-482 | [x] |

### 6.5 请款单申请（FinancialInvitationApplyView.vue，旧 FinancialInvitationApply.vue 1067 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页面标题随 payType（1→自营项目支付请款单，否则自营项目管理费用支付请款单） | :592-600 | [x] |
| wfTitle 只读生成式（`_申请金额:  {金额}(元)_转出账号名称:  {账号}_{flowTitle}`，两处各两个半角空格） | :572-575 | [x] watch 重算（差异，复刻惰性语义） |
| 项目名称：编辑态点击弹窗（flag=2），confirm 回填 projectId/projectName/projectCode | :51-54、:734-748 | [x] |
| 申请金额(元) depositDisplay 必填，placeholder 逐字（含中文引号） | :90-95 | [x] |
| 累计付款金额(万元) transferAmount 必填+is_positive | :102-108、:429-435 | [x] |
| ≥10000 一次性提示（hasShowTransfer 守卫） | :548-555、:319-321 | [x] b-modal→ElMessageBox.alert（差异 D1） |
| 紧急程度 importance 旧模板整体注释，无 UI（载荷保留默认 '1'） | :57-69 | [x] |
| 转出账号名称 orgname（通栏）；账户名称/账号 maxlength 30；转出开户行必填（textarea rows 1 maxlength 50） | :115-148 | [x] |
| 转账信息 zzinfo（placeholder 逐字）、转账备注 zzremark、发票开具 depositDesc、备注 remark | :149-191 | [x] |
| 合同备案 contant：字典多选，**按旧类型相关语义**（字符串态单选替换/数组态多选） | :163-169、:489 | [x] 主 Agent 要求修正后保真（修正前为一律多选） |
| 合作方转款情况 jbName 死字段（模板注释，保留键无 UI） | :178-184、:468-474 | [x] 见 LI-174 |
| 附件分区 showNewAttach：=1 四分区（1 资金申请单/2 合作方签字扫描件/3 合作方签字照片/4 小视频），=0 单一"附件上传"(5) | :198-291、:366 | [x] 拆子组件 FinPayAttachSections；缺省兜底 0（差异 D6） |
| 上传补 attachType 与 fileType（扩展名）；预览/下载/按索引删除（无二次确认） | :781-799、:751-759 | [x] 批量上传（差异 D11） |
| 提交校验：①projectName 空→'请选择项目！'；②required 链（wfTitle→applyManName→depositDisplay→transferAmount(required\|is_positive)→outBank，按旧声明序） | :850-869、:370-513 | [x] |
| 保存不校验 | :935-961 | [x] |
| 详情回填（合并守卫、attachs 补 fileType、applyDate 格式化、showNewAttach） | :689-716 | [x] |
| 载荷 `{ finPay(含 attachs 与内嵌冗余 wfBaseMsg), attachs, wfBaseMsg }` | :823-848 | [x] 冗余键按 AGENTS.md 保留（修正后） |
| 保存返回新 wfInstId；打印；撤销/撤回/回退/调度/选人 | :953-957、:963-1044 | [x] |
| 填表说明 6 条（逐字） | :296-305 | [x] |

### 6.6 入退宿申请（StateOutApplyView.vue，旧 StateOutApply.vue 710 行）

| 项 | 旧源码依据 | 状态 |
|---|---|---|
| 页内标题"入退宿申请单"；wfTitle 只读=`${userName}_入退宿申请单` | :33、:339-342 | [x] |
| 申请人/申请部门/申请日期只读 | :45-58、:99-105 | [x] |
| 入住人/宿舍号/联系方式（文本） | :59-65、:79-85、:119-125 | [x] |
| 性别（男'1'/女'0'）与只读回显 | :66-77、:71-74 | [x] 选择时同步 sexName（差异 D4，补旧从不赋值缺陷） |
| 入退住（入宿'1'/退宿'0'）与只读回显 | :86-97、:91-94 | [x] 同上 |
| 是否长期入住（是'1'/否'0'）与只读回显 | :106-117、:111-114 | [x] 同上 |
| 入退宿说明 textarea rows 3 | :127-135 | [x] |
| **无强制校验**（旧 onSubmit/onSave 的 validateForm 均整体注释），标签无必填星号 | :544-553、:583-592 | [x] 单测锁定 `.required` 为 0 |
| 附件 OaAttachmentUpload；详情 fileInfos→attachs | :136-154、:444 | [x] |
| 详情回填（合并守卫、applyDate 格式化） | :438-459 | [x] |
| 载荷 `{ stay(删 applyManName/applyDate + wfCode), wfBaseMsg, fileInfos }` | :518-542 | [x] |
| 旧 sealDescList 死字典拉取不迁移 | :399-401 | [x] 见 LI-179 |
| 打印/撤销/撤回/回退/调度/选人 | :418-436、:606-703 | [x] |
| 填表说明 4 条（逐字） | :159-166 | [x] |

---

## 七、机器门禁与工程规范符合性（D18 / AGENTS.md §6）

| 项 | 要求 | 结果 |
|---|---|---|
| 单文件 ≤400 有效行 | ESLint `max-lines`（400，跳空行注释） | **通过**（本任务最大有效行 261：`usePurchaseApplyForm.ts`；其余均 ≤242） |
| 零直调 axios / `@/core/http` | ESLint `no-restricted-imports` | **通过**（请求全部经 `@/api/flow/admin-general` 与只读复用 API） |
| 零硬编码色值 | `pnpm check:colors` | **通过**（扫描 1140 个文件未发现；样式全部走令牌，含 `--blue` 等既有令牌） |
| 格式统一 | `pnpm format:check` | **通过**（`All matched files use Prettier code style!`） |
| 类型检查 | `pnpm typecheck`（vue-tsc） | **通过**（收口修复 19 个分片期类型错误后 exit 0） |
| Lint | `pnpm lint` | **通过**（0 errors；19 个 warning 均为其他模块既有 spec 的 `vue/one-component-per-file`，本任务文件 0 warning） |
| 单元测试 | `pnpm vitest run tests/unit/modules/flow/admin-general` | **通过**（4 文件 103 用例：共享 18 + A 28 + B 28 + C 29） |
| 构建 | `pnpm build` | **通过**（✓ built in 39.92s） |
| **`pnpm verify` 全绿** | typecheck+lint+format:check+check:colors+test:unit+build | **通过，exit 0**（全仓 226 测试文件 / 4325 用例通过） |
| 设计令牌 | 颜色/字号/间距走 `src/styles/tokens.scss` | **通过** |
| 中文规范（D5） | 注释/文案/提交信息中文 | **通过** |

---

## 八、与旧行为的差异清单（任务卡授权、Owner 裁定口径或已登记的纯前端最小修正）

**框架/任务卡授权类**：
1. 打印：旧 UseCarApply/OfficeToolApply/PurchaseApply 打印按钮被注释（死代码），CarSpotting/FinPay/Stay 常显；新 6 视图统一 `canPrint:true` 由框架动作栏提供（任务卡 §2.2 要求"保存/提交与打印"；实现由 winprint+`document.all` 换 `printWithFallback()`，D6.5/D14）。
2. 里程校验由旧"触摸态驱动"（formatField 置 state）改为"值驱动"（提交时按值校验）——仅服务器异常负值等不可达边界不同，方向为防御性收紧。
3. 请款单万元提示由旧 `b-modal`（含红色强调 span）改为 `ElMessageBox.alert`（一次性/禁 ESC/禁背景关闭语义保留；红色强调丢失）。
4. 只读态空值展示由旧空输入框改为「—」（FlowFieldGrid 统一范式）；部分 placeholder 采用框架默认"请输入\<标签\>"。
5. 保存/提交成功提示与返回：旧 `msg.toast`+`window.history.go(-1)` → 框架 `ElMessage.success`+`router.back()`。
6. 附件上传由旧逐文件串行+硬编码 `Constant.apiBaseUrl` 改共享 `uploadAttachmentApi` 批量上传（同端点 `/upload`、同字段名 `file`；重复选同文件缺陷由组件内置解决）。
7. 数字控件：`@mousewheel.prevent` 未迁移（Element Plus 内部控制）；采购 num/account 经 `number|null` 桥接保持字符串提交口径。
8. 弹窗/表格交互位置微调：办公用品"添加"按钮由标签行收敛到表头栏（对齐 ReimbursementItemsTable 范式）；空态提示文案统一。

**保真复刻类（旧缺陷按契约零改动保留，已登记 §九）**：
9. UseCarApply beginTime watch 比较 endTime 却提示"预计返回时间"（文案错位保真）。
10. CarSpotting 项目弹窗只回填 projectName 不回填 id。
11. OfficeToolApply 弹窗确定 else 分支整体替换（不选即确定会清空明细）。
12. FinPay `finPay` 内嵌冗余 `wfBaseMsg`（与顶层重复）。
13. `is_positive` 旧正则 alternation 松绑定（`'1.'`/`'12abc'` 放行）与空串松等放行。
14. CarSpotting checkForm 旧 `=== ''` 漏检 null → 新统一 `isEmptyValue`（兼容 el-date-picker 清空置 null 与后端返 null；条件判定由旧严格 `=== 2` 归一为数值语义，后端返字符串 '2' 时旧漏检条件必填、新按语义执行）。
15. FinPay `showNewAttach` 旧无 `finPay` 缺省保护（两分区都不渲染）→ 新兜底 0（单一附件分区）。

**纯前端最小修正类（D17.1 口径：消除空值错显，不改变业务规则，已登记）**：
16. useType 选择时同步 useTypeName（旧编辑态从不同步，载荷带空值）。
17. 入退宿 sexName/inOutStayName/isContinueName 选择时同步（旧从不赋值，新发起流程载荷恒空、只读态空白）；不覆盖详情回填的后端值。
18. 合同备案 contant 按旧类型相关语义实现（字符串态单选/数组态多选）——修正"一律真多选"的未授权变更后与旧一致。

**主 Agent 收口修正记录（分片产出经全量 typecheck/行为复核后修正）**：
19. 用车提交校验顺序由"5 必填+3 里程"校正为旧 form 声明序（里程先于 useReason；多错误并存时首条文案与旧一致），并补组合用例。
20. 共享层 `getCarUserTypeDictApi` 修复：原直接 re-export `@/api/car-qual` 的通用字典函数（未绑定 keyCode，运行时会以 `keyCode=undefined` 请求），改为绑定 `'carUserType'` 的包装函数（路径/参数契约与旧逐字一致）。
21. `wfBaseMsg` 空值统一 `?? undefined` 收敛为缺省键（对齐已合入的 useHolidayForm 范式与旧 wfId 缺省行为；旧 wfInstId 为 ''、wfId 缺省，JSON 语义等价）。
22. `carId` 下拉项 `:value="item.carId ?? ''"`（el-option 不接受 undefined）；finPay projectCode 回填 `String(...)` 归一。

---

## 九、旧代码疑似问题上报专节（只登记不擅改，供 Owner 裁定；未写入 `docs/legacy-issues.md`，编号为候选 LI-156 起）

| 候选 | 旧源码 `文件:行` | 描述 | 建议 |
|---|---|---|---|
| LI-156 | `UseCarApply.vue:341-350` | beginTime watch 比较 endTime（实际返回时间）却提示"预计返回时间" | 修文案或修比较对象；本次保真复刻 |
| LI-157 | `UseCarApply.vue:370-375`、`:22` | computed `ok()` 内写表单值（副作用 computed），`:disabled='!ok'` 恒 false 死逻辑；非申请人查看/审批时标题被当前登录用户覆盖 | 改 watch/method 显式生成 |
| LI-158 | `UseCarApply.vue:76-79` | 编辑态选 useType 后不同步 useTypeName，载荷带空值 | 前端同步或确认后端兜底（新实现已补） |
| LI-159 | `UseCarApply.vue:16` | 打印按钮被注释，打印能力不可达（死代码） | 删除或恢复（新实现按任务卡统一提供） |
| LI-160 | `CarSpotting.vue:743-755` | 项目弹窗确认只回填 projectName 不回填 projectId，载荷 id 恒空串，后端若按 id 关联即丢失 | 确认后端用法后补回填 |
| LI-161 | `CarSpotting.vue:920-983` | checkForm `=== ''` 判空漏检 null（datepicker 清空/后端返 null 时校验失效） | 统一空值助手（新实现已按 isEmptyValue 收敛） |
| LI-162 | `CarSpotting.vue:759-768` | getSubCompany 无 `.catch`，接口失败产生未处理 Promise 拒绝 | 补 catch |
| LI-163 | `CarSpotting.vue:236` | 流程图页签 wfName 误写"招待费-住宿费月结审批"（复制残留） | 改"车辆调配申请" |
| LI-164 | `CarSpotting.vue:773` | `httpCall.get('busi/carSpotting/info')` 无前导斜杠，与其它调用风格不一致 | 统一 |
| LI-165 | `PurchaseApply.vue:155` vs `:335` | 模板 `maxLength="50"` 与规则 `max_length(30)` 不一致，用户可输入 31~50 字符 | 统一口径（新实现按旧规则 30） |
| LI-166 | `PurchaseApply.vue:340` | price 的 ruleTexts 为"规格文字超出范围"（"单价"复用"规格"文案，复制残留） | 改文案 |
| LI-167 | `PurchaseApply.vue:347/354` | num/account 的 ruleTexts 两条重复（required 与 is_positive 共用同一文案） | 拆分文案 |
| LI-168 | `PurchaseApply.vue:396-403`、`:377-386` | computed `totalMoney`/`ok()` 内写表单值（副作用 computed），重渲染即覆盖用户已保存值与项目关联 | 改显式方法/watch |
| LI-169 | `OfficeToolApply.vue:441-458` | else 分支整体替换 saveGoodsList：打开弹窗不选任何项直接确定会清空全部明细 | 加保护（新实现逐条复刻未加保护） |
| LI-170 | `OfficeToolApply.vue:588` | `neckNum > item.allNum` 混用 Number 与原始值；allNum 为 undefined 时比较恒 false 直接放行 | 归一 Number 并缺省保护 |
| LI-171 | `OfficeToolApply.vue:208` + `GoodsInfoGrid.vue:97-99` | `saveState` 恒 false（死代码路径），delId 仅在删除时更新 | 清理死参数 |
| LI-172 | `FinancialInvitationApply.vue:656`（及 `StateOutApply.vue:405`） | `getDetail({ 'wfInstId': 'this.$route.query.wfInstId' })` 传字符串字面量死参数（方法体内直接用 route.query） | 删除死参数或真正使用 |
| LI-173 | `FinancialInvitationApply.vue:445-451` 与 `:500-506` | data 中 `outBank` 重复定义（后者覆盖前者，值与规则相同，暂无害） | 去重 |
| LI-174 | `FinancialInvitationApply.vue:468-474` + `:178-184` | `jbName`（合作方转款情况）表单键与载荷键保留但模板被注释，成死字段 | 确认后端是否仍读取，否则清理 |
| LI-175 | `FinancialInvitationApply.vue:540-547`、`:322-324` | `form.bidAmount` watch 为死代码（form 无该键），配套弹窗模板亦死代码 | 清理 |
| LI-176 | `FinancialInvitationApply.vue:837` | `finPay` 载荷内嵌 `wfBaseMsg`（与顶层重复） | 前后端去重（新实现按 AGENTS.md 冗余保留） |
| LI-177 | `FinancialInvitationApply.vue:712` | `res.data.finPay.showNewAttach` 未做 finPay 缺省保护，为空时抛错进 catch 静默失败；且 undefined 时附件两分区都不渲染 | 加兜底（新实现已兜底 0） |
| LI-178 | `FinancialInvitationApply.vue:769-780` | 被注释的旧 onImport 与新实现并存 | 清理 |
| LI-179 | `StateOutApply.vue:399-401` | `sealDescList` 字典拉取后模板未使用（死代码） | 清理（新实现未迁移） |
| LI-180 | `StateOutApply.vue:240-315` + `:518-542` | sexName/inOutStayName/isContinueName 从不赋值（仅详情回填），新发起流程载荷恒空串，审批人只读态看到空性别 | 后端按 code 派生或前端补联动（新实现已补） |
| LI-181 | `validator.js:54` | `is_positive` 正则 `/^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/` 交替分组优先级致 `'1.'`、`'12abc'` 被放行 | 收紧为 `/^(?:…)$/`（改则两表单校验行为同步变化，需回归；新实现保真复刻） |
| LI-182 | `validator.js:85` | `is_positive` 中 `backVal(field) == 0` 使空串 `''` 通过正数校验（依赖 required 先行拦截） | 明确空值语义 |
| LI-183 | `UseCarApply.vue:16`、`CarSpotting.vue:15` 等 6 表单 | 旧打印走 `winprint.doWinPrint` + `document.all(...)`（IE 遗产 API）操作三个盒子 display | 新框架 `window.print()`+`@media print` 承接（D6.5），无需裁定，仅备案 |

---

## 十、验证记录（在任务 worktree 内实跑，退出码均为 0）

| 命令 | 结果 |
|---|---|
| `pnpm install`（worktree 初始化） | exit 0（Done in 14.6s） |
| `pnpm vitest run tests/unit/modules/flow/admin-general`（分片各自实跑 + 主 Agent 收口复跑） | exit 0；4 文件 103 用例全绿（共享 18 / A 28 / B 28 / C 29） |
| `pnpm eslint <本任务全部新增文件>`（分片实跑 + 主 Agent 收口复跑） | exit 0，0 problems 0 warnings |
| `npx prettier --check <本任务文件>` | 初查 9 文件有格式漂移（含分片 B 未自查部分），scoped `--write` 后复跑 exit 0 |
| `pnpm typecheck`（vue-tsc -b，主 Agent 收口） | 初跑 19 个类型错误（分片期仅 scoped ESLint 未覆盖）→ 修复后 exit 0 |
| `pnpm lint`（全仓） | exit 0（0 errors；19 个既有 warning 均在其他模块 spec） |
| `pnpm format:check` | exit 0 |
| `pnpm check:colors` | exit 0（扫描 1140 个文件） |
| `pnpm test:unit`（全仓） | exit 0（226 文件 / 4325 用例） |
| `pnpm build` | exit 0（✓ built in 39.92s） |
| **`pnpm verify`** | **exit 0（全链绿）** |

---

## 十一、未验证说明

1. **未连真实后端（D19）**：全部接口经 `vi.spyOn` mock/fixture。需联调确认：各 info 接口真实返回结构（`carUse`/`carSpottingExtend`/`resultList`/`osList`/`finPay`/`stay` 键名与日期形态）、`showNewAttach` 实际取值、附件 `attachType` 是否随详情返回（旧模板即按 `attachType` 过滤显示，若后端不带则该类附件在分区中不可见——与旧行为一致）、`finPay` 内嵌冗余 `wfBaseMsg`（LI-176）后端是否兼容、保存后 `wfInstId` 回写。
2. **未做浏览器实机视觉验收**：打印分页样式、手机 H5（≤760px）自适应、只读态空附件分区隐藏的视觉效果留待 Owner 实机验收。
3. **E2E 不在本卡范围**（任务卡验证命令仅 vitest + verify）。
4. **台账未更新**：任务卡 §4 允许路径不含 `docs/migration-ledger.md`（主控独占文档），6 条路由的"起始 commit/任务号/新路径/状态（待验收）"留待主控合入后补记；本核对表第九节候选 LI 条目同步供主控录入 `docs/legacy-issues.md` 裁定。
