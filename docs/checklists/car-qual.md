# 任务核对表 T-0025：阶段 3 第三层第 6 卡 —— 车辆管理与企业资质管理（/car/* 8 条 + /qualInfo/* 2 条，共 10 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0025` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0025-car-qual` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0025`（唯一工作目录，自 `main@4f8d207` 创建，`git worktree add -b feat/T-0025-car-qual`） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核无误，与任务卡一致） |
| **新前端模块目录** | `src/modules/car-qual/`（`types.ts`、`routes.ts`、`composables/carQualPure.ts`、`composables/fuelQualPure.ts`、`components/` 5 个弹窗、`views/` 8 个视图） |
| **新前端接口文件** | `src/api/car-qual/index.ts` + `src/api/car-qual/types.ts`（本卡独占；**未修改** `src/api/index.ts` 及其他 API 文件） |
| **后端对照** | `CarManageController.java`、`CarTypeController.java`、`CarOilController.java`、`CarUseController.java`（`/busi/caruse/*`）、`AptitudeInfoController.java`、`DefCarInfoServiceImpl.java`（下拉返回 `List<String>`）（均为只读对照，接口契约零改动） |
| **本表编写与勾选方式** | 先经三路只读调研（旧前端 8 视图 + 2 路由文件 + 2 store、后端 6 组 Controller）整理行为基线，再按新实现逐项读取代码与旧源码比对勾选，条目后附新代码 `文件:行` 依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§十四 差异说明与上报」记录，不私改业务规则。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/car-qual/routes.ts` 导出路由数组**：导出 `carQualRoutes: RouteRecordRaw[]`，集中定义本卡 10 条路由（`/car` 父 + 7 子 + `/qualInfo` 父 + 1 子），由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/car-qual/routes.ts:14-88`。旧对照：`src/router/car/index.js:9-70`、`src/router/qualInfo/index.js:3-22`。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行展开（与 T-0014~T-0024 惯例一致）；新实现依据：`src/app/router.ts:25`（`import { carQualRoutes } from '@/modules/car-qual/routes'`）、`src/app/router.ts:202-203`（注释 + `...carQualRoutes`，展开于 `...crmHrRoutes` 之后、兜底路由之前）；`git diff --stat` 实测该文件仅 `3 insertions`。
- [x] **并发零冲突**：本任务分支内**未修改** `docs/migration-ledger.md` 与 `docs/legacy-issues.md`，未修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`，未修改 `src/modules/` 非 car-qual 目录，未修改 `src/api/` 其他文件；`git status` 实测改动仅 `src/app/router.ts`（3 行）与三个新增目录（`src/api/car-qual/`、`src/modules/car-qual/`、`tests/unit/modules/car-qual/`）；构建未再生 `src/components.d.ts`（所需组件声明均已存在）。
- [x] **LI-100① 根路由死重定向修正**：`/car` 重定向至 `/car/caruse`（旧 `src/router/car/index.js:12` 误跳不存在且拼写错误的 `/car/CarUseCondtion`）；新实现依据：`routes.ts:17-19`（`path: '/car'`、`name: 'CarRoot'`、`redirect: '/car/caruse'`、`meta.title` `车辆管理`）。
- [x] **`/qualInfo` 根路由重定向**：重定向至 `/qualInfo/index`（与旧 `src/router/qualInfo/index.js:6-7` 一致）；新实现依据：`routes.ts:69-71`。
- [x] **8 条子路由路径/名称/标题逐条对齐任务卡 §3.1**：`caruse`/`CarUseCondition`/车辆使用情况汇总、`carusedetail`/`CarUseDetail`/使用情况详情（`skipMenuAuth`）、`cartype`/`CarTypeConfig`/车辆类型配置、`bmenter`/`CarBasicEnter`/车辆基础信息录入、`bmdefend`/`CarBasicMaintain`/车辆基础信息维护、`fbregist`/`CarFuelRegist`/车辆油费报销登记、`fbsearch`/`CarFuelSearch`/车辆油费报销查询、`index`/`QualInfoIndex`/资质信息管理（`skipMenuAuth`）；新实现依据：`routes.ts:22-80`；路由总数经单测断言为 10 条（`tests/unit/modules/car-qual/car-qual-views.spec.ts` LI-100 回归段）。
- [x] **免授权白名单**：`/car/carusedetail` 命中 `src/core/permission/whitelist.ts:26` 的 `IGNORE_AUTH_PAGES`（旧 `Constant.js:45`），路由标记 `skipMenuAuth: true`（`routes.ts:30-34`）；`/qualInfo/index` 按任务卡 §3.1 要求标记 `skipMenuAuth: true`（`routes.ts:76-79`；旧 `Constant.js` 白名单未含该路径，属任务卡明确规定，见 §十四-6）。

---

## 三、`/car/caruse` 车辆使用情况汇总（`views/CarUseConditionView.vue`）

- [x] **路由与注册**：路径 `caruse`、路由名 `CarUseCondition`、标题 `车辆使用情况汇总`；旧对照 `src/router/car/index.js:20-26`、旧组件 `src/views/car/use_condition/UseCondition.vue`（279 行）；新实现依据：`routes.ts:22-26`、`views/CarUseConditionView.vue`（236 行）。
- [x] **查询栏**：申请人（输入，回车查询）、用途类型（下拉：正常使用 1/维修 4/保养 3/年检 2，顺序原样）、车牌号（下拉）、用车申请时间（起止两个日期）；旧对照 `UseCondition.vue:6-38,145-157`；新实现依据：`views/CarUseConditionView.vue:119-158`、`types.ts:41-47`（`CAR_USE_TYPE_OPTIONS`）。
- [x] **车牌号下拉接口**：`GET /car/manage/list/carNo`，参数 `{ assignOrg: true }`，响应为**字符串数组**（后端 `DefCarInfoServiceImpl.java:67-68` 返回 `List<String>`）；旧对照 `UseCondition.vue:255-259`；新实现依据：`src/api/car-qual/index.ts:65-71`（`listCarNoApi`）。
- [x] **起止互校验**：开始晚于结束 → 清空开始并提示「开始时间不能晚于结束时间」；结束早于开始 → 清空结束并提示「结束时间不能早于开始时间」（复刻旧 watch 语义）；旧对照 `UseCondition.vue:174-193`；新实现依据：`composables/carQualPure.ts:117-135`（`checkDateRangeOrder`）、`views/CarUseConditionView.vue:81-99`。
- [x] **列表接口契约**：`GET /car/manage/page/carUse`，参数 `{ applyName, useType, carNo, begin, end, pageNum, pageSize }`（begin/end 经旧 `util.formatTime` 语义归一为 yyyy-MM-dd）；旧对照 `UseCondition.vue:220-237`、后端 `CarManageController.java:484-496`；新实现依据：`src/api/car-qual/index.ts:55-61`、`composables/carQualPure.ts:146-165`（`buildCarUseQuery`）。
- [x] **表格列与序号**：序号（前端 index+1）、车牌号、申请人、申请日期、用途类型、用车事由、出发时间、实际返回时间（两列按 yyyy-MM-dd 展示，旧经 `util.format`）、用车公里数、操作；旧对照 `UseCondition.vue:131-142,47-57,229-231`；新实现依据：`views/CarUseConditionView.vue:166-215`、`composables/carQualPure.ts:53-79`（`formatDateSafe`）、`:424-431`（`withSerialNumbers`）。
- [x] **分页**：pageSize 固定 10，翻页/切页重请求；旧对照 `UseCondition.vue:158-159,248-252`；新实现依据：`views/CarUseConditionView.vue:64-68` + `src/components/table/OaTable.vue:133-144`。
- [x] **导出（LI-100④）**：旧 `UseCondition.vue:214` `window.open` 直拼 `?token=` → 新实现改带鉴权头的 Blob 下载，路径 `/car/manage/carUse/export` 与参数名（applyName/useType/carNo/begin/end）零改动；新实现依据：`src/api/car-qual/index.ts:73-81`（`exportCarUseApi` 走 `downloadAndSaveBlob`）、`views/CarUseConditionView.vue:71-78`、`composables/carQualPure.ts:168-182`。
- [x] **行「修改」跳转**：跳转 `/car/carusedetail?wfInstId=<instId>`（查询参数名 `wfInstId` 与旧一致；任务卡 §4.1 所写 `carUseId` 与旧源码不符，见 §十四-1）；旧对照 `UseCondition.vue:238-241`；新实现依据：`views/CarUseConditionView.vue:101-103`、`composables/carQualPure.ts:185-187`。
- [x] **查询/重置**：查询回第 1 页；重置清空筛选并回第 1 页；旧对照 `UseCondition.vue:206-211,243-247`；新实现依据：`views/CarUseConditionView.vue:52-62`。
- [x] **权限码**：旧页面零权限控制（全文无 `v-permission`），新实现同样不引入权限码；旧对照：`UseCondition.vue` 全文。
- [x] **打印行为**：**无**；旧 `UseCondition.vue` 全文无打印代码；新实现全文无打印入口。

---

## 四、`/car/carusedetail` 使用情况详情（`views/CarUseDetailView.vue`，LI-100③）

- [x] **路由与注册**：`skipMenuAuth: true`（旧白名单路由）；旧对照 `src/router/car/index.js:27-33`、旧 `Constant.js:45`；新实现依据：`routes.ts:30-34`。
- [x] **LI-100③ 恒假编辑死分支清理**：旧 `carUseDetail.vue:255-257` `isFormEdit() { return false; }` 恒为只读，其编辑分支（`v-else` 的选择/日期/输入控件）与保存/提交 machinery 为死代码；新视图按真实只读详情展示（`el-descriptions` 全字段只读），保留「返回使用情况汇总」，**不再提供保存/提交**，亦不再加载仅服务于死分支的字典 `carUserType` 与可用车辆列表（`listCanUseCar`）；新实现依据：`views/CarUseDetailView.vue:23-41,46-105`。
- [x] **详情接口契约**：`GET /busi/caruse/info`，参数 `{ wfInstId }`（取自路由 query，与旧一致）；旧对照 `src/store/modules/flow/form/admin_office/index.js:25-27`、`carUseDetail.vue:279-281`；新实现依据：`src/api/car-qual/index.ts:84-91`（`getCarUseInfoApi`）、`views/CarUseDetailView.vue:23-33`。
- [x] **字段回填与格式化**：依次以 `wfBaseMsg`、`carUse` 覆盖同名字段；申请人/申请日期/申请用途/车牌号/目的地/出发时间/预计返回时间/实际返回时间/外出公里数/返回公里数/实际用车公里数/用车事由；四个日期字段格式化为 yyyy-MM-dd 文本（复刻旧 `util.format`）；旧对照 `carUseDetail.vue:288-319`；新实现依据：`composables/carQualPure.ts:221-247`（`pickCarUseDetailForm`）、`views/CarUseDetailView.vue:51-102`。
- [x] **返回操作**：「返回使用情况汇总」跳 `/car/caruse`；旧对照 `carUseDetail.vue:417-421`；新实现依据：`views/CarUseDetailView.vue:36-38,49`。
- [x] **保存/提交接口（任务卡 §3.2 要求定义，本页不再调用）**：`POST /busi/caruse/save`、`POST /busi/caruse/submit`，载荷 `{ carUse, wfBaseMsg }`（剥离 applyManName/applyDate，wfBaseMsg 取 wfInstId/wfId/wfTitle/importance）；旧对照 `store/admin_office/index.js:16-22`、`carUseDetail.vue:357-388`；新实现依据：`src/api/car-qual/index.ts:105-118`、`composables/carQualPure.ts:249-262`。**说明**：LI-100③ 后本页无编辑入口，两函数随字典函数一并按任务卡 §3.2 定义留存（见 §十四-7）。
- [x] **用车类型字典（任务卡 §3.2 要求定义）**：`GET /sm/dict/getDictValByKeyCode`（`keyCode=carUserType`）；旧对照 `carUseDetail.vue:273`；新实现依据：`src/api/car-qual/index.ts:125`（`getCarUserTypeDictApi`，委托 `src/api/sys/dict` 的 `getSmDictValByKeyCodeApi`，不重复定义路径）。

---

## 五、`/car/cartype` 车辆类型配置（`views/CarTypeView.vue`）

- [x] **路由与注册**：路径 `cartype`、路由名 `CarTypeConfig`、标题 `车辆类型配置`；旧对照 `src/router/car/index.js:34-40`、旧组件 `src/views/car/car_type/CarType.vue`（225 行）；新实现依据：`routes.ts:36-40`。
- [x] **列表接口契约**：`GET /car/type/page/carType`，参数 `{ pageNum, pageSize }`；旧对照 `CarType.vue:133-148`、后端 `CarTypeController.java:90-102`；新实现依据：`src/api/car-qual/index.ts:134-140`。
- [x] **表格列**：序号（前端 index+1）、车牌类型名称 `typeName`、创建日期 `createTime`、操作（删除）；旧对照 `CarType.vue:97-102`；新实现依据：`views/CarTypeView.vue:122-132`。
- [x] **工具栏**：添加（弹窗输入车辆类型名称）；旧对照 `CarType.vue:7-9`；新实现依据：`views/CarTypeView.vue:118-121`。
- [x] **新增接口契约**：`GET /car/type/save/carType`，参数 **`carTypeNames`**（复数，后端 `@RequestParam List<String>`，`CarTypeController.java:45-47`；任务卡 §4.1 所写单数 `carTypeName` 与旧源码不符，见 §十四-2）；空值拦截「车辆类型名称不能为空！」；旧对照 `CarType.vue:188-203`；新实现依据：`src/api/car-qual/index.ts:143-149`、`composables/carQualPure.ts:264-276`、`views/CarTypeView.vue:66-77`。
- [x] **删除接口契约**：`GET /car/type/batchRemove/carType`，参数 `carTypeIds`；确认文案「您确认要删除该车牌类型?」，成功「删除成功！」并回第 1 页；旧对照 `CarType.vue:173-187`；新实现依据：`src/api/car-qual/index.ts:152-157`、`views/CarTypeView.vue:86-100`、`composables/carQualPure.ts:278-281`。
- [x] **删除按钮取行（行为等价说明）**：旧版删除取行点击选中的 `form.carTypeId`（行点击与删除可脱耦，未选行时传空，`CarType.vue:155-166,179-182`）；新实现按所点行直接传该行 `carTypeId`，对外参数契约不变，交互更确定（见 §十四-3）。
- [x] **分页**：pageSize 固定 10；旧对照 `CarType.vue:103-104`；新实现依据：`views/CarTypeView.vue:31,53-57`。

---

## 六、`/car/bmenter` 车辆基础信息录入（`views/CarBasicEnterView.vue` + `components/CarBasicEditDialog.vue`，LI-100②④）

- [x] **路由与注册**：路径 `bmenter`、路由名 `CarBasicEnter`、标题 `车辆基础信息录入`；旧对照 `src/router/car/index.js:41-47`、旧组件 `src/views/car/basic_message/BasicMessage.vue`（451 行）；新实现依据：`routes.ts:42-46`。
- [x] **工具栏**：导入（Excel 上传）、下载模板、添加；旧对照 `BasicMessage.vue:6-20`；新实现依据：`views/CarBasicEnterView.vue:158-177`。
- [x] **列表接口契约**：`GET /car/manage/carinfo/page`，参数 `{ carNo:'', vin:'', engineNum:'', certNo:'', pageNum, pageSize }`（四项筛选恒传空串）；旧对照 `BasicMessage.vue:252-272`、后端 `CarManageController.java:189-190`；新实现依据：`src/api/car-qual/index.ts:165-171`、`composables/carQualPure.ts:326-334`。
- [x] **表格列**：序号、车牌号、车架号、型号（`carTypeName`）、登记证书号（`certNo`）、发动机号码、年检时间、维修保养时间、保险到期时间（三日期按 yyyy-MM-dd 展示）、操作（编辑/删除/停用|启用）；旧对照 `BasicMessage.vue:201-212,22-37`；新实现依据：`views/CarBasicEnterView.vue:179-245`。
- [x] **车辆类型下拉接口**：`GET /car/manage/list/cartype`（无参数，返回 `{carTypeId, typeName}` 列表）；旧对照 `BasicMessage.vue:273-280`、后端 `CarManageController.java:326-329`；新实现依据：`src/api/car-qual/index.ts:174-177`。
- [x] **弹窗表单与必填**：车牌号（必填「车牌号不能为空」）、车架号（必填「车架号不能为空」）、车辆类型（必填「车辆类型不能为空」）、发动机号码、登记书证号、年检时间、维修保养时间、保险到期时间；规则顺序与文案对齐旧 `formData` 的 `ruleTexts`；旧对照 `BasicMessage.vue:64-97,107-158`；新实现依据：`components/CarBasicEditDialog.vue:108-152`、`composables/carQualPure.ts:292-304`。
- [x] **LI-100② 日期控件修复**：旧 `BasicMessage.vue:85,90,95` 使用未导入/注册的 `<vue-datepicker-local>`（组件 `components: {}`），导致年检/维修保养/保险到期三日期无法渲染；新弹窗三个日期统一 `<el-date-picker value-format="YYYY-MM-DD">`；新实现依据：`components/CarBasicEditDialog.vue:131-152`；单测断言弹窗内 ElDatePicker 数量为 3 且 `valueFormat` 为 `YYYY-MM-DD`、无 `VueDatepickerLocal`（`car-qual-views.spec.ts` LI-100② 段）。
- [x] **新增接口契约**：`POST /car/manage/info/input`，请求体为**单元素数组** `[dict]`（后端 `@RequestBody List<BaseCarMsg>`）；旧对照 `BasicMessage.vue:381-388`、后端 `CarManageController.java:77-79`；新实现依据：`src/api/car-qual/index.ts:183-187`、`composables/carQualPure.ts:311-320`、`components/CarBasicEditDialog.vue:73-96`。
- [x] **修改接口契约**：`POST /car/manage/info/update`，请求体为对象，编辑态凭 `carId > 0` 判定（对齐旧 `BasicMessage.vue:374`）；旧对照 `BasicMessage.vue:374-380`、后端 `CarManageController.java:383-385`；新实现依据：`src/api/car-qual/index.ts:192-195`、`composables/carQualPure.ts:306-308`（`isCarInfoEdit`）。
- [x] **日期提交形态**：三个日期经 `toTimestampMs` 转毫秒时间戳（复刻旧 `util.formatTimeStamp`，空值传空串）；旧对照 `BasicMessage.vue:371-373`、`util.js:172-175`；新实现依据：`composables/carQualPure.ts:94-102`、`:311-320`。
- [x] **删除接口契约**：`GET /car/manage/remove/batch`，参数 `carIds`；确认「您确认要删除该车辆信息?」，成功「删除成功！」；旧对照 `BasicMessage.vue:339-353`、后端 `CarManageController.java:359-361`；新实现依据：`src/api/car-qual/index.ts:201-204`、`views/CarBasicEnterView.vue:105-120`。
- [x] **停用/启用接口契约**：`GET /car/manage/disableCar`、`GET /car/manage/enableCar`，参数 `carId`；确认「您确认停用吗？」/「您确认启用吗？」，成功「停用成功！」/「启用成功！」；按钮显隐按 `state==1` 显示停用、`state==0` 显示启用；旧对照 `BasicMessage.vue:35-36,395-416`、后端 `CarManageController.java:559-586`；新实现依据：`src/api/car-qual/index.ts:210-222`、`views/CarBasicEnterView.vue:122-150,225-240`。
- [x] **下载模板（LI-100④）**：旧 `BasicMessage.vue:250` `window.open` 直拼 `?token=` → 新实现改 Blob 下载，路径 `/car/manage/file/download` 零改动；新实现依据：`src/api/car-qual/index.ts:227-231`、`views/CarBasicEnterView.vue:69-77`。
- [x] **Excel 导入接口契约**：`POST /car/manage/carinfo/import`（multipart，字段名 `file`），成功「导入成功 ！」并刷新列表；旧对照 `BasicMessage.vue:300-313`、后端 `CarManageController.java:142-144`；新实现依据：`src/api/car-qual/index.ts:236-238`（复用 `uploadFiles`）、`views/CarBasicEnterView.vue:79-90`。旧版无扩展名校验，新实现保持原样（`accept` 仅作选择提示）。
- [x] **编辑回填**：旧版经行点击把整行值拷入表单（`rowClicked`）再开弹窗；新实现按所点行直接回填（含三日期经 `toDateInputValue` 转 `YYYY-MM-DD`）；旧对照 `BasicMessage.vue:314-338`；新实现依据：`components/CarBasicEditDialog.vue:52-70`、`composables/carQualPure.ts:81-87`。
- [x] **成功文案**：添加「添加成功！」、修改「修改成功！」；旧对照 `BasicMessage.vue:377,384`；新实现依据：`components/CarBasicEditDialog.vue:86-92`。

---

## 七、`/car/bmdefend` 车辆基础信息维护（`views/CarBasicMaintainView.vue` + `components/CarMaintainFeeDialog.vue` + `components/CarMaintainRecordDialog.vue`）

- [x] **路由与注册**：路径 `bmdefend`、路由名 `CarBasicMaintain`、标题 `车辆基础信息维护`；旧对照 `src/router/car/index.js:48-54`、旧组件 `src/views/car/message_maintenance/MsgMaintenance.vue`（400 行）；新实现依据：`routes.ts:48-52`。
- [x] **查询栏与四项下拉**：车牌号（`/car/manage/list/carNo`，`assignOrg:true`）、车架号（`/car/manage/list/carVin`）、发动机号码（`/car/manage/list/carEngineNum`）、登记证书号（`/car/manage/list/carCertNo`）；后端四项均返回 `List<String>`（`DefCarInfoServiceImpl.java:67-88`）；旧对照 `MsgMaintenance.vue:6-32,352-377`；新实现依据：`src/api/car-qual/index.ts:270-293`、`views/CarBasicMaintainView.vue:114-141`。
- [x] **列表接口契约**：`GET /car/manage/carinfo/page`，参数为四项筛选 + `pageNum/pageSize`；旧对照 `MsgMaintenance.vue:335-351`；新实现依据：`composables/carQualPure.ts:390-402`（`buildCarMaintainListParams`）。
- [x] **表格列与单选**：勾选（单选）、序号、车牌号、车架号、发动机号码、型号、登记证书号；旧版为行内复选框单选 + 行点击选中（`MsgMaintenance.vue:47-53,295-307,317-322`），新实现用 `el-radio` 单选列 + 行点击选中（`highlight-current-row`），选中车辆后维护类按钮才可用；新实现依据：`views/CarBasicMaintainView.vue:143-186,207-214`。
- [x] **导出（LI-100④）**：旧 `MsgMaintenance.vue:251` `window.open` 直拼 `?token=` → 新实现改 Blob 下载，路径 `/car/manage/carinfo/export` 与参数名（carNo/vin/engineNum/certNo）零改动；新实现依据：`src/api/car-qual/index.ts:296-302`、`composables/carQualPure.ts:405-416`、`views/CarBasicMaintainView.vue:93-101`。
- [x] **维修/保养/年检入口**：三个按钮（类型 1/2/3），未选中车辆时禁用（与旧 `:disabled="carId==''` 语义一致），弹窗标题「维修车辆」/「保养车辆」/「年检车辆」；旧对照 `MsgMaintenance.vue:40-42,253-270`；新实现依据：`views/CarBasicMaintainView.vue:156-170,103-110`、`components/CarMaintainFeeDialog.vue:33`。
- [x] **维护费用校验**：空 →「维护费用不能为空！」；`parseFloat < 0` →「维护费用不能小于0！」；旧对照 `MsgMaintenance.vue:271-283`；新实现依据：`composables/carQualPure.ts:355-365`、`components/CarMaintainFeeDialog.vue:39-50`。
- [x] **维护接口契约**：`GET /car/manage/car/maintain`，参数 `{ carId, maintainType, maintainFee }`（费用 `parseFloat`）；成功「维护成功！」；旧对照 `MsgMaintenance.vue:284-291`、后端 `CarManageController.java:411-413`；新实现依据：`src/api/car-qual/index.ts:261-265`、`composables/carQualPure.ts:367-373`、`components/CarMaintainFeeDialog.vue:44-56`。
- [x] **维护记录弹窗**：标题「【车牌】维护记录」；列：序号、维护类型（1 维修/2 保养/3 年检中文映射）、维护时间、维护费用(元)；旧对照 `MsgMaintenance.vue:86-106,89-93,213-221`；新实现依据：`components/CarMaintainRecordDialog.vue:35,94-108`、`composables/carQualPure.ts:376-380`（`formatMaintainType`）。
- [x] **维护记录分页契约**：`POST /car/manage/pageCarMaintain`，请求体 `{ carId, pageSize, pageNo }`，每页 5 条（注意分页参数名为 **pageNo**，后端 `CarManageController.java:550-551` 读 `filter.pageNo`）；旧对照 `MsgMaintenance.vue:185-186,226-241`；新实现依据：`src/api/car-qual/index.ts:250-257`、`composables/carQualPure.ts:376-380`、`components/CarMaintainRecordDialog.vue:43-54`。
- [x] **查询/重置**：查询回第 1 页、重置清空筛选回第 1 页；旧对照 `MsgMaintenance.vue:242-247,323-327`；新实现依据：`views/CarBasicMaintainView.vue:75-85`。
- [x] **维护成功后弹窗关闭（行为修正说明）**：旧版 `onOk` 成功后未关闭费用弹窗（`MsgMaintenance.vue:288-291` 无 `showMaintainModal=false`），新实现在保存成功后关窗并刷新列表（交互修正，接口契约不变，见 §十四-4）。

