# 第 2 册：全站 36 业务模块全景维护地图

> **适用读者**：后续接手日常迭代、缺陷排查、权限变更及后端重构对接的前后端研发工程师。
> **文档定位**：本手册是 `oa-web` 全站业务模块、路由入口、API 防腐层、`BD/SEC` 债务锚点号段、旧前端与 Java 后端只读溯源路径、菜单守卫及高频避坑规则的唯一全景速查地图。
> **权威事实基线**：口径核对自 Phase 0 基线清册 `docs/archive/checklists/phase0-code-and-type-baseline.md:16`、`docs/archive/checklists/phase0-code-and-type-baseline.md:62`、`docs/archive/checklists/phase0-code-and-type-baseline.md:76`，并与当前受管源码树（`src/modules/`、`src/api/`、`src/app/`、`src/core/permission/`、`scripts/check-debt-anchors.mjs`）、`docs/migration-ledger.md`、`docs/legacy-issues.md` 及 `docs/decisions.md` 逐项复核一致。

---

## 1. 全站规模口径与 36 模块标准恒等式

### 1.1 目录拓扑与标准恒等式

`src/modules/` 下共存在 **`26` 个一级物理子目录**：

- **24 个非流程独立业务模块**：`administrator`、`auth`、`bid-detection`、`car-qual`、`crm-attendance`、`crm-hr`、`drp-material`、`financial`、`home`、`info`、`licence`、`management`、`performance-v1`、`performance-v2-eval`、`performance-v2-hr`、`performance-v2-settings`、`personal`、`profile-entrust`、`project-contract`、`project-core`、`project-ledger`、`signature`、`stat`、`system`（其中 `system` 下辖 7 个功能子目录）。
- **1 个流程容器目录 `src/modules/flow/`**：内部展开为 **`12` 个业务子模块**（3 个流程中心与引擎管理子模块 `center`、`fm-config`、`engine-manage` + 9 个流程表单业务子域 `holiday`、`reimburse`、`admin-general`、`admin-seal-licence`、`publish-info`、`hr-attendance`、`hr-staff`、`fin-expense`、`project-bid`，共承接全部 **77 张**非暂缓在用流程表单）。
- **1 个跨模块共享基础设施目录 `src/modules/performance-shared/`**：无独立路由与 `*View.vue` 页面，单列为共享层而不计入独立业务模块编号。

按 `docs/archive/checklists/phase0-code-and-type-baseline.md:16` 与 `docs/archive/checklists/phase0-code-and-type-baseline.md:62` 锁定的全站标准恒等式：

```text
26 (src/modules 一级物理目录)
 - 1 (src/modules/flow 容器目录)
 - 1 (src/modules/performance-shared 共享基础设施层)
 + 12 (src/modules/flow/* 流程业务子模块)
 = 36 个标准业务模块
```

### 1.2 视图、路由与 API 防腐层多口径核销

| 维度 | 精确口径 | 核销与演进说明 |
| --- | --- | --- |
| **标准业务模块** | **36 个**（`M01` ～ `M36`） | 24 个非流程独立业务模块 + 12 个 `flow/*` 流程子模块（对应 `docs/archive/checklists/phase0-code-and-type-baseline.md:76` 权威映射总表） |
| **独立业务视图页** | **260 个** | `src/modules/` 内物理 `268` 个 `*View.vue` 剔除 `src/modules/flow/publish-info/views/` 中 `8` 个 12 行同构透传薄包装壳（`NewsFlowView`、`IncomFlowView`、`AnnounceFlowView`、`CahierFlowView`、`CultureFlowView`、`NoticeFlowView`、`ProcessExplainFlowView`、`RulesFlowView`，均复用单一 `PublishInfoCommonForm.vue`） |
| **全仓物理 `*View.vue`** | **270 个** | `src/modules/**` `268` 个 + `src/app/views/` `2` 个外壳公共视图（`NotLoginPreviewView.vue`、`UnderConstructionView.vue`），全部已在路由注册，0 孤立视图 |
| **运行时路由节点** | **320 条** | `src/app/router.ts` 顶层免登路由 `8` 条 + `AppShell` 根路由 `1` 条 + `AppShell.children` 直挂 `21` 条（共 `30` 条顶层静态记录）+ 展开的 `33` 份模块级 `routes.ts`（含 `publish-info` 动态映射 `9` 条），与台账 313 条已验收在用业务路由完全闭合 |
| **API 防腐层文件** | **181 个 `.ts`** | 涵盖 `24` 个业务/公共子目录 + `2` 个根文件（`src/api/index.ts`、`src/api/file-url.ts`）；较 Phase 0 基线 `177` 个净增 `4` 个类型拆分文件，100% 收口弱类型并绑定 `BD/SEC` 锚点 |
| **共享基础设施层** | **`performance-shared`** | `0` 个 `*View.vue`，当前含 `23` 个源码文件（Phase 0 基线 `19` 个），零直连 `@/api`，跨 `performance-v1` 与 `performance-v2-*` 复用周期发现、结果信封解析、评分校验、错误原因码解析、状态标签与空态组件 |

### 1.3 `BD/SEC` 债务锚点号段总览（对齐 `scripts/check-debt-anchors.mjs`）

`scripts/check-debt-anchors.mjs` 的 `resolveAllowedModuleRanges` 对源码注释中的 `@backend-debt(BD-xxx)` 与 `@security-debt(SEC-xxx)` 强制实施子目录号段隔离：

- **`001 ~ 099`**：全局跨模块通用债务号段（全仓任意源码目录均可引用；其中 `SEC-001 ~ SEC-039` 主归前端安全底座，`SEC-040 ~ SEC-099` 归后端全局安全基线）。
- **`100 ~ 199`**：公共支撑、认证门户、系统管理、信息门户与电子签章域（`src/api/index.ts` 根桶 `100~199`、`sys` `100~119`、`system` `120~149`、`staff` `150~159`、`file` & `file-url.ts` `160~169`、`msg` & `home` `170~179`、`profile-entrust` `180~184`、`info` `185~192`、`signature` `193~199`）。
- **`200 ~ 399`**：流程公共框架 `src/flow/`、流程引擎配置与全部 9 大流程表单子域（引擎与框架 `200~249`；9 大表单子域细分 `250~399`）。
- **`400 ~ 499`**：在建项目核心、六大财务/结算/法务台账、项目合同与招投标检测域。
- **`500 ~ 599`**：人事档案、考勤假期、证照、车辆资质、进销存物资、财务台账、行政后勤与物业经营域。
- **`600 ~ 699`**：统计报表、绩效 V1、绩效 V2 设置/考评/HR 与绩效共享层（`performance-shared` 覆盖 `625~699`）。

---

## 2. 全站 36 个业务模块全景维护地图表

