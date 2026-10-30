# 任务核对表 T-0003：登录、应用外壳、公路首页与路由守卫

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0003` |
| **所属阶段** | 阶段 1：工程基座与外壳（第 3 卡 / 共 3 卡，收官卡） |
| **任务分支** | `feat/T-0003-shell-login-and-home` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0003` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（2026-10-30 复核 `git -C D:\hf-project\oa\frontend rev-parse HEAD`，与任务卡一致，无变化） |

说明：核对表只勾选本次已对照旧源码 `文件:行` 核实的条目。未勾选的条目表示尚未逐行核对，须在审查汇报中列明。

---

## 二、接口契约（旧源码对照）

- [x] `GET /sm/user/availablePartTimeJobs`：旧 `src/components/Sidebar/Sidebar.vue:265`；后端 `SysUserController.java:607-608`
- [x] `GET /sm/dict/getDictValByKeyCode`：旧 `src/store/modules/system/dict/index.js:114`
- [x] `GET /custom/dict/getDictValByKeyCode`（前缀为 `/custom/dict`）：旧 `src/store/modules/system/dict/index.js:197`
- [x] `GET /process/inst/pageDealedTask`：旧 `src/store/modules/flow/index.js:26`
- [x] `GET /process/inst/pageWaitDealTask`：旧 `src/store/modules/flow/index.js:36`
- [x] `GET /process/inst/getProcByWfInstId`：旧 `src/store/modules/flow/index.js:94`
- [x] `GET /staff/base/listSubStaff`：旧 `src/store/modules/crm/staff/index.js:71`
- [x] `GET /staff/base/listSameOrgStaff`：旧 `src/store/modules/crm/staff/index.js:75`
- [x] `GET /busi/index/filedownList`：旧 `src/store/modules/index/index.js:41`
- [x] `GET /busi/index/listContact`：旧 `src/store/modules/index/index.js:21`
- [x] 站内消息轮询 `GET /msg/getNewestMsg`：旧 `src/store/modules/frame/task/index.js:24`
- [x] `POST /busi/index/listInfoByBigCates`：旧 `src/views/index/Index.vue:226-231` 取字典 `infoBigCate` 的 `keyValue` 组成数组后 POST；新 `src/modules/home/composables/usePortalHome.ts` `fetchInfoGroups` 组装一致，请求体为数组（`src/api/home/index.ts:78-81`）。备注：字典为空仍请求，对齐旧版（D22）。
- [x] `GET /busi/index/listSchedule`：旧 `src/views/index/Index.vue:264-268` 组装 `{ someDay }`，旧 `Index.vue:236` 默认当天（`util.getNowDate()`）；新 `src/api/home/index.ts:88-90` 参数形状一致，默认当天
- [x] `POST /busi/index/saveSchedule`：旧 `src/store/modules/index/index.js:28-30` 为 POST。新 `buildSchedulePayload` 不带 `schId`，经后端 `dashboardController.java:93-101` 核实：handler 无条件以 `SequenceUtil.getSeqId()` 覆盖 `schId`，请求中的 `schId` 被忽略，故缺省无影响。旧载荷的 `importance` 初值 `1` 由新版显式传入

## 三、本地存储与文件地址

- [x] 记住账号键 `rememberStatus`（`'accepted'` / `'not_accepted'`）与 `loginCode`：旧 `src/views/auth/Login.vue:142-144, 274-278`
- [x] 文件下载地址 `/dlid/<fileId>/1?token=...` 与 `/dlfile/<path>`：旧 `src/Constant.js:60-61`
- [x] `src/common/js/utils/util.js:246-266` 文件地址（D22，Owner 已接受）：旧 `renderFilePathByFileId` / `renderFilePath` 对应新 `src/api/file-url.ts`。差异：① token 为空时新版不拼 `token=`（D22 接受新版）；② 空路径回退内置 SVG（任务卡 §3.2）。后端依据：`/dlfile/**` 为 anon（`backend/.../config/ShiroConfig.java:86`），不校验 token；`/dlid/{fileId}/{down}` 无 anon 规则、落入 `/**`→`oauth2`（`ShiroConfig.java:107`），`/dlid` 由 `OAuth2Filter.java:130-136` 读取 token、`:76-97`（`onAccessDenied`）判定未授权

