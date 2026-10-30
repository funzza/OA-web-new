# 旧系统问题登记表（legacy-issues）

> **用途**：登记在重写过程中于旧前端 / 旧后端只读源码中发现的疑似 bug、死代码、
> 未注册组件、硬编码地址、参数传错等问题。本表**只登记、不擅改**：是否修复、
> 保持原样还是另开维护任务，一律由 **Owner 裁定**，任何 Agent 不得在迁移中
> 悄悄改动旧代码行为。
>
> **编号规则**：`LI-001` 起顺序编号，只用一次，不回收、不复用。
>
> **填写要求**：
> - `旧文件:行` 必须给出可核对的只读源码位置（如
>   `D:\hf-project\oa\frontend/src/views/flow/.../Xxx.vue:123`）。
> - `建议` 由发现问题的 Agent 给出，供 Owner 裁定参考。
> - `Owner 裁定` / `状态` 两列在 Owner 拍板前保持空 / `待裁定`。
>
> 本表已由阶段 0 专题 B（后端接口与类型生成）登记首批 5 条（LI-001 ~ LI-005，
> 2026-10-28）；由阶段 0 专题 D2（全局机制与专项页面）登记第二批 22 条
> （LI-006 ~ LI-027，2026-10-28，完整调查报告见
> `D:\hf-project\oa-worktrees\oa-web-phase0-poc\globals\REPORT.md`）；
> 由阶段 0 专题 C1（流程表单公共框架与流程图）登记第三批 4 条
> （LI-028 ~ LI-031，2026-10-28，完整调查报告见
> `D:\hf-project\oa\oa-web\docs\phase0-flow-and-vform.md`）；
> 由阶段 0 专题 D1（打印与富文本）登记第四批 8 条
> （LI-032 ~ LI-039，2026-10-28，完整调查报告见
> `D:\hf-project\oa\oa-web\docs\phase0-print-and-globals.md`）；
> 由阶段 0 汇总（主控，本文档最后一次更新）登记第五批 9 条
> （LI-040 ~ LI-048，2026-10-28）：LI-040 ~ LI-044 来自专题 A（台账）的
> legacySuspects 清单，LI-045 ~ LI-048 来自专题 C2（动态表单）报告的 4 条
> 候选（报告内编号 LI-C2-01 ~ LI-C2-04，该专题未越界写入本文档，由本次
> 汇总统一分配编号）。**本批 9 条均已按只读源码逐条复核文件:行**
> （2026-10-28，在 `D:\hf-project\oa\frontend` 内只读执行，未做任何修改）；
> 任务书清单中与既有条目重复的 3 条未新增编号，去重结果与核实差异见文末
> 「阶段 0 汇总去重与核实说明」。
>
> 后续各阶段迁移过程中的发现按编号规则继续追加。
>
> **编号冲突预防**：各专题登记前先核对本表最大编号，顺序追加、只用一次。