> **路径基准说明**：
>
> - **新前端路径**：相对本仓根目录 `src/...`。
> - **旧前端只读定位**：相对 `D:\hf-project\oa\frontend\`（严禁修改）。
> - **Java 后端只读定位**：包路径相对 `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\`，Mapper 相对 `D:\hf-project\oa\backend\src\main\resources\`（严禁修改）。
> - **权限/守卫简写**：`菜单直检` 指走全局 `beforeEach` 校验 `/sm/menu/nav` 菜单树；`父菜单守卫` 指经 `createParentMenuAuthGuard` 挂载 `beforeEnter` + `skipMenuAuth: true`；`白名单` 指命中 `IGNORE_AUTH_PAGES` 精确匹配。

### 2.1 认证、门户、信息、签章与系统管理域（`1 ~ 7` / `M01 ~ M07`）

| 序号 | 模块目录（`*View.vue`） | 职责摘要 | 核心路由前缀 | 对应 `src/api/` 与 `BD/SEC` 号段 | 旧前端与 Java 后端只读定位 | 权限/菜单守卫要点 | 高发 `LI-xxx` 避坑速查 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** (`M01`) | `src/modules/auth` (`3`) | 登录、多岗位兼职选岗登录、无权限提示页、404 页 | `/auth`、`/auth/login`、`/auth/noauth`、`/auth/register`（跳登录）、`/auth/forget`（跳登录）、`/404`（`router.ts` 直挂） | `src/api/sys/auth.ts`、`src/api/staff/index.ts`；`100~119`, `150~159`（前端安全 `001~039`） | 旧：`src/views/auth`<br>后：`modules.sys.controller`、`modules.staff.controller`；`mapper/sys/SmUserTokenMapper.xml`、`SmUserMapper.xml`、`mapper/busi/DefStaffPartTimeMapper.xml` | 全部免登（`requiresAuth: false` + `IGNORE_LOGIN_PAGES`），不挂 `AppShell` 与水印；已登录进登录页先静默验活 | `LI-001`（仅发 `token` 头）、`LI-009`（仅清本前缀）、`LI-049`（多岗位数组选岗）、`LI-050`（废弃英文假页）、`LI-194`①（探活走 `getCurrUser`） |
| **2** (`M02`) | `src/modules/home` (`1`) | 门户工作台（公路图头图、待办/消息/日程/新闻/共享文件卡片、快捷入口） | `/`、`/index`、`/index/mfindex`、`/dashboard`（`router.ts` 直挂） | `src/api/home/index.ts`、`src/api/msg/index.ts`、`src/api/flow/center.ts`；`170~179`（关联 `100~119`, `200~249`） | 旧：`src/views/index`、`src/views/Dashboard.vue`（废弃）<br>后：`modules.{sys,busi,msg}.controller`；`mapper/sys/StmScheduleInfoMapper.xml`、`mapper/busi/StmInfoMapper.xml`、`mapper/msg/StmMsgMapper.xml` | `skipMenuAuth: true`（登录即访问）；必须保留 `#/index/mfindex` 承接电子签章硬编码回跳 | `LI-025`（签章硬编码回跳 `#/index/mfindex`）、`LI-051`（文件卡 `?datumId=` 防空串）、`LI-052`（流程卡空值保护） |
| **3** (`M03`) | `src/modules/personal` (`3`) | 个人日程管理、个人信息与头像维护、修改密码（含初始/超 90 天强改） | `/personal`、`/personal/index`、`/personal/curruser`、`/system/change`（`router.ts` 直挂） | `src/api/home/index.ts`、`src/api/sys/{auth,user}.ts`、`src/api/file/index.ts`；`100~119`, `160~179` | 旧：`src/views/personal`<br>后：`modules.sys.controller`；`mapper/sys/StmScheduleInfoMapper.xml`、`SmUserMapper.xml` | 3 个业务页均在 `IGNORE_AUTH_PAGES` 白名单内；`isTemporary === true` 时全局守卫强跳 `/system/change` | `LI-066`（改密复杂度/长度校验）、`LI-067`（头像变量修正）、`LI-068`（日程日期重置与时分秒保留） |
| **4** (`M04`) | `src/modules/profile-entrust` (`4`) | 共享资料列表与详情（门户直跳）、上传资料目录管理、流程委托配置 | `/myProfile`、`/myProfile/list`、`/myProfile/detail`、`/filedown`、`/filedown/index`、`/processEntrust`、`/processEntrust/index` | `src/api/profile-entrust/index.ts`（复用 `file`、`staff`）；`180~184` | 旧：`src/views/myProfile`、`src/views/filedown`、`src/views/processEntrust`<br>后：`modules.{sys,wf}.controller`；`mapper/sys/SmFileMapper.xml`、`mapper/wf/DefWfEntrustMapper.xml` | `/myProfile` 走菜单直检；`/myProfile/{list,detail}` 必须保 `skipMenuAuth: true`（见 §3.3）；`/filedown/index` 走父菜单守卫；`/processEntrust/index` 走菜单直检 | `LI-089`（`bidFlag` 判文件/文件夹与同路由刷新）、`LI-090`（流程委托全选与受托人 ID 校验）、`LI-098`（资料查询 `OR` 缺括号）、`LI-190`①（`delDatum` 子树孤儿） |
| **5** (`M05`) | `src/modules/info` (`9`) | 信息分类浏览、信息管理/详情/富文本修改、信息模板、寻呼消息/发布/未读、公文发文字号 | `/info`、`/info/{index,manage,detail,update,mod,commmanage,commpublish,unreadmsg,officialDocument}` | `src/api/info/{index,types}.ts`、`src/api/msg/index.ts`；`185~192`, `170~179` | 旧：`src/views/info`<br>后：`modules.{busi,msg,administrative}.controller`；`mapper/busi/{StmInfo,DefInfoMod}Mapper.xml`、`mapper/administrative/OfficeGenerationWordMapper.xml`、`mapper/msg/StmMsgMapper.xml` | `/info/{index,detail}` 为公共浏览（白名单/`skipMenuAuth`）；`/info/update` 移出白名单改走父菜单守卫（`/info/manage`、`/info/mod`）；其余菜单直检 | `LI-034`（只读富文本纯 HTML + `sanitizeHtml`）、`LI-087`、`LI-088`（寻呼回车/`stffIds`/发文字号校验）、`LI-097`、`LI-188`①（发文字号 `a.orgId` 500）、`LI-190`②（批删消息 `return` 截断）、`LI-194`③（`SEC-186` IDOR） |
| **6** (`M06`) | `src/modules/signature` (`5`) | 电子签章记录、签章设置、印章设置、签章主体设置、签章流程管理 | `/signatureManagement`（重定向至 `SignRecord`）、`/signatureManagement/{SignRecord,SignSetting,SealSetting,EntitySetting,SignFlowManage}` | `src/api/signature/{index,types}.ts`（复用 `file`）；`193~199` | 旧：`src/views/signatureManagement`<br>后：`modules.esign.controller`；`mapper/esign` | 全部 5 页走菜单直检；修复旧根路由跳不存在 `/index` 的 404 问题 | `LI-011`（根重定向修正）、`LI-022`（拖章定位已下线不实现）、`LI-025`（签章回调端口 8888）、`LI-107`④、`LI-188`③（`status = 1` 列名 500）、`LI-191`②（撤销吞错假成功）、`LI-194`③（`SEC-056`） |
| **7** (`M07`) | `src/modules/system` (`21`，含 7 子目录) | 系统用户、角色与 6 类权限矩阵、系统/自定义字典、菜单、机构部门、企业开通与菜单分配、区域/日历/短信、日志与文件审计/开标人 | `/system/user`（`router.ts` 直挂）+ `/system/{role*,authmanage,user*auth,smdict,userdict,menu,org,open,entmenu,area,sysCalendar,sms,log,FileOperationRecord,FileAccessReqRecord,bidopen}` | `src/api/sys/*`（6 文件，`100~119`）+ `src/api/system/*`（6 文件，`120~149`）；`org` 关联 `staff`（`150~159`） | 旧：`src/views/system/*`<br>后：`modules.sys.controller`、`modules.busi.controller`；`mapper/sys`（7 子目录明细见 §2.5） | 20 页走菜单直检；`/system/entmenu` 在保留兼容的同时经 `ent-config/routes.ts` 挂父菜单守卫（`/system/entmenu`、`/system/open`）；`sysCalendar` 保留 `/system/calendar` 别名 | `LI-053`（`subMenus:""` 归一）、`LI-056`～`LI-058`（用户管理与删前漏 `return`）、`LI-069`～`LI-078`（字典/菜单/机构/角色/企业/日历/轮询泄漏）、`LI-082`～`LI-086`、`LI-183`③、`LI-190`③、`LI-192` |

### 2.2 流程中心、引擎配置与 9 大流程表单域（`8 ~ 19` / `M08 ~ M19`）

> 原 77 张非暂缓流程表单 + `D27` 解禁迁入的 3 张在用合同流程表单（共 **80 张**）全部由 `src/flow/` 公共框架统一驱动（三页签外壳 + `useFlowState` 六状态量 + 统一审批操作栏 + 桌面/H5 自适应），单份视图承接新建/编辑/审批/只读多态。