---

## 八、`/car/fbregist` 车辆油费报销登记（`views/CarFuelRegistView.vue` + `components/CarFuelExpenseDialog.vue`）

- [x] **路由与注册**：路径 `fbregist`、路由名 `CarFuelRegist`、标题 `车辆油费报销登记`；旧对照 `src/router/car/index.js:55-61`、旧组件 `src/views/car/fuelbills_bxdj/FuelbillsRegist.vue`（302 行）；新实现依据：`routes.ts:54-58`。
- [x] **列表接口契约**：`GET /car/oil/page/expense`，参数 `{ carNo:'', staffName:'', beginTime:'', endTime:'', pageNum, pageSize }`（旧版恒传空串筛选）；旧对照 `FuelbillsRegist.vue:213-233`、后端 `CarOilController.java:106-107`；新实现依据：`src/api/car-qual/index.ts:312-318`、`composables/fuelQualPure.ts:78-92`（`buildOilExpenseQuery`）。
- [x] **表格列**：序号、车牌号、登记日期、报销金额、余额、报销人；旧对照 `FuelbillsRegist.vue:151-158`；新实现依据：`views/CarFuelRegistView.vue:98-107`。
- [x] **工具栏**：添加（「车费邮费报销登记」弹窗）；旧对照 `FuelbillsRegist.vue:7-9,36`；新实现依据：`views/CarFuelRegistView.vue:94-97`、`components/CarFuelExpenseDialog.vue:88`。
- [x] **弹窗表单与校验**：车牌号码（下拉，必填「车牌号不能为空」）、报销人（下拉，必填「报销人不能为空」）、余额（必填「余额不能为空」/「余额必须为有效数字」/「余额超出范围」，规则 `required|is_positive|max_length(16)`）、报销金额（同构，「报销金额…」）、登记日期（日期，必填「登记日期不能为空」）；旧 `is_positive` 正则与 `== 0` 宽松分支、`max_length` 字符串长度语义逐条复刻；旧对照 `FuelbillsRegist.vue:38-60,71-108`、`validator.js:49,54,84-100`；新实现依据：`components/CarFuelExpenseDialog.vue:89-125`、`composables/fuelQualPure.ts:31-63`。
- [x] **车牌号下拉接口**：`GET /car/manage/list/carNo`（`assignOrg:true`，字符串数组）；旧对照 `FuelbillsRegist.vue:239-246`；新实现依据：`src/api/car-qual/index.ts:65-71`。
- [x] **报销人下拉接口契约**：`GET /staff/base/page`，参数 `{ pageNo: 1, pageSize: 100000, deleteMark: 0, state: 1 }`（一次拉全量）；旧对照 `FuelbillsRegist.vue:247-251`；新实现依据：`src/api/car-qual/index.ts:343-350`。
- [x] **登记接口契约**：`POST /car/oil/expense/reg`，请求体为**单元素数组**，元素 `{ carNo, staffId, balance, amount, regDate }`，`regDate` 归一为 `yyyy-MM-dd` 字符串（复刻旧 `util.formatTime`）；旧对照 `FuelbillsRegist.vue:256-278`、后端 `CarOilController.java:62-64`；新实现依据：`src/api/car-qual/index.ts:323-326`、`composables/fuelQualPure.ts:66-75`。
- [x] **成功文案**：「登记成功！」；旧对照 `FuelbillsRegist.vue:275`；新实现依据：`components/CarFuelExpenseDialog.vue:63`。
- [x] **分页**：pageSize 固定 10；旧对照 `FuelbillsRegist.vue:161-163`；新实现依据：`views/CarFuelRegistView.vue:26,53-57`。

