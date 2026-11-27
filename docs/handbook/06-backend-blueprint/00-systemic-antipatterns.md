# 第 6 册总纲：后端历史系统性坏设计清算与新架构契约铁律

> **文档定位**：本册（第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》）是未来新后端（`/api/v2`）架构设计、网关切流、协议重构与接口逐一重写的唯一权威蓝图，由总纲（本卷）与 4 卷业务域契约共同组成：
> - **总纲（本卷）**：承接全仓精确 **`26` 条全局横切架构债（`BD-001 ~ BD-014`、`BD-040 ~ BD-051`）**，确立序列化与类型铁律、网关切流与鉴权铁律、去浏览器化跨端会话契约及绞杀者（Strangler Fig）分期迁移路线图；
> - **卷 1《通用与系统支撑域》**：号段 `100 ~ 199`（`51` 条模块债 + 认证、系统管理、人员、文件、消息、门户、资料委托、信息公告、电子签章全量 API 映射）；
> - **卷 2《流程引擎与 77 张流程表单域》**：号段 `200 ~ 399`（`51` 条模块债 + 流程工作台、引擎配置与全部 77 张在用流程表单 API 映射）；
> - **卷 3《项目、招投标、统计与绩效全域》**：号段 `400 ~ 499` & `600 ~ 699`（`58` 条模块债 + 项目核心/台账/合同、投标检测、统计报表与绩效 V1/V2 全量 API 映射）；
> - **卷 4《人事、证照、车辆资产、财务与行政经营域》**：号段 `500 ~ 599`（`48` 条模块债 + 人事考勤、证照、车辆资质、进销存资产、财务与行政物业全量 API 映射）。
>
> **单一事实源边界说明**：第 6 册五卷合计精确定义 **`234` 条后端架构与契约债（`26` 全局 + `208` 模块）**，并 100% 登记覆盖 `src/api/` 全部 **`181` 个 `.ts` 文件 / `1,167` 个导出请求标识符**。所有前后端安全漏洞主定义（`SEC-001 ~ SEC-699`）统一归口《第 4 册：安全架构与全栈防御手册》；本册仅在正文与表格关联列中做编号互引，不重复定义任何 `SEC-xxx` 锚点。

---

## 1. 专题一：序列化与类型铁律

旧后端（Spring Boot 2.4.2 + Apache Shiro 1.3.2 + 四套 JSON 库混用）在 JSON 序列化与基础数据类型契约层面存在三类全局系统性坏设计，直接引发前端空串算术污染、跨端强类型反序列化崩溃与雪花主键精度隐患。新后端（`/api/v2`）必须从全局框架底座一次性根除。

### 1.1 根除 `Jackson2Object` 全局 `null -> ""` 隐形陷阱

#### 历史根因与危害链
旧后端在 `config/Jackson2Object.java:20-26` 与 `config/WebMvcConfigurer.java:99-104` 中重写了全局 `NullValueSerializer`，无差别地将所有 Java `null` 字段（包括 `Long`、`Integer`、`BigDecimal`、`Boolean`、`Date`、嵌套对象乃至 `List<?>` 集合）一律序列化为空字符串 `""`：

1. **数值静默失真**：JavaScript 中 `Number("") === 0`，导致空金额、空主键、空状态码被静默算作 `0`（例如把未审批空态误判为状态码 `0`、把缺省数量误算为 `0` 参与汇总）；
2. **空值合并算子失效**：TypeScript / JavaScript 的 `val ?? fallback` 仅对 `null` / `undefined` 生效，对空串 `""` 完全透传，导致默认值兜底形同虚设；
3. **集合与对象访问崩溃**：叶子菜单 `subMenus`、图表序列数组、嵌套详情对象为空时被序列化为 `""` 而非 `[]` / `null`（典型如 `LI-053` 与统计图表 `DEFECT-01`），前端直接 `.map()` / `.forEach()` 或读取子属性即抛 `TypeError`；
4. **跨端强类型客户端阻塞**：未来若接入独立桌面/移动原生客户端（Kotlin `kotlinx.serialization` / Swift `Codable` / Dart），同字段在数值/数组与字符串之间来回跳变会直接触发反序列化异常。

#### 新后端 JSON 序列化铁律（`/api/v2`）
- **绝对禁止自定义全局 `NullValueSerializer`**：严格遵守 JSON RFC 8259 原生类型语义。
- **标量与对象**：缺失或无值字段统一输出 `null`（或按接口约定省略可选字段），严禁以 `""` 替代 `number` / `boolean` / `object`。
- **集合与列表**：任何数组字段（菜单树 `children`、附件列表 `attachments`、分页 `items`、下拉选项）无数据时**恒返回 `[]`**，绝不返回 `null` 或 `""`。
- **过渡期双轨兼容方案**：在旧单体与 `/api/v2` 共存的绞杀者迁移期内，前端 `src/api/` 防腐层保持双轨守卫——对未切流的旧接口继续执行 `val !== '' && val != null` 非空守卫与 `Array.isArray(x) ? x : []` 归一；一旦某模块切流至 `/api/v2`，新服务独立配置纯净 Jackson `ObjectMapper`，防腐层内逐步卸下空串兼容分支，业务视图层零感知。

### 1.2 64 位雪花 ID（`Long`）全量按 `string` 序列化输出

#### 历史根因与精确实证
1. **精度悬崖（`BD-004`）**：`common/utils/SnowflakeIdWorker.java:20-47` 将代码注释声称的标准 `5 + 5 + 12 = 22` 位左移魔改为 `2 + 2 + 8 = 12` 位左移（`:23,26,35,44`），使单毫秒并发上限跌至仅 256 个，当前生成的 ID 数值约为 `1.54 × 10^15`，仅因魔改压缩才暂时停留在 IEEE 754 双精度浮点安全整数上限 `Number.MAX_SAFE_INTEGER`（`2^53 - 1 = 9,007,199,254,740,991 ≈ 9.007 × 10^15`）下方。一旦新后端恢复标准 64 位雪花算法（`<< 22`，数值量级约 `1.5 × 10^18`）或接入外部 64 位分布式主键，浏览器原生 `JSON.parse` 将瞬间丢失末 3 位十进制精度，造成详情查错单、审批错行、误删他人数据等 P0 级事故。
2. **多实例主键撞号**：`common/utils/SequenceUtil.java:10` 硬编码 `new SnowflakeIdWorker(0, 0)`，旧后端只要水平扩容至 2 个以上实例，高并发下必然发生分布式主键冲突。

#### 新后端主键序列化铁律（`/api/v2`）
- **出参强制字符串化**：新后端全局 Jackson `SimpleModule` 必须为 `Long.class`、`Long.TYPE`、`BigInteger.class`（至少针对全部雪花主键/外键及超过 53 位整型，推荐统一字符串化全部 64 位 ID）注册 `ToStringSerializer`，**所有雪花 ID 100% 以 JSON `string` 输出**（如 `"id": "1859234109823410176"`）。
- **入参双形态兼容**：反序列化层允许同时接收 JSON `string` 与安全范围内的 `number`，平滑承接过渡期前端与外部集成方；路径参数与 Query 参数天然按字符串解析并校验数字格式。
- **恢复标准分布式发号**：废弃硬编码 `workerId=0`，改为基于 Redis 租约、ZooKeeper 或 Kubernetes StatefulSet 序号动态分配 `workerId / datacenterId`，恢复标准 64 位位宽，彻底支撑无状态水平扩容。
- **前端配套约定**：`src/api/` 类型层统一采用 `string`（过渡期旧接口兼容 `number | string`），路由参数与集合键一律经 `String(id)` 归一化，严禁对主键执行算术加减或位运算。