| 序号 | 模块目录（`*View.vue`） | 职责摘要 | 核心路由前缀 | 对应 `src/api/` 与 `BD/SEC` 号段 | 旧前端与 Java 后端只读定位 | 权限/菜单守卫要点 | 高发 `LI-xxx` 避坑速查 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **8** (`M08`) | `src/modules/flow/center` (`3`) | 新建流程大厅、模板发起页、五合一列表（我的请求/待办/已办/查询/监控）与批量审批/催办 | `/flow`、`/flow/{new,newmod,index,waitdeal,dealed,search,control}`（`router.ts` 直挂） | `src/api/flow/{center,task,inst,mod}.ts`；`200~249` | 旧：`src/views/flow/Index.vue`、`src/views/flow/new`<br>后：`modules.{wf,process}.controller`；`mapper/wf`、`mapper/process` | 7 个业务页全部走菜单直检；批量审批/知晓与催办走按钮权限码控制 | `LI-063`（批量审批移出循环外单次提交、清 `debugger`）、`LI-064`（催办重置属性名修正）、`LI-065`（无 `query.type` 路由路径兜底） |
| **9** (`M09`) | `src/modules/flow/fm-config` (`4`) | 流程类型、流程类型模板、流程信息、流程信息模板四张业务配置表 | `/flow/flowCate`、`/flow/flowCateMod`、`/flow/flowInfo`、`/flow/flowInfoMod` | `src/api/flow/fmConfig.ts`；`200~249` | 旧：`src/views/flow/form/fm_config`<br>后：`modules.{wf,process}.controller`；`mapper/wf`、`mapper/process` | 4 页全部走菜单直检；弹窗重开全字段重置 | `LI-079`（编辑主键误判 `cateModId`、下拉 `'null'` 字符串占位绕过必填校验） |
| **10** (`M10`) | `src/modules/flow/engine-manage` (`6`) | 环节配置、流程模板、流程应用、流程规则组、LogicFlow 模板设计器与模板拓扑查看 | `/flow/{tache,procmod,apply,manage/ruleGroup}`、`/workflow`、`/workflow/{wfdraw,wfshow}` | `src/api/flow/{engineManage,engineManageTypes}.ts`；`200~249` | 旧：`src/views/flow/manage`、`src/views/flow/base`<br>后：`modules.{process,flowgroup}.controller`；`mapper/process`、`mapper/flowgroup` | 3 个主列表走菜单直检；`/flow/manage/ruleGroup` 与 `/workflow*` 4 条子路由全部挂父菜单守卫（防枚举后台模板与绕过缺注解接口） | `LI-028`（节点状态色按真实渲染注释）、`LI-029`（设计器等价旧能力）、`LI-031`（LogicFlow 替 GoJS）、`LI-080`、`LI-081`、`LI-085`、`LI-176`、`LI-183`① |
| **11** (`M11`) | `src/modules/flow/holiday` (`1`) | 员工休假流程申请（含 H5 适配、冬/夏令时作息折算、5 类假期余额动态过滤） | `/flow/holiday`（`router.ts` 直挂） | `src/api/flow/holiday.ts`（基于 `form-factory.ts`）；`250~264` | 旧：`src/views/flow/form/human_resource/HolidayApply.vue`<br>后：`modules.{busi,attendance}.controller`；`mapper/busi/StmHolidayMapper.xml`、`StmHoldayAttachMapper.xml` | 命中 `IGNORE_AUTH_PAGES` 白名单且 `skipMenuAuth: true`；按钮流转受后端 Shiro 与 `useFlowState` 约束 | `LI-059`（初始化守卫替 4ms 轮询锁）、`LI-060`（不可变过滤假期类型）、`LI-171`③ 勘误（自定义字典走 `/sys/dict/list`；PR #137 冬令时 13:00–17:00） |
| **12** (`M12`) | `src/modules/flow/reimburse` (`1`) | 费用报销流程（2103 行全站最复杂非合同表单：明细拆行、OCR/人工发票核验、同票跨行分摊、Canvas 压图） | `/flow/ReimburseApply`（`router.ts` 直挂） | `src/api/flow/reimburse.ts`（复用 `file`、`flow/inst`、`project/build`）；`250~264` | 旧：`src/views/flow/form/fin_reimbursement/ReimburseApply.vue`<br>后：`modules.finance.controller`；`mapper/finance` | `skipMenuAuth: true`（流程中心统一发起/审批）；提交前按 `ReimburseRuleServiceImpl` 预检 3 项强规 | `LI-061`（详情回填按行累加 `amountUsed` 与 `fileId` 去重）、`LI-062`（解绑保发票号、空 `consumptionType` 兜底、原生压图）、`LI-174`①（强校验预检） |
| **13** (`M13`) | `src/modules/flow/admin-general` (`6`) | 用车申请、车辆调配、办公用品领取、采购申请、请款单申请、入退宿申请（6 张） | `/flow/{usecarapply,CarSpotting,officetoolapply,purchaseApply,financialInvitationApply,stateOutApply}` | `src/api/flow/admin-general/{index,car,finpay-stay,tool-purchase}.ts`；`265~279` | 旧：`src/views/flow/form/admin_office`、`fin_reimbursement`<br>后：`modules.{busi,administrative}.controller`；`mapper/busi`、`mapper/administrative/StayRptMapper.xml` | `usecarapply`/`officetoolapply` 在白名单；其余按路由 `skipMenuAuth` / 流程权限放行（`stateOutApply`、`financialInvitationApply` 见 `D25.2`） | `LI-164`（消渲染期 `computed` 写状态、补字典 `*Name` 同步）、`LI-165`（车辆调配与请款单冗余契约保真）、`LI-177`②、`LI-191`③（办公用品 `dto` 空指针） |
| **14** (`M14`) | `src/modules/flow/admin-seal-licence` (`9`) | 证照使用/归还/移交、公章/项目章/合同用章备案、实验室合同用章、检测报告用章、南昌县合同用章（9 张） | `/flow/{uselicenceapply,licencebackapply,LicenceTransferApply,usecachetapply,projectsealuse,contractcachetapply,projectCachetApply,ProjectCachetSubjectReport,projectCachet}` | `src/api/flow/admin-seal-licence/*`（8 文件）；`280~299` | 旧：`src/views/flow/form/admin_office`、`sell_manage`<br>后：`modules.{busi,sellmanage}.controller`；`mapper/busi`、`mapper/sellmanage` | 证照/公章/项目章/合同用章核心路由在白名单，其余依路由与流程权限放行；项目选单弹窗按接口异构保持自治 | `LI-162`（合同用章 `typeContract` 回填与 `isCancel` 创建人字段）、`LI-163`（实验室科目映射与 `sealDescs: [5]` 保真）、`LI-171`①（证照退回 SQL） |
| **14B** (`D27` 新增) | `src/modules/flow/contract-manage` (`3`) | 合同用章申报审批备案新版（承接“合同管理”全部 8 项在用自营/合作合同流程）、合同变更（电子签章）、劳务分包合同编辑及 Word 合同安全导出（均接入 `ContractFlowSessionGuard` 并发隔离） | `/flow/{contractcachetapplynew,AlterationOfContract,LaborSubcontract}` | `src/api/flow/contract-manage/*`（复用 `signature`、`project/core`）；`280~299`（`BD-286~290`、`SEC-282~284`） | 旧：`src/views/flow/form/{contract_manage,contract_generate}`<br>后：`modules.{busi,project,esign,documentGenerate}.controller`；`mapper/busi/{StmPccRecord,ProjectContractChange,ContractLaborsub}Mapper.xml` | 均设 `skipMenuAuth: true`；归档/签章裸 `?wfInstId=` 链接与后端终态强制经 `contractFlowStatePure` 切只读；劳务合同详情增加逐位 ID 验真 | `LI-195`（合同变更 `5-A1-Guard` 切类防污染、材料清单归总 `M1` 只读参照）、`LI-196`（劳务 5 附表/附件会话态提示、`BigInt` 精确保证金、`BD-004` 公共层雪花 ID 待办） |
| **15** (`M15`) | `src/modules/flow/publish-info` (`9`，含 8 同构薄壳) | 公司新闻、收文、公告、会议记录、企业文化、通知、流程说明、规章制度（8 路由共底层表单）+ 红头文件 | `/flow/{news,incom,announce,cahier,culture,notice,processexplain,rules,redheadfile}` | `src/api/flow/publish-info/index.ts`（复用 `info`、`file`、`sys`）；`300~314` | 旧：`src/views/flow/form/publish_info`<br>后：`modules.busi.controller`；`mapper/busi/{StmInfo,StmInfoAttach,StmInfoUser}Mapper.xml` | 除 `/flow/incom`（不在白名单）外其余 8 条命中 `IGNORE_AUTH_PAGES`；富文本编辑器接 `useSafeWangEditor` + `sanitizeHtml` | `LI-034`（红头只读纯 HTML）、`LI-156`（修复 `getAllOrgs` 调未定义 `getAllMenus`、`promPlatform` 空保护）、`LI-157`（红头硬编码模板 ID `967679846694912`）、`LI-177`① |
| **16** (`M16`) | `src/modules/flow/hr-attendance` (`6`) | 考勤异常申诉、出差申请、外出申请、加班申请、销假申请、提前返岗申请（6 张） | `/flow/{unusual,worktravel,outapply,overtime,ResumptionFromLeave,ReturnToWorkEarlyApply}` | `src/api/flow/hr-attendance/*`（8 文件）；`315~329` | 旧：`src/views/flow/form/human_resource`<br>后：`modules.busi.controller`；`mapper/busi/{StmAttenAllege,StmBusiTrip,StmOut,StmOvertime,ResumptionFromLeave,ReturnToWorkEarlyApply}Mapper.xml` | `unusual`/`worktravel`/`outapply`/`overtime` 命中 `IGNORE_AUTH_PAGES` 白名单且配置 `meta.skipMenuAuth: true`；销假（`ResumptionFromLeave`）/提前返岗（`ReturnToWorkEarlyApply`）不在白名单，但在 `src/modules/flow/hr-attendance/routes.ts:39,45` 同样显式配置 `meta.skipMenuAuth: true` 由流程入口免菜单放行 | `LI-158`（空日期/时间倒置异常防护、删附件防破坏数组）、`LI-159`（补办时限/加班冲突/出差冗余字段保真）、`LI-179`（文案保真） |
| **17** (`M17`) | `src/modules/flow/hr-staff` (`7`) | 求职、招聘、员工入职（含电子签章）、员工合同签署（含电子签章）、转正、离职、社保转移（7 张） | `/flow/{jobapply,RecruitApply,StaffEntryApply,StaffContractSignApply,RegularWorkerApply,resignApply,SocialSecurityTransfer}` | `src/api/flow/hr-staff/*`（8 文件）；`330~349` | 旧：`src/views/flow/form/human_resource`<br>后：`modules.{busi,staff}.controller`；`mapper/busi`、`mapper/staff` | 流程中心入口发起与审批；入职/合同签署含电子签章开关与回调兼容 | `LI-025`（签章回调）、`LI-160`（删附件/时间戳格式化崩溃与串字段修复）、`LI-161`（转正硬编码人事部 ID `423836532678656` 与交接表保真） |
| **18** (`M18`) | `src/modules/flow/fin-expense` (`8`) | 内转资金、费用审批单、私车公用、住宿费月结、酒店签单、建造师费用、建造师证照费用、履约出场（8 张） | `/flow/{InterTransferApply,finexpense,PrivateCarUse,HotelExpense,BoardExpense,ConstructorExpense,ConstructorLicenceExpense,PerformanceOfContract}` | `src/api/flow/fin-expense/*`（11 文件）；`350~369` | 旧：`src/views/flow/form/{fin_reimbursement,admin_office,project_manage}`<br>后：`modules.busi.controller`；`mapper/busi` | `finexpense` 在白名单；`ConstructorLicenceExpense` 见 `D25.2`；统一在 `useFinExpenseBase.handleSave` 回写裸 `wfInstId` | `LI-168`（补齐 `ConstructorLicenceExpense` 日期格式化）、`LI-169`（私车 `isProject` 反向赋值与履约硬编码用户 ID `424209072271360` 保真）、`LI-174`② |
| **19** (`M19`) | `src/modules/flow/project-bid` (`14`) | 投标立项、中标反馈、检测采购、保证金支/返、项目保函、工程款、项目请款、月底资金计划、合同担保、外经证开/销、开销续户、项目进度（14 张） | `/flow/{bidproject,result,detectionPurchase,bailpayapply,bailbackapply,LetterOfGuaranteeApply,projectpayapply,projectFundsApply,finMonthPlan,ProjectContractApply,foreignBusiCert,foreignbusicancel,accountbusi,ProjectProgressRegistration}` | `src/api/flow/project-bid/*`（14 文件）；`370~399` | 旧：`src/views/flow/form/{bid_manage,project_manage,fin_reimbursement,detection}`<br>后：`modules.{busi,project,detection}.controller`；`mapper/{busi,project,detection}` | 11 条核心路由命中 `IGNORE_AUTH_PAGES` 白名单；`ForeignBusiCert` 路由名已消歧防覆盖 | `LI-018`（剔除 `BidResult` 死 `xlsx`）、`LI-166`（万元提示与隐藏字段死锁修复）、`LI-167`/`LI-178`（保函比例等契约保真）、`LI-171`③（隔离库缺 `projectFundsApply` 流程定义）、`LI-193`（提交态宽松 URL vs 渲染态严格协议白名单） |

### 2.3 项目、招投标、人事、资产、财务与行政经营域（`20 ~ 31` / `M20 ~ M31`）

