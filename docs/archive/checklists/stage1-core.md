# 任务核对表 T-0002：`src/core/` 全局机制、认证/消息接口层与会话状态基座

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0002` |
| **所属阶段** | 阶段 1：工程基座与外壳（第 2 卡 / 共 3 卡） |
| **任务分支** | `feat/T-0002-core-mechanisms` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0002` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（已通过只读命令 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核） |
| **执行日期** | 2026-10-29 |
| **执行状态** | 开发与全量离线单测完成，`pnpm verify` 全绿通过 |

---

## 二、`src/core/` 全局基础设施核对

- [x] **`src/core/storage/index.ts`（同域兼容本地存储）**
  - [x] 键名前缀：`_SW_<ENV大写>_`，环境名读取 `import.meta.env.VITE_STORAGE_ENV || 'production'`（默认产出 `_SW_PRODUCTION_`，与生产对齐，`D8`/`LI-026`，旧代码 `D:\hf-project\oa\frontend\src\common\js\utils\storage.js:4`）
  - [x] 信封结构：`{ value, expires, time }`，`expires` 默认为 365 天（`1000*3600*24*365`，旧代码 `storage.js:82-90`）
  - [x] 有效期判定：`Date.now() - record.time < record.expires` 严格小于判定（旧代码 `storage.js:103`）
  - [x] 坏 JSON 容错：`JSON.parse` 遇损坏数据通过 `try/catch` 捕获并返回 `null`，避免白屏（`LI-008`，旧代码 `storage.js:102` 无 try/catch 缺陷已修复）
  - [x] 登出清理：`clearOwnPrefix(preserveKeys?: string[])` 仅扫描清除当前 `_SW_<ENV>_` 前缀键，支持保留 `['rememberStatus', 'loginCode']`，严禁调用 `localStorage.clear()` 误清同域其他数据（`D15`/`LI-009`，旧代码 `storage.js:114` 缺陷已修复）
  - [x] 单测注入：支持 `createMemoryStorage()` 注入内存存储，单测完全离线（`storage.spec.ts` 8/8 通过）
  - [x] 不迁移死代码 cookies API（`LI-010`，旧代码 `storage.js:7-50` 0 外部调用）

- [x] **`src/core/crypto/md5.ts`（纯 TS MD5 摘要）**
  - [x] 纯 TypeScript 实现标准 RFC 1321 MD5 算法，零额外第三方运行时 npm 依赖
  - [x] 导出 `md5Hex(input: string): string`，支持多字节 UTF-8 编码字符与特殊符号
  - [x] 结果与旧前端 `static/js/blueimp-md5/1.1.0/md5.min.js`（`Login.vue:269`）及 Node.js 原生 crypto 逐字节一致（`md5.spec.ts` 4/4 通过，且单测无任何 `@ts-expect-error` / `@ts-ignore` 抑制）

- [x] **`src/core/loading/index.ts`（150ms 防抖全局 Loading）**
  - [x] 维护 `activeRequestCount` 活动请求计数器与并发支持
  - [x] 150ms 防抖整页遮罩：耗时 `<150ms` 的短请求不闪烁遮罩（`D15`）
  - [x] 异常安全：在 `finally` 中保证计数归零并彻底关闭遮罩，支持 `resetLoading()` 强制重置（`loading.spec.ts` 4/4 通过）

- [x] **`src/core/http/`（统一 Axios 请求封装，D18 唯一导入 axios 目录）**
  - [x] 类型导出：导出 `OaRequestConfig`、`OaRequestOptions` 与响应码常量（0-成功、1-未登录、2-无权限、3-重复提交、4-密码已失效 `CODE_PWD_EXPIRED`）
  - [x] 请求拦截器：会话存在 token 时注入 `headers.token`（**严禁**发 `Authorization` 头，`LI-001`，旧代码 `axios.js:15` vs `httpAdapter.js:25`）
  - [x] 响应拦截器：
    - `code === 0`：拆包返回 `data`
    - `code === 1`：防重入触发 `onUnauthorized` 登出回调（旧代码 `axios.js:106-128`）
    - `code === 2`：触发 `onForbidden` 权限回调（旧代码 `axios.js:129-136`）
    - 其他业务错误码：支持 `preserveResultError` 与 `showError` 语义（旧代码 `axios.js:57` 与 `httpAdapter.js:73`）
  - [x] HTTP 状态码错误映射：400、401、403、404、500+、超时映射为标准友好中文（旧代码 `axios.js:150-193`）
  - [x] `transfer.ts`：
    - `uploadFiles`：`FormData` 字段名固定为 `file`，支持多文件与上传进度回调（对应后端 `FileController.java:232` `getFiles("file")`）
    - `downloadBlob`：自动识别 `application/json` 错误 Blob 并按 `BusinessError` 抛出（`LI-004`）
    - `parseContentDispositionFilename`：纯函数同时解析 RFC 5987 `filename*=UTF-8''...` 与老 POI `gb2312/gbk` 字节流（`TextDecoder('gbk')` 解码，`LI-004`，`transfer.spec.ts` 7/7 通过）

