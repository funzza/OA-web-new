# 第 4 册《前后端安全架构与全量安全审计报告》· 分卷四：新后端安全基线与强约束清单

> **所属文档体系**：OA 系统重写收官活文档体系 · 第 4 册《前后端安全架构与全量安全审计报告》第四分卷  
> **目标读者**：新后端（`/api/v2`）架构师、后端研发团队、安全评审与运维网关负责人  
> **编制依据**：综合本册前三卷（前端纵深防线与全栈 147 条安全审计证据：前端 39 条 + 后端 108 条）、《Phase 3 前后端专项安全反向渗透取证报告》在隔离验收栈实网坐实的 6 项越权与过滤绕过实证，以及旧系统问题登记台账（重点 `LI-171`、`LI-193`、`LI-194`）沉淀而成。  
> **约束说明**：本分卷所有条款均为新后端研发与灰度切流的**强制准入门禁（Mandatory Gate）**；文中提及的所有 `SEC-xxx` 与 `BD-xxx` 均仅作交叉溯源引用，完整定义分别归口本册前三分卷与本手册第 6 册。

---

## 一、总则：从旧单体系统性失守到默认安全架构

对旧 OA 后端 2,894 个 Java 文件（217 个 Controller / 1,274 个 HTTP 映射端点）、384 份 MyBatis Mapper XML 与依赖树的穿透审计及本机隔离验收栈反向渗透取证，暴露出五类结构性安全根疾：

1. **鉴权大面积裸奔与白名单滥用**：全站 66.48%（847/1,274）端点缺失 `@RequiresPermissions` 注解；`ShiroConfig.java:53-106` 堆叠 54 条粗粒度 `anon` 规则，导致 `GET /oa/fileAccess/listRecord`（匿名可读 700 条审计记录，实网坐实 `SEC-044`）、`GET /oa/sm/code`（匿名反射回显，实网坐实 `SEC-050`）、`GET /oa/directory`（匿名探测目录树，实网坐实 `SEC-059`）与 `/api/**=anon`（`SEC-066`）形成网关级暗门。
2. **资源归属（ABAC）与多租户 `ent_id` 双重缺位**：Phase 3 实网坐实 `GET /oa/busi/info/info`（`InfoController.java:90-91` 缺权限码且 `StmInfoServiceImpl.java:387-389` 注释掉查看范围校验，低权账号凭 `wfInstId` 即可越权读取他人未公开草稿，对应 `SEC-023` / `SEC-186`）与 `POST /oa/esignSeal/pageList`（`EsignSealController.java:157-323` 全表 `findAll()` 无权限与租户隔离，任意低权员工可分页拖库 131 条已盖章合同记录，对应 `SEC-056`）；全仓另有 232 条 SQL 漏写 `ent_id`、56 处 `LEFT JOIN` 退化及 1 处 `AND ent_id = entId` 列自比较恒真（`SEC-470`）。
3. **全局过滤器 100% 旁路失效**：实网坐实 `XssHttpServletRequestWrapper.java:38` 精确全等 `"application/json"` 导致带 `charset=UTF-8` 的 JSON 请求体 100% 旁路 XSS 过滤原样落库（`SEC-052`）；`SqlInjectInterceptor.java:35` 完全不检查 JSON Body，放任 `ProjectWorkItemsMapper.xml` 6 处 `${sortOrder}` 直接构成 SQL 注入（`SEC-400` / `SEC-053`）。
4. **文件/预览/回调与加解密边界失守**：`FileController.java:515` `fileUploadCheck` 成死代码叠加同源直出触发存储型 XSS（`SEC-057`）；内嵌 `kkFileView` 掏空域名与目录过滤器引发全匿名全回显 SSRF（`SEC-058`）并篡改 JVM 全局 TLS 校验（`SEC-060`）；e签宝回调零 HMAC 验签（`SEC-055`）；`BankAccountsServiceImpl.java:110` 密钥构造漏出 `try` 块引发 `LI-171`② / `LI-194`② 整页 500 阻断（`SEC-068` / `SEC-580`）。
5. **凭据散落与前后端契约割裂**：生产源码注释与类中残留疑似微信调试凭据（`SysLoginController.java:274`）及硬编码密钥/口令（`SEC-069`）；`GET /oa/sm/checkLogin` 仅读 Shiro Cookie 会话致跨源/独立 App 无 Cookie 场景恒返 `false`（`LI-194`①）。

**四大顶层设计铁律**：
- **默认拒绝（Default-Deny）**：未显式声明权限与租户策略的任何端点，启动期与 CI 阶段直接拒绝上线。
- **纵深防御（Defense-in-Depth）**：网关、控制器、Service 资源归属校验、ORM SQL AST 与浏览器渲染端逐层设防，永不假设上游已过滤。
- **数据与凭据零明文暴露**：口令采用自适应慢哈希，PII 默认服务端脱敏下发，密钥与三方凭据 100% 外部 KMS/环境变量托管。
- **双轨兼容边界清晰（吸收 `LI-193`）**：在存量历史数据迁移过渡期，严格区分「历史草稿录入兼容规则」与「渲染/执行安全白名单」，安全防线绝不为历史脏数据降级妥协。

---

## 二、强约束基线一：认证、会话管理与网关路径隔离

### 2.1 禁止 URL `?token=` 传递与单活互踢，升级多端独立双令牌会话