| 序号 | 模块目录（`*View.vue`） | 职责摘要 | 核心路由前缀 | 对应 `src/api/` 与 `BD/SEC` 号段 | 旧前端与 Java 后端只读定位 | 权限/菜单守卫要点 | 高发 `LI-xxx` 避坑速查 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **20** (`M20`) | `src/modules/project-core` (`5`) | 在建项目查询、项目维护、项目登记、项目详情（含多页签成本库与物料清单）、详情首页、子项维护编辑 | `/project`、`/project/{index,maintain,edit,detail,detailIndex,detailProjectEdit}` | `src/api/project/{core,coreTypes,coreDetailTypes,coreSubTypes,build}.ts`；`400~429`（`build.ts` 归 `450~469`） | 旧：`src/views/project`<br>后：`modules.{project,costledger}.controller`；`mapper/project`、`mapper/costledger` | 3 个主路由走菜单直检；`/project/detail` 与 `/project/detailIndex` 移出白名单改走 18 父菜单守卫；`/project/detailProjectEdit` 严锁仅允许 `/project/maintain`、`/project/index` | `LI-024`（补齐未注册日期组件）、`LI-111`（拆解 3007 行超大单文件与成本表硬编码跳登录）、`LI-115`（子表回填与双 `.data` 修复）、`LI-187`②（工程量清单 `sortBy` 裸 `ORDER BY` 500） |
| **21** (`M21`) | `src/modules/project-ledger` (`6`) | 项目六大财务/结算/法务台账：保证金、工程款结算、发票付款、设备租赁、物资采购结算、法务台账 | `/project/{deposit,account,invoicepay,equipmentRental,materialPurchase,legal}` | `src/api/project/{ledger,ledgerTypes,ledgerSubTypes,build}.ts`；`430~449`（`build.ts` 归 `450~469`） | 旧：`src/views/project`<br>后：`modules.project.controller`；`mapper/project` | 6 页全部走菜单直检；点击项目名下钻 `/project/detail` 由 `project-core` 父菜单守卫自动放行 | `LI-112`（物资批删 404 路径与法务 `startTime` 修复）、`LI-116`（保存防空覆盖）、`LI-181`③（全列覆盖防抹空）、`LI-184`（发票汇总条按需降级）、`LI-185`（法务 `LEFT JOIN` 退化）、`LI-192` |
| **22** (`M22`) | `src/modules/project-contract` (`7`) | 合同列表、合同台账、合同项目台账 V2、付款信息、开票信息、合同登记、合同归档 | `/project/{contractIndex,contract,contractTest,ticket,invoice,contractRegister,ContractArchive}` | `src/api/project/{contract,contractTypes,build}.ts`；`450~469` | 旧：`src/views/project`<br>后：`modules.project.controller`；`mapper/project` | 5 个主列表走菜单直检；`/project/ticket` 与 `/project/invoice` 走父菜单守卫（允许自身或 `/project/contract`、`/project/contractTest`） | `LI-113`（拆解 2207 行 `ContractTest`、改 Header Blob 导出）、`LI-117`（修双 `.data` 与重复 ID 删除、兼容 `bigInvocie`/`sunContractData` 拼写）、`LI-172`②（自由文本转 `BigDecimal` 异常）、`LI-181`①②（`registrantName` 映射丢失与空串过滤） |
| **23** (`M23`) | `src/modules/bid-detection` (`6`) | 投标项目管理、投标日志、投标项目详情与修改、检测业务列表与详情完结 | `/bid`、`/bid/{index,manage,log,detail,edit}`、`/detectionServiceManagement`、`/detectionServiceManagement/{index,detail}` | `src/api/bid-detection/{index,bid,detection,types}.ts`；`470~499` | 旧：`src/views/bid`、`src/views/detectionServiceManagement`<br>后：`modules.{busi,detection}.controller`；`mapper/busi/StmBidMapper.xml`、`mapper/detection` | `/bid/{detail,edit}` 移出白名单走 `/bid/manage` 父菜单守卫；`/detectionServiceManagement/detail` 走父菜单守卫（补防后端 `finishSubject` 缺注解） | `LI-109`（根跳 `/bid/manage`、补拆 `projectCate`）、`LI-114`（`projectId` 实传 `wfInstId` 契约保真）、`LI-182`①～④（资质子表回传保真、导出硬编码 SQL）、`LI-183`②、`LI-188`②（漏 `JOIN sm_org` 500）、`LI-193` |
| **24** (`M24`) | `src/modules/crm-hr` (`8`) | 员工档案管理（含兼职与履历）、员工状态、职务、岗位、培训记录、合同模板、员工合同、花名册管理 | `/crm`（跳 `staff`）、`/crm/{staff,staffstate,duty,post,training,contract,staffContract,rosterManage}` | `src/api/crm/{hr,hr-staff,hr-org,hr-contract,hr-roster,hr-training}.ts`；`500~524` | 旧：`src/views/crm/{staff,state,post_manage,duty_manage,contract_manage,training}`<br>后：`modules.staff.controller`；`mapper/staff` | 8 页全部走菜单直检；敏感字段展示配合 `OaSensitiveText` 与权限码控制 | `LI-024`/`LI-093`（日期组件/兼职状态串台/经历按钮）、`LI-094`（培训/合同模板/花名册刷新）、`LI-099`①、`LI-180`（性别 `0=男/1=女` 契约）、`LI-189`（兼职数组恒传 `[]` 兜底、批删合同状态翻转）、`LI-192` |
| **25** (`M25`) | `src/modules/crm-attendance` (`10`) | 假期查询与编辑、考勤记录、驻外假期、已休假期、月度考勤管理、个人我的假期/休假记录/我的考勤、考勤入口 | `/crm/{vacation,vacationedit,attenRecord,expatriateVacationEdit,usedVacationEdit,AttendanceMange}`、`/vacation`、`/vacation/{MyVacation,LeaveRecord,MyAttendance}`、`/attendance`、`/attendance/index` | `src/api/crm/{attendance,attendanceTypes}.ts`；`525~539` | 旧：`src/views/crm/attendanceManage`、`src/views/vacation`、`src/views/attendance`<br>后：`modules.{attendance,staff,busi}.controller`；`mapper/staff`、`mapper/busi/StmHolidayMapper.xml`、`mapper/rpt/StmAttenRecordMapper.xml` | 10 页全部走菜单直检；修正旧 `/vacation` 根死重定向至有效子路由 | `LI-024`（休假记录补齐日期组件）、`LI-095`（重置与启用年假文案、修复 `<tempolate>` 拼错）、`LI-096`（`/vacation` 重定向与空数组崩溃、`LeaveRecord` 筛选字段）、`LI-099`②③（补卡字段与导出表头） |
| **26** (`M26`) | `src/modules/licence` (`12`) | 证件办理（首页/录入/维护/查询）+ 证照管理（首页/录入/维护/查询/类别设置/到期查询/退回预警/费用/台账/账单） | `/licence`、`/licence/{index,edit,maintain,search}`、`/licencemanage`、`/licencemanage/{index,edit,maintain,search,typesetting,expiresearch,backwarnset,expense,account,bill}` | `src/api/licence/{index,types}.ts`；`540~554` | 旧：`src/views/licence`、`src/views/licenceManage`<br>后：`modules.licence.controller`；`mapper/licence` | 12 页全部走菜单直检；个人/公司两类页签按钮权限码对齐旧系统 | `LI-103`（根路由重定向修复）、`LI-107`①～③（批量删除、专职人员名双向绑定、费用 `entId`）、`LI-173`（持有人 `concat` 漏逗号 SQL 报错与前端降级） |
| **27** (`M27`) | `src/modules/car-qual` (`8`) | 车辆使用汇总与详情、车辆类型、车辆录入/维护、油费登记/查询 + 企业资质信息 | `/car`（跳 `caruse`）、`/car/{caruse,carusedetail,cartype,bmenter,bmdefend,fbregist,fbsearch}`、`/qualInfo`、`/qualInfo/index` | `src/api/car-qual/{index,types}.ts`；`555~564` | 旧：`src/views/car`、`src/views/qualInfo`<br>后：`modules.{car,sys,busi}.controller`；`mapper/car`、`mapper/sys/DefAptitudeInfoMapper.xml` | 7 个主页面走菜单直检；`/car/carusedetail` 移出白名单改走 `/car/caruse` 父菜单守卫；导出改走 Header Blob | `LI-100`（修 `/car/CarUseCondtion` 拼错死重定向、日期组件与 `token` 导出）、`LI-191`①（`/car/type/update` 后端空桩）、`LI-192`（车辆控制器漏 `return`） |
| **28** (`M28`) | `src/modules/drp-material` (`11`) | 进销存（物资类别/录入/盘点调价/查询/新物资添加/出入库记录/出库）+ 材料库（目录/分类/供应商/材料分解） | `/drp`、`/drp/{goodsTypeSettings,goodsEdit,goodMaintain,goodsSearch,goodsbaseadd,storeRecord,outStore}`、`/material`、`/material/{catalog,category,suppliers,decompose}` | `src/api/drp-material/{index,drp,material,types}.ts`；`565~579` | 旧：`src/views/drp`、`src/views/material`<br>后：`modules.{drp,material}.controller`；`mapper/drp`、`mapper/material` | 11 页全部走菜单直检（`/material/suppliers` 见 `D25.2`）；补齐 `/drp` 与 `/material` 根默认重定向 | `LI-102`（补根重定向与日期组件）、`LI-106`（物资录入载荷数组化与按钮显隐）、`LI-172`①（隔离库缺 `material_suppliers` 表前端降级）、`LI-191`①（材料字典 `editSave` 后端空桩）、`LI-192` |
| **29** (`M29`) | `src/modules/financial` (`5`) | 发票查验、公司税号管理、费用类别树管理、报销费用付款（含银行卡脱敏与解密异常降级）、银行账户信息管理 | `/financialManagement`（跳 `InvoiceVerification`）、`/financialManagement/{InvoiceVerification,EnterpriseTaxNumber,ExpenseCategories,ReimbursementPayment,BankAccounts}` | `src/api/financial/{index,types}.ts`；`580~589` | 旧：`src/views/financialManagement`<br>后：`modules.finance.controller`；`mapper/finance` | 5 页全部走菜单直检；银行账户/报销付款敏感字段配合脱敏组件与错误降级 | `LI-091`（修误跳 `/filedown/index` 根重定向与购方税号错绑）、`LI-092`（翻页重置、子科目新增误判、不可付款行拦截）、`LI-171`②/`LI-194`②（`reimburse/getPayment` AES 解密 500 降级）、`LI-187`①（税号 `CONCAT` 漏逗号 500） |
| **30** (`M30`) | `src/modules/administrator` (`6`) | 食堂菜系添加、我的快递、行政收件、行政寄件、个人收件、个人寄件 | `/administrator`（跳 `vegeTables`）、`/administrator/{vegeTables,myParcel,Receive,Express,MyReceive,MYExpress}` | `src/api/administrator/{index,types}.ts`；`590~599` | 旧：`src/views/adminitstrator`（注意旧目录含历史拼写多一个 `t`）<br>后：`modules.administrative.controller`；`mapper/administrative` | 6 页全部走菜单直检；修正旧根路由指向不存在 `/administrator/index` 的死重定向 | `LI-101`（修死重定向、个人寄件 `<templage>` 拼错、日期组件与快递 Header Blob 导出）、`LI-192`（住宿统计控制器漏 `return`） |
| **31** (`M31`) | `src/modules/management` (`2`) | 园区经营台账（`/managementinfo/index`）与租客信息管理下钻页（`/management/index`） | `/management`、`/management/index`、`/managementinfo`、`/managementinfo/index` | `src/api/management/{index,types}.ts`；`590~599` | 旧：`src/views/management`、`src/views/managementinfo`<br>后：无 Java 包（独立遗留 PHP `/management_*.php`，经环境变量代理对接） | `/managementinfo/index` 走菜单直检；`/management/index` 挂父菜单守卫（`/management/index`、`/managementinfo/index`） | `LI-024`（日期组件修复）、`LI-110`（彻底清除 26 处硬编码内网 PHP IP 与直调 `axios`，收敛入 API 层与环境变量）、`LI-182`⑤（物业列表备注筛选项旧错绑） |