- [x] **`src/core/permission/`（路由白名单与权限指令）**
  - [x] `whitelist.ts`：原样收录旧 `Constant.js:44-51` 的 46 条 `IGNORE_AUTH_PAGES` 与 5 条免登录白名单 `IGNORE_LOGIN_PAGES`
  - [x] `normalizeRoutePath`：去 `#`、去 `?query`、去尾部 `/`、确保前导 `/`、转全小写
  - [x] **按 `/` 分段前缀匹配**：`route === pattern || route.startsWith(pattern + '/')`，彻底消除旧代码 `includes` 导致 `/flow/holidayXxx` 误判命中 `/flow/holiday` 的子串漏洞（`D15`）
  - [x] 菜单鉴权：`flattenEnabledMenus` 递归提取 `state === 1` 菜单节点，比对 `menuUrl`（旧代码 `util.js:567-591`）
  - [x] 按钮权限：`hasPermission` 大小写不敏感全等匹配（旧代码 `interceptor/index.js:71-79`）
  - [x] `v-permission` 自定义指令：无权限节点自动从父 DOM 移除，并在 `src/app/plugins.ts` 完成全局注册（`permission.spec.ts` 12/12 通过）

- [x] **`src/core/watermark/index.ts`（单例幂等水印）**
  - [x] 单例幂等控制器：多次调用不累加定时器与监听器，文本未变不重建 DOM（`LI-006`，旧代码 `waterMark.js:72-82` 缺陷已修复）
  - [x] 文本仅取用户名，不拼接时间戳，避免闭包陈旧文字乱码（`LI-006`）
  - [x] 匿名页或空文本自动调用卸载且不报错（`LI-008`，旧代码 `main.js:41` 缺陷已修复）
  - [x] 层级走令牌 `var(--z-watermark, 9000)`，`pointer-events: none`，附带 `.no-print` 类在打印时隐藏（`LI-007`）
  - [x] Canvas 绘制色值从 CSS 变量 `--watermark-color` 动态读取，`.ts` 代码零硬编码色值（`check:colors` 检查全绿通过，`watermark.spec.ts` 7/7 通过）
  - [x] 包含 MutationObserver 防篡改自愈与 resize 监听，卸载时彻底清理

- [x] **`src/core/polling/useMessagePolling.ts`（6 秒消息轮询与 Composable）**
  - [x] 承接旧 `src/App.vue:60-110` 6000ms 轮询（不迁移死代码 `Job.js`，`LI-017`）
  - [x] `MsgItem` 字段完整对齐后端 `StmMsg` / `MsgDto`（`msgTitle`、`msgDetail`、`sendTime`、`fromUserId`、`fromUserName`、`fromUserAvatar`、`wfInstId`、`taskId`）
  - [x] 导出 `useMessagePolling` Vue 3 Composable（作用域销毁时自动注销清理）
  - [x] `inFlight` 互斥保护：上一轮请求未返回前跳过本轮，防止请求重叠
  - [x] 仅在已登录且非免登路由下激活，监听 `document.visibilityState` 在后台标签页暂停轮询，切回前台立即恢复触发
  - [x] 销毁安全：`destroy()` 卸载后，在途旧响应迟到返回严禁触发播音与未读刷新
  - [x] 有新消息时刷新未读并按 `msgType`（1-消息、2-待办、3-通知）在允许声音时播放 `/media/{message,task,notice}.mp3`，自动捕获并忽略浏览器自动播放限制
  - [x] 从旧前端 `static/media/` 只读拷入 3 个音频文件至 `public/media/`，并在 `.gitattributes` 配置 `*.mp3 binary`