---

## 九、`/car/fbsearch` 车辆油费报销查询（`views/CarFuelSearchView.vue`）

- [x] **路由与注册**：路径 `fbsearch`、路由名 `CarFuelSearch`、标题 `车辆油费报销查询`；旧对照 `src/router/car/index.js:62-68`、旧组件 `src/views/car/fuelbills_bxcx/FuelbillsSearch.vue`（240 行）；新实现依据：`routes.ts:60-64`。
- [x] **查询栏**：车牌号（下拉）、报销人（输入，回车查询）、登记时间（起止日期，互校验文案同汇总页）；旧对照 `FuelbillsSearch.vue:6-31,142-161`；新实现依据：`views/CarFuelSearchView.vue:114-146,81-99`。
- [x] **列表接口契约**：`GET /car/oil/page/expense`，参数为筛选 + 分页（beginTime/endTime 经旧 `util.formatTime` 语义归一）；旧对照 `FuelbillsSearch.vue:189-206`；新实现依据：`src/api/car-qual/index.ts:312-318`、`composables/fuelQualPure.ts:78-92`。
- [x] **表格列与工具栏**：列同登记页（序号/车牌号/登记日期/报销金额/余额/报销人）；工具栏「导出」；旧对照 `FuelbillsSearch.vue:33-40,115-122`；新实现依据：`views/CarFuelSearchView.vue:148-176`。
- [x] **导出（LI-100④）**：旧 `FuelbillsSearch.vue:187` `window.open` 直拼 `?token=` → 新实现改 Blob 下载；**后端路径拼写 `/car/oil/expore/expense` 原样保留**（非 `export` 笔误修正，后端 `CarOilController.java:129` 即为 `expore`），参数名 carNo/staffName/beginTime/endTime 零改动；新实现依据：`src/api/car-qual/index.ts:332-338`、`composables/fuelQualPure.ts:95-108`、`views/CarFuelSearchView.vue:71-78`。
- [x] **查询/重置/分页**：同汇总页模式；旧对照 `FuelbillsSearch.vue:171-184,207-211`；新实现依据：`views/CarFuelSearchView.vue:52-69`。