### 1.3 根除无参 `Result.success()` 空串响应、异构信封与 HTTP 200 吞错误码

旧后端同时存在四套互斥的响应信封（`BD-003`）、四套并存的 JSON 库（Jackson / Fastjson / Gson / `org.json`，`BD-010`）、无参 `Result.success()` 序列化为空串或同接口多态 `data`（`BD-007`），以及几乎所有认证失败/无权限/业务异常/未捕获 500 全部包在 **HTTP 200 OK** 内返回数字 `code`（`BD-002`）。

新后端 `/api/v2` 必须执行以下硬性收敛：

| 维度 | 旧后端反模式 | 新后端 `/api/v2` 契约铁律 |
| --- | --- | --- |
| **JSON 引擎** | Jackson + Fastjson 1.2.41 + Gson + `org.json` 混用 | **全栈唯一允许标准 Jackson**，全局单例 `ObjectMapper` 统一承载 MVC、安全过滤器与缓存，彻底清退 Fastjson（消除 `SEC-070` AutoType RCE 根因） |
| **HTTP 状态码** | `code=1/2/3/4/-1` 全包 HTTP 200；校验异常混返 `code=400/404` | 严格回归 HTTP 标准：`200 OK` 查询/更新、`201 Created` 新建、`204 No Content` 无正文写操作、`400/422` 校验失败、`401` 未认证、`403` 无权限、`404` 资源不存在、`409` 冲突、`429` 限流、`500` 服务端内部错误 |
| **错误体结构** | `{ code: -1, message, data: "" }` 与 `{ code: 200, msg, content }` 混排 | 统一采用 **RFC 7807 / RFC 9457 Problem Details**（`Content-Type: application/problem+json`），固定包含 `type`、`title`、`status`、`detail`、`errorCode`（稳定大写语义码）、`traceId`、`fieldErrors` |
| **成功体结构** | 无参 `Result.success()` 变 `""`；单岗返对象、多岗返数组；创建裸返 `Long` | 严禁同接口返回异构顶层类型；新建固定返 `{ id: string }` 或资源 DTO；删除/无正文命令返 `204 No Content`；多分支接口必须使用带 `status` 判别字的可辨识联合 DTO |

---

## 2. 专题二：网关切流与鉴权铁律（防 `SEC-066` 事故）

### 2.1 `ShiroConfig.java:59` `/api/** = anon` 致命陷阱全景剖析

旧后端在 `config/ShiroConfig.java:52-108` 使用有序 `LinkedHashMap<String, String>` 注册 Shiro 过滤链，Shiro `PathMatchingFilterChainResolver` 按插入顺序执行 **First-Match-Wins（首次命中即短路终止）**：

```text
[1] 行 53-58 : /swagger-ui.html, /v2/**, /druid/**           -> anon  (文档与监控暴露，关联 SEC-061)
[2] 行 59    : /api/**                                       -> anon  <== 致命路由陷阱（关联 SEC-066）！
[3] 行 60-66 : /sm/login, /sm/selectJobLogin, /sm/checkLogin -> anon  (多岗位免密提权，关联 SEC-045 / LI-194)
[4] 行 67-79 : /**/*.js, /**/*.svg, /**/*.html, /**/*.properties -> anon (后缀通配绕过，关联 SEC-057 / SEC-062)
[5] 行 80-93 : /dlfile/**, /directory/**, /fileAccess/**, /getCorsFile/** -> anon (关联 SEC-040~044 / SEC-058)
[6] 行 94-106: /**/performance/template/**, /**/esignSeal/**, /project/integration/** -> anon (关联 SEC-055 / SEC-065)
[7] 行 107   : /**                                           -> oauth2 (兜底鉴权位于最末！)
```

由于第 `59` 行的 `filterMap.put("/api/**", "anon")` 排在第 `107` 行 `/** = oauth2` 之前，带来两类灾难性风险：

1. **新路径误落旧单体直接免登裸奔**：旧后端应用 `context-path` 为 `/oa`。如果未来新后端采用行业常见的 `/api/v1/**` 或 `/api/v2/**` 路径切流，一旦出现以下任一失误——① 开发人员为图方便在旧单体工程内编写 `/api/v1/...` 或 `/api/v2/...` 过渡控制器；② 网关按模块切流时某子路径漏配路由或配置了 `error_page / fallback` 回源至旧单体 `/oa`——请求到达旧单体后会在第 `59` 行直接命中 `/api/** = anon` 并完全跳过 `OAuth2Filter`！对于未二次强查 `getUserId()` 或通过参数透传 `userId`/`entId` 的接口，全网匿名用户即可直接越权读写数据。
2. **粗放白名单叠加 `OAuth2Filter` 注解失效（`BD-042`）**：`OAuth2Filter.java:50-73` 中按方法级 `@NoAuthentication` 精确放行的逻辑已被整段注释并写死 `return false;`（`:72`），迫使旧代码不断在 `ShiroConfig` 中追加整段目录通配 `anon` 规则，导致同前缀下的审批写接口、文件目录树、管理查询一并暴露。

### 2.2 网关切流与新服务鉴权四条硬性铁律

1. **铁律一：先行阻断或剥离旧 Shiro `/api/** = anon` 规则**
   - 无论新后端最终选择 `/api/v1/**` 还是 `/api/v2/**` 切流，**上线切流前的第一前置动作**必须是在网关层阻断 `/oa/api/**` 的未授权穿透（仅放行经逐一核验且带签名验签的极少数既有外部回调白名单），并在旧单体可控维护窗口内彻底移除 `ShiroConfig.java:59` 的 `filterMap.put("/api/**", "anon")`。
2. **铁律二：顶层路径命名空间 100% 物理正交隔离**
   - 新后端统一挂载在站点根级独立前缀 **`/api/v2/`**（**绝不嵌套在旧单体 `/oa/` `context-path` 之下**）。网关层 `location ^~ /api/v2/` 直接路由至新后端独立服务集群，与旧单体 `location ^~ /oa/` 在 URI 空间上完全正交、零重叠。
3. **铁律三：严禁任何形式向旧单体 Fallback 回源**
   - 网关对 `location ^~ /api/v2/` **严禁配置指向旧单体 `:8080` / `:14930` 的 `error_page`、`try_files` 或默认 Upstream 回退**。新后端尚未承接的路径必须由新后端自身在完成鉴权后明确返回 HTTP `404 Problem Details`，杜绝“未迁移路径静默回落旧单体命中 `anon`”的事故。
4. **铁律四：新后端实行默认拒绝（Deny-by-Default）与零通配静态后缀放行**
   - 新后端弃用 Shiro 1.3.2，全面采用 **Spring Security 6 + `PathPatternParser`**（消除 `AntPathMatcher` 分号矩阵绕过，关联 `SEC-062`），全局默认 `anyRequest().authenticated()` 且强制方法级 `@PreAuthorize` 细粒度权限码声明；确需公开的端点仅允许 `HttpMethod + 精确静态路径` 逐条登记（如 `POST /api/v2/auth/login`、`GET /api/v2/health/live`），禁止任何 `/**` 或 `/**/*.ext` 宽泛匿名放行，并通过自动化安全集成测试锁死白名单清单。

#### 网关物理隔离切流参考配置（Nginx）

