# Phase 0 · 全站浏览器强耦合全景盘点与 `src/core/platform/` 独立 App 薄适配契约规格书（T-0075）

> **任务编号**：`T-0075`（Phase 0 · 全仓只读深度体检与红线定标）  
> **基线分支 / Commit**：`main` @ `3b164a831969f9d179c021865bbd617724cf1d32`  
> **扫描覆盖范围**：`oa-web` 全仓 `src/**` 共 `1,454` 个物理文件（手写文本源码基线 `1,452` 个：常规 `.ts` `707` 个 + 手写声明 `.d.ts` `2` 个 + 自动生成声明 `src/components.d.ts` `1` 个 + `.vue` `724` 个 + `.scss` `17` 个 + `.css` `1` 个；另含自动生成接口类型 `src/types/api/oa-api.ts` `1` 个、静态图片资源 `src/assets/images/owner-road.jpg` `1` 个）+ `index.html` + `vite.config.ts` + `eslint.config.mjs` + `scripts/check-hardening-gates.mjs` + `tests/**` `400` 个 `.ts` 测试文件（另含 `2` 个 `.json` 夹具）；交叉只读穿透旧前端 `D:\hf-project\oa\frontend\src` 与后端 `D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app`。  
> **治理铁律**：零新增第三方重型跨端依赖、零破坏现有同步 Pinia / HTTP 拦截器与 `6,252` 条离线单测、`src/core/platform/` 严格收敛为 **6 个精简职责模块 + 1 个轻量注册出口 `index.ts`（每文件 ≤ 180 行）**。

---

## 0. 执行摘要与主控初扫基线 100% 核销总表

本规格书通过确定性词法状态机脚本（精确区分运行期有效代码与 HTML/JSDoc/单行注释）与三路正交专员独立交叉复核，完成了全仓浏览器宿主强耦合的 100% 摸底对账：

| 盘点维度 | `src/core/` 内（运行期） | `src/core/` 外（运行期） | `src/core/` 外（注释引用） | 与任务卡初扫基线核销结论 | Phase 2 收口目标入口 |
| --- | :---: | :---: | :---: | --- | --- |
| `localStorage` / `sessionStorage` | `2`（`storage/index.ts:75,76`） | `3`（全为 `sessionStorage`） | `8` | `3 + 8 = 11` 处，与主控初扫 **`11` 处** 100% 闭合（另检出 `auth.ts` `StorageEvent` 跨标签监听 `3` 处） | `swStorage` / `sessionTempStorage` / `subscribeExternalChange` |
| `document.cookie` / `indexedDB` | `0` | `0` | `0` | 全仓零 Cookie / IndexedDB 依赖 | ESLint + `check:hardening` 门禁锁死 |
| `window.open(` | `0` | `29` | `6` | `29 + 6 = 35` 处，与主控初扫 **`35` 处** 100% 闭合（四分类：①文件预览/下载 `27`、②站内路由新页签 `1`、③签章外链 `1`、④打印弹窗 `0`） | `openProtectedFilePreview` / `openAppRoute` / `openExternalUrl` |
| `window.location` / `location.*` | `1` 行（`payloadBuilder.ts:172`） | `4` 行（`2` 个文件：`api/file/index.ts:100,101`、`FeedbackDialog.vue:60,61`） | `0` | 主控初扫裸 `location.*` `1` 处对应 `api/file/index.ts:100-101`，扩扫 `window.location` 补齐全部 `3` 文件 `5` 行（`9` 次属性访问） | `resolveWebAppBaseUrl` / `getCurrentPathname` |
| `window.close` | `0` | `0` | `0` | 全仓 `0` 处 | 门禁锁死 |
| `window.history` / `history.*` | `0` | `12` 行（`10` 个文件） | `0` | 覆盖 `createWebHashHistory` `1` 处、`history.go(-1)` `2` 处、`history.back()` `3` 处、`history.length` `5` 处 | `resolveRouterHistory` / `navigateBack` |
| `document.title` | `0` | `3`（`router.ts:420,422`、`LoginView.vue:241`） | `0` | 与主控初扫 **`3` 处** 100% 吻合（另 `index.html:6` 静态 `<title>` `1` 处） | `setPageTitle(title)` |
| `<a download>` / `clipboard` / `execCommand` | `0` | `0` | `0` | 模板 `<a download>` `0` 处；另补扫 `<a target="_blank">` `8` 处、`<a href="javascript:;">` CSP 违规点 `5` 处 | 门禁锁死 + 外链/伪协议收口 |
| `createElement('a')` / `ObjectURL` / `saveBlobAsFile` | `7`（`http/transfer.ts`） | `1`（`summary.ts:294` 同步直调 `saveBlobAsFile`；另 `16` 个文件共 `55` 处调异步 `downloadAndSaveBlob`） | `0` | 移动端 WebView `<a download="blob:...">` 静默失效根源锁定 | `saveBlob(blob, filename): Promise<void>` |
| `VITE_API_BASE_URL` 静态固化与 `/oa` 前缀 | `1`（`http/instance.ts:85`） | `2`（`api/file-url.ts:19`、`api/management/index.ts:61`） | `0` | 锁定模块顶层固化 `baseURL` 阻断打包后动态换服问题；全仓 `AbortController` 现为 `0` 处 | `resolveApiBaseUrl()` + 会话级 `AbortController` |
| 受保护媒体 `/dlid` vs 公开 `/dlfile` | `0` | `11` 条链路（媒体标签 `9` 处 + 富文本插图 `2` 处 + 下载直链 `1` 处） | `0` | 实锤 `EntEditDialog.vue:98,125` 漏传 `token` 现网必裂图，以及富文本/上传控件 `3` 处 `?token=` 落库泄露 | `useProtectedFileObjectUrl` + `/dlfile` 去冗余 `?token=` |
| 打印与动态 `<script>` 注入 | `src/core/lodop/index.ts` | `32` 处调 `printWithFallback`（`0` 处裸 `window.print`） | `0` | 锁定 `localhost:8000/18000` 动态插 `<script>` 违反严格 CSP 及 `isMobileDevice()` 提前短路问题 | `PrintAdapter`（优先于 UA 分发，默认关停端口探测） |
| 触控 `:hover` 显隐 / `vh` / `safe-area-inset` | `watermark` 已探测 `dvh` | `:hover` 透明度翻转 `4` 处（`2` 处需降级）；未配对 `dvh` `15` 处；`safe-area-inset` 仅 `2` 处 | `0` | `index.html:5` 已开 `viewport-fit=cover`，亟需补齐顶栏/侧栏/吸底栏四向安全区与桌面标题栏拖拽预留 | `--oa-safe-area-*` + `--oa-titlebar-inset-*` + `pointer: coarse` |

---

## 1. 全仓浏览器全局对象与 Web 专属假设全景盘点表（精确到 `文件:行`）

### 1.1 存储与会话耦合全景表（`localStorage` / `sessionStorage` / `cookie` / `indexedDB` / `StorageEvent`）

#### 表 1.1-A：`src/core/` 内部已封装存储耦合点（共 2 处运行期访问）

| 序号 | 精确位置（`文件:行`） | 命中全局对象 | 原始代码片段 | 当前职责与跨端评估 | Phase 2 归口 |
| :---: | --- | --- | --- | --- | :---: |
| 1 | `src/core/storage/index.ts:75` | `window.localStorage` | `if (typeof window !== 'undefined' && window.localStorage) {` | 探测浏览器 `localStorage` 可用性，无 DOM 环境回退 `createMemoryStorage()` | `T-0082` |
| 2 | `src/core/storage/index.ts:76` | `window.localStorage` | `return window.localStorage` | `createSwLocalStorage()` 闭包内静态持有默认存储引用，承载 `_SW_<ENV>_` 信封 `{ value, expires, time }`（对齐旧 `storage.js:4, 86-90`） | `T-0082`（改为动态读取活跃存储后端，支持原生安全存储预热切换） |

#### 表 1.1-B：`src/core/` 之外待收口的运行期存储与跨标签页事件耦合点（3 处 `sessionStorage` + 3 处 `StorageEvent`）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 命中 API | 原始代码片段 | 业务语义与三方对照依据 | 目标卡 |
| :---: | --- | --- | --- | --- | --- | :---: |
| 1 | `src/modules/performance-v1/composables/settingStorage.ts:28` | `performance-v1` | `window.sessionStorage` | `return typeof window !== 'undefined' ? window.sessionStorage : null` | 员工考核设置列表（`EmployeeSettingView.vue:165,190`）与详情（`useEmployeeConfigDetail.ts:161,272`）互传行缓存 `performance_employee_config_row_<staffId>` 与页码状态（旧 `EmployeeSetting.vue:342-347,466-468`） | `T-0087` |
| 2 | `src/modules/project-contract/views/ProjectContractArchiveView.vue:35` | `project-contract` | `sessionStorage` | `const stored = sessionStorage.getItem('state')` | 合同归档页挂载时恢复上次选中的状态页签 `0~3`（旧 `ContractArchive.vue:124-134`） | `T-0086` |
| 3 | `src/modules/project-contract/views/ProjectContractArchiveView.vue:73` | `project-contract` | `sessionStorage` | `sessionStorage.setItem('state', String(value))` | 切换归档状态页签时写入当前页签索引（旧 `ContractArchive.vue:161-169`） | `T-0086` |
| 4 | `src/stores/auth.ts:348` | `stores` | `StorageEvent` | `const handler = (event: StorageEvent) => {` | 同域多标签页及 `/next/` 灰度期监听旧前端 `clear()`（`key === null`）、`multipleUserId` 切号与 `token` 移除（旧 `store/modules/frame/auth/index.js:190-234`） | `T-0082` |
| 5 | `src/stores/auth.ts:372` | `stores` | `window.addEventListener('storage')` | `window.addEventListener('storage', handler)` | 注册跨标签页会话同步监听；**实锤缺陷**：`src/layouts/AppShell.vue:92` 调用 `authStore.initCrossTabSync()` 丢弃了返回的解绑函数，每次重登挂载均泄漏累积监听器 | `T-0082` |
| 6 | `src/stores/auth.ts:374` | `stores` | `window.removeEventListener('storage')` | `return () => window.removeEventListener('storage', handler)` | 解绑跨标签监听，收口入 `platform/storage.ts` 的 `subscribeExternalChange` 并在 `AppShell.vue` `onUnmounted` 调用 | `T-0082` |

#### 表 1.1-C：`src/core/` 之外其余 8 处注释字面量核销表（闭合 `3 + 8 = 11` 处）

| 序号 | 精确位置（`文件:行`） | 命中词 | 原始注释摘要 | 处置口径 |
| :---: | --- | --- | --- | --- |
| C1 | `src/modules/performance-v1/composables/settingStorage.ts:9` | `sessionStorage` | `* 旧经 util.storage.session（带 _SW_ 信封的 sessionStorage 包装）；读写双方` | `T-0087` 接入 `sessionTempStorage` 时同步更新注释 |
| C2 | `src/modules/performance-v1/composables/settingStorage.ts:10` | `sessionStorage` | `* 均为本模块新页，故改用原生 sessionStorage 存 JSON，键名与旧严格一致。` | `T-0087` 同步更新注释 |
| C3 | `src/modules/performance-v1/views/EmployeeConfigDetailView.vue:6` | `sessionStorage` | `* - 行缓存回退：sessionStorage performance_employee_config_row_<staffId>（旧 :295-301）` | 视图经 `settingStorage.ts` 间接访问，`T-0087` 剥离旧行号噪音并保留缓存回退业务语义 |
| C4 | `src/modules/project-contract/views/ProjectContractArchiveView.vue:5` | `sessionStorage` | `* - 4 个状态页签，默认读取 sessionStorage.state（旧 :124-134,161-169）` | `T-0086` 同步更新注释 |
| C5 | `src/stores/auth.ts:307` | `localStorage` | `* 仅重置内存中各响应式会话状态（跨标签页被动同步时不重复写 localStorage）` | 防循环同步业务语义注释，保留 |
| C6 | `src/stores/auth.ts:325` | `localStorage` | `* 退出登录：仅清除本环境 _SW_<ENV>_ 前缀，严禁 localStorage.clear()（D15/LI-009）` | D15 / `LI-009` 权威裁定警示注释，完整保留 |
| C7 | `src/stores/auth.ts:349` | `localStorage` | `// 1. 同域旧前端登出调用 localStorage.clear() 时，浏览器派发 key === null 的事件` | 同域灰度兼容说明注释，保留 |
| C8 | `src/stores/auth.ts:367` | `localStorage` | `// 其他标签页退出，仅重置本页面内存状态，不重复回写/清理 localStorage` | 防重入语义注释，保留 |

---

### 1.2 导航与窗口耦合全景表（`window.open` 四分类、`location.*`、`window.close`、`history.*`、`document.title`）

#### 表 1.2-A：全仓 `window.open` 29 处真实可执行调用逐条四分类明细表（`src/core/` 内 `0` 处，`src/core/` 外 `29` 处）

> **四分类统计**：**① 免登文件预览/下载 `27` 处**（①-A 已登录 `/onlinePreview` `13` 处、①-B 免登查阅申请页 `#/notLoginOnlineFilePreview/Index` `12` 处［公共 `OaAttachmentUpload.vue` `1` 处 + 业务模块 `11` 处］、①-C 免登授权一次性下载 `/authorizedFileDownload` `1` 处、①-D `/dlid` 直链下载 `1` 处）；**② 站内路由新标签页打开 `1` 处**；**③ 外部 URL / 电子签章跳转 `1` 处**；**④ 打印窗口 `0` 处**。叠加表 1.2-B 的 **`6` 处注释引用** = 原始匹配 **`35` 处**。

| 序号 | 精确位置（`文件:行`） | 所属模块 | 四分类标签 | 原始代码片段 | 跨端失效根因与安全隐患 | 目标替换入口 |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `src/app/views/NotLoginPreviewView.vue:102` | `app` | ① 免登文件预览/下载（①-C 授权下载） | `window.open(downloadUrl, '_blank')` | 位于 `setTimeout(..., 2500)` 异步回调内易被 Safari / WKWebView 弹窗拦截器静默阻断；且后端 `FileController.java:370-375` 首次访问即将 `isExecuted` 置 `1`，App WebView 无法接管附件流会导致一次性授权码直接报废 | `openProtectedFilePreview({ ..., mode: 'authorized-download', reqId })` |
| 2 | `src/components/attachment/OaAttachmentUpload.vue:91` | `components/attachment` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | `buildOnlinePreviewUrl` 在 URL 暴露 `?token=` 且拼相对路径 `/oa/onlinePreview`，在 `capacitor://`/`tauri://`/`file://` 下指向本地包死链 | `openProtectedFilePreview({ ..., mode: 'preview' })` |
| 3 | `src/components/attachment/OaAttachmentUpload.vue:108` | `components/attachment` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(downloadUrl, '_blank')` | `buildNotLoginFilePreviewHashUrl` 硬拼 `${origin}/#/notLoginOnlineFilePreview/Index`：① `/next/` 灰度下丢 `/next` 子路径；② 原生壳内生成 `capacitor://localhost/#/notLogin...` 跨端死链 | `openProtectedFilePreview({ ..., mode: 'download' })` |
| 4 | `src/modules/bid-detection/composables/useBidFileActions.ts:29` | `bid-detection` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：投标附件预览 URL 暴露 `?token=` 且跨端相对路径死链 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 5 | `src/modules/bid-detection/composables/useBidFileActions.ts:43` | `bid-detection` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #1/11）：异步 `await getFileNameApi` 后开窗易被移动端拦截且跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 6 | `src/modules/flow/hr-staff/components/entry-contract-sign/useContractSignShared.ts:130` | `flow/hr-staff` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：入职劳动合同附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 7 | `src/modules/flow/hr-staff/components/entry-contract-sign/useContractSignShared.ts:144` | `flow/hr-staff` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(url, '_blank')` | 同序号 3（业务处 #2/11）：`buildNotLoginFilePreviewHashUrl` 跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 8 | `src/modules/flow/hr-staff/components/resign/ResignAttachUpload.vue:119` | `flow/hr-staff` | ① 免登文件预览/下载（①-A 在线预览） | `if (typeof window !== 'undefined') window.open(url, '_blank')` | 同序号 2：离职交接附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId: current.value.fileId, mode: 'preview', ... })` |
| 9 | `src/modules/flow/hr-staff/components/resign/ResignAttachUpload.vue:132` | `flow/hr-staff` | ① 免登文件预览/下载（①-B 免登申请页） | `if (typeof window !== 'undefined') window.open(url, '_blank')` | 同序号 3（业务处 #3/11）：`buildNotLoginFilePreviewHashUrl` 跨端死链 | `openProtectedFilePreview({ fileId: current.value.fileId, mode: 'download' })` |
| 10 | `src/modules/flow/publish-info/composables/useRedHeadFileForm.ts:278` | `flow/publish-info` | ① 免登文件预览/下载（①-D `/dlid` 直链） | `window.open(url, '_blank')` | 旧 `RedHeadFile.vue:1190` 实为 `util.downLoadFile(fileId)`；现直拼 `/oa/dlid/{id}/1?token=` 既暴露令牌又在移动端 WebView 无法保存文件 | `openProtectedFilePreview({ fileId: item.fileId, fileName: item.fileName, mode: 'download' })` |
| 11 | `src/modules/flow/reimburse/views/ReimburseApplyView.vue:322` | `flow/reimburse` | ① 免登文件预览/下载（①-A 在线预览） | `if (typeof window !== 'undefined') window.open(url, '_blank')` | 同序号 2：报销发票附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 12 | `src/modules/licence/composables/useLicenceFileActions.ts:31` | `licence` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：证照附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 13 | `src/modules/licence/composables/useLicenceFileActions.ts:45` | `licence` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #4/11）：证照附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 14 | `src/modules/profile-entrust/composables/useDatumCommonOps.ts:40` | `profile-entrust` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：个人资料附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId: attachId, mode: 'preview', ... })` |
| 15 | `src/modules/profile-entrust/composables/useDatumCommonOps.ts:54` | `profile-entrust` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(url, '_blank')` | 同序号 3（业务处 #5/11）：个人资料免登下载页跨端死链 | `openProtectedFilePreview({ fileId: attachId, mode: 'download' })` |
| 16 | `src/modules/project-contract/composables/useProjectContractFiles.ts:31` | `project-contract` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：项目合同附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 17 | `src/modules/project-contract/composables/useProjectContractFiles.ts:45` | `project-contract` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #6/11）：项目合同附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 18 | `src/modules/project-core/composables/useProjectFileActions.ts:27` | `project-core` | ① 免登文件预览/下载（①-A 在线预览） | `if (typeof window !== 'undefined') window.open(url, '_blank')` | 同序号 2：项目主档附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 19 | `src/modules/project-core/composables/useProjectFileActions.ts:40` | `project-core` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #7/11）：项目主档附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 20 | `src/modules/project-ledger/composables/useLedgerFileActions.ts:31` | `project-ledger` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：项目台账附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 21 | `src/modules/project-ledger/composables/useLedgerFileActions.ts:45` | `project-ledger` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #8/11）：项目台账附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 22 | `src/modules/signature/views/SignFlowManageView.vue:166` | `signature` | ③ 外部 URL / 电子签章跳转 | `window.open(rescissionUrl)` | 后端 `EsignFlowController.java:108-127` 返回 e签宝外部解约签署 URL：缺 `'noopener,noreferrer'`（反向 `window.opener` 劫持风险）、缺协议白名单校验、App 壳内无法受控调起系统浏览器 / CustomTabs | `openExternalUrl(rescissionUrl)` |
| 23 | `src/modules/signature/views/SignFlowManageView.vue:181` | `signature` | ② 站内路由新标签页打开 | `window.open(router.resolve(normalized).href, '流程详情')` | **单窗口容器死锁点**：在 Tauri / Electron 单主窗或 Capacitor WebView 内对站内路由调 `window.open` 会尝试将 `tauri://` / `capacitor://` 抛给系统浏览器导致白屏或无响应，须支持平滑降级为 `router.push` | `openAppRoute(normalized, { router, windowName: '流程详情' })` |
| 24 | `src/modules/signature/views/SignFlowManageView.vue:192` | `signature` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：电子签章附件预览暴露 `?token=` 且跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 25 | `src/modules/signature/views/SignFlowManageView.vue:203` | `signature` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #9/11）：签章流程附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 26 | `src/modules/signature/views/SignRecordView.vue:110` | `signature` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：签章记录原件/已签件在线预览跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 27 | `src/modules/signature/views/SignRecordView.vue:122` | `signature` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #10/11）：签章记录附件免登下载页跨端死链 | `openProtectedFilePreview({ fileId, mode: 'download' })` |
| 28 | `src/modules/stat/composables/usePerformanceOfContract.ts:225` | `stat` | ① 免登文件预览/下载（①-A 在线预览） | `window.open(url, '_blank')` | 同序号 2：履约出场统计附件在线预览跨端失效 | `openProtectedFilePreview({ fileId, mode: 'preview', ... })` |
| 29 | `src/modules/stat/composables/usePerformanceOfContract.ts:235` | `stat` | ① 免登文件预览/下载（①-B 免登申请页） | `window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')` | 同序号 3（业务处 #11/11）：履约出场统计附件下载跨端死链（含 `getFileNameApi` 异常不开窗语义，由 `failOnMetadataError: true` 承接） | `openProtectedFilePreview({ fileId, mode: 'download', failOnMetadataError: true })` |