### 2.4 统计报表与绩效 V1 / V2 全域（`32 ~ 36` / `M32 ~ M36`）

| 序号 | 模块目录（`*View.vue`） | 职责摘要 | 核心路由前缀 | 对应 `src/api/` 与 `BD/SEC` 号段 | 旧前端与 Java 后端只读定位 | 权限/菜单守卫要点 | 高发 `LI-xxx` 避坑速查 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **32** (`M32`) | `src/modules/stat` (`20`) | 19 张经营/考勤/投标/印章/流程耗时/建造师与履约统计报表（含 ECharts 双主题图表）+ `/achieve/index` 绩效入口页 | `/stat`、`/stat/{index,projectsealuse,sealuse,attenallege,holiday,overtime,out,bid,bidresult,depositpay,depositback,licenceback,trip,bidpay,rollback,timeout,administrative,ConstructorLicenceCost,PerformanceOfContract}`、`/achieve/index` | `src/api/stat/{index,attendance,bid-finance,process-cost,seal-licence,types}.ts`；`600~624` | 旧：`src/views/stat`、`src/views/achieve`<br>后：`modules.rpt`、`modules.administrative.controller`；`mapper/rpt/StmAttenRecordMapper.xml`、`mapper/busi` | 20 页全部走菜单直检（`/stat/projectsealuse`、`/stat/out` 见 `D25.2`）；大小写兼容别名保留；14 处导出已收口 Header Blob | `LI-024`/`LI-118`（3 页日期组件修复、ECharts 替旧 `vue-chartjs`、14 处导出去 `?token=`）、`LI-120`～`LI-130`、`LI-170`（12 处导出后端写流后返 `Result` 日志噪音）、`LI-186`（证照退回统计空列表 NPE 前端降级） |
| **33** (`M33`) | `src/modules/performance-v1` (`18`) | 绩效 V1 全链路：我的填报/成绩、下属打分/管理、员工与部门考核设置、总体设置、自研考核表设计/渲染器、进度管理、结果汇总（`el-table` 替 `ag-grid`）与部门互评/自评/打分 | `/performance`、`/performance/{MyPerformanceResult,MyPerformanceReport,SubordinatePerformanceScore,SubordinatePerformanceResult,EmployeeSetting,DepartmentSetting,settings/general,FormDesigner,FormRender,EmployeeConfigDetail,ResultManagement,progressManagement,progressDetail,resultSummary,MutualEvaluation,SelfEvaluation,DepartmentScoring,EmployeeAssessmentResult}` | `src/api/performance-v1/*`（11 文件）；`625~649` | 旧：`src/views/performance/{setting,myPerformanceManagement,subordinatePerformanceMangement,departmentEvaluation,progressManagement,resultManagement,charts}`<br>后：`modules.performance.controller`；`mapper/performance` | 5 条下钻页挂父菜单守卫（含 `MyPerformanceReport` 动态识别 `?staffId=` 放行打分人）；`settings/general` 保留 `GeneralSettings` 别名；月/季度旧页签重定向至 `EmployeeAssessmentResult` | `LI-014`（薪酬 3 列前端显隐 + 后端权限待补）、`LI-019`/`LI-119`（弃 `ag-grid` 换 `el-table`）、`LI-045`～`LI-048`（弃 3.05MB VForm bundle 改自研、`String(grade)` 归一、无 `code` 响应 `skipInterceptor`）、`LI-131`～`LI-139`（`D17.1` tooltip XSS 转义）、`LI-191`①（进度详情后端恒空） |
| **34** (`M34`) | `src/modules/performance-v2-settings` (`8`) | 绩效 V2 考核设置：个人方案、部门方案、部门配置与互评矩阵、员工列表与动态配置详情、预检、发布组、V2 结构化模板设计器 | `/performance/settings`、`/performance/settings/{personal-schemes,department-schemes,departments,employees,employees/:staffId,preflight,publication-groups,templates}` | `src/api/performance-v2-settings/*`（17 文件）；`650~669` | 旧：`src/views/performance/v2`<br>后：`modules.performance.api.v2`；`mapper/performance` | 7 个主列表走菜单直检；动态详情 `/performance/settings/employees/:staffId` 挂父菜单守卫（`/performance/settings/employees`）；统一复用 `idempotencyKey` 防重提交 | `LI-045`/`LI-047`（自研轻量结构化模板设计器与快照适配器）、`LI-140`～`LI-155`（周期口径、复制后缀、详情入口与信封统一） |
| **35** (`M35`) | `src/modules/performance-v2-eval` (`9`) | 绩效 V2 考评链路：个人自评填报、考评人打分、异议处理、我的结果、部门互评/终评/正式结果/历史查询/互评撤回 | `/performance/my/{report,result}`、`/performance/evaluator/score`、`/performance/employee/objections`、`/performance/department/{mutual,final,official,history,mutual-withdraw}` | `src/api/performance-v2-eval/*`（15 文件）；`670~684` | 旧：`src/views/performance/v2`<br>后：`modules.performance.api.v2`；`mapper/performance` | 9 页全部走菜单直检；写操作统一带 `idempotencyKey` 与 `preserveResultError` 结构化业务错误原因码解析 | `LI-175`（非考评人调用 `objections` 仅返 `{ objectionProgress }` 无 `items` 数组，前端已安全降级）、`LI-143`～`LI-149`（周期/选择器/API 契约保真） |
| **36** (`M36`) | `src/modules/performance-v2-hr` (`7`) | 绩效 V2 HR 运营：员工结果查询、当期结果汇总、考核进度、评分撤回、员工/部门考评人替换、结果待发布（预览→执行两段式） | `/performance/{results,summaries,progress,scores/withdraw,assignment/employee-replace,assignment/department-replace,results/publication}` | `src/api/performance-v2-hr/*`（9 文件）；`685~699` | 旧：`src/views/performance/v2`<br>后：`modules.performance.api.v2`；`mapper/performance` | 7 页走菜单直检 + 页面级严格按钮权限码门禁（`perf:result:read`、`perf:progress:read`、`perf:score:withdraw`、`perf:assignment:replace`、`perf:publication:read` / `perf:publication:publish`，严禁跨权限借用） | `LI-140`～`LI-142`（统一 `performance-shared` 信封与错误原因码）、`LI-014`（薪酬敏感列与发布前置预览校验） |

### 2.5 `src/modules/system/`（`M07`）7 个子目录明细与单列共享层/外壳视图

#### 表 2-5A：`M07` `src/modules/system/` 下辖 7 个功能子目录

