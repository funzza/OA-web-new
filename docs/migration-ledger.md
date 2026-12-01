# OA 网页前端重写 · 全量页面与路由迁移台账（migration-ledger）

> 本文由阶段 0【专题 A：全量页面与路由迁移台账】生成，是重写工程页面范围的权威台账。
> 依据：历史总纲 `docs/archive/plans/MASTER-PLAN.md`（重点第 2、3、6、8、10 节）与 `D10` 决策；模块全景维护速查见 `docs/handbook/02-business-modules-map.md`。

## 0. 台账元信息

| 项 | 值 |
|---|---|
| 旧前端基准 commit | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（funzza/oa-front，master，2026-10-12 21:48:22 +0800，Merge PR #125） |
| 扫描日期 | 2026-10-28 |
| 扫描对象 | 旧前端 `D:/hf-project/oa/frontend`（`src/router/` 全部路由文件、`src/Constant.js` 的 `ignoreAuthPage`、`src/views/` 全部 `.vue`）；后端 `D:/hf-project/oa/backend` 菜单相关源码（`SmMenu`/`SysMenuController`/`SmMenuMapper.xml`/`SmMenuServiceImpl`） |
| 扫描脚本 | 只读 Node 脚本，位于**仓库外**临时目录 `D:/hf-project/oa-worktrees/oa-web-phase0-poc/ledger-scan/`（`scan.js` 提取全量数据 → `out/ledger-scan.json`；`gen-ledger.js` 生成本文表格）。**脚本不进入 oa-web 仓库**；重跑需旧前端与脚本同时在场 |
| 行数口径 | `wc -l` 口径（换行符计数），已对 HolidayApply(1519)/ReimburseApply(2103)/ResignApply(1700) 等抽样比对一致 |
| 工作区状态说明 | 扫描读取的是工作区文件（checkout 自 commit `87d191f7`）。其中 2 个文件存在未提交修改：`src/views/performance/v2/summary/Summary.vue`（`git diff HEAD` 显示 1 insertion，工作区 641 行 / commit 版 640 行，本台账取工作区值并在该行备注）与 `package-lock.json`（不影响扫描）。模块开工时一律以实时读取为准 |

## 1. 状态取值与补记规则

- **状态取值**：`未开始` / `开发中` / `待验收` / `已验收` / `暂缓` / `废弃`。
- **本稿状态**：除合同管理子系统标 `暂缓`、开发测试页（`/test`）与 22 个无路由无引用孤立文件标 `废弃`（D10/D16，2026-10-29 Owner 确认）外，全部路由级页面初始状态为 `未开始`。
- **开工补记（总纲 5.2/8.1）**：阶段 3 每个模块开工时，执行 Agent 必须在本台账对应行补记三项：
  1. **起始 commit**：当时读取的旧前端 `master` commit 哈希（阶段 4 收口用 `git diff <起始commit>..master` 兜底增量）；
  2. **任务号**：历史任务卡编号（`T-0001` ～ `T-0095` 已全部归档至 `docs/archive/tasks/`）；
  3. **新页面路径**：`src/modules/<模块>/` 下的新前端文件路径。
  状态随进度推进为 `开发中 → 待验收 → 已验收`；验收门禁见总纲第 7 节阶段 3。
- **暂缓**：合同管理子系统（`localhost:5173` 对接与页面）改造中，本项目不处理（总纲 D9）。
- **废弃**：无路由孤立的历史/演示文件与开发测试页不迁移（总纲 2.2/D10；2026-10-29 经 D16 全部裁定完毕）。

## 2. 路由与菜单的对应关系（后端链路，只读调查）

新前端的动态菜单与页面权限判定必须与下列旧链路等价：

1. **登录后获取菜单**：前端调 `GET /sm/menu/nav`（`backend/.../sys/controller/SysMenuController.java:43-69`）。
   - 用户名含"管理员"：`smMenuService.getUserMenuList(user,true)`（用户直授菜单 `sm_user_menu`）；
   - 其他用户：`smMenuService.getUserMenuListFromRole(user,true)`（角色菜单，`SmMenuServiceImpl.java:88-90` → `genUserMenuTreeFromRole`，`:156-196`）。
2. **数据来源**：`SmMenuMapper.xml:23-37`（`queryUserMenuFromRole`）：`sm_user_role → sm_role_menu → sm_menu`，条件 `state=1`、`onlyMenu=true` 时 `menu_type=1`（仅菜单，不含按钮），按 `sort` 升序；非叶子节点递归查子菜单。
3. **`menuUrl` 字段**：`sm_menu.menu_url`（`SmMenu.java:41-42`），值即 hash 路由（如 `#/flow/holiday`，菜单管理页 `views/system/menu/MenuEdit.vue:54` 的 placeholder 注明"访问URL,必填,若类型为按钮填写#号,支持外链http"）。`MenuNode` 继承 `SmMenu`（`MenuNode.java`），`menuUrl` 原样透传前端。
4. **前端渲染**：`src/containers/Full.vue:27`（`item.url = item.menuUrl`）渲染侧栏；`views/Dashboard.vue:76,96,160` 首页快捷入口同样按 `menuUrl` 跳转。
5. **权限判定**：`src/interceptor/index.js:48-69`（`checkCurrPageAuthed`）：当前路由（小写、去 query）与 `authMenuList`（localStorage，来自 `/sm/menu/nav`）中某菜单的 `menuUrl`（去 `#`、去 query、小写）**全等**，或命中 `Constant.js` 的 `ignoreAuthPage`（**子串包含匹配**，`:40-42`）即放行。实际调用点：`src/store/modules/frame/auth/index.js:213,228`、`src/App.vue:23`；按钮级权限走 `authMenus.permissions`（`interceptor/index.js:71-79`）。
6. **迁移要求**：新前端 `src/app` 路由表路径必须与 `menuUrl`（`#` 后部分）逐一对齐；`ignoreAuthPage` 白名单（见第 6 节）与两处硬编码回调路由必须保持可用。**菜单数据本身存于数据库，本调查不连库**；各菜单节点与路由的逐条对应关系需在连调阶段用测试账号拉取 `/sm/menu/nav` 后核对。

## 3. 按业务模块分组的路由级页面台账

说明：
- 路由记录按 `src/router/index.js` 的模块引入顺序分组；"路由记录"含重定向与 `router-view` 占位节点，"挂组件页面"数为实际渲染页面的路由条数。
- 多条路由可共用同一组件（如 `/flow/index`、`/flow/waitdeal`、`/flow/dealed`、`/flow/search`、`/flow/control` 共用 `views/flow/Index.vue`），备注列已标注。
- "页面类型"为脚本按路径与内容特征的启发式判定（规则见 7.4）；"组件库"按 `bootstrap-vue`/`element-ui` import 与 `<b-*`/`<el-*` 模板标签检测。
- **不做逐页字段级清点**（总纲 2.2/5.2：模块开工时即时对齐）。

### 模块：顶层（router/index.js：工作台根路由与 dashboard）

路由记录 2 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| / | 工作台 | `src/containers/Full.vue` | — | 重定向 | — | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/app/router.ts`（重定向至 /index/mfindex，外壳 AppShell 子路由） |
| /dashboard | 首页 | `src/views/index/Index.vue` | 433 | 列表 | BootstrapVue | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/modules/home/views/PortalHomeView.vue`（与 /index/mfindex 共用）；组件与其余 1 条路由共用；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：index（门户 mfindex）

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /index | index / 首页 | — | — | 重定向 | — | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/app/router.ts`；重定向至 /index/mfindex |
| /index/mfindex | mfindex / 门户 | `src/views/index/Index.vue` | 433 | 列表 | BootstrapVue | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/modules/home/views/PortalHomeView.vue`；电子签章回调硬编码路由（后端 EsignServiceImpl.java:386 跳回 https://oa.jxhflq.com:8888/#/index/mfindex），路径必须保持兼容；组件与其余 1 条路由共用 |

### 模块：achieve

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /achieve | achieve / 绩效管理 | — | — | 重定向 | — | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/routes.ts`（重定向至 /achieve/index） |
| /achieve/index | achieveindex / 绩效 | `src/views/achieve/Index.vue` | 18 | 列表 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/AchieveIndexView.vue`（旧 18 行静态占位页，提供前往 /performance 快捷入口） |

### 模块：attendance

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /attendance | attendance / 考勤管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/routes.ts`（重定向至 /attendance/index） |
| /attendance/index | attendanceindex / 考勤 | `src/views/attendance/Index.vue` | 18 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/AttendanceIndexView.vue` |

### 模块：bid

路由记录 6 条（挂组件页面 5 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /bid | bid / 投标管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/routes.ts`（重定向至 /bid/manage，落实 LI-109） |
| /bid/index | bidindex / 投标 | `src/views/bid/Index.vue` | 18 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/routes.ts`（重定向至 /bid/manage，落实 LI-109） |
| /bid/manage | bidManage / 投标项目管理 | `src/views/bid/Manage.vue` | 355 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/BidManageView.vue` |
| /bid/log | bidlog / 投标修改日志 | `src/views/bid/Log.vue` | 183 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/BidLogView.vue` |
| /bid/detail | biddetail / 项目详情 | `src/views/bid/Detail.vue` | 750 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/BidDetailView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /bid/edit | bidedit / 项目修改 | `src/views/bid/Edit.vue` | 749 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/BidEditView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：car