#### 表 1.2-B：注释中的 6 处 `window.open(` 字面量核销表（闭合 `29 + 6 = 35` 处）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 原始注释内容摘要 | 处置口径 |
| :---: | --- | --- | --- | --- |
| C1 | `src/api/project/core.ts:16` | `api/project` | `* 上传统一使用 uploadFiles（multipart 字段 file）；视图不出现 window.open(...token=) 或手写 XHR/Blob。` | 架构约束注释，保留防回退语义 |
| C2 | `src/modules/signature/components/SignFlowDetailDialog.vue:6` | `signature` | `* 旧组件内自行 window.open('#' + flowPath + wfInstId)）；附件预览/下载同样上抛由父组件统一处理` | `T-0086` 精细考古注释清洗时剥离旧实现对比噪音 |
| C3 | `src/modules/signature/composables/signaturePure.ts:109` | `signature` | `* 对照旧 SignFlowManage.vue:428 与 SignFlowDetailModal.vue:201 的 window.open('#' + flowPath + wfInstId)：` | `T-0086` 剥离旧行号噪音，保留路由参数归一化契约说明 |
| C4 | `src/modules/signature/views/SignFlowManageView.vue:6` | `signature` | `* （旧 :428 硬编码 window.open('#' + flowPath + wfInstId)）；` | `T-0086` 接入 `openAppRoute` 时同步更新注释 |
| C5 | `src/modules/signature/views/SignFlowManageView.vue:168` | `signature` | `// 防御分支：接口成功但未返回解约地址时提示（旧版直接 window.open(undefined) 打开空白页）` | 含空串防御业务规则，保留“解约地址为空时提示不跳转”语义 |
| C6 | `src/modules/signature/views/SignFlowManageView.vue:175` | `signature` | `* 旧 :416-429 showFlow 硬编码 window.open('#' + flowPath + wfInstId, '流程详情')；` | `T-0086` 接入 `openAppRoute` 时同步更新注释 |

#### 表 1.2-C：`window.location` / `location.*`、`window.close`、`history.*`、`document.title` 与关联锚点明细表

