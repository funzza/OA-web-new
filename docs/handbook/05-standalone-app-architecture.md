# 独立桌面端 / 移动端 App 架构解耦与演进指南（第 5 册）

> **文档定位**：宏发路桥 OA 网页前端（`oa-web`）面向未来独立桌面端（Electron / Tauri）与移动端（Capacitor / 原生 WebView）演进的权威解耦架构与壳接入实战指南。系统阐述 `src/core/platform/` 真实 7 文件薄适配层、核心运行时与安全解耦机制、Phase 3 独立静态服跨域无 Cookie 实网验真、旧后端会话探活陷阱（`LI-194`）剖析以及零业务代码改造的壳注入蓝图。  
> **适用读者**：后续承接桌面端/移动端独立 App 壳研发的跨端工程师、前端架构师及后端重写契约评审人。  
> **核验基准**：文中全部目录路径、导出符号、常量值、门禁白名单与实网指标均逐行核实自本仓 `src/core/platform/` 全部 7 个源码文件、`src/main.ts`、`src/core/storage/index.ts`、`src/core/http/instance.ts`、`src/core/http/transfer.ts`、`src/api/file-url.ts`、`src/app/router.ts`、`src/styles/tokens.scss`、`src/components/sensitive/OaSensitiveText.vue`、`eslint.config.mjs`、`scripts/check-hardening-gates.mjs` 及 Phase 3 实网验收记录。

---

## 1. 设计原则与 `src/core/platform/` 真实 7 文件薄适配层架构

### 1.1 解耦目标与反过度设计铁律

`oa-web` 当前定位为纯网页前端工程（PC / 平板 / 手机 H5 响应式），仓库内**零引入 Electron / Tauri / Capacitor 等重型跨端依赖**（遵循架构决策 `D26`）。为确保未来封装独立桌面 App 或移动 App 时无需改动 `src/modules/`、`src/flow/`、`src/api/` 下数百个业务文件，前端在公共核心层沉淀了 `src/core/platform/` 薄适配层，坚守四条架构底线：

1. **Web 端零运行时开销**：未调用注入接口时，全部适配器默认惰性装配为标准浏览器实现，保持与原有 Web 行为 100% 一致。
2. **绝不破坏同步调用契约**：Pinia Store（`src/stores/auth.ts`、`src/stores/setting.ts`）与 HTTP 请求拦截器（`src/core/http/instance.ts`）均同步读取 `swStorage.get()`；适配层通过「启动前一次性异步预热 + 同步内存镜像快路径 + 异步串行写穿透」兼容原生安全存储，严禁将 `swStorage` 改为异步 `Promise`。
3. **单向无环防 TDZ（暂时性死区）**：模块顶层严禁执行任何适配器工厂或跨环解引用；`src/core/storage/index.ts` 保持零向上导入纯叶子；`src/api/file-url.ts` 与 `src/core/http/instance.ts` 直导 `@/core/platform/runtime` 子模块，杜绝通过桶导出拉入循环依赖。
4. **双层机器门禁锁死防回退**：所有 `src/core/` 之外的业务、组件与接口代码均受 `eslint.config.mjs` 与 `scripts/check-hardening-gates.mjs` 联合约束，严禁直接触碰 `window.open`、`localStorage`、`sessionStorage`、`window.location`、`window.history`、`document.title`、`URL.createObjectURL` 等浏览器宿主全局 API。

### 1.2 `src/core/platform/` 真实 7 文件职责与精确导出清册

`src/core/platform/` 目录由 **1 个轻量注册与桶导出中枢 + 6 个职责单一的子适配模块**构成，共 7 个文件，全部单文件受控在 400 有效行门禁内：

| 序号 | 源码文件（物理行数） | 核心职责 | 精确导出符号与关键内部常量 |
| :---: | --- | --- | --- |
| 1 | `src/core/platform/index.ts`（98 行） | 平台适配器单一事实源注册中心、惰性单例托管与全量桶导出 | **类型**：`PlatformAdapters`（`:24`，聚合 `runtime` / `storage` / `file` / `navigation` / `print`）、`PlatformAdapterOverrides`（`:32`）<br/>**函数**：`configurePlatformAdapters`（`:60`）、`getPlatformAdapters`（`:80`）、`resetPlatformAdaptersForTest`（`:85`）<br/>**内部惰性单例**：`activeAdapters`（`:40`，模块加载期恒为 `null`，首次调用 `getPlatformAdapters()` 时才执行 `createDefaultPlatformAdapters()`）<br/>**桶导出**：`export *` 转发其余 6 个子模块 |
| 2 | `src/core/platform/runtime.ts`（163 行） | 动态网关基址解析、子服务寻址、原生壳运行环境识别、静态资源基址拼装与会话级在途请求断流 | **类型**：`RuntimeShellKind`（`'web' \| 'tauri' \| 'electron' \| 'capacitor'`）、`SubServiceKey`（`'management'`）、`RuntimeConfigAdapter`<br/>**函数**：`isValidApiBaseUrl`、`createWebRuntimeConfigAdapter`、`resolveApiBaseUrl`、`setRuntimeApiBaseUrl`、`isNativeShellRuntime`、`resolveWebAppBaseUrl`、`resolvePublicAssetUrl`、`getSessionAbortSignal`、`getSessionEpoch`、`onSessionCleanup`、`abortInFlightOnLogout`、`resetRuntimeStateForTest`<br/>**内部常量**：`DEFAULT_WEB_API_BASE = '/oa'`、`NATIVE_PROTOCOLS = Set(['file:', 'tauri:', 'capacitor:', 'app:'])` |
| 3 | `src/core/platform/storage.ts`（196 行） | 本地存储动态底层代理、原生安全存储启动前预热与异步串行写穿透、受控临时会话存储与跨标签页变更订阅 | **类型**：`NativeAsyncKVAdapter`、`ExternalStorageChange`、`SessionStorageLike`、`PlatformStorageAdapter`<br/>**对象/函数**：`createSafeSessionBacking`、`createWebPlatformStorageAdapter`、`hydrateFromNativeSecureStorage`、`getActiveLocalBacking`、`dynamicLocalBacking`、`sessionTempStorage`、`subscribeExternalStorageChange`、`resetPlatformStorageForTest`<br/>**叶子绑定**：模块底端 `:175` 下行调用 `setDefaultBackingResolver(() => getActiveLocalBacking())` |
| 4 | `src/core/platform/file.ts`（128 行） | 异步 `Promise` 二进制文件另存为与受保护文件预览/下载/免登授权下载三模态统一收口 | **类型**：`ProtectedFileAccessMode`（`'preview' \| 'download' \| 'authorized-download'`）、`ProtectedFilePreviewParams`、`FileMetadataResolver`、`FileTransferAdapter`<br/>**函数**：`registerFileNameResolver`、`createWebFileTransferAdapter`、`saveBlob`、`openProtectedFilePreview` |
| 5 | `src/core/platform/navigation.ts`（129 行） | 协议白名单外链跳转、单窗口原生壳路由降级、站内历史安全回退、路径安全快照与窗口标题同步 | **类型**：`OpenAppRouteOptions`、`NavigationAdapter`<br/>**函数**：`normalizeAllowedExternalUrl`、`createWebNavigationAdapter`、`openExternalUrl`、`openAppRoute`、`navigateBack`、`getCurrentPathname`、`setPageTitle`<br/>**内部常量**：`ALLOWED_EXTERNAL_PROTOCOLS = Set(['http:', 'https:', 'mailto:', 'tel:'])` |
| 6 | `src/core/platform/protectedMedia.ts`（207 行） | 受保护 `/dlid/{fileId}/1` 媒体 Header `token` 拉流、HTTP 200 JSON 假图片拦截、引用计数 LRU 缓存与登出全量 `revokeObjectURL` | **类型**：`UseProtectedMediaOptions`、`ProtectedMediaState`<br/>**函数**：`clearProtectedMediaCache`、`useProtectedFileObjectUrl`<br/>**内部常量与状态**：`MAX_CACHE_ENTRIES = 64`、`mediaCache`、`inFlightRequests`、`accessClock` |
| 7 | `src/core/platform/print.ts`（309 行） | 自定义 `PrintAdapter` 优先分发、默认关停 C-Lodop 端口探针、统一打印生命周期事件总线与浏览器原生打印降级 | **类型**：`PrintChannel`（`'adapter' \| 'clodop' \| 'browser' \| 'none'`）、`PrintOptions`、`PrintResult`、`CLodopProbeOptions`、`CLodopProbeResult`、`PrintAdapter`、`PrintLifecycleListener`<br/>**函数**：`subscribePrintLifecycle`、`isMobileDevice`、`browserPrint`、`createWebPrintAdapter`、`probeCLodop`、`isPrintSupported`、`printWithFallback`、`resetPrintStateForTest` |