路由记录 8 条（挂组件页面 7 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /car | car / 车辆管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/routes.ts`（重定向至 /car/caruse，落实 LI-100） |
| /car/caruse | caruse / 车辆使用情况汇总 | `src/views/car/use_condition/UseCondition.vue` | 279 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarUseConditionView.vue` |
| /car/carusedetail | carusedetail / 使用情况详情 | `src/views/car/use_condition/carUseDetail.vue` | 425 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarUseDetailView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /car/cartype | cartype / 车辆类型配置 | `src/views/car/car_type/CarType.vue` | 225 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarTypeView.vue` |
| /car/bmenter | bmenter / 车辆基础信息录入 | `src/views/car/basic_message/BasicMessage.vue` | 451 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarBasicEnterView.vue` |
| /car/bmdefend | bmdefend / 车辆基础信息维护 | `src/views/car/message_maintenance/MsgMaintenance.vue` | 400 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarBasicMaintainView.vue` |
| /car/fbregist | fbregist / 车辆油费报销登记 | `src/views/car/fuelbills_bxdj/FuelbillsRegist.vue` | 302 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarFuelRegistView.vue` |
| /car/fbsearch | fbsearch / 车辆油费报销查询 | `src/views/car/fuelbills_bxcx/FuelbillsSearch.vue` | 240 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/CarFuelSearchView.vue` |

### 模块：drp

路由记录 8 条（挂组件页面 7 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /drp | drp / 进销存 | — | — | 路由占位 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/routes.ts`（重定向至 /drp/goodsTypeSettings，落实 LI-102） |
| /drp/goodsTypeSettings | goodsTypeSettings / 物资类别设置 | `src/views/drp/GoodsTypeSetting.vue` | 242 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsTypeSettingsView.vue` |
| /drp/goodsEdit | goodsEdit / 物资基本信息录入 | `src/views/drp/GoodsEdit.vue` | 198 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsEditView.vue` |
| /drp/goodMaintain | goodMaintain / 物资盘点及单价调整 | `src/views/drp/GoodsMaintain.vue` | 355 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsMaintainView.vue` |
| /drp/goodsSearch | goodsSearch / 物资查询 | `src/views/drp/GoodsSearch.vue` | 256 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsSearchView.vue` |
| /drp/goodsbaseadd | goodsbaseadd / 新物资基本信息添加 | `src/views/drp/NewGoodsbaseAdd.vue` | 656 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsBaseAddView.vue` |
| /drp/storeRecord | storeRecord / 物资出入库记录 | `src/views/drp/StoreRecord.vue` | 838 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/StoreRecordView.vue` |
| /drp/outStore | outStore / 物资出库 | `src/views/drp/GoodsOutStore.vue` | 210 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/GoodsOutStoreView.vue` |

### 模块：flow（流程：我的请求/待办/已办 + 全部流程表单）

路由记录 82 条（挂组件页面 81 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /flow | flow / 流程 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/app/router.ts`（重定向至 /flow/index） |
| /flow/index | flowindex / 我的请求 | `src/views/flow/Index.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowCenterListView.vue`（组件与其余 4 条路由共用） |
| /flow/waitdeal | flowiWaitDeal / 待办事项 | `src/views/flow/Index.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowCenterListView.vue`（组件与其余 4 条路由共用） |
| /flow/dealed | flowDealed / 已办事项 | `src/views/flow/Index.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowCenterListView.vue`（组件与其余 4 条路由共用） |
| /flow/tache | tache / 环节配置 | `src/views/flow/manage/tache/Index.vue` | 369 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/FlowTacheView.vue` |
| /flow/procmod | flowProcMod / 流程模板 | `src/views/flow/manage/mod/Index.vue` | 389 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/FlowProcModView.vue` |
| /flow/apply | flowApply / 流程应用 | `src/views/flow/manage/apply/Index.vue` | 159 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/FlowApplyView.vue` |
| /flow/flowCate | flowCate / 流程类型 | `src/views/flow/form/fm_config/fm_cate/Index.vue` | 377 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0018；新路径 `src/modules/flow/fm-config/views/FlowCateView.vue` |
| /flow/flowCateMod | flowCate / 流程类型模板 | `src/views/flow/form/fm_config/fm_cate_mod/Index.vue` | 266 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0018；新路径 `src/modules/flow/fm-config/views/FlowCateModView.vue` |
| /flow/flowInfo | flowInfo / 流程信息 | `src/views/flow/form/fm_config/fm_info/Index.vue` | 421 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0018；新路径 `src/modules/flow/fm-config/views/FlowInfoView.vue` |
| /flow/flowInfoMod | flowInfo / 流程信息模板 | `src/views/flow/form/fm_config/fm_info_mod/Index.vue` | 293 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0018；新路径 `src/modules/flow/fm-config/views/FlowInfoModView.vue` |
| /flow/new | newflow / 新建流程 | `src/views/flow/new/New.vue` | 150 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowNewView.vue` |
| /flow/newmod | newflowMod / 新建流程 | `src/views/flow/new/NewMod.vue` | 146 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowNewModView.vue` |
| /flow/search | flowsearch / 流程查询 | `src/views/flow/Index.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowCenterListView.vue`（组件与其余 4 条路由共用） |
| /flow/control | flowcontrol / 流程监控 | `src/views/flow/Index.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0012；新路径 `src/modules/flow/center/views/FlowCenterListView.vue`（组件与其余 4 条路由共用） |
| /flow/news | news / 公司新闻 | `src/views/flow/form/publish_info/News.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/NewsFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/incom | incom / 收文流程 | `src/views/flow/form/publish_info/Incom.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/IncomFlowView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/announce | announce / 公告 | `src/views/flow/form/publish_info/Announce.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/AnnounceFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/cahier | cahier / 会议记录 | `src/views/flow/form/publish_info/Cahier.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/CahierFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/culture | culture / 企业文化 | `src/views/flow/form/publish_info/Culture.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/CultureFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/notice | notice / 通知 | `src/views/flow/form/publish_info/Notice.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/NoticeFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/processexplain | processexplain / 流程说明 | `src/views/flow/form/publish_info/ProcessExplain.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/ProcessExplainFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/redheadfile | redheadfile / 红头文件 | `src/views/flow/form/publish_info/RedHeadFile.vue` | 1326 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、Quill | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/RedHeadFileFlowView.vue`（落实 LI-034 只读纯 HTML）；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/rules | rules / 规章制度 | `src/views/flow/form/publish_info/Rules.vue` | 31 | 流程表单 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/flow/publish-info/views/RulesFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/bidproject | bidproject / 公司投标项目立项 | `src/views/flow/form/bid_manage/BidProject.vue` | 1409 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/BidProjectFlowView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/result | result / 公司中标结果反馈 | `src/views/flow/form/bid_manage/BidResult.vue` | 1391 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、xlsx | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/BidResultFlowView.vue`（落实 LI-018 移除死依赖 xlsx）；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/unusual | unusual / 考勤异常申述 | `src/views/flow/form/human_resource/AttendanceUnusual.vue` | 773 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/AttendanceUnusualView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/worktravel | worktravel / 出差流程申请 | `src/views/flow/form/human_resource/WorkTravelApply.vue` | 1381 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、Quill | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/WorkTravelApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/outapply | outapply / 外出申请 | `src/views/flow/form/human_resource/OutApply.vue` | 990 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/OutApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/overtime | overtime / 加班申请 | `src/views/flow/form/human_resource/WorkOvertime.vue` | 652 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/WorkOvertimeView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/holiday | holiday / 休假流程申请 | `src/views/flow/form/human_resource/HolidayApply.vue` | 1519 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；阶段 4 T-0060（`7313131`）增量对齐至 `76d3468578c79a71bf2c14c58f364049fc76109a`（PR #137 冬令时）；命中 ignoreAuthPage 白名单（登录即可访问）；T-0010 阶段 2 试点 ①（D11）；新路径 `src/modules/flow/holiday/views/HolidayApplyView.vue` |
| /flow/bailpayapply | flowBailPayApply / 保证金支付申请 | `src/views/flow/form/project_manage/BailPayApply.vue` | 907 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/BailPayApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/bailbackapply | flowBailBackApply / 保证金返还申请 | `src/views/flow/form/project_manage/BailBackApply.vue` | 636 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/BailBackApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/licencebackapply | flowLicenceBackApply / 证照归还申请 | `src/views/flow/form/admin_office/LicenceBackApply.vue` | 752 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/LicenceBackApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/projectpayapply | flowProjectPayApply / 工程款支付申请 | `src/views/flow/form/project_manage/ProjectPayApply.vue` | 932 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ProjectPayApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/projectFundsApply | flowProjectFundsApply / 工程项目请款申请 | `src/views/flow/form/project_manage/ProjectFundsApply.vue` | 1037 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ProjectFundsApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/foreignBusiCert | flowProjectFundsApply / 外地经营证明审批申请 | `src/views/flow/form/project_manage/ForeignBusiCert.vue` | 664 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ForeignBusiCertView.vue`（新路由名按 D17.1 改为 `ForeignBusiCert` 消除 Vue Router 4 同名覆盖）；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/foreignbusicancel | ForeignBusiCancel / 外地经营证明注销审批申请 | `src/views/flow/form/project_manage/ForeignBusiCancel.vue` | 664 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ForeignBusiCancelView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/usecarapply | flowUseCarApply / 用车申请 | `src/views/flow/form/admin_office/UseCarApply.vue` | 754 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/UseCarApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/officetoolapply | flowOfficeToolApply / 办公用品领取 | `src/views/flow/form/admin_office/OfficeToolApply.vue` | 730 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/OfficeToolApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/financialInvitationApply | flowfinancialInvitationApply / 请款单申请 | `src/views/flow/form/admin_office/FinancialInvitationApply.vue` | 1067 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/FinancialInvitationApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ProjectContractApply | ProjectContractApply / 项目合同担保申请 | `src/views/flow/form/project_manage/ProjectContractApply.vue` | 1114 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ProjectContractApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/finMonthPlan | finMonthPlan / 自营项目月底资金使用计划申请表 | `src/views/flow/form/project_manage/FinMonthPlan.vue` | 826 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/FinMonthPlanView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/InterTransferApply | fInterTransferApplyName / 内转资金申请 | `src/views/flow/form/fin_reimbursement/InterTransferApply.vue` | 702 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/InterTransferApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/finexpense | finexpenseName / 费用审批单（不用于费用报销） | `src/views/flow/form/fin_reimbursement/ExpenseApproval.vue` | 860 | 流程表单 | 混用 | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/ExpenseApprovalView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/uselicenceapply | flowUseLicenceApply / 使用证照申请 | `src/views/flow/form/admin_office/UseLicenceApply.vue` | 932 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/UseLicenceApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/usecachetapply | flowUseCachetApply / 公章使用申请 | `src/views/flow/form/admin_office/UseCachetApply.vue` | 796 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/UseCachetApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/contractcachetapply | flowContractCachetApply / 合同用章申报审批备案 | `src/views/flow/form/admin_office/ContractCachetApply.vue` | 789 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/ContractCachetApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/contractcachetapplynew | flowContractCachetApplynew / 合同用章申报审批备案 | `src/views/flow/form/contract_manage/ContractCachetApplyNew.vue` | 1728 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、电子签章 | D27 解禁迁入 | 待验收 | 2026-11-30 D27 解禁迁入；任务号 T-0099（`81aaf25`）；新路径 `src/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue`（承接新建流程“合同管理”全部 8 个在用自营/合作合同流程及签章/归档跳转，`LI-195` M1）；命中 ignoreAuthPage 白名单（登录即可访问）；待 Owner 真机验收 |
| /flow/ProjectMaterialPurchaseContractApply | ProjectMaterialPurchaseContractApply / 材料采购合同 | `src/views/flow/form/contract_manage/ProjectMaterialPurchaseContractApply.vue` | 970 | 流程表单 | 混用 | 浏览器打印(winprint)、电子签章 | 合同子系统暂缓 | 暂缓 | 旧前端未完工空壳（`getDetail() {}` 且无保存/提交后端），按 D9 / D27 继续暂缓 |
| /flow/AlterationOfContract | AlterationOfContract / 合同变更 | `src/views/flow/form/contract_manage/AlterationOfContract.vue` | 1013 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、电子签章 | D27 解禁迁入 | 待验收 | 2026-11-30 D27 解禁迁入；任务号 T-0099（`81aaf25`）；新路径 `src/modules/flow/contract-manage/views/AlterationOfContractView.vue`（含 `LI-195` `5-A1-Guard` 切类金额防污染守卫与电子签章接入）；待 Owner 真机验收 |
| /flow/projectCachetApply | flowProjectCachetApply / 实验室项目合同用章申报审批备案 | `src/views/flow/form/admin_office/ProjectCachetApply.vue` | 879 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/ProjectCachetApplyView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/projectsealuse | ProjectSealUse / 项目章使用申请 | `src/views/flow/form/admin_office/ProjectSealUse.vue` | 765 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/ProjectSealUseView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/accountbusi | AccountBusi / 项目开销续户申请 | `src/views/flow/form/project_manage/AccountBusi.vue` | 963 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/AccountBusiView.vue`；命中 ignoreAuthPage 白名单（登录即可访问）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/detectionPurchase | detectionPurchase / 检测采购申请 | `src/views/flow/form/detection/detectionPurchase.vue` | 776 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/DetectionPurchaseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/purchaseApply | purchaseApply / 采购申请 | `src/views/flow/form/admin_office/PurchaseApply.vue` | 834 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/PurchaseApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/projectCachet | projectCachet / 南昌县分公司合同用章申报审批备案 | `src/views/flow/form/sell_manage/ProjectContractCachetApply.vue` | 883 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/SellProjectCachetView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/jobapply | jobapply / 求职申请 | `src/views/flow/form/human_resource/JobApply.vue` | 929 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/JobApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/stateOutApply | stateOutApply / 入退宿申请 | `src/views/flow/form/admin_office/StateOutApply.vue` | 710 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/StateOutApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/resignApply | resignApply / 离职申请 | `src/views/flow/form/human_resource/ResignApply.vue` | 1700 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/ResignApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ProjectProgressRegistration | ProjectProgressRegistration / 项目进度登记 | `src/views/flow/form/project_manage/ProjectProgressRegistration.vue` | 759 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/ProjectProgressRegistrationView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/RegularWorkerApply | RegularWorkerApply / 员工转正申请 | `src/views/flow/form/human_resource/RegularWorkerApply.vue` | 906 | 流程表单 | 混用 | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/RegularWorkerApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/RecruitApply | RecruitApply / 招聘申请 | `src/views/flow/form/human_resource/RecruitApply.vue` | 1003 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/RecruitApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/PrivateCarUse | PrivateCarUse / 私车公用费用审批 | `src/views/flow/form/fin_reimbursement/PrivateCarUse.vue` | 988 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/PrivateCarUseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/HotelExpense | HotelExpense / 招待费-住宿费月结审批 | `src/views/flow/form/fin_reimbursement/HotelExpense.vue` | 867 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/HotelExpenseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/BoardExpense | BoardExpense / 招待费-酒店签单审批 | `src/views/flow/form/fin_reimbursement/BoardExpense.vue` | 800 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/BoardExpenseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ConstructorExpense | ConstructorExpense / 建造师费用审批 | `src/views/flow/form/fin_reimbursement/ConstructorExpense.vue` | 750 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/ConstructorExpenseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ConstructorLicenceExpense | ConstructorLicenceExpense / 建造师证照费用审批 | `src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue` | 1031 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/CarSpotting | CarSpotting / 车辆调配申请 | `src/views/flow/form/admin_office/CarSpotting.vue` | 991 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0050（`629a6fb`）；新路径 `src/modules/flow/admin-general/views/CarSpottingView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/LaborSubcontract | LaborSubcontract / 合同编辑-劳务分包合同 | `src/views/flow/form/contract_generate/LaborSubcontract.vue` | 3043 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | D27 解禁迁入 | 待验收 | 2026-11-30 D27 解禁迁入；任务号 T-0100（`529f223`）；新路径 `src/modules/flow/contract-manage/views/LaborSubcontractView.vue`（含 `@/core/platform/files` Word 安全导出、`BigInt` 精确保证金计算与会话态提示，`LI-196`）；待 Owner 真机验收 |
| /flow/ProjectCachetSubjectReport | ProjectCachetSubjectReport / 检测业务报告出具审批 | `src/views/flow/form/admin_office/ProjectCachetSubjectReport.vue` | 971 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/ProjectCachetSubjectReportView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ResumptionFromLeave | ResumptionFromLeave / 销假流程 | `src/views/flow/form/human_resource/ResumptionFromLeave.vue` | 878 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/ResumptionFromLeaveView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/PerformanceOfContract | PerformanceOfContract / 履约出场审批 | `src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue` | 867 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0052（`71f53b1`）；新路径 `src/modules/flow/fin-expense/views/PerformanceOfContractView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/LicenceTransferApply | LicenceTransferApply / 证照转出、借调、注销申请 | `src/views/flow/form/admin_office/LicenceTransferApply.vue` | 922 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0049（`a0e1e85`）；新路径 `src/modules/flow/admin-seal-licence/views/LicenceTransferApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/SocialSecurityTransfer | SocialSecurityTransfer / 社保增、减员申请 | `src/views/flow/form/human_resource/SocialSecurityTransfer.vue` | 909 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/SocialSecurityTransferView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/StaffEntryApply | StaffEntryApply / 员工入职流程 | `src/views/flow/form/human_resource/StaffEntryApply.vue` | 1414 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、电子签章 | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/StaffEntryApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/StaffContractSignApply | StaffContractSignApply / 员工合同签署 | `src/views/flow/form/human_resource/StaffContractSignApply.vue` | 995 | 流程表单 | BootstrapVue | 浏览器打印(winprint)、电子签章 | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0048（`a4bb900`）；新路径 `src/modules/flow/hr-staff/views/StaffContractSignApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ReturnToWorkEarlyApply | ReturnToWorkEarlyApply / 【外出/出差】提前返岗 | `src/views/flow/form/human_resource/ReturnToWorkEarlyApply.vue` | 942 | 流程表单 | BootstrapVue | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0047（`f117368`+`d38aa23`）；新路径 `src/modules/flow/hr-attendance/views/ReturnToWorkEarlyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ReimburseApply | ReimburseApply / 报销流程 | `src/views/flow/form/fin_reimbursement/ReimburseApply.vue` | 2103 | 流程表单 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；T-0011 阶段 2 试点 ②（D11.1，含 `reimburseApply/` 下 9 个子组件与 5 个纯函数模块）；新路径 `src/modules/flow/reimburse/views/ReimburseApplyView.vue` |
| /flow/LetterOfGuaranteeApply | LetterOfGuaranteeApply / 项目保函开具申请 | `src/views/flow/form/project_manage/LetterOfGuaranteeApply.vue` | 1382 | 流程表单 | 混用 | 浏览器打印(winprint) | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0051（`32b23e3`）；新路径 `src/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /flow/ContractApproval | ContractApproval / 合同审批 | `src/views/flow/form/contract_manage/ContractApproval.vue` | 583 | 流程表单 | BootstrapVue | — | 合同子系统暂缓 | 暂缓 | 旧前端硬编码 `localhost:5173` iframe 且含 `setTimeout` 模拟的外部子系统原型，按 D9 / D27 继续暂缓 |
| /flow/manage/ruleGroup | flowRuleGroup / 流程规则组 | `src/views/flow/manage/ruleGroup/Index.vue` | 95 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/FlowRuleGroupView.vue` |

### 模块：info