- [x] **`src/core/lodop/index.ts`（轻量打印双轨）**
  - [x] 主通道 `browserPrint`：封装 `window.print()`，支持 `beforePrint`/`afterPrint` 钩子单次触发与 `finally` 事件监听器彻底清理，移动端自动拦截提示（`D6.5`/`D14`）
  - [x] `probeCLodop`：异步探测本地 8000 与 18000 端口，加载成功后主动提取注入的 `window.getCLodop?.()` 实例
  - [x] `printWithFallback`：优先按需尝试 C-Lodop，不可用时平滑降级至浏览器打印，严禁迁入旧 `PrintCore.js` 432 行死代码（`LI-032`，`lodop.spec.ts` 9/9 通过）

---

## 三、`src/api/` 基础接口层与 TS 类型核对

- [x] **`src/api/sys/types.ts` 与 `src/api/sys/auth.ts`（系统认证与菜单权限）**
  - [x] `POST /sm/login`：返回 `LoginTokenData` 或兼职多岗位列表 `StaffPartTimeJob[]`（对应后端 `SysLoginController.java:152-211`）
  - [x] `POST /sm/selectJobLogin`：兼职多岗位选岗登录（对应后端 `SysLoginController.java:214-235`，`LI-049` 接通）
  - [x] `POST /sm/switchPartTimeJob`：侧栏切换兼职岗位，参数补齐 `clientType?: string`（对应后端 `SysLoginController.java:366-391`，`LI-049` 接通）
  - [x] `POST /sm/logout`：退出登录（对应后端 `SysLoginController.java:243-251`）
  - [x] `GET /sm/checkLogin`：服务端会话存活检查（对应后端 `SysLoginController.java:258-271`）
  - [x] `GET /sm/user/getCurrUser`：获取当前登录用户详细信息，实体对齐 `SmUserExtend.java` 补齐 `isAdmin`、`staffName`、`entName`、`orgName`、`stationName` 等字段（对应后端 `SysUserController.java:62-69`）
  - [x] `GET /sm/menu/nav`：获取当前用户菜单树与权限码列表（对应后端 `SysMenuController.java:43-69`）
- [x] **`src/api/msg/index.ts`（站内消息）**
  - [x] `GET /msg/getNewestMsg`：轮询获取最新一条消息（固定传参 `skipInterceptor: true, showLoading: false`，显式拆包 Result.data，code !== 0 或 data == null 时返回 null，对应后端 `MsgController.java:125` 与旧前端 `frame/task/index.js:23-35`）
  - [x] `GET /msg/listUnreadMsg`：获取未读消息列表（对应后端 `MsgController.java:106`）

---

## 四、`src/stores/` Pinia 状态管理核对

- [x] **`src/stores/auth.ts`（`useAuthStore`）**
  - [x] 对接 `swStorage` 持久化读写 `token`、`jwtToken`、`isLogend`、`isTemporary`、`lastChgPwdTime`、`userInfo`、`authMenus`、`authMenuList`、`permissions`
  - [x] **同域灰度双向兼容**：`swStorage` 的 `'authMenus'` 键按旧前端格式持久化 `{ menus, permissions }`（`NavData`），保证新旧前端同域登录态与权限互通（`D8`）
  - [x] **初始化智能水合**：从 `'authMenus'` 兼容解析 menus 与 permissions；当 `authMenuList` 缺失时自动派生 `flattenEnabledMenus`
  - [x] 登录 Action：密码经 `md5Hex` 摘要，缺省 `clientType` 默认补 `'web'`，**自动识别多岗位数组 vs 直接发 Token**（`LI-049`）
  - [x] 选岗登录与切岗 Action：缺省 `clientType` 默认补 `'web'`，接通 `selectJobLogin` 与 `switchPartTimeJob`（`LI-049`）
  - [x] 用户与菜单拉取：拉取当前用户信息，比对并维护跨标签页 `multipleUserId`；拉取菜单树并扁平化 `state === 1` 有效菜单存入 `authMenuList`
  - [x] 登出 Action：主动登出时仅清理当前环境 `_SW_<ENV>_` 前缀键，保留 `rememberStatus` 与 `loginCode`，严禁 `localStorage.clear()`（`D15`/`LI-009`）
  - [x] 跨标签页同步：监听 `storage` 事件，兼容旧前端 `localStorage.clear()` 产生的 `event.key === null`；被动同步退出仅重置内存状态不重复回写本地存储
  - [x] 严格遵循 D18 约束：仅调用 `src/api/`，严禁直调 `@/core/http`