> **兼容重导出层说明**：`src/core/lodop/index.ts` 仅保留一行 `export * from '../platform/print'`，使全仓 32 处历史 `printWithFallback` 调用零改动平滑切换至新打印适配层；`src/core/http/transfer.ts` 的 `saveBlobAsFile` 升级为异步 `async function` 并直接委托 `saveBlob`，一次打通 `src/api/**` 下全部批量导出接口的异步落盘完成时序。

### 1.3 模块依赖拓扑与防 TDZ 解耦红线

```mermaid
flowchart TD
  Shell["外部原生壳引导入口 (Electron / Tauri / Capacitor) — 挂载前调用 configurePlatformAdapters()"]
  Main["src/main.ts — hydrateFromNativeSecureStorage() / registerFileNameResolver() / useSettingStore()"]
  Biz["业务层与通用组件 (src/modules / src/flow / src/layouts / src/components)"]
  Gate["双层防回退门禁 (eslint.config.mjs + scripts/check-hardening-gates.mjs)"]

  subgraph PlatformLayer["src/core/platform/ 真实 7 文件薄适配层"]
    Index["index.ts — PlatformAdapters(:24) + 惰性单例 activeAdapters"]
    Runtime["runtime.ts — resolveApiBaseUrl / sessionEpoch / abortInFlightOnLogout"]
    PStorage["storage.ts — hydrateFromNativeSecureStorage / sessionTempStorage"]
    PFile["file.ts — saveBlob / openProtectedFilePreview"]
    PNav["navigation.ts — openExternalUrl / openAppRoute / navigateBack / setPageTitle"]
    PMedia["protectedMedia.ts — useProtectedFileObjectUrl (MAX_CACHE_ENTRIES=64)"]
    PPrint["print.ts — PrintAdapter / subscribePrintLifecycle / printWithFallback"]
  end

  LeafStorage["src/core/storage/index.ts (纯叶子模块) — swStorage / setDefaultBackingResolver (零向上导入)"]
  HttpInst["src/core/http/instance.ts — 请求拦截器实时注入 baseURL 与 AbortSignal"]
  HttpTrans["src/core/http/transfer.ts — downloadBlob / downloadAndSaveBlob / saveBlobAsFile"]
  FileUrl["src/api/file-url.ts — getApiBaseUrl / buildFileUrlById / buildFileUrlByPath"]
  Router["src/app/router.ts — resolveRouterHistory (VITE_ROUTER_MODE) + setPageTitle"]
  Sensitive["src/components/sensitive/OaSensitiveText.vue — 订阅 subscribePrintLifecycle"]

  Shell -->|"挂载前覆盖注入"| Index
  Main -->|"异步预热与解析器注册"| Index
  Biz -->|"统一调用平台能力 (严禁裸调宿主全局)"| Index
  Gate -.->|"静态拦截非白名单宿主全局调用"| Biz

  Index --> Runtime
  Index --> PStorage
  Index --> PFile
  Index --> PNav
  Index --> PMedia
  Index --> PPrint

  PStorage -->|"下行注入 resolver (单向无环)"| LeafStorage
  HttpInst -->|"直导子模块 (避开桶导出)"| Runtime
  HttpInst -->|"同步读取 token"| LeafStorage
  FileUrl -->|"直导子模块 (严禁走 index.ts)"| Runtime
  PMedia -->|"Header token 拉取 /dlid Blob"| HttpInst
  PMedia -->|"注册 onSessionCleanup"| Runtime
  PFile <-->|"函数声明提升级互导 (无顶层求值)"| HttpTrans
  Router -->|"直导 isNativeShellRuntime"| Runtime
  Router -->|"直导 setPageTitle"| PNav
  Sensitive -->|"订阅打印生命周期"| PPrint
```

#### 三条防 TDZ 与循环依赖铁律

1. **`activeAdapters` 严格惰性初始化**：`src/core/platform/index.ts:40` 将 `activeAdapters` 初始化为 `null`，模块求值期**严禁**调用 `createWeb*Adapter()`；由于 `index.ts` 与子模块存在 ESM 双向导入，全部跨模块调用（如 `getPlatformAdapters()`）必须位于函数体内，借助函数声明提升规避初始化死锁。
2. **`src/core/storage/index.ts` 严守零向上导入纯叶子地位**：`src/core/storage/index.ts:87-96` 仅暴露 `setDefaultBackingResolver(resolver)` 注入槽，绝不反向 `import` `src/core/platform/`；由 `src/core/platform/storage.ts:175` 在下行方向将 `() => getActiveLocalBacking()` 注入该槽位。每次 `swStorage.get/set/remove/keys/clearOwnPrefix` 均实时调用 `resolveActiveBacking()`，避免工厂闭包在导入期静态锁死浏览器的 `window.localStorage`，从而保障启动预热后无缝切换至原生内存镜像。
3. **底层基础模块直导子路径，绕开桶导出**：
   - `src/api/file-url.ts:7` 与 `src/core/http/instance.ts:18` 均显式写 `import { ... } from '@/core/platform/runtime'`，严禁经 `@/core/platform` 桶导入，防止将 `protectedMedia.ts -> httpClient` 传递链拉入 `instance.ts` 自身求值路径造成 TDZ；
   - `src/core/http/transfer.ts:12` 与 `src/core/platform/file.ts:12` 之间存在 `saveBlobAsFile <-> downloadBlob` 函数级互导，双侧均保持 `export async function` 函数声明形式，严禁改为 `export const xxx = () => {}` 箭头常量导出。