路由记录 10 条（挂组件页面 9 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /info |  / 信息管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/routes.ts`（重定向至 /info/index） |
| /info/index | infoindex / 信息列表 | `src/views/info/Index.vue` | 281 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/InfoListView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /info/manage | infoManage / 信息管理 | `src/views/info/manage/Index.vue` | 308 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/InfoManageView.vue` |
| /info/detail | infoDetail / 信息详情 | `src/views/info/detail/Index.vue` | 164 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/InfoDetailView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /info/update | infoUpdate / 信息修改 | `src/views/info/update/Index.vue` | 557 | 列表 | BootstrapVue | 浏览器打印(winprint)、Quill | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/InfoUpdateView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /info/mod | infoMod / 模板管理 | `src/views/info/mod/Index.vue` | 377 | 列表 | BootstrapVue | Quill | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/InfoModView.vue` |
| /info/commmanage | infoCommManage / 消息管理 | `src/views/info/comm/publish/Commmanage.vue` | 373 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/CommManageView.vue` |
| /info/commpublish | infoCommPublish / 寻呼发布 | `src/views/info/comm/publish/index.vue` | 381 | 其他 | BootstrapVue | Quill | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/CommPublishView.vue` |
| /info/unreadmsg | infoUnReadMsg / 未读消息 | `src/views/info/comm/publish/UnReadMsg.vue` | 235 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/UnreadMsgView.vue` |
| /info/officialDocument | officialDocument / 发文字号管理 | `src/views/info/officialDocument/officialDocument.vue` | 327 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0020；新路径 `src/modules/info/views/OfficialDocumentView.vue` |

### 模块：licence

路由记录 5 条（挂组件页面 4 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /licence | licence / 证件办理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/routes.ts`（重定向至 /licence/search，落实 LI-103） |
| /licence/index | licenceIndex / 证照办理主页 | `src/views/licence/Index.vue` | 18 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/routes.ts`（重定向至 /licence/search，落实 LI-103） |
| /licence/edit | licenceEdit / 证照办理录入 | `src/views/licence/Edit.vue` | 180 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceStaticEditView.vue` |
| /licence/search | licenceSearch / 证照办理查询 | `src/views/licence/Search.vue` | 155 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceStaticSearchView.vue` |
| /licence/maintain | licenceMaintain / 证照办理维护 | `src/views/licence/Maintain.vue` | 156 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceStaticMaintainView.vue` |

### 模块：licenceManage

路由记录 11 条（挂组件页面 10 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /licencemanage | licenceManage / 证照管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/routes.ts`（重定向至 /licencemanage/search，落实 LI-103） |
| /licencemanage/index | licenceManageIndex / 证照管理主页 | `src/views/licenceManage/Index.vue` | 18 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/routes.ts`（重定向至 /licencemanage/search，落实 LI-103） |
| /licencemanage/edit | licenceManageEdit / 证照信息录入 | `src/views/licenceManage/Edit.vue` | 277 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceManageEditView.vue` |
| /licencemanage/search | licenceManageSearch / 证照信息查询 | `src/views/licenceManage/Search.vue` | 939 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceManageSearchView.vue` |
| /licencemanage/maintain | licenceManageMaintain / 证照信息维护 | `src/views/licenceManage/Maintain.vue` | 1630 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceManageMaintainView.vue` |
| /licencemanage/expiresearch | licenceManageExpireSearch / 证照到期查询 | `src/views/licenceManage/ExpireSearch.vue` | 191 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceExpireSearchView.vue` |
| /licencemanage/typesetting | licenceManageTypeSetting / 证照类别设置 | `src/views/licenceManage/TypeSetting.vue` | 333 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceTypeSettingView.vue` |
| /licencemanage/backwarnset | licenceBackWarnSet / 证照归还预警设置 | `src/views/licenceManage/BackWarnSet.vue` | 224 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceBackWarnSetView.vue` |
| /licencemanage/expense | licenceExpense / （个人）类别费用设置 | `src/views/licenceManage/Expense.vue` | 227 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceExpenseView.vue` |
| /licencemanage/account | licenceAccount / （个人）证照费用设置 | `src/views/licenceManage/Account.vue` | 620 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceAccountView.vue` |
| /licencemanage/bill | licenceBill / 证照费用账目 | `src/views/licenceManage/Bill.vue` | 245 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0028；新路径 `src/modules/licence/views/LicenceBillView.vue` |

### 模块：personal

路由记录 3 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /personal | personal / 个人事务 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0013；新路径 `src/app/router.ts`（重定向至 /personal/index） |
| /personal/index | personalindex / 个人日程 | `src/views/personal/Index.vue` | 190 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0013；新路径 `src/modules/personal/views/PersonalScheduleView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /personal/curruser | curruser / 用户信息 | `src/views/system/user/CurrUserView.vue` | 247 | 其他 | BootstrapVue | Quill | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0013；新路径 `src/modules/personal/views/CurrUserView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：project（工程项目）

路由记录 20 条（挂组件页面 19 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /project | project / 项目管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/routes.ts`（重定向至 /project/index） |
| /project/index | projectindex / 项目查询 | `src/views/project/Index.vue` | 643 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectListView.vue`（组件与其余 1 条路由共用） |
| /project/maintain | projectMaintain / 项目维护 | `src/views/project/Index.vue` | 643 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectListView.vue`（组件与其余 1 条路由共用） |
| /project/edit | projectEdit / 项目登记 | `src/views/project/Edit.vue` | 1893 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectEditView.vue`（落实 LI-111） |
| /project/detail | projectDetail / 项目详情 | `src/views/project/Detail.vue` | 3007 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectDetailView.vue`（落实 LI-111）；命中 ignoreAuthPage 白名单（登录即可访问） |
| /project/deposit | projectDeposit / 项目保证金 | `src/views/project/Deposit.vue` | 589 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/ProjectDepositView.vue` |
| /project/invoicepay | projectInvoicePay / 发票付款台账 | `src/views/project/InvoicePay.vue` | 1576 | 其他 | BootstrapVue | 浏览器打印(winprint) | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/ProjectInvoicePayView.vue`（落实 LI-112） |
| /project/equipmentRental | projectEuipmentRental / 设备租赁费结算单 | `src/views/project/EquipmentRental.vue` | 1188 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/EquipmentRentalView.vue`（落实 LI-112） |
| /project/materialPurchase | projectMaterialPurchase / 物资采购结算单 | `src/views/project/MaterialPurchase.vue` | 1244 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/MaterialPurchaseView.vue`（落实 LI-112） |
| /project/legal | projectLegal / 法务台账 | `src/views/project/LegalStanding.vue` | 1227 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/LegalStandingView.vue`（落实 LI-112） |
| /project/account | projectAccount / 项目资金台账 | `src/views/project/Account.vue` | 1142 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0033；新路径 `src/modules/project-ledger/views/ProjectAccountView.vue` |
| /project/contractIndex | projectContractIndex / 合同台账 | `src/views/project/ContractIndex.vue` | 572 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectContractIndexView.vue` |
| /project/contract | projectContract / 合同项目台账 | `src/views/project/Contract.vue` | 1018 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectConbookView.vue`（落实 LI-113） |
| /project/contractTest | projectContractTest / 合同项目台账 | `src/views/project/ContractTest.vue` | 2207 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectContractStandingView.vue`（落实 LI-113） |
| /project/ticket | ticketDetail / 付款信息 | `src/views/project/TicketDetail.vue` | 763 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectTicketDetailView.vue`（落实 LI-113） |
| /project/invoice | invoiceDetail / 开票信息 | `src/views/project/InvoiceDetail.vue` | 766 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectInvoiceDetailView.vue`（落实 LI-113） |
| /project/contractRegister | contractRegister / 合同登记 | `src/views/project/ContractRegister.vue` | 860 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectContractRegisterView.vue` |
| /project/detailIndex | detailIndex / 项目详情首页 | `src/views/project/ProjectDetail.vue` | 452 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectDetailIndexView.vue`（落实 LI-024/LI-111）；命中 ignoreAuthPage 白名单（登录即可访问） |
| /project/detailProjectEdit | detailProjectEdit / 项目详情 | `src/views/project/projectEdit.vue` | 119 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0032；新路径 `src/modules/project-core/views/ProjectSubItemManageView.vue`（落实 LI-024/LI-111）；命中 ignoreAuthPage 白名单（登录即可访问） |
| /project/ContractArchive | ContractArchive / 合同归档 | `src/views/project/ContractArchive.vue` | 182 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0034；新路径 `src/modules/project-contract/views/ProjectContractArchiveView.vue`（含别名 /project/contractArchive，落实 LI-113） |

### 模块：stat（统计报表）

路由记录 20 条（挂组件页面 19 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /stat | stat / 统计分析 | — | — | 重定向 | — | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/routes.ts`（重定向至 /stat/index） |
| /stat/index | statindex / 统计 | `src/views/stat/Index.vue` | 52 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatIndexView.vue` |
| /stat/projectsealuse | statprojectSealUse / 项目章使用统计 | `src/views/stat/projectSealUse/Index.vue` | 391 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatProjectSealUseView.vue` |
| /stat/sealuse | statsealUse / 公章使用统计 | `src/views/stat/sealUse/Index.vue` | 389 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatSealUseView.vue` |
| /stat/attenallege | statAttenAllege / 考勤异常统计 | `src/views/stat/attenAllege/Index.vue` | 360 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatAttenAllegeView.vue` |
| /stat/holiday | statHoliday / 休假统计 | `src/views/stat/holiday/Index.vue` | 375 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatHolidayView.vue` |
| /stat/overtime | statOvertime / 加班统计 | `src/views/stat/workOvertime/Index.vue` | 357 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatOvertimeView.vue` |
| /stat/out | statOut / 外出统计 | `src/views/stat/out/Index.vue` | 317 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatOutView.vue` |
| /stat/bid | statBid / 投标项目统计 | `src/views/stat/bid/Index.vue` | 517 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatBidView.vue` |
| /stat/bidresult | statBidResult / 中标项目统计 | `src/views/stat/bidResult/Index.vue` | 503 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatBidResultView.vue` |
| /stat/depositpay | statDepositPay / 保证金支付统计 | `src/views/stat/depositPay/Index.vue` | 450 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatDepositPayView.vue` |
| /stat/depositback | statDepositBack / 保证金返还统计 | `src/views/stat/depositBack/Index.vue` | 435 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatDepositBackView.vue` |
| /stat/licenceback | statLicenceBack / 证照返还统计 | `src/views/stat/licenceBack/Index.vue` | 500 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatLicenceBackView.vue` |
| /stat/trip | statTrip / 出差统计 | `src/views/stat/trip/Index.vue` | 313 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatTripView.vue` |
| /stat/bidpay | statBidPay / 工程款支付统计 | `src/views/stat/bidPay/Index.vue` | 301 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatBidPayView.vue` |
| /stat/rollback | statRollback / 流程回退统计 | `src/views/stat/processRollback/Index.vue` | 538 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatProcessRollbackView.vue` |
| /stat/timeout | statTimeout / 流程超时统计 | `src/views/stat/processTimeout/Index.vue` | 539 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatProcessTimeoutView.vue` |
| /stat/administrative | Administrative / 入退宿统计 | `src/views/stat/administrative/index.vue` | 479 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatAdministrativeView.vue` |
| /stat/ConstructorLicenceCost | ConstructorLicenceCost / 建造师证照费用统计 | `src/views/stat/constructorLicenceCost/index.vue` | 406 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatConstructorLicenceCostView.vue`（含别名 /stat/constructorLicenceCost） |
| /stat/PerformanceOfContract | PerformanceOfContract / 履约出场费用统计 | `src/views/stat/PerformanceOfContract/Index.vue` | 368 | 报表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0036；新路径 `src/modules/stat/views/StatPerformanceOfContractView.vue`（含别名 /stat/performanceOfContract） |

### 模块：system（系统管理）

路由记录 24 条（挂组件页面 23 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /system | system / 系统管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0014；新路径 `src/modules/system/dict/routes.ts`（重定向至 /system/smdict） |
| /system/smdict | smdict / 系统字典 | `src/views/system/dict/sm/SmDict.vue` | 223 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0014；新路径 `src/modules/system/dict/views/SystemDictView.vue` |
| /system/userdict | userdict / 自定义字典 | `src/views/system/dict/user/UserDict.vue` | 224 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0014；新路径 `src/modules/system/dict/views/CustomDictView.vue` |
| /system/menu | menu / 系统菜单 | `src/views/system/menu/MenuTree.vue` | 301 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0014；新路径 `src/modules/system/menu/views/SystemMenuView.vue` |
| /system/user | user / 系统用户 | `src/views/system/user/Index.vue` | 113 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；`T-0009`（试点 ③，`D11.2`）：新路径 `src/modules/system/user/views/SystemUserView.vue` |
| /system/role | role / 系统角色 | `src/views/system/role/Role.vue` | 127 | 配置 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/SystemRoleView.vue` |
| /system/authmanage | authmanage / 权限管理 | `src/views/system/auth_manage/Index.vue` | 86 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/UserMenuAuthView.vue` |
| /system/sms | sms / 短信配置 | `src/views/system/sms_setting/Sms.vue` | 429 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0016；新路径 `src/modules/system/ent-config/views/SystemSmsView.vue` |
| /system/bidopen | bidopen / 开标人员管理 | `src/views/system/bid_open_user/BidOpen.vue` | 429 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0017；新路径 `src/modules/system/audit-bid/views/BidOpenUserView.vue` |
| /system/roleauth | roleauth / 角色流程权限 | `src/views/system/role_auth/Index.vue` | 54 | 配置 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/RoleFlowAuthView.vue` |
| /system/userauth | userauth / 用户流程发起权限 | `src/views/system/user_auth/Index.vue` | 55 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/UserFlowAuthView.vue` |
| /system/usersearchauth | usersearchauth / 用户流程查询权限 | `src/views/system/user_search_auth/Index.vue` | 55 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/UserSearchAuthView.vue` |
| /system/rolemenu | rolemenu / 角色菜单 | `src/views/system/role_menu/Index.vue` | 50 | 配置 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/RoleMenuAuthView.vue` |
| /system/roleuser | roleuser / 角色用户 | `src/views/system/role_user/Index.vue` | 540 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/views/RoleUserConfigView.vue` |
| /system/org | org / 机构部门 | `src/views/system/org/Index.vue` | 141 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0014；新路径 `src/modules/system/org/views/SystemOrgView.vue` |
| /system/open | open / 企业开通 | `src/views/system/open/EntGrid.vue` | 446 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0016；新路径 `src/modules/system/ent-config/views/EntOpenView.vue` |
| /system/entmenu | entmenu / 企业菜单分配 | `src/views/system/open/EntMenuConfig.vue` | 373 | 配置 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0016；新路径 `src/modules/system/ent-config/views/EntMenuConfigView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /system/area | area / 地域管理 | `src/views/system/area/Area.vue` | 267 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0016；新路径 `src/modules/system/ent-config/views/SystemAreaView.vue` |
| /system/log | log / 系统日志 | `src/views/system/log/Log.vue` | 246 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0017；新路径 `src/modules/system/audit-bid/views/SystemLogView.vue` |
| /system/change | change / 修改密码 | `src/views/system/user/ChangePwd.vue` | 188 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0013；新路径 `src/modules/personal/views/ChangePwdView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |
| /system/sysCalendar | sysCalendar / 系统日历 | `src/views/system/calendar/SysCalendar.vue` | 632 | 其他 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0016；新路径 `src/modules/system/ent-config/views/SystemCalendarView.vue`（含别名 /system/calendar） |
| /system/FileOperationRecord | FileOperationRecord / 文件操作记录 | `src/views/system/fileOperationRecord/FileOperationRecord.vue` | 257 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0017；新路径 `src/modules/system/audit-bid/views/FileOperationRecordView.vue`（含别名 /system/fileOperationRecord） |
| /system/FileAccessReqRecord | FileAccessReqRecord / 文件权限申请记录 | `src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue` | 319 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0017；新路径 `src/modules/system/audit-bid/views/FileAccessReqRecordView.vue`（含别名 /system/fileAccessReqRecord） |
| /system/RoleAuthOrg | RoleAuthOrg / 角色流程权限范围划分 | `src/views/system/role_auth/AuthOrg.vue` | 16 | 配置 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0015；新路径 `src/modules/system/role-auth/routes.ts`（重定向至 /system/roleauth，落实 LI-074） |