| 子目录 | `*View.vue` | 核心路由（合计 23 条） | `src/api/` 与 `BD/SEC` 号段 | 旧前端路径 & 后端核心 Controller |
| --- | ---: | --- | --- | --- |
| `system/user` (`S01`) | 1 | `/system/user`（`router.ts` 直挂） | `sys/user.ts`、`staff/index.ts`；`100~119` | `src/views/system/user`；`SysUserController` |
| `system/role-auth` (`S02`) | 7 | `/system/{role,rolemenu,roleuser,authmanage,roleauth,RoleAuthOrg,userauth,usersearchauth}` | `system/{roleAuth,roleAuthTypes}.ts`；`120~149` | `src/views/system/{role,role_user,role_menu,role_auth,user_auth,user_search_auth,auth_manage}`；`SysRoleController`、`DataAuthController` |
| `system/dict` (`S03`) | 2 | `/system`（跳 `smdict`）、`/system/{smdict,userdict}` | `sys/dict.ts`；`100~119` | `src/views/system/dict`；`SysDictController`、`CustomDictController` |
| `system/menu` (`S04`) | 1 | `/system/menu`（经 `system/dict/routes.ts` 导出） | `sys/menu.ts`；`100~119` | `src/views/system/menu`；`SysMenuController` |
| `system/org` (`S05`) | 1 | `/system/org`（经 `system/dict/routes.ts` 导出） | `sys/org.ts`、`staff/index.ts`；`100~119`, `150~159` | `src/views/system/org`；`SysOrgController` |
| `system/ent-config` (`S06`) | 5 | `/system/{open,entmenu,area,sysCalendar,sms}`（`sysCalendar` 别名 `/system/calendar`） | `system/{entConfig,entConfigTypes}.ts`；`120~149` | `src/views/system/{open,area,calendar,sms_setting}`；`EntController`、`AreaInfoController`、`ExceptionDaysController`、`SmsUserController` |
| `system/audit-bid` (`S07`) | 4 | `/system/{log,FileOperationRecord,FileAccessReqRecord,bidopen}` | `system/{auditBid,auditBidTypes}.ts`；`120~149` | `src/views/system/{log,fileOperationRecord,fileAccessReqRecord,bid_open_user}`；`SysLogController`、`FileOptionRecordController`、`FileAccessController`、`modules.busi.controller` |

#### 表 2-5B：单列跨模块共享层与应用外壳公共视图

| 类别 | 源码目录 | `*View.vue` / 文件数 | 定位与维护约束 | `BD/SEC` 号段与对照路径 |
| --- | --- | --- | --- | --- |
| **绩效共享层** | `src/modules/performance-shared` | `0` 视图 / `23` 文件 | 跨 `performance-v1` 与 `performance-v2-*` 共享周期发现（`usePeriodDiscovery`）、结果信封（`resultEnvelope.ts`）、错误原因码（`resultReasons.ts`）、评分表单校验、组织级联树、状态标签与空态组件。**严禁在内部直接 import `@/api` 或注册路由**，保持纯模型/组件层定位 | 随消费端归口 `625~699`；对照旧 `src/views/performance/shared` 与后端 `modules.performance.shared` |
| **应用外壳公共视图** | `src/app/views` | `2` 视图 / `2` 文件 | `NotLoginPreviewView.vue`（`/notLoginOnlineFilePreview/Index`，免登授权下载页，不开路由 `sensitive` 兼容大小写，落地 `LI-013`/`LI-027`/`LI-043`）与 `UnderConstructionView.vue`（`/under-construction` 与外壳内 `:pathMatch(.*)*` 兜底） | `SEC 040~099` / `BD/SEC 120~169`；对照旧 `src/views/notLoginOnlineFilePreview/Index.vue` 与 `FileAccessController` |

---

## 3. 专项维护专题：菜单权限守卫全景与 `/myProfile` 白名单保护

### 3.1 四层路由与按钮鉴权防线

全站鉴权由 `src/app/guards.ts`、`src/core/permission/index.ts`、`src/core/permission/whitelist.ts` 与 `src/core/permission/parentMenuAuthGuard.ts` 协同实现（依据 `docs/decisions.md` `D15` 及 Phase 2 安全加固 `SEC-022` ～ `SEC-029`）：

1. **免登放行层（`IGNORE_LOGIN_PAGES`，5 条）**：`/auth/login`、`/auth/register`、`/auth/forget`、`/auth/noauth`、`/notLoginOnlineFilePreview`，采用 `/` 分段边界大小写不敏感匹配（`isPathSegmentMatched`），不加载 `AppShell` 与水印。
2. **冷启动静默验活与强改密拦截（`src/app/guards.ts:34-126`）**：
   - 浏览器冷启动命中本地 `_SW_PRODUCTION_*` 缓存时，先经 `authStore.verifyColdStartSession()` 调 `GET /oa/sm/user/getCurrUser`（带 `token` 请求头）静默验活，防止旧版过期会话闪进业务壳层或冲毁深链（注：`guards.ts:34,63` 注释标注的 `LI-088` 为跨项目小程序经验编号，区别于本仓 `docs/legacy-issues.md` 中的信息模块 `LI-088`）。
   - `authStore.isTemporary === true`（初始密码或超 90 天未改密）强制跳转 `/system/change`。
3. **页面级菜单软拦截 + 白名单收紧（`IGNORE_AUTH_PAGES`，40 条）**：
   - 全局守卫 `isRouteAuthed` 校验 `authMenuList`（来自 `GET /sm/menu/nav`、`state === 1` 且规范化 `menuUrl` 全等）或命中 `IGNORE_AUTH_PAGES`。
   - **安全收紧（`SEC-023` ～ `SEC-028`）**：旧前端 `Constant.js` 原有 46 条白名单且用 `.includes()` 宽泛子串匹配；新仓已将 6 条高危管理/编辑/下钻路径（`/car/carusedetail`、`/info/update`、`/bid/detail`、`/bid/edit`、`project/detail`、`/filedown/index`）**全部移出白名单**，剩余 **40 条**仅保留公共门户与审批流表单，并将 `isIgnoreAuthRoute` 收紧为**默认精确路径匹配**，杜绝未来新增子路径自动继承父白名单免鉴权。
4. **父菜单继承守卫 + 响应式按钮权限**：
   - 所有未独立挂在左侧菜单树的下钻详情/编辑/配置路由，统一通过 `createParentMenuAuthGuard`（`src/core/permission/parentMenuAuthGuard.ts`）挂载路由级 `beforeEnter` + `meta.skipMenuAuth: true`。该工厂**强制直调 `isMenuRouteAuthed`**（跳过 `IGNORE_AUTH_PAGES` 白名单短路，且严格校验菜单节点 `state === 1`），任一合法父菜单命中即放行，否则拦截至 `/auth/noauth`。
   - 按钮级 `v-permission` 指令（`src/core/permission/index.ts:231-266`，`SEC-029`）内部通过 `watchEffect` 响应 `authStore.permissions` 与访问器版本，即便切岗/撤权未触发父组件重渲染也能即时移除或恢复 DOM。

### 3.2 全站 11 份父菜单守卫路由表全景清单（逐文件源码核实）

> 凡维护以下 **11 份路由表**或新增下钻子路由，**严禁**将下钻路径加回 `whitelist.ts`，**严禁**仅配 `skipMenuAuth: true` 而不挂 `beforeEnter: createParentMenuAuthGuard(...)`（`/myProfile/{list,detail}` 门户共享资料入口除外）。

| 序号 | 路由表真实路径 | 守卫工厂变量名 | 受保护子路由（均配 `skipMenuAuth: true`） | 允许放行的自身或父级菜单标识 | 设防原因与维护注意 |
| --- | --- | --- | --- | --- | --- |
| **1** | `src/modules/bid-detection/routes.ts` | `requireBidManageChildAuth`<br>`requireDetectionDetailAuth` | `/bid/detail`、`/bid/edit`<br>`/detectionServiceManagement/detail` | `['/bid/manage']`<br>`['/detectionServiceManagement/detail', '/detectionServiceManagement/index']` | `SEC-024` 移出旧白名单；补防后端检测完结 `finishSubject` 缺权限注解（`LI-183`②） |
| **2** | `src/modules/car-qual/routes.ts` | `requireCarUseDetailAuth` | `/car/carusedetail` | `['/car/caruse']` | `SEC-026` 移出旧白名单，防止低权员工直访车辆使用详情 |
| **3** | `src/modules/flow/engine-manage/routes.ts` | `requireRuleGroupAuth`<br>`requireWorkflowRootAuth`<br>`requireWorkflowDrawAuth`<br>`requireWorkflowShowAuth` | `/flow/manage/ruleGroup`<br>`/workflow`<br>`/workflow/wfdraw`<br>`/workflow/wfshow` | `['/flow/manage/ruleGroup', '/flow/apply']`<br>`['/workflow', '/workflow/wfdraw', '/flow/procmod']`<br>`['/workflow/wfdraw', '/flow/procmod']`<br>`['/workflow/wfshow', '/flow/procmod', '/flow/apply']` | 补防 `DefFlowGroupController` 缺权限注解（`LI-183`①）及 `SEC-028` 防普通用户枚举后台模板拓扑（流程审批页均用内嵌画布，不跳 `/workflow/wfshow`） |
| **4** | `src/modules/info/routes.ts` | `requireInfoUpdateAuth` | `/info/update` | `['/info/manage', '/info/mod']` | `SEC-023` 移出旧白名单；门户公开阅读走 `/info/detail`，后台编辑强锁管理父菜单 |
| **5** | `src/modules/management/routes.ts` | `requireManagementDetailAuth` | `/management/index` | `['/management/index', '/managementinfo/index']` | 租客详情管理页允许自身菜单或从园区经营台账下钻进入 |
| **6** | `src/modules/performance-v1/routes.ts` | `requireEmployeeConfigDetailAuth`<br>`requireFormDesignerAuth`<br>`requireFormRenderAuth`<br>`requireProgressDetailAuth`<br>`requireMyPerformanceReportAuth` | `/performance/EmployeeConfigDetail`<br>`/performance/FormDesigner`<br>`/performance/FormRender`<br>`/performance/progressDetail`<br>`/performance/MyPerformanceReport` | 分别继承 `/performance/EmployeeSetting`、`/performance/progressManagement` 等父菜单；`MyPerformanceReport` 为**动态函数守卫**：URL 含 `?staffId=` 时额外放行 `/performance/SubordinatePerformanceScore`，否则仅允许 `/performance/MyPerformanceReport` | 防止低权用户借填报页越权查阅他人考核表，同时保障上级打分下钻不断链 |
| **7** | `src/modules/performance-v2-settings/routes.ts` | `requireEmployeeEditorAuth` | `/performance/settings/employees/:staffId` | `['/performance/settings/employees', '/performance/settings/employees/:staffId']` | 动态参数路由未独立入 `sm_menu`，由员工设置列表页继承授权 |
| **8** | `src/modules/profile-entrust/routes.ts` | `requireFiledownAuth` | `/filedown/index` | `['/filedown', '/filedown/index']` | `SEC-027` 移出旧白名单（含批量复制/移动/删除及项目关联写入口）；与同表 `/myProfile` 分离策略见 §3.3 |
| **9** | `src/modules/project-contract/routes.ts` | `requireTicketAuth`<br>`requireInvoiceAuth` | `/project/ticket`<br>`/project/invoice` | `['/project/ticket', '/project/contract', '/project/contractTest']`<br>`['/project/invoice', '/project/contract', '/project/contractTest']` | 合同付款与开票下钻页继承合同台账 V1/V2 父菜单权限 |
| **10** | `src/modules/project-core/routes.ts` | `requireProjectDetailAuth`<br>`requireProjectSubItemEditAuth` | `/project/detail`、`/project/detailIndex`<br>`/project/detailProjectEdit` | `PROJECT_DETAIL_PARENT_MENUS`（18 条：项目核心 5 + 合同 7 + 六大台账 6）<br>`['/project/maintain', '/project/index']` | `SEC-025` 移出旧白名单：详情只读允许跨 3 个项目域 18 个父菜单下钻；子项维护编辑严锁仅允许项目维护/查询父菜单 |
| **11** | `src/modules/system/ent-config/routes.ts` | `requireEntMenuAuth` | `/system/entmenu` | `['/system/entmenu', '/system/open']` | 补防 `EntController` `listUserMenu` 缺权限注解（`LI-183`③），确保仅企业开通管理员可分配企业菜单 |