| 子维度 | 精确位置（`文件:行`） | `src/core/` 内 | 原始代码片段 | 跨端 / CSP 风险评估 | 目标卡与替换方案 |
| --- | --- | :---: | --- | --- | --- |
| `location.*` (#1) | `src/core/feedback/payloadBuilder.ts:172` | 是 | `const winPathname = hasWindow && window.location ? window.location.pathname : '/'` | 在桌面 `file:///C:/Users/.../index.html` 下会将本机磁盘路径拼入反馈报文；在 `capacitor://localhost` 下恒为 `'/'` | `T-0082`：改调 `getCurrentPathname(router)`（非 `http(s):` 协议下返回路由路径，绝不泄露物理路径） |
| `location.*` (#2,#3) | `src/api/file/index.ts:100-101` | 否 | `? window.location.origin \|\| \`\${window.location.protocol}//\${window.location.hostname}\${window.location.port ? \`:\${window.location.port}\` : ''}\`` | **跨端死链根源**：在 `capacitor://localhost` / `file://` 下产出本地包协议地址，且在 `/next/` 灰度下丢 `/next` 子路径 | `T-0082`：收口至 `resolveWebAppBaseUrl()`，且 App 壳内预览/下载直接走 `openProtectedFilePreview` |
| `location.*` (#4,#5) | `src/components/FeedbackDialog/FeedbackDialog.vue:60-61` | 否 | `if (typeof window !== 'undefined' && window.location) { return window.location.pathname \|\| '/' }` | 同 `payloadBuilder.ts:172`，暴露本地包物理路径 | `T-0082`：改调 `getCurrentPathname(router)` |
| `window.close` | 全仓 `src/**`（`0` 处） | — | 无 | 零存量债务 | `T-0087` 门禁锁死 |
| `history.*` (#1) | `src/app/router.ts:9,395` | 否 | `history: createWebHashHistory(import.meta.env.BASE_URL)` | 未暴露 `VITE_ROUTER_MODE` 配置项 | `T-0082`：`resolveRouterHistory()`（默认 `'hash'`，支持受控切换 `'history'` 并在 `file:`/原生壳自动保底 `'hash'`） |
| `history.*` (#2) | `src/flow/composables/useFlowActionController.ts:49-50` | 否 | `if (typeof window !== 'undefined' && window.history) { window.history.go(-1) }` | 从 App 推送深链首屏直达审批单时历史栈为 1，`go(-1)` 无响应或直接退出移动端 WebView | `T-0082`：`navigateBack(router, '/flow/waitdeal')` |
| `history.*` (#3) | `src/modules/flow/hr-staff/composables/useHrStaffFlowBase.ts:112-113` | 否 | `if (typeof window !== 'undefined' && window.history) { window.history.go(-1) }` | 同上，重复手写 `window.history.go(-1)` | `T-0085`：`navigateBack(router, '/flow/waitdeal')` |
| `history.*` (#4~#8) | `src/modules/info/views/InfoDetailView.vue:42`<br/>`src/modules/info/views/InfoUpdateView.vue:173`<br/>`src/modules/profile-entrust/views/MyProfileDetailView.vue:120`<br/>`src/modules/project-core/views/ProjectDetailView.vue:249`<br/>`src/modules/project-core/views/ProjectEditView.vue:172` | 否 | `window.history.length <= 1`（后两处未加 `typeof window` 守卫） | 浏览器同标签页从外站进入 OA 时 `window.history.length > 1`，调 `router.back()` 会跳出 OA 站点！应改读 `router.options.history.state?.back` | `T-0086`：全部收口至 `navigateBack(router, fallbackRoute)` |
| `history.*` (#9~#11) | `src/modules/performance-v1/composables/form-editor/useFormDesigner.ts:378`<br/>`src/modules/performance-v1/views/MyPerformanceReportView.vue:393,414` | 否 | `window.history.back()`（1 处）、裸 `history.back()`（2 处） | 无站内历史栈兜底，深链打开提交后无法返回列表 | `T-0087`：全部收口至 `navigateBack(router, fallbackRoute)` |
| `document.title` (#1~#3) | `src/app/router.ts:420,422`<br/>`src/modules/auth/views/LoginView.vue:241`（另 `index.html:6` `<title>`） | 否 | `document.title = \`\${entName}OA协同平台\`` 等 3 处 | 桌面端 Tauri / Electron 需同步原生窗口标题栏，无 DOM 测试需安全守卫 | `T-0082`（`router.ts`）+ `T-0086`（`LoginView.vue`）：统一调 `setPageTitle(...)` |
| `<a target="_blank">`（8 处） | `src/layouts/components/SidebarMenuNode.vue:34`<br/>`src/flow/dynamic-form/widgets/UploadWidget.vue:153`<br/>`src/modules/flow/project-bid/components/bid-detection/BidUrlLink.vue:24`<br/>`src/modules/flow/reimburse/components/InvoiceUploadSection.vue:5,8,14`<br/>`src/modules/bid-detection/components/BidProjectFormSection.vue:271`<br/>`src/modules/crm-hr/components/ContractTplPanel.vue:113` | 否 | 外链锚点 6 处（其中 `BidUrlLink.vue:24` 与 `BidProjectFormSection.vue:271` 写为 `target="_Blank"` 且**漏写 `rel="noopener noreferrer"`**）+ 文件直链锚点 2 处 | App 容器内点击外链若在当前 WebView 跳转会丢失未保存表单；文件直链在 WebView 内无法落盘 | `T-0082`/`83`/`85`/`86`：外链补 `rel="noopener noreferrer"` 并绑 `@click.prevent="openExternalUrl(...)"`；文件直链改调 `openProtectedFilePreview` / `downloadAndSaveBlob` |
| `<a href="javascript:;">`（5 处） | `src/modules/flow/hr-staff/components/regular-social/RelevanceFlowSection.vue:41`<br/>`src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreDetailPanel.vue:107`<br/>`src/modules/performance-v2-eval/components/selfForm/SelfFormWorkArea.vue:144`<br/>`src/modules/performance-v2-eval/views/EvaluatorScoreView.vue:155,171` | 否 | `<a ... href="javascript:;" @click="...">`（未加 `.prevent`） | **真实 HTTP CSP `script-src 'self'` 必触发内联脚本违规报错** | `T-0085`（1 处）+ `T-0087`（4 处）：移除 `href="javascript:;"`，改用 `<button type="button">` 或 `<el-link>` |

---

### 1.3 文件、二进制与剪贴板耦合全景表（`<a download>` / `createObjectURL` / `FileReader` / `Blob` / `clipboard`）

| 作用域 | 精确位置（`文件:行`） | 命中 API | 原始代码片段 | 跨端兼容性评估与改造口径 | 目标卡 |
| :---: | --- | --- | --- | --- | :---: |
| `src/core/` 内 | `src/core/http/transfer.ts:69-79` | `URL.createObjectURL` + `document.createElement('a')` + `.download` + `URL.revokeObjectURL` | `const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.download = filename; anchor.click(); URL.revokeObjectURL(url)` | **移动端高危失效点**：iOS WKWebView 与 Android WebView 默认忽略 `<a download="blob:...">` 点击（静默无反应）；且 Web 端同步紧接 `revokeObjectURL` 在 Safari/Firefox 大文件下有提前吊销竞态 | `T-0082`：下沉至 `platform/file.ts` 的异步 `saveBlob(blob, filename): Promise<void>`（Web 端微任务延迟释放，原生壳接管写盘/分享面板） |
| `src/core/` 内 | `src/core/http/transfer.ts:207` | `saveBlobAsFile(result.blob, result.filename)` | `downloadAndSaveBlob` 内部同步调用 `saveBlobAsFile` | 改为 `await saveBlobAsFile(result.blob, result.filename)`，使全仓 `src/api/**` 下 **`16` 个文件共 `55` 处** `downloadAndSaveBlob` 调用零改动自动获得异步落盘等待能力 | `T-0082` |
| `src/core/` 内 | `src/core/http/transfer.ts:133,137` | `new FileReader()` | `reader.readAsText(blob)`（`blob.text()` 缺失时的 JSON 错误包读取兜底） | 标准 W3C File API，WKWebView / Chromium WebView 100% 原生支持 | 保持现状 |
| `src/core/` 内 | `src/core/watermark/index.ts:62,82` | `document.createElement('canvas')` + `canvas.toDataURL('image/png')` | 生成用户名防泄密水印平铺图案 | WebView 100% 原生支持；生产 CSP 须确保 `img-src 'self' data: blob:` 放行 `data:` 与 `blob:` | `T-0083`（CSP 基线） |
| `src/core/` 外 | `src/api/performance-v2-hr/summary.ts:284,294` | `saveBlobAsFile(download.blob, download.filename)` | `exportSummaries` 内分步调 `await downloadBlob(...)` 后同步调 `saveBlobAsFile(...)` | **全仓唯一绕过 `downloadAndSaveBlob` 直接调 `saveBlobAsFile` 的外部点**！须补 `await` 等待原生分享/写盘完成 | `T-0087` |
| `src/core/` 外 | `src/modules/flow/reimburse/utils/compressImage.ts:21,23,37,53` | `new FileReader()` + `new Image()` + `canvas.toBlob` | 客户端上传前纯内存 JPEG 等比压缩（`LI-062`） | 纯内存图像重采样（已有 `typeof window === 'undefined'` 守卫），现代 WebView 100% 原生支持，严守防过度设计保持自治 | 保持现状 |
| 全仓 `src/**` | — | `<a download>` / `navigator.clipboard` / `document.execCommand` | 实测均为 **`0` 处** | 零存量债务，在 `T-0087` 建立静态门禁防止日后回退 | `T-0087` |

---

### 1.4 网络与服务端地址静态固化、同源假设及会话生命周期耦合表

| 序号 | 精确位置（`文件:行`） | `src/core/` 内 | 耦合特征 | 原始代码 / 架构现状 | 跨端与安全隐患诊断（含后端源码实证） | 目标卡 |
| :---: | --- | :---: | --- | --- | --- | :---: |
| 1 | `src/core/http/instance.ts:85` | 是 | 模块顶层静态固化 `baseURL` + 硬编码 `'/oa'` | `baseURL: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) \|\| '/oa'` | **P0 跨端阻断点**：模块加载时一次性锁死 `httpClient.defaults.baseURL`；在 `file://` / `tauri://` / `capacitor://` 下相对 `'/oa'` 必败，且无法在 App 登录页动态切换集团/分子公司私有化后端服务器地址 | `T-0082` |
| 2 | `src/api/file-url.ts:19` | 否 | 静态 `VITE_API_BASE_URL` + 硬编码 `'/oa'` | `const base = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) \|\| '/oa'` | 被 `buildFileUrlById`、`buildFileUrlByPath`、`buildOnlinePreviewUrl`、`buildAuthorizedFileDownloadUrl` 复用，动态换服后文件/预览地址仍指向编译期旧基址 | `T-0082` |
| 3 | `src/api/management/index.ts:61` | 否 | 静态 `VITE_MANAGEMENT_API_BASE_URL` | `const raw = (import.meta.env.VITE_MANAGEMENT_API_BASE_URL as string \| undefined) ?? ''` | 遗留 PHP 子服务（`LI-110`①）未配时回退空串走相对路径 `'/management_*.php'`，在原生壳 `tauri://localhost` 下指向本地包失败，须支持从 `RuntimeConfigAdapter` 动态解析 | `T-0082` |
| 4 | `src/core/storage/index.ts:89`<br/>`src/app/router.ts:395`<br/>`src/core/feedback/payloadBuilder.ts:171` | 混合 | `VITE_STORAGE_ENV` / `BASE_URL` | 读取编译期存储环境名与公共基础路径 | 统一收口至 `platform/storage.ts`、`resolveRouterHistory()` 与 `resolvePublicAssetUrl()`（另 `vite.config.ts:9,12,33` 仅作用于本地开发代理，保留不变） | `T-0082` |
| 5 | 全仓 `withCredentials`（`0` 处）↔ 后端 `OAuth2Filter.java:34-35,84-87,128-138`、`WebMvcConfigurer.java:78-88` | 横切 | 同源 Cookie 隐式假设核查 | 前端 `0` 处 `cookie`/`withCredentials`；后端优先读 Header `token` 并返回 `Access-Control-Allow-Origin: *` | **天然支持无 Cookie 跨源鉴权**；注意前端严禁误开 `withCredentials: true`（与后端 `*` 冲突会触发 CORS 阻断）；后端 `SysLoginController.java:97-116` `captcha.jpg` 虽写 Shiro Session，但 `login`（`:152-211`）未校验且前端未调用 | 保持无 Cookie + 第 5 节归档 |
| 6 | `src/core/http/instance.ts:94-119,192-239` + `src/stores/auth.ts:309-340` | 混合 | 登出/切服在途请求取消缺口（全仓 `AbortController` = `0` 处） | 退出登录、401 被动踢出（后端 `SmUserTokenServiceImpl.java:66` 单 `userId` 覆盖）或切服时未取消慢请求 | 在途旧请求晚到会回写污染新登录账号状态；且 `instance.ts:192` 错误拦截器未识别 `ERR_CANCELED`，须配套静默放行守卫防误弹红框 | `T-0082` |
| 7 | `src/core/polling/useMessagePolling.ts:51,110-126` | 是 | 轮询跨会话竞态 + 音频 `'/media'` 根路径硬编码 | `:51` `baseUrl = '/media'`；`:110` `await fetchNewestMsg()` 返回后未核验会话代数 | ① `/next/` 灰度或 `file://` 本地包下 `'/media'` 偏离 `${BASE_URL}media`；② 快速切岗/换号时上一会话在途轮询返回会误播提示音 | `T-0082` |

---

### 1.5 受保护媒体资源加载全景表（精确区分 `anon` `/dlfile/**` vs `oauth2` `/dlid/**`）

> **后端双通道鉴权源码实证**：  
> - **公开静态通道 `/dlfile/**`（`anon`）**：`ShiroConfig.java:86` 配为 `anon`，`FileServlet.java:23,34-57` 直接输出磁盘文件字节流并附 `Access-Control-Allow-Origin: *`，**完全不读取、不校验 `token`**！现 `buildFileUrlByPath` 沿袭旧 `util.js:246-259` 冗余拼接 `?token=` 属无效凭据暴露。  
> - **受保护文件通道 `/dlid/{fileId}/{down}`（`oauth2`）**：落入 `ShiroConfig.java:107` `/** = oauth2`；`OAuth2Filter.java:128-138` 优先读 Header `"token"`，未授权时 `:78-95` 返回 **HTTP 200 + `application/json` 错误体**（故 `useProtectedFileObjectUrl` 必须拦截 `application/json` Blob 防假图片！）。

| 编号 | URL 构造位置（`文件:行`） | 媒体/链接载体位置（`文件:行`） | 所属模块 | 后端通道 | 现存缺陷与跨端隐患 | 目标卡与改造方案 |
| :---: | --- | --- | --- | --- | --- | --- |
| M1 | `src/layouts/components/AppSidebar.vue:156` `buildFileUrlById(logoId, token)` | `src/components/BrandMark.vue:3-9` `<img :src="logoUrl" />` | `layouts` + `components` | `/dlid/**`（`oauth2`） | DOM 暴露 `?token=`，App 壳内相对 `/oa/dlid` 失效 | `T-0082`：`useProtectedFileObjectUrl(() => authStore.userInfo?.logoId)` |
| M2 | `src/layouts/components/AppTopbar.vue:236` `buildFileUrlById(avatarId, token)` | `src/layouts/components/AppTopbar.vue:128-134` `<img :src="avatarUrl" />` | `layouts` | `/dlid/**`（`oauth2`） | 暴露 `?token=`，与个人中心同屏重复拉取同一头像 | `T-0082`：`useProtectedFileObjectUrl(() => authStore.userInfo?.avatarId)` |
| M3 | `src/modules/personal/views/CurrUserView.vue:38` `buildFileUrlById(avatarId, token)` | `CurrUserLoginInfo.vue:41` `<img>` + `CurrUserView.vue:176,180` 两处 `<img>`（共 3 处） | `personal` | `/dlid/**`（`oauth2`） | 单页 3 处 `<img>` 暴露 `?token=` 且跨端相对路径失效 | `T-0086`：`useProtectedFileObjectUrl(() => currUser.value.avatarId, { fallbackUrl: DEFAULT_AVATAR_SVG })`（命中顶栏同一 LRU 缓存） |
| M4 | `src/modules/crm-hr/components/StaffInfoFormPane.vue:54` `buildFileUrlById(form.imageId, token)` | `src/modules/crm-hr/components/StaffInfoFormPane.vue:292` `<img :src="avatarPreviewUrl" />` | `crm-hr` | `/dlid/**`（`oauth2`） | 员工抽屉证件照暴露 `?token=` 且跨端失效 | `T-0086`：`useProtectedFileObjectUrl(() => form.imageId)`（切行/关闭自动释放） |
| M5 | `src/modules/system/ent-config/components/EntEditDialog.vue:98,125` `buildFileUrlById(form.logoId)` / `buildFileUrlById(first.fileId)` | `src/modules/system/ent-config/components/EntEditDialog.vue:244` `<img :src="logoPreviewUrl" />` | `system` | `/dlid/**`（`oauth2`） | **【现网实锤缺陷】两处均漏传第二参 `token`**，请求 `/dlid` 被 `OAuth2Filter` 拦截返 JSON，导致企业编辑弹窗 LOGO 在 Web 端即 100% 裂图！ | `T-0087`：`const { url: logoPreviewUrl } = useProtectedFileObjectUrl(() => form.logoId)`，一举修复现网裂图与跨端加载 |
| M6 | `src/flow/dynamic-form/widgets/UploadWidget.vue:88` `url: buildFileUrlById(first.fileId, currentToken())` | `UploadWidget.vue:133` `<el-image :src="item.url" :preview-src-list="[item.url]" />` + `:153` `<a :href="item.url" target="_blank">` | `flow` | `POST /upload` 含 `filePath`（`/dlfile` `anon`）与 `fileId`（`/dlid` `oauth2`） | **【P0 安全与裂图】**将当前人 `?token=` 拼入表单 JSON 落库，跨用户泄密且 2h 过期裂图 | `T-0083` + `T-0085`：落库模型剥离 `?token=`；图片走去 token 的 `buildFileUrlByPath` 或子项 `useProtectedFileObjectUrl`，链接走 `openProtectedFilePreview` |
| M7 | `src/flow/dynamic-form/widgets/RichEditorWidget.vue:79` `insertFn(buildFileUrlById(first.fileId, currentToken()))` | wangEditor 正文 `<img src="...">`（落库 HTML） | `flow` | `POST /upload` 返回 `filePath` 对应 `/dlfile/**`（`anon`） | **【P0 安全与裂图】**旧 `Quilleditor.vue:317` 实走无 token 静态通道；新仓误拼 `?token=` 落库 | `T-0083`：改用无 token 的 `buildFileUrlByPath(first.filePath)`（对齐后端 `ShiroConfig.java:86` `anon`） |
| M8 | `src/modules/info/components/OaRichText.vue:84` `insertFn(buildFileUrlById(first.fileId, currentToken()))` | 新闻公告富文本 `<img src="...">`（落库 HTML） | `info` | `POST /upload` 返回 `filePath` 对应 `/dlfile/**`（`anon`） | **【P0 安全与裂图】**发布人 `?token=` 随公告广播全员，2h 后全员裂图 | `T-0083`：改用无 token 的 `buildFileUrlByPath(first.filePath)` |
| M9 | `src/modules/flow/publish-info/composables/useRedHeadFileForm.ts:276` `buildFileUrlById(item.fileId, token)` | 同文件 `:278` `window.open` #10 | `flow/publish-info` | `/dlid/**`（`oauth2`） | 见表 1.2-A 序号 10 | `T-0085`：`openProtectedFilePreview({ fileId: item.fileId, fileName: item.fileName, mode: 'download' })` |
| M10 | `src/modules/drp-material/components/GoodsQrCodeDialog.vue:38` `buildFileUrlByPath(\`/imgGoods/\${goodsId}.jpg\`, props.token)` | `GoodsQrCodeDialog.vue:55` `<img :src="imgPath" />` | `drp-material` | `/dlfile/**`（`anon`） | 对公开二维码冗余拼 `?token=` 暴露令牌，且静态基址不支持换服 | `T-0082`（`buildFileUrlByPath` 剥离 `?token=` + 动态基址）+ `T-0086`（移除冗余 `token` 传参） |
| M11 | `src/modules/crm-hr/components/ContractTplPanel.vue:51` `buildFileUrlByPath(row.filePath, token)` | `ContractTplPanel.vue:113` `<a :href="fileDownloadUrl(row)" target="_blank">` | `crm-hr` | `/dlfile/**`（`anon`） | 冗余拼 `?token=`，且 WebView 内 `<a target="_blank">` 无法落盘保存模板 | `T-0082` + `T-0086`：去除 `token` 传参，点击改走 `downloadAndSaveBlob` / `openExternalUrl` |

---

### 1.6 打印、DOM 动态 `<script>` 注入与硬件/BOM 探针盘点表

| 作用域 | 精确位置（`文件:行`） | 探针 / API | 原始代码特征 | 跨端与严格 CSP 评估 | 目标卡与处置口径 |
| :---: | --- | --- | --- | --- | --- |
| `src/core/` 内 | `src/core/lodop/index.ts:20-23,35-37` | `navigator.userAgent` + `isMobileDevice()` 硬短路 | `if (isMobileDevice()) return { ok: false, reason: 'mobile_unsupported' }` | 在进入任何可扩展打印桥前按 UA（含 `iPad|iPhone|Android`）直接短路，阻断移动/平板 App 壳注入原生 PDF 打印能力 | `T-0082`：迁入 `platform/print.ts`，**将自定义 `PrintAdapter.print` 置于 `isMobileDevice()` 之前优先分发**；纯移动 H5 未注入适配器时原样返回 `mobile_unsupported`（兼容 D14） |
| `src/core/` 内 | `src/core/lodop/index.ts:87,98,142` | `document.createElement('script')` 本地端口探测 | 向 `document.head` 动态插入 `http://localhost:8000/18000/CLodopfuncs.js?priority=1` | **【生产级 CSP 硬阻断点】**直接违反 `script-src 'self'`，在 HTTPS 下触发 Mixed Content / 本地网络扫描拦截；且全仓 32 处调用 `0` 处传 `preferCLodop` | `T-0082`：增设显式开关 `enableCLodopProbe`（**默认 `false` 关闭动态 `<script>` 注入**，仅做零副作用 `window.getCLodop` 内存检查） |
| `src/core/` 内 | `src/core/lodop/index.ts:59-69` | `window.print()` + `beforeprint`/`afterprint` | 标准桌面浏览器打印（监听器在 `finally` 中对称卸载） | 保留为 Web 默认实现，桌面壳可通过 `PrintAdapter` 覆写 | `T-0082` |
| `src/core/` 外 | `src/flow/composables/useFlowActionController.ts:333`、`InfoUpdateView.vue:168` 及 `30` 个流程 `use*Form.ts`（共 `32` 处） | `printWithFallback(...)` | 全部统一从 `@/core/lodop` 导入，全仓 `0` 处私调 `window.print()` | `src/core/lodop/index.ts` 重导出 `../platform/print` 后，32 处外部调用点零改动无感升级 | `T-0082` |
| 全仓 `src/**` | `payloadBuilder.ts:178`（`userAgent`）、`FlowShell.vue:199` & `homePresentation.ts:196`（`matchMedia` `2` 处）、`useSlidingIndicator.ts` / `OaChart.vue` / `FlowDiagramCanvas.vue` / `FlowHallFilterBar.vue` / `useScoreActionBar.ts`（`ResizeObserver` `5` 文件）、`watermark/index.ts`（`MutationObserver` `1` 文件） | 标准观察器与无障碍媒体查询 | 均已具备 `typeof ... !== 'undefined'` 守卫与组件卸载 `disconnect()` 清理（`IntersectionObserver` 为 `0` 处） | 现代桌面/移动 WebView 100% 原生支持，无需包装冗余抽象 | 保持现状 |

---

### 1.7 交互可达性（纯 `:hover` 控件）、视口高度（`100vh` vs `100dvh`）与安全区 / 标题栏预留盘点表

#### 表 1.7-A：触控可达性盘点（模板 `@mouseenter` 门控 `0` 处；CSS `:hover` 透明度翻转共 `4` 处）

| 序号 | 精确位置（`文件:行`） | 关联组件与选择器 | 默认态 → `:hover` 态 | 触屏平板/手机与键盘焦点可达性评估 | 目标卡与修复规格 |
| :---: | --- | --- | --- | --- | --- |
| 1 | `src/modules/home/components/home-flow-center-card.scss:318-319`（翻转于 `:160-163`） | `HomeFlowCenterCard.vue:106-119` 首页待办/已办行右侧 `.queue-action-btn`（「办理」/「查看」） | `opacity: 0; transform: translateX(6px)` → `.flow-task-item:hover` 下 `opacity: 1`（缺 `:focus-visible`） | **高（P1）**：触屏设备无 `:hover` 导致右侧主行动按钮永久隐身且留出 48px 空白；键盘 `Tab` 聚焦亦不可见 | `T-0086`：补 `:focus-visible` 显形，并加 `@media (hover: none), (pointer: coarse) { .queue-action-btn { opacity: 1; transform: none; } }` |
| 2 | `src/modules/flow/center/components/flow-category-launch-grid.scss:493-494`（翻转于 `:417-434`） | `FlowCategoryLaunchGrid.vue` 新建流程磁贴右侧 `.tile-arrow` 启动箭头 | `opacity: 0; transform: translateX(-6px)` → `:hover, :focus-visible` 下 `opacity: 1` | **中（P2）**：整卡可点无功能阻断，但触屏端右侧 24px 引导箭头永久隐身留白 | `T-0085`：`@media (hover: none), (pointer: coarse)` 下置 `.tile-arrow { opacity: 0.78; transform: none; }` |
| 3 | `src/components/table/OaTable.vue:221-228` | 通用表格行链接按钮 `.el-button.is-link` | 默认 `opacity: 0.84` → 行 `:hover` 下 `opacity: 1` | **低（已可达）**：默认 `0.84` 清晰可点，可在粗指针媒体查询下直接置 `1` | `T-0082`（可选增强） |
| 4 | `src/modules/flow/center/components/FlowHallPinnedSection.vue:288-291,327` | 置顶流程卡装饰背景图标 `.pinned-card-bg`（`aria-hidden`） | `opacity: 0.08` → `0.14` | **无风险**：纯装饰背景图形，非交互控件 | 无需修改 |

#### 表 1.7-B：视口高度单位（`vh` / `dvh`）全仓 31 处盘点表（16 处已就绪，15 处待补 `dvh` 或修正）

| 状态 | 精确位置（`文件:行`） | 当前声明 | 跨端动态视口（地址栏/软键盘伸缩）评估与处置规格 | 目标卡 |
| :---: | --- | --- | --- | :---: |
| 已就绪（16 处） | `src/core/watermark/index.ts:40,43-45`（4 处 JS `CSS.supports` 探测）；`src/layouts/AppShell.vue:114-115,125-126`（4 处）；`src/app/views/NotLoginPreviewView.vue:267-268`（2 处）；`src/modules/auth/views/login-view.scss:8-9`（2 处）；`NoAuthView.vue:51-52`（2 处）；`Page404View.vue:47-48`（2 处） | 均已采用 `min-height: 100vh; min-height: 100dvh;` 双行渐进增强或 `CSS.supports` 动态择优 | 100% 兼容旧内核回退与现代 WebView 动态视口 | 无需修改 |
| 待修正（1 处） | `src/app/views/UnderConstructionView.vue:54` | `min-height: 100vh;`（嵌套在 `AppShell` `.content` 内） | 嵌套于顶栏下方仍写 `100vh` 必产生整页多余滚动条 → 改为扣减 `--topbar-effective-height` 与内边距的 `100vh` + `100dvh` 双声明 | `T-0082` |
| 待补 `dvh`（6 处） | `src/modules/auth/views/login-view-responsive.scss:44`（`38vh`）；`src/modules/personal/views/ChangePwdView.vue:174`（`calc(100vh - 140px)`）；`src/modules/licence/components/LicenceManEditDialog.vue:227`（`62vh`）；`src/modules/project-contract/components/ConbookEditDialog.vue:232`（`62vh`）、`ContractRegisterEditDialog.vue:267`（`62vh`）、`ContractStandingEditDialog.vue:219`（`64vh`） | 单写 `vh` 未附 `dvh` | 移动端/平板软键盘弹出或地址栏展开时弹窗滚动区易被遮挡 → 在原 `vh` 下一行紧随追加等值 `dvh` 声明 | `T-0086` |
| 待补 `dvh`（3 处）+ 低敏保留（5 处） | `src/modules/performance-v2-settings/components/departments/DepartmentConfigEditorDialog.vue:365,374`（2 处 `calc(100vh - 170px)`）；`TemplateDesignerDialog.vue:402`（`calc(96vh - 150px)`）；另 `<el-dialog top="4vh|6vh|8vh">` 共 4 处（`PersonalResultFormViewDialog.vue:6`、`SummaryFormViewDialog.vue:6`、`TemplateDesignerDialog.vue:7`、`TemplateSourcePickerDialog.vue:7`）及注释/样式微偏移 | 前 3 处全屏级弹窗紧贴视口上下缘未配 `dvh`；后 4 处为 Element Plus `top` prop 顶部微距 | 前 3 处紧随追加 `calc(100dvh - ...)`（叠加安全区扣减）；4 处 `top` prop 偏移极小保持现状 | `T-0087` |

#### 表 1.7-C：异形屏安全区 `env(safe-area-inset-*)` 与桌面无边框标题栏拖拽区缺口表

| 精确位置（`文件:行`） | 涉及容器 | 现存状态与跨端遮挡隐患 | 目标卡 |
| --- | --- | --- | :---: |
| `index.html:5` | `<meta name="viewport">` | 已含 `viewport-fit=cover`（内容已延伸进刘海/灵动岛与底部横条区，CSS 必须接管四向安全区） | 已就绪 |
| `src/styles/tokens.scss:144-153` | `:root` 布局令牌 | 仅声明 `--topbar-height`，未定义任何 `--oa-safe-area-*` 或 `--oa-titlebar-inset-*`（注意 `pnpm check:colors` 强制拦截未注册 `--xxx` 变量！） | `T-0082` |
| `src/layouts/components/app-topbar.scss:6-19` & `AppTopbar.vue:6-175` | 顶部吸顶栏 `.app-topbar` | 固定 `60px`/`56px` 无顶部/左右安全区内边距，刘海与桌面 Overlay 交通灯/关闭钮直接遮挡顶栏；且未预留 `-webkit-app-region: drag` / 子按钮 `no-drag` | `T-0082` |
| `src/layouts/components/sidebar-menu.scss:24-50,283-287` | 左侧导航栏 `.app-sidebar` | `position: fixed; top: 0` 顶死状态栏/交通灯，`.sidebar-footer` 底部 `12px` 与 iPhone Home 横条重叠 | `T-0082` |
| `src/layouts/AppShell.vue:56-61,141-148` | `.content` 与水印 `stickyTop` | 水印 `stickyTop` 写死 `'var(--topbar-height)'`，须升级为 `'var(--topbar-effective-height)'`；`.content` 补左右安全区内边距 | `T-0082` |
| `src/flow/components/FlowActionBar.vue:153,223` & `flow-shell.scss:10` & `flow-hall-filter-bar.scss:5` | 流程吸底审批栏与大厅吸顶栏 | `FlowActionBar` 写为 `max(12px, env(safe-area-inset-bottom))`（在 `34px` 安全区上按钮 `0px` 紧贴系统横条易误触！应改为 `calc(12px + var(--oa-safe-area-bottom))`）；`flow-shell` `94px` 留白与 `hall-sticky-bar` `top` 均需叠加安全区令牌 | `T-0085` |

---

## 2. `src/core/platform/` 克制薄适配层精确 TypeScript 契约规格书（直供 `T-0082` 实施）

### 2.0 模块划分与克制性红线

`src/core/platform/` 严格限定为 **6 个正交职责模块 + 1 个轻量统一出口 `index.ts`**，零第三方重型包、零过度面向对象层级，每个文件有效代码均控制在 **`70 ~ 170` 行（严格 ≤ 200 行）**：

| 模块文件路径 | 核心职责与导出契约 | 预估有效行数 |
| --- | --- | :---: |
| `src/core/platform/index.ts` | 平台适配器单一事实源注册表、`configurePlatformAdapters(overrides)`、`getPlatformAdapters()`、`resetPlatformAdaptersForTest()` 及桶导出 | ~75 行 |
| `src/core/platform/runtime.ts` | `RuntimeConfigAdapter`、动态 `resolveApiBaseUrl()` / `setRuntimeApiBaseUrl()`、`resolveWebAppBaseUrl()`、`isNativeShellRuntime()`、会话级登出 `AbortController` 与清理钩子 | ~155 行 |
| `src/core/platform/storage.ts` | `PlatformStorageAdapter`、100% 保持同步签名的 `swStorage` 动态代理、启动前异步预热 `hydrateFromNativeSecureStorage()`、`sessionTempStorage`、跨标签同步桥 | ~160 行 |
| `src/core/platform/file.ts` | `FileTransferAdapter`、**异步 `saveBlob(blob: Blob, filename: string): Promise<void>`**、统一免登预览/下载收口 `openProtectedFilePreview(...)` | ~140 行 |
| `src/core/platform/navigation.ts` | `NavigationAdapter`、协议白名单外链 `openExternalUrl(url)`、单窗口降级 `openAppRoute(...)`、安全回退 `navigateBack(...)`、`getCurrentPathname`、`setPageTitle` | ~145 行 |
| `src/core/platform/protectedMedia.ts` | 轻量 `useProtectedFileObjectUrl(fileIdRef)` Composable（Header `token` 拉 `/dlid/` Blob + JSON 假图片拦截 + 64 条引用计数 LRU 缓存 + `onScopeDispose` 自动释放） | ~165 行 |
| `src/core/platform/print.ts` | 重构承接 `src/core/lodop/`：自定义 `PrintAdapter` **优先于 `isMobileDevice()` 分发**，C-Lodop `localhost:8000/18000` 动态脚本探测默认 `false` 关闭满足严格 CSP | ~165 行 |

---

### 2.1 `src/core/platform/index.ts` —— 单点注入注册中心与桶导出

```ts
import {
  createWebRuntimeConfigAdapter,
  resetRuntimeStateForTest,
  type RuntimeConfigAdapter
} from './runtime'
import {
  createWebPlatformStorageAdapter,
  resetPlatformStorageForTest,
  type PlatformStorageAdapter
} from './storage'
import { createWebFileTransferAdapter, type FileTransferAdapter } from './file'
import { createWebNavigationAdapter, type NavigationAdapter } from './navigation'
import { createWebPrintAdapter, resetPrintStateForTest, type PrintAdapter } from './print'
import { clearProtectedMediaCache } from './protectedMedia'

export interface PlatformAdapters {
  runtime: RuntimeConfigAdapter
  storage: PlatformStorageAdapter
  file: FileTransferAdapter
  navigation: NavigationAdapter
  print: PrintAdapter
}

export interface PlatformAdapterOverrides {
  runtime?: Partial<RuntimeConfigAdapter>
  storage?: Partial<PlatformStorageAdapter>
  file?: Partial<FileTransferAdapter>
  navigation?: Partial<NavigationAdapter>
  print?: Partial<PrintAdapter>
}

function createDefaultPlatformAdapters(): PlatformAdapters {
  return {
    runtime: createWebRuntimeConfigAdapter(),
    storage: createWebPlatformStorageAdapter(),
    file: createWebFileTransferAdapter(),
    navigation: createWebNavigationAdapter(),
    print: createWebPrintAdapter()
  }
}

let activeAdapters: PlatformAdapters = createDefaultPlatformAdapters()

/** 壳工程在 mount 前单点调用，按需覆盖子适配器方法，未传入项自动沿用 Web 零成本默认实现 */
export function configurePlatformAdapters(overrides: PlatformAdapterOverrides): void {
  activeAdapters = {
    runtime: { ...activeAdapters.runtime, ...overrides.runtime },
    storage: { ...activeAdapters.storage, ...overrides.storage },
    file: { ...activeAdapters.file, ...overrides.file },
    navigation: { ...activeAdapters.navigation, ...overrides.navigation },
    print: overrides.print
      ? {
          ...activeAdapters.print,
          ...overrides.print,
          isCustomAdapter:
            overrides.print.isCustomAdapter ??
            (Boolean(overrides.print.print) || Boolean(activeAdapters.print.isCustomAdapter))
        }
      : activeAdapters.print
  }
}

export function getPlatformAdapters(): Readonly<PlatformAdapters> {
  return activeAdapters
}

/** 供 Vitest 单元测试在 afterEach 中一键复位全部平台适配器与缓存状态 */
export function resetPlatformAdaptersForTest(): void {
  clearProtectedMediaCache()
  resetRuntimeStateForTest()
  resetPlatformStorageForTest()
  resetPrintStateForTest()
  activeAdapters = createDefaultPlatformAdapters()
}

export * from './runtime'
export * from './storage'
export * from './file'
export * from './navigation'
export * from './protectedMedia'
export * from './print'
```

---

### 2.2 `src/core/platform/runtime.ts` —— 动态换服 `resolveApiBaseUrl()` 与全局登出 `AbortController`

```ts
import { getPlatformAdapters } from './index'

export type RuntimeShellKind = 'web' | 'tauri' | 'electron' | 'capacitor'
export type SubServiceKey = 'management'

export interface RuntimeConfigAdapter {
  readonly shell: RuntimeShellKind
  getApiBaseUrl: () => string | null | undefined
  setApiBaseUrl?: (url: string | null) => void | Promise<void>
  getSubServiceBaseUrl?: (service: SubServiceKey) => string | null | undefined
  getPublicBaseUrl: () => string
}

const DEFAULT_WEB_API_BASE = '/oa'
const NATIVE_PROTOCOLS = new Set(['file:', 'tauri:', 'capacitor:', 'app:'])

let runtimeApiBaseUrlOverride: string | null = null
let sessionController: AbortController = new AbortController()
let sessionEpoch = 0
const sessionCleanupHooks = new Set<(reason: string) => void>()

function trimTrailingSlash(url: string): string {
  const trimmed = url.trim()
  return trimmed.length > 1 && trimmed.endsWith('/') ? trimmed.replace(/\/+$/, '') : trimmed
}

/** 仅允许单斜杠同源相对路径（阻断 '//' 与 '/\'）或合法的 http(s):// 绝对网关地址 */
export function isValidApiBaseUrl(raw: string): boolean {
  const val = raw.trim()
  if (!val) return false
  if (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) return true
  try {
    const parsed = new URL(val)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function createWebRuntimeConfigAdapter(): RuntimeConfigAdapter {
  return {
    shell: 'web',
    getApiBaseUrl: () =>
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || null,
    getSubServiceBaseUrl: (service) =>
      service === 'management'
        ? (typeof import.meta !== 'undefined' &&
            (import.meta.env?.VITE_MANAGEMENT_API_BASE_URL as string | undefined)) ||
          ''
        : '',
    getPublicBaseUrl: () =>
      (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
  }
}

/** 每次 HTTP 请求拦截器与文件 URL 拼接实时调用，严禁模块顶层缓存 */
export function resolveApiBaseUrl(): string {
  const runtime = getPlatformAdapters().runtime
  const candidate =
    runtimeApiBaseUrlOverride ||
    runtime.getApiBaseUrl() ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
    DEFAULT_WEB_API_BASE
  return trimTrailingSlash(candidate)
}

/** 支持打包后在 App 登录页动态切换私有化服务器地址，切换时自动取消旧网关在途请求 */
export async function setRuntimeApiBaseUrl(nextUrl: string | null): Promise<void> {
  if (nextUrl !== null && nextUrl.trim() !== '') {
    if (!isValidApiBaseUrl(nextUrl)) {
      throw new Error('非法的服务器地址格式，仅支持 http(s):// 或单斜杠相对路径')
    }
    runtimeApiBaseUrlOverride = trimTrailingSlash(nextUrl)
  } else {
    runtimeApiBaseUrlOverride = null
  }
  abortInFlightOnLogout('api-base-url-switched')
  await getPlatformAdapters().runtime.setApiBaseUrl?.(runtimeApiBaseUrlOverride)
}

export function isNativeShellRuntime(): boolean {
  const runtime = getPlatformAdapters().runtime
  if (runtime.shell !== 'web') return true
  if (typeof window === 'undefined') return false
  const protocol = window.location?.protocol || ''
  if (NATIVE_PROTOCOLS.has(protocol)) return true
  return '__TAURI_INTERNALS__' in window || 'Capacitor' in window
}

/** 解析当前 Web 应用带子路径（如 /next/）的完整基址，修复免登预览页丢失 /next/ 问题 */
export function resolveWebAppBaseUrl(): string {
  const pubBase = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const normalizedBase = pubBase.endsWith('/') ? pubBase : `${pubBase}/`
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    return `${window.location.origin}${normalizedBase}`
  }
  return normalizedBase
}

export function resolvePublicAssetUrl(relativePath: string): string {
  const pubBase = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const normalizedBase = pubBase.endsWith('/') ? pubBase : `${pubBase}/`
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`
}

export function getSessionAbortSignal(): AbortSignal {
  return sessionController.signal
}

export function getSessionEpoch(): number {
  return sessionEpoch
}

export function onSessionCleanup(hook: (reason: string) => void): () => void {
  sessionCleanupHooks.add(hook)
  return () => sessionCleanupHooks.delete(hook)
}

export function abortInFlightOnLogout(reason: string = 'session-logout'): void {
  sessionEpoch += 1
  const previous = sessionController
  sessionController = new AbortController()
  try {
    previous.abort(reason)
  } catch {
    // 忽略重复 abort
  }
  for (const hook of sessionCleanupHooks) {
    try {
      hook(reason)
    } catch {
      // 单个钩子异常不阻断后续清理
    }
  }
}

export function resetRuntimeStateForTest(): void {
  runtimeApiBaseUrlOverride = null
  sessionEpoch = 0
  sessionController = new AbortController()
}
```

**`src/core/http/instance.ts` 对接规约**：移除 `axios.create` 顶层固化 `baseURL`；请求拦截器每次动态赋值 `config.baseURL = config.baseURL || resolveApiBaseUrl()` 与 `config.signal = config.signal ?? getSessionAbortSignal()`；响应错误拦截器首部判断 `axios.isCancel(error) || error.code === 'ERR_CANCELED'` 直接静默 `Promise.reject(error)`，严防登出瞬间误弹 `'网络请求异常！'`。

---

### 2.3 `src/core/platform/storage.ts` —— 零破测同步快路径 + 原生安全存储异步预热桥

> **防过度设计铁律（参见任务卡 §5.1）**：`swStorage.get()` 被 `src/stores/auth.ts`、`src/stores/setting.ts` 与 HTTP 请求拦截器同步调用，**绝对禁止将 `swStorage.get()` 改为异步 `Promise`**！本契约采用「内存镜像同步快路径 + Web `localStorage` 默认直通 + `main.ts` 挂载前 `await hydrateFromNativeSecureStorage()` 一次性预热 + 异步串行队列写穿透」，100% 零改动兼容 `6,252` 条单测，并严守 D15 / `LI-009` 仅清理当前 `_SW_<ENV>_` 前缀。

```ts
import {
  buildStorePrefix,
  createMemoryStorage,
  type SwStorageLike
} from '../storage'
import { getPlatformAdapters } from './index'

export interface NativeAsyncKVAdapter {
  loadPrefixEntries: (prefix: string) => Promise<Record<string, string>>
  setItem: (fullKey: string, rawValue: string) => Promise<void>
  removeItem: (fullKey: string) => Promise<void>
}

export interface ExternalStorageChange {
  key: string | null
  newValue: string | null
}

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface PlatformStorageAdapter {
  localBacking: SwStorageLike
  sessionBacking: SessionStorageLike & { clearTracked: () => void }
  nativeAsync?: NativeAsyncKVAdapter
  subscribeExternalChange: (listener: (change: ExternalStorageChange) => void) => () => void
}

let nativeMirrorStore: SwStorageLike | null = null
let writeQueue: Promise<void> = Promise.resolve()

function enqueuePersistTask(task: () => Promise<void>): void {
  writeQueue = writeQueue.then(task).catch(() => {
    // 原生层异步落盘失败静默降级，不阻塞 UI 主线程
  })
}

function getSafeWebLocalStorage(): SwStorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // 受限沙箱回退内存
  }
  return createMemoryStorage()
}

export function createSafeSessionBacking(): SessionStorageLike & { clearTracked: () => void } {
  const fallback = new Map<string, string>()
  const trackedKeys = new Set<string>()
  return {
    getItem(key: string): string | null {
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          return window.sessionStorage.getItem(key)
        }
      } catch {
        // ignore
      }
      return fallback.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      trackedKeys.add(key)
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(key, value)
          return
        }
      } catch {
        // ignore
      }
      fallback.set(key, value)
    },
    removeItem(key: string): void {
      trackedKeys.delete(key)
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(key)
        }
      } catch {
        // ignore
      }
      fallback.delete(key)
    },
    clearTracked(): void {
      for (const k of Array.from(trackedKeys)) {
        this.removeItem(k)
      }
    }
  }
}