---

## 十、`/qualInfo/index` 资质信息管理（`views/QualInfoView.vue` + `components/QualInfoEditDialog.vue`）

- [x] **路由与注册**：`/qualInfo` 重定向 `/qualInfo/index`；子路由路径 `index`、路由名 `QualInfoIndex`、标题 `资质信息管理`、`skipMenuAuth: true`（任务卡 §3.1）；旧对照 `src/router/qualInfo/index.js:3-22`、旧组件 `src/views/qualInfo/Index.vue`（357 行）；新实现依据：`routes.ts:67-81`。
- [x] **工具栏**：添加顶级、添加子级（需选中）、编辑（需选中）、删除（需选中）、全部展开、全部折叠、刷新；旧对照 `Index.vue:6-23`；新实现依据：`views/QualInfoView.vue:140-153`。
- [x] **资质树加载接口**：`GET /sys/aptitude/tree`（响应 `data.subAptitudes` 为一级子节点，后端递归返回全量树，`AptitudeInfoController.java:132-142`）；旧对照 `Index.vue:178-188`、`store/qualInfo/index.js:20-24`；新实现依据：`src/api/car-qual/index.ts:370-378`、`views/QualInfoView.vue:41-52`。
- [x] **树归一与虚拟根**：`subAptitudes → children`、`title = aptitudeName`、递归归一（复刻旧 `formtTreeData`）；虚拟根「资质信息」（aptitudeId `'0'`）；旧对照 `Index.vue:79-89,149-155`；新实现依据：`composables/fuelQualPure.ts:113-153`、`types.ts:178-179`。
- [x] **节点点击与子级刷新**：仅真实节点（aptitudeId > 0）参与选中；点击后经 `GET /sys/aptitude/listByUp`（参数 `upAptitudeId`）刷新该节点子级（复刻旧 `treeSel`）；旧对照 `Index.vue:316-330`、`store/qualInfo/index.js:15-19`；新实现依据：`views/QualInfoView.vue:67-76`、`composables/fuelQualPure.ts:156-159`（`isRealQualNode`）。
- [x] **全部展开/折叠**：`el-tree` 无公开 expandAll/collapseAll，经其内部 store 节点集合实现（手法同 `system/menu/views/SystemMenuView.vue:68-76`）；旧对照 `Index.vue:336-348`（旧为重新拉树并切换 expanded）；新实现依据：`views/QualInfoView.vue:56-65`。
- [x] **新增/编辑弹窗表单**：资质名称（必填「资质名称不能为空」）、资质类型（必填「资质类型不能为空」，选项 1 资质大类/2 专业类型/3 资质等级）、排序（必填「排序不能为空」，默认 `'10'`）；标题「资质信息新增【顶级资质信息】」/「资质信息新增【上级资质名称：X】」/「资质信息编辑」；旧对照 `Index.vue:27-44,52-78,108-146,209-232`；新实现依据：`components/QualInfoEditDialog.vue:48-53,100-133`、`composables/fuelQualPure.ts:162-171`、`types.ts:152-176`。
- [x] **保存接口契约**：`POST /sys/aptitude/save`；顶级新增 `upAptitudeId=0`，子级新增取选中节点 `aptitudeId`（复刻旧 `onEditOk` 归算）；旧对照 `Index.vue:254-299`、`store/qualInfo/index.js:34-36`、后端 `AptitudeInfoController.java:48-50`；新实现依据：`src/api/car-qual/index.ts:393-397`、`composables/fuelQualPure.ts:173-192`、`components/QualInfoEditDialog.vue:75-96`。
- [x] **修改接口契约**：`POST /sys/aptitude/update`，编辑态回传 `aptitudeId`，**不回传 `upAptitudeId`**（与旧一致）；旧对照 `Index.vue:266-273`、后端 `AptitudeInfoController.java:69-71`；新实现依据：`src/api/car-qual/index.ts:402-405`、`composables/fuelQualPure.ts:194-205`。
- [x] **删除接口契约与前置拦截**：`GET /sys/aptitude/remove`，参数 `aptitudeId`；有子级时前端先拦截「请先删除子级资质信息！」（后端亦有同级校验「请先删除下级资质」）；确认「您确认删除资质信息【X】吗？」，成功「删除成功！」并清空选中刷新；旧对照 `Index.vue:233-253`、`store/qualInfo/index.js:27-31`、后端 `AptitudeInfoController.java:84-106`；新实现依据：`src/api/car-qual/index.ts:384-388`、`views/QualInfoView.vue:98-116`、`composables/fuelQualPure.ts:161-164`（`canRemoveQualNode`）。
- [x] **保存/修改成功后清空选中并整树刷新**（复刻旧 `saveCateInfo`/`updateCateInfo` 的 `selectedMenu=null` + `getInfoList(0)`）；旧对照 `Index.vue:286-311`；新实现依据：`views/QualInfoView.vue:125-127,41-52`。
- [x] **资质附件（任务卡 §4.1 提及）**：旧 `Index.vue` 与后端 `AptitudeInfoController`/`DefAptitudeInfo` 均无附件字段与接口，无契约依据，**未实现**（见 §十四-5）。