```nginx
# 1. 新后端独立命名空间：100% 物理隔离，严禁 fallback 回源旧单体
location ^~ /api/v2/ {
    proxy_pass http://oa_v2_backend;
    proxy_intercept_errors off;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

# 2. 旧单体 /oa/api/** 防御性封堵（阻断 ShiroConfig.java:59 /api/**=anon 穿透，防 SEC-066）
location ^~ /oa/api/ {
    return 403;
}

# 3. 现网高危匿名路径先期收口（配合第 4 册网关加固条款）
location ^~ /oa/getCorsFile { return 403; }
location ^~ /oa/directory   { return 403; }
location ^~ /oa/sm/code     { return 403; }
location ^~ /oa/druid/      { return 403; }
location ~ ^/oa/(swagger-ui\.html|swagger-resources|v2/api-docs) { return 403; }

# 4. 旧单体存量接口承载区（仅服务尚未切流的存量前端接口）
location ^~ /oa/ {
    proxy_pass http://oa_legacy_backend;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

---

## 3. 专题三：去浏览器化与跨端会话契约（融合 `LI-194`）

随着桌面端独立 App（Electron / Tauri）与移动原生/混合壳（Capacitor）接入同一套 OA 后端，任何隐式依赖浏览器同源 Cookie、`window.open` 新标签页、或单设备互踢的认证会话设计都会在跨端场景直接失效。

### 3.1 旧后端会话架构的三大跨端断裂点

1. **`GET /oa/sm/checkLogin` 仅读 Shiro Cookie 导致跨源/独立 App 恒返 `false`（`LI-194` 实证 + `BD-102` 权威纠偏）**
   - **后端源码与 `14930` 实网实证**：`config/ShiroConfig.java:64` 实际将 `/sm/checkLogin` 配置在 `"anon"` 匿名放行规则中（绕过 `OAuth2Filter`）；而在 `modules/sys/controller/SysLoginController.java:258-271` 中，`checkIsLogined` **完全不读取 HTTP 请求头 `token`**，而是直接读取依赖浏览器 `JSESSIONID` 的 Shiro Cookie 会话（`SecurityUtils.getSubject()`）。
   - **跨端断裂后果**：在同源浏览器恰好残留有效 Shiro Cookie 会话时该接口可返回 `true`；但在跨源场景、独立桌面/移动 App（`capacitor://localhost` / `app://`）或纯 Header Token 鉴权无 Cookie 场景下，即使客户端携带了合法有效的 `headers.token`，该接口也**恒定返回 HTTP 200 + `code=0, data=false`**，彻底割裂了主站 Header Token 与 Shiro Cookie 两套会话状态！
   - **当前前端真实调用态与注释漂移纠偏**：当前 `oa-web` 的页面与路由守卫活检**已全部统一走受 `OAuth2Filter` 严格校验请求头 `token` 的 `GET /oa/sm/user/getCurrUser`**（`getCurrUserApi`）；`src/stores/auth.ts:346` 仍保留 1 处 `checkLogined`（`src/stores/auth.ts:339`）对 `checkLoginApi`（`src/api/sys/auth.ts:81`）的内部封装调用，但外层 `checkLogined` 在 `src/` 内零业务消费方，页面与路由守卫活检已统一走 `getCurrUserApi`。特别声明：`src/api/sys/auth.ts:78` 原 JSDoc 中关于 `BD-102`“因落入 `/**=oauth2` 过滤链实际在未登录时抛 `code=1`”的早期注释已与 `LI-194` 实网源码复核产生漂移，**后续前后端一律以 `LI-194` 实测结论与卷 1 `BD-102` 权威条目为准**。
2. **非标 `token` 头 + Query `?token=` 双轨泄露（`BD-040`）**
   - `OAuth2Filter.java:128-138` 拒绝标准 `Authorization: Bearer <token>`，只认非标小写 `token` 请求头且无条件回退读取 `?token=` 查询参数，既破坏标准 OAuth2 客户端/网关兼容性，又诱发富文本/附件下载把主会话凭据固化入库或外泄至外链 `Referer` 与访问日志（关联 `SEC-001 ~ SEC-009`、`SEC-051`）。
3. **单主键互踢表 `sm_user_token` 与孤儿 `jwtToken`（`BD-041` / `BD-047`）**
   - `SmUserToken.java:10` 以 `user_id` 作为唯一主键，任何一端登录或切岗都会直接覆写并踢爆同账号其他终端的活跃会话，直接阻断“Web + 桌面端 + 手机端”多端协同；同时登录响应冗余下发无人验签的 `jwtToken`（关联 `SEC-072`），并与私接的 `Sa-Token` SSO 会话完全割裂（`BD-047`）。

### 3.2 新后端 `/api/v2` 去浏览器化统一会话契约

| 契约维度 | 新后端标准规格 |
| --- | --- |
| **认证传输头** | 100% 采用 RFC 6750 **`Authorization: Bearer <accessToken>`**；彻底废除 Cookie 会话校验与常规接口 `?token=` Query 鉴权 |
| **双令牌生命周期** | 短生命周期 `AccessToken`（15~30 分钟，无状态校验或轻量 Redis 活跃态校验，仅含最小 `sub/sid/entId/jti`）+ 受控轮换 `RefreshToken`（7~14 天，单次使用滚动刷新 + 重放检测即吊销整条令牌族） |
| **多设备独立会话** | 新建 `auth_sessions`（主键 `session_id`，关联 `user_id`、`ent_id`、`active_job_id`、`device_type: WEB \| DESKTOP \| MOBILE`、`device_id`、`issued_at`、`expires_at`、`revoked_at`），允许同账号跨设备安全并存，并支持单端登出、单端踢人及改密/停用/封禁时按 `user_id` 一键全端吊销 |
| **统一会话活检** | 彻底淘汰 `GET /oa/sm/checkLogin`；统一提供 **`GET /api/v2/auth/sessions/current`**（有效返回 HTTP `200` + 当前会话摘要与活跃岗位上下文；无效/过期/已吊销一律返回标准 HTTP `401 Unauthorized` + `errorCode: "AUTH_TOKEN_INVALID"`） |
| **多岗位预认证与切岗** | `POST /api/v2/auth/login` 返回可辨识联合 DTO `{ status: "AUTHENTICATED" \| "JOB_SELECTION_REQUIRED", preAuthTicket?, session?, jobs? }`；`POST /api/v2/auth/sessions/select-job` 消费一次性 Redis `preAuthTicket`；`PUT /api/v2/auth/sessions/current/active-job` 从已认证主体安全切换兼职岗位 |
| **安全登出与 SSO 收敛** | `DELETE /api/v2/auth/sessions/current`（返回 `204 No Content`，使用 `INFO` 级别记录结构化审计日志），并统一 OAuth 2.0 Authorization Code（PKCE）取代孤儿 `Sa-Token` |
| **口令与强改密硬拦截** | 前端在 HTTPS 下直传原口令（废除客户端预 MD5），服务端强制长度与复杂度校验并用 **Argon2id**（独立 `SecureRandom` 盐）哈希存储；临时/过期口令态会话在鉴权过滤层硬拦截除 `PUT /api/v2/users/me/password` 与 `DELETE /api/v2/auth/sessions/current` 外的全部业务接口（返回 HTTP `403` + `errorCode: "PASSWORD_CHANGE_REQUIRED"`） |

---

## 4. 专题四：绞杀者（Strangler Fig）分期迁移路线图与 `/api/v2` 全局契约标准

### 4.1 以 `src/api/` 防腐层为边界的零侵入切换架构

经过 Phase 1 全仓强类型收口，前端已彻底杜绝视图层直调 `axios` / `http`，全部 1,167 个后端请求函数均封装于 `src/api/` 181 个强类型模块之中，并已由 `src/core/platform/` 平台桥接层隔离浏览器窗口、下载与存储差异。未来后端按域逐步重写为 `/api/v2` 时，可严格执行**绞杀者模式（Strangler Fig）**：