export function createWebPlatformStorageAdapter(): PlatformStorageAdapter {
  return {
    localBacking: getSafeWebLocalStorage(),
    sessionBacking: createSafeSessionBacking(),
    subscribeExternalChange(listener) {
      if (typeof window === 'undefined') return () => {}
      const handler = (event: StorageEvent) => {
        listener({ key: event.key, newValue: event.newValue })
      }
      window.addEventListener('storage', handler)
      return () => window.removeEventListener('storage', handler)
    }
  }
}

/** App 启动挂载前（src/main.ts）一次性预热钩子：Web 下零延迟微任务返回；原生壳下批量载入安全键值至同步内存镜像 */
export async function hydrateFromNativeSecureStorage(envName?: string): Promise<void> {
  const { storage } = getPlatformAdapters()
  if (!storage.nativeAsync) {
    nativeMirrorStore = null
    return
  }
  const resolvedEnv =
    envName ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_STORAGE_ENV) ||
    'production'
  const prefix = buildStorePrefix(resolvedEnv)
  const initial = await storage.nativeAsync.loadPrefixEntries(prefix)
  const nativeAsync = storage.nativeAsync
  const memory = createMemoryStorage(initial)
  nativeMirrorStore = {
    getItem: (k) => memory.getItem(k),
    setItem: (k, v) => {
      memory.setItem(k, v)
      enqueuePersistTask(() => nativeAsync.setItem(k, v))
    },
    removeItem: (k) => {
      memory.removeItem(k)
      enqueuePersistTask(() => nativeAsync.removeItem(k))
    },
    key: (i) => memory.key(i),
    get length() {
      return memory.length
    }
  }
}