---

## 2. 核心解耦机制深度剖析

### 2.1 运行时动态换服、子服务寻址与会话级断流

独立桌面/移动 App 打包后不再依赖同源 Nginx 反向代理，且常需在登录页或企业切换场景下动态指向不同私有化部署服务器。`src/core/platform/runtime.ts` 与 `src/core/http/instance.ts` 协同构成完整的动态寻址与断流闭环：

1. **实时动态解析网关基址（`resolveApiBaseUrl()`）**：
   - `src/core/http/instance.ts:86-91` 移除了 `axios.create` 顶层固化的 `baseURL`，改为在请求拦截器（`:102`）逐次执行 `config.baseURL = config.baseURL || resolveApiBaseUrl()`。
   - `resolveApiBaseUrl()`（`src/core/platform/runtime.ts:70-78`）按严格优先级求值并剔除尾斜杠：**运行期内存覆写 `runtimeApiBaseUrlOverride` → 宿主适配器 `runtime.getApiBaseUrl()` → 构建期环境变量 `import.meta.env?.VITE_API_BASE_URL` → Web 默认兜底 `DEFAULT_WEB_API_BASE`（`'/oa'`）**。
   - 配套 `setRuntimeApiBaseUrl(nextUrl)`（`:81-92`）在写入前经 `isValidApiBaseUrl()`（`:44-54`）强校验，仅放行单斜杠相对路径（显式阻断 `//` 与 `/\` 协议相对开放重定向）或合法 `http:`/`https:` 绝对地址；切换瞬间自动触发 `abortInFlightOnLogout('api-base-url-switched')` 并调用宿主持久化回调 `runtime.setApiBaseUrl?.(...)`。
   - 遗留园区经营子服务同步解耦：`src/api/management/index.ts:68-76` 的 `resolveManagementBaseUrl()` 优先读取 `getPlatformAdapters().runtime.getSubServiceBaseUrl?.('management')`，未配置时才回落 `VITE_MANAGEMENT_API_BASE_URL` 或空串同源相对路径。
2. **会话纪元（`sessionEpoch`）与 `AbortController` 全量断流**：
   - `src/core/platform/runtime.ts:29-31` 维护活跃 `sessionController: AbortController`、单调递增的 `sessionEpoch` 及清理钩子集合 `sessionCleanupHooks`。
   - 每次 HTTP 请求均在拦截器（`src/core/http/instance.ts:103`）自动挂载 `config.signal = config.signal ?? getSessionAbortSignal()`。
   - 当用户主动登出（`src/stores/auth.ts:381`）、切换兼职岗位（`src/stores/auth.ts:223`）、跨标签页被动登出重置（`src/stores/auth.ts:357`）或动态切换服务器地址（`runtime.ts:90`）时，统一调用 `abortInFlightOnLogout(reason)`（`runtime.ts:141-157`）：
     1. 立即执行 `sessionEpoch += 1`；
     2. 先将 `sessionController` 轮换为全新 `new AbortController()`（保证紧随其后的 `logoutApi()` 或新会话请求使用全新未取消信号，不受断流误杀）；
     3. 对旧 `previous.abort(reason)` 发出中止信号，瞬间取消上一会话全部在途慢请求；
     4. 逐一执行 `sessionCleanupHooks`（单钩子异常独立捕获，不阻断其余清理，如清空受保护媒体 Blob 缓存）。
   - **静默取消防误弹红框**：`src/core/http/instance.ts:201-206` 在响应错误拦截器首部判定 `axios.isCancel(error) || error.code === 'ERR_CANCELED'`，仅配对关闭全局 Loading 后直接 `Promise.reject(error)`，严禁记录诊断错误缓存、严禁弹出「网络请求异常」红框或触发二次 401 重定向。
   - **站内消息轮询纪元校验**：`src/core/polling/useMessagePolling.ts:116-121` 在发起 `fetchNewestMsg()` 前采样 `const epoch = getSessionEpoch()`，异步返回后若 `epoch !== getSessionEpoch()` 或轮询器已销毁，立即丢弃陈旧响应（不播提示音、不刷新未读列表）；同时其音频资源基址（`:63`）经 `resolvePublicAssetUrl('media')` 动态拼接，自动兼容 `/next/` 灰度子路径与原生壳本地包路径。

### 2.2 异步 `Promise` 文件保存与受保护媒体 LRU 桥

#### 异步文件保存与三模态受保护文件访问（`src/core/platform/file.ts`）

移动端 iOS WKWebView 与 Android WebView 普遍忽略 `<a download="blob:...">` 点击，且跨端下载/系统分享面板天生为异步过程。平台层完成以下收口：

- **异步另存为通道 `saveBlob(blob, filename): Promise<void>`**：Web 默认实现（`file.ts:53-71`）创建临时隐藏 `<a>` 触发下载后，显式执行 `await Promise.resolve()` 让出一个微任务再在 `finally` 中调用 `URL.revokeObjectURL(objectUrl)`，消除 Safari / Firefox 大文件提前吊销竞态；`src/core/http/transfer.ts:73-75,203` 将 `saveBlobAsFile` 升级为 `async` 并在 `downloadAndSaveBlob` 内 `await`，使全仓所有导出按钮无需改代码即可等待原生写盘/分享面板完成。
- **三模态 `openProtectedFilePreview(params)`（`file.ts:73-116`）**：
  - `mode: 'authorized-download'`：携带 `reqId` 走 `downloadBlob('/authorizedFileDownload', { fileId, down: 1, reqId })`（经 HTTP 拦截器统一注入 Header `token`），取得真实二进制流后转交 `await saveBlob(...)`，避免异步回调内 `window.open` 遭移动端弹窗拦截导致后端一次性 `isExecuted` 授权码报废。
  - `mode: 'preview'`：动态拼接 `${resolveApiBaseUrl()}/onlinePreview?fileId=...&c=...&b=...&clientType=web` 并经 `openExternalUrl` 打开。后端 `OnlinePreviewController` 仅消费 `fileId`/`c`/`b`/`clientType`，已按前端安全收口铁律彻底剥离查询串凭据；同时通过 `toQuerySegment` 过滤后端 `Jackson2Object` 序列化的空串 `""` 与 `null`。
  - `mode: 'download'`：若缺省 `fileName` 则按需调用 `src/main.ts:35` 预先注册的 `fileNameResolver`（即 `getFileNameApi`，可选 `failOnMetadataError` 控制异常策略），拼接保留子路径的 `${resolveWebAppBaseUrl()}#/notLoginOnlineFilePreview/Index?fileId=...&fileName=...` 并经 `openExternalUrl` 打开；原生壳可覆写整个 `openProtectedFilePreview` 直接调用 Header `token` 下载并拉起系统原生文档预览器。

#### 受保护媒体 Blob 桥与引用计数 LRU（`src/core/platform/protectedMedia.ts`）

旧后端存在两套截然不同的静态资源通道，跨端媒体渲染必须严格区分：