- [x] **`src/stores/setting.ts`（`useSettingStore`）**
  - [x] `voiceStatus`（提示音开关）与 `msgWinAllowed`（弹窗开关）通过 `swStorage` 本地持久化（`auth-store.spec.ts` 8/8 通过）

---

## 五、离线单元测试矩阵（全量通过）

| 测试文件 | 测试用例数 | 覆盖核心机制 | 结果 |
|---|---|---|---|
| `tests/unit/core/storage.spec.ts` | 8 | 前缀格式、信封结构、过期边界、坏 JSON 容错、`clearOwnPrefix` 保留字段、内存 Storage | PASS |
| `tests/unit/core/md5.spec.ts` | 4 | RFC 1321 7组向量、常见密码、中文 UTF-8 多字节与 emoji 摘要比对（零 ts-expect-error 抑制） | PASS |
| `tests/unit/core/loading.spec.ts` | 4 | 150ms 防抖跳过短请求、长请求准时显示、并发计数递增递减、resetLoading 恢复 | PASS |
| `tests/unit/core/http.spec.ts` | 9 | `token` 头注入、无 Authorization、匿名放行、code 0/1/2/4 分发、并发 code=1 防重入、三开关行为、OaRequestConfig 导出 | PASS |
| `tests/unit/core/transfer.spec.ts` | 7 | 多文件 FormData `file` 字段、RFC 5987 UTF-8 文件名、老 POI GBK Latin-1 字节解码、JSON 错误 Blob 抛出 | PASS |
| `tests/unit/core/permission.spec.ts` | 12 | 路径规范化、分段前缀无子串泄漏、46条白名单覆盖、菜单递归过滤、按钮权限、`v-permission` 指令 | PASS |
| `tests/unit/core/watermark.spec.ts` | 7 | 单例幂等挂载、纯用户名无时间戳、空文本安全卸载、令牌样式与层级、CSS 变量色值、防篡改自愈 | PASS |
| `tests/unit/core/polling.spec.ts` | 10 | httpClient getNewestMsgApi 拆包（code 0/1/有消息）、6s 轮询、in-flight 互斥、visibility 暂停/恢复、destroy 在途响应丢弃、useMessagePolling 销毁 | PASS |
| `tests/unit/core/lodop.spec.ts` | 9 | 桌面端 browserPrint 钩子单次触发与 finally 监听器清理、移动端拦截（D14）、C-Lodop 端口探测提取 lodop 实例、双轨平滑回退 | PASS |
| `tests/unit/core/auth-store.spec.ts` | 9 | 普通登录 clientType/MD5、多岗位兼职分支（LI-049）、选岗/切岗、authMenus 双向读写兼容（D8）、同域权限缩减/置空水合一致、key===null 跨标签页同步、登出保留记住账号、设置持久化 | PASS |
| `tests/unit/gates.spec.ts` | 11 | D18 机器门禁反例验证（保留既有门禁） | PASS |
| `tests/unit/scaffold.spec.ts` | 3 | 工程脚手架与路由基础验证（保留既有门禁） | PASS |
| **总计** | **93 个用例** | **全仓所有基础设施与门禁单测 100% 离线通过** | **全部 PASS** |

---

## 六、D18 机器门禁与代码质量核查

- [x] **严禁页面直调 axios**：ESLint `no-restricted-imports` 检查，仅在 `src/core/http/**` 引入 axios，其余目录 0 违规。
- [x] **严禁页面直调 @/core/http**：仅在 `src/api/**` 与 `src/core/**` 引入 `@/core/http`，Pinia Store 与其他组件 0 违规。
- [x] **单文件 ≤ 400 行**：ESLint `max-lines`（400，跳过空行与注释），全仓单文件最大为 325 行（`src/stores/auth.ts`），严格满足 ≤ 400 门禁，0 违规。
- [x] **严禁硬编码色值**：`pnpm check:colors` 检查全仓 37 个源码文件，水印色值完全收口至 `src/styles/tokens.scss`，0 硬编码违规。
- [x] **格式化一致性**：`prettier --check .` 检查全绿通过。
- [x] **构建验证**：`vue-tsc --noEmit` 零类型报错，`vite build` 顺利产出生产包（首包仅 118.27 kB）。
- [x] **语言与注释**：代码注释、核对表、测试描述与提交信息统一使用**中文**（`D5`）。