export function getActiveLocalBacking(): SwStorageLike {
  return nativeMirrorStore ?? getPlatformAdapters().storage.localBacking
}

/** 供 src/core/storage/index.ts 默认绑定的动态代理，防止导入期闭包过早捕获静态 localStorage */
export const dynamicLocalBacking: SwStorageLike = {
  getItem: (k) => getActiveLocalBacking().getItem(k),
  setItem: (k, v) => getActiveLocalBacking().setItem(k, v),
  removeItem: (k) => getActiveLocalBacking().removeItem(k),
  key: (i) => getActiveLocalBacking().key(i),
  get length() {
    return getActiveLocalBacking().length
  }
}

export const sessionTempStorage: SessionStorageLike & { clearTracked: () => void } = {
  getItem: (k) => getPlatformAdapters().storage.sessionBacking.getItem(k),
  setItem: (k, v) => getPlatformAdapters().storage.sessionBacking.setItem(k, v),
  removeItem: (k) => getPlatformAdapters().storage.sessionBacking.removeItem(k),
  clearTracked: () => getPlatformAdapters().storage.sessionBacking.clearTracked()
}

export function subscribeExternalStorageChange(
  listener: (change: ExternalStorageChange) => void
): () => void {
  return getPlatformAdapters().storage.subscribeExternalChange(listener)
}

export function resetPlatformStorageForTest(): void {
  nativeMirrorStore = null
  writeQueue = Promise.resolve()
  getPlatformAdapters().storage.sessionBacking.clearTracked()
}
```

---

### 2.4 `src/core/platform/file.ts` & `src/core/platform/navigation.ts` —— 异步文件流、免登预览收口与安全导航

#### 2.4.1 `src/core/platform/file.ts`（强制异步 `saveBlob` + 收口全部 27 处文件预览/下载 `window.open`）

```ts
import { downloadBlob } from '@/core/http/transfer'
import { getPlatformAdapters } from './index'
import { resolveApiBaseUrl, resolveWebAppBaseUrl } from './runtime'
import { openExternalUrl } from './navigation'

export type ProtectedFileAccessMode = 'preview' | 'download' | 'authorized-download'

export interface ProtectedFilePreviewParams {
  fileId: number | string | null | undefined
  fileName?: string
  mode?: ProtectedFileAccessMode
  reqId?: number | string
  token?: string | null
  staffId?: number | string | null
  entId?: number | string | null
  failOnMetadataError?: boolean
}

export type FileMetadataResolver = (fileId: number | string) => Promise<string>

export interface FileTransferAdapter {
  saveBlob(blob: Blob, filename: string): Promise<void>
  openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void>
}

let fileNameResolver: FileMetadataResolver | null = null

export function registerFileNameResolver(resolver: FileMetadataResolver): void {
  fileNameResolver = resolver
}

export function createWebFileTransferAdapter(): FileTransferAdapter {
  return {
    async saveBlob(blob: Blob, filename: string): Promise<void> {
      if (typeof window === 'undefined' || typeof document === 'undefined') return
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return
      const objectUrl = URL.createObjectURL(blob)
      try {
        const anchor = document.createElement('a')
        anchor.href = objectUrl
        anchor.download = filename || 'download'
        anchor.rel = 'noopener'
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
        await Promise.resolve()
      } finally {
        if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(objectUrl)
      }
    },

    async openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void> {
      const rawId = params.fileId
      if (rawId === '' || rawId === null || rawId === undefined) return
      const mode = params.mode ?? 'download'
      const apiBase = resolveApiBaseUrl()

      if (mode === 'authorized-download') {
        if (params.reqId === '' || params.reqId === null || params.reqId === undefined) return
        const res = await downloadBlob(
          '/authorizedFileDownload',
          { fileId: rawId, down: 1, reqId: params.reqId },
          params.fileName || 'download'
        )
        await saveBlob(res.blob, res.filename)
        return
      }

      if (mode === 'preview') {
        const fId = encodeURIComponent(String(rawId))
        const tk = params.token ? encodeURIComponent(params.token) : ''
        const c =
          params.staffId !== '' && params.staffId != null
            ? encodeURIComponent(String(params.staffId))
            : ''
        const b =
          params.entId !== '' && params.entId != null
            ? encodeURIComponent(String(params.entId))
            : ''
        await openExternalUrl(
          `${apiBase}/onlinePreview?fileId=${fId}&token=${tk}&c=${c}&b=${b}&clientType=web`
        )
        return
      }

      let resolvedName = params.fileName ?? ''
      if (!resolvedName && fileNameResolver) {
        try {
          const fetched = await fileNameResolver(rawId)
          if (fetched) resolvedName = fetched
        } catch (err: unknown) {
          if (params.failOnMetadataError) throw err
          resolvedName = ''
        }
      }
      const hashUrl = `${resolveWebAppBaseUrl()}#/notLoginOnlineFilePreview/Index?fileId=${encodeURIComponent(
        String(rawId)
      )}&fileName=${encodeURIComponent(resolvedName)}`
      await openExternalUrl(hashUrl)
    }
  }
}

export function saveBlob(blob: Blob, filename: string): Promise<void> {
  return getPlatformAdapters().file.saveBlob(blob, filename)
}

export function openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void> {
  return getPlatformAdapters().file.openProtectedFilePreview(params)
}
```

#### 2.4.2 `src/core/platform/navigation.ts`（协议白名单外链、单窗口路由降级、安全回退与标题同步）

```ts
import type { RouteLocationRaw, Router } from 'vue-router'
import { getPlatformAdapters } from './index'
import { isNativeShellRuntime } from './runtime'

const ALLOWED_EXTERNAL_PROTOCOLS: ReadonlySet<string> = new Set([
  'http:',
  'https:',
  'mailto:',
  'tel:'
])

export interface OpenAppRouteOptions {
  router: Router
  windowName?: string
  preferCurrentWindow?: boolean
  replace?: boolean
}

export interface NavigationAdapter {
  openExternalUrl(safeUrl: string): Promise<boolean>
  openAppRoute(routeLocation: RouteLocationRaw, options: OpenAppRouteOptions): Promise<void>
  navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void>
  getCurrentPathname(router?: Router): string
  setPageTitle(title: string): void
}

export function normalizeAllowedExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const base =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? window.location.origin
        : undefined
    const parsed = new URL(trimmed, base)
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase()) ? parsed.href : null
  } catch {
    return null
  }
}

export function createWebNavigationAdapter(): NavigationAdapter {
  return {
    async openExternalUrl(safeUrl: string): Promise<boolean> {
      if (typeof window === 'undefined') return false
      window.open(safeUrl, '_blank', 'noopener,noreferrer')
      return true
    },

    async openAppRoute(routeLocation: RouteLocationRaw, options: OpenAppRouteOptions): Promise<void> {
      if (options.preferCurrentWindow || isNativeShellRuntime() || typeof window === 'undefined') {
        if (options.replace) await options.router.replace(routeLocation)
        else await options.router.push(routeLocation)
        return
      }
      const resolved = options.router.resolve(routeLocation)
      window.open(resolved.href, options.windowName || '_blank', 'noopener,noreferrer')
    },

    async navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void> {
      const hasInAppBack = Boolean(router.options.history.state?.back)
      if (hasInAppBack) {
        router.back()
        return
      }
      await router.replace(fallback)
    },

    getCurrentPathname(router?: Router): string {
      if (router?.currentRoute?.value?.path) return router.currentRoute.value.path
      if (
        typeof window !== 'undefined' &&
        (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      ) {
        return window.location.pathname || '/'
      }
      return '/'
    },

    setPageTitle(title: string): void {
      if (typeof document !== 'undefined') document.title = title
    }
  }
}

export async function openExternalUrl(url: string): Promise<boolean> {
  const safeUrl = normalizeAllowedExternalUrl(url)
  if (!safeUrl) return false
  return getPlatformAdapters().navigation.openExternalUrl(safeUrl)
}

export function openAppRoute(
  routeLocation: RouteLocationRaw,
  options: OpenAppRouteOptions
): Promise<void> {
  return getPlatformAdapters().navigation.openAppRoute(routeLocation, options)
}

export function navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void> {
  return getPlatformAdapters().navigation.navigateBack(router, fallback)
}

export function getCurrentPathname(router?: Router): string {
  return getPlatformAdapters().navigation.getCurrentPathname(router)
}

export function setPageTitle(title: string): void {
  getPlatformAdapters().navigation.setPageTitle(title)
}
```

---

### 2.5 `src/core/platform/protectedMedia.ts` & `src/core/platform/print.ts`

#### 2.5.1 `src/core/platform/protectedMedia.ts`（Header `token` 拉 `/dlid/` Blob + 引用计数 LRU + 自动回收）

```ts
import {
  getCurrentScope,
  onScopeDispose,
  readonly,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { httpClient } from '@/core/http/instance'
import { onSessionCleanup, resolveApiBaseUrl } from './runtime'

export interface UseProtectedMediaOptions {
  fallbackUrl?: string
}

export interface ProtectedMediaState {
  url: Readonly<Ref<string>>
  loading: Readonly<Ref<boolean>>
  error: Readonly<Ref<boolean>>
  reload: () => Promise<void>
}

interface CacheEntry {
  objectUrl: string
  refCount: number
  lastAccessedAt: number
}

const MAX_CACHE_ENTRIES = 64
const mediaCache = new Map<string, CacheEntry>()
const inFlightRequests = new Map<string, Promise<string>>()
let accessClock = 0

function buildCacheKey(fileId: string): string {
  return `${resolveApiBaseUrl()}|${fileId}`
}

function evictIdleOverflow(): void {
  if (mediaCache.size <= MAX_CACHE_ENTRIES) return
  const idle = [...mediaCache.entries()]
    .filter(([, item]) => item.refCount <= 0)
    .sort((a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt)
  while (mediaCache.size > MAX_CACHE_ENTRIES && idle.length > 0) {
    const victim = idle.shift()
    if (!victim) break
    mediaCache.delete(victim[0])
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(victim[1].objectUrl)
    }
  }
}

function releaseCacheKey(key: string | null): void {
  if (!key) return
  const entry = mediaCache.get(key)
  if (!entry) return
  entry.refCount = Math.max(0, entry.refCount - 1)
  entry.lastAccessedAt = ++accessClock
  evictIdleOverflow()
}

async function acquireProtectedObjectUrl(fileId: string): Promise<string> {
  const key = buildCacheKey(fileId)
  const cached = mediaCache.get(key)
  if (cached) {
    cached.refCount += 1
    cached.lastAccessedAt = ++accessClock
    return cached.objectUrl
  }
  let pending = inFlightRequests.get(key)
  if (!pending) {
    pending = (async () => {
      const res = await httpClient.request<Blob>({
        method: 'GET',
        url: `/dlid/${encodeURIComponent(fileId)}/1`,
        responseType: 'blob',
        showLoading: false,
        showError: false,
        skipInterceptor: true
      })
      const contentType = String(res.headers?.['content-type'] ?? res.data?.type ?? '')
      // 防御 OAuth2Filter.java:78-95 未授权时返回 HTTP 200 + application/json 错误包
      if (!res.data || res.data.size === 0 || contentType.includes('application/json')) {
        throw new Error('protected_media_invalid_blob')
      }
      const objectUrl = URL.createObjectURL(res.data)
      mediaCache.set(key, { objectUrl, refCount: 0, lastAccessedAt: ++accessClock })
      return objectUrl
    })().finally(() => {
      inFlightRequests.delete(key)
    })
    inFlightRequests.set(key, pending)
  }
  const objectUrl = await pending
  const entry = mediaCache.get(key)
  if (entry) {
    entry.refCount += 1
    entry.lastAccessedAt = ++accessClock
    evictIdleOverflow()
  }
  return objectUrl
}

export function clearProtectedMediaCache(): void {
  inFlightRequests.clear()
  for (const entry of mediaCache.values()) {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(entry.objectUrl)
    }
  }
  mediaCache.clear()
}

let cleanupHookRegistered = false

function ensureSessionCleanupRegistered(): void {
  if (cleanupHookRegistered) return
  cleanupHookRegistered = true
  onSessionCleanup(() => clearProtectedMediaCache())
}

export function useProtectedFileObjectUrl(
  fileIdRef: MaybeRefOrGetter<string | number | null | undefined>,
  options?: UseProtectedMediaOptions
): ProtectedMediaState {
  ensureSessionCleanupRegistered()
  const fallback = options?.fallbackUrl ?? ''
  const url = ref<string>(fallback)
  const loading = ref<boolean>(false)
  const error = ref<boolean>(false)
  let retainedKey: string | null = null
  let requestSeq = 0
  let disposed = false

  async function loadCurrent(): Promise<void> {
    const rawId = toValue(fileIdRef)
    const seq = ++requestSeq
    if (rawId === '' || rawId === null || rawId === undefined) {
      releaseCacheKey(retainedKey)
      retainedKey = null
      loading.value = false
      error.value = false
      url.value = fallback
      return
    }
    const normalizedId = String(rawId)
    const nextKey = buildCacheKey(normalizedId)
    if (retainedKey === nextKey && url.value && url.value !== fallback && !error.value) return
    releaseCacheKey(retainedKey)
    retainedKey = null
    loading.value = true
    error.value = false
    try {
      const objectUrl = await acquireProtectedObjectUrl(normalizedId)
      if (disposed || seq !== requestSeq) {
        releaseCacheKey(nextKey)
        return
      }
      retainedKey = nextKey
      url.value = objectUrl
    } catch {
      if (!disposed && seq === requestSeq) {
        error.value = true
        url.value = fallback
      }
    } finally {
      if (!disposed && seq === requestSeq) loading.value = false
    }
  }

  watch(() => toValue(fileIdRef), () => void loadCurrent(), { immediate: true })
  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      releaseCacheKey(retainedKey)
      retainedKey = null
    })
  }
  return { url: readonly(url), loading: readonly(loading), error: readonly(error), reload: loadCurrent }
}
```

#### 2.5.2 `src/core/platform/print.ts`（`PrintAdapter` 优先于 `isMobileDevice()` 分发 + 默认关停 C-Lodop 端口探测）

```ts
import { getPlatformAdapters } from './index'

export type PrintChannel = 'adapter' | 'clodop' | 'browser' | 'none'

export interface PrintOptions {
  beforePrint?: () => void
  afterPrint?: () => void
  preferCLodop?: boolean
  /** 是否允许向 <head> 动态注入 http://localhost:8000/18000 脚本探测 C-Lodop（默认 false 满足严格 CSP） */
  enableCLodopProbe?: boolean
  onLodop?: (lodop: unknown) => void
}

export interface PrintResult {
  channel: PrintChannel
  ok: boolean
  reason?: string
}

export interface CLodopProbeOptions {
  timeoutMs?: number
  enableScriptProbe?: boolean
}

export interface CLodopProbeResult {
  available: boolean
  port?: number
  lodop?: unknown
  error?: string
}

export interface PrintAdapter {
  readonly isCustomAdapter?: boolean
  enableCLodopProbe?: boolean
  canPrint?: () => boolean
  print: (options?: PrintOptions) => Promise<PrintResult> | PrintResult
}

interface CLodopWindow extends Window {
  getCLodop?: () => unknown
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
}

export function browserPrint(options?: PrintOptions): { ok: boolean; reason?: string } {
  if (typeof window === 'undefined') return { ok: false, reason: 'no_window' }
  if (isMobileDevice()) return { ok: false, reason: 'mobile_unsupported' }

  let beforeFired = false
  let afterFired = false
  const triggerBefore = () => {
    if (!beforeFired) {
      beforeFired = true
      options?.beforePrint?.()
    }
  }
  const triggerAfter = () => {
    if (!afterFired) {
      afterFired = true
      options?.afterPrint?.()
    }
  }
  window.addEventListener('beforeprint', triggerBefore)
  window.addEventListener('afterprint', triggerAfter)
  try {
    triggerBefore()
    window.print()
    triggerAfter()
    return { ok: true }
  } catch (err: unknown) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  } finally {
    window.removeEventListener('beforeprint', triggerBefore)
    window.removeEventListener('afterprint', triggerAfter)
  }
}

export function createWebPrintAdapter(): PrintAdapter {
  return {
    isCustomAdapter: false,
    enableCLodopProbe: false,
    canPrint: () => typeof window !== 'undefined' && !isMobileDevice(),
    print: (options) => {
      const res = browserPrint(options)
      return { channel: res.ok ? 'browser' : 'none', ok: res.ok, reason: res.reason }
    }
  }
}

function probeLocalCLodopScript(port: number, timeoutMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof document === 'undefined' || !document.head) {
      resolve(false)
      return
    }
    const script = document.createElement('script')
    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      script.remove()
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    script.src = `http://localhost:${port}/CLodopfuncs.js?priority=1`
    script.onload = () => finish(true)
    script.onerror = () => finish(false)
    document.head.appendChild(script)
  })
}