```mermaid
flowchart LR
    V["业务视图 & Composables\n(src/modules/**，零改动)"] --> A["API 防腐层\n(src/api/**，181 模块)"]
    A -->|"未切流模块：旧协议适配\nheaders.token + 空串防御"| G1["Nginx: location ^~ /oa/\n(旧单体，已封堵 /oa/api/**)"]
    A -->|"已切流模块：新 REST 适配\nBearer Token + RFC 7807"| G2["Nginx: location ^~ /api/v2/\n(新后端独立服务集群)"]
    G1 --> DB[("共享业务库 / 过渡期双写视图")]
    G2 --> DB
```

**单个模块切流标准步骤（视图零修改）**：
1. **契约上线与双跑验证**：新后端按本册对应业务卷契约实现 `/api/v2/<domain>/**` 端点，接入统一鉴权、租户隔离、强类型 DTO 与单测；
2. **防腐层内部适配**：仅在对应 `src/api/<domain>/*.ts` 内部将路由指向 `/api/v2/...`，完成字段名映射（消除 `BD-012` 错拼）、分页解包与动词切换（如 `GET` 删改切为 `DELETE`/`PATCH`），对外保持函数名与核心视图模型签名不变；
3. **按域灰度与一键回滚**：通过网关路由开关或特性开关按租户/角色灰度放量，验证零异常后下线旧单体对应入口，再择机清理防腐层中已不再需要的空串/旧字段适配代码。

### 4.2 `/api/v2` 四大全局公共契约标准

#### 1. 统一分页契约 `PageResult<T>`（终结 `BD-005`）
- **请求 Query 标准**：统一使用 `page`（正整数，`>= 1`，默认 `1`）与 `pageSize`（正整数，`1 ~ 100`，默认 `20`，超限服务端自动截断或返回 `400`），排序统一通过受控白名单枚举 `sortBy` + `sortOrder: "asc" | "desc"`。
- **响应 JSON 标准**（空结果恒返 `items: []`，严禁内存全表 `subList`）：
  ```json
  {
    "items": [],
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "totalPages": 0
  }
  ```

#### 2. 统一错误规范 RFC 7807 / RFC 9457 Problem Details（终结 `BD-002` / `BD-003`）
- 非 `2xx` 响应一律返回 `Content-Type: application/problem+json`：
  ```json
  {
    "type": "https://oa.internal/errors/validation-failed",
    "title": "请求参数校验失败",
    "status": 422,
    "detail": "请假结束时间不能早于开始时间",
    "errorCode": "LEAVE_DATE_RANGE_INVALID",
    "traceId": "01JDM8Z6B4H7R2W9Q5C3V1N0KP",
    "fieldErrors": [
      { "field": "endDate", "message": "不能早于开始时间" }
    ]
  }
  ```
- 前端请求拦截器同步兼容旧单体 `Result { code, message }` 与新后端 Problem Details（优先按 HTTP 状态码 + `errorCode` 分发处理）。

#### 3. 写接口幂等键与聚合更新规范（终结 `BD-008` / `BD-009` / `BD-049`）
- **幂等键请求头**：所有非幂等创建、审批提交、财务付款、签章发起与外部回调命令，统一支持并校验 **`Idempotency-Key`**（客户端生成的 UUID v4/v7）；服务端以 `(tenantId, userId, method, path, idempotencyKey)` 为键在 Redis / 幂等表中原子占位（TTL `>= 24h`）：重复请求且请求体哈希一致时重放原结果，哈希冲突返回 `409 Conflict`，并发在途返回 `409` / `425` 提示正在处理。
- **防全列抹空与子表 Diff**：全面禁止 `updateByPrimaryKey` 全列覆盖与“先全删子表再重插”；主表更新必须按 `(id, ent_id)` 加载聚合根后仅拷贝 UpdateDTO 允许字段并校验乐观锁 `version`；子表集合按稳定子项 `id` 执行差量 `INSERT / UPDATE / DELETE`。
- **时间统一标准（终结 `BD-011`）**：时间点统一采用带时区 ISO-8601 字符串（`2026-11-26T09:30:00+08:00`），纯日期统一采用 `YYYY-MM-DD`（`LocalDate`），彻底淘汰毫秒时间戳混传与 JVM 当年硬编码。

#### 4. 文件签名直传、受控下载与沙箱预览规范（终结 `BD-043 ~ BD-046`）
- **上传（直传 / 受控中转）**：统一 `POST /api/v2/files` 或 `POST /api/v2/files/presign-upload`（S3/MinIO 预签名直传），服务端强制扩展名白名单 + Apache Tika 文件头魔数校验（严禁 `.html`/`.htm`/`.svg`/`.jsp`/可执行脚本），落盘独立无状态沙箱域（与主站 Origin 物理隔离），返回完整元数据 `{ fileId: string, fileName, sizeBytes, mimeType, sha256 }`。
- **下载与导出**：
  - 常规受保护下载/图片展示优先走 `Authorization: Bearer` 鉴权请求 `GET /api/v2/files/{fileId}/content`（前端转内存 `blob:` ObjectURL）；
  - 需交由系统浏览器或外部下载器处理的大文件下载，先经鉴权 `POST /api/v2/files/{fileId}/download-tickets` 换取 60 秒单次消费且绑定 `(userId, entId, fileId)` 的 HMAC 短期票据，再访问沙箱下载流；
  - 所有二进制响应均使用 `ResponseEntity<StreamingResponseBody>`，绝不在写流后返回 `Result`；Excel 统一输出 `.xlsx`，响应头严格遵循 RFC 6266 / RFC 5987：`Content-Disposition: attachment; filename="export.xlsx"; filename*=UTF-8''<percent-encoded>.xlsx` + `X-Content-Type-Options: nosniff` + `Access-Control-Expose-Headers: Content-Disposition`。
- **在线预览**：彻底剥离主进程内嵌 `kkFileView` 与原生 `FileServlet`，改为独立无数据库网络权限的低权文档转换沙箱服务；预览水印与操作审计主体 100% 由服务端从已验签会话/票据中权威提取，彻底废弃 URL 上的 `c` / `b` / `token` 参数。

### 4.3 全站分期绞杀者迁移优先级矩阵（Wave A ~ Wave D）

| 迁移波次 | 目标域与关联卷 | 优先切流的核心动因 | 关键验收门禁 |
| --- | --- | --- | --- |
| **Wave A（止血底座）** | 网关封堵 + 认证会话 + 文件/预览 + 权限审计（总纲 + 卷 1 核心） | 根除 `/api/**=anon`（`SEC-066`）、多岗免密提权（`SEC-045`）、免登文件审批/SSRF/同源 XSS（`SEC-040~044`、`SEC-057~060`）、`LI-194` 去 Cookie 会话与单活互踢（`BD-041`） | 网关 0 穿透回源；Bearer + Refresh 多端并存通过；文件上传魔数与独立沙箱域生效；全量 `BD-100~132,160~162` 闭环 |
| **Wave B（高敏资金与人事核心）** | 银行账户/报销付款 + 电子签章回调与管理 + 人事档案/合同/排班 + 证照台账（卷 1 签章 + 卷 4 核心） | 根除银行卡全库解密与 AES 构造异常阻断（`SEC-580`、`LI-171`②、`LI-194`）、e签宝零验签与 20 秒同步阻塞（`SEC-055`、`BD-049`）、排班全表清空（`SEC-122`）、证照 `/test` 删库与 SQL 语法错（`SEC-540`、`LI-173`） | 银行卡/身份证后端强制脱敏与按权限查阅；签章回调 HMAC 恒定时间验签 + 幂等锁通过；全表无 `ent_id` 漏洞清零 |
| **Wave C（流程全域与项目招投标）** | 流程引擎 + 77 张流程单 + 项目核心/六大台账/合同 + 投标检测（卷 2 + 卷 3 前半） | 消除工程量清单 `${sortOrder}` SQL 注入（`SEC-400`）、57/76 流程详情越权裸查与跨企撤单（`SEC-200`）、主从表全删重插与全列抹空（`BD-008`/`BD-009`）、`LEFT JOIN` 右表 `WHERE` 吞行（`LI-185`/`LI-187`） | 全仓 Mapper 0 `${}` 注入；流程详情强制参与人 + 租户 ABAC；77 张流程表单保存→详情→审批→撤销全链路 E2E 全绿 |
| **Wave D（统计报表、绩效收敛与异构收编）** | 统计报表 + 绩效 V1/V2 统一 + 站内消息 SSE + 物业 29 个 PHP 脚本收编（卷 1 消息门户 + 卷 3 后半 + 卷 4 行政物业） | 消除统计导出异常堆栈与 `.xls` 双轨编码（`BD-043`/`BD-044`）、绩效 V1 三重异构存储与单例竞态（`BD-013`/`BD-050`）、6 秒短轮询与 20s 慢 SQL（`BD-170`/`BD-189`）、收编无鉴权 PHP 脚本群（`BD-051`） | 绩效全面收敛至单一关系型事务模型；消息切 SSE；物业 29 端点迁入 `/api/v2/property-management/**` 后下线全部 PHP 脚本与旧单体 |