| 编号 | 发现日期 | 模块 | 旧文件:行 | 现象 | 影响 | 建议 | Owner 裁定 | 状态 |
|---|---|---|---|---|---|---|---|---|
| LI-001 | 2026-10-28 | 旧前端-请求 | `D:\hf-project\oa\frontend\src\common\js\http\axios.js:15`（后端对应 `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\sys\oauth2\OAuth2Filter.java:128-138`） | 旧 axios 请求拦截器发送 `Authorization: token <token>`，但后端 `getRequestToken` 只读 `token` 请求头（缺失再读 `token` 查询参数），从不解析 Authorization 头；实际生效的是 `httpAdapter.js:25/34/64` 的 `headers.token` | 双轨令牌头并存，新前端若仿照 axios.js 用 Authorization 会全线 401（code=1） | 新前端统一只发 `token` 头；旧前端维持现状 | 新仓统一只发 `token` 头（D6.6/D17） | 已裁定 |
| LI-002 | 2026-10-28 | 后端-Swagger | `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\SwaggerDocConfig.java:40-47` | Docket 声明全局头参数 `ticket`，但全后端无任何代码读取 ticket；旧前端实际发送的也是 `token` 头 | 文档与真实鉴权机制不一致，误导接口消费方 | 后端维护任务中改为 `token` 或删除 | 登记为后端维护事项，新仓不依赖（D17） | 已裁定 |
| LI-003 | 2026-10-28 | 后端-文件下载 | `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\sys\controller\FileController.java:226-260` | `/download` 方法体内保留大量被注释的"禁止直接下载文件、改用文件预览"提示逻辑，实际行为与注释意图可能已不一致 | 迁移下载/预览功能时行为预期不确定 | 迁移前联调确认实际行为 | 前端保持现有接口调用协议，不改后端（D17） | 已裁定 |
| LI-004 | 2026-10-28 | 后端-Excel 导出 | `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\common\excel\export\ExcelExportUtil.java:76` 与 `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\common\utils\ExcelExportHelper.java:1255` | 两套导出工具类并存：EasyExcel 写 `.xlsx` 且文件名用 `filename*=utf-8''`；老 POI 写 `.xls` 且文件名用 gb2312+iso8859-1 | 前端 blob 下载解析文件名需同时兼容两套编码，漏一套即乱码 | 新前端 `downloadFile` 两种格式都解析；后端可择机统一 | 新仓 `download.ts` 同时兼容双编码解析（D17） | 已裁定 |
| LI-005 | 2026-10-28 | 后端-依赖 | `D:\hf-project\oa\backend\pom.xml:35`（swagger.version=2.9.2） | springfox 2.9.2 已 EoL；Spring Boot 升到 2.6+ 会因 PathPatternParser 默认变更导致文档端点失效（当前 Boot 2.4.2 暂兼容） | 后端未来升级 Boot 时 `/v2/api-docs` 会挂 | 后端升级 Boot 时同步换 springdoc；前端类型生成不依赖该端点 | 新仓类型手工补齐为主，后端升级另立维护（D6.6/D17） | 已裁定 |
| LI-006 | 2026-10-28 | 旧前端-水印 | `D:\hf-project\oa\frontend\src\main.js:41-45`、`src\common\js\utils\waterMark.js:72-82` | `router.afterEach` 每次跳转都新建 `setInterval(500)` 且永不清理（注释却写"只允许调用一次"），并整体覆写 `window.onresize` | 长时间使用 interval 累积；旧闭包用旧时间戳字符串重画水印，水印文字混乱 | 新前端水印单例幂等 + 销毁即清 + `addEventListener('resize')`（不复刻） | 新仓修复：单例幂等 + 销毁清理（D17） | 已裁定 |
| LI-007 | 2026-10-28 | 旧前端-水印 | `D:\hf-project\oa\frontend\src\common\js\utils\waterMark.js:42-43` | 水印 div `zIndex='1'`（`zIndex:'100000'` 被注释掉） | 水印基本被业务内容盖住，防泄露目的落空 | 新前端 z-index 走设计令牌并 `pointer-events:none` | 新仓修复：走设计令牌层级（D17） | 已裁定 |
| LI-008 | 2026-10-28 | 旧前端-水印 | `D:\hf-project\oa\frontend\src\main.js:41-45` + `src\common\js\utils\storage.js`（local.get） | `userInfo` 为 null 的匿名页（`/#/notLoginOnlineFilePreview/index`、`/auth/noauth`、`/auth/forget` 等非 login 页）`.userName` 直接抛 TypeError；`vue-router@3.0.1` 的 `History.updateRoute`（`node_modules/vue-router/dist/vue-router.esm.js:1995-2000`）调 afterHooks 无 try/catch | 未捕获异常（控制台报错），该次水印不生效 | 新前端水印仅在已登录区域挂载，匿名页不挂 | 新仓修复：仅已登录外壳挂载水印（D17） | 已裁定 |
| LI-009 | 2026-10-28 | 旧前端-storage | `D:\hf-project\oa\frontend\src\common\js\utils\storage.js`（local.removeAll）；调用点 `src\store\modules\frame\auth\index.js:104` | 登出时 `removeAll()` 直接 `window.localStorage.clear()`，清空**整个域**的所有键（不只 `_SW_` 前缀） | 同域灰度部署时，新旧前端任一登出都会清掉对方登录态 | 新前端登出只清 `_SW_<ENV>_` 本前缀（小样已提供 `clearOwnPrefix()`） | 新仓修复：仅清本前缀 `clearOwnPrefix`（D15） | 已裁定 |
| LI-010 | 2026-10-28 | 旧前端-storage | `D:\hf-project\oa\frontend\src\common\js\utils\storage.js`（cookies.has / cookies.remove） | `has()` 用**未加前缀**的键匹配 `document.cookie`，而 set/get/remove 都加前缀，导致 `has` 恒 false → `remove` 永不执行 | cookies API 整体失效（实测全仓 0 处外部调用，暂无实际影响） | 新前端不迁移 cookies API | 新仓剔除：不迁移死代码 cookies API（D17） | 已裁定 |
| LI-011 | 2026-10-28 | 旧前端-路由 | `D:\hf-project\oa\frontend\src\router\signatureManagement\index.js:8` | 路由 redirect 到 `/signatureManagement/index`，但 children 只有 SignRecord/SignSetting/SealSetting/EntitySetting/SignFlowManage，无 `index` 子路由 | 从菜单或 URL 进入 `/signatureManagement` 直接落 404 | 新前端修正 redirect 目标 | 新仓修复：修正为有效默认子路由（D17） | 已裁定 |
| LI-012 | 2026-10-28 | 旧前端-路由 | `D:\hf-project\oa\frontend\src\router\error\index.js:1-9` | 错误路由只注册 404（`*` → Page404），`Page500` 导入后未进 routes | 500 页不可达 | 新前端可补 500 页或明确不做 | `Page500.vue` 标废弃不迁（D16/D17） | 已裁定 |
| LI-013 | 2026-10-28 | 旧前端-免登预览 | `D:\hf-project\oa\frontend\src\views\notLoginOnlineFilePreview\Index.vue:153-155,186-194,121` | `authorized===3`（已取消）是空分支无任何提示；`Time()` 的 1 秒倒计时 interval 永不清理；`seconds` 初值 1000 又在 `requestFileAccess` 里被改成 300 | 用户面对无响应页面；UI 倒计时与后端 15 秒取消规则（`SmsScheduled.java:541-597`）不符 | 新前端：interval 随组件销毁清理、status=3 给明确提示、倒计时与后端规则对齐 | 新仓修复：清理定时器并补 `status=3` 提示（D15/D17） | 已裁定 |
| LI-014 | 2026-10-28 | 旧前端-绩效 | `D:\hf-project\oa\frontend\src\views\performance\resultManagement\Summary.vue:143-150` | 薪酬 3 列仅按 `userInfo.roleId ∈ {'1','2}` 前端隐藏，薪酬数据仍随 `/performance/result/getSummaryByOrg` 返回浏览器（代码自带 SECURITY WARNING 注释） | DevTools 改 localStorage 的 `userInfo.roleId` 即可查看薪酬 | 新前端保持前端隐藏；后端字段级权限缺口另登记维护任务 | 新仓保持前端列显隐逻辑；后端权限另立维护（D17） | 已裁定 |
| LI-015 | 2026-10-28 | 旧前端-导出 | `D:\hf-project\oa\frontend\src\views\performance\resultManagement\Summary.vue:200-201`、`src\common\js\utils\util.js:468,519` | 导出/预览 URL 把 token 放在 query（`?token=`） | token 进浏览器历史与服务端访问日志 | 新前端统一走 axios header（需后端确认两种方式都收） | 优先走 axios blob + `token` 头，不兼容端点保底 query（D17） | 已裁定 |
| LI-016 | 2026-10-28 | 后端-免登预览 | `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\sys\controller\OnlinePreviewController.java:118` | 免登预览页 `baseUrl` 硬编码 `https://oa.jxhflq.com:4890/oa/` | 环境变更即失效；与新前端 `/next/` 子路径部署不兼容 | 后端改为配置项；新前端部署前联调确认 | 新仓免登页仅做下载（D15）；后端硬编码登记独立维护（D17） | 已裁定 |
| LI-017 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\task\Job.js` | `startJobEveryDay/startJobEveryTimegap/doJobBytimegap/date_util` 全仓 0 处 import（脚本实测） | 与总纲「定时任务 TASK_TIMER_SWITCH、src/task/Job.js」表述不符；真实轮询在 `src/App.vue:60-110` | 新前端不迁移 Job.js，轮询用 composable 重写 | 新仓剔除 `Job.js`，消息轮询用 composable 重写（D17） | 已裁定 |
| LI-018 | 2026-10-28 | 旧前端-死依赖 | `D:\hf-project\oa\frontend\package.json:68-69`（xlsx@0.18.5、xlsx-style@0.8.13） | 全仓 0 处 `import/require('xlsx')`（脚本实测）；Excel 导入 3 个端点全部上传后端解析，导出全部 `window.open` 后端地址 | 死依赖 + xlsx@0.18.5 有已知安全公告且已停止维护 | 新前端不引入任何客户端 xlsx 库（申请修正总纲第 4 节 SheetJS 表述） | 新仓不引入 `xlsx` / SheetJS，已更新总纲 v2.1（D6.6/D17） | 已裁定 |
| LI-019 | 2026-10-28 | 旧前端-死依赖 | `D:\hf-project\oa\frontend\package.json:24-25`（ag-grid@18.1.2、ag-grid-vue3@31.3.2） | 唯一使用页 `views/performance/resultManagement/Summary.vue` 用的是 devDependencies 的 `ag-grid-vue@17.1.0` + `ag-grid-community@19.1.4`；dependencies 里两个包 0 引用 | 死依赖、Vue2/Vue3 实验包残留 | 新前端用 `el-table` 替代唯一 ag-grid 页，不引入 ag-grid | 新仓不引入 `ag-grid`，统一用 `el-table`（D6.6/D17） | 已裁定 |
| LI-020 | 2026-10-28 | 旧前端-死开关 | `D:\hf-project\oa\frontend\src\Constant.js:13,14,16`（PRINTING_DEBUG_LOG/PRINT_DEBUG_URL/GLOBAL_LOADING_SWITCH） | 三个开关声明后从未被引用（各仅定义处 1 次命中） | 配置项误导 | 新前端环境变量按需定义，不保留死开关 | 新仓剔除死开关（D17） | 已裁定 |
| LI-021 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\_nav.js`（仅 `src/containers/Full.vue:19,53` 绑定后未使用、废弃页 `src/views/Dashboard.vue:61` 引用）；`src/router/index.js:9`（Dashboard 导入未进 routes）；`src/views/auth/Login-frame.vue`；`src/views/management/test.vue`；`src/views/test/*` | 静态菜单/演示页/开发测试页均为无路由或未使用残留 | 与总纲 D10「无路由孤立废弃不迁移」一致，需在台账标注 | 新前端不迁移；台账标「废弃」 | 新仓剔除，台账全部标「废弃」（D10/D16） | 已裁定 |
| LI-022 | 2026-10-28 | 旧前端-电子签 | `D:\hf-project\oa\frontend\src\views\flow\form\contract_manage\ContractCachetApplyNew.vue:1321-1323`（`sealPositioning()` 无调用方）；后端 `EsignServiceImpl.java:454,460`、`BackupServiceImpl.java:1638-1641`（`setSealPositionUrl` 均被注释丢弃） | 拖章定位功能实际已下线：后端算出 `sealPositionUrl` 后丢弃，前端打开方法成死代码 | 迁移签章模块时不要按"有拖章定位"设计 | 新前端不实现拖章定位；如需恢复需前后端同步改造 | 新仓不实现已下线的拖章定位死代码（D17） | 已裁定 |
| LI-023 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\views\performance\resultManagement\Summary.vue:70-112`（10 个未使用 props）；`src\views\crm\staff\RosterManage.vue:370`（`var token` 未使用）；`src/components/Base/Loading/index.js:7`（全局注册 `loading-box` 无人使用） | 复制残留/未使用变量/死注册 | 噪音代码 | 新前端不迁移 | 新仓剔除冗余死代码（D17） | 已裁定 |
| LI-024 | 2026-10-28 | 旧前端-未注册组件 | `src/views/crm/staff/StaffEdit.vue`、`src/views/management/Index.vue`、`src/views/management/test.vue`、`src/views/managementinfo/index.vue`、`src/views/project/manageSubItem/BasicInfo.vue`、`src/views/project/ProjectDetail.vue`、`src/views/stat/constructorLicenceCost/index.vue`、`src/views/stat/PerformanceOfContract/Index.vue`、`src/views/system/calendar/SysCalendar.vue`、`src/views/vacation/LeaveRecord.vue`（均在 `D:\hf-project\oa\frontend\` 下） | 10 个文件模板使用 `<vue-datepicker-local>`，但 script 段 0 次 import/注册，全仓唯一 `Vue.component()` 是 `loading-box` → 未知自定义元素，日期选择器实际不渲染、`v-model` 无效 | 这 10 个页面的日期筛选/日期输入本来就是坏的（118 个使用该组件的文件中之 10 个） | 新前端按正常 `el-date-picker` 实现（不复刻 bug）；如需先修旧前端请另开任务 | 新仓修复：除废弃页 `test.vue` 外均用 `el-date-picker` 正常实现（D17） | 已裁定 |
| LI-025 | 2026-10-28 | 后端-电子签 | `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\esign\service\impl\EsignServiceImpl.java:386` | 电子签回调 `redirectUrl` 硬编码 `https://oa.jxhflq.com:8888/#/index/mfindex`，端口 8888 与实际部署 4890（`application.yml:9`、旧前端 `config/prod.env.js`）不一致 | 签署完成回跳可能落到错误端口/404 | 新前端必须保留 `#/index/mfindex` 路由承接回调；后端端口修正另开维护任务 | 新仓保留 `#/index/mfindex` 路由兼容；后端端口登记独立维护（D15/D17） | 已裁定 |
| LI-026 | 2026-10-28 | 旧前端-硬编码 | `D:\hf-project\oa\frontend\src\Constant.js:10,22-32` + `config/prod.env.js` | `HOST_IP` 写死域名，`resovleHostIp()` 开发态取 HOST_IP、生产态回退 `window.location.origin` | 多环境部署需改代码；旧前端 dev.env 包会用 `_SW_DEVELOPMENT_` 前缀，与生产 `_SW_PRODUCTION_` 登录态不互通 | 新前端统一走环境变量 + Vite 代理，前缀固定 `_SW_PRODUCTION_` | 新仓走环境变量 + Vite 代理，存储前缀支持环境变量配置并默认对齐（D17） | 已裁定 |
| LI-027 | 2026-10-28 | 旧前端-硬编码 | `D:\hf-project\oa\frontend\src\views\notLoginOnlineFilePreview\Index.vue:173,178` | 免登预览/下载地址在页面里直拼 `Constant.apiBaseUrl + '/authorizedFilePreview'`、`'/authorizedFileDownload'` | 路径散落页面，无法统一治理 | 新前端由 api 层统一构造（路径参数保持与旧一致） | 新仓收口到 `src/api/` 统一构造（D17） | 已裁定 |
| LI-028 | 2026-10-28 | 旧前端-流程状态常量矛盾 | `D:\hf-project\oa\frontend\static\js\workflow\flow-desinger.js:20-26` vs `static\js\workflow\flow-instshow.js:856-878`（旁证 `src\views\flow\base\show\WfInstShow.vue:33` mock 与 `:153-171` 日志判断） | `WfConstants.ACT_STATE_*` 命名与实际渲染注释 4 项互相矛盾：命名 1 就绪/渲染 1 已过、命名 2 运行/渲染 2 正处理、命名 4 完成/渲染 4 取消、命名 7 活动取消/渲染 7 补偿等待；`WfInstShow.vue` 日志拦截按命名取值但语义与渲染注释一致 | 两套语义并存，按名字理解代码会误判节点状态；新前端若照抄命名会渲染错颜色 | 新前端按"渲染注释"语义实现（已在小样 convert.ts 落地并配单测）；是否修旧前端常量注释由 Owner 定 | 新仓按真实渲染注释语义实现并配单测（D6.2/D17） | 已裁定 |
| LI-029 | 2026-10-28 | 旧前端-流程设计器功能缺口 | `D:\hf-project\oa\frontend\src\views\flow\base\draw\WfDraw.vue:282-284` | 设计器对连线双击/右键只弹 `layer.msg('暂不支持连线条件编辑')`，连线条件/监听器配置未实现（非报错，是功能缺失） | 新设计器若"顺手补齐"属超出旧能力的范围蔓延；不补则与旧行为一致 | 新设计器默认只做等价能力（节点+连线+tacheId 绑定+checkData 校验）；是否新增条件编辑由 Owner 拍板 | 保持与旧设计器等价能力，不做连线条件（D6.3） | 已裁定 |
| LI-030 | 2026-10-28 | 旧前端-大规模复制粘贴 | `D:\hf-project\oa\frontend\src\views\flow\form\` 下 60 个表单（如 `human_resource\HolidayApply.vue:354-386`、`admin_office\CarSpotting.vue:481-502`，两者 isFormEdit 一字不差） | isH/isFormEdit/isOprate/isRecall/isCancel 等按钮显隐 computed 在 60 个表单逐字复制，无 mixin/基类（全仓无 mixins 目录） | 规则任何调整需改 60 处，漏改即状态机不一致 | 新前端由 `src/flow/` 框架统一实现（useFlowState 纯函数+单测），旧前端不擅动 | 新仓收口到 `src/flow/` `useFlowState` 统一实现（D15/D17） | 已裁定 |
| LI-031 | 2026-10-28 | 旧前端-商业库依赖/冗余 | `D:\hf-project\oa\frontend\static\js\workflow\go.js`（1460KB，GoJS 为 Northwoods 商业软件）；`static\js\workflow\flow-instshow.js:776-784`（自绘 SVG） | 审批页实例流程图实际由 flow-instshow.js 自绘 SVG 完成，GoJS Diagram 仅服务模板图查看（WfModShow.vue:159）与设计器（WfDraw.vue:217）；GoJS 授权购买状态无法从代码判断 | 商业软件随包分发、授权不明，存在合规风险；1.46MB 中相当部分对实例图冗余 | 新前端用 @logicflow/core@2.2.5（Apache-2.0，412KB）替代；旧前端维持现状，是否购买/移除 GoJS 授权由 Owner 定 | 新仓统一换用 `@logicflow/core@2.2.5`，彻底弃用 GoJS（D6.2/D6.3） | 已裁定 |
| LI-032 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\common\js\lodop\LodopFuncs.js`、`src\task\PrintCore.js`（全仓库 0 处 import，含 static/；实测需 grep -a，该文件为 ISO-8859 编码） | Lodop/C-Lodop 封装无任何导入者，已成死代码；总纲第 3 节“约 66 个流程表单引用 LODOP”与事实不符（实际 61 个 .vue 走 winprint.doWinPrint → window.print()） | 迁移前需确认生产实际打印方式；照总纲迁移可能迁移生产已不用的能力 | 新前端保留“C-Lodop 封装 + 浏览器打印兜底”双轨（小样 lodop.ts 为草案）；PrintCore 收据打印是否保留由 Owner 定 | 新仓走框架 `window.print()` 为主 + 轻量 C-Lodop 可选探测，不迁 `PrintCore.js`（D6.5/D14） | 已裁定 |
| LI-033 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\store\actions.js:10-17`（doSaveHostIp/doSaveHostName） | 两个 action 仅有注释提到 LODOP，无打印逻辑且无任何调用者 | 死代码 | 新前端不迁移 | 新仓剔除死代码（D17） | 已裁定 |
| LI-034 | 2026-10-28 | 旧前端-疑似 bug | `D:\hf-project\oa\frontend\src\views\flow\form\publish_info\RedHeadFile.vue:185`、`src\views\info\update\Index.vue:90` vs `src\components\Base\Quilleditor\Quilleditor.vue:195-198` | 页面给 qeditor 传 :readonly，但 Quilleditor 只声明 disabled prop；未声明 prop 会落成 HTML 属性，只读态实际仍可编辑 | 只读页面可被误编辑 | 新前端只读展示统一走“纯展示 + quill 兼容 CSS”（不复刻）；是否修旧前端由 Owner 定 | 新仓修复：只读态走纯 HTML 展示 + Quill 兼容 CSS（D6.1/D17） | 已裁定 |
| LI-035 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\common\js\utils\winprint.js:7-22`（presetFrameHidden/doSetFrameDefault） | 两个函数已被注释废弃（winprint.js:27,44 注明改用 @media print）但函数体保留 | 死代码 | 新前端不迁移 | 新仓剔除死代码（D17） | 已裁定 |
| LI-036 | 2026-10-28 | 旧前端-死代码 | `D:\hf-project\oa\frontend\src\common\js\lodop\LodopFuncs.js:5-42`（needCLodop()） | 函数首行 return true（强制 C-Lodop），其后 UA 判断整体不可达 | 死代码 | 新前端不迁移 | 新仓剔除死代码（D17） | 已裁定 |
| LI-037 | 2026-10-28 | 旧前端-部署依赖 | `D:\hf-project\oa\frontend\src\common\js\lodop\LodopFuncs.js:3,80,91-98`（安装包地址） | 引用 Constant.resourceBaseUrl + '/plugins/lodop'，但仓库 static/plugins/ 目录不存在，安装包由部署环境外部提供 | 新前端需明确 C-Lodop 安装包托管位置 | Owner 确认托管位置后写入部署清单 | C-Lodop 不可用时静默/提示降级 `window.print()`，外部包路径走可选环境变量（D14） | 已裁定 |
| LI-038 | 2026-10-28 | 旧前端-潜在缺陷 | `D:\hf-project\oa\frontend\src\components\Base\Quilleditor\Quilleditor.vue:244` | data.append(this.fileName, fileInput.files[0], name) 中 name 为未定义变量；该函数实际未被工具栏调用（真正上传走 CropUpload 或 input.onchange 链），当前路径不触发 | 潜在 ReferenceError | 新前端上传链路重写时不复刻；旧前端保持现状 | 新仓改用 wangEditor 5 标准上传封装，不复刻缺陷（D6.1/D17） | 已裁定 |
| LI-039 | 2026-10-28 | 旧前端-死依赖 | `D:\hf-project\oa\frontend\src\common\js\utils\winprint.js:2` | import html2canvas from 'html2canvas' 全文件未使用（死依赖导入） | 死依赖导入 | 新前端不引入 html2canvas（打印走 C-Lodop/浏览器打印） | 新仓不引入 `html2canvas`（D17） | 已裁定 |
| LI-040 | 2026-10-28 | 旧前端-路由（合同子系统） | `D:\hf-project\oa\frontend\src\router\contractManage\index.js:7`（redirect `/contractManageRouter/index`；children 仅 `SubsystemRedirect`，:17-26，**无 index 子路由**） | 父路由 redirect 指向不存在的子路由：从菜单或 URL 进入 `/contractManageRouter` 落 404（死重定向） | 合同管理子系统暂缓范围（总纲 D9），当前不影响本项目；若合同子系统恢复开发需先修 | 暂缓范围内不处理；恢复开发时修正 redirect 目标（如 `/contractManageRouter/SubsystemRedirect`） | 合同子系统暂缓，本次不处理（D9） | 已裁定 |
| LI-041 | 2026-10-28 | 旧前端-权限旁路 | `D:\hf-project\oa\frontend\src\interceptor\index.js:54-57`（读取点在 :55，非 `auth/index.js`） | `checkCurrPageAuthed` 中当 `authMenuList` 缺失且 `invalidRelogined` 为真时直接 `return true` 放行（注释称为兼容登录失效跳回上一页） | 菜单权限校验存在兜底旁路：构造该条件即可跳过页面鉴权（数据权限仍由后端保证，非数据越权） | 新前端权限判定按需显式复刻或放弃该旁路并注释；专题 D2 小样 `authMatch.ts` 已按旧语义复刻该分支（35 条单测覆盖，含「空数组不走兼容分支」细节） | 新仓登录后必先拉取菜单再放行路由，无需依赖该脏旁路（D15/D17） | 已裁定 |
| LI-042 | 2026-10-28 | 旧前端-路由鉴权失效 | `D:\hf-project\oa\frontend\src\interceptor\index.js:90-143`（:94-104 仅临时密码强改判断生效；:106-143 登录校验 + `checkCurrPageAuthed` + 跳 `/auth/noauth` 整段被注释）；实际校验调用点 `src\store\modules\frame\auth\index.js:213,228` | `router.beforeEach` 的权限校验主体被整体注释，页面鉴权只在 localStorage 变更监听里触发；直接输入 URL 首次进入不走 `checkCurrPageAuthed` | 旧前端客户端不拦未授权 URL，权限实际由后端保证；运营可能已习惯手输 URL 访问白名单外页面 | 新前端做「菜单 + 白名单」软拦截（未命中进建设中/无权限页），文档明确后端才是安全边界；是否加严待 Owner 拍板（与决策清单行为口径项联动） | 新仓实施「菜单树 + 46 条白名单分段前缀匹配」软拦截（D15） | 已裁定 |
| LI-043 | 2026-10-28 | 旧前端-路由大小写依赖 | `D:\hf-project\oa\frontend\src\router\notLoginOnlineFilePreview\index.js:6`（redirect 用大写 `Index`）与 :14-16（子 path 为小写 `index`）；调用方 `src\common\js\utils\util.js:19-21`（`buildFilePreviewUrl` 生成 `/#/notLoginOnlineFilePreview/Index`）、`src\views\auth\Login.vue:345`（大写 `Index`） | 注册的子 path 是小写 `index`，调用方全用大写 `Index`，依赖 vue-router 3 默认大小写不敏感匹配才能命中 | Vue Router 4 默认同样不敏感，但迁移时若显式开启 `sensitive` 会 404；免登预览回调路由失效 | 新前端注册该路由并以 `Index` 为规范路径（兼容历史链接），勿开 `caseSensitive`/`sensitive` | 新仓以 `Index` 注册并保持大小写不敏感匹配（D15） | 已裁定 |
| LI-044 | 2026-10-28 | 旧前端-空壳文件（合同子系统） | `D:\hf-project\oa\frontend\src\views\flow\form\contract_generate\dynamicFormModules\LaborSubcontract-lwjjqd.vue` | 实测 **0 字节空文件**（`wc -l` = 0；`od -c` 输出 `0000000`）；无路由、无 import 引用（台账 5(a) 已列入孤立文件，标「待 Owner 拍板」） | 无功能影响；任务书与台账核对记录表述为「仅 1 行」，本次实测以空文件为准（见文末核实说明） | 不迁移；随台账 20 个孤立文件一并由 Owner 拍板 | 标「废弃」不迁移（D9/D16） | 已裁定 |
| LI-045 | 2026-10-28 | 旧前端-绩效 vendored bundle | `D:\hf-project\oa\frontend\lib\vform\VFormDesigner.umd.js`（实测 3,198,430 B，约 3.05 MiB）+ `test\unit\specs\performance\v2\templateEditorVendorLayout.checks.js:8-16` | OA 定制 fork 的 webpack-4 UMD 只能以原生 `<script>` 加载；测试文件注释明确「重新打包会因 external-vue 参数遮蔽解析为 undefined 而失败，这正是 raw-include 路径存在的原因」（:14-16） | 3.05MB 未压缩定制 bundle 无法重新打包进 Vite 等现代构建链，新前端无法复用；绩效设计器/渲染器需等价重建 | 登记为迁移阻塞事实：新前端不复用该 bundle（渲染层改自研，见 decisions.md D6.4） | 新仓不复用该 bundle，改用自研轻量渲染层 + 结构化设计器（D6.4/D13） | 已裁定 |
| LI-046 | 2026-10-28 | 旧前端-绩效数据契约 | `D:\hf-project\oa\frontend\src\views\performance\resultManagement\EmployeeAssessmentResult.vue:537-544` | 等级字段 MongoDB 存为整数(int)，模板 radio optionItems 的 value 为字符串("1"~"6")，直接 `setFormData` 因 int !== string 不回填，靠页面 `String(grade)` 兜底（:540-543，:544 才 setFormData） | 数据契约不一致；新前端渲染层若直接 setFormData 会复现该不回填 bug | 新前端统一字符串契约或渲染层自动转换；是否回改后端由 Owner 定 | 新仓动态表单渲染层与页面统一做好类型归一化兼容，不改后端（D17） | 已裁定 |
| LI-047 | 2026-10-28 | 旧前端-绩效存储快照缺元数据 | `D:\hf-project\oa\frontend\src\views\performance\v2\templates\kpi-adjustment-v1-scaffold.json` + `src\views\performance\v2\shared\vformDocumentAdapter.js:1-17` | scaffold 与存储快照缺 vendored widget schema 元数据（容器 category、table/table-cell id 与 options、字段 option 默认值）；adapter 注释明确「vendored 渲染器会把 table 当字段、永远建不出 widgetRefList、并因 undefined options/id 崩溃」（:4-6） | 渲染前必须适配补齐，否则崩溃；属数据契约缺口 | 新渲染层容忍两种形态（移植旧 adapter 纯函数并补单测）；登记为数据契约缺口 | 新仓渲染层内置 adapter 兼容两种快照形态并配单测（D6.4/D17） | 已裁定 |
| LI-048 | 2026-10-28 | 旧前端-绩效错误分支脆弱 | `D:\hf-project\oa\frontend\src\views\performance\setting\FormDesigner.vue:45-79`（getForm 调用 :49） | `getForm` 用 `code=-1` 隐式约定区分「无数据/网络错误」（该接口返回不含 code 字段，需 skipInterceptor），catch 分支再以 `err.response.data` 回退；`restoreTemplateType` 在 then 与 catch 两个分支重复调用 | 逻辑脆弱：无数据与网络错误靠约定区分，错误分支重复恢复逻辑 | 新前端按显式错误码重构；旧代码不擅改 | 新仓兼容接口无 `code` 返回契约（`skipInterceptor`）并清理重复分支（D17） | 已裁定 |
| LI-049 | 2026-10-29 | 旧前端-登录/兼职多岗位断链 | `D:\hf-project\oa\frontend\src\store\modules\frame\auth\index.js:22-36`、`src\views\auth\Login.vue:184,287-292,367-381`、`src\components\Sidebar\Sidebar.vue:162,304`（后端对照 `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\sys\controller\SysLoginController.java:203-235,366-391`） | 后端在账号存在兼职岗位时 `POST /sm/login` 返回 `List<StaffPartTimeDto>` 数组而非 `{token,jwtToken}`；但旧前端 `auth/index.js` 的 `login` action 未判断数组且未 `return res`（恒返回 `undefined`），导致 `Login.vue:287` 选岗弹窗永不触发，直接写空 token 调 `getCurrUser` 报错；且全 `src/store/` 缺失 `selectPartTimeJobLogin` 与 `switchPartTimeJob` Vuex action | 兼职多岗位账号在旧网页端选岗登录与侧栏切岗链路断裂 | 新前端按后端真实契约识别数组响应并接通 `POST /sm/selectJobLogin` 与 `POST /sm/switchPartTimeJob` | 新仓修复：按后端真实契约接通多岗位选岗登录与侧栏切岗（D17，2026-10-29 Owner 确认） | 已裁定 |
| LI-050 | 2026-10-29 | 旧前端-无效模板残骸 | `D:\hf-project\oa\frontend\src\views\auth\ForgetPwd.vue:1-53`、`src\views\auth\Register.vue:1-53`、`src\views\auth\Login.vue:352-358` | `Register.vue` 与 `ForgetPwd.vue` 均为 53 行 CoreUI 原始英文静态模板（含 `Create Account`、`facebook`、`twitter` 按钮，零数据绑定、零事件处理、零后端接口）；`Login.vue:356` 点击注册直接提示“尚未开放账号注册。”，点击“忘记密码”则跳入失效英文注册框 | 无效模板误导用户 | 按 D10/D17 将两路由标为废弃并重定向回 `/auth/login`，登录页改为“请联系系统管理员重置密码”轻提示 | 新仓标「废弃」不迁英文假表单，两路径重定向回 `/auth/login`（D10/D17，2026-10-29 Owner 确认） | 已裁定 |
| LI-051 | 2026-10-29 | 旧前端-传参错误与跳转断链 | `D:\hf-project\oa\frontend\src\views\index\Index.vue:151,278-296,365-370` | 首页右侧栏底部“文件”卡片点击详情 `jumpFileList1()` 未声明形参 `datumId`（模板 `:151` 传入了 `item.datumId`），误读 Vuex action 函数属性 `this.filedownList.datumId`（恒为 `undefined`），且路由拼接 `'/myProfile/detail?datumId' + datumId` 漏写 `=` 号（产出 `/myProfile/detail?datumIdundefined`）；同时 `getFlieList()` 将标量 `this.param.bidId`（`0`）作为请求参数传给 `GET /busi/index/filedownList` | 点击首页文件条目无法正确跳转至资料详情页 | 新前端首页保留文件卡片并修复形参接收与 `?datumId=` 查询串拼接 | 新仓修复：正确接收 `datumId` 并跳转 `/myProfile/detail?datumId=${datumId}`（D17，2026-10-29 Owner 确认） | 已裁定 |
| LI-052 | 2026-10-30 | 旧前端-流程详情跳转参数直拼 | `D:\hf-project\oa\frontend\src\views\index\Index.vue:347` | 首页流程卡 `jumpFlowDetail` 直接拼接参数，字段缺失时产出字面量 `undefined` 或 `null`，与顶栏 `HeaderDropdownTasks.vue:71` 的空串保护不一致 | 字段缺失时跳转 URL 携带非法参数，目标页可能收到字符串 `undefined` | 新前端首页流程卡采用空串保护，顶栏保持原空串保护（D22，Owner 2026-10-30 确认） | 新仓修复 | 已裁定 |
| LI-053 | 2026-10-30 | 新前端-接口类型与真实响应不符 | `D:\hf-project\oa\oa-web\src\api\sys\types.ts:102`、`src\layouts\composables\useNavTree.ts:74`；旧前端 `D:\hf-project\oa\frontend\src\containers\Full.vue:29` | T-0004 真机联调发现 `/sm/menu/nav` 响应中叶子节点 `subMenus` 为空字符串 `""`，新前端类型却声明为 `MenuNode[]`；`useNavTree.ts:74` 依赖 `"".length === 0` 碰巧不出错，`core/permission/index.ts:85` 有 `Array.isArray` 保护；旧前端 `Full.vue:29` 用 `item.subMenus \|\| []` 兜底 | 当前无运行时故障；后续代码若按数组调用 `map`/`forEach`，会在叶子节点报错 | 在 `src/api/sys/` 接口层把非数组 `subMenus` 归一为 `[]`（对齐旧 `Full.vue:29`），类型保持 `MenuNode[]`；并入阶段 2 首张公共层卡处理 | 新仓修复，并入阶段 2 首张公共层卡（Owner 授权主控把关，2026-10-30） | 已裁定 |

