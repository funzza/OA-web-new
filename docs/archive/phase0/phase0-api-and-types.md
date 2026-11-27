# 阶段 0 专题 B：后端接口与类型生成方案

> 调查人：子代理「专题 B：后端接口与类型生成」。本文为阶段 0 技术定型输入之一（对应总纲 D6「接口类型」与 11.1 节专题 B）。
> 调查基线（只读）：后端 `D:\hf-project\oa\backend` @ `94e9638b`（master，2026-10-12）；旧前端 `D:\hf-project\oa\frontend` @ `87d191f7`（master，2026-10-12）。
> 小样目录：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\api-types\`（已保留，含 pnpm-lock.yaml 精确版本锁定）。
> 全程未启动后端、未连数据库、未访问生产环境；对 backend / frontend / 控制仓库零写入。

---

## 一、现状事实（均带 文件:行 或脚本证据）

### 1.1 后端规模与 Controller 分布

只读脚本 `api-types/scripts/scan-backend.js` 扫描 `src/main/java` 下 2889 个 `.java` 文件，结果存 `api-types/scripts/scan-result.json`：

| 指标 | 数值 |
|---|---|
| `@RestController` / `@Controller` 类 | **217** |
| public 映射方法（含类级+方法级映射） | **1281** |
| 带 `@Api` 的 Controller | 9（4.1%） |
| 带 `@ApiOperation` 的 Controller | 12 |
| `@ApiOperation` 总数 | 77（占 1281 个方法的 **6.0%**） |

按业务模块（包 `com.hongfa.oa.app.modules.<模块>`）分布（controllers / methods）：

```
busi 49/203        performance 47/173   sys 24/176       staff 16/169
project 14/148     rpt 17/53            process 5/61     wf 5/50
licence 4/38       administrative 4/31  drp 4/30         esign 5/27
car 3/27           finance 5/22         flowgroup 1/18   material 4/17
asset 2/12         msg 1/10             attendance 1/4   costledger 1/4
detection 1/3      sellmanage 1/3       documentGenerate 1/1
external 1/0       app-root 1/1（GolablExceptionEndpoint）
```

DTO 侧（脚本按类名含 DTO/VO/BO/Form/Query/Req/Resp/Result/R 粗筛）：214 个类中 24 个有 `@ApiModel`；`@ApiModelProperty` 277 个 vs private 字段 1753 个（约 15.8%）。

**结论：Swagger 注解覆盖率极低，不能作为类型生成的依据。**

### 1.2 Swagger 配置与 springfox 版本

- 配置类 `backend/src/main/java/com/hongfa/oa/app/SwaggerDocConfig.java`：
  - `:30-31` `@Configuration` + `@EnableSwagger2`；
  - `:33-34` `@Value("${oa.swagger.enable}")` 开关；
  - `:49-51` `Docket(DocumentationType.SWAGGER_2).enable(enableSwagger)`；
  - `:54` 扫描包 `RequestHandlerSelectors.basePackage("com.hongfa.oa.app")`（全量，含 fileview/mq 等非 modules 包）；
  - `:55` `PathSelectors.any()`；
  - `:40-47` 全局头参数 `ticket`（string, header, required=false）——**与旧前端实际发送的头不一致，后端也不读该头**（见 1.6）。
- 版本：`backend/pom.xml:35` `<swagger.version>2.9.2</swagger.version>`，依赖 `io.springfox:springfox-swagger2` 与 `springfox-ui` 均 2.9.2（`pom.xml:392-402`）。
- 部署：`application.yml:9` 端口 4890、`:12` `server.servlet.context-path: /oa`。
- 开关分环境：`application-dev.yml:93-94` `oa.swagger.enable: true`；`application-test.yml:70-71` true；**`application-pro.yml:91-92` `enable: false`（生产禁用）**。
- 兼容性：后端 Spring Boot **2.4.2**（`pom.xml:22-23`），springfox 2.9.2 与该版本兼容；dev 另显式配置 `spring.mvc.pathmatch.matching-strategy: ant_path_matcher`（`application-dev.yml:53-54`）。
- Shiro 放行文档端点：`ShiroConfig.java:53-57`（`/swagger-ui.html`、`/swagger-resources/**`、`/v2/**`、`/webjars/**`、`/swagger/**`）。

**运行期推断（未启动后端验证，属静态推断）**：dev/test  profile 下文档地址为 `http://localhost:4890/oa/v2/api-docs`，UI 为 `/oa/swagger-ui.html`；即使 94% 方法无注解，springfox 也会按 `@RequestMapping/@GetMapping/@PostMapping` 扫出全部 217 个 Controller 的路径、HTTP 方法、`@RequestParam/@RequestBody` 参数名与少量 DTO 结构，但 operation summary 基本为空、DTO 无字段注释。生产环境该端点关闭，**不能从生产拉取**。

### 1.3 返回值：96% 是统一包装 `Result`

脚本统计 1281 个方法的返回类型：**`Result` 1231 个（96.1%）**、`void` 26、具体类型 23、`Map` 1。

- `backend/src/main/java/com/hongfa/oa/app/common/core/Result.java:9-11`：`Integer code` / `String message` / **`Object data`**。
- 因为 `data` 是 `Object`，springfox 只能产出无属性 object。小样实证：openapi-typescript 生成的 `Result.data` 是 `Record<string, never>`（`api-types/src/types/oa-api.ts:89`），**不携带任何业务字段信息**。
- 真正载荷类型藏在各 Service 返回值里（如登录的 `Map<String,Object>`，见 `SmUserTokenServiceImpl.java:79-84`），Swagger 完全不可见。
- 另有 **59 个 Controller** 用 `@RequestParam Map<String, String>` 收参（如 `HolidayController.java:104-105` 的 `/record`），参数结构同样不可见。

### 1.4 统一响应结构与 code 0/1/2 的产生位置

- 实际类是 `com.hongfa.oa.app.common.core.Result`，JSON 字段为 **`code` / `message` / `data`**。经复核确认：总纲 `MASTER-PLAN.md:62` 只定义 code 取值语义（0 成功 / 1 失效 / 2 无权限 / 其他业务错误），**并未出现 `msg` 或 `data` 字段名**；「msg」只是任务书与口头表述的惯用写法。旧前端读取的也是 `data.message`（`frontend/src/common/js/http/axios.js:102`）。新前端类型统一按 `message` 定义。
- 取值枚举 `ResultStatus.java:18-26`：`-1` 未知错误、`0` success、`1` token失效、`2` 没有权限、`3` 记录重复、`4` 密码已失效、`100` 文件不支持。
- **code=1 产生位置**：
  - `modules/sys/oauth2/OAuth2Filter.java:88`（请求无 token，直接写 response 返回 `Result.error(ERROR_UNAUTHORIZED)`）；
  - `OAuth2Filter.java:112`（Shiro 登录失败 `onLoginFailure`）；
  - `common/exception/BaseExceptionHandler.java:218`（`AuthenticationException`）。
- **code=2 产生位置**：`BaseExceptionHandler.java:206`（`AuthorizationException`，即 Shiro `@RequiresPermissions` 校验失败；全后端共 **526 处** `@RequiresPermissions`）。
- HTTP 状态码层面：业务错误一律 HTTP 200 + `Result`；只有过滤器层（无 token）在进入 Controller 前就直接写回 JSON。

### 1.5 鉴权拦截（token 校验）与 ignore 路径

- Shiro 配置 `config/ShiroConfig.java:44-110`：自定义 `oauth2` 过滤器（`:49`），链尾 `/**` 走 oauth2（`:107`）。
- `modules/sys/oauth2/OAuth2Filter.java:128-138` `getRequestToken`：**先读请求头 `token`，再读查询参数 `token`**；`isAccessAllowed` 恒返回 false（`:72`），即除 anon 外全部要求 token。
- anon 白名单（`ShiroConfig.java:53-106`）中与前端相关的：`/sm/login`、`/sm/selectJobLogin`、`/sm/switchPartTimeJob`、`/sm/code`、`/sm/checkLogin`、`/sm/checkWxMinOpenId`、`/onlinePreview`、`/dlfile/**`、`/preview/**`、`/directory/**`、`/fileAccess/**`、`/authorizedFilePreview/**`、`/authorizedFileDownload/**`、`/getCorsFile/**`、`/file/localDownload/**`、`/api/**`、`/project/integration/**`（`:105`），以及 **11 条**绩效/签章/SSO 免登细粒度路径（`ShiroConfig.java:94-104`：绩效模板 6 条 `:94-99`、签章回调 4 条 `:100-103`、SSO `:104`）。
- **历史双轨令牌头（重要）**：旧前端 `common/js/http/axios.js:15` 发的是 `Authorization: token <token>`，但后端**从不读 Authorization 头**；真正生效的是 `common/js/http/httpAdapter.js:25/34/64` 的 `headers.token`。新前端只需发送 `token` 头。
- CORS：`OAuth2Filter.java:34-35` 的 `CORS_ALLOW_HEADERS` 显式放行 `token` 与 `Idempotency-Key`（绩效 V2 写接口依赖）。

### 1.6 文件上传、下载、Excel 导出的接口方式

只读脚本 `api-types/scripts/scan-transfer.js`（结果 `scan-transfer.json`）：

| 模式 | 命中数 | 典型证据 |
|---|---|---|
| `MultipartFile` 命中行 | 19（其中 7 行是 import；非 import 12 行；**Controller 方法参数级用法 8 处**：7 个公开映射方法 + `FileController.java:515` 私有校验方法） | `sys/controller/FileController.java:114-115`（`POST /upload`，多文件 `getFiles("file")` `:124`）；`car/CarManageController.java:144`；`licence/LicenceInfoController.java:320`；`project/ProjectConbookController.java:337/543/709`；`project/BillOfCostsExcelController:50` |
| `response.getOutputStream` / OCTET_STREAM | 56 | `common/excel/export/ExcelExportUtil.java:79/108/138/169` |
| `Content-disposition` 响应头 | 47 | `ExcelExportUtil.java:76`（`attachment;filename*=utf-8''…xlsx`）；`common/utils/ExcelExportHelper.java:1255/1280`（gb2312+iso8859-1 的 `.xls`）；`busi/LabccController.java:229` |
| EasyExcel / POI / `@Excel` | 47 | `com.alibaba.excel.EasyExcel` 为主，`administrative/ExpressTransceiverController.java:415-416` |
| `ResponseEntity<…>` / `byte[]` | 77 | 多为绩效 V2 的 `@RequestBody(required=false) byte[] rawRequestBody` 原始报文模式与签章回调 |

- 上传：`multipart/form-data`，字段名固定 `file`，返回 `Result`（data 为 `List<FileInfo>`）。真实上传/导入接口点共 7 个公开映射方法（`FileController.java:114`、`CarManageController.java:144`、`LicenceInfoController.java:320`、`ProjectConbookController.java:337/543/709`、`BillOfCostsExcelController.java:50`）——注意脚本原始命中数 19 含 7 行 import，不能按 19 估算接口数。
- 下载/导出：**不返回 JSON**，直接写 `HttpServletResponse` 流 + `Content-disposition` 文件名头（EasyExcel 写 `.xlsx`；老 POI 工具类写 `.xls` 且文件名用 gb2312 编码）。附件下载入口：`FileController.java:210` `/dlid/{fileId}/{down}`、`:220` `/file/dlid/{fileId}/{down}`（`@RequiresPermissions("file:dlid")`）、`:226` `/download`。
- **签章回调是例外，不走 `Result`**：`esign/controller/EsignSealController.java:75/98/119` 三个回调（`signFlowFinish` / `signRescissionInitiate` / `signRescinded`，路径在 `ShiroConfig.java:100-103` anon 放行）返回 `ResponseEntity<ResponseData>`，其中 `ResponseData` 是控制器内部类（`EsignSealController.java:142-153`，字段 `int code` + `String message`），实际响应为 HTTP 200 + `{code:200, message:"success"}`——**没有 data、code 语义与 Result 的 0/1/2 无关**，新前端联调需单独类型化（入参是 `@RequestBody Map<String,Object>`，同样不可见）。
- 对新前端的含义：这类接口必须 `responseType: 'blob'`（或 form/iframe 兜底），并自行解析文件名头；**无法用 JSON 类型描述**，属类型体系的边界。

### 1.7 旧前端接口调用方式（对照）

只读脚本 `api-types/scripts/scan-frontend.js`（结果 `scan-frontend.json`）：

| 指标 | 数值 |
|---|---|
| `.vue` 文件总数 | 460 |
| 页面直调 `httpAdapter`（httpCall）的 .vue | **173** |
| import `@/api/*` 封装文件的 .vue | 37（几乎全是绩效 V2 页面） |
| 直调 axios 的 .vue | 0 |
| 两者都用 | 3 |
| `src/api/` 下 `.js` 封装文件 | 31 个（另有 `AGENTS.md` 一份，`find -type f` 总数 32；performanceV2 占 29 个，单文件导出 1~16 个函数） |
| 业务代码直接用 `qs` | 0 处；用 `FormData` 的 .vue | 1 个 |

- 请求链：`httpAdapter.js`（httpCall.get/post/request，设 `headers.token`、可附自定义头如 `Idempotency-Key`）→ `http.js`（业务码分发）→ `axios.js`（全局拦截器）。
- 参数写法（`common/js/http/config.js`）：GET 参数走 `params` + `Qs.stringify` 序列化（`:31-33`）；**POST 默认 JSON 体**（`transformRequest` 即 `JSON.stringify`，`:7-12`；`Content-Type: application/json;charset=UTF-8` `:25-28`）；`timeout: 60000`（`:35`）。
- 响应语义：`http.js:88-94` code==0 resolve 完整 Result；`axios.js:47-61` code==0 放行，非 0 走 `_doBusinessError`（`:99-147`：code 1 → 确认框 + 跳 `/auth/login`；code 2 → 提示 + 跳 `/auth/noauth`；-1/3/其他 → 错误提示）。
- 三个请求开关（新前端应原样承接）：`showError`（默认 true，`axios.js:23-25`）、`skipInterceptor`（`:19`）、`preserveResultError`（`:57`，绩效 V2 依赖：HTTP 200 业务失败以原始 Result reject 且不弹全局提示）。
- 好样板：`src/api/performanceV2/selfFormApi.js`（httpCall.request + `preserveResultError:true` + `showError:false` + `Idempotency-Key` 头，契约冻结注释）；`src/api/AGENTS.md` 已有接口契约修改纪律（改路径/字段/签名前必须确认，不擅自发明后端字段）。

### 1.8 登录链与权限数据源接口（独立复核后补查）

以下接口是新前端登录/外壳/权限体系的必要输入，初版文档遗漏，经复核补查如下：

| 接口 | 源码 | 返回 |
|---|---|---|
| `POST /sm/login` | `SysLoginController.java:152-153` | `Result.success(Map{token, expire, isTemporary, jwtToken, days?})`（`SmUserTokenServiceImpl.java:79-84`；多兼职账号时 data 为 `List<StaffPartTimeDto>` 供选角色，`:206-208`） |
| `POST /sm/logout` | `SysLoginController.java:243-251` | `Result.success()`（**无 data**，服务端删 token 记录 + Shiro 登出） |
| `GET /sm/checkLogin` | `SysLoginController.java:258-271` | `Result.success(Boolean)`；anon 路径，无 token 时返回 `success(false)` 而非 code=1 |
| `GET /sm/user/getCurrUser` | `SysUserController.java:62-69` | `Result.success(SmUserExtend)`（含 `roleDtoList` 角色列表） |
| `GET /sm/menu/nav` | `SysMenuController.java:43-69` | `Result.success(Map{menus: List<MenuNode>, permissions: Set<String>})`——`menuUrl` 即 hash 路由（如 `#/flow/holiday`），`permissions` 即按钮权限码，是新前端动态菜单与 `usePermission()` / `v-permission`（总纲 6.2）的**唯一数据来源** |

- **token 存储与旧前端兼容（阶段 1 验收门禁依赖项）**：旧前端令牌经 `httpAdapter.js:25/34/64` 从 `storage.local.get('token')` 读取，storage 层为 `localStorage`、键名前缀 `_SW_` + 构建环境名大写 + `_`（生产 `_SW_PRODUCTION_`）、值格式 `{value, expires, time}`（总纲 `MASTER-PLAN.md:63`，实现见旧 `src/common/js/utils/storage.js`）；同域存储键还有 `isLogend`、`userInfo`、`authMenuList`、`authMenus`（含按钮权限 `permissions`）。新前端请求封装的 `getToken()` 必须走 storage 兼容层读同一键，否则灰度期同域共享登录态（总纲 5.3/D8）不成立。
- 上述 5 个接口 + 菜单/权限结构均已纳入小样 api 层（`src/api/auth.ts`：login/logout/checkLogin/getCurrUser/getNavMenu）。

---

## 二、小样做法与证据（全部实际跑过）

位置：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\api-types\`（目录已保留）。

### 2.1 做法

1. **手写最小 Swagger 2.0 样例** `swagger/oa-sample.swagger.json`：按 springfox 2.9.2 运行期大致产出形态（含 `ticket` 全局头、`basePath: /oa`、`Result` 的 data 为无属性 object），覆盖 **3 个真实 Controller 的 4 个操作**：
   - `POST /sm/login`（`SysLoginController.java:152`，`@RequestBody LoginInfo`）；
   - `POST /busi/holiday/submit`、`GET /busi/holiday/info?wfInstId=`（`HolidayController.java:62/94`，流程表单接口）；
   - `POST /upload`（`FileController.java:114`，multipart）。
   - definitions 逐字段转写自源码：`LoginInfo.java:12-15`、`WfHoliday.java:19-21`、`StmHoliday.java`（14 个业务字段）、`WfBaseMsg.java:14-19`、`FileInfo.java:12-14`、`StmHolidayExtend extends StmHoliday`（用 allOf 表达）；并放入 springfox **产不出**的手工补齐模型 `LoginData`（依据 `SmUserTokenServiceImpl.java:79-84`：token/expire/isTemporary/jwtToken/days）。
2. **Swagger 2 → OpenAPI 3**：`swagger2openapi` 转换（`basePath /oa` 转入 `servers`，paths 不含前缀——已核实转换产物 `build/oa.openapi3.json` 的 `servers: [https://localhost:4890/oa, http://localhost:4890/oa]`）。
3. **生成 TS 类型**：`openapi-typescript` → `src/types/oa-api.ts`（349 行）。
4. **axios 1.x 封装小样**：`src/http/request.ts`（token 头、code 0/1/2 分发、`BusinessError`、`uploadFile` 多文件 FormData、`downloadFile` blob + 文件名头解析，**含 `showError`/`skipInterceptor`/`preserveResultError` 三开关**）+ `src/http/result.ts`（`ApiResult<T>` 手工补齐泛型）+ `src/api/{auth,holiday,file}.ts`（接口层，含登录链 5 接口与 `preserveResultError` 用法演示）+ `src/usage.ts`（strict 模式用法）。
5. **`tsc --noEmit` 验证** + 一次负向测试。

> 复核修订记录：初版小样漏实现 `preserveResultError`（文档宣称有、代码无），复核后已在 `src/http/request.ts` 补齐（非 0/1/2 业务失败时不弹全局提示、以 `BusinessError.raw` 暴露原始 Result，对齐旧 `axios.js:57`/`http.js:104`），并在 `src/api/holiday.ts` 的 `pageHolidayRecord` 演示，重跑 `tsc --noEmit` exit=0（日志 `scripts/pipeline-recheck.log`）。

### 2.2 实际跑过的命令与结果

日志存档：`api-types/scripts/pipeline.log`、`api-types/scripts/negative-test.log`、`api-types/scripts/pipeline-recheck.log`（均为真实输出落盘）。

```text
# 依赖安装（pnpm，registry=https://registry.npmmirror.com）
pnpm add -D typescript openapi-typescript swagger2openapi
pnpm add -D typescript@5        # 降到 5.x（7.0.2 与 openapi-typescript peer 不符）
pnpm add axios
→ axios@1.21.0 / openapi-typescript@7.13.0 / swagger2openapi@7.0.8 / typescript@5.9.3
  （pnpm-lock.yaml 已锁定精确版本）

# 1. Swagger 2 → OpenAPI 3
pnpm exec swagger2openapi swagger/oa-sample.swagger.json -o build/oa.openapi3.json
→ exit=0

# 2. 生成 TS 类型
pnpm exec openapi-typescript build/oa.openapi3.json -o src/types/oa-api.ts
→ ✨ openapi-typescript 7.13.0  🚀 build/oa.openapi3.json → src/types/oa-api.ts [82.6ms]  exit=0

# 3. 类型检查（strict: true）
pnpm exec tsc --noEmit
→ exit=0（无任何输出）

# 4. 负向测试（证明类型约束真实生效）：临时文件故意写错字段
src/negative-test.ts: holiday: { holidayTypeNotExist: '3' }
pnpm exec tsc --noEmit
→ error TS2353: Object literal may only specify known properties, and 'holidayTypeNotExist'
  does not exist in type '{ wfInstId?: number; ... finishTime?: string; } & { ...; }'   exit=2
（临时文件已删除）

# 5. 依赖精确版本确认
pnpm list --depth=0 → axios@1.21.0；openapi-typescript@7.13.0；swagger2openapi@7.0.8；typescript@5.9.3
```

**关键实证**：生成文件 `src/types/oa-api.ts:89` 中 `Result.data?: Record<string, never>` —— 证明只靠 springfox 产物，业务载荷没有任何类型信息，必须手工补齐（小样用 `Omit<RawResult,'data'> & { data?: T }` 泛型化，见 `src/http/result.ts:19`）。

**关于截图**：本专题验证全部为命令行（无 GUI 参与）。唯一一次桌面截图（windows-mcp）捕获到的是编排会话的界面、与本次验证无关，**未作为验证证据**；证据以退出码、上述存档日志和 `pnpm-lock.yaml` 为准。

---

## 三、推荐方案与依赖精确版本

### 3.1 `src/api/` 分层设计

```text
src/
  core/
    http/                 # 请求封装（axios 实例、拦截器、code 分发、上传下载工具）
      instance.ts         # createInstance：baseURL '/oa'、timeout 60000、token 头
      result.ts           # ApiResult<T>、code 常量、BusinessError
      transfer.ts         # uploadFile（FormData 多文件 file 字段）、downloadFile（blob+文件名头）
  api/
    index.ts              # 按模块聚合导出
    sys/                  # 目录与后端模块/旧前端 views 对齐：sys、busi、performance、staff、
      index.ts            #   project、rpt、wf、licence、car、finance、esign、file…
      types.ts            # 手工补齐类型：data 载荷、Map 参数结构、字典枚举
      login.ts holiday.ts …
  types/
    api/                  # 生成层（openapi-typescript 产物，只读不手改）
      oa-api.ts
```

规则（对齐总纲 6.2「严禁页面直调 axios」）：

1. 页面只 import `src/api/<模块>` 的函数与类型，不 import axios；
2. 每个接口函数入参/出参全部类型化，函数注释标注来源（后端 `文件:行` + 旧前端调用 `文件:行`）；
3. 生成层 `src/types/api/oa-api.ts` 禁止手改，CI 重新生成；
4. 手工类型只放 `src/api/<模块>/types.ts`，用泛型 `ApiResult<T>` 与生成类型组合。

### 3.2 请求封装规范（`src/core/http`）

| 项 | 规范 | 依据 |
|---|---|---|
| baseURL | `/oa`（Vite 代理到本地后端；生成层 paths 不含前缀，servers 已含 /oa，避免双重前缀） | `application.yml:12`；小样转换产物 |
| 超时 | 60000ms | 旧 `config.js:35` |
| 默认 Content-Type | `application/json;charset=UTF-8`，POST 发 JSON 体 | 旧 `config.js:10/25-28` |
| GET 参数 | `params`（axios 默认序列化兼容旧 Qs.stringify 扁平对象） | 旧 `config.js:31-33` |
| 令牌 | 请求头 `token`（**不是** `Authorization`） | `OAuth2Filter.java:130`；旧 `httpAdapter.js:25` |
| 令牌存储 | `getToken()` 必须走 storage 兼容层：`localStorage`、键名前缀 `_SW_<ENV 大写>_`（生产 `_SW_PRODUCTION_`）、值格式 `{value, expires, time}`、键名 `token`；同域还存 `isLogend`/`userInfo`/`authMenuList`/`authMenus`——灰度期同域共享登录态（总纲 5.3/D8）与阶段 1 验收门禁依赖此项 | 总纲 `MASTER-PLAN.md:63`；旧 `src/common/js/utils/storage.js`；旧 `httpAdapter.js:25` |
| code 分发 | 0→返回 data；1→全局登出回登录页；2→无权限处理；-1/3/其他→统一提示 + reject 原始 Result | `ResultStatus.java:18-26`；旧 `axios.js:99-147` |
| 三个开关 | `showError`(默认 true，`axios.js:23-25`)、`skipInterceptor`(`:19`)、`preserveResultError`(`:57`) 原样承接（绩效 V2 依赖；小样已实现并验证，见 2.2） | 旧 `axios.js:19/23-25/57`；小样 `src/http/request.ts` |
| HTTP 错误映射 | 400/401/403/404/408/5xx → 中文提示 | 旧 `axios.js:150-193` |
| 上传 | `FormData`，字段名 `file`，支持同名字段多文件 | `FileController.java:124` |
| 下载/导出 | `responseType:'blob'`，解析 `Content-disposition`（兼容 `filename*=utf-8''` 与 `filename=`；老 `.xls` 的 gb2312 字节需 `TextDecoder('gbk')` 解码） | `ExcelExportUtil.java:76`；`ExcelExportHelper.java:1255` |
| 幂等 | 绩效 V2 写接口带 `Idempotency-Key` 头 | 旧 `selfFormApi.js:75`；`OAuth2Filter.java:35` |
| code 常量 | 集中定义 `CODE_SUCCESS=0 / CODE_UNAUTHORIZED=1 / CODE_NO_PERMISSION=2 / CODE_DUPLICATE=3 / CODE_PWD_EXPIRED=4` | `ResultStatus.java:18-26` |

### 3.3 TS 类型自动生成 + 手工补齐：落地方案与维护流程

**依赖精确版本（已在小样锁定验证）**：

| 包 | 版本 | 用途 |
|---|---|---|
| axios | **1.21.0** | 请求封装 |
| openapi-typescript | **7.13.0** | OpenAPI 3 → TS 类型 |
| swagger2openapi | **7.0.8** | Swagger 2 → OpenAPI 3 |
| typescript | **5.9.3** | `tsc --noEmit`（7.x 与 openapi-typescript peer 不符，不采用） |

**数据源策略（按优先级）**：

1. **主路径：源码 + 旧前端 + 手工补齐**。因为注解覆盖率仅 6%，springfox 产物只能提供路径/方法/参数名/少量 DTO 结构；每个模块迁移时，读当时旧前端该模块调用 + 后端 Controller/DTO 源码，把 `Result<T>` 的 T、`@RequestParam Map` 参数结构、字典枚举补进 `src/api/<模块>/types.ts`。
2. **辅助：本地 dev/test 快照**。起本地后端（dev/test 的 `oa.swagger.enable=true`）后 `GET http://localhost:4890/oa/v2/api-docs`，存为 `docs/api/oa-swagger.json` 快照，经 swagger2openapi + openapi-typescript 生成基础层，作为"路径清单"与手工补齐交叉核对（防漏接口）。**生产禁用该端点，不得从生产拉取。**
3. 生成层与补齐层分离：生成文件不手改；手工类型独立文件；`ApiResult<T>` 泛型统一装配。
4. **非 `Result` 响应单独类型化**：签章回调（`EsignSealController.java:75/98/119` 的 `ResponseEntity<ResponseData{code,message}>`，`EsignSealController.java:142-153`）与 blob 下载导出（无 JSON 体）不进 `ApiResult<T>` 体系，在 `src/api/esign/`、`transfer.ts` 单独定义。

**维护流程**：

- 新增脚本 `pnpm api:gen`（放 `oa-web/scripts/gen-api.mjs`）：`swagger2openapi docs/api/oa-swagger.json → openapi-typescript → src/types/api/oa-api.ts`，跑完 `tsc --noEmit`，生成层 diff 纳入 CI 检查（漂移即失败）。
- 模块迁移时（阶段 2/3）：按总纲 8.2 先写 `docs/checklists/<模块>.md` 核对表 → 补 `types.ts` → 写接口函数 → 台账记录当时旧前端 commit。
- 后端接口变更（另行维护任务）：重新生成 + tsc，**类型报错清单即前端调用点清单**，逐点核对。
- 契约零改动原则（总纲 8.3）：路径、参数、字段名与旧页面严格一致；疑似缺陷记 `docs/legacy-issues.md`，不在迁移中悄悄改。

---

## 四、风险

1. **注解覆盖率极低（@ApiOperation 6.0%、@ApiModel 11.2%）**：自动生成只能得到"路径 + 参数名"，业务类型几乎全靠手工读源码补齐，人工量与出错风险高；必须以核对表 + 联调验证兜底。
2. **`Result.data` 是 `Object`**：不补齐就没有类型安全；补齐内容与后端实际返回可能不一致（例如 Map 的动态 key），需要真实请求校验（本专题未联调）。
3. **59 个 Controller 的 `@RequestParam Map<String,String>`**：参数结构不可见，只能从旧前端调用方反推，容易漏字段。
4. **双令牌头历史问题**：旧 `axios.js` 的 `Authorization: token` 不生效，真正生效的是 `token` 头；新前端若误用 Authorization 会全线 401（code=1）。Swagger 配置里的 `ticket` 头同样是死配置。
5. **blob 下载与中文文件名**：后端两套编码（`filename*=utf-8''` 与 gb2312/iso8859-1），解析不全会乱码；`.xls/.xlsx` 两种格式与 EasyExcel/POI 两套工具类并存。
6. **springfox 生产禁用 + 版本陈旧**：不能从生产拉 api-docs；springfox 2.9.2 已 EoL，后端一旦升级 Spring Boot 2.6+（PathPatternParser）即失效，需换 springdoc——属后端维护事项，**已登记** `docs/legacy-issues.md`（本专题识别的疑似问题清单见下文附录，均已登记）。
7. **灰度期同域子路径**：`/next/` 前端 + `/oa` 接口前缀并存，Vite/反向代理规则要分开配置，避免 `/oa` 被前缀吞掉。
8. **绩效 V2 特有语义**：`Idempotency-Key`、`preserveResultError`、原始 `byte[]` 报文、anon 细粒度路径，封装层必须原样承接，否则绩效模块回归失败。

---

## 五、未验证项（未实际执行，不作为结论）

1. **未启动后端**：`/oa/v2/api-docs` 的实际 JSON 结构（尤其 Map 参数、泛型嵌套、`allOf` 继承的呈现方式）为静态推断，未验证。
2. **证明力边界（独立复核确认）**：小样 `swagger/oa-sample.swagger.json` 为**手写**文档，「小样流水线实跑通过」只证明 swagger2openapi → openapi-typescript → tsc 工具链可用且可复现，**不证明真实 springfox 运行期产物可同等转换**；「以手工补齐为主」的结论前提之一是注解覆盖率 6%（脚本实测）与 `Result.data` 为 `Object`（源码实测），而非运行期产物结构。
3. **未发任何真实请求**：小样只验证类型层（生成 + tsc），未验证登录/提交/上传/下载的运行时行为与字段对齐。
4. **全量接口未提取**：小样只覆盖 3 个 Controller / 4 个操作；217 个 Controller 的逐一路径清单未生成（属阶段 1+ 按模块进行）。
5. **Vite 代理 `/oa` 未验证**：本地代理连通性、`/next/` 子路径部署未验证。
6. **gb2312 文件名解码未验证**：老 `.xls` 导出的文件名解码链路未做实跑。
7. **截图**：本专题无 GUI 验证场景；唯一桌面截图与验证无关，未作为证据。

---

## 附录：本专题发现的旧代码疑似问题（已登记 `docs/legacy-issues.md`）

| # | 位置 | 描述 | 处置建议 |
|---|---|---|---|
| 1 | 旧前端 `src/common/js/http/axios.js:15` vs 后端 `OAuth2Filter.java:128-138` | 旧 axios 发 `Authorization: token`，后端只读 `token` 头，Authorization 方式不生效（历史遗留双轨） | 新前端只发 `token` 头；登记待 Owner 知悉 |
| 2 | 后端 `SwaggerDocConfig.java:40-47` | 全局头参数 `ticket` 无任何代码读取，且与旧前端实际发送的 `token` 头不一致（死配置） | 后端维护任务中清理或改为 `token` |
| 3 | 后端 `FileController.java:226-260` | `/download` 方法体内大量被注释的"禁止直接下载文件"提示逻辑，实际行为与注释意图可能已不一致 | 迁移下载/预览前联调确认 |
| 4 | 后端 `common/excel/export/ExcelExportUtil.java:76` vs `common/utils/ExcelExportHelper.java:1255` | 两套 Excel 导出工具类，文件名编码策略不统一（utf-8'' vs gb2312+iso8859-1） | 新前端下载解析需同时兼容；后端可统一 |
| 5 | 后端 springfox 2.9.2（`pom.xml:35`） | 已 EoL；后端升级 Spring Boot 2.6+ 会因 PathPatternParser 失效 | 后端升级 Boot 时同步换 springdoc；前端不依赖 |

---

## 六、待 Owner 确认

1. **类型生成主策略**：推荐「源码 + 旧前端 + 手工补齐为主，dev/test swagger 快照为辅」（理由：注解覆盖率 6%，纯自动生成不可行）。是否认可，还是愿意另开后端维护任务推动补注解/换 springdoc？
2. **`src/api/` 目录对齐口径**：按后端模块（sys/busi/performance…）还是按旧前端 `views/` 目录命名？推荐按后端模块（与接口一一对应，阶段 4 diff 对齐更稳）。
3. **生成层放置**：`src/types/api/oa-api.ts` 独立只读目录 + CI 漂移检查，是否接受？
4. **封装层位置**：请求封装放 `src/core/http`（对齐总纲 6.1 目录结构中 core 的定位）还是 `src/api/http`？
5. **code=2 无权限全局行为**：旧前端跳 `/auth/noauth` 专用页；新前端是保留该页，还是改为统一提示 toast？（影响路由表）
6. **阶段 1 是否预埋**：`pnpm api:gen` 脚本与 `docs/api/` swagger 快照机制是否在阶段 1 工程基座任务中一并落地（推荐：是）。