- **公开静态通道 `/dlfile/**`**：后端 `ShiroConfig` 放行 `anon`，`FileServlet` 直接输出字节流且不校验 `token`。`src/api/file-url.ts:58-69` 的 `buildFileUrlByPath` 已永久移除旧 `token` 参数，仅拼接动态 `${getApiBaseUrl()}/dlfile${cleanPath}`，用于富文本正文中无需鉴权的插图与物资二维码等。
- **受保护文件通道 `/dlid/{fileId}/1`**：受 `OAuth2Filter` 保护。`src/api/file-url.ts:40-46` 的 `buildFileUrlById` 同样永久移除 `token` 形参，严禁在 `<img src>` 上拼 `?token=`；所有受保护头像、企业 Logo、证件照统一改用 `useProtectedFileObjectUrl(fileIdRef, options)`（`src/core/platform/protectedMedia.ts:139-207`）：
  1. **Header `token` 拉流与跨服隔离键**：底层通过 `httpClient.request<Blob>({ method: 'GET', url: '/dlid/.../1', responseType: 'blob', showLoading: false, showError: false, skipInterceptor: true })` 拉取二进制，由请求拦截器自动注入 Header `token`（零 URL 凭据、零 Cookie）；缓存键 `buildCacheKey(fileId)` 形式为 `` `${resolveApiBaseUrl()}|${fileId}` ``（`:46`），确保动态切换后端服务器后不会误命中旧网关同 `fileId` 图片。
  2. **拦截 HTTP 200 JSON 假图片**：后端 `OAuth2Filter` 在未授权或文件缺失时仍返回 HTTP 200 + `application/json` 错误包。`:93-97` 严格校验 `!res.data || res.data.size === 0 || contentType.includes('application/json')`，一旦命中立即抛出 `protected_media_invalid_blob` 并回落至 `fallbackUrl`（如 `DEFAULT_AVATAR_SVG` / `DEFAULT_LOGO_SVG`），防止把 JSON 文本塞进 `blob:` URL 渲染破图。
  3. **并发去重与 `MAX_CACHE_ENTRIES = 64` 空闲 LRU 逐出**：同一 `key` 并发挂载（如顶栏头像与个人中心同屏渲染）通过 `inFlightRequests` 合并为单次网络请求；`mediaCache` 维护 `{ objectUrl, refCount, lastAccessedAt }`，组件经 `onScopeDispose` 卸载或 `fileIdRef` 变化时递减 `refCount` 并触发 `evictIdleOverflow()`（`:50-63`）——仅当缓存总量超过 `64` 条时，按 `lastAccessedAt` 升序逐出 `refCount <= 0` 的闲置项并调用 `URL.revokeObjectURL`，绝不误伤仍在屏幕显示的活跃图片。
  4. **迟到竞态守卫与登出全量回收**：每次加载递增局部 `requestSeq`，组件已卸载或 `fileId` 已切换时对迟到返回立即释放引用并丢弃；首次使用 composable 时自动向 `runtime.ts` 注册 `onSessionCleanup(() => clearProtectedMediaCache())`（`:129-133`），登出或切换服务器瞬间吊销并清空全部 `ObjectURL`，杜绝跨账号内存图像残留。

### 2.3 打印解耦：默认关停 C-Lodop 探针与敏感字段打印态协同

`src/core/platform/print.ts` 在承接全仓 32 处打印入口的同时，一次性根治了旧版 `lodop` 模块阻碍独立 App 与严格 CSP 的三大瓶颈：

1. **自定义 `PrintAdapter` 优先于移动端 UA 短路**：`printWithFallback`（`:261-304`）首行检查 `adapter.isCustomAdapter !== false`（通过 `configurePlatformAdapters({ print: { print: ... } })` 注入时，`index.ts:72-74` 自动将 `isCustomAdapter` 置为 `true`），优先交由原生壳打印桥执行；仅当使用默认 Web 适配器（`isCustomAdapter === false`）且运行于移动端 H5 浏览器时，才保持历史兼容（`D14`）返回 `{ channel: 'none', ok: false, reason: 'mobile_unsupported' }`。
2. **默认关停 C-Lodop 动态 `<script>` 端口探测**：`createWebPrintAdapter()` 将 `enableCLodopProbe` 默认设为 `false`（`:185`）。`probeCLodop()`（`:221-249`）仅执行零副作用的内存检测（检查 `window.getCLodop` 是否已存在）；若未显式开启 `enableScriptProbe` / `enableCLodopProbe`，直接返回 `{ available: false, error: 'clodop_probe_disabled' }`，**彻底杜绝向 `<head>` 动态注入 `http://localhost:8000/18000/CLodopfuncs.js` 触发严格 CSP `script-src 'self'` 违规与混合内容拦截**。
3. **统一打印生命周期总线与 `OaSensitiveText` 零明文 DOM 协同**：
   - `subscribePrintLifecycle(listener)`（`print.ts:118-132`）聚合三条触发通道——浏览器 `window` 的 `beforeprint`/`afterprint` 事件、`window.matchMedia('print')` 媒体查询变更，以及 `browserPrint()` / `printWithFallback()`（含自定义原生壳 `PrintAdapter` 与 C-Lodop 分支）内的同步广播 `notifyPrintLifecycle(true/false)`；具备连续同态去重、单订阅者异常隔离、以及无订阅者时零全局监听残留（末位订阅者释放即解绑）特性。
   - 敏感隐私展示组件 `src/components/sensitive/OaSensitiveText.vue:134-139` 订阅该生命周期：屏幕浏览态 DOM 仅存在掩码文本（身份证、银行卡、手机号、薪资默认零隐藏明文副本，防止 DOM 抓取与截图泄露）；一旦进入打印态（无论是点击业务打印按钮、桌面壳调用自定义打印桥，还是用户按 `Ctrl+P`），回调立即同步覆写 `valueElRef.value.textContent = printText.value`，打印结束后于 `finally` 瞬间还原为掩码态，兼顾业务单据合规打印与屏幕防泄密。

### 2.4 路由模式切换与移动端/桌面壳布局令牌体系

1. **受控路由历史模式（`VITE_ROUTER_MODE`）**：
   - `src/app/router.ts:403-412` 导出 `resolveRouterHistory(rawMode?, baseUrl?)`，默认采用 `createWebHashHistory(base)`，天然兼容 `/next/` 同域灰度子路径与旧系统 `#/...` 书签。
   - 仅当构建环境变量显式配置 `VITE_ROUTER_MODE=history` **且** `!isNativeShellRuntime()` 为真时，才启用 HTML5 `createWebHistory(base)`；在 `file:`、`tauri:`、`capacitor:`、`app:` 等本地包协议或已注入原生壳运行时（`runtime.shell !== 'web'` / `__TAURI_INTERNALS__` / `Capacitor`）下自动保底回退为 Hash 路由，防止本地文件加载刷新白屏。