---

## 阶段 0 汇总去重与核实说明（2026-10-28，主控）

### 1. 任务书清单去重结果（未新增编号的条目）

任务书给出的疑似问题清单共 **51 条**，其中 3 条与既有条目完全重复，未新增编号：

| 任务书清单条目 | 去重去向 | 复测结论 |
|---|---|---|
| `src/router/index.js:9` import Dashboard 从未作为路由 component 使用；`src/router/error/index.js:2` import Page500 未使用（errorRouter 仅用 Page404） | 已由 **LI-021**（含 `router/index.js:9` Dashboard 导入未进 routes）与 **LI-012**（Page500 导入后未进 routes，:1-9）分别覆盖 | 复测属实：`router/index.js:9` 为 `import Dashboard from '@/views/Dashboard'`；`error/index.js:2` 为 Page500 定义，errorRouter 仅用 Page404（:4-6） |
| `src/task/PrintCore.js` 全文件无任何引用（死代码）；`src/common/js/lodop/LodopFuncs.js` 无 import 引用 | 已由 **LI-032** 覆盖 | 复测属实（`grep -ral`，注意 PrintCore.js 为 GBK/ISO-8859 编码必须加 `-a`）：`PrintCore` 仅命中自身 1 个文件；`LodopFuncs` 0 处内容引用；`index.html` 无 lodop 字样 |
| 【移交 D1·已闭环】打印机制说明（PrintCore 0 引用 / LodopFuncs 0 外部导入 / actions.js 仅注释；真实打印为 winprint.doWinPrint） | 属专题 D2 对 D1 结论的移交记录，非新问题，与 **LI-032** 重复 | 与 D1/D2 两份报告结论一致，无需新增 |