---

## 5. 后端全局系统性坏设计主注册表（精确 `26` 条：`BD-001 ~ BD-014` + `BD-040 ~ BD-051`）

> 本节精确承接《Phase 0 前后端全栈安全威胁面深度只读穿透审计底表》登记的全部 **`26` 条全局横切架构债**，0 缺失、0 重号，与源码 `@backend-debt(BD-0xx)` 注解双向闭合。

### 5.1 全局通用协议、序列化、分页、主键与持久化反模式（`BD-001 ~ BD-014`，共 `14` 条）

| 编号 | 反模式名称 | 归属子域 | 后端精确源码（`文件:行`） | 关联 `LI` / `SEC` | 对前端与跨端 App 的危害 | 前端防腐层应对策略 | 新后端 `/api/v2` REST 标准契约 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **`BD-001`** | `Jackson2Object` 全局 `null -> ""` 无差别空串序列化污染 | JSON 序列化 | `config/Jackson2Object.java:20-26`；`config/WebMvcConfigurer.java:99-104` | `LI-053`、`DEFECT-01` | 将 `Long`/`Integer`/`BigDecimal`/`Boolean`/`Date`/嵌套 DTO 乃至 `List` 的 `null` 统统序列化为空串 `""`：`Number("") === 0` 污染计算、`??` 失效、数组变空串致 `.map()` 崩溃、原生强类型端解码失败。 | 响应接口显式建模联合类型或在 `src/api/` 内归一为 `number \| null` 与 `T[]`；消费侧严守 `val !== '' && val != null` 非空守卫。 | 彻底废除自定义 `NullValueSerializer`，严格遵守 JSON RFC 8259：空标量/对象返 `null`，空集合恒返 `[]`，绝不将非字符串退化为 `""`。 |
| **`BD-002`** | HTTP 200 吞没业务/认证异常与顶层数字 `code` 语义混排 | 错误信封与状态码 | `common/core/Result.java:8-71`；`common/core/ResultStatus.java:16-26`；`common/exception/BaseExceptionHandler.java:44-86,91-235`；`modules/sys/oauth2/OAuth2Filter.java:82-90,103-118` | `LI-155`①、`LI-175`、`LI-186` | 认证失效（`code=1`）、无权限（`code=2`）、唯一键冲突（`code=3`）、口令过期（`code=4`）与业务/NPE（`code=-1`）全返 HTTP 200 OK；而参数校验又用 `@ResponseStatus(400/404/405)` 把状态码塞进 `Result.code`，易引发传输错误与业务拒绝误判。 | 在 `src/core/http/instance.ts` 沉淀 `BusinessError(code, message, raw)` 与 `.raw` 结构守卫，精确区分业务拒绝与传输断连。 | 严格对齐标准 HTTP 状态码（`200/201/204/400/401/403/404/409/422/429/500`），错误体统一采用 RFC 7807 / RFC 9457 Problem Details（含 `errorCode`/`traceId`/`fieldErrors`）。 |
| **`BD-003`** | 全站四套异构响应信封并存及部分接口裸写流无信封 | 响应信封协议 | `common/core/Result.java:8-11`；`fileview/model/ReturnResponse.java:24-33`；`modules/sys/controller/SsoServerController.java:52-56,79-92`；`modules/esign/controller/EsignSealController.java:142-152`；`modules/performance/controller/TemplateController.java:88-116` | `LI-048`、`LI-115`②、`LI-117`① | 同后端并存标准 `Result`、`ReturnResponse {code,msg,content}`、SSO 双壳 `Result.data.{code:200}` / 裸 `Map` 及绩效模板裸写 JSON 流（无 `code`），迫使前端维护 `skipInterceptor: true` 特判并易发双重剥壳。 | 逐一登记并收口全部 `skipInterceptor: true` 调用点，用强类型接口显式区分外层直返与 `ApiResult<T>`，禁止业务层手写 `.data.data`。 | 全站 JSON API 收敛为唯一标准单层响应规范，彻底消灭 `ReturnResponse`、双层 `data.data` 与无信封裸写 JSON 混杂。 |
| **`BD-004`** | 64 位 `Long` 雪花主键裸返 JSON `number` 逼近 JS 安全整数上限与单机 `workerId=0` 硬编码 | 分布式主键与序列化 | `common/utils/SnowflakeIdWorker.java:20-47,109-113`；`common/utils/SequenceUtil.java:10-19`；`workflow/support/IdGenerateServiceImpl.java:19-49`；`modules/performance/preflight/v2/PerformanceV2PreflightIdAdapter.java:10-15` | 精度丢失与多实例撞号风险 | `SnowflakeIdWorker` 将 `22` 位左移魔改为 `12` 位左移（`:23,26,35,44`，单毫秒仅 256 并发，值约 `1.54×10^15` 紧逼 `Number.MAX_SAFE_INTEGER`），切回标准 64 位即触发 `JSON.parse` 末 3 位精度丢失；`SequenceUtil.java:10` 写死 `(0, 0)` 致水平扩容必撞号。 | 前端主键类型兼容 `number \| string`、路由/Map 键统一 `String(id)`，严禁对雪花 ID 做算术运算。 | 全局注册 Jackson `ToStringSerializer`，**所有 64 位雪花主键/外键 100% 序列化为 JSON `string`**（反序列化兼容 `string \| number`）；动态分配 WorkerId 并恢复标准 64 位位宽。 |
| **`BD-005`** | 分页契约四套字段分裂、入参 `Map<String,String>` 裸 `Integer.parseInt` 遇空串崩溃与 `findAll()` 内存假分页 | 分页查询协议 | `common/core/AbstractService.java:329-342`；`common/pageHelp/MyPageHelp.java:13-36`；`modules/project/dto/IntegrationPageResult.java:12-32`；`modules/sys/service/impl/SmUserServiceImpl.java:221-227`；`modules/esign/controller/EsignSealController.java:198-323` | `LI-078`②、`LI-090`③、`LI-138`①、`LI-181`②、`LI-184` | 响应并存 `PageInfo`、`MyPageHelp`（`total` 为 `Integer`）、`IntegrationPageResult` 与裸 `List<T>`；服务端对 `Map` 裸调 `Integer.parseInt` 遇空串抛 500；`EsignSealController` 拉 `findAll()` 内存 `subList` 致 OOM 且筛选后页码越界崩溃。 | 在 `src/types/api/` 沉淀精确分页泛型；通过 `cleanQueryParams` 剔除空串并在搜索时强制重置 `pageNo = 1`。 | 全站统一分页契约：Query 固定 `page`（`>=1`）+ `pageSize`（`1..100`）；响应固定 `PageResult<T> { items, page, pageSize, total, totalPages }`，100% 数据库下推真分页。 |
| **`BD-006`** | HTTP 动词语义错乱与 `@RequestBody String` / 万能 `Map` 弱契约入参 | HTTP 契约设计 | `modules/sys/controller/SysUserController.java:80-93,134-153`；`modules/sys/controller/FileAccessController.java:55-106`；`modules/esign/controller/EsignFlowController.java:38-40,57-60,78-85,108-112`；`modules/performance/controller/FormBuilderController.java:150-161` | `LI-067`、`LI-072`、`SEC-040` | 重置密码、改头像、清空权限、审批文件申请等高敏写操作误用 `GET`；大量纯分页查询误用 `POST` JSON `Map`；电子签章接收 `@RequestBody String` 手工正则剥双引号。 | `src/api/` 保真封装旧方法、Query/Body 与裸字符串请求体，将怪异协议 100% 屏蔽在防腐层内部。 | 严格回归 REST 语义：`GET` 纯查询无副作用、`POST` 创建/动作命令、`PUT`/`PATCH` 更新、`DELETE` 删除；100% 采用带 `@Valid` 的强类型 Request DTO，淘汰万能 `Map` 与裸 `String` Body。 |
| **`BD-007`** | 无参 `Result.success()` 空载荷与同一接口成功 `data` 多态类型漂移 | 响应载荷契约 | `common/core/Result.java:45-51`；`modules/sys/controller/SysLoginController.java:206-211`；`modules/esign/controller/EsignFlowController.java:44-49` | `LI-049`、`LI-157`①、`LI-177`② | 同一端点不同分支返回互斥结构：如 `/sm/login` 单岗返 Token 对象、多岗返 `StaffPartTimeDto[]`；写接口有时返裸 `Long`、有时返对象、有时返无参空串 `""`；列表空态亦常返 `""` 而非空分页。 | 统一使用 `OaEmptyResult` 承接空载荷；对多态接口用可辨识联合类型与 `Array.isArray` / 对象守卫收口。 | 严禁同端点按分支返异构顶层类型：多步流程采用带 `status` 判别字的结构化 DTO，新建恒返 `{ id: string }`，无正文成功恒返 `204 No Content`，空列表恒返空数组/空分页。 |
| **`BD-008`** | 主从表更新采用「先无条件全删子表、再按请求体重插」非幂等反模式 | 事务与持久化 | `modules/busi/service/impl/StmBidServiceImpl.java:361-372`；`modules/process/service/impl/FmProcessModServiceImpl.java:56-85` | `LI-115`③、`LI-182`② | 编辑主表时无条件按外键物理清空子表再重插：前端局部编辑漏传子表瞬间清库（如投标资质、公告部门范围），且全部子表主键每次保存后飘移失效破坏外部关联。 | 编辑态 composable 必须先拉全量子表并在提交载荷中 100% 保真回传，严禁省略子表数组局部提交。 | 明确区分 `PUT` 全量与 `PATCH` 局部补丁；子表聚合更新在事务内按稳定 `id` 执行差量 Diff（新增/更新/显式删除），未携带子表键的局部更新严禁触碰子表。 |
| **`BD-009`** | 实体更新滥用 `updateByPrimaryKey` 全列覆盖且详情接口只返局部字段导致主表列静默抹空 | 事务与持久化 | `common/core/AbstractService.java:81-83`；`modules/sys/service/impl/SmUserServiceImpl.java:106`；`modules/project/service/impl/StmProjectLegalServiceImpl.java:102-111,212-214`；`modules/project/service/impl/StmProjectInvoicePayServiceImpl.java:151-163` | `LI-181`③ | `AbstractService.updateByPrimaryKey` 既无 `@Transactional` 又将全部 `null` 属性 `SET col = NULL`；工程台账详情仅返附件/子表不返主表列，直接提交即抹空主表既有数据。 | 弹窗打开先以列表行完整快照 + `createInitialForm()` 铺底，再合并详情子表后全字段回传。 | 严禁直接将持久化 `Entity` 作为更新入参；服务端按 `(id, ent_id)` 加载聚合根后仅拷贝 `UpdateDTO` 白名单字段并带乐观锁 `version` 更新。 |
| **`BD-010`** | 单体 JVM 内四套 JSON 库混战（Jackson + Fastjson + Gson + `org.json`）导致序列化规则分裂 | 基础底座架构 | `config/WebMvcConfigurer.java:99-104`（Jackson）；`common/core/Result.java:3,42` & `config/SqlInjectInterceptor.java:18,51`（Fastjson）；`modules/sys/oauth2/OAuth2Filter.java:3,88,116`（Gson）；`modules/performance/controller/FormBuilderController.java:20-21`（`org.json`） | `SEC-070`、`SEC-071` | MVC 走 Jackson（`null -> ""`），`OAuth2Filter` 走 Gson（丢弃 `null`），`SqlInjectInterceptor`/`InnerAuthInterceptor` 走 Fastjson 1.2.41（引爆 AutoType RCE 风险），导致过滤器与控制器输出 JSON 形态不一致。 | 拦截器对错误体同时兼容 `message \|\| msg` 与缺省 `data` 键，不假定错误体结构完全一致。 | 全工程唯一保留标准 **Jackson** 单一引擎，全局共享受控 `ObjectMapper` Bean，彻底清退 Fastjson、Gson 与 `org.json`。 |
| **`BD-011`** | 日期时间契约全站碎片化、非线程安全 `SimpleDateFormat` 实例配置及服务端硬编码 JVM 当年 | 日期时间协议 | `config/WebMvcConfigurer.java:102`；`modules/sys/controller/ExceptionDaysController.java:140-175`；`mapper/busi/StmInfoMapper.xml:77-83` | `LI-068`②、`LI-082`②、`LI-097`①、`LI-124`、`LI-168`① | 日期在 `yyyy-MM-dd HH:mm:ss`、`yyyy-MM-dd`、13 位毫秒戳与 `Date.toString()` 间无规律混用（传毫秒戳致 SQL 字符串比较失效）；节假日查询写死服务端当年无法跨年维护。 | 前端日期纯函数统一兼容日期串/ISO 串/毫秒戳/空串四态输入，查询侧按目标 Mapper 期望格式用 `value-format` 对齐。 | 全站时间点统一 ISO-8601 带时区串（`OffsetDateTime`/`Instant`），纯日历日统一 `YYYY-MM-DD`（`LocalDate`），彻底淘汰 `java.util.Date` 与 `SimpleDateFormat`，按年查询必收 `year` 参数。 |
| **`BD-012`** | 历史错拼 URL / 错拼字段名与反直觉布尔枚举编码锁死线上契约 | 命名与字典语义 | `modules/project/controller/ProjcetGoodsPurController.java:32,46,96,109`；`modules/car/controller/CarOilController.java:129`；`modules/staff/domain/StmJobApply.java:64`；`modules/project/domain/StmProjectContract.java:101-102`；`modules/project/dto/LegalData.java:54`；`mapper/project/StmProjectContractMapper.xml:130` vs `ContractVo.java:31`；`modules/staff/domain/DefStaffBase.java:55-58` | `LI-100`④、`LI-112`①、`LI-117`③、`LI-122`①、`LI-178`④、`LI-179`⑤、`LI-180`、`LI-181`①②、`LI-182`①④ | 大量错拼路径（`/goosPur`、`/expore`）与错拼字段（`maxEducatiom`、`modifyNanName`、`bigInvocie`）一旦“纠错”即 404 或丢值；XML 别名与 DTO 不一致致列丢失；性别与布尔编码多处与注释相反。 | 强类型接口严格按后端实际字节流键名建模（大小写/双键在防腐层兼容归一），防止维护者误改触发契约断裂。 | `/api/v2` 全面正名 URL 与标准驼峰字段；布尔属性统一原生 JSON `boolean`，多值枚举采用可读大写字符串常量，旧库数字码由后端数据适配层完成映射。 |
| **`BD-013`** | Spring 默认单例 `@RestController` 定义可变业务计数成员变量引发多线程竞态串数据 | 并发线程安全 | `modules/performance/controller/FormBuilderController.java:45,87-102,607-712` | 并发串号损坏模板 | 单例 Controller 将 `currentItem`、`KPI_INDEX`、`CPI_INDEX` 等 12 个可变解析游标声明为实例字段，仅靠 `resetVariables()` 清零；并发保存模板时多线程交叉读写导致字段绑定名串号。 | 新仓绩效模板按 D13 路线 A 采用前端纯函数确定性结构化设计器，避免依赖服务端有状态拼装。 | 后端编码铁律：单例 Controller / Service / Filter 严禁持有请求级可变成员变量；所有解析上下文必须封装为方法栈局部对象传递。 |
| **`BD-014`** | 业务拦截校验 `Result.error()` 漏写 `return`、接口空实现返 `null` 与加密失败静默吞异常 | 服务端控制流缺陷 | `modules/sys/controller/SysUserController.java:381-389`；`modules/project/controller/ProjcetGoodsPurController.java:84-86`；`modules/sys/controller/ExceptionDaysController.java:77-89`；`modules/finance/service/impl/BankAccountsServiceImpl.java:74-82` | `LI-058`①、`LI-082`①、`LI-171`②、`LI-192`、`SEC-068` | 多达 8 个控制器校验失败写了孤立 `Result.error(...)` 漏 `return` 致非法写/删继续穿透；空桩接口直接 `return null;` 伪装 HTTP 200 成功；加密异常被吞写 `NULL` 入库。 | 前端按 D17 明确 UI 能力边界（禁点服务端空桩操作）并做提交前置校验，对异常/空响应执行防御判空。 | 接入 SpotBugs / ErrorProne `@CheckReturnValue` 静态门禁阻断未返回错误对象；禁止空桩返 `null` 伪装成功（未实现一律返 `501`）；加解密与持久化异常一律上抛回滚事务。 |