| 基线项 | 强约束技术规格（Mandatory） | 根治历史问题溯源 |
| --- | --- | --- |
| **BL-01：彻底禁止 URL `?token=`** | 全站业务 API **仅接受标准 `Authorization: Bearer <accessToken>` 请求头**；网关与认证过滤器显式拒绝并记录告警任何在 URL Query 中携带 `token`、`access_token`、`jwt` 的请求。确需浏览器直开的下载或预览，统一先经鉴权 `POST` 换取 **TTL `<= 60` 秒、绑定 `(fileId, actorId)` 且单次消费**的预签名 `downloadTicket`。 | 彻底消灭富文本/上传将实时 Token 写入数据库与 DOM、外链 `Referer` 及代理日志外泄面（溯源 `SEC-001` ～ `SEC-009`、`SEC-051`、`BD-040`）。 |
| **BL-02：淘汰 12h 单活覆盖与孤儿伪 JWT** | 彻底废除 `sm_user_token` 以 `user_id` 为单主键导致的多端登录互踢模型（溯源 `BD-041`）以及无人验签却明文携带 `isAdmin` 的冗余 `jwtToken`（溯源 `SEC-072`）。改建按 `(session_id, user_id, device_type[WEB\|DESKTOP\|MOBILE], device_id)` 管理的多端独立会话表 / Redis 会话集：短效 `AccessToken`（15 ～ 30 分钟，RS256/EdDSA 非对称签名，仅含最小声明 `sub`/`sid`/`ent`/`jti`）配合 `RefreshToken` 轮换（Web 端走 `HttpOnly; Secure; SameSite=Lax` Cookie，桌面/移动原生壳走系统 Keychain / Keystore / DPAPI 密钥链）。 | 支持 PC Web、独立桌面端与移动端并发在线互不踢线，消除高敏身份元数据在客户端明文滞留。 |
| **BL-03：强制会话状态核验与原子吊销** | 每次鉴权必检账号有效态（非停用、非锁定、未删除）与 `mustChangePassword` 标记；对需强制改密的临时会话，服务端鉴权层硬拦截除「修改密码」与「退出登录」之外的全部接口（返回标准 `403` + `PASSWORD_CHANGE_REQUIRED`）。在改密、管理员重置密码、停用、锁定、删除用户或兼职角色剥夺时，**毫秒级原子吊销目标用户全部活跃会话**。 | 根治旧版 `OAuth2Realm` 放行 `isTemporary` 临时会话及封禁账号在 12h 内继续调用业务接口的缺陷（溯源 `SEC-048`）。 |
| **BL-04：多岗选岗预认证票据与防枚举登录** | 严禁将选岗登录与切岗接口设为 `anon` 并信任客户端直传 `userId`/`staffId`（溯源 `SEC-045`、`SEC-046`）：多岗账号验密通过后仅签发 **TTL `<= 120` 秒的一次性 `preAuthTicket`**，选岗提交凭票据核销并在服务端校验目标岗位确属该账号；切岗必须在已认证会话下校验目标 `staffId` 归属当前 `userId`。微信/企微 OpenID 绑定严格置于密码与状态校验全部通过之后，且 OpenID 必须由服务端凭实时 `jsCode` 换取（溯源 `SEC-047`）。登录失败统一返回模糊提示「账号或密码错误」，引入「IP + 账号」Redis 滑动窗口限流、连续失败人机校验与渐进式冷却锁定（淘汰无自动解锁的永久硬锁 DoS，溯源 `SEC-049`）。 | 堵死免密接管任意管理员账号、前置劫持微信绑定与批量锁号 DoS 三条致命认证攻击链。 |
| **BL-05：统一 Header 鉴权消除 `LI-194` Cookie 割裂** | 全部会话探活与当前身份端点（如 `GET /api/v2/auth/me`、`GET /api/v2/auth/session`）必须 **100% 走标准 `Authorization: Bearer` 请求头鉴权**，严禁混用 Servlet/Shiro Cookie Session 或将其配为匿名放行。单点登录（SSO）统一纳入同一认证中心采用 OAuth 2.0 Authorization Code + PKCE（Ticket TTL `<= 30` 秒、Redis `GETDEL` 原子单次消费、校验子系统服务端签名），彻底淘汰 `Shiro + Sa-Token` 双框架混搭（溯源 `SEC-063`、`BD-047`）。 | 根治 `LI-194`① 实证教训：旧后端 `ShiroConfig.java:64` 将 `/sm/checkLogin` 设为 `anon` 且 `SysLoginController.java:258-271` 仅读 Shiro Cookie，导致跨源及独立 App 无 Cookie 场景恒返 `false` 造成探活失效。 |

### 2.2 网关切流铁律：切流前必须剥离旧 Shiro `/api/**=anon` 放行陷阱

旧单体 `ShiroConfig.java:59` 存在致命历史配置 `filterMap.put("/api/**", "anon")`，而兜底认证 `filterMap.put("/**", "oauth2")` 位于第 `107` 行（溯源 `SEC-066`）。按 Shiro `LinkedHashMap` 首次命中即终止（First-Match-Wins）机制，任何以 `/api/` 开头的请求只要穿透进入旧单体，都会**100% 跳过认证裸奔**！

```mermaid
flowchart LR
  Client["Web / 桌面端 / 移动端"] --> GW["Nginx / API Gateway 入口层"]
  GW -->|"location ^~ /api/v2/（独占前缀）"| NewSvc["新后端独立服务集群<br/>Spring Security 6 默认拒绝"]
  NewSvc -->|"未迁移路径直接返回 404 Problem Details<br/>严禁 fallback 回源旧单体"| Client
  GW -->|"location ^~ /oa/（旧单体过渡区）"| OldFilter["网关阻断清单<br/>403 封堵 /oa/api/**、/oa/druid/**、<br/>/oa/swagger*、/oa/getCorsFile、<br/>/oa/directory、/oa/sm/code、/oa/licence/*/test"]
  OldFilter --> OldApp["旧 OA 单体（逐步下线）"]
```

**切流前置四项硬性规定**：
1. **命名空间物理正交**：新后端强制使用顶层独立前缀 **`/api/v2/`**，绝不嵌套在旧单体 `/oa/` 上下文路径下；严禁在旧单体工程中新增任何 `@RequestMapping("/api/v2/...")` 过渡控制器。
2. **禁止 Fallback 回源**：Nginx `location ^~ /api/v2/` 严禁配置指向旧单体的 `error_page` 或 `try_files` 回退；尚未迁移的子路径由新后端网关直接返回标准 `404 Problem Details`。
3. **过渡期前置剥离与封堵**：上线切流前，必须在网关入口先对旧单体高危匿名洞实施白名单外全量 403 封堵——包括未登记的 `/oa/api/**`、`/oa/druid/**`、`/oa/swagger*`、`/oa/v2/api-docs`、`/oa/Jrebel/**`、`/oa/getCorsFile`（`SEC-058`）、`/oa/directory`（`SEC-059`）、`/oa/sm/code`（`SEC-050`）、`/oa/fileAccess/listRecord`（`SEC-044`）、`/oa/licence/cate/test`、`/oa/licence/info/test`（`SEC-540`）以及 `/oa/performance/template/delDoc`（`SEC-625`）。
4. **日志严禁打印凭据**：全站任何日志输出（含 `OAuth2Realm` / 异常拦截器 / SSO 控制器 / 网关访问日志）禁止打印完整明文 `Authorization` 头、Token 或 Ticket（溯源 `SEC-051`、`SEC-063`）。