其余 48 条中：LI-001 ~ LI-039 共 **39 条**已在此前四批登记（本次逐条比对内容一致，未改动）；本批新增 LI-040 ~ LI-048 共 **9 条**。

### 2. 核实差异（如实记录，以实测为准）

1. **LI-044（LaborSubcontract-lwjjqd.vue）**：任务书清单与台账核对记录表述为「仅 1 行」，本次实测为 **0 字节空文件**（`wc -l` = 0，`od -c` 输出 `0000000`）。条目按实测结果记录；台账 5(a) 表中该行行数（0）准确。
2. **LI-045 行号口径**：专题 C2 报告引用 `templateEditorVendorLayout.checks.js:16-19`；本次实测关键语句（「UMD 只能以原生 `<script>` 加载」「重新打包会因 external-vue 参数遮蔽而失败」）位于 **:8-16**（:14-16 为原文）。条目按实测行号记录，结论不受影响。
3. **LI-041 行号口径**：任务书称「读取点在 interceptor/index.js:55，非 auth/index.js」，本次 `grep -n` 实测确认 `:55` 为 `if (!authMenus && util.storage.local.get('invalidRelogined'))`（:54 为注释、:56-57 为 return true 与右花括号），条目按 :54-57 范围记录。
4. **LI-042 行号口径**：`router.beforeEach` 起于 :90；仅 :94-104（临时密码强改）生效；权限校验主体注释块经实测为 :106-143（:126 `checkCurrPageAuthed(to.fullPath)`、:130 `/auth/noauth` 均在注释块内），与任务书表述一致。
5. **LI-040**：任务书称 redirect 无对应子路由，实测 `children` 仅含 `SubsystemRedirect`（:17-26），确认无 `index` 子路由。
6. **LI-043**：任务书称调用方「util.js:20、Login.vue:345」，实测 `buildFilePreviewUrl` 使用大写 `Index` 的语句在 `util.js:19-21`、`Login.vue:345` 为 `this.$router.push('/notLoginOnlineFilePreview/Index')`，确认成立。
7. **LI-046**：任务书称 :537-543，实测注释 :537-539、`String(grade)` 转换 :540-543、`setFormData` :544，确认成立（条目按 :537-544 记录）。
8. **LI-047**：任务书称 adapter :1-18，实测注释头为 :1-17（:18 为 import 行），确认成立。
9. **LI-048**：任务书称 :49-79，实测 `loadForm()` 起于 :45、`getForm` 调用在 :49、catch 回退与重复 `restoreTemplateType` 至 :79，确认成立（条目按 :45-79 记录）。

### 3. 只读边界声明

本次核实仅在 `D:\hf-project\oa\frontend` 内执行只读命令（`sed -n`、`grep -n`/`grep -ral`、`wc -l`、`od -c`、`ls`、`head -c`），未修改旧前端、后端与控制仓库任何文件；未启动后端、未连数据库、未访问生产环境、未使用凭据；未在 `oa-web` 执行 git commit/push。