---

## 十一、接口契约汇总（路径/方法/参数逐条对齐）

| 分组 | 路径 | 方法 | 关键参数/载荷 | 新实现依据 |
|---|---|---|---|---|
| 车辆使用 | `/car/manage/page/carUse` | GET | `applyName,useType,carNo,begin,end,pageNum,pageSize` | `api/car-qual/index.ts:55-61` |
| 车辆使用 | `/car/manage/list/carNo` | GET | `assignOrg:true`（响应字符串数组） | `api/car-qual/index.ts:65-71` |
| 车辆使用 | `/car/manage/carUse/export` | GET | 同上筛选（Blob 下载） | `api/car-qual/index.ts:73-81` |
| 用车详情 | `/busi/caruse/info` | GET | `wfInstId` | `api/car-qual/index.ts:84-91` |
| 用车详情 | `/busi/caruse/save`、`/busi/caruse/submit` | POST | `{ carUse, wfBaseMsg }` | `api/car-qual/index.ts:105-118` |
| 用车详情 | `/busi/caruse/listCanUseCar` | GET | `{ deleteMark: 0 }` | `api/car-qual/index.ts:96-101` |
| 用车详情 | `/sm/dict/getDictValByKeyCode` | GET | `keyCode=carUserType` | `api/car-qual/index.ts:125` |
| 车辆类型 | `/car/type/page/carType` | GET | `pageNum,pageSize` | `api/car-qual/index.ts:134-140` |
| 车辆类型 | `/car/type/save/carType` | GET | `carTypeNames`（复数） | `api/car-qual/index.ts:143-149` |
| 车辆类型 | `/car/type/batchRemove/carType` | GET | `carTypeIds` | `api/car-qual/index.ts:152-157` |
| 车辆基础信息 | `/car/manage/carinfo/page` | GET | `carNo,vin,engineNum,certNo,pageNum,pageSize` | `api/car-qual/index.ts:165-171` |
| 车辆基础信息 | `/car/manage/list/cartype` | GET | 无 | `api/car-qual/index.ts:174-177` |
| 车辆基础信息 | `/car/manage/info/input` | POST | `[dict]` 单元素数组，日期毫秒时间戳 | `api/car-qual/index.ts:183-187` |
| 车辆基础信息 | `/car/manage/info/update` | POST | 对象，日期毫秒时间戳 | `api/car-qual/index.ts:192-195` |
| 车辆基础信息 | `/car/manage/remove/batch` | GET | `carIds` | `api/car-qual/index.ts:201-204` |
| 车辆基础信息 | `/car/manage/enableCar`、`/car/manage/disableCar` | GET | `carId` | `api/car-qual/index.ts:210-222` |
| 车辆基础信息 | `/car/manage/file/download` | GET | 无（Blob 下载） | `api/car-qual/index.ts:227-231` |
| 车辆基础信息 | `/car/manage/carinfo/import` | POST | multipart 字段 `file` | `api/car-qual/index.ts:236-238` |
| 车辆维护 | `/car/manage/pageCarMaintain` | POST | `{ carId, pageSize, pageNo }` | `api/car-qual/index.ts:250-257` |
| 车辆维护 | `/car/manage/car/maintain` | GET | `carId,maintainType,maintainFee` | `api/car-qual/index.ts:261-265` |
| 车辆维护 | `/car/manage/list/carVin`、`/carEngineNum`、`/carCertNo` | GET | 无（字符串数组） | `api/car-qual/index.ts:270-293` |
| 车辆维护 | `/car/manage/carinfo/export` | GET | 四项筛选（Blob 下载） | `api/car-qual/index.ts:296-302` |
| 油费报销 | `/car/oil/page/expense` | GET | `carNo,staffName,beginTime,endTime,pageNum,pageSize` | `api/car-qual/index.ts:312-318` |
| 油费报销 | `/car/oil/expense/reg` | POST | `[dict]` 单元素数组，`regDate` 为 yyyy-MM-dd | `api/car-qual/index.ts:323-326` |
| 油费报销 | `/car/oil/expore/expense` | GET | 四项筛选（Blob 下载，**拼写 expore 原样保留**） | `api/car-qual/index.ts:332-338` |
| 油费报销 | `/staff/base/page` | GET | `pageNo:1,pageSize:100000,deleteMark:0,state:1` | `api/car-qual/index.ts:343-350` |
| 企业资质 | `/sys/aptitude/listByUp` | GET | `upAptitudeId` | `api/car-qual/index.ts:361-365` |
| 企业资质 | `/sys/aptitude/tree` | GET | `upAptitudeId`（响应 `subAptitudes`） | `api/car-qual/index.ts:370-378` |
| 企业资质 | `/sys/aptitude/remove` | GET | `aptitudeId` | `api/car-qual/index.ts:384-388` |
| 企业资质 | `/sys/aptitude/save`、`/sys/aptitude/update` | POST | `{ aptitudeId?,aptitudeName,aptitudeType,sort,upAptitudeId? }` | `api/car-qual/index.ts:393-405` |