---

## 三、强约束基线二：默认拒绝授权（RBAC + ABAC）与多租户 `ent_id` 强隔离

### 3.1 默认全量声明式权限注解 + Service 层资源归属校验（防 IDOR）

| 基线项 | 强约束技术规格（Mandatory） | 实网与源码教训溯源 |
| --- | --- | --- |
| **BL-06：默认拒绝（Default-Deny）功能权限门禁** | 业务模块所有 Controller 端点必须显式标注细粒度权限声明（如 `@PreAuthorize("hasAuthority('domain:resource:action')")` / `@RequiresPermissions`）；仅允许经安全架构审批登记的极少数接口标注 `@PublicEndpoint(reason, ticket)`，且**禁止使用路径通配符 `/**`**。通过 Spring 启动期 `BeanPostProcessor` + ArchUnit 架构单测强制扫描：全仓若存在哪怕 **1 个**既无权限注解又未登记 `@PublicEndpoint` 的映射方法，**应用直接抛异常中止启动、CI 立即红灯阻断**。 | 根治全仓 847 个裸接口（66.48%）、Phase 3 实网坐实的 `POST /oa/esignSeal/pageList` 缺权限码越权拖库（`SEC-056`）、`HolController` 30 端点全裸（`SEC-525`）、`RosterController` 全裸（`SEC-500`）与 `BankAccountController` 全裸（`SEC-580`）。 |
| **BL-07：Service 层资源归属 ABAC 强校验防 IDOR** | 功能权限（RBAC）只证明“能否访问该功能”，**不能替代资源归属校验**！凡接收业务主键（`wfInstId`、`infoId`、`projectId`、`contractId`、`staffId`、`accountId`、`signFlowId`、`msgId`、`schId`、`bidId`）的读、写、删、导出接口，必须在 Service 层统一调用 `ResourceAccessGuard` 强制核验：① 目标记录 `ent_id === actor.entId`；② 满足主体归属关系（如个人资产/收款卡/日程仅本人；流程单据仅发起人、当前/历史审批人、抄送人、合法受托人或显式授权监控人；人事/合同/投标受部门与项目 DataScope 约束）。同时继承绩效 V2 的反冒用原则：管理员拥有系统菜单权限时，**严禁自动冒充普通员工/考评人个体身份操作自评、打分或异议**。 | 根治 Phase 3 实网坐实的 `GET /oa/busi/info/info`（`InfoController.java:90-91` 缺权限码且 `StmInfoServiceImpl.java:387-389` 整段注释查看范围校验，低权账号凭 `wfInstId` 读取他人未公开草稿，对应 `SEC-023` / `SEC-186`）、`cancelProcess` 强撤他人流程（`SEC-200`）、`updateAccount` 劫持收款卡（`SEC-250`）、`StaffHandler` 跨企读隐私（`SEC-501`）与 `ContentStorageController` 越权打分（`SEC-626`）。 |
| **BL-08：严禁 GET 执行状态变更与裸测试接口入仓** | 严格遵循 HTTP 语义：`GET` 端点 100% 纯只读无副作用（包括消除 `GET /forms/me` 隐式惰性冻结写库 `SEC-670`）；所有写、删、审批、启停、重置、归零操作必须使用 `POST`/`PUT`/`PATCH`/`DELETE`。严禁在 `src/main/java` 提交任何 `/test`、`mockData`、`delDoc`、`correctionData` 调试或运维破坏接口。 | 根治 `GET /licence/cate/test` & `/licence/info/test` 跨全库删分类树（`SEC-540`）、`GET /performance/template/delDoc` 删 MongoDB（`SEC-625`）、`GET /sm/user/resetPwd`、`GET /officeGenerationWord/makeZero`（`SEC-185`）、`GET /car/manage/disableCar`（`SEC-555`）等反模式。 |

### 3.2 ORM / SQL AST 层强制多租户 `ent_id` 隔离与 `LEFT JOIN` 规范

1. **禁止人工手写兜底，强制框架层自动注入 `ent_id`**：
   - 在持久化层启用 SQL AST 多租户拦截器（如 MyBatis-Plus `TenantLineInnerInterceptor` 或数据库级 Row-Level Security），对所有 229 张及以上含 `ent_id` 租户表自动从不可篡改的 `SecurityContext` 提取 `actor.entId` 注入 `SELECT`/`INSERT`/`UPDATE`/`DELETE` 条件；为旧库缺失租户列的表（如 `bank_accounts`、`project_cost_ledger`）补齐 `ent_id` 列并建立联合索引（溯源 `SEC-430`、`SEC-580`）。
2. **绝对禁止客户端参数覆盖租户上下文**：
   - 严禁出现 `if (isEmpty(params.entId)) params.entId = getEntId()` 写法（根治 `SEC-120`、`SEC-121`、`SEC-201`、`SEC-401`、`SEC-541`、`SEC-600`）。平台级超级管理员的跨租户运维操作必须路由至独立 `/api/v2/platform-admin/**` 域并强制记录不可篡改跨租户审计日志。
3. **根治 `LEFT JOIN` 退化与列自比较缺陷**：
   - 所有 `LEFT JOIN` 右表的租户与逻辑删除过滤条件**必须写在 `ON` 子句中**（如 `LEFT JOIN stm_project_base pro ON pro.project_id = t.project_id AND pro.ent_id = #{entId}`），严禁写入 `WHERE pro.ent_id = #{entId}` 导致无关联主表记录被静默吞没（根治全仓 20 份 XML / 56 处退化及 `LI-185`）。
   - CI 阶段接入 SQL AST Lint 与测试库执行校验：自动阻断 `col = col` 列自比较（根治 `StmLabCcMapper.xml:101` `AND ent_id = entId` 恒真漏洞 `SEC-470` / `LI-182`③）以及 `CONCAT` 漏逗号/错列名等语法炸弹（根治 `LI-173`①、`LI-187`①、`LI-188`）。

---