### 5.2 全局基础设施、认证会话、文件流导出与异构架构坏设计（`BD-040 ~ BD-051`，共 `12` 条）

| 编号 | 反模式名称 | 归属子域 | 后端精确源码（`文件:行`） | 关联 `LI` / `SEC` | 对前端与跨端 App 的危害 | 前端防腐层应对策略 | 新后端 `/api/v2` REST 标准契约 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **`BD-040`** | 非标私有小写 `token` 请求头 + URL Query `?token=` 双轨凭证传递 | 认证传输协议 | `modules/sys/oauth2/OAuth2Filter.java:34-35,128-138`；`SwaggerDocConfig.java:40-47` | `LI-001`、`LI-002`、`LI-015`、`SEC-001 ~ SEC-009`、`SEC-051` | 拒绝标准 `Authorization: Bearer` 破坏标准 OAuth2 工具链；允许 `?token=` 鉴权诱发富文本/附件把实时主会话凭据持久化入库或外泄至外链 `Referer` 与访问日志。 | `src/core/http/instance.ts` 统一注入 `headers.token`；Phase 2 已全面清理富文本/上传/匿名路径 `?token=`，受保护图片改走 `useProtectedFileObjectUrl` 流式加载。 | 全面切换 RFC 6750 `Authorization: Bearer <accessToken>`；常规业务 API 100% 禁用 `?token=`；外部打开下载/预览改用 60 秒单次消费预签名 `ticket`。 |
| **`BD-041`** | `sm_user_token` 以 `user_id` 为单主键的全局单活互踢会话模型 + 冗余孤儿 `jwtToken` | 会话生命周期 | `modules/sys/domain/SmUserToken.java:10-12`；`modules/sys/service/impl/SmUserTokenServiceImpl.java:38,56-87` | `SEC-072`、多端互踢阻塞 | 按 `user_id` 单主键覆盖写 Token：Web、独立桌面 App、手机端任一端登录即把其他终端踢成 `code=1` 掉线，并冗余下发无人验签的 `jwtToken`。 | 前端建立 `isHandlingUnauthorized` 防重入锁、静默验活开关、登出 `AbortController` 取消在途请求与跨标签同步。 | 升级为多设备独立会话表/Redis 集（主键 `session_id`，区分 `device_type`），支持按设备并存、单端精准登出及改密/封禁一键全端吊销，移除孤儿 `jwtToken`。 |
| **`BD-042`** | 依赖 Shiro `filterMap` 粗放路径白名单充当鉴权机制且 `@NoAuthentication` 注解处理被整段注释失效 | 路由鉴权架构 | `config/ShiroConfig.java:52-108`；`modules/sys/oauth2/OAuth2Filter.java:50-73`；`common/annotation/NoAuthentication.java:1-13` | `LI-183`、`SEC-040`、`SEC-045`、`SEC-055`、`SEC-062`、`SEC-066` | 方法级 `@NoAuthentication` 反射检查被注释并写死 `return false;`，迫使白名单退化为 `/api/**`、`/fileAccess/**`、`/**/*.properties` 等灾难性通配放行，叠加 66.5% 端点缺失权限注解（847/1274，统计口径与全量矩阵见第 4 册卷 1 §3.1～§3.2 [docs/handbook/04-security-architecture/01-backend-security-audit-001-399.md](../04-security-architecture/01-backend-security-audit-001-399.md)）。 | 前端落地「菜单树 + 白名单 + 下钻页 `beforeEnter` 父级守卫」软拦截，并在 `src/api/` 标注后端鉴权缺位锚点。 | 推行 Deny-by-Default（Spring Security 6 + `PathPatternParser`）+ 强制方法级 `@PreAuthorize`；公开端点仅允许精确 `Method + Path` 白名单并配单测锁死。 |
| **`BD-043`** | 二进制文件下载与 Excel 导出方法在流式写出提交响应后仍返回 `Result.success()` | 文件流与导出协议 | `modules/rpt/controller/BidRptController.java:182-190`；`modules/sys/controller/FileController.java:226-358,363-470`；`common/utils/ExcelExportHelper.java:1250-1272`；`modules/performance/controller/TemplateController.java:97-116` | `LI-170` | 写完 `ServletOutputStream` 后末尾仍 `return Result.success()`，每次下载/导出都在服务端刷屏抛出 `HttpMessageNotWritableException`，污染监控并存在代理截断风险。 | `src/core/http/transfer.ts` 的 `downloadBlob` 统一 `responseType: 'blob'` + `skipInterceptor: true` 并自动嗅探 `application/json` 错误响应。 | 所有二进制下载/导出端点统一声明 `ResponseEntity<StreamingResponseBody>` / `ResponseEntity<Resource>`，严禁写流后再返回 JSON 包装对象；前置失败在写流前抛 4xx Problem Details。 |
| **`BD-044`** | 两套 Excel 导出工具类并存导致 `.xlsx`/`.xls` 格式与 `Content-Disposition` 文件名字符集双轨分裂 | 报表导出协议 | `common/excel/export/ExcelExportUtil.java:73-76`；`common/utils/ExcelExportHelper.java:1255,1280` | `LI-004` | EasyExcel 写 `.xlsx`（RFC 5987 `UTF-8''`），老 POI `HSSFWorkbook` 写 `.xls`（65,536 行上限且 `GB2312 -> ISO-8859-1`），`FileController` 又用 `GBK -> ISO-8859-1`，跨端客户端极易乱码。 | `src/core/http/transfer.ts` 实现四级无损文件名解码（RFC 5987 → URI → UTF-8 → GBK），并通过 `platform/file.ts` 复用至独立端。 | 彻底淘汰 `.xls` 与 GBK/GB2312 响应头；全站统一流式输出 `.xlsx`，标准头 `Content-Disposition: attachment; filename="export.xlsx"; filename*=UTF-8''...` 并暴露 `Access-Control-Expose-Headers`。 |
| **`BD-045`** | 文件下载与在线预览强耦合客户端手工传入 `c=staffId&b=entId&clientType` 审计参数 | 文件访问契约 | `modules/sys/controller/FileController.java:210-227`；`modules/sys/controller/OnlinePreviewController.java:159-195` | `LI-015`、`LI-054` | `/dlid` 与 `/download` 强校验 `@NotNull c, b` 漏传即报错；`/onlinePreview` 直接信任 URL 明文 `c`/`b` 写操作审计表并生成水印，攻击者改参即可嫁祸他人审计与水印，且 URL 无法作为纯净资源引用持久化。 | 集中收口在 `src/api/file-url.ts` 与 `src/api/file/`，禁止业务视图手拼；落库 HTML/JSON 仅保存无会话参数的纯标识。 | 彻底删除 URL 上的 `c` / `b` 参数；所有操作审计主体、租户归属与动态水印 100% 由服务端从已验签会话或短期票据中权威提取。 |
| **`BD-046`** | 将重型 `kkFileView`（含 OpenOffice/FFmpeg/OpenCV/RocksDB 与 `/**` 静态映射）直接塞入 OA 核心业务单体 | 微服务与进程边界 | `pom.xml:450-543,694-808`；`fileview/config/WebConfig.java:27-31`；`modules/sys/controller/FileController.java:472-581` | `LI-016`、`SEC-057`、`SEC-058`、`SEC-059`、`SEC-060` | 业务 jar 塞入重型原生转码库与演示端点（含 `/deleteFile`、`FileController.java:1-7` 冲突标记）；`WebConfig` 注册 `/**` 静态映射致同源 SVG/HTML XSS，`SslUtils.ignoreSsl()` 破坏全进程 TLS，大文档转码拖垮主库事务。 | 全部预览入口统一收敛至平台桥 `openProtectedFilePreview`，解耦业务页对 `/onlinePreview` 与 `window.open` 的硬依赖。 | 文档转码预览独立部署为无业务库网络权限、无公网出站的只读沙箱服务，OA 核心后端回归纯净轻量，结果落地独立静态沙箱域。 |
| **`BD-047`** | 在 Shiro 主认证体系外私接第二套 `Sa-Token` Redis 会话框架实现 SSO，导致双会话上下文割裂 | 认证与单点登录 | `pom.xml:37,148-165`；`modules/sys/controller/SsoServerController.java:20-93` | `SEC-063` | 主登录走 MySQL + Shiro，SSO 私接 `Sa-Token` + Redis 且误以为自动受 Sa-Token 保护；登出主站不吊销 SSO 会话，Ticket 120 秒可无限重放且明文打日志，响应结构自创 `{code: 200}`。 | 对 SSO 跳转在 `src/api/` 独立强类型建模，登出时同步清理全部前端派生状态。 | 移除双认证框架混搭，统一基于标准 OAuth 2.0 Authorization Code（PKCE）+ Redis `GETDEL` 一次性短时授权码，共享同一套会话吊销与审计底座。 |
| **`BD-048`** | 外部回调/免登预览硬编码环境域名端口，且跨系统内部鉴权仅靠静态请求头非恒定时间比对 | 环境配置与服务间集成 | `modules/sys/controller/OnlinePreviewController.java:118`；`modules/esign/service/impl/EsignServiceImpl.java:386,493`；`config/InnerAuthInterceptor.java:24-47` | `LI-016`、`LI-025`、`SEC-055`、`SEC-056` | Java 代码写死生产域名及错配端口（`:8888` vs `:4890`），导致测试/预发/私有化与独立 App 切服异常；`/project/integration/**` 仅靠静态头 `X-Inner-Auth` 非恒定时间 `String.equals` 校验，零防重放与调用方身份区分。 | 保留 `#/index/mfindex` 历史回调路由兼容，并在平台层提供 `resolveApiBaseUrl()` 支持运行时动态切服。 | 严禁代码硬编码域名端口，统一由 `${app.public-base-url}` 配置派生；服务间集成升级为 `AppId + Timestamp + Nonce + HMAC-SHA256`（`MessageDigest.isEqual`）或 mTLS。 |
| **`BD-049`** | 电子签章发起在 HTTP 请求线程内 `while + Thread.sleep(1000)` 同步阻塞轮询 20 秒，且异步回调缺幂等锁 | 异步任务与外部网关 | `modules/esign/service/impl/EsignServiceImpl.java:428-440,736-805,830-841` | `LI-022`、`SEC-055` | 发起签章在 Tomcat 线程内硬 `sleep` 阻塞最长 20 秒，高并发下极易打满线程池并触发网关 504；`@Async` 回调无分布式锁与 CAS 状态前置校验，三方重试导致重复下载 PDF 与重复落库。 | 前端签章动作配防重提交 Loading 锁并合理放宽单次请求超时容忍。 | 改造为事务外本地消息表（Outbox）+ 有界异步状态机，HTTP 毫秒级返回 `{ taskId, status: "PROCESSING" }`；回调入口按 `(provider, signFlowId, eventType)` 唯一键与状态机 CAS 强幂等。 |
| **`BD-050`** | 绩效 V1 横跨 MySQL + 本地磁盘 JSON 文件 + MongoDB 三重异构存储且无跨存储一致性与类型契约 | 多存储数据一致性 | `modules/performance/controller/TemplateController.java:54-116,119-275`；`modules/performance/controller/FormBuilderController.java:718-737` | `LI-046`、`LI-047`、`LI-048`、`LI-154` | 元数据存 MySQL、模板存单机本地磁盘 `.json`（阻塞多实例扩容）、答卷存无 Schema MongoDB（等级 `int` 与选项 `"1"~"6"` 失配、缺容器元数据），跨库失败仅靠尽力补偿易生孤儿数据。 | 动态表单渲染层内置 `vformDocumentAdapter` 兼容双形态快照并执行 `string <-> number` 双向归一化。 | 对齐绩效 V2 演进方向：下线本地磁盘 JSON 与无 Schema MongoDB，统一收敛至单一关系型事务库（MySQL 8 JSON 列 + 版本化 Schema 校验），保障无状态水平扩展与 ACID 一致性。 |
| **`BD-051`** | 物业租客管理模块游离于 Java 后端之外直连异构内网 PHP 脚本群（`management_*.php`） | 异构遗留子系统 | 旧前端 `views/management/Index.vue:1622-2245`（29 个 `/management_*.php` 端点）；新前端 `src/api/management/` | `LI-110`、`LI-182`⑤ | 29 个物业经营端点完全脱离 Java OA 后端：无统一 Token 鉴权、无权限码、无 `ent_id` 多租户隔离、无标准响应信封，旧前端硬编码内网地址致外网/独立 App 不可达。 | 新前端已将 29 个接口统一收口于 `src/api/management/` 并经 `VITE_MANAGEMENT_API_BASE_URL` 与同源反代桥接。 | 制定专项收编计划：将物业租客库表与 29 个 PHP 业务逻辑完整迁入 `/api/v2/property-management/**`，共享统一 Bearer 鉴权、RBAC 权限码与标准分页契约后彻底下线 PHP 脚本群。 |