2. **四向安全区与桌面 Overlay 标题栏令牌（`src/styles/tokens.scss:158-172`）**：
   - 异形屏安全区：`--oa-safe-area-top/right/bottom/left` 映射至 `env(safe-area-inset-*, 0px)`（配合 `index.html` 的 `viewport-fit=cover` 生效，普通桌面浏览器自动求值 `0px`）。
   - 桌面壳 Overlay 自定义标题栏避让：`--oa-titlebar-inset-top/left/right`（Web 默认 `0px`，桌面壳按 macOS 红绿灯或 Windows 窗控区宽度注入对应像素值）。
   - 统一有效顶栏高度：`--topbar-effective-height: calc(var(--topbar-height) + var(--oa-safe-area-top) + var(--oa-titlebar-inset-top))`，同步驱动顶栏高度、滚动偏移计算与水印避让，移动断点将 `--topbar-height` 重定义为 `56px` 时自动跟随。
3. **外壳布局、拖拽区与触控防溢出落实**：
   - 顶栏（`src/layouts/components/app-topbar.scss:21-23,330-346`）：四向内边距自动叠加 `--oa-safe-area-*` 与 `--oa-titlebar-inset-*`；当桌面壳在根节点标记 `html[data-shell-titlebar='overlay']` 时，整条 `.app-topbar` 自动开启 `-webkit-app-region: drag` 充当可拖拽标题栏，同时顶栏内全部 `button`、`a`、`input` 及 `.topbar-icon-btn`、`.mobile-menu-btn`、`.topbar-breadcrumb`、`.topbar-search-btn`、`.feedback-trigger-btn`、`.theme-toggle-btn`、`.message-badge-btn`、`.user-trigger` 显式声明 `-webkit-app-region: no-drag`，杜绝拖拽热区吞掉点击。
   - 流程吸底栏（`src/flow/components/FlowActionBar.vue:153-155,225-227`）：底部与左右内边距分别采用 `calc(12px + var(--oa-safe-area-bottom))` 与 `calc(... + var(--oa-safe-area-left/right))`，避免 iOS Home Indicator 遮挡主审批按钮；同时 `src/styles/index.scss` 保持 `oa-page` 路由切场过渡仅使用 `opacity`（禁用 `transform`/`filter`/`will-change`），确保过渡期间不创建新的 `position: fixed` 包含块破坏吸底栏定位。

---

## 3. Phase 3 独立 App 实证与 `LI-194` 会话探活闭环

### 3.1 `5176` 独立静态服跨域直连 `14930` 实网验收结果

在 Phase 3 实网验收（任务 `T-0090` 专项验证 + `T-0091` 缺陷清零后的终态全仓回归）中，使用脱离 Nginx 反向代理的独立静态构建产物模拟「独立桌面/移动 App 壳直连远端业务网关」的真实运行态，完成了全链路真机实测：

| 实测维度 | 验收环境与配置 | 终态实测结果与量化指标 |
| --- | --- | --- |
| **独立 App 生产构建与无代理静态托管** | 以 `VITE_API_BASE_URL=http://127.0.0.1:14930/oa` 构建独立包，托管于无 `/oa` 反向代理的静态端口 `http://127.0.0.1:5176` | 构建零报错，全程捕获发往 `http://localhost:5176/oa/*` 的误回退代理请求严格为 **`0`** |
| **无 Cookie 纯 Header `token` 跨域鉴权** | 浏览器访问 `http://localhost:5176` 跨源直连 `http://127.0.0.1:14930/oa`（独立上下文辅助账号） | 登录前、登录后与受保护媒体加载完成后 `document.cookie` 始终严格等于 `""`；`POST /oa/sm/login`、`GET /oa/sm/user/getCurrUser`、`GET /oa/sm/menu/nav` 均跨源直连 `14930` 返回 **HTTP 200 / `code=0`**，**`0`** CORS 失败 |
| **跨源受保护图片 Blob 预览** | 跨源上传测试图片至 `POST /oa/upload`，再以 Header `token`（零 URL 凭据、零 Cookie）拉取 `GET /oa/dlid/<id>/1` | 历史缺失物理文件返回的 HTTP 200 `application/json` 被准确拦截未上屏；有效二进制流（`image/PNG`）成功转换为 `blob:` URL 渲染上屏，**`0`** `?token=` 查询串暴露 |
| **严格 HTTP CSP 零违规与零端口探针** | `5175` 预览服下发 `Content-Security-Policy` 含 `script-src 'self'`（零 `'unsafe-inline'`、零 `'unsafe-eval'`）、`object-src 'none'`、`img-src 'self' data: blob:` | 登录页、门户水印、富文本详情、ECharts、LogicFlow SVG、绩效页与流程表单点击打印全程 **`0`** `securitypolicyviolation`、**`0`** `pageerror`、**`0`** 发往 `localhost:8000` / `18000` 的 C-Lodop 探针请求 |
| **三档视口与 H5 `375×812` 零横向溢出** | `1680×960`、`1280×720`、`375×812` 三档视口覆盖登录页、浅/暗首页、业务列表与流程表单（结合元素级 `getBoundingClientRect` 校验） | 经 `T-0091` 修复冷启动主题未初始化（`DEF-P3-003`）、窄屏顶栏与宽表溢出（`DEF-P3-004`）、生产包命令式消息样式缺失（`DEF-P3-005`）后，**全部三档视口（含 `375×812` 浅/暗首页、列表与流程页）实现零横向溢出**，H5 侧栏抽屉与流程吸底栏正常；全仓 27 份 E2E 规格 **`378 passed / 0 failed / 0 skipped`** 终态全绿 |

> **后端 CORS 现状核实**：旧后端 `WebMvcConfigurer`（`corsFilter`）与 `OAuth2Filter`（`OPTIONS` 预检放行）及 `FileController`（`/dlid/{fileId}/{down}`）均回写 `Access-Control-Allow-Origin: *` 并在允许头列表中包含 `token` 与 `Content-Type`，因此无 Cookie 的纯 Header `token` 模式在独立 App 跨源场景天然畅通。

### 3.2 `LI-194` 会话探活割裂深度剖析与架构启示

Phase 3 独立 App 实网测试同时坐实了一项隐蔽的旧后端契约割裂（登记于旧系统与后端固有问题台账 `LI-194`），对所有未来独立壳工程具有决定性警示意义：

#### 根因源码链路

1. **Shiro 匿名放行绕过 OAuth2 令牌拦截**：后端 `ShiroConfig.java:59,63,64,107` 将 `GET /oa/sm/checkLogin` 显式配置为 `anon`，导致请求直接绕过 `OAuth2Filter`，根本不会解析 HTTP 请求头中的 `token`。
2. **控制器仅读 Cookie 关联的 Shiro Session**：`SysLoginController.java:258-271` 的 `/sm/checkLogin` 实现仅读取 Shiro 容器的 Cookie Session 判定登录态——在同域浏览器恰好存在有效 Shiro Cookie 时可能返回 `true`，但在**跨域独立 Web、Electron / Tauri 桌面壳、Capacitor 移动壳等无 Cookie 场景下，即使携带完全合法的 Header `token`，该接口仍恒返回 `HTTP 200 / code=0 / data=false`**。

#### 前端闭环现状