## 四、强约束基线三：输入输出净化、零 `${}` 注入与 DTO 读写隔离

| 基线项 | 强约束技术规格（Mandatory） | 实网与源码教训溯源 |
| --- | --- | --- |
| **BL-09：JSON 级结构化 XSS 防护** | 彻底废除 `XssHttpServletRequestWrapper` 对原始 HTTP JSON 字节流做正则替换的错误架构与非线程安全单例 `HTMLFilter`（实网坐实 `SEC-052`：`Content-Type: application/json;charset=UTF-8` 100% 旁路过滤，且若命中会破坏合法 JSON 引号）。新后端采用分层策略：① 普通纯文本字段原义校验存储、禁止拼接进 HTML，前端纯文本插值输出；② 确需存储富文本 HTML 的特定字段（如公告正文、红头文件正文、静态富文本控件）在 DTO 字段标注 `@SanitizeRichHtml`，通过 Jackson 自定义反序列化器调用线程安全的 **OWASP Java HTML Sanitizer / Jsoup Safelist** 做白名单清洗（剥离 `<script>`/`<iframe>`/`<svg>`/`<form>`/`on*`、全局 `id`、CSS `url()`/`image-set()`/`position:fixed` 与 `javascript:`/`//` 协议），与前端 `sanitizeHtml.ts` 形成双保险纵深防线；③ 保持 `LI-193` 双轨原则：历史网址录入兼容校验绝不降低渲染/跳转侧的严格 `http(s):` 协议白名单门槛。 | 根治 Phase 3 实网坐实的 `POST /oa/busi/info/save` 恶意 `<img onerror>`/`<svg>`/`<form id>` 原样落库问题（`SEC-052`），并与前端 `SEC-010` ～ `SEC-016` 净化标准两端对齐。 |
| **BL-10：100% 清零 MyBatis `${}` 注入与白名单动态排序** | 全仓 MyBatis XML 与 Java SQL 注解中 **`${...}` 出现次数必须严格等于 0**！彻底移除 TkMyBatis `IdsMapper`（`deleteByIds`/`findByIds` 隐式 `${_parameter}`，溯源 `SEC-123`、`SEC-370`）及 Controller 直绑框架基类 `BaseQuery`（溯源 `SEC-502`），全面废弃拼写错误（将 `alter` 误写为 `alert`）且漏检 JSON 的 `SqlInjectInterceptor` / `SQLFilter`（溯源 `SEC-053`）。`IN` 查询一律走 `<foreach>` 集合参数化绑定；动态 `ORDER BY` 必须在 Service 层通过强类型 `SortColumnEnum` 映射为静态常量列名，排序方向仅接受枚举 `ASC \| DESC`，未命中枚举返回 `400/422`（彻底消除悬空 `ORDER BY` 500 故障 `LI-187`②）。 | 根治全仓 6 处活跃 `${sortOrder}` JSON 体 SQL 注入（`SEC-400`、`ProjectWorkItemsMapper.xml:99,102,105,136,139,142`）。 |
| **BL-11：Command / View DTO 严格分离与载荷上限** | 通过 ArchUnit 单测强制约束：**任何 Controller 方法的入参与出参均不得出现数据库 `@Table` Entity 类**！写接口使用不可变 `CommandDTO` / Java `record` 配合 Jakarta `@Valid` 校验，服务层仅拷贝白名单业务属性并结合乐观锁 `version` 差量更新（同步根治 `BD-008` 全删子表与 `BD-009` 全列覆盖抹空）；所有写接口在框架层强制限制单请求体字节上限（常规 JSON 命令 `<= 64KB`，富文本/表单模板 JSON `<= 512KB`）与 Jackson `StreamReadConstraints` 嵌套深度（防 `SEC-650`）；分页入参强制 `page >= 1`、`1 <= pageSize <= 100` 封顶（消除超大 `pageSize` 拖库与 `findAll().subList` OOM，溯源 `SEC-150`、`SEC-056`、`BD-005`）。 | 清零全仓 104 处 `@Table Entity` 直绑 Mass Assignment（根治 `SmUser.userType` 提权 `SEC-121`、`BankAccounts` 冒充他人绑卡 `SEC-580`、`StmHolDetail` 伪造假期额度 `SEC-525`）。 |
| **BL-12：导出公式注入转义与控制流缺陷门禁** | 全站 Excel / CSV 导出底层统一注入单元格安全写入器：对所有以 `=`、`+`、`-`、`@`、`\t`、`\r` 开头的非数值文本字符串强制前置单引号或安全转义（根治 `SEC-685`）；导出统一输出 `.xlsx` + RFC 5987 `Content-Disposition` 并返回 `ResponseEntity<StreamingResponseBody>`，彻底消除流写完又返 `Result.success()` 引发的 `HttpMessageNotWritableException`（`LI-170`、`BD-043`、`BD-044`）。CI 接入 SpotBugs / ErrorProne `@CheckReturnValue` 阻断 `Result.error()` 漏写 `return`（根治 `LI-058`①、`LI-192`），禁止单例 Controller 声明可变成员变量（根治 `BD-013`）。 | 消除公式注入、流响应异常噪音、校验穿透与并发串号四大持久化/输出类顽疾。 |

---

## 五、强约束基线四：文件上传下载、预览沙箱、`kkFileView` SSRF 与回调验签

### 5.1 文件上传、存储与下载安全（阻断同源 HTML/SVG XSS）

1. **双重校验白名单，严禁可执行脚本与 SVG/HTML 上传**：
   - 彻底重构上传校验逻辑（根治 `FileController.java:515-534` `fileUploadCheck` 成死代码 0 次调用的致命漏洞 `SEC-057`）：每个上传端点按业务场景绑定严格扩展名白名单（如文档类 `pdf/doc/docx/xls/xlsx/ppt/pptx/txt`、图片类仅限位图 `png/jpg/jpeg/webp/gif`），并基于 **Apache Tika / 文件头 Magic Bytes** 双重校验真实 MIME，**一律拒绝 `.html`、`.htm`、`.svg`、`.xhtml`、`.xml`、`.js`、`.jsp`、`.jspx`、`.swf`、`.exe`、`.sh`、`.bat`**；限制单文件体积、单次分片数与压缩包解压比（防 Zip Bomb 与 Zip Slip，溯源 `SEC-071`）。