---

## 十二、LI-100 已裁定项落实明细

| 项 | 裁定内容 | 落实情况 | 依据 |
|---|---|---|---|
| LI-100① | `/car` 根路由死重定向修正至 `/car/caruse` | ✅ 已落实，单测断言 redirect 值 | `routes.ts:17-19`；`car-qual-views.spec.ts` LI-100① 段 |
| LI-100② | `<vue-datepicker-local>` 未注册致三日期失效 → 统一 `el-date-picker value-format="YYYY-MM-DD"` | ✅ 已落实（年检/维修保养/保险到期三处），单测断言 3 个 ElDatePicker 且无 VueDatepickerLocal | `components/CarBasicEditDialog.vue:131-152`；`car-qual-views.spec.ts` LI-100② 段 |
| LI-100③ | `carUseDetail` `isFormEdit` 恒假死分支清理，按真实只读详情展示并保留返回 | ✅ 已落实：全字段只读 `el-descriptions` + 返回按钮，无保存/提交控件 | `views/CarUseDetailView.vue:46-105`；`car-qual-views.spec.ts` 详情段 |
| LI-100④ | 4 处导出/模板下载移除 URL 明文 `?token=`，改 HTTP 客户端 Blob 鉴权下载（保留 `/car/oil/expore/expense` 拼写） | ✅ 已落实 4 处：`UseCondition` 导出、`BasicMessage` 模板下载、`MsgMaintenance` 导出、`FuelbillsSearch` 导出；单测断言调 Blob 接口且 `window.open` 未被调用 | `api/car-qual/index.ts:73-81,227-231,296-302,332-338`；`car-qual-views.spec.ts` 各导出段 + LI-100④ 断言 |