### 3.3 门户 `/myProfile` 白名单保护机制（严禁误加父菜单拦截）

`src/modules/profile-entrust/routes.ts:6-13,21-52` 与 `src/modules/home/components/HomeFileCard.vue:51-64` 共同固化了门户共享文件与后台资料管理的**三段式权限边界**：

1. **`/myProfile`（顶级入口）**：挂载 `MyProfileListView.vue`，不加 `skipMenuAuth`，维持默认顶级菜单守卫控制（从左侧菜单进入需具备 `/myProfile` 菜单授权）。
2. **`/myProfile/list` 与 `/myProfile/detail`（全员门户共享资料直跳入口）**：
   - 首页右侧栏 `HomeFileCard.vue:52` 点击“更多”直跳 `/myProfile/list`，`:60` 点击单条文件直跳 `/myProfile/detail?datumId=${datumId}`（同时严格遵循 `Jackson2Object` 空串防御：`datumId !== undefined && datumId !== null && datumId !== ''` 才拼参，否则降级跳 `/myProfile/list`，彻底根治 `LI-051`）。
   - 普通员工菜单树中通常不单独配置 `/myProfile` 菜单，因此两条子路由**必须保留 `meta: { skipMenuAuth: true }` 且严禁挂载 `/myProfile` 父菜单守卫**，否则全员点击首页文件卡片会被误拦至 `/auth/noauth`。
   - 安全性由两道防线保障：访问仍受全局登录鉴权约束（未登录跳 `/auth/login`）；页面内所有新建/编辑/删除等写操作按钮严格走 `v-permission` 与后端 `@RequiresPermissions` 拦截。
3. **`/filedown/index`（上传资料/资料详细）**：因包含批量复制、移动、删除及项目关联写入口，且首页 `HomeFileCard` 从不直跳该路由，已按 `SEC-027` 从 `IGNORE_AUTH_PAGES` 移出，改为 `skipMenuAuth: true` + `beforeEnter: createParentMenuAuthGuard(['/filedown', '/filedown/index'])`。

---

## 4. 高发业务避坑索引（提炼自 `docs/legacy-issues.md`）

> 以下按问题模式提炼全站维护最高频、最易踩雷的真实 `LI-xxx` 归档条目，便于排查线上或联调异常时直接定位根因与防线；完整 194 条台账见 [docs/legacy-issues.md](../legacy-issues.md)，全量安全整改、后端根治蓝图与破坏性验证实录分别见 [第 4 册《前后端安全架构与全量安全审计报告》](./04-security-architecture/00-overview-and-frontend-defense.md)、[第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》](./06-backend-blueprint/00-systemic-antipatterns.md) 及 [第 7 册《全面破坏性验证报告与同域灰度发布运维手册》](./07-destructive-testing-and-gray-release.md)。

### 4.1 全局协议、鉴权与跨模块高发陷阱

| 编号 | 影响域 | 真实陷阱与后端/旧前端定位 | 新前端已落地防线与维护红线 |
| --- | --- | --- | --- |
| **`LI-001`** | 全站 HTTP | 后端 `OAuth2Filter.java:128-138` 只读请求头 `token`（从不解析 `Authorization`） | `src/core/http/` 统一只发 `token` 请求头；严禁改为 `Authorization: Bearer` |
| **`LI-004`** | 全站导出 | 后端 EasyExcel（`filename*=utf-8''` `.xlsx`）与老 POI（GB2312/ISO8859-1 `.xls`）双编码并存 | 统一经 `src/core/http/` Blob 下载封装双编码解析文件名，严禁 `window.open` 拼 `?token=`（`LI-015`） |
| **`LI-009` / `LI-026`** | 登录态 / 灰度 | 旧登出调 `localStorage.clear()` 误清同域全量缓存；前缀受环境影响 | 登出仅清本环境前缀 `clearOwnPrefix()`，同域灰度默认对齐 `_SW_PRODUCTION_` 键信封（`D8`/`D15`） |
| **`LI-025` / `LI-043`** | 回调路由 | 电子签章后端 `EsignServiceImpl.java:386` 硬编码跳回 `/#/index/mfindex`（端口 8888）；免登预览调用方混用大写 `Index` | 严禁移除 `/index/mfindex`；`src/app/router.ts:418-419` 严禁开启 `sensitive: true` 或 `strict: true` |
| **`LI-053`** | 菜单树 / 全局空串 | 后端 `Jackson2Object` 全局把 `null` 序列化为 `""`（如 `/sm/menu/nav` 叶子 `subMenus: ""`） | API 防腐层统一将非数组 `subMenus` 归一为 `[]`；业务数值/主键判断严禁裸用 `Number(val)` 或 `??`，必做 `val !== '' && val != null` |
| **`LI-058` / `LI-192`** | 系统/人事/车辆/进销存/项目 | 后端多处控制器在参数校验失败分支调用 `Result.error(...)` 但**漏写 `return`**（涉及 `SysUserController`、`AreaInfoController`、`StmStaffContractController`、`CarManageController`、`DefGoodsbaseInfoController`、`DefInStoreController`、`StayRptController`、`ProjectLegalController`） | 后端校验穿透隐患尚未改造前，前端表单提交与删除操作**必须保留完整前置非空/业务状态校验**，严禁依赖后端拦截兜底 |
| **`LI-183`** | 引擎/检测/企业配置 | `DefFlowGroupController`（16 接口）、`LabCcSubjectReportController.finishSubject`、`EntController.{listUserMenu,info}` 后端缺 Shiro `@RequiresPermissions` | 前端已在对应 3 份路由表补齐父菜单守卫；维护时严禁拆除对应 `beforeEnter` |
| **`LI-185` / `LI-187`** | 多域 Mapper SQL | ① `TaxpayerIdentificationMapper.xml:44,54` `CONCAT` 漏逗号（同 `LI-173`① 证照 `DefLicenceInfoMapper.xml:361`）；② `ProjectWorkItemsMapper.xml:99-105` 非法 `sortBy` 留裸 `ORDER BY`；③ 全仓 20 份 Mapper 共 56 处 `LEFT JOIN` 在 `WHERE` 追加从表 `ent_id` 退化为 `INNER JOIN`（如 `StmProjectLegalMapper.xml:67-75`） | 前端保持参数白名单与 `catch` 空态降级，不因后端 500 触发未捕获异常；筛选传参遵循既有合法枚举值 |
| **`LI-194`** | 探活/报销付款/实网安全债 | ① `GET /oa/sm/checkLogin` 配为 `anon` 且只读 Shiro Cookie，跨源/独立 App 无 Cookie 场景恒返 `false`；② `POST /oa/reimburse/getPayment` 因 `new AESGCMUtils` 在 `try` 外，密钥异常导致整页 `code=-1`（与 `LI-171`② 同源）；③ Phase 3 实网坐实 `SEC-023`/`SEC-186`（越权读未公开草稿）与 `SEC-044`/`SEC-050`/`SEC-052`/`SEC-056`/`SEC-059` | 会话探活统一走带 Header `token` 的 `GET /oa/sm/user/getCurrUser`（`checkLoginApi` 保留封装但零调用）；报销付款视图保持错误捕获与空态降级 |

### 4.2 重点业务域专项避坑速查