2. **存储物理隔离与非同源沙箱域名 + 强制 `attachment`**：
   - 上传文件强制以随机 UUID 作为对象存储键，物理存放于对象存储（S3/MinIO）或独立于应用静态资源根的私有目录，**严禁如 `fileview/config/WebConfig.java:30` 将文件目录挂载到根路径 `/**`**。
   - **阻断同源脚本执行双保险**：
     - 方案 A（推荐架构）：全部用户上传文件经由**独立无状态沙箱域名**（独立 Origin，与主站 OA 域名跨源物理隔离，零共享 Cookie 与 `localStorage`）对外提供受签名保护访问；
     - 方案 B（同域兜底必选）：无论是否分域，下载响应头必须强制下发 `Content-Disposition: attachment; filename="file"; filename*=UTF-8''<encoded>`、`X-Content-Type-Options: nosniff`、`Cache-Control: no-store` 与 `Content-Security-Policy: sandbox; default-src 'none'`，彻底杜绝 HTML/SVG 在主站 Origin 内嵌执行窃取会话 Token（溯源 `SEC-057`）。
3. **废除免登静态文件暴露与客户端自报审计参数**：
   - 彻底取消 `/dlfile/**=anon`、`/fileAccess/**=anon`、`/authorizedFileDownload/**=anon`（溯源 `SEC-040` ～ `SEC-044`）；下载与预览必须校验登录态与业务单据级 ABAC 归属后签发短效一次性 Ticket；移除 URL 上的 `c=staffId&b=entId` 参数，文件操作审计日志与动态水印主体 100% 由服务端从已认证会话中权威提取（溯源 `BD-045`）。

### 5.2 `kkFileView` 独立剥离与 SSRF 纵深防御

1. **从业务主进程彻底剥离文档预览转换**：
   - 废弃内嵌于 OA 核心 jar 内的 `kkFileView`（溯源 `BD-046`），彻底下线 `GET /getCorsFile`、`/directory`、`/deleteFile`、`/listFiles`、`/addTask`、`/picturesPreview` 等演示工程残留端点（根治 `SEC-058`、`SEC-059`）。
   - 彻底删除 `SslUtils.ignoreSsl()` 及全仓任何 `HttpsURLConnection.setDefaultSSLSocketFactory` / `setDefaultHostnameVerifier` 调用，严禁篡改 JVM 全局 TLS 证书信任库（根治 `SEC-060`）。
2. **独立受限预览沙箱与出站 SSRF 硬阻断**：
   - 文档转 PDF/图片预览拆分为独立无状态低权限容器服务：该容器无业务数据库凭据、无核心内网路由权限、仅通过受控对象存储内网只读凭证按 `fileId` 拉取待转文档，**严禁接受客户端传入任意外部 `urlPath` 或宿主机磁盘相对路径**。
   - 确需发起服务端出站 HTTP 请求的集成组件，必须强制执行：① 协议仅限 `https://`；② 解析目标域名全部 DNS A/AAAA 记录后，逐一阻断回环、私网、链路本地与保留地址段（`127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`169.254.0.0/16`、`100.64.0.0/10`、`::1`、`fc00::/7`、`fe80::/10`）；③ 禁用自动跟随 HTTP `301/302/307/308` 重定向（彻底封死 302 跳转 `file:///` 绕过链，溯源 `SEC-058`）。

### 5.3 e签宝等外部回调与系统间集成强制双向验签

| 场景 | 强约束技术规格（Mandatory） | 根治历史问题溯源 |
| --- | --- | --- |
| **e签宝等第三方 Webhook 回调** | 独立挂载于 `/webhook/v2/esign/**` 专用路径；控制器直接读取原始字节流 `byte[] rawBody`，强制完成四步校验后方可执行业务落库：① 读取 `X-Tsign-Open-TIMESTAMP` 与 `X-Tsign-Open-SIGNATURE` 请求头，验证时间窗 `\|now - timestamp\| <= 300s`；② 使用 **`MessageDigest.isEqual` 恒定时间比对**校验 `HMAC-SHA256` 签名（修复 `EsignEncryption.java:337` 使用 `equalsIgnoreCase` 的时序侧信道及 0 次调用问题）；③ 基于 Redis `SET NX EX` 按 `(provider, signFlowId, action, timestamp)` 幂等防重放；④ 关键状态变更（签章完成/解约生效）落库前向 e签宝服务端主动反查一次权威流程状态双重确认。同时用本地消息表 + 异步状态机替换 `while + Thread.sleep(1000)` 20 秒同步阻塞（溯源 `BD-049`）。 | 根治 `SEC-055`（全匿名伪造合同签署完成与强制解约）及 `LI-025`（硬编码错误回调端口 `8888`）。 |
| **内部子系统集成（项目/成本台账）** | 废除 `/project/integration/**=anon` 与 `InnerAuthInterceptor` 单一静态头 `String.equals`（溯源 `SEC-401`、`SEC-430`、`BD-048`）；独立挂载 `/integration/v2/**`，网络层实施内网专网 + 源 IP 白名单 / mTLS，应用层强制校验 `AppId + Timestamp + Nonce + HMAC-SHA256(Method + Path + Query + SHA256(RawBody))`（恒定时间比对 + 5 分钟防重放），并由 `AppId` 在服务端映射唯一授权 `entId` 范围，严禁请求体自由指定他企 `entId`。 | 根治跨企业拖库项目造价清单与无租户限制冻结/扣减成本台账额度风险。 |

---

## 六、强约束基线五：密码学加固、`BankAccountsServiceImpl` 防护、PII 脱敏与凭据治理

### 6.1 口令哈希升级与 `BankAccountsServiceImpl` AES-256-GCM 根治规格

1. **口令存储与校验现代化（根治 `SEC-067`）**：
   - 废除前端预 MD5 传输（依赖全站 HTTPS 传输原始口令），服务端强制实施口令强度策略（长度 `>= 10` 位、包含大小写字母/数字/特殊字符至少三类、拦截常见弱口令字典）。
   - 口令哈希统一采用 **`Argon2id`**（推荐参数：`m >= 64MiB`、`t >= 3`、`p >= 1`）或 `BCrypt (cost >= 12)`，每次设密/改密均使用 `SecureRandom` 重新生成独立高熵盐值；对存量老用户提供平滑双哈希升级（首登验证旧哈希通过后透明重哈希为 `Argon2id`）。
   - 管理员重置密码严禁写入硬编码 6 位固定弱口令，改为生成一次性随机高熵临时口令并强制设置 `mustChangePassword = true` 与立即吊销存量会话。