---

## 十三、单测覆盖

- [x] **`tests/unit/modules/car-qual/car-qual-pure.spec.ts`（36 条）**：日期助手四形态与起止互校验、车辆使用查询/导出/详情回填/保存组装、车辆类型参数与名称校验、车辆信息表单校验（规则顺序）与提交载荷（时间戳/空值/编辑态）、维护费用校验与记录分页（pageNo）、油费校验（is_positive/max_length 旧语义）与载荷/查询/导出参数、资质树归一（虚拟根/递归/expanded）、资质校验与 top/sub 保存归算与 update 载荷、序号助手不修改入参。
- [x] **`tests/unit/modules/car-qual/car-qual-views.spec.ts`（39 条）**：汇总页（首载/查询重置页码/重置/导出不拼 token/跳转 wfInstId/起止互校验）、详情页（wfInstId 拉取/只读无保存控件/无参不请求/返回）、类型页（空名拦截/carTypeNames 保存/carTypeIds 删除）、录入页（四项空筛/模板 Blob/导入/删除停用启用话术）、编辑弹窗（LI-100② 三日期/新增数组载荷/修改对象载荷/必填文案）、维护页（四项下拉/导出/未选禁用/维修载荷/记录 pageNo 分页）、登记页（报销人参数/单元素数组载荷/regDate 字符串）、查询页（查询重置导出/起止互校验）、资质页（树渲染/节点选中与子级刷新/顶级 upAptitudeId=0/子级取选中节点/编辑 update/子级删除拦截/展开折叠刷新）、LI-100 路由回归（10 条路由与 redirect/skipMenuAuth）。
- [x] **全量回归**：`pnpm test:unit` 68 个文件 1298 条用例全部通过（本卡新增 75 条）。