- **全仓业务活检统一切换为 `getCurrUserApi`**：前端路由冷启动单飞静默验活（`src/stores/auth.ts:287-334` `verifyColdStartSession()`，由 `src/app/guards.ts:40-47,65-77` 触发）与会话恢复均统一调用 `GET /oa/sm/user/getCurrUser`（`src/api/sys/auth.ts:95-99`）。该端点受 `OAuth2Filter` 严格校验 Header `token`，在同域 Web 与跨源无 Cookie 独立 App 中表现 100% 一致。
- **遗留接口零调用方**：`src/api/sys/auth.ts:81`（`checkLoginApi`）与 `src/stores/auth.ts:339`（`checkLogined`）仅保留函数签名兼容，经全仓静态检索确认**零业务视图、零守卫、零 Composable 调用**。

#### 对独立 App 壳架构的三条刚性启示

1. **严禁开启 `withCredentials: true`**：后端返回 `Access-Control-Allow-Origin: *`，客户端一旦误开 `withCredentials: true` 将直接触发浏览器/WebView CORS 协议硬阻断；独立壳必须始终坚持「零 Cookie + 请求头 `token`」纯无状态鉴权模型。
2. **原生壳唤醒复检复用 `verifyColdStartSession()`**：移动端从后台切回前台（`appStateChange`）或桌面端休眠唤醒时，如需主动探活服务端会话，必须调用经 `getCurrUserApi` 驱动的 `authStore.verifyColdStartSession()`（或重新拉取 `fetchCurrentUser()`），**严禁直接请求 `/sm/checkLogin` 或调用 `checkLogined(true)`**。
3. **驱动新后端契约统一**：在未来后端重写阶段（详见第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》与第 4 册《前后端安全架构与全量安全审计报告》），应将 `/sm/checkLogin` 废弃或纳入统一 Header 鉴权链（对应历史债 `BD-102`），彻底消除同域 Cookie 与跨源 Header 的双轨分裂。

---

## 4. 未来桌面壳 & 移动壳接入实战蓝图（零业务代码改造）

### 4.1 宿主工程组织与启动时序契约

未来构建独立桌面端或移动端时，推荐建立独立的轻量壳工程（例如 `oa-desktop-shell` 或 `oa-mobile-shell`），以标准依赖或构建产物形式引入 `oa-web`，**绝不在 `oa-web` 业务目录内混写任何平台条件分支**。

壳工程唯一的侵入点位于渲染进程启动最前端——**在 `oa-web` 执行 `bootstrap()` 之前单点调用 `configurePlatformAdapters(overrides)`**，严格遵守以下时序：

1. **阶段 1（壳注入期）**：壳入口脚本同步调用 `configurePlatformAdapters(...)`，将原生安全存储、原生文件另存为/预览、原生导航、原生打印与初始服务器地址适配实现注入 `src/core/platform/index.ts`。
2. **阶段 2（存储预热期）**：`src/main.ts:28-35` 的 `bootstrap()` 自动执行 `await hydrateFromNativeSecureStorage()`，一次性将原生安全存储中全部 `_SW_<ENV>_*` 键值拉入同步内存镜像 `nativeMirrorStore`，随后注册 `registerFileNameResolver(getFileNameApi)`。
3. **阶段 3（Vue 挂载期）**：依次执行 `createApp(App)` → `registerPlugins(app)` → `useSettingStore()`（冷启动同步主题至 `html[data-theme]`）→ `setupGuards(router)` → `setupAppHttpHooks(router)` → `setupGlobalErrorCapture(app)` → `app.use(router)` → `app.mount('#app')`。由于镜像已预热，首屏路由守卫与深链跳转可同步读取完整 `token` 与 `userInfo`，零闪屏、零丢失深链。

### 4.2 桌面壳（Electron / Tauri）与移动壳（Capacitor / 原生 WebView）适配对照表

| `PlatformAdapters` 子域与方法 | Electron / Tauri 桌面壳推荐实现 | Capacitor / 原生 WebView 移动壳推荐实现 | 业务侧受益（零改造） |
| --- | --- | --- | --- |
| **`runtime.shell`** | `'electron'` 或 `'tauri'` | `'capacitor'` | `isNativeShellRuntime()` 自动判真；路由保底 Hash；站内 `openAppRoute` 自动受控降级 |
| **`runtime.getApiBaseUrl` / `setApiBaseUrl`** | 从原生配置文件（如 Tauri `plugin-store` / Electron `electron-store`）读取与持久化私有化 OA 网关地址（`https://<host>/oa`） | 从原生 Preferences / SharedPreferences / UserDefaults 读取与持久化网关地址 | 登录页调用 `setRuntimeApiBaseUrl(url)` 即可运行时换服并自动断流旧请求 |
| **`runtime.getSubServiceBaseUrl`** | 按 `'management'` 返回独立配置的园区子服务网关 URL（未配置时返回空串） | 同左 | 园区经营模块全部接口自动切至正确基址 |
| **`runtime.getPublicBaseUrl`** | 本地包加载返回 `'./'` 或 `'/'` | 返回 `'/'` | 提示音 `media/*.mp3` 与静态资产不偏离本地包路径 |
| **`storage.nativeAsync`**（`NativeAsyncKVAdapter`） | Electron `safeStorage` 加密存储 / Tauri `keyring`（Windows Credential Manager / macOS Keychain），实现 `loadPrefixEntries(prefix)`、`setItem`、`removeItem` | iOS Keychain / Android EncryptedSharedPreferences（Keystore），按 `_SW_<ENV>_` 前缀批量载入与逐键异步落盘 | `swStorage.get/set` 保持 100% 同步快路径，会话令牌脱离明文 Web Storage 落入系统安全区 |
| **`storage.subscribeExternalChange`** | 单窗口返回空解绑 `() => {}`；多窗口桌面壳经 IPC 广播跨窗登出/切号事件并映射为 `{ key, newValue }` | 单 WebView 返回 `() => {}`；可在原生壳后台切回前台时主动触发业务探活 | 复用 `authStore.initCrossTabSync` 跨窗登出与切号联动 |
| **`file.saveBlob(blob, filename)`** | 调用系统原生另存为对话框（Electron `dialog.showSaveDialog` + `fs.writeFile` / Tauri `plugin-dialog` + `plugin-fs`）将 `ArrayBuffer` 落盘，完成后 `resolve` | 将 Blob 转 Base64/二进制写入 App 缓存目录（`Filesystem.writeFile`）并拉起系统分享/打开面板（`Share` / `FileOpener`），用户操作完成或调起成功后 `resolve` | 全仓 55+ 处报表导出与授权下载在移动端不再静默失效 |
| **`file.openProtectedFilePreview(params)`** | `'preview'` 走系统默认浏览器或内置独立 PDF/预览子窗口；`'download'` / `'authorized-download'` 可经 Header `token` 调 `downloadBlob` 后落盘并用系统默认程序打开 | `'preview'` 与 `'download'` 均建议改走原生带 Header `token` 下载至临时目录，再调 iOS QuickLook / Android `FileProvider` Intent 预览，彻底绕开 WebView 弹窗与免登 Hash 页 | 附件预览、证照原件、发票原件在桌面与移动端获得原生级体验 |
| **`navigation.openExternalUrl(safeUrl)`** | Electron `shell.openExternal(safeUrl)` / Tauri `plugin-opener` 交由操作系统默认浏览器打开（`navigation.ts` 前置已过协议白名单校验） | Capacitor `Browser.open({ url: safeUrl })` 拉起 iOS `SFSafariViewController` / Android Chrome Custom Tabs | e签宝外部解约签章、发票查验链接不再在当前 WebView 内跳走丢失未保存表单 |
| **`navigation.openAppRoute(loc, opts)`** | 单窗口模式直接走 `opts.router.push(loc)`；如需支持多窗口，可由主进程创建携带 `#${router.resolve(loc).fullPath}` 的子窗口 | 强制当前 WebView 内 `opts.router.push(loc)`（默认 `isNativeShellRuntime()` 已自动降级） | 签章关联流程详情跳转杜绝 `tauri://`/`capacitor://` 抛给系统浏览器白屏 |
| **`navigation.navigateBack(router, fallback)`** | 保留默认 `router.options.history.state?.back` 判断 | 除按钮返回外，同步在原生壳监听 Android 物理返回键（`App.addListener('backButton')`）统一转发至 `navigateBack(router, '/index/mfindex')` | 深链直达审批单后按返回键平滑回退至待办列表，不直接杀掉 App |
| **`navigation.setPageTitle(title)`** | 同步更新 `document.title` 并通过 IPC 调用原生窗体 `setTitle(title)` | 仅写 `document.title` 或同步原生导航栏标题 | 任务栏与窗口标题实时跟随当前企业简称与模块页名 |
| **`print.print(options)`**（`PrintAdapter`） | Electron `webContents.print()`（或 `printToPDF` 后拉起系统预览）；Tauri 调原生 WebView 打印或服务端/本地 PDF 打印桥；返回 `{ channel: 'adapter', ok: true }` | 调用 Capacitor Print 插件（iOS AirPrint / Android `PrintManager`）或导出 PDF 交由系统分享打印；因 `isCustomAdapter` 自动置为 `true`，可突破 H5 移动端短路限制 | 全仓 32 处审批单打印入口与 `OaSensitiveText` 打印态明文切换零改动生效 |
| **标题栏与安全区 CSS 契约** | 启用无边框 Overlay 标题栏时，在 `<html>` 设置 `data-shell-titlebar="overlay"` 并写入 `--oa-titlebar-inset-top` / `-left` / `-right`（如 macOS 左侧 `76px`、Windows 右侧 `138px`） | 确保 WebView 开启 `viewport-fit=cover` 与边缘延伸（Edge-to-Edge），系统自动填充 `env(safe-area-inset-*)` 供 `--oa-safe-area-*` 消费 | 顶栏可原生拖拽且按钮不被吞点击，刘海屏与底部手势条自动避让 |