2. **修复 `BankAccountsServiceImpl:110` AES 密钥与 `try` 防护（根治 `SEC-068`、`LI-171`②、`LI-194`②）**：
   - **历史事故复盘**：旧代码 `BankAccountsServiceImpl.encryptAccountNumber:72-82` 将 `new AESGCMUtils(AES)` 置于 `try-catch` 内吞错返回 `null`，导致密钥配置偏差时数据库 `account_number` 被静默写入 `NULL`；而 `decryptAccountNumber:108-120` 却将第 **`110` 行** `new AESGCMUtils(AES)` 写在 `try` 块（`:112-118`）外部，导致 `POST /oa/reimburse/getPayment` 列表分页与报销撤销直接抛未捕获 `IllegalArgumentException` 全链路 500 阻断！
   - **新后端强制规格**：
     1. **启动期 Fail-Fast 强校验**：在 Spring `@PostConstruct` / 配置绑定阶段即对 Base64 解码后的 AES 主密钥字节数组严格断言 `keyBytes.length === 32`（256-bit 真随机高熵字节，严禁拿 32 位 ASCII 字符串凑长度降低密钥熵），不合规则直接拒绝启动，绝不拖延到运行期静默丢数据或炸接口；
     2. **标准 `AES-256-GCM` + AAD 绑定 + 密钥版本**：每次加密使用 `SecureRandom` 生成全新 96-bit（12 字节）随机 IV，强制传入上下文关联数据 **`aad = entId + ":" + ownerUserId + ":" + accountId`** 调用 `cipher.updateAAD(...)` 防跨记录密文移植，输出格式携带密钥版本前缀 `v1$<base64(iv || ciphertext || tag)>` 支持在线不停机密钥轮换；
     3. **受控解密边界与异常隔离**：解密入口前置判空与最小长度校验（`bytes.length >= 12 + 16`），密钥实例从已验证的只读单态 `CryptoKeyRing` 获取（严禁在循环体每次 `new`）；遇到历史坏密文时在单行受控 `try-catch` 内返回明确脱敏占位与错误标记并触发运维告警，**严禁击穿整页查询，亦严禁在写入路径吞错写入 `NULL`**。

### 6.2 PII 与薪酬数据服务端脱敏下发

- **认证凭证物理隔离**：`password_hash`、`salt`、`mfa_secret` 等认证列拆分至独立凭证表，业务用户实体与所有查询 DTO 绝不映射这些列且统一加 `@JsonIgnore`（根治 `SEC-100`、`SEC-126`）。
- **银行卡/身份证/手机号默认掩码下发**：列表查询与常规详情响应必须由服务端脱敏序列化器默认输出掩码（银行卡号 `6222 **** **** 1234`、身份证号 `3601**********1234`、手机号 `138****5678`），彻底禁止如 `POST /bankAccount/pageAccounts`（`SEC-580`）或 `POST /reimburse/getPayment`（`SEC-250`）全表解密批量下发明文银行卡号。确因财务打款或 HR 核验需查看单条明文，必须走独立高敏端点（如 `POST /api/v2/bank-accounts/{id}/reveal`），强校验高敏权限码、单次限流并逐笔写入不可篡改审计日志（含操作人、IP、时间、目标主键与业务理由）。
- **薪酬与绩效列服务端裁剪**：取消「后端全返 + 前端藏列」反模式（根治 `LI-014` / `SEC-627`），所有薪酬敏感字段由服务端按调用者角色动态决定是否返回，无权角色响应 JSON 中物理不含对应键名。

### 6.3 凭据全生命周期治理与防代码库泄漏（吸收 `SysLoginController.java:274` 教训）

旧后端源码扫描与 Phase 3 门禁审查发现多处严重凭据管理失控实例（本处严格脱敏，零抄录任何原值或片段）：
- **`D:\hf-project\oa\backend\src\main\java\com\hongfa\oa\app\modules\sys\controller\SysLoginController.java:274`**：后端业务控制器源码注释中残留疑似微信 `AppID`/`AppSecret` 明文凭据对与调试输出痕迹；
- **`SEC-069` 生产源码硬编码簇**：`EncryptUtil.java:16-17` 硬编码静态 AES 密钥与 IV、`CodeGenerator.java:22-28` 随生产 jar 打包残留数据库连接串与口令常量、`ConfigConstants.java:79` 硬编码默认删除口令常量及 `:423` `@Value` 注入默认值、`HMACUtils.java:66` 残留示例密钥；
- **`SEC-193` 经 Web 读写三方密钥**：`EsignSettingController` 零权限允许通过 Web 接口直接读取并覆写 `eSignAppSecret`。

**新后端凭据治理五条硬红线**：
1. **零源码/零注释/零调试输出残留**：严禁在任何源码文件、注释块、Javadoc、单元测试、`application.yml` 默认配置或构建产物中写入真实或历史微信/企微/e签宝 `AppID`/`AppSecret`、数据库口令、Redis 密码、AES 主密钥或签名私钥；生产代码严禁残留 `CodeGenerator` 或 `main()` 调试入口。
2. **统一 KMS / 环境变量只读注入**：全部密钥与三方凭据由外部 KMS（或 Vault / K8s Secret 环境变量）注入运行环境；Web 管理台严禁提供读取明文 `AppSecret` 或任意覆写三方认证密钥的接口（如需轮换，走加密通道单向写入且前端永不回显明文）。
3. **CI/CD 强制凭据扫描门禁**：仓库接入 pre-commit 钩子与 CI 强制门禁（**GitLeaks / TruffleHog + 高熵字符串检测**），扫描范围覆盖代码、注释、配置文件与打包产物；命中即阻断合并。
4. **历史暴露凭据强制轮换**：新后端切换与旧环境治理期间，对所有曾出现在旧源码树、注释（含 `SysLoginController.java:274` 关联微信凭据）或构建 jar 中的密钥、口令与 `AppSecret` 执行全量轮换作废。
5. **异常与日志自动脱敏**：统一日志框架挂载敏感模式脱敏过滤器，自动掩码日志中的 Bearer Token、密码字段、身份证号、银行卡号、手机号与 `secret`/`appSecret` 键值。