---

## 十四、差异说明与上报（任务卡/旧源码不一致，未私改）

1. **详情跳转参数名**：任务卡 §3.1/§4.1 写 `/car/carusedetail?carUseId=...`，但旧源码实为 `wfInstId`（`UseCondition.vue:240` 推送、`carUseDetail.vue:279` 读取）。按「接口契约零改动」保留 `wfInstId`（`composables/carQualPure.ts:185-187`）。
2. **车辆类型保存参数名**：任务卡 §4.1 写传 `carTypeName`，旧源码实为复数 `carTypeNames`（`CarType.vue:195`，后端 `CarTypeController.java:47` 为 `List<String>`）。保留 `carTypeNames`。
3. **车辆类型删除交互**：旧版删除按钮取行点击选中的 `carTypeId`（可与所点行脱耦）；新实现按所点行删除，对外参数契约不变。属交互确定性修正，非接口改动。
4. **维护费用弹窗成功后关窗**：旧版 `MsgMaintenance.vue:288-291` 成功后未关闭弹窗；新实现保存成功后关窗并刷新。属交互修正，非接口改动。
5. **资质附件**：任务卡 §4.1 称「支持资质附件上传、预览与下载」，但旧 `qualInfo/Index.vue`、`AptitudeInfoController.java`、`DefAptitudeInfo.java` 均无附件字段/接口，无契约依据，未实现（不新增无依据功能）。
6. **`/qualInfo/index` 免授权**：旧 `Constant.js:44-51` 白名单未含 `/qualInfo/index`，任务卡 §3.1 明确要求 `skipMenuAuth: true`，按任务卡落实（迁移台账同口径）。
7. **详情页字典/可用车/保存提交接口留存**：LI-100③ 后只读详情不再调用 `carUserType` 字典、`listCanUseCar` 与保存/提交接口；按任务卡 §3.2「集中定义」要求仍在 `src/api/car-qual/index.ts` 定义（`getCarUserTypeDictApi`/`listCanUseCarApi`/`saveCarUseApi`/`submitCarUseApi`），无调用方。
8. **用车详情字段集**：任务卡 §4.1 提及「随行人员、车辆调配」，旧 `carUseDetail.vue` 表单无该字段（流程表单 `UseCarApply.vue` 亦无），按旧字段集实现。
9. **LI-100② 涉及日期**：任务卡行文含「购买日期」，旧 `BasicMessage.vue` 实际为年检时间/维修保养时间/保险到期时间三处，三处均已替换。
10. **LI-100③ 行号**：任务卡记 `carUseDetail.vue:259-261`，实测为 `:255-257`（`isFormEdit() { return false; }`）。
11. **仓库级观察（上报，不在本卡修改）**：`pnpm typecheck`（`vue-tsc --noEmit` 作用于 solution 型 `tsconfig.json`，`files: []` 且无 `-b`）实测为空跑——以含明显类型错误的探针文件验证退出码为 0；真实类型门禁为 `pnpm build` 内的 `vue-tsc -b`（本卡已实跑通过）。该脚本/配置修正属公共层改动，需单独成卡，建议主控/Owner 裁定。

---

## 十五、验证命令与结果（任务 worktree 内实跑）

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 退出码 0（注意：见 §十四-11，该脚本当前为空跑；真实类型检查另经 `pnpm exec vue-tsc -b --force` 退出码 0） |
| `pnpm lint` | 退出码 0（0 error；3 个 warning 均为 T-0020 既有文件 `src/modules/info/views/InfoDetailView.vue` 的 `v-html` 提示，非本卡文件） |
| `pnpm format:check` | 通过（All matched files use Prettier code style!） |
| `pnpm check:colors` | 通过（扫描 397 个文件，未发现硬编码色值） |
| `pnpm test:unit` | 通过（68 个文件 / 1298 条用例；本卡新增 75 条） |
| `pnpm build` | 通过（`vue-tsc -b` + `vite build`，✓ built in 48.14s） |
| `pnpm verify` | **退出码 0（全绿）** |

## 十六、未验证说明

- 未连接真实后端（D19：联调后端由 Owner 本机启动），全部接口经 `vi.spyOn` mock，运行时联调（真实分页/导出二进制流/Excel 导入解析）未覆盖；
- `pnpm test:e2e`（Playwright）非任务卡验证命令，未执行；
- 旧系统截图级视觉对比未做（新实现按仓库标准组件 OaSearchBar/OaTable/OaDialog 与设计令牌重构视觉，非像素级复刻）。