### 4.3 启动挂载前壳注入代码骨架（TypeScript 参考实现）

以下骨架严格对齐本仓真实导出的类型与函数名，展示了零业务侵入的壳层接入范式。实际接入时仅需将桥接桩（`desktopBridge` / `mobileBridge`）替换为对应框架（Electron Preload IPC、Tauri `@tauri-apps/api` 或 Capacitor Plugins）的具体调用即可。

#### 示例 A：Electron / Tauri 桌面壳注入骨架

```ts
import {
  configurePlatformAdapters,
  type NativeAsyncKVAdapter,
  type RuntimeConfigAdapter
} from '@/core/platform'

interface DesktopBridge {
  getConfig: (key: string) => string | null
  setConfig: (key: string, value: string | null) => Promise<void>
  secretLoadByPrefix: (prefix: string) => Promise<Record<string, string>>
  secretSet: (fullKey: string, rawValue: string) => Promise<void>
  secretRemove: (fullKey: string) => Promise<void>
  saveFileWithDialog: (filename: string, bytes: Uint8Array) => Promise<boolean>
  openExternal: (safeUrl: string) => Promise<void>
  setWindowTitle: (title: string) => void
  printCurrentWindow: () => Promise<boolean>
}

export function installDesktopShellAdapters(bridge: DesktopBridge): void {
  // 1. 如启用无边框自定义标题栏，提前注入避让令牌与拖拽区标记
  document.documentElement.dataset.shellTitlebar = 'overlay'
  document.documentElement.style.setProperty('--oa-titlebar-inset-top', '0px')
  document.documentElement.style.setProperty('--oa-titlebar-inset-right', '138px')

  // 2. 构造原生安全存储异步适配（Keychain / Credential Manager）
  const nativeAsync: NativeAsyncKVAdapter = {
    loadPrefixEntries: (prefix) => bridge.secretLoadByPrefix(prefix),
    setItem: (fullKey, rawValue) => bridge.secretSet(fullKey, rawValue),
    removeItem: (fullKey) => bridge.secretRemove(fullKey)
  }

  // 3. 在 oa-web bootstrap() 执行前单点覆盖平台适配器
  const runtime: Partial<RuntimeConfigAdapter> = {
    shell: 'tauri', // Electron 壳可设为 'electron'
    getApiBaseUrl: () => bridge.getConfig('apiBaseUrl'),
    setApiBaseUrl: (url) => bridge.setConfig('apiBaseUrl', url),
    getSubServiceBaseUrl: (service) =>
      service === 'management' ? (bridge.getConfig('managementBaseUrl') ?? '') : '',
    getPublicBaseUrl: () => '/'
  }

  configurePlatformAdapters({
    runtime,
    storage: { nativeAsync },
    file: {
      async saveBlob(blob, filename) {
        const buffer = new Uint8Array(await blob.arrayBuffer())
        await bridge.saveFileWithDialog(filename || 'download', buffer)
      }
    },
    navigation: {
      async openExternalUrl(safeUrl) {
        await bridge.openExternal(safeUrl)
        return true
      },
      setPageTitle(title) {
        document.title = title
        bridge.setWindowTitle(title)
      }
    },
    print: {
      enableCLodopProbe: false,
      canPrint: () => true,
      async print() {
        const ok = await bridge.printCurrentWindow()
        return { channel: 'adapter', ok, reason: ok ? undefined : 'native_print_canceled' }
      }
    }
  })
}
```

#### 示例 B：Capacitor / 原生 WebView 移动壳注入骨架