export async function probeCLodop(
  timeoutOrOptions: number | CLodopProbeOptions = 1000
): Promise<CLodopProbeResult> {
  if (typeof window === 'undefined') return { available: false, error: 'no_window' }
  const timeoutMs =
    typeof timeoutOrOptions === 'number' ? timeoutOrOptions : (timeoutOrOptions.timeoutMs ?? 1000)
  const allowScriptProbe =
    typeof timeoutOrOptions === 'object' && timeoutOrOptions.enableScriptProbe !== undefined
      ? timeoutOrOptions.enableScriptProbe
      : Boolean(getPlatformAdapters().print.enableCLodopProbe)

  const clodopWin: CLodopWindow = window
  if (typeof clodopWin.getCLodop === 'function') {
    try {
      const lodop = clodopWin.getCLodop()
      if (lodop) return { available: true, lodop }
    } catch {
      // ignore
    }
  }
  if (!allowScriptProbe) return { available: false, error: 'clodop_probe_disabled' }

  for (const port of [8000, 18000]) {
    if (await probeLocalCLodopScript(port, timeoutMs)) {
      return { available: true, port, lodop: clodopWin.getCLodop?.() }
    }
  }
  return { available: false, error: 'clodop_service_not_found' }
}

export function isPrintSupported(): boolean {
  const adapter = getPlatformAdapters().print
  if (adapter.isCustomAdapter !== false) return adapter.canPrint ? adapter.canPrint() : true
  return typeof window !== 'undefined' && !isMobileDevice()
}

export async function printWithFallback(options?: PrintOptions): Promise<PrintResult> {
  const adapter = getPlatformAdapters().print
  // 第一优先级：宿主注入的自定义 PrintAdapter 置于 isMobileDevice() 之前优先分发
  if (adapter.isCustomAdapter !== false) {
    options?.beforePrint?.()
    try {
      return await adapter.print(options)
    } finally {
      options?.afterPrint?.()
    }
  }
  // 第二优先级：可选 C-Lodop（默认不触发本地端口 <script> 注入）
  if (options?.preferCLodop && options.onLodop) {
    const probe = await probeCLodop({
      enableScriptProbe: options.enableCLodopProbe ?? Boolean(adapter.enableCLodopProbe)
    })
    if (probe.available && probe.lodop) {
      try {
        options.onLodop(probe.lodop)
        return { channel: 'clodop', ok: true }
      } catch {
        // 降级浏览器打印
      }
    }
  }
  return adapter.print(options)
}

export function resetPrintStateForTest(): void {
  // 状态统一由 index.ts activeAdapters 复位
}
```

---

### 2.6 `src/app/router.ts`（`VITE_ROUTER_MODE`）与 `src/styles/tokens.scss`（安全区 & 标题栏令牌）适配规格

#### 2.6.1 `src/app/router.ts` 路由历史模式解析契约

```ts
import { createWebHashHistory, createWebHistory, type RouterHistory } from 'vue-router'
import { isNativeShellRuntime } from '@/core/platform'

export type OaRouterMode = 'hash' | 'history'

/**
 * 默认 'hash'：无缝兼容同域 '/next/' 灰度、旧书签 '#/...' 及本地包协议 'file://' / 'tauri://' / 'capacitor://'；
 * 仅当显式配置 VITE_ROUTER_MODE='history' 且运行于标准 Web HTTP(S) 环境时启用 HTML5 History。
 */