### 模块：workflow

路由记录 3 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /workflow | workflow / 流程模板 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/routes.ts`（重定向至 /workflow/wfdraw） |
| /workflow/wfdraw | wfdraw / 绘制模板 | `src/views/flow/base/draw/Index.vue` | 41 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/WfDrawView.vue` |
| /workflow/wfshow | wfshow / 模板展示 | `src/views/flow/base/show/Index.vue` | 36 | 列表 | 无 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0019；新路径 `src/modules/flow/engine-manage/views/WfShowView.vue` |

### 模块：crm

路由记录 15 条（挂组件页面 14 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /crm | crm / 人事管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/routes.ts`（重定向至 /crm/staff） |
| /crm/staff | staff / 员工管理 | `src/views/crm/staff/Staff.vue` | 1481 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmStaffView.vue` |
| /crm/staffstate | staffstate / 员工状态管理 | `src/views/crm/state/StaffState.vue` | 480 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmStaffStateView.vue` |
| /crm/duty | duty / 职务管理 | `src/views/crm/duty_manage/Duty.vue` | 729 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmDutyView.vue` |
| /crm/post | post / 岗位管理 | `src/views/crm/post_manage/Post.vue` | 503 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmPostView.vue` |
| /crm/training | training / 培训管理 | `src/views/crm/training/Training.vue` | 607 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmTrainingView.vue` |
| /crm/contract | contract / 合同管理 | `src/views/crm/contract_manage/Contract.vue` | 745 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmContractTemplateView.vue` |
| /crm/staffContract | staffContract / 员工合同 | `src/views/crm/contract_manage/StaffContract.vue` | 600 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmStaffContractView.vue` |
| /crm/vacation | vacation / 假期查询 | `src/views/crm/staff/Vacation.vue` | 751 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmVacationQueryView.vue` |
| /crm/vacationedit | vacationedit / 加班评优假录入 | `src/views/crm/staff/VacationEdit.vue` | 538 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmVacationEditView.vue` |
| /crm/attenRecord | attenRecord / 未打卡记录 | `src/views/crm/staff/AttenRecord.vue` | 276 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmAttenRecordView.vue` |
| /crm/rosterManage | rosterManage / 花名册管理 | `src/views/crm/staff/RosterManage.vue` | 455 | 列表 | BootstrapVue | xlsx | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0022；新路径 `src/modules/crm-hr/views/CrmRosterManageView.vue`（落实 LI-018 移除客户端 xlsx 依赖） |
| /crm/expatriateVacationEdit | expatriateVacationEdit / 外派调休假录入 | `src/views/crm/staff/ExpatriateVacationEdit.vue` | 424 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmExpatriateVacationEditView.vue` |
| /crm/usedVacationEdit | usedVacationEdit / 已休假期录入 | `src/views/crm/staff/usedVacationEdit.vue` | 416 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmUsedVacationEditView.vue` |
| /crm/AttendanceMange | AttendanceMange / 考勤记录管理 | `src/views/crm/attendanceManage/index.vue` | 477 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/CrmAttendanceManageView.vue`（含别名 /crm/attendanceManage） |

### 模块：qualInfo

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /qualInfo | qualInfo / 资质信息管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/routes.ts`（重定向至 /qualInfo/index） |
| /qualInfo/index | qualindex / 资质信息管理 | `src/views/qualInfo/Index.vue` | 357 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0025；新路径 `src/modules/car-qual/views/QualInfoView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：processEntrust

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /processEntrust | processEntrust / 流程委托 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/routes.ts`（重定向至 /processEntrust/index） |
| /processEntrust/index | entrustindex / 流程委托 | `src/views/processEntrust/Index.vue` | 649 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/views/ProcessEntrustView.vue` |

### 模块：profile

路由记录 3 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /myProfile | myProfile / 我的资料 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/routes.ts`（重定向至 /myProfile/list） |
| /myProfile/list | profileIndex / 我的资料 | `src/views/myProfile/Index.vue` | 438 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/views/MyProfileListView.vue` |
| /myProfile/detail | profileDetail / 详情列表 | `src/views/myProfile/Detail.vue` | 389 | 详情 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/views/MyProfileDetailView.vue` |

### 模块：filedown

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /filedown | filedown / 上传资料 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/routes.ts`（重定向至 /filedown/index） |
| /filedown/index | filedownIndex / 资料详细 | `src/views/filedown/Index.vue` | 447 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0021；新路径 `src/modules/profile-entrust/views/FiledownListView.vue`；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：administrator

路由记录 7 条（挂组件页面 6 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /administrator | administrator / 行政管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/routes.ts`（重定向至 /administrator/myParcel，落实 LI-101） |
| /administrator/vegeTables | vegeTables / 菜系添加 | `src/views/adminitstrator/vegetableEdit.vue` | 309 | 其他 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/VegetableEditView.vue` |
| /administrator/myParcel | myParcel / 我的快递 | `src/views/adminitstrator/MyParcel.vue` | 276 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/MyParcelView.vue` |
| /administrator/Receive | Receive / 收件 | `src/views/adminitstrator/Receive.vue` | 672 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/AdminReceiveView.vue` |
| /administrator/Express | Express / 寄件 | `src/views/adminitstrator/Express.vue` | 671 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/AdminExpressView.vue` |
| /administrator/MyReceive | MyReceive / 收件 | `src/views/adminitstrator/MyReceive.vue` | 397 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/MyReceiveView.vue` |
| /administrator/MYExpress | MYExpress / 寄件 | `src/views/adminitstrator/MyExpress.vue` | 575 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0026；新路径 `src/modules/administrator/views/MyExpressView.vue`（含别名 /administrator/MyExpress） |

### 模块：vacation