```ts
import { downloadBlob } from '@/core/http/transfer'
import {
  configurePlatformAdapters,
  type NativeAsyncKVAdapter,
  type ProtectedFilePreviewParams
} from '@/core/platform'

interface MobileBridge {
  getGatewayUrl: () => string | null
  saveGatewayUrl: (url: string | null) => Promise<void>
  keystoreLoadByPrefix: (prefix: string) => Promise<Record<string, string>>
  keystoreSet: (fullKey: string, rawValue: string) => Promise<void>
  keystoreRemove: (fullKey: string) => Promise<void>
  saveAndShareFile: (filename: string, bytes: Uint8Array, mimeType: string) => Promise<void>
  openNativePreview: (filename: string, bytes: Uint8Array, mimeType: string) => Promise<void>
  openSystemBrowser: (safeUrl: string) => Promise<void>
  printViaSystem: () => Promise<boolean>
}

export function installMobileShellAdapters(bridge: MobileBridge): void {
  const nativeAsync: NativeAsyncKVAdapter = {
    loadPrefixEntries: (prefix) => bridge.keystoreLoadByPrefix(prefix),
    setItem: (fullKey, rawValue) => bridge.keystoreSet(fullKey, rawValue),
    removeItem: (fullKey) => bridge.keystoreRemove(fullKey)
  }

  configurePlatformAdapters({
    runtime: {
      shell: 'capacitor',
      getApiBaseUrl: () => bridge.getGatewayUrl(),
      setApiBaseUrl: (url) => bridge.saveGatewayUrl(url),
      getPublicBaseUrl: () => '/'
    },
    storage: {
      nativeAsync,
      subscribeExternalChange: () => () => {}
    },
    file: {
      async saveBlob(blob, filename) {
        const bytes = new Uint8Array(await blob.arrayBuffer())
        await bridge.saveAndShareFile(filename || 'download', bytes, blob.type)
      },
      async openProtectedFilePreview(params: ProtectedFilePreviewParams) {
        if (params.fileId === '' || params.fileId === null || params.fileId === undefined) return
        // 移动壳统一下载二进制（Header token 自动注入），再调起系统 QuickLook / FileProvider
        const res =
          params.mode === 'authorized-download' && params.reqId != null && params.reqId !== ''
            ? await downloadBlob(
                '/authorizedFileDownload',
                { fileId: params.fileId, down: 1, reqId: params.reqId },
                params.fileName || 'download'
              )
            : await downloadBlob(
                `/dlid/${encodeURIComponent(String(params.fileId))}/1`,
                undefined,
                params.fileName || 'download'
              )
        const bytes = new Uint8Array(await res.blob.arrayBuffer())
        if (params.mode === 'preview') {
          await bridge.openNativePreview(res.filename, bytes, res.blob.type)
        } else {
          await bridge.saveAndShareFile(res.filename, bytes, res.blob.type)
        }
      }
    },
    navigation: {
      async openExternalUrl(safeUrl) {
        await bridge.openSystemBrowser(safeUrl)
        return true
      }
    },
    print: {
      // 显式注入自定义打印后 isCustomAdapter 自动升级为 true，优先于 isMobileDevice() 分发
      enableCLodopProbe: false,
      canPrint: () => true,
      async print() {
        const ok = await bridge.printViaSystem()
        return { channel: 'adapter', ok }
      }
    }
  })
}
```

> **动态切换私有化网关接入提示**：若未来独立 App 登录页增加「服务器地址」配置弹窗，仅需在弹窗保存时调用 `await setRuntimeApiBaseUrl(userInputUrl)`（内部自动执行格式白名单校验、取消旧网关在途请求、清空旧媒体缓存并触发 `runtime.setApiBaseUrl` 持久化），随后继续走既有 `authStore.login(...)` 流程即可，无需重启 WebView。

---

## 5. 防回退机器门禁与跨端演进核查清单

为防止后续日常业务迭代重新引入浏览器宿主强耦合，仓库已在 `eslint.config.mjs` 与 `scripts/check-hardening-gates.mjs`（随 `pnpm verify` 的 `lint` 与 `check:hardening` 自动执行）建立了双层静态锁死机制：

### 5.1 平台解耦双层机器门禁对照

| 防护层 | 精准拦截范围 | 唯一合法白名单 | 业务侧合规替代入口 |
| --- | --- | --- | --- |
| **`eslint.config.mjs`**（Flat Config 规则块） | `src/**/*.{ts,tsx,js,jsx,vue}` 禁止裸调与经 `window`/`globalThis`/`document`/`URL` 访问 `localStorage`、`sessionStorage`、`indexedDB`、`location`、`history`、`open`、`close`、`print`、`document.cookie`、`document.title`、`URL.createObjectURL`、`URL.revokeObjectURL`；Vue 模板经 `vue/no-restricted-syntax` 禁止 `<a download>`、`<a :download>` 与表达式内宿主全局访问；`eslint-comments/no-restricted-disable` 封死行级禁用绕过 | 仅豁免 `src/core/**` 与自动生成类型文件 `src/types/api/oa-api.ts` | 统一改调 `@/core/platform` 导出的 `saveBlob`、`openProtectedFilePreview`、`openExternalUrl`、`openAppRoute`、`navigateBack`、`getCurrentPathname`、`setPageTitle`、`sessionTempStorage`、`useProtectedFileObjectUrl`、`printWithFallback` 与 `@/core/storage` 的 `swStorage` |
| **`scripts/check-hardening-gates.mjs`**（规则 8 & 规则 9） | **规则 8a（`token-in-url`）**：全仓 `src/**` AST + 模板禁拼 `[?&]token=`；<br/>**规则 8b（`js-href-uri`）**：全仓 `.vue` 模板禁用 `href="javascript:..."`；<br/>**规则 9a（`platform-global`）**：词法作用域精确拦截上述全部受限宿主全局 API 及 `document.createElement('a')`；<br/>**规则 9b（`raw-download-anchor`）**：拦截单/多行 `<a ... download>`；<br/>**规则 9c（`dynamic-script-injection`）**：拦截全仓 `document.createElement('script')` | **规则 9a 精确白名单（`PLATFORM_BRIDGE_ALLOWLIST`，严禁扩大）**：`src/core/platform/`、`src/core/storage/index.ts`、`src/core/http/transfer.ts`、`src/core/lodop/index.ts`；<br/>**规则 9c 精确白名单（`DYNAMIC_SCRIPT_ALLOWLIST`，严禁扩大）**：`src/core/platform/print.ts` | 任何新增宿主桥接能力必须封装进 `src/core/platform/` 对应职责文件并补充离线单测，严禁向白名单追加业务路径 |

### 5.2 新壳工程上线前必检清单

1. **零 Cookie 与零代理验证**：确认壳内静态资源加载与业务接口请求完全分离，无 `/oa` 本地代理回退，`document.cookie === ""`，且所有 `httpClient` 请求未启用 `withCredentials: true`。
2. **冷启动深链与存储预热验证**：确认 `configurePlatformAdapters` 严格早于 `bootstrap()` 执行；杀进程冷启动后直接拉起审批单深链，验证 `hydrateFromNativeSecureStorage()` 预热完成且路由守卫通过 `getCurrUserApi`（绝非 `/sm/checkLogin`）验活直达目标单据。
3. **动态换服与登出断流验证**：在弱网慢请求挂起期间执行退出登录或切换服务器地址，确认旧请求被 `AbortController` 立即中止且界面零误弹网络异常红框，受保护头像/Logo 缓存 `ObjectURL` 全量吊销，不发生跨账号或跨环境数据串写。
4. **严格 CSP 与打印/下载回归**：验证 WebView 启用 `script-src 'self'` 严格 CSP 时，点击打印零 `localhost:8000/18000` 脚本请求且 `OaSensitiveText` 打印态明文与打印后掩码复位正常；验证报表 Excel 导出与附件预览/下载在桌面端另存为与移动端系统预览均能顺利完成。
5. **视口与安全区视觉核查**：在桌面无边框 Overlay 标题栏、平板分屏与手机 `375×812`（含刘海/灵动岛与底部手势条）下复核顶栏拖拽不吞按钮点击、流程吸底栏不贴边、主文档零横向滚动溢出。