export function resolveRouterHistory(
  rawMode: string | undefined = import.meta.env.VITE_ROUTER_MODE,
  baseUrl: string = import.meta.env.BASE_URL
): RouterHistory {
  const normalized = (rawMode || 'hash').trim().toLowerCase()
  const isFileProtocol = typeof window !== 'undefined' && window.location?.protocol === 'file:'
  if (normalized === 'history' && !isFileProtocol && !isNativeShellRuntime()) {
    return createWebHistory(baseUrl)
  }
  return createWebHashHistory(baseUrl)
}
```

#### 2.6.2 `src/styles/tokens.scss` 安全区、标题栏拖拽预留与触控适配令牌

> **门禁合规要点**：以下 8 个令牌必须在 `T-0082` 中率先注册于 `src/styles/tokens.scss` `:root` 块内，确保 `pnpm check:colors` 校验 100% 通过。

```scss
:root {
  /* 异形屏四向安全区（桌面浏览器自动求值 0px，零视觉干扰） */
  --oa-safe-area-top: env(safe-area-inset-top, 0px);
  --oa-safe-area-right: env(safe-area-inset-right, 0px);
  --oa-safe-area-bottom: env(safe-area-inset-bottom, 0px);
  --oa-safe-area-left: env(safe-area-inset-left, 0px);

  /* 桌面壳（Tauri 2 / Electron）Overlay 自定义标题栏避让预留（Web 默认 0px） */
  --oa-titlebar-inset-top: 0px;
  --oa-titlebar-inset-left: 0px;
  --oa-titlebar-inset-right: 0px;

  /* 顶栏有效总高度（统一供给顶栏、水印 stickyTop、流程大厅吸顶栏与全屏减法） */
  --topbar-effective-height: calc(
    var(--topbar-height) + var(--oa-safe-area-top) + var(--oa-titlebar-inset-top)
  );
}
```

- **顶栏拖拽与防吞点击规约（`app-topbar.scss`）**：当桌面壳挂载 `html[data-shell-titlebar='overlay']` 时，`.app-topbar` 开启 `-webkit-app-region: drag`，同时顶栏内所有 `button, a, input, .topbar-icon-btn, .mobile-menu-btn, .topbar-breadcrumb, .topbar-search-btn, .feedback-trigger-btn, .user-trigger` 显式声明 `-webkit-app-region: no-drag`。
- **流程吸底栏修正规约（`FlowActionBar.vue`）**：将 `padding-bottom: max(12px, env(safe-area-inset-bottom))` 修正为相加留白 `padding-bottom: calc(12px + var(--oa-safe-area-bottom))`，并叠加左右 `--oa-safe-area-left/right`。

---

## 3. Phase 2 业务层逐模块替换映射表（直供 `T-0082` / `T-0083` / `T-0085` ～ `T-0087`）

> 本节将第 1 节检出的**全仓 100% 非 `src/core/` 浏览器耦合点**（含 `29` 处运行期 `window.open` + `6` 处注释、`3` 处运行期 `sessionStorage` + `8` 处注释、`3` 处 `StorageEvent`、`4` 行 `location.*`、`12` 行 `history.*`、`3` 处 `document.title`、`2` 处静态 `VITE_*_BASE_URL`、`1` 处外部同步 `saveBlobAsFile`、`11` 条媒体/富文本文件 URL 链、`8` 处 `<a target="_blank">`、`5` 处 `<a href="javascript:;">`、`2` 处纯 `:hover` 按钮及 `15` 处 `vh` / 安全区缺口）按目标实施卡无遗漏精准分派。

### 3.1 `T-0082`（串行公共卡 1：公共核心层、外壳布局、通用组件、全局 Store 与文件 URL 底座）

| 序号 | 精确位置（`文件:行`） | 所属目录/模块 | 耦合类别 | 原写法 → 新 `platform` 标准替换写法 |
| :---: | --- | --- | --- | --- |
| 1 | `src/main.ts:12-20` | `main` | 启动生命周期 | 同步直接 `createApp(App)...mount('#app')` → 封装 `async function bootstrap()`，挂载前执行 `await hydrateFromNativeSecureStorage()` 预热安全存储并调用 `registerFileNameResolver(getFileNameApi)` |
| 2 | `src/core/http/instance.ts:85,94-112,192-200` | `core/http` | 静态 `baseURL` + 登出取消缺口 | 移除 `axios.create` 顶层固化 `baseURL`；请求拦截器动态赋值 `config.baseURL = config.baseURL \|\| resolveApiBaseUrl()` 与 `config.signal = config.signal ?? getSessionAbortSignal()`；响应错误拦截器首部对 `axios.isCancel(error) \|\| error.code === 'ERR_CANCELED'` 静默返回 |
| 3 | `src/core/http/transfer.ts:67-80,207` | `core/http` | 同步 `<a download>` + `ObjectURL` | `saveBlobAsFile(blob, filename)` 升级为返回 `Promise<void>` 并委托 `saveBlob(blob, filename)`；`downloadAndSaveBlob` 第 207 行改为 `await saveBlobAsFile(result.blob, result.filename)`（一次打通全仓 `src/api/**` `16` 个文件共 `55` 处导出函数） |
| 4 | `src/core/storage/index.ts:75-76,89-95` | `core/storage` | 闭包静态锁死 `window.localStorage` | `createSwLocalStorage(backing)` 未显式传参时默认绑定 `dynamicLocalBacking`（每次读写实时转发至 `getActiveLocalBacking()`，严禁在工厂顶层 `const store` 静态捕获导入期引用），100% 保持 `swStorage.get/set/remove/clearOwnPrefix` 同步函数签名不变 |
| 5 | `src/core/lodop/index.ts:1-193` | `core/lodop` | `window.print` + `8000/18000` `<script>` 注入 + UA 硬短路 | 重构迁入 `src/core/platform/print.ts`（自定义 `PrintAdapter` 优先于 `isMobileDevice()`，`enableCLodopProbe` 默认 `false`），`lodop/index.ts` 一行 `export * from '../platform/print'` 无感兼容 32 处调用 |
| 6 | `src/core/polling/useMessagePolling.ts:51,110-126` | `core/polling` | 硬编码 `'/media'` + 跨会话轮询晚到 | 默认音频基址改为 `resolvePublicAssetUrl('media')`；`pollOnce()` 发包前记录 `const epoch = getSessionEpoch()`，返回后二次核验 `epoch === getSessionEpoch()` |
| 7 | `src/core/feedback/payloadBuilder.ts:171-172` | `core/feedback` | `window.location.pathname` | `window.location.pathname` → `getCurrentPathname()`（阻断 `file://` 本地磁盘绝对路径上报） |
| 8 | `src/api/file-url.ts:18-56` | `api/file-url` | 静态 `VITE_API_BASE_URL` + `/dlfile` 冗余 `?token=` | `getApiBaseUrl()` 委托 `resolveApiBaseUrl()`；`buildFileUrlByPath` 剥离冗余 `?token=` 拼接（对齐后端 `ShiroConfig.java:86` `/dlfile/** = anon`） |
| 9 | `src/api/file/index.ts:92-106` | `api/file` | `window.location.origin/protocol/hostname/port`（4 处属性） | `buildNotLoginFilePreviewHashUrl` 基址改调 `resolveWebAppBaseUrl()`（自动保留 `/next/` 灰度子路径） |
| 10 | `src/api/management/index.ts:61` | `api/management` | 静态 `VITE_MANAGEMENT_API_BASE_URL` | 改为优先读取 `getPlatformAdapters().runtime.getSubServiceBaseUrl?.('management') ?? ''` |
| 11 | `src/app/router.ts:9,395,420,422` | `app/router` | 硬编码 Hash 路由 + `document.title`（2 处） | `:395` `history: resolveRouterHistory()`（支持 `VITE_ROUTER_MODE`）；`:420,422` 两处 `document.title = ...` → `setPageTitle(...)` |
| 12 | `src/app/views/NotLoginPreviewView.vue:102` | `app/views` | `window.open` #1（①-C 免登授权一次性下载） | `window.open(downloadUrl, '_blank')` → `await openProtectedFilePreview({ fileId: fileId.value, fileName: fileName.value, mode: 'authorized-download', reqId: requestId })` |
| 13 | `src/app/views/UnderConstructionView.vue:54` | `app/views` | 内层视图裸写 `min-height: 100vh;` | 改为 `min-height: calc(100vh - var(--topbar-effective-height) - var(--page-pad-y) * 2);` 并紧随追加等值 `100dvh` 声明 |
| 14 | `src/stores/auth.ts:309-340,348,372,374` + `src/layouts/AppShell.vue:92,105` | `stores` + `layouts` | 登出未断在途请求 + `StorageEvent` 直绑与未解绑泄漏 | `logout`/`resetLocalState` 首行调 `abortInFlightOnLogout('auth-logout')` + `sessionTempStorage.clearTracked()`；`:348-375` 改调 `subscribeExternalStorageChange`；`AppShell.vue` 保存并在 `onUnmounted` 执行 `stopCrossTabSync()` |
| 15 | `src/layouts/components/AppSidebar.vue:156` + `AppTopbar.vue:236` | `layouts` | 受保护媒体 M1、M2（企业 Logo + 顶栏头像 `/dlid`） | 两处 `buildFileUrlById(..., authStore.token)` 均改为 `const { url } = useProtectedFileObjectUrl(() => ...)` |
| 16 | `src/layouts/components/SidebarMenuNode.vue:34` | `layouts` | 外链菜单 `<a target="_blank">` | 增绑 `@click.prevent="openExternalUrl(item.path)"` |
| 17 | `src/styles/tokens.scss:144-153` + `app-topbar.scss` + `sidebar-menu.scss` + `AppShell.vue:59` | `styles` + `layouts` | 安全区与桌面标题栏拖拽预留令牌缺口 | 注册 8 个 `--oa-safe-area-*` / `--oa-titlebar-inset-*` / `--topbar-effective-height` 令牌并接入顶栏、侧栏、`AppShell` 水印 `stickyTop` 与 `.content` |
| 18 | `src/components/attachment/OaAttachmentUpload.vue:91,108` | `components/attachment` | `window.open` #2（在线预览）、#3（免登下载页） | `:91` → `await openProtectedFilePreview({ fileId: item.fileId, fileName: item.fileName, mode: 'preview', token, staffId, entId })`；`:108` → `await openProtectedFilePreview({ fileId: item.fileId, fileName, mode: 'download' })` |
| 19 | `src/components/FeedbackDialog/FeedbackDialog.vue:60-61` | `components/FeedbackDialog` | `window.location.pathname`（2 行） | `window.location.pathname \|\| '/'` → `getCurrentPathname(router)` |
| 20 | `src/flow/composables/useFlowActionController.ts:49-50` | `flow`（公共层） | `window.history.go(-1)` | `window.history.go(-1)` → `await navigateBack(router, '/flow/waitdeal')` |

---

### 3.2 `T-0083`（串行公共卡 2 协同项：根治富文本与动态表单上传控件 `?token=` 落库泄露）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 耦合类别 | 原写法 → 新安全跨端写法 |
| :---: | --- | --- | --- | --- |
| 1 | `src/flow/dynamic-form/widgets/RichEditorWidget.vue:79` | `flow/dynamic-form` | 受保护媒体 M7（富文本插图 `?token=` 落库 P0） | `insertFn(buildFileUrlById(first.fileId, currentToken()))` → 对齐旧 `Quilleditor.vue:317` 与后端 `/dlfile/** = anon`，改为 `if (first.filePath) insertFn(buildFileUrlByPath(first.filePath))`（落库零 `?token=`，展示端配合动态基址解析） |
| 2 | `src/modules/info/components/OaRichText.vue:84` | `info` | 受保护媒体 M8（公告富文本插图 `?token=` 落库 P0） | `insertFn(buildFileUrlById(first.fileId, currentToken()))` → `if (first.filePath) insertFn(buildFileUrlByPath(first.filePath))` |
| 3 | `src/flow/dynamic-form/widgets/UploadWidget.vue:88,133,153` | `flow/dynamic-form` | 受保护媒体 M6 + `<a target="_blank">` | 落库条目仅存 `{ name, fileId, filePath }`（严禁持久化带 `?token=` 的 `url`）；图片缩略图走去 token 的 `buildFileUrlByPath` 或子项 `useProtectedFileObjectUrl`；`:153` 文件链接改为 `@click.prevent="openProtectedFilePreview({ fileId: item.fileId, fileName: item.name, mode: 'download' })"` |

---

### 3.3 `T-0085`（业务批次 2A：`src/flow/**` 样式与 `src/modules/flow/*` 12 个流程子模块）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 耦合类别 | 原写法 → 新 `platform` 标准替换写法 |
| :---: | --- | --- | --- | --- |
| 1 | `src/flow/components/FlowActionBar.vue:153,223` + `src/flow/components/flow-shell.scss:10` | `flow` | 吸底栏 `safe-area-inset-bottom` 零间距贴底 | `max(12px, env(safe-area-inset-bottom))` → `calc(12px + var(--oa-safe-area-bottom))` 并补左右 `--oa-safe-area-left/right`；`flow-shell.scss:10` 改为 `calc(94px + var(--oa-safe-area-bottom))` |
| 2 | `src/modules/flow/center/components/flow-category-launch-grid.scss:493-494` + `flow-hall-filter-bar.scss:5` | `flow/center` | `.tile-arrow` 纯 `:hover` + 吸顶栏 `top` | 追加 `@media (hover: none), (pointer: coarse) { .tile-arrow { opacity: 0.78; transform: none; } }`；`flow-hall-filter-bar.scss:5` `top` 改为 `var(--topbar-effective-height)` |
| 3 | `src/modules/flow/hr-staff/composables/useHrStaffFlowBase.ts:112-113` | `flow/hr-staff` | `window.history.go(-1)` | `window.history.go(-1)` → `await navigateBack(router, '/flow/waitdeal')` |
| 4 | `src/modules/flow/hr-staff/components/entry-contract-sign/useContractSignShared.ts:130,144` | `flow/hr-staff` | `window.open` #6（预览）、#7（免登下载页） | `:130` → `await openProtectedFilePreview({ fileId, mode: 'preview', token: authStore?.token ?? null, staffId: authStore?.userInfo?.staffId ?? null, entId: authStore?.userInfo?.entId ?? null })`；`:144` → `await openProtectedFilePreview({ fileId, mode: 'download' })` |
| 5 | `src/modules/flow/hr-staff/components/resign/ResignAttachUpload.vue:119,132` | `flow/hr-staff` | `window.open` #8（预览）、#9（免登下载页） | `:119` → `await openProtectedFilePreview({ fileId: current.value.fileId, fileName: current.value.fileName, mode: 'preview', token: authStore?.token ?? null, staffId: authStore?.userInfo?.staffId ?? null, entId: authStore?.userInfo?.entId ?? null })`；`:132` → `await openProtectedFilePreview({ fileId: current.value.fileId, fileName: current.value.fileName, mode: 'download' })` |
| 6 | `src/modules/flow/hr-staff/components/regular-social/RelevanceFlowSection.vue:41` | `flow/hr-staff` | `<a href="javascript:;">` CSP 违规点 | 移除 `href="javascript:;"`，改用 `<el-link>` 或 `<button type="button">` |
| 7 | `src/modules/flow/project-bid/components/bid-detection/BidUrlLink.vue:24` | `flow/project-bid` | `<a target="_Blank">` 缺 `noopener` | 补齐 `target="_blank" rel="noopener noreferrer"` 并绑 `@click.prevent="openExternalUrl(url)"` |
| 8 | `src/modules/flow/publish-info/composables/useRedHeadFileForm.ts:276,278` | `flow/publish-info` | `window.open` #10（兼 M9 `/dlid?token=` 直链） | `buildFileUrlById` + `window.open` → `await openProtectedFilePreview({ fileId: item.fileId, fileName: item.fileName, mode: 'download' })` |
| 9 | `src/modules/flow/reimburse/views/ReimburseApplyView.vue:322` | `flow/reimburse` | `window.open` #11（发票在线预览） | `window.open(url, '_blank')` → `await openProtectedFilePreview({ fileId, mode: 'preview', token: authStore.token, staffId: authStore.userInfo?.staffId, entId: authStore.userInfo?.entId })` |
| 10 | `src/modules/flow/reimburse/components/InvoiceUploadSection.vue:5,8,14` | `flow/reimburse` | 3 处外部工具 `<a target="_blank">` | 增绑 `@click.prevent="openExternalUrl('https://...')"` 防在受限 App WebView 内跳走丢单 |

---

### 3.4 `T-0086`（业务批次 2B：人事、财务、项目、招投标、证照印章、进销存与行政门户 18 个业务模块）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 耦合类别 | 原写法 → 新 `platform` 标准替换写法 |
| :---: | --- | --- | --- | --- |
| 1 | `src/modules/auth/views/LoginView.vue:241` + `login-view-responsive.scss:44` | `auth` | `document.title` + `38vh` | `:241` `document.title = ...` → `setPageTitle(\`\${entName}OA协同平台\`)`；`login-view-responsive.scss:44` 追加 `38dvh` 声明与安全区内边距 |
| 2 | `src/modules/home/components/home-flow-center-card.scss:318-319` | `home` | `.queue-action-btn` 纯 `:hover` 显形（P1） | 补齐 `:focus-visible` 显形与 `@media (hover: none), (pointer: coarse) { .queue-action-btn { opacity: 1; transform: none; } }` |
| 3 | `src/modules/bid-detection/composables/useBidFileActions.ts:29,43` | `bid-detection` | `window.open` #4（预览）、#5（免登下载页） | `:29` → `await openProtectedFilePreview({ fileId, mode: 'preview', token: authStore?.token, staffId: authStore?.userInfo?.staffId, entId: authStore?.userInfo?.entId })`；`:43` → `await openProtectedFilePreview({ fileId, mode: 'download' })` |
| 4 | `src/modules/bid-detection/components/BidProjectFormSection.vue:271` | `bid-detection` | `<a target="_Blank">` 缺 `noopener` | 改为 `target="_blank" rel="noopener noreferrer"` 并绑 `@click.prevent="openExternalUrl(props.form.biddingUrl)"`（保留 `.bidding-url-link` 兼容 `w3-06-bid-detection.spec.ts:322`） |
| 5 | `src/modules/crm-hr/components/StaffInfoFormPane.vue:54,292` | `crm-hr` | 受保护媒体 M4（员工证件照 `/dlid`） | `buildFileUrlById(form.imageId, ...)` → `const { url: avatarPreviewUrl } = useProtectedFileObjectUrl(() => form.imageId)` |
| 6 | `src/modules/crm-hr/components/ContractTplPanel.vue:51,113` | `crm-hr` | 公开媒体 M11 + `<a target="_blank">` | `:51` `buildFileUrlByPath(row.filePath)` 移除冗余 `token` 参数；`:113` 改为 `@click.prevent` 调 `openExternalUrl(fileDownloadUrl(row))`（或 `downloadAndSaveBlob`） |
| 7 | `src/modules/drp-material/components/GoodsQrCodeDialog.vue:38,55` | `drp-material` | 公开媒体 M10（物资二维码 `/dlfile`） | `:38` `buildFileUrlByPath(\`/imgGoods/\${props.goodsId}.jpg\`)` 移除冗余 `props.token` 拼接 |
| 8 | `src/modules/info/views/InfoDetailView.vue:42` + `InfoUpdateView.vue:173` | `info` | `window.history.length <= 1`（2 处） | 分别改为 `await navigateBack(router, fallbackPath)` 与 `await navigateBack(router, '/info/manage')` |
| 9 | `src/modules/licence/composables/useLicenceFileActions.ts:31,45` + `LicenceManEditDialog.vue:227` | `licence` | `window.open` #12、#13 + `62vh` | `:31,45` 收口至 `openProtectedFilePreview`；`LicenceManEditDialog.vue:227` 追加 `max-height: 62dvh;` |
| 10 | `src/modules/personal/views/CurrUserView.vue:38,176,180` + `ChangePwdView.vue:174` | `personal` | 受保护媒体 M3（3 处头像 `<img>`）+ `100vh` | `CurrUserView.vue:38` → `const { url: userAvatar } = useProtectedFileObjectUrl(() => currUser.value.avatarId, { fallbackUrl: DEFAULT_AVATAR_SVG })`；`ChangePwdView.vue:174` 追加 `calc(100dvh - 140px)` |
| 11 | `src/modules/profile-entrust/composables/useDatumCommonOps.ts:40,54` + `MyProfileDetailView.vue:120` | `profile-entrust` | `window.open` #14、#15 + `window.history.length` | `:40,54` 收口至 `openProtectedFilePreview`；`MyProfileDetailView.vue:120` → `await navigateBack(router, '/myProfile/list')` |
| 12 | `src/modules/project-contract/composables/useProjectContractFiles.ts:31,45` | `project-contract` | `window.open` #16（预览）、#17（免登下载页） | 统一收口至 `openProtectedFilePreview` |
| 13 | `src/modules/project-contract/views/ProjectContractArchiveView.vue:35,73` + 3 个弹窗 `vh` | `project-contract` | 裸 `sessionStorage`（2 处）+ `62vh`/`64vh`（3 处） | `:35` → `sessionTempStorage.getItem('state')`；`:73` → `sessionTempStorage.setItem('state', String(value))`（同步清理 `:5` 旧行号注释）；`ConbookEditDialog.vue:232`、`ContractRegisterEditDialog.vue:267`、`ContractStandingEditDialog.vue:219` 各追加 `dvh` |
| 14 | `src/modules/project-core/composables/useProjectFileActions.ts:27,40` + `ProjectDetailView.vue:249` + `ProjectEditView.vue:172` | `project-core` | `window.open` #18、#19 + `window.history.length`（2 处） | `useProjectFileActions.ts` 收口至 `openProtectedFilePreview`；两处 `window.history.length > 1` 改为 `await navigateBack(router, { path: '/project/index', query: { type: '1' } })` |
| 15 | `src/modules/project-ledger/composables/useLedgerFileActions.ts:31,45` | `project-ledger` | `window.open` #20（预览）、#21（免登下载页） | 统一收口至 `openProtectedFilePreview` |
| 16 | `src/modules/signature/views/SignFlowManageView.vue:166,181,192,203`（含 `:6,168,175`、`SignFlowDetailDialog.vue:6`、`signaturePure.ts:109` 共 5 处注释） | `signature` | `window.open` #22（③ 签章外链）、#23（② 站内关联流程新页签）、#24、#25 | `:166` → `await openExternalUrl(rescissionUrl)`；`:181` → `await openAppRoute(normalized, { router, windowName: '流程详情' })`（App 壳自动降级 `router.push`）；`:192,203` → `openProtectedFilePreview`；同步清洗 5 处旧 `window.open` 考古注释 |
| 17 | `src/modules/signature/views/SignRecordView.vue:110,122` | `signature` | `window.open` #26（预览）、#27（免登下载页） | 统一收口至 `openProtectedFilePreview` |

---

### 3.5 `T-0087`（业务批次 2C + 串行门禁落锁：系统管理、统计报表与绩效全域 6 个模块）

| 序号 | 精确位置（`文件:行`） | 所属模块 | 耦合类别 | 原写法 → 新 `platform` 标准替换写法 |
| :---: | --- | --- | --- | --- |
| 1 | `src/modules/system/ent-config/components/EntEditDialog.vue:98,125,244` | `system` | 受保护媒体 M5（**现网漏传 token 裂图缺陷**） | 删除手写 `buildFileUrlById(form.logoId)` 赋值，改为响应式 `const { url: logoPreviewUrl } = useProtectedFileObjectUrl(() => form.logoId)` |
| 2 | `src/modules/stat/composables/usePerformanceOfContract.ts:225,235` | `stat` | `window.open` #28（预览）、#29（免登下载页） | `:225` → `openProtectedFilePreview({ fileId, mode: 'preview', ... })`；`:235` → `openProtectedFilePreview({ fileId, mode: 'download', failOnMetadataError: true })` |
| 3 | `src/modules/performance-v1/composables/settingStorage.ts:28`（含 `:9,10` 与 `EmployeeConfigDetailView.vue:6` 注释） | `performance-v1` | `window.sessionStorage` | `resolveStorage` 默认回退改为 `storage ?? sessionTempStorage`（保留可选测试注入参，兼容既有单测） |
| 4 | `src/modules/performance-v1/composables/form-editor/useFormDesigner.ts:378` + `MyPerformanceReportView.vue:393,414` | `performance-v1` | `window.history.back()`（1 处）+ `history.back()`（2 处） | 分别改为 `navigateBack(router, '/performance/form')` 与 `navigateBack(router, '/performance/subordinate')` |
| 5 | `src/api/performance-v2-hr/summary.ts:294` | `api/performance-v2-hr` | 外部同步调用 `saveBlobAsFile` | 补 `await`：`await saveBlobAsFile(download.blob, download.filename)` |
| 6 | `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreDetailPanel.vue:107`、`SelfFormWorkArea.vue:144`、`EvaluatorScoreView.vue:155,171` | `performance-v2-eval` | 4 处 `<a href="javascript:;">` CSP 违规点 | 移除 `href="javascript:;"`，改用 `<button type="button" class="issue-link">` 或 `<el-link>` |
| 7 | `src/modules/performance-v2-settings/components/departments/DepartmentConfigEditorDialog.vue:365,374` + `TemplateDesignerDialog.vue:402` | `performance-v2-settings` | 全屏弹窗 `vh` 未配 `dvh`（3 处） | 各追加一行 `calc(100dvh - ...)` / `calc(96dvh - 150px)` 声明 |
| 8 | `eslint.config.mjs` + `scripts/check-hardening-gates.mjs` | 工程门禁 | 平台耦合防回退硬门禁落锁 | 合入第 4 节全部规则并验证全仓 `pnpm verify` 退出码 `0` |

> **关联 `readFileSync` 读源码单测护栏提示**：全仓 `20` 份静态读源码单测中，Phase 2 执行上述收口时须同步回归 `tests/unit/styles/theme-tokens.spec.ts`、`checkbox-radius.spec.ts`、读取 `src/app/router.ts` 的 5 份模块路由单测、`w3-06-bid-detection.spec.ts:322`、`projectCoreGates.spec.ts:237`、`hr-ui-guardrails.spec.ts:26` 与 `tests/e2e/stage4-gray-subpath.spec.ts:42`。

---

## 4. 防回退 ESLint 与 `check-hardening-gates.mjs` 门禁规则设计（直供 `T-0087`）

### 4.1 `eslint.config.mjs` Flat Config 规则设计（全仓 `src/**/*.{ts,vue}` 实跑 Dry-Run 0 误报验证）

1. **`<template>` 必须走 `vue/no-restricted-syntax`**：与现有 `FlowFieldGrid` 门禁一致，`vue-eslint-parser` 不会将 `Program.templateBody` 交给核心规则遍历，故模板内的 `<a download>`、`:download` 及表达式内 `window.open` / `localStorage` 必须并入 `eslint.config.mjs:42` 的 `'vue/no-restricted-syntax'` 数组（因 `src/core/` 无 `.vue` 文件，直接合并进同一数组可避免 Flat Config 后置同名键覆盖前置 `FlowFieldGrid` 规则！）。
2. **`<script>` 词法作用域零误报保证**：基于 `eslint-scope` 作用域分析，`no-restricted-globals` 拦截全局未绑定 `open` / `close` / `print` 时，对组件内部声明的局部函数 `function open()` / `const close = () => {}` **恒为 `0` 误报**（已在全仓非 `src/core/` 的全部 `.ts`/`.vue` 文件上实跑 Dry-Run 验证：精准命中待收口点 `54` 处，对业务局部 `open()` 函数 `0` 误报）。
3. **防行级禁用注释绕过**：同步将 `'no-restricted-globals'` 与 `'no-restricted-properties'` 增补进 `eslint.config.mjs:70` 的 `'eslint-comments/no-restricted-disable'` 清单。

```js
  // A. 并入 eslint.config.mjs 第 42 行 vue/no-restricted-syntax 数组的 4 条模板门禁选择器：
  {
    selector:
      "VElement[name='a'] > VStartTag > VAttribute[directive=false][key.name='download']",
    message:
      '严禁在模板中使用原生 <a download>（移动端 WebView 静默失效），请改调 @/core/platform 的 saveBlob / openProtectedFilePreview'
  },
  {
    selector:
      "VElement[name='a'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='bind'][argument.name='download']",
    message:
      '严禁在模板中使用动态 <a :download>，请改调 @/core/platform 的 saveBlob / openProtectedFilePreview'
  },
  {
    selector:
      "VExpressionContainer MemberExpression[object.name='window'][property.name=/^(open|close|print|localStorage|sessionStorage|indexedDB|location|history)$/]",
    message: '严禁在模板表达式中直调 window 宿主 API，请统一收口至 @/core/platform'
  },
  {
    selector:
      "VExpressionContainer Identifier[name=/^(localStorage|sessionStorage|indexedDB)$/]:not(MemberExpression[computed=false] > Identifier.property)",
    message: '严禁在模板表达式中直调浏览器存储全局对象，请使用 swStorage / sessionTempStorage'
  }

  // B. 新增 D26 平台解耦门禁配置块（仅豁免 src/core/** 与自动生成的 oa-api.ts）：
  {
    files: ['src/**/*.{ts,tsx,js,jsx,vue}'],
    ignores: ['src/core/**', 'src/types/api/oa-api.ts'],
    languageOptions: {
      globals: {
        window: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        sessionStorage: 'readonly',
        indexedDB: 'readonly',
        location: 'readonly',
        history: 'readonly',
        open: 'readonly',
        close: 'readonly',
        print: 'readonly',
        URL: 'readonly'
      }
    },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: '严禁裸调 localStorage，请使用 @/core/platform 的 swStorage' },
        { name: 'sessionStorage', message: '严禁裸调 sessionStorage，请使用 @/core/platform 的 sessionTempStorage' },
        { name: 'indexedDB', message: '严禁在业务层直调 indexedDB，须收口至 src/core/platform/' },
        { name: 'location', message: '严禁裸调 location，请使用 vue-router 或 @/core/platform' },
        { name: 'history', message: '严禁裸调 history，请使用 vue-router 或 navigateBack()' },
        { name: 'open', message: '严禁裸调全局 open()，请使用 openProtectedFilePreview / openAppRoute / openExternalUrl' },
        { name: 'close', message: '严禁裸调全局 close()' },
        { name: 'print', message: '严禁裸调全局 print()，请使用 @/core/platform 的 printWithFallback' }
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'localStorage', message: '严禁直调 window.localStorage，请使用 swStorage' },
        { object: 'window', property: 'sessionStorage', message: '严禁直调 window.sessionStorage，请使用 sessionTempStorage' },
        { object: 'window', property: 'indexedDB', message: '严禁直调 window.indexedDB' },
        { object: 'window', property: 'open', message: '严禁直调 window.open，请使用 openProtectedFilePreview / openAppRoute / openExternalUrl' },
        { object: 'window', property: 'close', message: '严禁直调 window.close' },
        { object: 'window', property: 'print', message: '严禁直调 window.print，请使用 printWithFallback' },
        { object: 'window', property: 'location', message: '严禁直调 window.location，请使用 @/core/platform' },
        { object: 'window', property: 'history', message: '严禁直调 window.history，请使用 navigateBack()' },
        { object: 'globalThis', property: 'open', message: '严禁通过 globalThis.open 绕过平台门禁' },
        { object: 'globalThis', property: 'localStorage', message: '严禁通过 globalThis.localStorage 绕过平台门禁' },
        { object: 'globalThis', property: 'sessionStorage', message: '严禁通过 globalThis.sessionStorage 绕过平台门禁' },
        { object: 'globalThis', property: 'location', message: '严禁通过 globalThis.location 绕过平台门禁' },
        { object: 'document', property: 'cookie', message: '严禁读写 document.cookie' },
        { object: 'document', property: 'title', message: '严禁直写 document.title，请调用 setPageTitle(title)' },
        { object: 'URL', property: 'createObjectURL', message: '严禁裸调 URL.createObjectURL，请使用 saveBlob 或 useProtectedFileObjectUrl' },
        { object: 'URL', property: 'revokeObjectURL', message: '严禁手管 URL.revokeObjectURL，统一由 src/core/platform 托管' }
      ]
    }
  }