## 四、页面行为

- [x] 登录页表单校验与选岗弹窗链路（`LI-049`）：`loginCode` / `loginPwd` 必填（旧 `Login.vue:75-92`，新 `LoginView.vue`）、记住账号键读写（旧 `Login.vue:142-144, 274-278`）、`isPartTimeJob` 弹窗与 `selectJobLogin`（旧 `Login.vue:360-377`），由 `tests/unit/modules/auth/login-view.spec.ts` 5 项挂载用例覆盖
- [x] 登录页临时密码分支：旧 `src/views/auth/Login.vue:305-322` 的提示文案与新版 `postLoginSuccess` 一致；差异（依 D22，来自任务卡 §3.3 授权）：旧版停留在登录页并置 `toastDisplayed`，新版跳转 `/system/change`
- [x] 外壳侧栏兼职切岗 `Sidebar.vue:261-334`：初值取 `lastLoginPartTimeJob`，同岗位不重复请求，未选时兜底 `partTimeJobId: 0`，切换后跳 `/index/mfindex`（任务卡要求，旧版跳 `/flow/new`，属有意改动）
- [x] 顶栏消息跳转规则 `HeaderDropdownTasks.vue:67-83`：逐字段核对完成。旧读取 `baseUrl`、`wfInstId`、`procInstId`、`tacheCode`、`taskId`、`isH`、`userId`，新 `FlowTaskItem`（`src/api/flow/task.ts`）均已声明；拼接顺序与空值保护（`|| ''`）一致；跳转后未读刷新为 `msgType=0`
- [x] 首页流程卡 `jumpFlowDetail` 参数拼接 `views/index/Index.vue:345-356`：空值保护按 LI-052 裁定（D22，`?? ''`，Owner 2026-10-30 确认）；顶栏保持 `|| ''`
- [x] 新增日程弹窗校验与 13 位时间戳 `ScheduleEdit.vue:84-162, 220-250`：标题 `maxlength=30`、`is_positive` 类型校验（`validator.js:84-86`）、起止联动提示、执行人只读展示
- [x] 信息栏目按 `bigCate` 分左右栏（`!= 2 && != 3` 左栏，`== 2 || == 3` 右栏）：旧 `src/views/index/Index.vue:32, 90`
- [x] 旧 `Sidebar.vue:206-241` 合同子系统登出 iframe 未迁移（`D9`）：`src` 中搜不到 `5173`、`log-out`、`attemptChildSystemLogout`

## 五、路由与守卫

- [x] 免登路由 `/auth/login`、`/auth/noauth`、`/notLoginOnlineFilePreview/Index` 不进入 `AppShell`：`src/app/router.ts`
- [x] `/auth/register`、`/auth/forget` 重定向至 `/auth/login`（`LI-050`，台账已标废弃）：`src/app/router.ts`
- [x] 首页路由 `/index/mfindex` 与别名 `/dashboard` 保留（`LI-021`、`LI-025`）：`src/app/router.ts`
- [x] `createWebHashHistory`，`sensitive: false`、`strict: false`：`src/app/router.ts`
- [x] 守卫顺序：免登放行 → 本地会话校验 → 刷新补拉用户与菜单 → `isTemporary` 强改 → `skipMenuAuth` / `isRouteAuthed` → 未授权跳 `/auth/noauth`：`src/app/guards.ts`

## 六、门禁与测试

- [x] `pnpm install --frozen-lockfile` 退出码 0
- [x] `pnpm verify` 退出码 0（typecheck、lint、format:check、check:colors、test:unit 128 项、build）
- [x] `pnpm test:e2e` 退出码 0（2 通过，1 跳过）
- [x] 真机联调用例 `stage1-real-backend.spec.ts` 因无 `.env.local` 中的 `E2E_LOGIN_CODE` / `E2E_LOGIN_PWD`，按 D19 标记为 skipped