路由记录 4 条（挂组件页面 3 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /vacation | vacation / 考勤管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/routes.ts`（重定向至 /vacation/MyVacation，落实 LI-096） |
| /vacation/MyVacation | MyVacation / 我的假期 | `src/views/vacation/MyVacation.vue` | 554 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/MyVacationView.vue` |
| /vacation/LeaveRecord | LeaveRecord / 我的休假记录 | `src/views/vacation/LeaveRecord.vue` | 353 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/LeaveRecordView.vue` |
| /vacation/MyAttendance | MyAttendance / 我的考勤打卡记录 | `src/views/vacation/MyAttendance.vue` | 282 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0023；新路径 `src/modules/crm-attendance/views/MyAttendanceView.vue` |

### 模块：documentManage

路由记录 4 条（挂组件页面 3 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /documentManage | documentManage / 文档管理 | — | — | 路由占位 | — | — | 合同子系统暂缓 | 暂缓 | 合同管理/生成子系统早期原型，本项目暂缓（总纲 D9、LI-108，2026-11-09 Owner 确认）；路由占位（router-view），本身无页面 |
| /documentManage/CreateDocument | CreateDocument / 新建文档 | `src/views/documentManage/CreateDocument.vue` | 24 | 其他 | BootstrapVue | — | 合同子系统暂缓 | 暂缓 | 仅含跳 /documentManage/LaborSubcontract 按钮，随合同子系统暂缓（总纲 D9、LI-108，2026-11-09 Owner 确认） |
| /documentManage/MyDocument | MyDocument / 我的文档 | `src/views/documentManage/MyDocument.vue` | 13 | 其他 | 无 | — | 合同子系统暂缓 | 暂缓 | 13 行空壳，随合同子系统暂缓（总纲 D9、LI-108，2026-11-09 Owner 确认） |
| /documentManage/LaborSubcontract | LaborSubcontract / 劳务分包合同 | `src/views/documentManage/template/LaborSubcontract.vue` | 2428 | 配置 | BootstrapVue | 浏览器打印(winprint) | 合同子系统暂缓 | 暂缓 | /flow/LaborSubcontract 早期未完成原型（doSubmit 已注释），随合同子系统暂缓（总纲 D9、LI-108，2026-11-09 Owner 确认） |

### 模块：performance（绩效 V1/V2）

路由记录 45 条（挂组件页面 42 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /performance | performance / 绩效管理 | — | — | 重定向 | — | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/routes.ts`（重定向至 /performance/MyPerformanceReport） |
| /performance/MyPerformanceResult | MyPerformanceResult / 我的考核成绩 | `src/views/performance/myPerformanceManagement/Result.vue` | 38 | 其他 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/MyPerformanceResultView.vue` |
| /performance/MyPerformanceReport | MyPerformanceReport / 绩效考核表填报 | `src/views/performance/myPerformanceManagement/Report.vue` | 1302 | 报表 | 混用 | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/MyPerformanceReportView.vue`（对接 `src/flow/dynamic-form/`） |
| /performance/SubordinatePerformanceScore | SubordinatePerformanceScore / 绩效考核打分 | `src/views/performance/subordinatePerformanceMangement/Score.vue` | 369 | 列表 | 混用 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/SubordinatePerformanceScoreView.vue` |
| /performance/SubordinatePerformanceResult | SubordinatePerformanceResult / 下属绩效管理 | `src/views/performance/subordinatePerformanceMangement/Result.vue` | 901 | 列表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/SubordinatePerformanceResultView.vue`（复用 ECharts） |
| /performance/EmployeeSetting | EmployeeSetting / 员工考核设置 | `src/views/performance/setting/EmployeeSetting.vue` | 499 | 配置 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/EmployeeSettingView.vue` |
| /performance/DepartmentSetting | DepartmentSetting / 部门考核设置 | `src/views/performance/setting/DepartmentSetting.vue` | 417 | 配置 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/DepartmentSettingView.vue` |
| /performance/settings/general | GeneralSettings / 考核总体设置 | `src/views/performance/setting/GeneralSettings.vue` | 594 | 配置 | 混用 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/GeneralSettingsView.vue`（含别名 /performance/GeneralSettings） |
| /performance/FormDesigner | FormDesigner / 考核表设计 | `src/views/performance/setting/FormDesigner.vue` | 130 | 配置 | 无 | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/FormDesignerView.vue`（对接 `src/flow/dynamic-form/`） |
| /performance/FormRender | FormRender / 考核表查看 | `src/views/performance/setting/FormRender.vue` | 64 | 配置 | ElementUI | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/FormRenderView.vue`（对接 `src/flow/dynamic-form/`） |
| /performance/EmployeeConfigDetail | EmployeeConfigDetail / 员工考核配置 | `src/views/performance/setting/EmployeeConfigDetail.vue` | 518 | 详情 | 混用 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/EmployeeConfigDetailView.vue` |
| /performance/ResultManagement | ResultManagement / 员工考核结果 | `src/views/performance/resultManagement/EmployeeAssessmentResult.vue` | 561 | 列表 | 混用 | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/EmployeeAssessmentResultView.vue`；组件与其余 1 条路由共用 |
| /performance/progressManagement | progressManagement / 报送进度管理 | `src/views/performance/progressManagement/Index.vue` | 208 | 列表 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/ProgressManagementView.vue` |
| /performance/progressDetail | progressDetail / 进度详情 | `src/views/performance/progressManagement/Detail.vue` | 151 | 详情 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/ProgressDetailView.vue` |
| /performance/MonthlyEvaluation | MonthlyEvaluation / 员工考核结果 | — | — | 重定向 | — | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/routes.ts`（重定向至 /performance/EmployeeAssessmentResult） |
| /performance/QuarterlyEvaluation | QuarterlyEvaluation / 员工考核结果 | — | — | 重定向 | — | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/routes.ts`（重定向至 /performance/EmployeeAssessmentResult） |
| /performance/resultSummary | resultSummary / 绩效考核成绩汇总 | `src/views/performance/resultManagement/Summary.vue` | 289 | 报表 | 混用 | ag-grid | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/ResultSummaryView.vue`（用 `el-table` 替代 `ag-grid`，落实 D6.6） |
| /performance/MutualEvaluation | MutualEvaluation / 部门互评 | `src/views/performance/departmentEvaluation/MutualEvaluation.vue` | 299 | 其他 | BootstrapVue | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/MutualEvaluationView.vue` |
| /performance/SelfEvaluation | SelfEvaluation / 部门自评 | `src/views/performance/departmentEvaluation/SelfEvaluation.vue` | 140 | 其他 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/SelfEvaluationView.vue` |
| /performance/DepartmentScoring | DepartmentScoring / 部门考核打分 | `src/views/performance/departmentEvaluation/Scoring.vue` | 370 | 列表 | 混用 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/DepartmentScoringView.vue` |
| /performance/EmployeeAssessmentResult | EmployeeAssessmentResult / 员工考核结果 | `src/views/performance/resultManagement/EmployeeAssessmentResult.vue` | 561 | 列表 | 混用 | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0037；新路径 `src/modules/performance-v1/views/EmployeeAssessmentResultView.vue`；组件与其余 1 条路由共用 |
| /performance/settings/personal-schemes | PersonalSchemes / 个人考核系数设置 | `src/views/performance/v2/schemes/PersonalSchemes.vue` | 575 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/PersonalSchemesView.vue` |
| /performance/settings/department-schemes | DepartmentSchemes / 部门考核系数设置 | `src/views/performance/v2/schemes/DepartmentSchemes.vue` | 413 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/DepartmentSchemesView.vue` |
| /performance/settings/departments | PerformanceV2Departments / 部门考核设置 | `src/views/performance/v2/departments/Departments.vue` | 1055 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/DepartmentsView.vue` |
| /performance/settings/employees | EmployeeConfigsV2 / 员工考核设置 | `src/views/performance/v2/employees/EmployeeConfigs.vue` | 1049 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/EmployeeConfigsView.vue` |
| /performance/settings/employees/:staffId | EmployeeConfigEditorV2 / 员工考核配置 | `src/views/performance/v2/employees/EmployeeConfigEditor.vue` | 1635 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/EmployeeConfigEditorView.vue` |
| /performance/settings/preflight | PerfV2Preflight / 配置完整性检查 | `src/views/performance/v2/preflight/Preflight.vue` | 804 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/PreflightView.vue` |
| /performance/settings/publication-groups | PublicationGroupsV2 / 发布组设置 | `src/views/performance/v2/publicationGroups/PublicationGroups.vue` | 2700 | 配置 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0038；新路径 `src/modules/performance-v2-settings/views/PublicationGroupsView.vue` |
| /performance/settings/templates | PerfV2Templates / 考核表模板管理 | `src/views/performance/v2/templates/Templates.vue` | 1924 | 配置 | ElementUI | VForm | `76d3468578c79a71bf2c14c58f364049fc76109a` | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0041；新路径 `src/modules/performance-v2-settings/views/TemplatesView.vue`（含 D13 路线 A 自研轻量结构化设计器：`components/template-designer/**` + `models/kpi-adjustment-{structure,document,scaffold}.ts` + `composables/useTemplate{List,Lifecycle,Push,Presets,Designer,Sources}.ts` + `api/performance-v2-settings/{templates,templatePreset,types-template}.ts`；Owner 2026-11-11 拍板自 T-0038 拆出，T-0038 合入后串行派发）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/my/report | PerfV2SelfForm / 工作内容及进度汇报 | `src/views/performance/v2/selfForm/SelfForm.vue` | 1443 | 其他 | ElementUI | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/SelfFormView.vue` |
| /performance/evaluator/score | PerfV2EvaluatorScore / 员工绩效评分 | `src/views/performance/v2/evaluatorScore/EvaluatorScore.vue` | 2277 | 列表 | ElementUI | VForm | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/EvaluatorScoreView.vue` |
| /performance/employee/objections | PerfV2ObjectionHandle / 我的异议处理 | `src/views/performance/v2/objectionHandle/ObjectionHandle.vue` | 1029 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/ObjectionHandleView.vue` |
| /performance/my/result | PerfV2PersonalResult / 当期个人考核结果 | `src/views/performance/v2/personalResult/PersonalResult.vue` | 1312 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/PersonalResultView.vue` |
| /performance/department/mutual | PerfV2Mutual / 部门互评 | `src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue` | 808 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/DeptV2MutualView.vue` |
| /performance/department/final | PerfV2FinalRating / 部门最终评定 | `src/views/performance/v2/finalRating/FinalRating.vue` | 1095 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/FinalRatingView.vue` |
| /performance/department/official | PerfV2OfficialResult / 部门正式结果 | `src/views/performance/v2/officialResult/OfficialResult.vue` | 1019 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/OfficialResultView.vue` |
| /performance/department/history | PerfV2DepartmentHistory / 部门正式结果历史 | `src/views/performance/v2/departmentHistory/DepartmentHistory.vue` | 666 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/DepartmentHistoryView.vue` |
| /performance/department/mutual-withdraw | PerfV2MutualWithdraw / 部门互评撤回 | `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue` | 884 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0039；新路径 `src/modules/performance-v2-eval/views/MutualWithdrawView.vue` |
| /performance/results | PerfV2ResultQuery / 员工考核结果查询 | `src/views/performance/v2/resultQuery/ResultQuery.vue` | 855 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/ResultQueryView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/summaries | PerfV2Summary / 当期考核结果汇总 | `src/views/performance/v2/summary/Summary.vue` | 641 | 报表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/SummaryView.vue`（实时基准 `76d34685` 为 935 行）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/progress | PerfV2Progress / 考核进度 | `src/views/performance/v2/progress/Progress.vue` | 1220 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/ProgressView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/scores/withdraw | PerfV2ScoreWithdraw / 评分撤回 | `src/views/performance/v2/scoreWithdraw/ScoreWithdraw.vue` | 910 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/ScoreWithdrawView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/assignment/employee-replace | PerfV2EmployeeReplace / 员工考评人替换 | `src/views/performance/v2/employeeReplace/EmployeeReplace.vue` | 1036 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/EmployeeReplaceView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/assignment/department-replace | PerfV2DepartmentReplace / 部门考评人替换 | `src/views/performance/v2/departmentReplace/DepartmentReplace.vue` | 989 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/DepartmentReplaceView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |
| /performance/results/publication | PerfV2Publication / 结果待发布 | `src/views/performance/v2/publication/Publication.vue` | 1147 | 列表 | ElementUI | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0040；新路径 `src/modules/performance-v2-hr/views/PublicationView.vue`；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |

### 模块：detectionServiceManagement

路由记录 3 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /detectionServiceManagement | detectionServiceManagement / 检测业务管理 | — | — | 路由占位 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/routes.ts`（重定向至 /detectionServiceManagement/index） |
| /detectionServiceManagement/index | index / 首页 | `src/views/detectionServiceManagement/index.vue` | 296 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/DetectionListView.vue`（落实 LI-109） |
| /detectionServiceManagement/detail | detail / 详情 | `src/views/detectionServiceManagement/detail.vue` | 425 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0030；新路径 `src/modules/bid-detection/views/DetectionDetailView.vue` |

### 模块：test（开发测试·废弃）

路由记录 3 条（挂组件页面 2 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /test | test / 开发测试 | — | — | 路由占位 | — | — |  | 废弃 | 开发测试页，总纲 2.2/D10 明确不迁移；路由占位（router-view），本身无页面 |
| /test/table | table / 表格测试 | `src/views/test/TestTable.vue` | 44 | 列表 | BootstrapVue | — |  | 废弃 | 开发测试页，总纲 2.2/D10 明确不迁移 |
| /test/excel | excel / excel测试 | `src/views/test/TestExcel.vue` | 57 | 其他 | BootstrapVue | xlsx |  | 废弃 | 开发测试页，总纲 2.2/D10 明确不迁移 |

### 模块：management

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /management | management / 租客信息管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0031；新路径 `src/modules/management/routes.ts`（重定向至 /management/index） |
| /management/index | managementindex / 租客信息管理 | `src/views/management/Index.vue` | 2268 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0031；新路径 `src/modules/management/views/ManagementDetailView.vue`（落实 LI-024/LI-110） |

### 模块：managementinfo

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /managementinfo | managementinfo / 租客信息管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0031；新路径 `src/modules/management/routes.ts`（重定向至 /managementinfo/index） |
| /managementinfo/index | managementinfos / 租客信息管理 | `src/views/managementinfo/index.vue` | 457 | 列表 | BootstrapVue | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0031；新路径 `src/modules/management/views/ManagementInfoListView.vue`（落实 LI-024/LI-110）；命中 ignoreAuthPage 白名单（登录即可访问） |

### 模块：signatureManagement

路由记录 6 条（挂组件页面 5 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /signatureManagement | signatureManagement / 签章管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/routes.ts`（重定向至 /signatureManagement/SignRecord，落实 LI-104） |
| /signatureManagement/SignRecord | SignRecord / 签章记录 | `src/views/signatureManagement/SignRecord.vue` | 353 | 列表 | BootstrapVue | 电子签章 | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/views/SignRecordView.vue` |
| /signatureManagement/SignSetting | SignSetting / 签章设置 | `src/views/signatureManagement/SignSetting.vue` | 274 | 配置 | 混用 | 电子签章 | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/views/SignSettingView.vue` |
| /signatureManagement/SealSetting | SealSetting / 印章设置 | `src/views/signatureManagement/SealSetting.vue` | 437 | 配置 | BootstrapVue | 电子签章 | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/views/SealSettingView.vue` |
| /signatureManagement/EntitySetting | EntitySetting / 签章主体设置 | `src/views/signatureManagement/EntitySetting.vue` | 320 | 配置 | BootstrapVue | 电子签章 | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/views/EntitySettingView.vue` |
| /signatureManagement/SignFlowManage | SignFlowManage / 签章流程管理 | `src/views/signatureManagement/SignFlowManage.vue` | 444 | 列表 | 混用 | 电子签章 | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0029；新路径 `src/modules/signature/views/SignFlowManageView.vue` |

### 模块：material

路由记录 5 条（挂组件页面 4 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /material | material / 材料库 | — | — | 路由占位 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/routes.ts`（重定向至 /material/catalog，落实 LI-102） |
| /material/catalog | catalog / 材料目录 | `src/views/material/MaterialCatalog.vue` | 778 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/MaterialCatalogView.vue` |
| /material/category | category / 材料类别 | `src/views/material/MaterialCategory.vue` | 305 | 配置 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/MaterialCategoryView.vue` |
| /material/suppliers | suppliers / 材料供应商 | `src/views/material/MaterialSuppliers.vue` | 330 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/MaterialSuppliersView.vue` |
| /material/decompose | decompose / 材料分解配比 | `src/views/material/MaterialDecompose.vue` | 297 | 列表 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0027；新路径 `src/modules/drp-material/views/MaterialDecomposeView.vue` |

### 模块：financialManagement

路由记录 6 条（挂组件页面 5 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /financialManagement | financialManagement / 财务管理 | — | — | 重定向 | — | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/routes.ts`（重定向至 /financialManagement/InvoiceVerification，落实 LI-091） |
| /financialManagement/InvoiceVerification | InvoiceVerification / 发票查验 | `src/views/financialManagement/InvoiceVerification.vue` | 700 | 其他 | ElementUI | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/views/InvoiceVerificationView.vue` |
| /financialManagement/EnterpriseTaxNumber | EnterpriseTaxNumber / 公司税号管理 | `src/views/financialManagement/EnterpriseTaxNumber.vue` | 279 | 列表 | ElementUI | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/views/EnterpriseTaxNumberView.vue` |
| /financialManagement/ExpenseCategories | ExpenseCategories / 费用类别管理 | `src/views/financialManagement/ExpenseCategories.vue` | 371 | 配置 | ElementUI | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/views/ExpenseCategoriesView.vue` |
| /financialManagement/ReimbursementPayment | ReimbursementPayment / 报销费用付款 | `src/views/financialManagement/ReimbursementPayment.vue` | 410 | 列表 | ElementUI | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/views/ReimbursementPaymentView.vue` |
| /financialManagement/BankAccounts | BankAccounts / 银行账户信息管理 | `src/views/financialManagement/BankAccounts.vue` | 462 | 其他 | 混用 | — | 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0024；新路径 `src/modules/financial/views/BankAccountsView.vue` |

### 模块：contractManage（合同管理子系统·暂缓）

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /contractManageRouter | contractManageRouter / 合同管理 | — | — | 重定向 | — | — | 合同子系统暂缓 | 暂缓 | 合同管理子系统，改造中，本项目暂缓（总纲 D9）；redirect 指向 /contractManageRouter/index，但该模块并无 index 子路由（死重定向，旧代码既有问题）；重定向至 /contractManageRouter/index |
| /contractManageRouter/SubsystemRedirect | SubsystemRedirect / 新建合同 | `src/views/contractManage/SubSystemRedirect.vue` | 116 | 其他 | ElementUI | — | 合同子系统暂缓 | 暂缓 | 合同管理子系统，改造中，本项目暂缓（总纲 D9） |

### 模块：auth（登录/注册）

路由记录 5 条（挂组件页面 4 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /auth | auth / 认证授权 | — | — | 重定向 | — | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/app/router.ts`；重定向至 /auth/login |
| /auth/login | login / 登录 | `src/views/auth/Login.vue` | 428 | 其他 | BootstrapVue | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/modules/auth/views/LoginView.vue` |
| /auth/register | register / 注册 | `src/views/auth/Register.vue` | 53 | 其他 | 无 | — | CoreUI 英文静态模板残骸 | 废弃 | 无数据绑定与后端接口（LI-050，2026-10-29 Owner 确认废弃，新路由重定向回 /auth/login） |
| /auth/forget | forget / 忘记密码 | `src/views/auth/ForgetPwd.vue` | 53 | 其他 | 无 | — | CoreUI 英文静态模板残骸 | 废弃 | 无数据绑定与后端接口（LI-050，2026-10-29 Owner 确认废弃，新路由重定向回 /auth/login） |
| /auth/noauth | noauth / 没有权限 | `src/views/auth/PageNonAuth.vue` | 43 | 其他 | 无 | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0003；新路径 `src/modules/auth/views/NoAuthView.vue` |

### 模块：error（错误页）

路由记录 1 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| * | — | `src/views/auth/Page404.vue` | 43 | 其他 | 无 | — | 76d3468578c79a71bf2c14c58f364049fc76109a | 已验收 | 起始 commit `76d3468578c79a71bf2c14c58f364049fc76109a`；任务号 T-0046（`41ae7dc`）；新路径 `src/modules/auth/views/Page404View.vue`（注册于 `/404` 免登外壳外路由，外壳内未匹配路径仍由 `NotFoundFallback` 保持兼容）；阶段 3 真机 E2E 验收通过（T-0056～T-0059） |

### 模块：notLoginOnlineFilePreview（免登录文件预览）

路由记录 2 条（挂组件页面 1 条）。

| 路由路径 | 路由名/标题 | 旧文件路径 | 代码行数 | 页面类型 | 组件库 | 特殊依赖 | 标记 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| /notLoginOnlineFilePreview | notLoginOnlineFilePreview / 查看文件 | — | — | 重定向 | — | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0006；新路径 `src/app/router.ts`；重定向至 /notLoginOnlineFilePreview/Index |
| /notLoginOnlineFilePreview/index | notLoginOnlineFilePreviewIndex / 查看文件 | `src/views/notLoginOnlineFilePreview/Index.vue` | 341 | 列表 | BootstrapVue | — |  | 已验收 | 起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`；任务号 T-0006；新路径 `src/app/views/NotLoginPreviewView.vue`；免登授权下载页正式实现（落实 D15、LI-013、LI-027、LI-043） |

## 4. 合同管理子系统（暂缓）

总纲 D9：`contractManage/`、`ContractApproval` 的外部嵌入查看、侧栏退出时的子系统联动均标"暂缓"。基准 commit 上的实际落点：

| 位置 | 内容 | 源码依据 |
|---|---|---|
| `src/router/contractManage/index.js` | 合同管理子系统路由（`/contractManageRouter`、`/contractManageRouter/SubsystemRedirect`） | `src/router/contractManage/index.js:4-27` |
| `src/views/contractManage/SubSystemRedirect.vue` | 子系统跳转页 | `:74`（注释中的 `http://localhost:5173/sso/callback`） |
| `src/views/flow/form/contract_manage/ContractApproval.vue` | 合同审批，**外部嵌入查看**：`contractViewerUrl = 'http://localhost:5173/embedded-viewer.html'`，并拼接 `templateId/instanceId/sso_token` | `ContractApproval.vue:202,333` |
| `src/components/Sidebar/Sidebar.vue` | 侧栏退出时跳 `http://localhost:5173/log-out?token=<jwtToken>`（子系统联动） | `Sidebar.vue:209` |
| `src/views/flow/form/contract_manage/`（另 3 个表单） | ContractCachetApplyNew、ProjectMaterialPurchaseContractApply、AlterationOfContract | 见第 3 节 flow 模块表格 |
| `src/views/flow/form/contract_generate/` | LaborSubcontract（合同编辑-劳务分包合同）及其动态表单子模块 | 同上 |

以上路由在本台账第 3 节对应行的"标记"列均为"合同子系统暂缓"、状态为"暂缓"。

## 5. 无路由孤立文件

判定方法（脚本自动，全量）：
- **routed**：被 `src/router/` 任一路由的 `component` 直接引用；
- **子组件**：未被路由引用，但被 `src/` 下其他 `.js`/`.vue` 以 `import`/`require`（相对路径或 `@/` 别名）引用；
- **真正孤立**：以上皆非。经阶段 0 扫描复核与 2026-10-29 Owner 拍板（`docs/decisions.md` D16），全部 22 个无路由无引用孤立文件统一裁定为**废弃（不单独建路由、不迁移）**；若后续模块即时对齐时发现新提交引用了其中某个子组件，则随模块自然带入。
- 已知边界：`views/Dashboard.vue` 被 `src/router/index.js:9` import 但从未作为任何路由的 component 使用；`views/auth/Page500.vue` 被 `src/router/error/index.js:2` import 但 errorRouter 只用了 Page404（`:4-6`）。二者均按"被 import 但从未作为路由 component 使用"处理，结论（废弃不迁移）一致。

**（a）真正孤立（无任何路由、无任何 import 引用）——22 个（已全部裁定废弃，D16）**

| 旧文件路径 | 代码行数 | 判定 | 说明 |
|---|---|---|---|
| `src/views/Dashboard.vue` | 170 | 废弃 | 演示/历史版本文件，总纲 2.2/D10 明确不迁移 |
| `src/views/index/Index20200331.vue` | 347 | 废弃 | 演示/历史版本文件，总纲 2.2/D10 明确不迁移 |
| `src/views/auth/Login-frame.vue` | 154 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/auth/Page500.vue` | 28 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/drp/Goodsbase.vue` | 84 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/flow/base/show/InstIndex.vue` | 36 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/flow/form/admin_office/FinancialInvitationApply20200317.vue` | 997 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/flow/form/contract_generate/dynamicFormModules/LaborSubcontract-lwjjqd.vue` | 0 | 废弃 | 0 字节空文件，无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/flow/manage/ruleGroup/VirtualOrgGrid.vue` | 228 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/info/detail/Detail.vue` | 45 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/licenceManage/tree/Tree.vue` | 94 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/management/test.vue` | 37 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/managementinfo/Index1.vue` | 609 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/performance/resultManagement/Index.vue` | 11 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/performance/resultManagement/MonthlyEvaluation.vue` | 430 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/performance/resultManagement/QuarterlyEvaluation.vue` | 177 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/performance/shared/PerformanceEmptyState.vue` | 69 | 废弃 | 当前 master 无引用；Owner 已裁定废弃（D16，若后续即时对齐有引用则随模块带入） |
| `src/views/performance/shared/PerformanceStatusTag.vue` | 36 | 废弃 | 当前 master 无引用；Owner 已裁定废弃（D16，若后续即时对齐有引用则随模块带入） |
| `src/views/system/area/AreaTree.vue` | 18 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/system/file/view/FileView.vue` | 27 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/system/role_user/AuthTree.vue` | 261 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |
| `src/views/system/role_user/RoleGrid.vue` | 217 | 废弃 | 无路由且无引用；Owner 已裁定废弃（2026-10-29，D16） |


**（b）被其他页面引用的子组件（无独立路由）——116 个，按目录聚合**

| views 子目录 | 数量 | 代表文件 |
|---|---|---|
| `src/views/flow/form/` | 22 | `src/views/flow/form/admin_office/LicenceApplyGrid.vue`、`src/views/flow/form/admin_office/LicenceInfoGrid.vue`、`src/views/flow/form/admin_office/LicenceListGrid.vue`、`src/views/flow/form/admin_office/LicenceTypeTree.vue` |
| `src/views/flow/manage/` | 18 | `src/views/flow/manage/apply/ConfigHelp.vue`、`src/views/flow/manage/apply/FlowGrid.vue`、`src/views/flow/manage/apply/ProcAppEdit.vue`、`src/views/flow/manage/apply/ProcAppGrid.vue` |
| `src/views/flow/base/` | 9 | `src/views/flow/base/back_direct/BackDirect.vue`、`src/views/flow/base/draw/DrawHelp.vue`、`src/views/flow/base/draw/WfDraw.vue`、`src/views/flow/base/log/FlowLog.vue` |
| `src/views/performance/v2/` | 9 | `src/views/performance/v2/departments/DepartmentConfigEditor.vue`、`src/views/performance/v2/departments/MutualRelationMatrix.vue`、`src/views/performance/v2/schemes/DepartmentSchemeDetail.vue`、`src/views/performance/v2/schemes/DepartmentSchemeEditor.vue` |
| `src/views/system/dict/` | 8 | `src/views/system/dict/sm/key/DictKeyEdit.vue`、`src/views/system/dict/sm/key/DictKeyGrid.vue`、`src/views/system/dict/sm/value/DictValEdit.vue`、`src/views/system/dict/sm/value/DictValGrid.vue` |
| `src/views/project/manageSubItem/` | 7 | `src/views/project/manageSubItem/BasicInfo.vue`、`src/views/project/manageSubItem/BillOfMaterials.vue`、`src/views/project/manageSubItem/Contract.vue`、`src/views/project/manageSubItem/CostAndWorkTable.vue` |
| `src/views/system/org/` | 6 | `src/views/system/org/EntEdit.vue`、`src/views/system/org/EntInfo.vue`、`src/views/system/org/OrgEdit.vue`、`src/views/system/org/OrgGrid.vue` |
| `src/views/crm/staff/` | 4 | `src/views/crm/staff/StaffEdit.vue`、`src/views/crm/staff/StaffGrid.vue`、`src/views/crm/staff/StaffSelector.vue`、`src/views/crm/staff/ValidStaffSelector.vue` |
| `src/views/project/show/` | 3 | `src/views/project/show/MaterialsList.vue`、`src/views/project/show/ProjectContractList.vue`、`src/views/project/show/ProjectList.vue` |
| `src/views/system/user/` | 3 | `src/views/system/user/UserEdit.vue`、`src/views/system/user/UserGrid.vue`（均随 `T-0009` 迁入 `src/modules/system/user/`）、`src/views/system/user/UserRoleEdit.vue`（`LI-056`：核实为未启用死子组件，不迁） |
| `src/views/performance/charts/` | 2 | `src/views/performance/charts/BarChart.vue`、`src/views/performance/charts/LineChart.vue` |
| `src/views/stat/charts/` | 2 | `src/views/stat/charts/BarChart.vue`、`src/views/stat/charts/PieChart.vue` |
| `src/views/system/auth_manage/` | 2 | `src/views/system/auth_manage/AuthTree.vue`、`src/views/system/auth_manage/UserGrid.vue` |
| `src/views/system/open/` | 2 | `src/views/system/open/EntAdminConfig.vue`、`src/views/system/open/EntEdit.vue` |
| `src/views/system/role/` | 2 | `src/views/system/role/RoleEdit.vue`、`src/views/system/role/RoleGrid.vue` |
| `src/views/system/role_auth/` | 2 | `src/views/system/role_auth/AuthTree.vue`、`src/views/system/role_auth/RoleGrid.vue` |
| `src/views/system/role_menu/` | 2 | `src/views/system/role_menu/AuthTree.vue`、`src/views/system/role_menu/RoleGrid.vue` |
| `src/views/system/user_auth/` | 2 | `src/views/system/user_auth/AuthTree.vue`、`src/views/system/user_auth/RoleGrid.vue` |
| `src/views/system/user_search_auth/` | 2 | `src/views/system/user_search_auth/AuthTree.vue`、`src/views/system/user_search_auth/RoleGrid.vue` |
| `src/views/drp/drpManage/` | 1 | `src/views/drp/drpManage/GoodShopEdit.vue` |
| `src/views/drp/list/` | 1 | `src/views/drp/list/GoodsInfoGrid.vue` |
| `src/views/licence/licence_edit/` | 1 | `src/views/licence/licence_edit/LicenceEdit.vue` |
| `src/views/licenceManage/licenceMan_edit/` | 1 | `src/views/licenceManage/licenceMan_edit/LicenceManEdit.vue` |
| `src/views/personal/show/` | 1 | `src/views/personal/show/ScheduleEdit.vue` |
| `src/views/processEntrust/` | 1 | `src/views/processEntrust/UserGrid.vue` |
| `src/views/signatureManagement/` | 1 | `src/views/signatureManagement/SignFlowDetailModal.vue` |
| `src/views/system/area/` | 1 | `src/views/system/area/AreaEdit.vue` |
| `src/views/system/menu/` | 1 | `src/views/system/menu/MenuEdit.vue` |

完整逐文件清单见扫描产物 `out/ledger-scan.json` 的 `childOnly` 与 `vueInfo` 字段（脚本自动生成，未手工筛改）。

## 6. ignoreAuthPage 白名单与硬编码回调路由

### 6.1 ignoreAuthPage 白名单（`src/Constant.js:44-51`，共 46 条）

匹配规则为**子串包含**（`interceptor/index.js:40-42`）：当前路由（小写）包含白名单条目（小写）即免授权。新前端必须原样实现该白名单与匹配语义。

| # | 白名单条目 | 说明 |
|---|---|---|
| 1 | `/dashboard` | 命中路由：`/dashboard` |
| 2 | `/system/change` | 命中路由：`/system/change` |
| 3 | `/personal/curruser` | 命中路由：`/personal/curruser` |
| 4 | `/car/carusedetail` | 命中路由：`/car/carusedetail` |
| 5 | `/flow/overtime` | 命中路由：`/flow/overtime` |
| 6 | `/system/entmenu` | 命中路由：`/system/entmenu` |
| 7 | `/info/detail` | 命中路由：`/info/detail` |
| 8 | `/info/update` | 命中路由：`/info/update` |
| 9 | `/bid/detail` | 命中路由：`/bid/detail` |
| 10 | `/flow/licencebackapply` | 命中路由：`/flow/licencebackapply` |
| 11 | `/flow/bidproject` | 命中路由：`/flow/bidproject` |
| 12 | `/flow/result` | 命中路由：`/flow/result` |
| 13 | `/flow/unusual` | 命中路由：`/flow/unusual` |
| 14 | `/flow/worktravel` | 命中路由：`/flow/worktravel` |
| 15 | `/flow/outapply` | 命中路由：`/flow/outapply` |
| 16 | `/flow/holiday` | 命中路由：`/flow/holiday` |
| 17 | `/flow/news` | 命中路由：`/flow/news` |
| 18 | `/flow/announce` | 命中路由：`/flow/announce` |
| 19 | `/flow/cahier` | 命中路由：`/flow/cahier` |
| 20 | `/flow/culture` | 命中路由：`/flow/culture` |
| 21 | `/flow/notice` | 命中路由：`/flow/notice` |
| 22 | `/flow/processexplain` | 命中路由：`/flow/processexplain` |
| 23 | `/flow/redheadfile` | 命中路由：`/flow/redheadfile` |
| 24 | `/flow/rules` | 命中路由：`/flow/rules` |
| 25 | `/flow/bailPayApply` | 命中路由：`/flow/bailpayapply` |
| 26 | `/flow/bailBackApply` | 命中路由：`/flow/bailbackapply` |
| 27 | `/flow/projectPayApply` | 命中路由：`/flow/projectpayapply` |
| 28 | `/flow/projectFundsApply` | 命中路由：`/flow/projectFundsApply` |
| 29 | `/flow/foreignBusiCert` | 命中路由：`/flow/foreignBusiCert` |
| 30 | `/flow/useCarApply` | 命中路由：`/flow/usecarapply` |
| 31 | `/flow/officeToolApply` | 命中路由：`/flow/officetoolapply` |
| 32 | `/flow/useLicenceApply` | 命中路由：`/flow/uselicenceapply` |
| 33 | `/flow/useCachetApply` | 命中路由：`/flow/usecachetapply` |
| 34 | `/flow/projectCachetApply` | 命中路由：`/flow/projectCachetApply` |
| 35 | `/flow/contractCachetApply` | 命中路由：`/flow/contractcachetapply`、`/flow/contractcachetapplynew` |
| 36 | `project/detail` | 命中路由：`/project/detail`、`/project/detailIndex`、`/project/detailProjectEdit` |
| 37 | `info/index` | 命中路由：`/info/index`、`/qualInfo/index`、`/managementinfo/index` |
| 38 | `/personal/index` | 命中路由：`/personal/index` |
| 39 | `/filedown/index` | 命中路由：`/filedown/index` |
| 40 | `/bid/edit` | 命中路由：`/bid/edit` |
| 41 | `/flow/foreignbusicancel` | 命中路由：`/flow/foreignbusicancel` |
| 42 | `/flow/projectsealuse` | 命中路由：`/flow/projectsealuse` |
| 43 | `/flow/accountbusi` | 命中路由：`/flow/accountbusi` |
| 44 | `/flow/ProjectContractApply` | 命中路由：`/flow/ProjectContractApply` |
| 45 | `/flow/finMonthPlan` | 命中路由：`/flow/finMonthPlan` |
| 46 | `/flow/finexpense` | 命中路由：`/flow/finexpense` |

### 6.2 必须保持兼容的硬编码回调路由

| 回调路由 | 硬编码来源 | 兼容要求 |
|---|---|---|
| `/#/index/mfindex` | 后端 `EsignServiceImpl.java:386`：`jsonObject.addProperty("redirectUrl", "https://oa.jxhflq.com:8888/#/index/mfindex")`（电子签章完成后跳回） | 新前端必须注册 `/index/mfindex` 路由（门户页）；注意生产签章服务回调地址带 **:8888** 端口，与灰度子路径 `/next/`（总纲 5.3，:4890）不是同一入口，联调时需与 Owner 确认签章回调是否需要同步调整 |
| `/#/notLoginOnlineFilePreview/Index` | 前端 `util.js:19-21`（`buildFilePreviewUrl`，供免登录文件预览链接）；`Login.vue:344-345` 同路径 push | 新前端必须注册该路由。注意旧注册的子 path 为小写 `index`（`router/notLoginOnlineFilePreview/index.js:14`），调用方全用大写 `Index`，依赖 vue-router 默认**大小写不敏感**匹配；Vue Router 4 默认同样不敏感，迁移时勿开 `sensitive` |

## 7. 流程表单复杂度分级（views/flow/form/，共 83 个，排除 fm_config 配置目录 11 个）

### 7.1 分级规则（脚本自动打分，规则固定可复现）

| 维度 | 取值 | 加分 |
|---|---|---|
| 代码行数（wc -l） | ≥1000 / 600-999 / 300-599 / <300 | +3 / +2 / +1 / +0 |
| 子组件数（该文件 import 的其他 .vue） | ≥5 / 2-4 / <2 | +2 / +1 / +0 |
| 非常规特殊依赖（VForm/GoJS/Quill/ag-grid/xlsx/电子签章/Lodop，**不含 winprint**） | ≥2 类 / 1 类 / 0 类 | +2 / +1 / +0 |
| 编辑/只读双模板（`isFormEdit` 出现 ≥2 次） | 是 / 否 | +1 / +0 |
| 接口调用数（`this.httpCall.xxx(` / `this.$http.xxx(` 计数，旧代码经 `@/common/js/http/httpAdapter`） | ≥20 / 10-19 / <10 | +2 / +1 / +0 |

- **A 级**：得分 ≥6；**B 级**：3-5；**C 级**：≤2。
- winprint（浏览器打印）不计分：83 个表单中 58 个引用 winprint，是流程表单标配，无区分度（旧代码打印通道见 8.3 说明）。
- 合同管理子系统 6 个表单单独标注"（合同·暂缓）"，不计入非合同分级统计。

### 7.2 分级总览

| 级别 | 数量（含合同） | 数量（非合同） |
|---|---|---|
| A | 20 | 16 |
| B | 40 | 39 |
| C | 23 | 22 |

### 7.3 分级明细

**A 级（20 个，其中非合同 16 个）**

| 流程表单（旧文件） | 行数 | 子组件数 | 编辑/只读双模板(isFormEdit) | 接口调用数 | 特殊依赖 | 复杂度得分 |
|---|---|---|---|---|---|---|
| `src/views/flow/form/contract_generate/LaborSubcontract.vue`（合同·暂缓） | 3043 | 8 | 是（isFormEdit×116） | 4 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/fin_reimbursement/ReimburseApply.vue` | 2103 | 15 | 是（isFormEdit×13） | 9 | — | 6 |
| `src/views/flow/form/contract_manage/ContractCachetApplyNew.vue`（合同·暂缓） | 1728 | 9 | 是（isFormEdit×39） | 5 | 浏览器打印(winprint)、电子签章 | 7 |
| `src/views/flow/form/human_resource/ResignApply.vue` | 1700 | 10 | 是（isFormEdit×25） | 13 | 浏览器打印(winprint) | 7 |
| `src/views/flow/form/human_resource/HolidayApply.vue` | 1519 | 6 | 是（isFormEdit×28） | 12 | 浏览器打印(winprint) | 7 |
| `src/views/flow/form/human_resource/StaffEntryApply.vue` | 1414 | 9 | 是（isFormEdit×36） | 8 | 浏览器打印(winprint)、电子签章 | 7 |
| `src/views/flow/form/bid_manage/BidProject.vue` | 1409 | 6 | 是（isFormEdit×52） | 5 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/bid_manage/BidResult.vue` | 1391 | 8 | 是（isFormEdit×28） | 4 | 浏览器打印(winprint)、xlsx | 7 |
| `src/views/flow/form/project_manage/LetterOfGuaranteeApply.vue` | 1382 | 7 | 是（isFormEdit×31） | 3 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/human_resource/WorkTravelApply.vue` | 1381 | 8 | 是（isFormEdit×32） | 5 | 浏览器打印(winprint)、Quill | 7 |
| `src/views/flow/form/publish_info/RedHeadFile.vue` | 1326 | 8 | 是（isFormEdit×10） | 9 | 浏览器打印(winprint)、Quill | 7 |
| `src/views/flow/form/publish_info/NewsContent.vue` | 1277 | 8 | 是（isFormEdit×16） | 6 | 浏览器打印(winprint)、Quill | 7 |
| `src/views/flow/form/project_manage/ProjectContractApply.vue` | 1114 | 7 | 是（isFormEdit×39） | 0 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/admin_office/FinancialInvitationApply.vue` | 1067 | 7 | 是（isFormEdit×42） | 0 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/project_manage/ProjectFundsApply.vue` | 1037 | 7 | 是（isFormEdit×34） | 0 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue` | 1031 | 8 | 是（isFormEdit×12） | 5 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/contract_manage/AlterationOfContract.vue`（合同·暂缓） | 1013 | 9 | 是（isFormEdit×23） | 7 | 浏览器打印(winprint)、电子签章 | 7 |
| `src/views/flow/form/human_resource/RecruitApply.vue` | 1003 | 8 | 是（isFormEdit×17） | 4 | 浏览器打印(winprint) | 6 |
| `src/views/flow/form/human_resource/StaffContractSignApply.vue` | 995 | 10 | 是（isFormEdit×17） | 6 | 浏览器打印(winprint)、电子签章 | 6 |
| `src/views/flow/form/contract_manage/ProjectMaterialPurchaseContractApply.vue`（合同·暂缓） | 970 | 10 | 是（isFormEdit×19） | 2 | 浏览器打印(winprint)、电子签章 | 6 |

**B 级（40 个，其中非合同 39 个）**

| 流程表单（旧文件） | 行数 | 子组件数 | 编辑/只读双模板(isFormEdit) | 接口调用数 | 特殊依赖 | 复杂度得分 |
|---|---|---|---|---|---|---|
| `src/views/flow/form/admin_office/FinancialInvitationApply20200317.vue` | 997 | 7 | 是（isFormEdit×37） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/CarSpotting.vue` | 991 | 8 | 是（isFormEdit×22） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/OutApply.vue` | 990 | 6 | 是（isFormEdit×22） | 5 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/PrivateCarUse.vue` | 988 | 8 | 是（isFormEdit×24） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/ProjectCachetSubjectReport.vue` | 971 | 6 | 是（isFormEdit×30） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/AccountBusi.vue` | 963 | 7 | 是（isFormEdit×26） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/ReturnToWorkEarlyApply.vue` | 942 | 6 | 是（isFormEdit×17） | 7 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/UseLicenceApply.vue` | 932 | 10 | 是（isFormEdit×19） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/ProjectPayApply.vue` | 932 | 7 | 是（isFormEdit×33） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/JobApply.vue` | 929 | 7 | 是（isFormEdit×23） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/LicenceTransferApply.vue` | 922 | 10 | 是（isFormEdit×20） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/SocialSecurityTransfer.vue` | 909 | 8 | 是（isFormEdit×19） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/BailPayApply.vue` | 907 | 7 | 是（isFormEdit×31） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/RegularWorkerApply.vue` | 906 | 7 | 是（isFormEdit×21） | 6 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/sell_manage/ProjectContractCachetApply.vue` | 883 | 7 | 是（isFormEdit×28） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/ProjectCachetApply.vue` | 879 | 6 | 是（isFormEdit×24） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/ResumptionFromLeave.vue` | 878 | 6 | 是（isFormEdit×18） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/HotelExpense.vue` | 867 | 8 | 是（isFormEdit×14） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue` | 867 | 8 | 是（isFormEdit×17） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/ExpenseApproval.vue` | 860 | 7 | 是（isFormEdit×21） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/PurchaseApply.vue` | 834 | 7 | 是（isFormEdit×15） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/FinMonthPlan.vue` | 826 | 7 | 是（isFormEdit×28） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/BoardExpense.vue` | 800 | 8 | 是（isFormEdit×13） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/UseCachetApply.vue` | 796 | 7 | 是（isFormEdit×14） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/ContractCachetApply.vue` | 789 | 7 | 是（isFormEdit×19） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/detection/detectionPurchase.vue` | 776 | 6 | 是（isFormEdit×10） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/AttendanceUnusual.vue` | 773 | 6 | 是（isFormEdit×14） | 6 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/ProjectSealUse.vue` | 765 | 7 | 是（isFormEdit×16） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/ProjectProgressRegistration.vue` | 759 | 6 | 是（isFormEdit×13） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/UseCarApply.vue` | 754 | 6 | 是（isFormEdit×23） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/LicenceBackApply.vue` | 752 | 8 | 是（isFormEdit×14） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/ConstructorExpense.vue` | 750 | 8 | 是（isFormEdit×8） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/OfficeToolApply.vue` | 730 | 7 | 是（isFormEdit×9） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/admin_office/StateOutApply.vue` | 710 | 6 | 是（isFormEdit×14） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/fin_reimbursement/InterTransferApply.vue` | 702 | 6 | 是（isFormEdit×17） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/ForeignBusiCancel.vue` | 664 | 7 | 是（isFormEdit×10） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/ForeignBusiCert.vue` | 664 | 7 | 是（isFormEdit×10） | 4 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/human_resource/WorkOvertime.vue` | 652 | 6 | 是（isFormEdit×13） | 3 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/project_manage/BailBackApply.vue` | 636 | 7 | 是（isFormEdit×14） | 0 | 浏览器打印(winprint) | 5 |
| `src/views/flow/form/contract_manage/ContractApproval.vue`（合同·暂缓） | 583 | 7 | 是（isFormEdit×10） | 0 | — | 4 |

**C 级（23 个，其中非合同 22 个）**

| 流程表单（旧文件） | 行数 | 子组件数 | 编辑/只读双模板(isFormEdit) | 接口调用数 | 特殊依赖 | 复杂度得分 |
|---|---|---|---|---|---|---|
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/ReimbursementItemsTable.vue` | 340 | 0 | 是（isFormEdit×18） | 0 | — | 2 |
| `src/views/flow/form/admin_office/LicenceInfoGrid.vue` | 294 | 0 | 否 | 1 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/PaymentInfoSection.vue` | 283 | 0 | 是（isFormEdit×12） | 0 | — | 1 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/InvoiceSelectModal.vue` | 206 | 0 | 否 | 0 | — | 0 |
| `src/views/flow/form/admin_office/LicenceApplyGrid.vue` | 201 | 0 | 否 | 1 | — | 0 |
| `src/views/flow/form/admin_office/LicenceListGrid.vue` | 164 | 0 | 否 | 1 | — | 0 |
| `src/views/flow/form/admin_office/LicenceTypeTree.vue` | 137 | 0 | 否 | 1 | — | 0 |
| `src/views/flow/form/admin_office/LicenceWfInfo.vue` | 134 | 0 | 否 | 1 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/PrintReimbursementDetail.vue` | 95 | 0 | 否 | 0 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/InvoiceVerificationTable.vue` | 86 | 0 | 否 | 0 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/InvoiceDetailModal.vue` | 84 | 0 | 否 | 0 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/WorkflowActionBar.vue` | 71 | 0 | 是（isFormEdit×3） | 0 | — | 1 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/ManualVerificationAlert.vue` | 40 | 0 | 否 | 0 | — | 0 |
| `src/views/flow/form/fin_reimbursement/reimburseApply/components/AttachmentSection.vue` | 36 | 0 | 是（isFormEdit×4） | 0 | — | 1 |
| `src/views/flow/form/publish_info/Announce.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/Cahier.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/Culture.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/Incom.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/News.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/Notice.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/ProcessExplain.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/publish_info/Rules.vue` | 31 | 1 | 否 | 0 | — | 0 |
| `src/views/flow/form/contract_generate/dynamicFormModules/LaborSubcontract-lwjjqd.vue`（合同·暂缓） | 0 | 0 | 否 | 0 | — | 0 |

### 7.4 页面类型判定规则（脚本启发式，边界项以模块开工时人工核对为准）

按优先级：① `fm_config` 目录→配置；② `views/flow/form/`→流程表单；③ 文件名含 `Detail/详情`→详情；④ 路径含 `stat/report/summary/统计/报表/分析`→报表；⑤ 路径含 `setting/config/template/scheme/menu/role/dict/tache/procmod/flowInfo/ruleGroup` 等→配置；⑥ 文件名含 `Index/List/Search/Manage/Maintain` 或含表格/分页特征且非编辑类→列表；⑦ 其余→其他。

## 8. 汇总统计与总纲数字核对

### 8.1 规模核对

| 指标 | 实测值 | 总纲第 3 节口径 | 核对结论 |
|---|---|---|---|
| 路由文件数 | 36 个 `.js`（另有 1 个 `AGENTS.md`，合计 37 个文件） | 37 个路由文件 | 基本一致：`.js` 路由文件实为 36 个，第 37 个是 AGENTS.md，总纲口径疑含该说明文件 |
| 路由记录总数 | 329 条（挂组件 293 条、重定向 31 条、纯占位 5 条） | 约 331 条 | 一致（差 2 条，在"约"的误差内） |
| `.vue` 文件总数（views 下） | 423 个 | 423 个 | 一致 |
| views 业务目录数 | 33 个 | 33 个 | 一致 |
| 被路由直接引用的页面 | 285 个 | — | — |
| 被其他页面引用的子组件 | 116 个 | — | — |
| 无路由孤立文件 | 22 个（已全部裁定废弃，D16） | Dashboard/Index20200331/test 不迁移 | 22 个孤立文件与 `/test` 开发测试路由均标废弃不迁移 |
| 流程表单（views/flow/form/，排除 fm_config） | 83 个（含合同 6 个，非合同 77 个） | 64 个硬编码表单 | **有出入**：实测 83 个。差异构成见下方说明 |
| 超 1000 行流程表单 | 18 个 | 18 个 | 一致 |
| ignoreAuthPage 白名单条目 | 46 条 | — | — |
| 合同子系统暂缓路由 | 7 条 | — | — |

页面类型分布（路由级页面，共 293 条）：

| 页面类型 | 路由数 |
|---|---|
| 列表 | 111 |
| 流程表单 | 66 |
| 其他 | 47 |
| 配置 | 37 |
| 报表 | 22 |
| 详情 | 9 |
| 重定向 | 1 |

组件库分布（路由级页面）：

| 组件库 | 路由数 |
|---|---|
| BootstrapVue | 207 |
| 无 | 30 |
| ElementUI | 30 |
| 混用 | 25 |
| — | 1 |

特殊依赖分布（路由级页面，可多选，故合计大于页面数）：

| 特殊依赖 | 路由数 | 备注 |
|---|---|---|
| 浏览器打印(winprint) | 59 | 旧代码现行打印通道（util.js winprint / doWinPrint） |
| 电子签章 | 10 |  |
| VForm | 7 |  |
| Quill | 6 |  |
| xlsx | 3 |  |
| ag-grid | 1 |  |

**路由计数口径说明**：329 条记录按"是否挂组件"划分——293 条挂组件（含根路由 `/`：它同时有 `redirect:'/dashboard'` 与 `component: Full`，本台账计挂组件；若按 redirect 优先计则为 32 条重定向、292 条挂组件，总数不变）、31 条纯重定向、5 条纯 `router-view` 占位（`/drp`、`/documentManage`、`/detectionServiceManagement`、`/test`、`/material`，其中 `/stat` 等兼具 redirect 与 render 占位）。error 模块通配路由 path 为 `*`（`src/router/error/index.js:4`）。"被路由直接引用的页面 285 个"指 `src/views/` 下的页面组件，不含布局容器 `src/containers/Full.vue`。

**关于"64 个流程表单"的出入说明**：实测 `views/flow/form/` 下（排除 fm_config）共 83 个 `.vue`，其中合同子系统 6 个、非合同 77 个。与总纲"64 个"的差异可能来自：总纲成文时点更早、或口径排除了合同类与部分新增表单。**以本次实测 83 个（非合同 77 个）为准**；"18 个超 1000 行"与实测 18 个一致。

### 8.2 其他总纲数字核对

| 总纲第 3 节表述 | 实测（基准 commit） | 结论 |
|---|---|---|
| `vue-datepicker-local` 97 个文件 | `grep -rl 'vue-datepicker-local' src/` = **118 个文件** | 有出入（增长），新前端统一 `el-date-picker` 替代的结论不变 |
| Lodop 打印"约 66 个流程表单文件引用"（`PrintCore.js`/`LodopFuncs.js`/`store/actions.js`） | 路由级页面直连 Lodop **0 个**；`src/task/PrintCore.js` 在 src 中**无任何引用**（死代码）；`LodopFuncs` 无 import 引用；实际打印走 `winprint.doWinPrint`（views 下 61 个文件、flow/form 下 58 个引用，59 个实际调用） | **与总纲表述有出入，如实记录**：现行打印通道是浏览器窗口打印（winprint），C-Lodop 封装是否保留由 Owner 结合专题 D 结论拍板 |
| 电子签章"约 33 个文件提及签章/印章" | 路由级页面检出 10 条（合同 3 + 人事入职/合同签署 2 + 签章管理模块 5）。检测口径已收紧：只认 `签章/电子签章/印章/用印/addSeal/\bEsign\b/esignService` 等签章专用词，**不认宽泛 `esign`（会误匹配 resignApply/design/differenceSign）与宽泛"盖章"（会误匹配正文说明文案）** | 量级与总纲"约 33 个文件"的文件级口径不可直接相比；以收紧后的路由级 10 条为准 |
| Quill 6 页 | 路由级页面 6 条（WorkTravelApply、RedHeadFile、NewsContent 等） | 一致 |
| ag-grid 1 页 | 路由级页面 1 条 | 一致 |
| GoJS 流程图 | 路由级页面 0 条；实际在 `views/flow/base/`（WfInstShow/WfModShow 等子组件）与 `static/js/workflow/go.js` | 一致（流程图查看是流程表单内嵌子组件能力，不占独立路由） |
| VForm 动态表单 | 路由级页面 7 条，均为绩效 V1/V2 页面（V1：Report/FormDesigner/FormRender/EmployeeAssessmentResult；V2：SelfForm/EvaluatorScore）。检测口径已收紧：只认 `v-form-render/v-form-designer/vFormDesigner/formJson/\bVForm\b` 等组件层特征，**不认 `formBuilder`**（`performanceApi.formBuilder` 是普通 API 对象名，非动态表单） | 一致（总纲另述 `lib/vform/VFormDesigner.umd.js`） |

### 8.3 打印通道事实（供阶段 0 打印定型参考）

旧代码实际存在**三条**打印通道，新前端封装需一并评估（专题 D 的深入分析另出文档）：

1. **winprint（主流）**：`views/flow/form/**` 中 58 个文件引用 `@/common/js/utils/winprint`，调 `winprint.doWinPrint(beforefn, afterfn)`（样例：`HolidayApply.vue:191,1363-1380`）；views 下共 61 个文件引用、59 个实际调用 `doWinPrint`。
2. **原生 `window.print()` + `@media print` CSS**：如 `ReimburseApply.vue:1796-1797`（`onFormPrint() { window.print() }`），打印样式放在非 scoped 块以穿透子组件（`:2084-2097`）。
3. **Lodop（未投入使用）**：`src/common/js/lodop/LodopFuncs.js`（未被 import）、`src/task/PrintCore.js`（无任何引用）、`src/store/actions.js:9,14`（仅注释）。基准 commit 上 Lodop 通道无实际调用方；总纲"约 66 个流程表单文件引用 Lodop"的表述与现状不符，C-Lodop 封装是否保留由 Owner 结合专题 D 结论拍板。

## 9. 阶段 2 试点候选推荐（总纲 D11：请假已定，本推荐不重复）

总纲阶段 2 试点③之外，试点②为"1 个超 1000 行的复杂流程表单（参考或选用报销/高频大表单）"。推荐：

| 候选 | 旧文件 | wc -l 实测行数 | A 级得分 | 子组件 | 打印/签章/附件 | 推荐顺位 |
|---|---|---|---|---|---|---|
| 报销流程 ReimburseApply | `src/views/flow/form/fin_reimbursement/ReimburseApply.vue` | 2103 | 6 | 15（`@/components/Business/BuildModal` 1 个 + `flow/base` 5 个 + `reimburseApply/components/` 目录 9 个） | 附件上传（`AttachmentSection.vue`）、发票明细与核验模态；打印为 `window.print()` + `@media print` CSS（`ReimburseApply.vue:1796-1797,2084-2097`） | **①（首推）** |
| 员工入职流程 StaffEntryApply | `src/views/flow/form/human_resource/StaffEntryApply.vue` | 1414 | 7 | 9 | 浏览器打印（winprint）、**电子签章**（`addSeal` 选择用印 / 需要盖章开关，`:316-322`） | **②（次推）** |

> 注：全站行数最大的两个流程表单 `LaborSubcontract.vue`（3043 行）与 `ContractCachetApplyNew.vue`（1728 行）均属合同管理子系统（暂缓），按总纲 D9 不进入试点候选。

**推荐理由**：

1. **ReimburseApply（报销流程，首推）**：
   - **使用频度**：总纲 5.3 明确"覆盖报销、绩效等月度流程"，阶段 2 试点②直接点名"选用报销/高频大表单"；报销是全员月度高频流程（精确使用频度需后端流水统计，超出本次只读扫描范围，未伪造数据）。
   - **复杂度**：2103 行为**全站非暂缓流程表单之首**（wc -l 实测；更大的两个表单均属合同子系统暂缓），A 级得分 6；15 个 import 子组件（`@/components/Business/BuildModal` 1 个 + `flow/base` 5 个 + `reimburseApply/components/` 目录 9 个，总纲第 3 节认证的"组件化拆分参考范本"），含发票明细模态、核验表格、手动核验告警、支付信息、打印详情等完整子组件分层。
   - **框架覆盖价值**：同时覆盖明细表格动态增删、模态选单、附件上传、审批动作栏——对 `src/flow/` 公共框架的覆盖面最广；且拆分会反推框架的插槽设计。
   - **打印/签章/附件**：附件上传（`AttachmentSection.vue`，文件 input 与 `event.target.value` 重置逻辑）；打印为 `window.print()` + `@media print` CSS（`ReimburseApply.vue:1796-1797`，打印样式含非 scoped 块以穿透子组件，`:2084-2097`）——这是旧代码第三种打印通道（与 winprint、Lodop 并列），新前端打印封装需同时兼容；无电子签章。
2. **StaffEntryApply（员工入职流程，次推）**：
   - **使用频度**：人事核心流程（总纲阶段 3 第一批"人事"类高频流程）；入职涉及附件用印审批，是电子签章的高频落点。
   - **复杂度**：1414 行，A 级得分 7，9 个子组件。
   - **框架覆盖价值**：**覆盖电子签章**——表单内含"选择用印 / 需要盖章"开关（`addSeal(attach)`、`toggleSignStatus`，`StaffEntryApply.vue:316-322`），签章完成后端硬编码跳回 `/#/index/mfindex`（`EsignServiceImpl.java:386`），是阶段 2 验证"签章回调路由兼容 + 附件用印状态"的代表场景；与 ReimburseApply 的能力维度互补（签章 vs 附件/发票明细）。
   - 备选说明：`ResignApply`（1700 行，非暂缓行数第 2，接口调用 13 为全场最高，但**无签章**，能力维度与 ReimburseApply 重复度较高）；`StaffContractSignApply`（995 行，同样含签章）可作签章场景的第二备选；`BidResult`（1391 行，xlsx 导出）可覆盖 Excel 导出场景。若 Owner 更重视行数规模或导出能力可调整次推。

> 三个试点（HolidayApply + 上述① + 1 个标准列表模块）覆盖后，`src/flow/` 框架的编辑/只读双模板、明细表格、模态、附件、打印、签章回调均可定型，再进入阶段 3 批量迁移。

---

## 10. 阶段 3 收官状态汇总（2026-11-17，主控核验）

经 `T-0055`（隔离验收栈与代理基线）、`T-0056`（全仓 313 条在用路由 + 10 张表单写库闭环共 21 个 spec / 347 条真机 Playwright E2E 巡检）及并行消缺三卡 `T-0057`（`be710cb`）、`T-0058`（`edfabff`）、`T-0059`（`1305355`）全部合入 `main`，全仓 `tests/e2e/` 中 `test.fail` 已知缺陷标注已 **100% 清零（18 → 0）**，`pnpm verify` 六段门禁全绿。全量 329 条路由最终台账分布如下：

| 状态 | 路由条数 | 说明 |
|---|---|---|
| **已验收** | **313** | 阶段 1～3 全部在用业务路由（100% 完成迁移、独立代码审查与 `14930` 真机 E2E 覆盖） |
| **暂缓** | **11** | 合同管理子系统相关路由（按总纲 `D9` 本项目暂缓） |
| **废弃** | **5** | 开发演示页 `/test` 等历史废弃路由（另有 22 个无路由孤立文件按 `D10`/`D16` 裁定废弃） |
| **未开始 / 开发中 / 待验收** | **0** | 全部清零，正式进入阶段 4（增量对齐、`/next/` 灰度构建演练与上线收口） |

---

## 11. 阶段 4（增量对齐与收口）收官状态汇总（2026-11-17，主控核验）

经阶段 4 收官双卡 `T-0060`（`7313131`）与 `T-0061`（`1886316`）通过独立代码审查并 `squash` 合入 `main`，阶段 4 全部完成标准已达成：

1. **旧前端增量变更追踪 100% 清零（`T-0060`，详表见 `docs/archive/checklists/stage4-incremental-sync.md`）**：
   - 对全仓 **313 条已验收路由**（`87d191f7` 基准 186 条 + `76d34685` 基准 127 条）相对旧前端最新 `master` `HEAD`（`76d3468578c79a71bf2c14c58f364049fc76109a`）执行只读脚本级 `git diff` 审计；
   - 唯一存在增量变更的 `/flow/holiday`（`HolidayApply.vue`，PR #137 `f0c619f` 冬令时下午作息 `13:00–17:00`、`LUNCH_BREAK_HOURS = 1`）已在 `src/modules/flow/holiday/composables/useHolidayCalc.ts` 精准同步，并新增 `holiday-winter-schedule.spec.ts` 18 条单测镜像旧仓；其余 **312 条路由 0 差异**。
2. **流程表单真实 `?wfId=` 落库读回深度回归与新前端回写缺陷修复（`T-0060`）**：
   - `tests/e2e/helpers/flowClosure.ts` 升级为经 `GET /oa/wf/listCateWf?wfFlag=0` 动态解析真实 `wfId` 发起，7 张代表性流程表单（`/flow/stateOutApply`、`/flow/financialInvitationApply`、`/flow/news`、`/flow/unusual`、`/flow/bidproject`、`/flow/finexpense`、`/flow/ConstructorLicenceExpense`）跑穿「填写 → 保存/提交真实落库 → 整页刷新重开 `?wfInstId=` 详情页逐字段读回校验 → 撤销清理」全闭环；
   - 修复真机闭环新暴露的财务费用类 8 张表单保存响应裸 `wfInstId`（`Result.success(Long)`）未回写导致保存后直接撤销报错问题（新增 `readSavedWfInstId` 并在 `useFinExpenseBase.handleSave` 统一回写）。
3. **`/next/` 同域灰度生产构建演练与全量终极回归全绿（`T-0061`，详表见 `docs/archive/checklists/stage4-gray-and-regression.md`）**：
   - `pnpm build:gray`（`vue-tsc -b && vite build --base=/next/`）产出 805 个文件（7.73 MB），经 `scripts/preview-gray-next.mjs` 与 `tests/e2e/stage4-gray-subpath.spec.ts` 双模态验证 `/next/` 静态资源零 404、`D8` 同域 `_SW_PRODUCTION_*` 信封兼容、`D15` 登出仅清自身前缀、Nginx 反代与一键回退配置就绪；
   - 全仓 `pnpm verify` 六段机器门禁 100% exit 0（Vitest **264 文件 / 5105 条单测全绿**）；
   - 全仓真机 Playwright E2E **22 个 spec / 349 条用例 100% passed（0 failed / 0 skipped / 0 flaky / 0 `test.fail`）**，离线模式 `E2E_FORCE_OFFLINE=1` 安全退出码 0。

---

## 12. 灰度验收增量修订（D27，2026-11-30 ～ 2026-12-01）

依据 Owner 现场验收裁定 `D27`（修订 `D9`），原暂缓清单中解禁的 **3 条完整在用合同审批流程表单**已全部通过独立审查并合入 `main`（`/flow/contractcachetapplynew`、`/flow/AlterationOfContract` 随 `T-0099` `81aaf25`；`/flow/LaborSubcontract` 随 `T-0100` `529f223`），保留未完工空壳与外部子系统原型共 8 条路由继续暂缓。全量 329 条路由当前台账分布更新如下：

| 状态 | 路由条数 | 说明 |
|---|---|---|
| **已验收** | **313** | 阶段 1～4 全部在用业务路由（含原 77 张流程表单） |
| **待验收** | **3** | `D27` 解禁迁入的全部 3 条在用合同流程（`T-0099` `81aaf25`×2 + `T-0100` `529f223`×1，全站已实现流程表单增至 **80 张**，待 Owner 真机验收） |
| **未开始 / 开发中** | **0** | 全部清零 |
| **暂缓** | **8** | 未完工旧原型与外部合同子系统相关路由（`/flow/ProjectMaterialPurchaseContractApply`、`/flow/ContractApproval`、`/contractManageRouter/*`×2、`/documentManage/*`×4） |
| **废弃** | **5** | 开发演示页 `/test` 等历史废弃路由（另有 22 个无路由孤立文件按 `D10`/`D16` 裁定废弃） |

---

*本台账由只读脚本全量生成（路由解析、行数、依赖特征、孤立判定、分级打分均非人工估算）；生成后仅补充说明性文字与人工抽验记录。旧前端/后端/控制仓库未做任何修改。*