---

## 七、强约束基线六：供应链、协议契约、运维面与安全响应头

| 基线项 | 强约束技术规格（Mandatory） | 历史问题溯源 |
| --- | --- | --- |
| **BL-13：现代安全技术栈与供应链门禁** | 新后端直接基于 **JDK 21 LTS + Spring Boot 3.3+/3.4+ + Spring Security 6** 构建；**0 `Fastjson 1.2.x`**（根治 `SEC-070` `JSON.parse` RCE）、**0 `XStream 1.3.1`**、**0 `Shiro 1.3.2`**（根治 `SEC-062`）、**0 老旧 `POI 3.17` / `MySQL Connector 5.1`**、**0 AGPL `iText 5`**（换 OpenPDF / PDFBox）、**0 浮动 `RELEASE` / `<scope>system</scope>`**（根治 `SEC-071`）。全工程唯一保留单一受控 **Jackson `ObjectMapper`**（根治 `BD-010` 四套 JSON 库混战）。CI 接入 OWASP Dependency-Check / Maven Enforcer，存在高危及以上未修复 CVE 直接阻断发版。 | 清零跨度逾 10 年的后端高危反序列化与 XXE 供应链炸弹。 |
| **BL-14：纯净 JSON 协议、64 位雪花 ID 字符串化与无泄漏错误体** | 彻底废除 `Jackson2Object` 全局 `null -> ""` 污染（`BD-001`），严格遵循 JSON 原生类型语义（空标量返 `null`、空列表返 `[]`）；全站 64 位雪花主键/外键通过 Jackson `ToStringSerializer` **100% 序列化为 JSON `string`**（反序列化兼容 `string \| number`，根治 `BD-004`）；统一采用标准 HTTP 状态码（`401/403/404/409/422/429/500`）与 RFC 9457 Problem Details 结构化错误响应，**严禁在任何异常响应中泄漏 SQL 语句、表名、Java 类名或堆栈**（溯源 `BD-002`、`BD-003`）。 | 消除前端空串转 `0`、雪花 ID 精度截断及内部结构信息泄漏。 |
| **BL-15：运维面物理隔离与禁 OS Shell 调用** | 生产环境强制关闭 Swagger/OpenAPI UI（仅 dev/test 开启并切换至 `springdoc-openapi`）；删除 `Jrebel.java` 残骸（`SEC-061`）；`Actuator` 仅绑定内网管理端口（如 `127.0.0.1`）且仅暴露 `health` 探针；内部定时调度端点（如绩效周期开启 `SEC-686`）迁至独立管理平面或消息总线，绝不挂在公网业务路由树下。彻底删除 `DbBackupScheduled` 等在应用进程内调用 `Runtime.exec("sh -c ...")` 的代码，数据库物理备份交由基础设施层独立受限任务执行（根治 `SEC-064`）。 | 切断运维监控暴露面、内部调度直打面与 OS 命令注入风险。 |
| **BL-16：严格安全响应头与显式 CORS 白名单** | 清理分散在 Filter/Controller/Servlet/Service 中的全部 **16 个 Java 文件共 23 处**手写 `Access-Control-Allow-Origin: *`（扫描范围与方法：对 `D:\hf-project\oa\backend\src\main\java` 执行 `Access-Control-Allow-Origin` 全量字面量扫描，含 Phase 0 底稿原列 7 个底层组件 9 处及补扫 9 个业务文件 14 处，完整清单见本册中卷 `SEC-054`；同步废除 `WebMvcConfigurer` 全局通配 `allowedOrigins("*")`；溯源 `SEC-054`、`SEC-555`），由单一网关/Spring Security 配置环境变量驱动的显式可信 Origin 白名单（覆盖生产 Web 同源域名及受控桌面/移动壳 Origin，并显式暴露 `Access-Control-Expose-Headers: Content-Disposition`）。全站响应头强制下发严格 `Content-Security-Policy`（`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'self'`，零 `unsafe-inline`/`unsafe-eval`）、`Strict-Transport-Security`、`X-Frame-Options: SAMEORIGIN`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`。 | 防止内网边界穿透（Browser-as-a-Proxy）、点击劫持与同源脚本注入放大。 |

---

## 八、新后端上线切流 Go / No-Go 可执行验收检查单

以下检查单作为 `/api/v2` 各阶段架构评审、安全渗透回归与生产切流的**一票否决（Go/No-Go）硬性验真清单**，全部 18 项均通过后方可放行切流：

| 门禁编号 | 检查域 | 强制验收条款 | 自动化验真 / 实测方法 | 通过红线（Pass Criteria） |
| --- | --- | --- | --- | --- |
| **GATE-01** | 认证与会话 | 全站业务 API 禁止接受 URL `?token=` 凭据，统一走 `Authorization: Bearer` | 网关与集成测试发送 `?token=<valid>`（不带 Header）探测业务端点 | 100% 返回 `401` 并记录安全告警 |
| **GATE-02** | 认证与会话 | 多端独立会话并发不互踢，改密/停用/锁定/删除用户后全端毫秒级吊销 | 同账号模拟 Web + Desktop 双端登录；执行改密/停用后并发请求旧 Token | 双端并发期间互不踢线；改密/停用后双端旧 Token 100% 立即返回 `401` |
| **GATE-03** | 认证与会话 | 临时口令仅限调改密/登出；多岗选岗凭一次性 `preAuthTicket` 核销；微信绑定后置于验密成功 | 集成安全测试：临时 Token 调业务接口；无票据直调选岗；错密码携 `openId` 登录 | 业务接口 100% 拒绝；无票据选岗返回 `401/403`；错密码绝不改写数据库 `openId` |
| **GATE-04** | 认证与会话 | 会话探活端点 100% 走 Header `Bearer` 鉴权，消除无 Cookie 场景恒返 `false` 割裂 | 无 Cookie 跨源请求携带有效 Header Token 调用 `/api/v2/auth/me`（对照 `LI-194`①） | 稳定返回 `200` 及当前用户最小脱敏视图 |
| **GATE-05** | 网关切流 | `/api/v2/**` 在网关物理独占切流至新后端，严禁 fallback 回源旧单体 `/oa/`；旧高危 `anon` 端点已前置封堵 | Nginx 路由回归探测 `/api/v2/nonexistent`、`/oa/api/probe`、`/oa/sm/code`、`/oa/directory`、`/oa/getCorsFile`、`/oa/fileAccess/listRecord`、`/oa/licence/cate/test` | `/api/v2/nonexistent` 由新后端返回标准 `404`；旧高危探针全部被网关拦为 `403/404` |
| **GATE-06** | 功能授权 | 100% Controller 端点标注权限注解或受审 `@PublicEndpoint`，0 裸接口 | 启动期 `BeanPostProcessor` + ArchUnit 静态扫描 | 无注解裸端点数严格 `= 0`；`@PublicEndpoint` 无 `/**` 通配符 |
| **GATE-07** | 资源授权 | Service 层全量执行资源归属 ABAC 校验，低权账号无法越权读写删他人草稿/流程/档案/签章 | 多角色集成渗透集（覆盖公告草稿、流程详情/撤销、收款卡、签章列表、人事隐私、绩效打分） | 全部越权用例 100% 返回 `403/404`，0 数据泄露、0 越权写库 |
| **GATE-08** | 多租户隔离 | SQL AST 层强制注入会话 `actor.entId`，忽略客户端传入 `entId`；0 处 `LEFT JOIN` 退化与列自比较 | 跨租户集成测试（入参注入他企 `entId`）+ CI SQL Lint 扫描全量 XML | 跨租户读写删 100% 拦截；`WHERE right_alias.ent_id` 命中 `= 0`；列自比较 `= 0` |
| **GATE-09** | SQL 安全 | 全仓 0 处 `${...}` 插值、0 `IdsMapper`、0 `BaseQuery` 直绑，动态 `ORDER BY` 枚举白名单 | CI 正则扫描 `mapper/**/*.xml` 与 `**/*.java` + 畸形 `sortBy`/`sortOrder` 模糊测试 | `${` 出现次数严格 `= 0`；非法排序入参返回 `400/422` 且 0 处 SQL 异常 500 |
| **GATE-10** | 输入与 XSS | JSON 富文本字段经线程安全白名单 Sanitizer 净化；全仓 0 `@Table Entity` 直绑 Controller；写体限长 | 发送 `application/json;charset=UTF-8` 含 `<img onerror>`/`<svg>`/`position:fixed` + 注入 `userType`/`entId` 控制列 + ArchUnit | 落库 HTML 危险标签/属性 0 残留；控制列被静默忽略或拒收；Entity 直绑 `= 0` |
| **GATE-11** | 上传与下载 | 扩展名 + Tika 魔数双重白名单拒收 `.html/.svg/.jsp`；文件独立沙箱域或强制 `attachment` + `nosniff` + 沙箱 CSP | 上传伪装扩展名/SVG/HTML 探针 + 抓包核验下载响应头 + 匿名直访文件 URL | 恶意文件 100% 拒收；下载头 100% 齐全；无有效短效 Ticket 直访 100% 返回 `401/403` |
| **GATE-12** | 预览与 SSRF | 独立预览沙箱剥离主进程，无 `/getCorsFile`、无 `SslUtils.ignoreSsl()`，阻断私网 IP 与 302 跨协议跳转 | 源码静态检查 + 构造私网/回环/302 `file:///` 探针测试出站客户端 | `SslUtils.ignoreSsl` 与 `/getCorsFile` 出现次数 `= 0`；SSRF 探针 100% 拦截 |
| **GATE-13** | 回调与集成 | Webhook 与系统间集成强制 `HMAC-SHA256` 恒定时间验签 + `300s` 时间窗 + `nonce` 防重放 | 发送缺签名、篡改签名、过期 6 分钟与重放的模拟回调/集成请求 | 全部非法请求 100% 返回 `401`，重复有效回调 100% 幂等不产生脏记录 |
| **GATE-14** | 密码与加密 | `Argon2id`/`BCrypt` 强口令哈希；`AES-256-GCM` 启动期 32 字节 Fail-Fast 校验 + AAD 绑定 + `v1$` 版本头 + 受控解密 `try` 边界 | 错误密钥启动测试 + 脏密文单行解密容错单测（对照 `LI-171`② / `LI-194`②） | 错密钥拒绝启动；单行坏密文降级告警而不击穿整页查询，加密失败绝不写 `NULL` |
| **GATE-15** | PII 与导出 | 凭证列物理隔离 + `@JsonIgnore`；身份证/银行卡/手机列表默认脱敏；薪酬服务端裁剪；导出公式前缀转义 | 抓包检查用户/花名册/银行卡/报销付款/绩效汇总 JSON + 导出含 `=CMD(...)` 单元格验证 | 0 明文 `salt`/卡号/身份证/越权薪酬字段；导出单元格公式 100% 安全转义 |
| **GATE-16** | 凭据治理 | 源码、注释、配置与 jar 零硬编码密钥/口令/`AppID`/`AppSecret`；日志零明文 Token/Ticket | CI GitLeaks / TruffleHog 全量扫描 + 异常与认证日志抽检 | 密钥扫描命中数严格 `= 0`；日志明文凭据 `= 0` |
| **GATE-17** | 供应链与协议 | 0 `Fastjson 1.2.x` / `XStream` / `Shiro 1.3.x` / `iText 5`；0 `null -> ""` 污染；64 位雪花 ID 全量 `string` 序列化 | OWASP Dependency-Check + 契约单测验证空值与 64 位 ID 序列化 + 异常响应体扫描 | 高危未修 CVE `= 0`；空列表返 `[]`、雪花 ID 为 `string`；异常体 0 堆栈/SQL 泄漏 |
| **GATE-18** | 运维与响应头 | 生产关闭 Swagger、Actuator 仅内网 `health`、内部调度端点不露公网、0 `Runtime.exec` 备份、严格 CSP 与显式 CORS 白名单 | 安全响应头扫描 + 跨域伪造 `Origin: https://evil.example` 预检测试 + 外网探测管理端点 | 恶意 Origin 0 放行；CSP/HSTS/XFO/nosniff/Referrer-Policy 全齐；管理端点外网不可达 |