```

### 4.2 `scripts/check-hardening-gates.mjs` 规则 5 精细白名单与测试桩边界

为防止开发者在 `src/core/utils/` 等非平台子目录新增浏览器耦合混过 ESLint 的 `ignores: ['src/core/**']`，在 `scripts/check-hardening-gates.mjs` 中增设规则 5，将 `src/core/` 内部豁免精确锁死到桥接文件级：

- **`PLATFORM_BRIDGE_ALLOWLIST`**：仅允许 `['src/core/platform/', 'src/core/storage/index.ts', 'src/core/http/transfer.ts', 'src/core/lodop/index.ts']` 访问底层存储、`window.open`、`createElement('a')`、`ObjectURL`；
- **`DYNAMIC_SCRIPT_ALLOWLIST`**：仅允许 `['src/core/platform/print.ts']` 包含受 `enableCLodopProbe` 默认关闭门控的 `document.createElement('script')`，全仓其余文件出现动态 `<script>` 注入或跨行 `<a ... download>` 一律报 `platform-global` / `raw-download-anchor` / `dynamic-script-injection` 失败（`exit 1`）。
- **`tests/**` 测试桩边界（覆盖存量 32 个涉宿主全局测试文件）**：门禁仅扫描 `src/**`，底层平台单测可合法 spy `URL.createObjectURL` / `window.open`；业务模块单测统一迁移至 `tests/helpers/platformStubs.ts` 的 `setupPlatformTestSpies()`（在 `beforeEach` 调用 `configurePlatformAdapters` 注入 `vi.fn()` 桩，在 `afterEach` 调用 `resetPlatformAdaptersForTest()` 复位），彻底告别直接篡改 JSDOM `window.location` 的脆弱写法。

---

## 5. 后端重写“去浏览器化”核心契约要求清单（直供第 5、6 册活文档）

> **债务号段对齐说明**：本节系统性反模式与新契约归口《总体五阶段总纲》规定的全局横切号段 **`BD-001 ~ BD-099`**（后端全局坏设计与 `/api/v2` 基础设施）及 **`SEC-040 ~ SEC-099`**（后端认证、过滤链、文件与签章安全基线；前端消除 URL `?token=` 对应 `SEC-001 ~ SEC-039`），具体单号与 `T-0074` 注册底表严格同源对齐。

| 契约编号与主题 | 存量后端“强绑定 PC 浏览器”病灶与 Java `文件:行` 实证 | 新后端 `/api/v2` 原生支持桌面端 / 移动端 App 强制协议标准 |
| --- | --- | --- |
| **契约一：纯 Header `Bearer` Access + Refresh Token 旋转与多端会话** | ① `OAuth2Filter.java:128-138` 允许 `request.getParameter("token")` 诱发 URL 泄密；② `SmUserTokenServiceImpl.java:38,56-71` 固定 12h 过期且以单 `userId` 为主键覆写（手机一登录即踢掉电脑端！）；③ **`ShiroConfig.java:59` 竟将 `"/api/**"` 配为 `"anon"`**！ | 1. **网关切流铁律**：率先废除 `"/api/**" = "anon"`，实施默认拒绝鉴权；<br/>2. **唯一鉴权通道**：仅解析 `Authorization: Bearer <access_token>`（15~30m），严禁读取 Query/Form `token`；<br/>3. **旋转刷新与多端并存**：`POST /api/v2/auth/refresh` 执行单次消费 Refresh Token 旋转（30d，App 存系统 Keychain/Keystore），会话表按 `session_id` 主键允许「桌面 + 移动 + Web」多端并存与按设备单点踢出。 |
| **契约二：短时效 HMAC 预签名文件下载/预览 URL** | ① `/dlid`（`FileController.java:210-358`）强依赖会话 `token`，迫使 `<img>` 与下载拼 `?token=`；② 免登预览页（`FileController.java:363-470`、`FileAccessController.java:55-137`）依赖 PC `#/notLoginOnlineFilePreview` 网页轮询且自审批路径未强绑定。 | 1. 鉴权端调用 `POST /api/v2/files/{fileId}/presign`（校验租户 `entId` 与单据读权限），换取与会话 Token 完全解耦的短时效（TTL `60~300s`）HMAC-SHA256 预签名流地址 `/api/v2/files/stream/{fileId}?disposition=inline\|attachment&expires=...&sig=...`；<br/>2. 原生 `<img>`、系统 QuickLook、`DownloadManager` 可直接消费；响应头遵循 RFC 5987 `filename*=UTF-8''...` 并附 `Content-Security-Policy: sandbox`。 |
| **契约三：移动端游标分页与列表轻量投影 DTO** | ① `MyPageHelp.java:13-35` 偏移量分页在高频审批变动下易重行/漏行；② `StmInfoServiceImpl.java:406-418` 列表直返富文本 HTML 大字段且循环 N+1；③ `EsignSealController.java:198-323` `findAll()` 全表拉内存假分页；④ `Jackson2Object.java:20-26` `null -> ""` 与 64 位雪花 `Long` 精度溢出隐患。 | 1. 移动端流式列表原生支持复合游标分页 `?cursor=...&limit=20` → `{ items, nextCursor, hasMore }`（`O(log N)` 索引扫描）；<br/>2. 列表强制使用 `*SummaryDto` 剥离富文本 HTML 与 `busiJsonData` 大字段（单页 `< 15 KB`）；<br/>3. 64 位雪花主键全量序列化为 JSON `string`，废弃全局 `null -> ""` 畸形序列化。 |
| **契约四：统一网关 CORS 自定义 Scheme 白名单与标准协议头** | `OAuth2Filter.java:34-35,84-88` 拦截无 token 的 `OPTIONS` 返回 HTTP 200 JSON，且 `FileController.java:300`、`ProcessTaskController.java:1027` 等 20+ 处手写残缺 `Access-Control-Allow-Headers` 漏掉 `Authorization` / `Idempotency-Key`。 | 1. 网关最高优先级统一处理 `OPTIONS` 预检（直返 `204`），清退全部 Controller 手写跨域头；<br/>2. Origin 白名单显式纳入桌面壳 `tauri://localhost`、`http://tauri.localhost` 与移动壳 `capacitor://localhost`、`https://localhost`；<br/>3. 统一放行 `Authorization, Idempotency-Key, X-Request-Id, X-Client-Platform, X-Client-Version, X-Device-Id`，全部非幂等写接口强制 Redis `Idempotency-Key` 去重。 |
| **契约五：电子签章 DeepLink 唤起 + 验签 Webhook + 轮询解耦** | `EsignServiceImpl.java:386` 硬编码回调 `https://oa.jxhflq.com:8888/#/index/mfindex`；`ShiroConfig.java:100-103` + `EsignSealController.java:74-136` 三个回调 `anon` 裸收 JSON，定义了 `EsignEncryption.java:322` `callBackCheck` 却从未调用。 | 1. 发起签署时按 `clientPlatform` 白名单动态下发 Universal Link / Custom Scheme（如 `hongfaoa://esign/callback`）或 Web 详情回跳地址，废除 `:8888` 硬编码；<br/>2. Webhook 入口强制校验 `X-Tsign-Open-SIGNATURE` HMAC 签名与时间戳防重放；<br/>3. 提供轻量 `GET /api/v2/esign/flows/{id}/status` 供 App 切回前台时主动轮询确认落章状态。 |
| **契约六：服务端标准 PDF 流式套打替代客户端 C-Lodop** | 后端无业务审批单 PDF 渲染接口，前端被迫在 `lodop/index.ts` 探测仅限 Windows PC 的 `http://localhost:8000/18000/CLodopfuncs.js`，macOS/Linux/iOS/Android 全端不可用且违反严格 CSP。 | 新增服务端统一版式渲染端点 `GET /api/v2/flows/instances/{wfInstId}/print.pdf`（融合真实审批流转日志、电子签章与防伪码输出标准 PDF 流或短时效预签名地址），Web 走内置 PDF Viewer，桌面/移动 App 直调系统 AirPrint / Mopria / 原生打印队列。 |

---

## 6. 桌面端（Tauri 2 / Electron）与移动端（Capacitor）后续壳工程最小接入验证沙盘大纲

### 6.1 零依赖污染的独立壳工程拓扑

`oa-web` 主仓不安装任何 `@tauri-apps/*`、`electron` 或 `@capacitor/*` 包，`package.json` 与 `pnpm verify` 保持 100% 纯净轻量；未来独立桌面壳仓库（`oa-desktop-shell`）与移动壳仓库（`oa-mobile-shell`）仅需通过 ~80 行启动桥接文件调用 `configurePlatformAdapters(...)` 即可挂载整套 `oa-web` 前端：

### 6.2 壳工程 ~80 行最小启动桥接参考实现（与第 2 节 TS 契约 100% 严格对齐）

```ts
// shell-entry.ts（位于独立 Tauri 2 / Electron / Capacitor 壳工程仓库，总计约 78 行）
import {
  configurePlatformAdapters,
  hydrateFromNativeSecureStorage,
  setRuntimeApiBaseUrl,
  type RuntimeShellKind
} from '@oa-web/core/platform'
import { downloadBlob } from '@oa-web/core/http/transfer'
import { mountOaWebApp } from '@oa-web/bootstrap'

export interface NativeHostBridge {
  shell: Exclude<RuntimeShellKind, 'web'>
  getSavedServerUrl: () => string | null
  saveServerUrl: (url: string | null) => Promise<void>
  secureLoadPrefix: (prefix: string) => Promise<Record<string, string>>
  secureSet: (key: string, value: string) => Promise<void>
  secureRemove: (key: string) => Promise<void>
  saveOrShareBytes: (bytes: Uint8Array, filename: string, mime: string) => Promise<void>
  previewNativeBytes: (bytes: Uint8Array, filename: string, mime: string) => Promise<void>
  openSystemBrowser: (url: string) => Promise<boolean>
  setNativeWindowTitle?: (title: string) => void
  printDocument: (jobTitle: string) => Promise<{ ok: boolean; reason?: string }>
  getTitlebarInsets?: () => { top: number; left: number; right: number }
}

export async function bootNativeOaClient(host: NativeHostBridge): Promise<void> {
  if (host.getTitlebarInsets) {
    const { top, left, right } = host.getTitlebarInsets()
    const root = document.documentElement
    root.dataset.shellTitlebar = 'overlay'
    root.style.setProperty('--oa-titlebar-inset-top', `${top}px`)
    root.style.setProperty('--oa-titlebar-inset-left', `${left}px`)
    root.style.setProperty('--oa-titlebar-inset-right', `${right}px`)
  }

  configurePlatformAdapters({
    runtime: {
      shell: host.shell,
      getApiBaseUrl: () => host.getSavedServerUrl() || 'https://oa.jxhflq.com/oa',
      setApiBaseUrl: (url) => host.saveServerUrl(url),
      getPublicBaseUrl: () => './'
    },
    storage: {
      nativeAsync: {
        loadPrefixEntries: (prefix) => host.secureLoadPrefix(prefix),
        setItem: (k, v) => host.secureSet(k, v),
        removeItem: (k) => host.secureRemove(k)
      },
      subscribeExternalChange: () => () => {}
    },
    file: {
      async saveBlob(blob, filename) {
        const bytes = new Uint8Array(await blob.arrayBuffer())
        await host.saveOrShareBytes(bytes, filename, blob.type || 'application/octet-stream')
      },
      async openProtectedFilePreview({ fileId, fileName, mode, reqId }) {
        if (fileId === '' || fileId == null) return
        if (mode === 'authorized-download') {
          if (reqId === '' || reqId == null) return
          const res = await downloadBlob(
            '/authorizedFileDownload',
            { fileId, down: 1, reqId },
            fileName || 'attachment'
          )
          await host.saveOrShareBytes(new Uint8Array(await res.blob.arrayBuffer()), res.filename, res.blob.type)
          return
        }
        const { blob, filename } = await downloadBlob(
          `/dlid/${encodeURIComponent(String(fileId))}/1`,
          undefined,
          fileName || 'attachment'
        )
        const bytes = new Uint8Array(await blob.arrayBuffer())
        if (mode === 'preview') await host.previewNativeBytes(bytes, filename, blob.type)
        else await host.saveOrShareBytes(bytes, filename, blob.type)
      }
    },
    navigation: {
      openExternalUrl: (safeUrl) => host.openSystemBrowser(safeUrl),
      setPageTitle(title) {
        document.title = title
        host.setNativeWindowTitle?.(title)
      }
    },
    print: {
      isCustomAdapter: true,
      enableCLodopProbe: false,
      print: async () => ({ channel: 'adapter', ...(await host.printDocument(document.title)) })
    }
  })

  await hydrateFromNativeSecureStorage()
  const initialServer = host.getSavedServerUrl()
  if (initialServer) await setRuntimeApiBaseUrl(initialServer)
  await mountOaWebApp('#app')
}
```

### 6.3 最小接入沙盘 7 项端到端验收矩阵

1. **动态换服与无 Cookie 登录（SB-01）**：在 `tauri://localhost` / `capacitor://localhost` 下将服务器地址动态切至 `http://127.0.0.1:14930/oa`，不重编前端包即完成登录、菜单加载与文件 URL 实时切换，全程 `document.cookie` 为空。
2. **冷启动安全存储预热与登出断流（SB-02）**：冷启动直入深链 `#/flow/waitdeal` 时，`hydrateFromNativeSecureStorage()` 先于路由守卫完成内存镜像填充，零误踢登录页；触发登出时在途慢请求被 `AbortController` 立即取消且零红框误报。
3. **异步 `saveBlob` 原生导出闭环（SB-03）**：触发台账 Excel 导出（含 `summary.ts:294`），移动端拉起系统分享/文件保存面板、桌面端拉起原生另存为对话框，用户操作完毕后按钮 loading 准确结束。
4. **免登预览死链根除（SB-04）**：点击通用附件组件 `OaAttachmentUpload` 及 11 个业务模块文件操作中的预览/下载，App 壳直接经 Header `token` 拉流调起原生 QuickLook / 系统预览器，零 `capacitor://localhost/#/notLogin...` 死链。
5. **受保护图片 LRU 加载与自动释放（SB-05）**：顶栏头像、企业 Logo（含修复后的 `EntEditDialog.vue`）、员工证件照全部显示为 `blob:` URL，同屏同 ID 仅发 1 次请求，登出瞬间全部 `revokeObjectURL` 清零。
6. **单窗口新页签平滑降级与外链白名单（SB-06）**：`SignFlowManageView` 查看关联流程在单窗口 App 内自动降级为 `router.push`；e签宝解约外链由系统浏览器安全打开；`javascript:` / `data:` / `file:` 伪协议链接 100% 阻断。
7. **严格 CSP 零违规与异形屏/Overlay 标题栏零遮挡（SB-07）**：注入 `default-src 'self'; script-src 'self'; img-src 'self' data: blob:` 响应头后控制台 `0` 违规、`0` 本地 `8000/18000` 请求；iPad/移动壳注入 `PrintAdapter` 不被 `isMobileDevice()` 误拦；刘海屏、底部横条与桌面无边框交通灯/控制钮零遮挡且顶栏可拖拽移窗。

---

## 附：三方源码穿透核对权威索引（`文件:行`）

- **后端 Java 源码（`D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app`）**：
  - `config/ShiroConfig.java:31,59,66,71-78,85-93,100-103,107`（`/api/**=anon` 陷阱、`/dlfile/**=anon`、免登与签章回调 `anon`、`/**=oauth2`）；
  - `modules/sys/oauth2/OAuth2Filter.java:34-35,76-138` & `OAuth2Realm.java:61-84` & `SmUserTokenServiceImpl.java:38,47-87`（Header/Query 双取 token、未授权返 HTTP 200 JSON、12h 单 `userId` 单活覆盖）；
  - `modules/sys/controller/SysLoginController.java:97-116,152-251,366-391` & `SmLoginServiceImpl.java:108-152`（登录/登出/切岗会话生命周期）；
  - `modules/sys/controller/FileController.java:114-185,210-470,583-593`、`servlet/FileServlet.java:23-118`、`FileAccessController.java:55-142`、`OnlinePreviewController.java:159-232`（`/upload`、`/dlid`、`/dlfile`、`/authorizedFileDownload` 单次 `isExecuted=1`、`/onlinePreview`）；
  - `modules/esign/controller/EsignFlowController.java:108-127`、`EsignSealController.java:74-136,198-323`、`service/impl/EsignServiceImpl.java:386,493`、`comm/EsignEncryption.java:322`（`:8888/#/index/mfindex` 硬编码回调与未调用的验签方法）；
  - `config/WebMvcConfigurer.java:45-104`、`config/Jackson2Object.java:13-29`、`common/pageHelp/MyPageHelp.java:13-35`、`modules/busi/service/impl/StmInfoServiceImpl.java:406-418`。
- **旧前端 Vue 2 源码（`D:\hf-project\oa\frontend\src`）**：
  - `Constant.js:8-32,54-65`、`common/js/utils/storage.js:4-118`、`common/js/http/httpAdapter.js:22-83`、`store/modules/frame/auth/index.js:100-235`、`App.vue:60-160`；
  - `common/js/utils/util.js:18-22,246-266,468-542`、`views/notLoginOnlineFilePreview/Index.vue:82-207`、`components/Base/Quilleditor/Quilleditor.vue:316-319`、`views/flow/form/publish_info/RedHeadFile.vue:1189-1195`、`views/signatureManagement/SignFlowManage.vue:348-363,416-429`、`common/js/utils/winprint.js:26-46`、`common/js/lodop/LodopFuncs.js:45-87`。