| 编号 | 所属模块 | 现象与只读定位 | 维护指引 |
| --- | --- | --- | --- |
| **`LI-088`** | `info`（寻呼消息/发文字号） | 旧寻呼管理回车绑错方法、发布页 `stffIds` 拼错且向无 setter computed 赋值、发文字号校验漏 `return`（另注：`src/app/guards.ts:34,63` 标注的冷启动验活 `LI-088` 属跨项目编号，非本条） | `src/modules/info` 已全部修复；同时留意同域 `LI-188`① `OfficeGenerationWordMapper.xml:31-33` `a.orgId` 列名错误按部门筛选会 500 |
| **`LI-171`（含 Wave 3 勘误）** | `licence` / `financial` / `flow/*` | ① `StmLicenceBackMapper.listLicenceBack` `sll.ent_id` 与隔离库表结构不符；② 隔离栈 `BankAccountsServiceImpl.decryptAccountNumber:110` AES 密钥非 32 字节抛错；③ 隔离库 `def_wf_info` 缺 `/flow/projectFundsApply` 定义（**勘误**：原记 `holidayType`/`carUserType` 字典为空实为旧代码未走 `/oa/sys/dict/list` 所致，已全量修复） | 自定义字典一律走 `/oa/sys/dict/list`；银行卡解密与证照退回列表保留前端错误捕获与诚实空态；E2E 流程发起经 `listCateWf` 动态取 `wfId` |
| **`LI-172` / `LI-181`** | `drp-material` / `project-contract` / `project-ledger` | 隔离库缺 `material_suppliers` 表、`stm_conbook.contract_price` 含自由文本转 `BigDecimal` 报错；`StmProjectContractMapper.xml` `registrantName` 与 `ContractVo.registerName` 失配；多个项目台账后端用 `updateByPrimaryKey` 全列覆盖且分页接口裸用 `Integer.valueOf` 忌空串 | 查询参数必须经 `cleanQueryParams` 过滤空串；合同/法务/发票编辑提交必须从列表行全字段回填防后端抹空；保留 `sunContractData`/`big_invocie` 双键兼容 |
| **`LI-180` / `LI-189`** | `crm-hr` | 员工性别协议严格为 `0=男 / 1=女`；后端 `StaffHandler.java:113-117,259-265` 兼职列表未判空易 NPE 且新增顺序致 `staffId=null`；`StmStaffContractController.java:174` 批删员工合同误置回 `NOTDETETE` | 新增/编辑员工时兼职数组必须恒传 `[]` 防后端 NPE；严禁擅改性别编码协议 |
| **`LI-182` / `LI-193`** | `bid-detection` / `flow/project-bid` | `StmBidServiceImpl.updateBid` 编辑前无条件先删后插资质子表；`LabccController` 参数 `projectId` 实际按 `wfInstId` 查；投标立项/中标结果 `biddingUrl`/`noticeUrl` 须维持「**提交态宽松子串校验兼容存量草稿 + 只读渲染态 `BidUrlLink.vue` 严格 `^http(s)?://` 锚定与协议白名单**」双轨边界 | 严禁编辑投标时遗漏资质子表回传；严禁放宽 `BidUrlLink.vue` 只读渲染校验，亦严禁擅自收紧历史表单提交校验致存量草稿拒提 |
| **`LI-188` / `LI-190` / `LI-191`** | 多域后端 SQL 500 与空桩 | 后端存在确定性 SQL 500（`OfficeGenerationWordMapper.xml`、`StmBidMapper.xml` 漏 `JOIN sm_org`、`DefSealInfoMapper.xml` `status=1`）、逻辑缺陷（`delDatum` 子树孤儿、`StmMsgServiceImpl` 批删 `return` 截断、跨年冬令时 `startDate > endDate`）及未实现空桩（`MaterialDictionaryController.editSave`、`CarTypeController.update`、`PerformanceProgressController`） | 前端 API 层已按真实返回形态精确声明（含 `OaEmptyResult` 空串容错）并完备捕获降级；排查“保存后无变化/按部门筛选报错”时优先对照这三条定位后端根因 |
| **`LI-061` / `LI-174`** | `flow/reimburse` / `flow/fin-expense` | 报销详情回填须按行精确累加 `amountUsed` 并按 `fileId` 去重合并发票；提交选办理人前需预检后端 `ReimburseRuleServiceImpl` 3 项强校验（总额 `>0`、差旅必绑出差/驻外流程、附件非空）；财务费用 8 表保存响应为裸 `wfInstId` 必须经 `readSavedWfInstId` 回写 | 修改报销或财务费用表单时严禁破坏 `useFinExpenseBase.handleSave` 的 `wfInstId` 回写与发票分摊去重逻辑 |
| **`LI-046` / `LI-047` / `LI-175`** | `performance-*` | 绩效 V1 等级在 MongoDB 存整型而表单单选值为字符串（须 `String(grade)` 归一）；V2 历史模板快照缺容器元数据须经适配器补齐；`objections` 接口对非考评人角色不返回 `items` 数组 | 严禁移除动态表单快照适配器、等级类型归一化与异议列表空数组兜底 |

---

## 5. 范围边界声明：暂缓项与历史废弃项

### 5.1 暂缓项：合同管理子系统原型与外部对接（`docs/decisions.md` `D9` / `D27`，剩余 8 条历史路由）

按 `D27`（2026-11-30 修订 `D9`）：原暂缓的 3 条完整在用业务合同流程表单（`/flow/contractcachetapplynew`、`/flow/AlterationOfContract` 随 `T-0099` `81aaf25`；`/flow/LaborSubcontract` 随 `T-0100` `529f223`）已全部迁入 `src/modules/flow/contract-manage/`；其余 **8 条**外部子系统对接及未完工原型路由继续保持暂缓、不迁入 `oa-web`：

| 暂缓归属 | 旧前端只读落点 | 范围与现状说明 |
| --- | --- | --- |
| **合同子系统路由与跳转页（2 条）** | `src/router/contractManage/index.js`、`src/views/contractManage/SubSystemRedirect.vue` | `/contractManageRouter`（旧存在死重定向 `LI-040`）、`/contractManageRouter/SubsystemRedirect`（对接 `localhost:5173/sso/callback`） |
| **合同审批与材料采购未完工原型（2 条）** | `src/views/flow/form/contract_manage/{ContractApproval,ProjectMaterialPurchaseContractApply}.vue` | `ContractApproval.vue:202,333` 硬编码 `localhost:5173/embedded-viewer.html` 且提交/保存为 `setTimeout` 模拟；`ProjectMaterialPurchaseContractApply.vue` 旧 `getDetail() {}` 为空方法且无后端保存/提交接口 |
| **合同文档早期原型（4 条）** | `src/views/documentManage/*`（`MyDocument` 等 4 条路由，`LI-108`） | 与 `/flow/LaborSubcontract` 同源的早期未完成原型与空白占位页，随合同子系统统一标暂缓（注：零字节空文件 `LaborSubcontract-lwjjqd.vue` 已裁定废弃 `LI-044`） |
| **侧栏退出子系统联动** | `src/components/Sidebar/Sidebar.vue:209` | 退出时跳 `localhost:5173/log-out?token=<jwtToken>` 联动逻辑不迁入 |

### 5.2 废弃项：22 个无路由孤立文件与 5 条历史废弃路由（`docs/decisions.md` `D10` / `D16`）

1. **5 条历史废弃路由（不建业务视图）**：
   - `/auth/register`、`/auth/forget`（旧 `Register.vue` / `ForgetPwd.vue` 为 53 行 CoreUI 英文静态模板残骸，`LI-050`，新仓已在 `src/app/router.ts:80-86` 重定向回 `/auth/login`）；
   - `/test` 及相关开发测试演示路由（`src/views/test/*`，`LI-021`）。
2. **22 个真正孤立文件（0 路由引用、0 import 引用，经 `D16` 全部裁定废弃不迁移，依据 `docs/migration-ledger.md` §5(a)）**：
   - **门户与认证历史残骸（4 个）**：`src/views/Dashboard.vue`、`src/views/index/Index20200331.vue`、`src/views/auth/Login-frame.vue`、`src/views/auth/Page500.vue`（`LI-012`）。
   - **流程与历史副本（4 个）**：`src/views/flow/base/show/InstIndex.vue`、`src/views/flow/form/admin_office/FinancialInvitationApply20200317.vue`、`src/views/flow/form/contract_generate/dynamicFormModules/LaborSubcontract-lwjjqd.vue`（0 字节，`LI-044`）、`src/views/flow/manage/ruleGroup/VirtualOrgGrid.vue`。
   - **业务模块无引用残留（7 个）**：`src/views/drp/Goodsbase.vue`、`src/views/info/detail/Detail.vue`、`src/views/licenceManage/tree/Tree.vue`、`src/views/management/test.vue`、`src/views/managementinfo/Index1.vue`、`src/views/system/area/AreaTree.vue`、`src/views/system/file/view/FileView.vue`。
   - **系统权限与绩效历史孤立文件（7 个）**：`src/views/system/role_user/AuthTree.vue`、`src/views/system/role_user/RoleGrid.vue`、`src/views/performance/resultManagement/Index.vue`、`src/views/performance/resultManagement/MonthlyEvaluation.vue`、`src/views/performance/resultManagement/QuarterlyEvaluation.vue`、`src/views/performance/shared/PerformanceEmptyState.vue`、`src/views/performance/shared/PerformanceStatusTag.vue`（注：按 `D16`「若模块迁移存在真实引用则随模块自然重写带入」规则，新仓已在 `src/modules/performance-shared/components/` 中按需重建 `PerformanceEmptyState.vue` 与 `PerformanceStatusTag.vue` 供 V2 绩效复用；另旧 `src/views/system/user/UserRoleEdit.vue` 经 `LI-056` 核实为不可达死子组件同样已剔除）。

---

## 6. 日常维护快速导航

- **定位某个页面归属模块与后端实现**：按浏览器 Hash 路径在 §2 表格检索“核心路由前缀”，即可直接拿到 `src/modules/...`、`src/api/...`、旧前端目录、Java Controller 包与 MyBatis Mapper 路径。
- **为新增 API 或前端防线添加 `@backend-debt` / `@security-debt` 锚点**：对照 §1.3 与 §2 的 `BD/SEC` 号段分配（强门禁校验逻辑见 `scripts/check-debt-anchors.mjs`），严禁跨号段标注。
- **新增下钻详情/编辑路由**：严禁往 `src/core/permission/whitelist.ts` 追加管理/编辑类路由；一律仿照 §3.2 任一范本接入 `createParentMenuAuthGuard`，并同步核对是否影响门户首页直跳场景（如 §3.3 `/myProfile` 规则）。
- **关联查阅**：架构总纲与工程门禁见 `docs/handbook/01-architecture-and-governance.md`；日常开发与换皮规范见 `docs/handbook/03-dev-guide-and-theming.md`；历史决策与完整旧问题台账见 `docs/decisions.md`、`docs/legacy-issues.md` 与 `docs/migration-ledger.md`。
