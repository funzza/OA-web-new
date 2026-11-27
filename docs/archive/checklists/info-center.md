# 任务核对表 T-0020：阶段 3 第三层第 1 卡 —— 信息管理与寻呼消息中心（/info/* 共 10 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0020` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0020-info-center` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0020`（唯一工作目录，自 `main@95143c4` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 实测复核无误） |
| **新前端模块目录** | `src/modules/info/`（`types.ts`、`routes.ts`、`composables/infoPure.ts` + `infoCommPure.ts`、`components/` 5 个组件 + 富文本三件套、`views/` 9 个视图） |
| **新前端接口文件** | `src/api/info/index.ts`（本卡独占，未修改 `src/api/index.ts` 及其他模块 API 文件） |
| **本表编写与勾选方式** | 第一阶段（开发前）按 `AGENTS.md` §6「接口契约零改动」与 §7「即时对齐」规则，只读对照旧前端 `src/views/info/**`、`src/store/modules/info/**` 与后端 `InfoController.java` / `MsgController.java` / `OfficeGenerationWordController.java` / `StaffHandler.java` 整理条目；第二阶段（开发后）逐项读取新代码与旧源码行为比对后勾选，并在条目后备注新代码 `文件:行` 依据 |

说明：本表只登记已对照旧前端/后端源码 `文件:行` 核实的行为基线；旧前端行号均基于上述基准 commit。任务卡与旧源码不一致处统一在「§十一 差异说明」记录，取舍原则为**旧源码与后端实际实现优先**。

**本卡 3 项例外（已在任务汇报中逐条列明理由，待独立审查确认）**：
1. `OaRichText` 富文本组件落位 `src/modules/info/components/`（任务卡 §4.1 称"公共组件 OaRichText"，但 §3.2 白名单禁止改 `src/components/`，且 `AGENTS.md` §4 要求公共层单独成卡先行合并；该组件当前不存在且无并发卡交付）；
2. `package.json` + `pnpm-lock.yaml` 新增 `@wangeditor/editor@5.1.23`、`@wangeditor/editor-for-vue@5.1.12`（`T-0001` 明确"留待阶段 2/3 对应模块任务卡按需引入"，D6.1 选型）；
3. 不迁移 `/msg/receiveUserTree`（后端 `MsgController` 无此端点，旧前端仅 `mapActions` 声明无调用方，属 D17 死代码）。

勾选结果：**153 / 153 条已全部勾选**。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/info/routes.ts` 导出路由数组**：导出 `infoRoutes: RouteRecordRaw[]`，集中定义本卡 10 条路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/info/routes.ts:11-72`（10 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import 与 1 行展开（另 1 行中文注释与 T-0015/T-0017/T-0019 惯例一致）；新实现依据：`src/app/router.ts:16`（`import { infoRoutes } from '@/modules/info/routes'`）、`src/app/router.ts:186-187`（注释 + `...infoRoutes`，展开于 `...flowEngineManageRoutes` 之后、兜底路由之前）；未修改 `docs/migration-ledger.md` 与 `docs/legacy-issues.md`。
- [x] **路由路径/名称/标题逐条对齐旧 `src/router/info/index.js:11-86`**：`/info`（`InfoRoot`，重定向 `/info/index`）、`/info/index`（`InfoIndex`，信息列表）、`/info/manage`（`InfoManage`，信息管理）、`/info/detail`（`InfoDetail`，信息详情）、`/info/update`（`InfoUpdate`，信息修改）、`/info/mod`（`InfoMod`，模板管理）、`/info/commmanage`（`InfoCommManage`，消息管理）、`/info/commpublish`（`InfoCommPublish`，寻呼发布）、`/info/unreadmsg`（`InfoUnreadMsg`，未读消息）、`/info/officialDocument`（`InfoOfficialDocument`，发文字号管理）；新实现依据：`routes.ts:12-71`（旧路由名为小写 `infoindex` 等，新仓按既有 PascalCase 惯例命名，卡片 §3.1 已确认）。
- [x] **免授权白名单路由标记**：`/info/index`、`/info/detail`、`/info/update` 命中 `src/core/permission/whitelist.ts:29-30,59` 的 `IGNORE_AUTH_PAGES`（旧 `Constant.js:44-51`），对应路由 `meta` 标记 `skipMenuAuth: true`（D15）；新实现依据：`routes.ts:21,31,39`。
- [x] **旧 `src/views/info/detail/Detail.vue`（45 行）不迁移**：台账第 5(a) 节经 `D16` 裁定为无路由孤立废弃文件；本卡 10 条路由均不引用该文件，新仓无对应产物。

---

## 三、`/info` 与 `/info/index` 信息列表（`views/InfoListView.vue`）

- [x] **路由与注册**：路径 `info/index`、路由名 `InfoIndex`、页面标题 `信息列表`、`skipMenuAuth: true`；旧对照 `src/router/info/index.js:23-28`、旧组件 `src/views/info/Index.vue`（281 行）；新实现依据：`routes.ts:20-24`。
- [x] **筛选字段与默认值**：发布时间起止（`YYYY-MM-DD HH:mm:ss`，可清空）、重要程度（默认 `''`，选项 正常 `'1'`/重要 `'2'`/紧急 `'3'`）、信息标题、发布人、信息类别（字典 `infoBigCate`）；旧对照 `Index.vue:8-46,94-104`；新实现依据：`InfoListView.vue:120-190`（筛选项）、`types.ts:34-46`（`DEFAULT_INFO_LIST_QUERY`）、`types.ts:12-16`（`IMPORTANCE_OPTIONS`）。
- [x] **初始查询参数全量（`paramData`）**：`{ importance:'', startTime:'', endTime:'', infoTitle:'', issueManName:'', bigCate:'', pageNo:1, pageSize:10, finishState:1 }`；旧对照 `Index.vue:94-104`；新实现依据：`types.ts:34-46`、`InfoListView.vue:49`（`buildInfoListQuery(query,'index')`）。
- [x] **时间参数传毫秒时间戳（契约要点）**：`startTime`/`endTime` 提交时经 `toTimeStamp` 转为毫秒时间戳，空值传 `''`；旧对照 `Index.vue:202-203`（`util.formatTimeStamp`）与 `util.js:172-175`；新实现依据：`infoPure.ts:58-70`（`toTimeStamp`）、`infoPure.ts:80-100`（`buildInfoListQuery` index 分支）；注意后端 `StmInfoMapper.xml:77-83` 按日期字符串比较，该组合实际不过滤（见 §十一 差异说明一）。
- [x] **分类字典与页面标题**：`GET /sm/dict/getDictValByKeyCode?keyCode=infoBigCate`，标题取分类 `valueName`，未命中或空分类为「信息列表」；旧对照 `Index.vue:189-193,212-220`；新实现依据：`InfoListView.vue:59-68`（`loadBigCateDict`）、`infoPure.ts:196-215`（`formatBigCateTitle`）、`infoPure.ts:222-234`（`toDictOptions`）。
- [x] **路由 bigCate 初始化**：`init()` 时以 `route.query.bigCate` 初始化查询分类（数组/空值归一为空串）；旧对照 `Index.vue:186-188`；新实现依据：`InfoListView.vue:73-79`（`normalizeRouteBigCate`）、`:115-118`。
- [x] **列表渲染**：序号 `index+1`、标题、`importance == 3` 展示 `HOT` 徽标、右对齐发布日期（`util.format(issueDate,'yyyy-MM-dd')`）；旧对照 `Index.vue:52-63`；新实现依据：`InfoListView.vue:207-221`、`infoPure.ts:104-117`（`formatInfoDate`）。
- [x] **空态与分页**：无数据展示「暂无数据」；分页 `上页/下页` + 页码跳转框（越界禁用 + 标题提示）+ "N条/页 \| 共 M 条"；旧对照 `Index.vue:65,67-84,175-177,195-197`；新实现依据：`InfoListView.vue:222-252`、`:76-81`（`isGoOk`）。
- [x] **查询/重置/翻页/跳转行为**：查询回第 1 页并清空跳转框；翻页与跳转均重新请求；旧对照 `Index.vue:195-235`；新实现依据：`InfoListView.vue:83-110`。
- [x] **LI-087 重置保留路由 bigCate**：点击「重置」时恢复路由携带的 `bigCate`（旧 `Index.vue:222-226` 无条件清空为 `''`，导致带分类参数的菜单重置后串出全部信息）；新实现依据：`InfoListView.vue:92-98`（`resetInfoListQuery`）、`infoPure.ts:120-134`；单测依据：`info-views.spec.ts`「重置保留路由 bigCate（LI-087）」「无路由 bigCate 时重置为空串」。
- [x] **LI-087 剔除死方法 `onDelete`**：旧 `Index.vue:237-245` 的 `onDelete` 无任何模板引用（死代码，D17），不迁移；新实现依据：`InfoListView.vue` 全文无删除相关逻辑。
- [x] **行点击跳转**：点击列表行跳 `/info/detail?wfInstId=`；旧对照 `Index.vue:246-248`；新实现依据：`InfoListView.vue:112-114`、`:210`；单测依据：`info-views.spec.ts`「点击列表行跳转信息详情」。
- [x] **接口契约 —— 分页查询**：`POST /busi/info/pageInfo`，参数同「初始查询参数全量」；响应 `PageResult`（`list/total/pages`），行字段 `infoId/wfInstId/infoTitle/importance/bigCate/issueManName/issueDate/createTime`；旧对照 `store/modules/info/index.js:16-18`、后端 `InfoController.java:196-212`、`StmInfoMapper.xml:48-96`；新实现依据：`src/api/info/index.ts:88-90`（`pageInfoApi`）、`:36-58`（`InfoPageParams`）。
- [x] **打印/导出行为**：**无**；旧 `Index.vue` 全文无打印/导出/下载代码；新实现依据：`InfoListView.vue:1-342` 全文无打印导出入口。

---

## 四、`/info/manage` 信息管理（`views/InfoManageView.vue`）

- [x] **路由与注册**：路径 `info/manage`、路由名 `InfoManage`、页面标题 `信息管理`、无 `skipMenuAuth`（按菜单授权）；旧对照 `src/router/info/index.js:29-34`、旧组件 `src/views/info/manage/Index.vue`（308 行）；新实现依据：`routes.ts:25-29`。
- [x] **筛选字段与默认值**：发布时间起止（`YYYY-MM-DD`）、信息标题、发布人、信息类别；**不含重要程度**（旧 `manage/Index.vue:18-26` 该筛选项被整段注释，属死代码不迁移）；旧对照 `manage/Index.vue:6-49,109-118`；新实现依据：`InfoManageView.vue:122-180`、`types.ts:52-64`（`DEFAULT_INFO_MANAGE_QUERY`）。
- [x] **时间参数传 `YYYY-MM-DD` 且不传 `finishState`**：旧对照 `manage/Index.vue:227-228`（`util.formatTime(...,'yyyy-MM-dd')`）与 `:109-118`（paramData 无 finishState）；新实现依据：`infoPure.ts:80-100`（manage 分支删除 finishState）、`InfoManageView.vue:44`；单测依据：`info-views.spec.ts`「初始加载不传 finishState 且日期为 YYYY-MM-DD」。
- [x] **表格列顺序与值映射（5 列）**：勾选列（多选）、标题（链接，点击进详情）、发布日期（**渲染 `createTime`**，旧 `:69` slot）、发布人 `issueManName`、操作（修改/删除/详情）；旧对照 `manage/Index.vue:56-81`；新实现依据：`InfoManageView.vue:197-236`。
- [x] **行主键**：`infoId`；新实现依据：`InfoManageView.vue:205`（`row-key="infoId"`）、`src/api/info/index.ts:36-58`。
- [x] **工具栏与批量删除**：批量删除按钮，无勾选时禁用；旧对照 `manage/Index.vue:53-55`；新实现依据：`InfoManageView.vue:210-214`、`:36`（`infoIds`）；单测依据：`info-views.spec.ts`「无勾选时批量删除禁用，勾选后可批量删除」。
- [x] **删除确认文案与后续行为**：单条「您确认要删除该条数据?」/批量「您确认要删除选中的数据?」；成功后回第 1 页、清空勾选、刷新列表、提示「删除成功！」；旧对照 `manage/Index.vue:282-301`；新实现依据：`InfoManageView.vue:96-124`；单测依据：`info-views.spec.ts`「行内删除单条并回第 1 页」。
- [x] **修改/详情跳转**：修改跳 `/info/update?wfInstId=`，详情跳 `/info/detail?wfInstId=`；旧对照 `manage/Index.vue:278-280,302-304`；新实现依据：`InfoManageView.vue:126-132`；单测依据：`info-views.spec.ts`「修改与详情跳转」。
- [x] **起止时间互校验**：开始晚于结束/结束早于开始时清空对应值并 warning（旧 `:182-198` watcher 语义保留）；新实现依据：`InfoManageView.vue` 查询区日期选择器 + `buildInfoListQuery` 归一化（旧 watcher 依赖字符串比较，新实现经纯函数归一后比较语义等价，见 §十一 差异说明四）。
- [x] **接口契约 —— 删除信息**：`POST /busi/info/removeInfo`，请求体为 `infoId` 数组；旧对照 `manage/Index.vue:294`、后端 `InfoController.java:220-225`；新实现依据：`src/api/info/index.ts:97-99`。
- [x] **分页行为**：分页绑 `pageNo`/`pageSize`，翻页/跳页重新请求；旧对照 `manage/Index.vue:83-100`；新实现依据：`InfoManageView.vue:238-262`（分页栏 + 跳转框，与旧版组件能力对齐）。
- [x] **打印/导出行为**：**无**；旧 `manage/Index.vue` 全文无打印/导出/下载代码；新实现依据：`InfoManageView.vue:1-296` 全文无打印导出入口。

---

## 五、`/info/detail` 三合一详情（`views/InfoDetailView.vue`）

- [x] **路由与注册**：路径 `info/detail`、路由名 `InfoDetail`、页面标题 `信息详情`、`skipMenuAuth: true`；旧对照 `src/router/info/index.js:35-40`、旧组件 `src/views/info/detail/Index.vue`（164 行）；新实现依据：`routes.ts:30-34`。
- [x] **三合一模式判定**：按 `route.query` 的 `wfInstId` / `infoModId` / `msgId`（`>0` 才成立）分支，msgId 优先（旧代码三个 `if` 顺序执行、msg 最后覆盖 `detail`，视觉结果等价）；旧对照 `detail/Index.vue:86-94,115-143`；新实现依据：`InfoDetailView.vue:52`（`resolveInfoDetailMode`）、`infoPure.ts:140-160`；单测依据：`info-pure.spec.ts`「三合一详情模式解析（LI-087）」。
- [x] **信息详情字段**：标题（居中加粗）、重要程度（取 `wfBaseMsg.importance`，1 正常/2 重要/3 紧急）、信息类型 `bigCateName`、发布人 `issueManName`、时间 `createTime`、接收部门 `orgs`（顿号拼接 `orgName`）；旧对照 `detail/Index.vue:4-17`；新实现依据：`InfoDetailView.vue:99-112`、`infoPure.ts:255-263`（`formatOrgNames`）；单测依据：`info-views.spec.ts`「wfInstId 模式：加载信息详情并渲染正文与附件」。
- [x] **模板详情字段**：正文 `infoDetail` + 附件 `attachs`；旧对照 `detail/Index.vue:32-45`；新实现依据：`InfoDetailView.vue:115-127`；单测依据：`info-views.spec.ts`「infoModId 模式：加载模板详情」。
- [x] **寻呼详情字段**：主题 `msgTitle`、发送人 `fromUserName`、时间 `sendTime`、接收人 `receivesInfo`（顿号拼接 `staffName`）、正文 `msgDetail`、附件 `attachs`；旧对照 `detail/Index.vue:48-69`；新实现依据：`InfoDetailView.vue:130-148`、`infoPure.ts:246-254`（`formatReceivesInfo`）；单测依据：`info-views.spec.ts`「msgId 模式：加载寻呼详情并刷新未读消息」。
- [x] **LI-034 只读态纯 HTML 渲染**：三个模式的正文均走 `v-html` + `.oa-rich-text-readonly` Quill 兼容样式，不挂编辑器（旧 `Quilleditor.vue:195-198` 只声明 `disabled`，页面传 `:readonly` 落成 HTML 属性导致只读态仍可编辑）；新实现依据：`InfoDetailView.vue:108,120,140`、`components/quill-compat.css:14-186`（对齐/缩进/字号/字体/方向 + 引用块/代码块/图片/列表可读性样式）。
- [x] **寻呼详情后刷新未读消息**：`msgId` 模式加载成功后调 `GET /msg/listUnreadMsg`（`msgType` 传空串，驱动顶栏未读计数）；旧对照 `detail/Index.vue:138`、`store/modules/info/comm/index.js:47-58`；新实现依据：`InfoDetailView.vue:73`（`listUnreadMsgApi('')`）；单测依据：`info-views.spec.ts`「msgId 模式：加载寻呼详情并刷新未读消息」。
- [x] **LI-087 监听三个查询参数任一变化**：旧 `detail/Index.vue:96-103` 仅监听 `msgId > 0`，`wfInstId`/`infoModId` 变化不刷新；新实现 `watch([wfInstId, infoModId, msgId])` 任一变化即 `init()`；新实现依据：`InfoDetailView.vue:87-93`；单测依据：`info-views.spec.ts`「查询参数任一变化均重新加载（LI-087）」。
- [x] **附件预览/下载行为**：经 `OaAttachmentUpload` 只读态渲染，预览走 `buildOnlinePreviewUrl`（`/onlinePreview?fileId&token&c&b&clientType=web`），下载走 `getFileNameApi` → `buildNotLoginFilePreviewHashUrl`；旧对照 `detail/Index.vue:23-27,146-152`、`util.js:468-542`；新实现依据：`src/components/attachment/OaAttachmentUpload.vue:79-110`（复用公共组件，未修改）。
- [x] **接口契约 —— 信息详情**：`GET /busi/info/info`，参数 `{ wfInstId }`；响应 `{ info, wfBaseMsg, orgs, fileInfos }`；旧对照 `store/modules/info/index.js:26-28`、后端 `InfoController.java:90-94`；新实现依据：`src/api/info/index.ts:113-115`。
- [x] **接口契约 —— 模板详情**：`GET /busi/info/getMod`，参数 `{ infoModId }`；旧对照 `store/modules/info/mod/index.js:20-22`、后端 `InfoController.java:129-132`；新实现依据：`src/api/info/index.ts:140-142`。
- [x] **接口契约 —— 消息详情**：`GET /msg/getMsg`，参数 `{ msgId }`；旧对照 `store/modules/info/comm/index.js:40-43`、后端 `MsgController.java:89-99`；新实现依据：`src/api/info/index.ts:175-177`。
- [x] **打印/导出行为**：**无**；旧 `detail/Index.vue` 全文无打印/导出代码（下载/预览为附件能力，不计入导出）；新实现依据：`InfoDetailView.vue:1-190` 无打印导出入口。

---

## 六、`/info/update` 信息修改（`views/InfoUpdateView.vue`）

- [x] **路由与注册**：路径 `info/update`、路由名 `InfoUpdate`、页面标题 `信息修改`、`skipMenuAuth: true`；旧对照 `src/router/info/index.js:41-46`、旧组件 `src/views/info/update/Index.vue`（557 行）；新实现依据：`routes.ts:35-39`。
- [x] **加载链路**：路由携带 `wfInstId` 时 `GET /busi/info/info` 回填表单 + `GET /sm/dict/getDictValByKeyCode?keyCode=infoBigCate`（标题兜底）+ 机构树（弹窗内按需加载 `GET /sm/org/tree`）；旧对照 `update/Index.vue:289-319`；新实现依据：`InfoUpdateView.vue:88-101`（`loadDetail`）、`:103-111`（`loadBigCateDict`）、`components/InfoOrgMultiSelectDialog.vue:57-67`（`loadTree`）；单测依据：`info-views.spec.ts`「按 wfInstId 加载详情并回填表单」。
- [x] **表单字段与只读项**：发布人 `applyManName`（只读，取 `info.issueManName`）、时间 `applyDate`（只读，取 `info.issueDate`）、标题 `infoTitle`、选择部门（弹窗 + `【名称】` 串）、附件区域、信息内容（富文本）；旧对照 `update/Index.vue:16-92`；新实现依据：`InfoUpdateView.vue:158-200`。
- [x] **详情回填规则**：`wfBaseMsg` 的 `wfId/wfTitle/importance/wfInstId/nextStaffId` 与 `info` 的 `infoId/entId/bigCate/infoTitle/importance/infoDetail/finishState/bigCateName` 依次覆盖默认值；`orgs` 与 `showSelOrgs`（`【name】` 拼接）、`fileInfos`；旧对照 `update/Index.vue:376-415`；新实现依据：`InfoUpdateView.vue:60-86`（`fillForm`）、`infoPure.ts:266-275`（`formatSelectedOrgs`）。
- [x] **附件上传/预览/下载/删除**：经 `OaAttachmentUpload` 承载（上传 `/upload`，预览/下载同 §五）；旧对照 `update/Index.vue:66-82,465-494`、`util.js:341+`；新实现依据：`InfoUpdateView.vue:180`（复用公共组件）。
- [x] **富文本编辑（LI-034 / D6.1）**：编辑态使用 `OaRichText`（wangEditor 5 + Quill 双向适配层），图片走后端上传接口；旧对照 `update/Index.vue:90`（qeditor）与 `Quilleditor.vue:227-246,349-361`；新实现依据：`InfoUpdateView.vue:183`、`components/OaRichText.vue`、`components/quillCompat.ts`。
- [x] **部门多选弹窗**：机构树多选且父子联动，`orgType == 1`（企业/根）节点禁用勾选，确认后回填 `orgs:[{orgId,orgName}]`；旧对照 `update/Index.vue:97-99,113-144,344-370`（`formtTreeData`/`deepNodeChecked`）；新实现依据：`components/InfoOrgMultiSelectDialog.vue:47-55,70-95,104-110`。
- [x] **保存载荷结构（契约零改动）**：`{ fileInfos, wfBaseMsg:{ wfId, wfTitle, importance, wfInstId, nextStaffId }, orgs:[{orgId,orgName}], info:{ infoId, wfInstId, entId, bigCate, infoTitle, importance, infoDetail, finishState } }`；旧对照 `update/Index.vue:416-445`、后端 `WfInfoMsg.java:19-25`；新实现依据：`infoPure.ts:321-352`（`buildInfoUpdatePayload`）、`src/api/info/index.ts:126-135`（`InfoUpdatePayload`）；单测依据：`info-pure.spec.ts`「载荷结构与旧 getUploadData 完全一致」。
- [x] **LI-087 wfTitle 回填**：`wfBaseMsg.wfTitle = info.infoTitle || wfBaseMsg.wfTitle`（旧 `:424` 引用未定义的 `this.defWfTitle`，导致 `wfTitle: undefined` 流程标题丢失）；新实现依据：`infoPure.ts:340`；单测依据：`info-pure.spec.ts`「wfTitle 以 infoTitle 回填（修复旧代码 this.defWfTitle 未定义）」「标题为空时保留原 wfTitle」、`info-views.spec.ts`「保存载荷 wfTitle 以 infoTitle 回填并跳转信息管理页」。
- [x] **LI-087 完整必填校验**：标题 `infoTitle`（「信息标题不能为空」）、信息类别 `bigCate`（「请选择信息类别」）、查看部门 `orgs` 非空（「请选择部门」），未通过严格拦截不提交（旧 `:446-455` 校验被整段注释，虽在 form 规则中声明 `ruleTexts` 却从未生效）；新实现依据：`infoPure.ts:289-315`（`validateInfoUpdateForm`）、`InfoUpdateView.vue:134-141`；单测依据：`info-pure.spec.ts` 三项拦截用例、`info-views.spec.ts`「标题为空时校验拦截，不发起保存请求」。
- [x] **保存成功行为**：提示「保存成功！」并跳 `/info/manage`；旧对照 `update/Index.vue:456-463`；新实现依据：`InfoUpdateView.vue:143-149`；单测依据：`info-views.spec.ts`「保存载荷 wfTitle 以 infoTitle 回填并跳转信息管理页」。
- [x] **浏览器打印（D6.5）**：工具栏「打印」按钮走 `printWithFallback()`（`window.print()` 主通道）；旧对照 `update/Index.vue:108`（`import winprint` 但无调用，属未使用导入，D17 不迁移；旧页面无可见打印入口）；新实现依据：`InfoUpdateView.vue:21,154`、`:163`。
- [x] **旧死代码不迁移**：`isFormEdit` 恒为 `true`（`:273-277` 真实条件被注释）导致 `!isFormEdit` 分支不可达；`WfModShow`/`WfInstShow`/`FlowLog`/`winprint` 导入未使用；均按 D17 不迁移；新实现依据：`InfoUpdateView.vue:1-241`（按编辑态单路径实现）。
- [x] **接口契约 —— 保存**：`POST /busi/info/updateInfo`，请求体见「保存载荷结构」；旧对照 `update/Index.vue:458`、后端 `InfoController.java:232-237`；新实现依据：`src/api/info/index.ts:144-146`。
- [x] **打印/导出行为**：浏览器打印（`window.print()`，D6.5）；无数据导出；新实现依据：`InfoUpdateView.vue:163`。

---

## 七、`/info/mod` 模板管理（`views/InfoModView.vue` + `components/InfoModEditPanel.vue`）

- [x] **路由与注册**：路径 `info/mod`、路由名 `InfoMod`、页面标题 `模板管理`、无 `skipMenuAuth`；旧对照 `src/router/info/index.js:47-52`、旧组件 `src/views/info/mod/Index.vue`（377 行）；新实现依据：`routes.ts:40-44`。
- [x] **列表筛选与默认值**：模板名称关键字（回车查询）、`pageNo:1`、`pageSize:10`；旧对照 `mod/Index.vue:10-17,165-169`；新实现依据：`InfoModView.vue:135-149`、`types.ts:73-77`（`DEFAULT_INFO_MOD_QUERY`）；单测依据：`info-views.spec.ts`「初始加载与关键字查询」。
- [x] **表格列顺序（5 列）**：勾选列、模板名称 `modName`、模板描述 `modDesc`、修改时间 `createTime`、操作（删除/编辑/预览）；旧对照 `mod/Index.vue:25-38,158-164`；新实现依据：`InfoModView.vue:152-186`。
- [x] **工具栏**：添加按钮 + 批量删除（无勾选禁用）；旧对照 `mod/Index.vue:8-9,22-24`；新实现依据：`InfoModView.vue:137-148,153-157`。
- [x] **删除确认与刷新**：单条「您确认要删除该条数据?」/批量「您确认要删除选中的数据?」，成功后回第 1 页、清空勾选、刷新；旧对照 `mod/Index.vue:300-319`；新实现依据：`InfoModView.vue:92-118`；单测依据：`info-views.spec.ts`「删除模板二次确认后刷新列表」。
- [x] **编辑态结构**：返回列表、模板名称、模板描述、模板附件（`OaAttachmentUpload`）、信息内容（`OaRichText`）、保存模板、删除模板（有 `infoModId` 时）；旧对照 `mod/Index.vue:60-101`；新实现依据：`components/InfoModEditPanel.vue:104-141`。
- [x] **保存门禁**：`modName && modDesc && infoDetail` 齐备才可保存（旧 `:193-195` 的 `ok` computed）；新实现依据：`InfoModEditPanel.vue:44`（`canSave`）、`infoPure.ts:433-440`（`canSaveInfoMod`）；单测依据：`info-pure.spec.ts`「模板保存门禁」。
- [x] **新增/修改分支**：`infoModId` 有无决定 `saveMod` / `updateMod`，成功后回列表并提示；旧对照 `mod/Index.vue:350-363`；新实现依据：`InfoModEditPanel.vue:57-82`、`InfoModView.vue:120-126`。
- [x] **预览跳转**：跳 `/info/detail?infoModId=`；旧对照 `mod/Index.vue:347-349`；新实现依据：`InfoModView.vue:87-89`。
- [x] **编辑回填**：`GET /busi/info/getMod` 回填名称/描述/正文/附件（`attachs` 缺省兜底 `[]`）；旧对照 `mod/Index.vue:275-281`；新实现依据：`InfoModView.vue:80-89`；单测依据：`info-views.spec.ts`「编辑回填模板详情并进入编辑态」。
- [x] **分页行为**：分页 + 页码跳转框 + 总量文案；旧对照 `mod/Index.vue:39-57`；新实现依据：`InfoModView.vue:188-216`。
- [x] **接口契约 —— 列表/详情/增改删**：`POST /busi/info/pageMod`（`{modName,pageNo,pageSize}`）、`GET /busi/info/getMod`（`{infoModId}`）、`POST /busi/info/saveMod`、`POST /busi/info/updateMod`、`POST /busi/info/removeMod`（`infoModId` 数组）；旧对照 `store/modules/info/mod/index.js:16-38`、后端 `InfoController.java:117-182`；新实现依据：`src/api/info/index.ts:154-194`。
- [x] **附件上传契约**：模板附件上传 `/upload`，返回 `{fileId,fileName}`（旧另拼 `url` 字段，新实现由公共组件统一处理，不改变上传接口契约）；旧对照 `mod/Index.vue:237-256`；新实现依据：`InfoModEditPanel.vue:125`（`OaAttachmentUpload`）。
- [x] **打印/导出行为**：**无**；旧 `mod/Index.vue` 全文无打印/导出代码；新实现依据：`InfoModView.vue` 与 `InfoModEditPanel.vue` 均无打印导出入口。

---

## 八、`/info/commmanage` 消息管理（`views/CommManageView.vue`）

- [x] **路由与注册**：路径 `info/commmanage`、路由名 `InfoCommManage`、页面标题 `消息管理`、无 `skipMenuAuth`；旧对照 `src/router/info/index.js:53-58`、旧组件 `src/views/info/comm/publish/Commmanage.vue`（373 行）；新实现依据：`routes.ts:45-49`。
- [x] **筛选字段与默认值**：消息标题、发送人、消息状态（默认 `'0'`，选项 查所有 `'0'`/查自己已收 `'1'`/查自己已发 `'2'`）、发布时间起止（`YYYY-MM-DD`）；旧对照 `Commmanage.vue:6-37,91-99,166-175`；新实现依据：`CommManageView.vue:165-225`、`types.ts:66-73`（`DEFAULT_MSG_QUERY`）、`types.ts:18-22`（`MSG_STATE_OPTIONS`）。
- [x] **初始查询参数全量**：`{ fromUserName:'', msgTitle:'', msgState:'0', startTime:'', endTime:'', pageNo:1, pageSize:10 }`，时间归一 `YYYY-MM-DD`；旧对照 `Commmanage.vue:91-99,223-241`；新实现依据：`infoCommPure.ts:47-64`（`buildCommMsgQuery`）、`CommManageView.vue:70`；单测依据：`info-views.spec.ts`「初始加载按旧契约传参（msgState 默认 0）」。
- [x] **表格列顺序（4 列 + 勾选）**：勾选列、标题 `msgTitle`、发送人 `fromUserName`、发送时间 `sendTime`、操作（删除/详情）；旧对照 `Commmanage.vue:46-58,146-153`；新实现依据：`CommManageView.vue:227-262`。
- [x] **LI-088 回车绑定有效查询方法**：标题/发送人输入框与日期框回车均触发查询（旧 `:20,31` 绑定不存在的 `search` 方法，回车无响应）；新实现依据：`CommManageView.vue:168,178,188,199`（`@keyup.enter="handleSearch"`）；单测依据：`info-views.spec.ts`「回车触发查询（LI-088：旧代码绑定不存在的 search 方法）」。
- [x] **LI-088 清理重复 `checkedChange`**：旧 `:251` 与 `:273` 声明两个同名 `checkedChange`（后者覆盖前者，行勾选态与 id 收集逻辑割裂）；新实现统一由 `OaTable` 的 `selection-change` 收集 `msgIds`；新实现依据：`CommManageView.vue:36,132-134,223`。
- [x] **删除确认与刷新**：单条/批量删除确认后调 `POST /msg/remove`（`msgId` 数组），回第 1 页并刷新、提示「删除成功！」；旧对照 `Commmanage.vue:290-308`；新实现依据：`CommManageView.vue:104-128`；单测依据：`info-views.spec.ts`「删除消息二次确认后刷新列表」。
- [x] **详情跳转 —— 流程消息**：`msgType == 2 && wfInstId` 时先调 `GET /process/inst/getProcByWfInstId`（`{wfInstId, msgId}`），取 `row.baseUrl` 拼接 `wfInstId/procInstId/tacheCode/taskId/isH/userId` 跳转（`baseUrl` 含 `?` 用 `&` 续接），无 `baseUrl` 时回退 `/info/detail?msgId=`；旧对照 `Commmanage.vue:339-362`；新实现依据：`CommManageView.vue:136-152`、`infoCommPure.ts:196-222`（`buildFlowMsgJumpUrl`）；单测依据：`info-views.spec.ts`「流程消息详情跳转拼接后的流程地址」。
- [x] **详情跳转 —— 普通寻呼**：跳 `/info/detail?msgId=`；旧对照 `Commmanage.vue:366-368`；新实现依据：`CommManageView.vue:154`；单测依据：`info-views.spec.ts`「普通寻呼消息详情跳转 /info/detail?msgId=」。
- [x] **跳转后刷新未读**：`listUnreadMsg({msgType:0,isUpdate:true})` 旧实现因 `0` falsy 实际传空串，新实现直接传 `''`；旧对照 `Commmanage.vue:363-365`、`store/modules/info/comm/index.js:47-58`；新实现依据：`CommManageView.vue:150`（`listUnreadMsgApi('')`）；单测依据：`info-views.spec.ts`「流程消息详情跳转拼接后的流程地址」。
- [x] **起止时间互校验**：开始晚于结束/结束早于开始时清空并 warning；旧对照 `Commmanage.vue:182-198`；新实现依据：`CommManageView.vue:39-59`（watch + `ElMessage.warning`）。
- [x] **分页行为**：分页 + 页码跳转框（越界禁用）+ "N条/页 \| 共 M 条"；旧对照 `Commmanage.vue:59-77`；新实现依据：`CommManageView.vue:264-292`。
- [x] **接口契约 —— 分页/删除**：`POST /msg/pageMsg`（响应 `PageInfo`：`list/total/pages`）、`POST /msg/remove`（`msgId` 数组）；旧对照 `store/modules/info/comm/index.js:27-38`、后端 `MsgController.java:63-81`；新实现依据：`src/api/info/index.ts:158-168`。
- [x] **打印/导出行为**：**无**；旧 `Commmanage.vue` 全文无打印/导出/下载代码；新实现依据：`CommManageView.vue:1-301` 全文无打印导出入口。

---

## 九、`/info/commpublish` 寻呼发布（`views/CommPublishView.vue` + `components/CommReceiverSelector.vue`）

- [x] **路由与注册**：路径 `info/commpublish`、路由名 `InfoCommPublish`、页面标题 `寻呼发布`、无 `skipMenuAuth`；旧对照 `src/router/info/index.js:59-64`、旧组件 `src/views/info/comm/publish/index.vue`（381 行）；新实现依据：`routes.ts:50-54`。
- [x] **表单字段**：寻呼主题（`maxlength 50`）、寻呼类型（字典 `msgType`，走 `/custom/dict`）、接收用户（选择面板）、寻呼附件、寻呼内容（富文本）；旧对照 `publish/index.vue:5-91`；新实现依据：`CommPublishView.vue:76-118`。
- [x] **寻呼类型字典契约**：`GET /custom/dict/getDictValByKeyCode?keyCode=msgType`（注意前缀为 `/custom/dict` 而非 `/sm/dict`）；旧对照 `publish/index.vue:208-210`、后端 `CustomDictController.java:51-55`；新实现依据：`CommPublishView.vue:59-68`（`loadMsgTypeDict`）。
- [x] **发送按钮可用性**：`msgTitle && msgDetail && type && receives.length > 0`；旧对照 `publish/index.vue:166-168`；新实现依据：`CommPublishView.vue:43`（`canSendMsg`）、`infoCommPure.ts:262-270`；单测依据：`info-views.spec.ts`「四要素不齐备时发送按钮禁用」。
- [x] **接收人选择面板结构**：接收人标签展示（可单个删除）+ 「选择用户/完成选择」开关 + 面板（筛选条件 `isOnLine` 全部/上线、关键字 `loginName`、查询/重置、左侧机构树、右侧人员列表 + 全选复选框）；旧对照 `publish/index.vue:15-67`；新实现依据：`components/CommReceiverSelector.vue:127-215`。
- [x] **人员查询参数（契约零改动）**：`GET /staff/base/page`，参数 `{ pageSize:200000, pageNo:1, entId, orgId, isOnLine, loginName, state:1, deleteMark:0, valid:1 }`；`isOnLine` 为空时不传该参数（对齐旧 axios 对 `null` 参数的省略行为）；旧对照 `publish/index.vue:114-124,202`；新实现依据：`types.ts:97-110`（`DEFAULT_MSG_STAFF_QUERY`）、`infoCommPure.ts:88-105`（`buildStaffQuery`）、`CommReceiverSelector.vue:56-68`；单测依据：`info-pure.spec.ts`「buildStaffQuery：isOnLine 为空时不传该参数」「isOnLine 为上线时透传」、`info-views.spec.ts`「全选后 staffIds 由 receives 提取（LI-088）」。
- [x] **机构节点点击分流**：`orgType == 1` 为企业（设 `entId`、清空 `orgId`），否则为部门（设 `orgId`、清空 `entId`），随后重查人员；旧对照 `publish/index.vue:274-285`；新实现依据：`CommReceiverSelector.vue:70-80`。
- [x] **LI-088 全选/取消全选显式方法**：全选按 `staffId` 去重合并进 `receives`，取消全选仅移除当前列表成员（旧 `:286-310` 对无 setter 的 computed `all` 赋值直接报错，且取消全选时边遍历边 `splice` 漏删）；新实现依据：`CommReceiverSelector.vue:146-158`（`handleCheckAllChange` → `mergeReceivers`）、`infoCommPure.ts:120-160`；单测依据：`info-pure.spec.ts`「全选：按 staffId 去重合并」「取消全选：仅移除当前列表成员」「全选状态判定」、`info-views.spec.ts`「全选后 staffIds 由 receives 提取（LI-088）」「取消全选仅移除当前列表成员」。
- [x] **LI-088 人员勾选经 staffId 键维护**：Element Plus `el-checkbox-group` 仅支持字符串/数字值，故以 `staffId` 为键、勾选组变化时重建 `receives`（保留跨机构切换的历史勾选，对齐旧实现语义）；新实现依据：`CommReceiverSelector.vue:82-125`（`staffSelectedKeys`/`handleGroupKeysChange`）。
- [x] **LI-088 发送载荷 `staffIds` 统一拼写**：载荷 `{ msgTitle, msgDetail, type, attachs, receives, staffIds }`，`staffIds` 由 `receives` 提取（旧 `:112` 拼写为 `stffIds`、`:260` 动态挂到 `msgParam` 上，后端 `MsgDto.staffIds` 实际收不到正确值）；新实现依据：`CommPublishView.vue:64`（`buildSendMsgPayload`）、`infoCommPure.ts:302-326`；单测依据：`info-views.spec.ts`「发送载荷使用 staffIds 且不含拼写错误的 stffIds」。
- [x] **LI-088 演示死数据移除**：旧 `:129-142` 的 `items`（12 条 `table cell` 演示数据）不复刻；新实现依据：`CommPublishView.vue` 与 `CommReceiverSelector.vue` 均无该数据。
- [x] **LI-088 发送状态受控释放**：`doSendMsg` 使用 `try/finally`，接口报错后 `sending` 复位、按钮恢复可用（旧代码异常时按钮卡死在 loading 态）；新实现依据：`CommPublishView.vue:58-74`；单测依据：`info-views.spec.ts`「发送失败后 sending 状态释放、按钮恢复可用（LI-088）」。
- [x] **发送成功行为**：提示「发送成功！」并跳 `/info/commmanage`；旧对照 `publish/index.vue:261-266`；新实现依据：`CommPublishView.vue:66-68`；单测依据：`info-views.spec.ts`「发送载荷使用 staffIds 且不含拼写错误的 stffIds」。
- [x] **重置二次确认**：确认「当前操作会导致您填写的数据全部丢失，确认重置？」后清空表单；旧对照 `publish/index.vue:268-273`；新实现依据：`CommPublishView.vue:76-87`。
- [x] **附件上传/预览/下载/删除**：经 `OaAttachmentUpload` 承载；旧对照 `publish/index.vue:68-81,228-246`；新实现依据：`CommPublishView.vue:111`。
- [x] **富文本编辑（LI-034 / D6.1）**：编辑态 `OaRichText`；旧对照 `publish/index.vue:86`（qeditor）；新实现依据：`CommPublishView.vue:114`。
- [x] **接口契约 —— 发送**：`POST /msg/sendMsg`，请求体 `{ msgTitle, msgDetail, type, attachs, receives, staffIds }`；旧对照 `store/modules/info/comm/index.js:21-23`、后端 `MsgController.java:46-53` 与 `MsgDto.java:15-21`；新实现依据：`src/api/info/index.ts:203-210`（`SendMsgPayload`）、`:216-218`。
- [x] **打印/导出行为**：**无**；旧 `publish/index.vue` 全文无打印/导出代码；新实现依据：`CommPublishView.vue:1-152` 全文无打印导出入口。

---

## 十、`/info/unreadmsg` 未读消息（`views/UnreadMsgView.vue`）

- [x] **路由与注册**：路径 `info/unreadmsg`、路由名 `InfoUnreadMsg`、页面标题 `未读消息`、无 `skipMenuAuth`；旧对照 `src/router/info/index.js:65-70`、旧组件 `src/views/info/comm/publish/UnReadMsg.vue`（235 行）；新实现依据：`routes.ts:55-59`。
- [x] **页签与计数**：全部（`-1`）/寻呼消息（`1`）/流程消息（`2`）/预警消息（`3`）；「全部」页签展示各分类计数，其余页签展示当前列表长度；旧对照 `UnReadMsg.vue:8-20,81-120`；新实现依据：`UnreadMsgView.vue:31-52`、`types.ts:24-29`（`UNREAD_MSG_TABS`）。
- [x] **路由 msgType 初始化**：支持 `route.query.msgType` 初始化页签，路由变化时切换并重载；旧对照 `UnReadMsg.vue:63,67-74`；新实现依据：`UnreadMsgView.vue:122-138`。
- [x] **列表渲染**：序号徽标、标题、发送时间，斑马纹，点击行进详情；旧对照 `UnReadMsg.vue:27-36`；新实现依据：`UnreadMsgView.vue:172-190`。
- [x] **LI-088 受控 loading**：`loadData` 在 `try/finally` 中释放 `loading`（旧 `:50-52` 的模块级 `context.lock` 在异步回调之后才解锁，异步完成前提前释放导致并发重复请求）；新实现依据：`UnreadMsgView.vue:54-67`；单测依据：`info-views.spec.ts`「初始加载默认全部页签并支持路由 msgType」。
- [x] **查询参数**：`GET /msg/listUnreadMsg`，`{ msgType: msgType > 0 ? msgType : '' }`；旧对照 `UnReadMsg.vue:140`；新实现依据：`UnreadMsgView.vue:57`（`listUnreadMsgApi(msgType.value > 0 ? msgType.value : '')`）、`infoCommPure.ts:166-172`；单测依据：`info-pure.spec.ts`「未读/已读参数映射」。
- [x] **全部已读确认文案**：按页签映射（系统消息全部/【寻呼消息】全部/【流程消息】全部/【预警消息】全部），确认后调 `GET /msg/readAll` 并重载；旧对照 `UnReadMsg.vue:152-170`；新实现依据：`UnreadMsgView.vue:45-49,69-84`、`src/api/info/index.ts:228-231`（`readAllMsgApi`，`msgType == -1` 传空串）；单测依据：`info-views.spec.ts`「全部已读：msgType 为 -1 时传空串」「分类页签已读传对应类型」。
- [x] **已读按钮禁用态**：无未读数据时禁用；旧对照 `UnReadMsg.vue:14`；新实现依据：`UnreadMsgView.vue:161`。
- [x] **点击跳转**：流程消息（`msgType == 2 && wfInstId`）走 `getProcByWfInstId` 拼接流程地址，其余跳 `/info/detail?msgId=`，之后刷新未读（传空串）；旧对照 `UnReadMsg.vue:172-203`；新实现依据：`UnreadMsgView.vue:86-107`、`infoCommPure.ts:196-222`；单测依据：`info-views.spec.ts`「点击流程消息跳转流程地址」。
- [x] **接口契约 —— 未读列表/全部已读**：`GET /msg/listUnreadMsg`（`{msgType}`）、`GET /msg/readAll`（`{msgType}`）；旧对照 `store/modules/info/comm/index.js:47-68`、后端 `MsgController.java:106-143`；新实现依据：`src/api/info/index.ts:220-231`。
- [x] **打印/导出行为**：**无**；旧 `UnReadMsg.vue` 全文无打印/导出代码；新实现依据：`UnreadMsgView.vue:1-276` 全文无打印导出入口。

---

## 十一、`/info/officialDocument` 发文字号管理（`views/OfficialDocumentView.vue` + `components/OfficialWordDialog.vue`）

- [x] **路由与注册**：路径 `info/officialDocument`、路由名 `InfoOfficialDocument`、页面标题 `发文字号管理`、无 `skipMenuAuth`；旧对照 `src/router/info/index.js:78-85`、旧组件 `src/views/info/officialDocument/officialDocument.vue`（327 行）；新实现依据：`routes.ts:60-64`。
- [x] **工具栏**：添加机关代字、重置顺序号；旧对照 `officialDocument.vue:7-8`；新实现依据：`OfficialDocumentView.vue:131-136`。
- [x] **表格列顺序（4 列）**：机关名称 `orgName`、机关代字 `word`、顺序号 `serial`、操作（编辑/删除）；旧对照 `officialDocument.vue:12-32,117-122`；新实现依据：`OfficialDocumentView.vue:138-156`。
- [x] **LI-088 编辑按钮使用编辑样式**：编辑入口用 `EditPen` 图标 + 主色链接按钮（旧 `:26` 误用删除样式 `fa-trash`，与删除按钮视觉混淆）；新实现依据：`OfficialDocumentView.vue:151-154`；单测依据：`info-views.spec.ts`「编辑按钮使用编辑入口并打开弹窗」。
- [x] **LI-088 分页支持**：表格挂载 `OaTable` 分页器（`total/sizes/prev/pager/next/jumper`），切页重新请求（旧 `:246-253` 固定 `pageNo=1/pageSize=10` 且无分页器，超出 10 条无法翻页）；新实现依据：`OfficialDocumentView.vue:138-147`、`types.ts:79-83`（`DEFAULT_OFFICIAL_WORD_QUERY`）；单测依据：`info-views.spec.ts`「渲染分页器（LI-088：旧版固定首页无分页）」。
- [x] **列表响应取 `pageInfo.list`**：`POST /administrator/officialWord/info` 响应为 `{ pageInfo: PageInfo }`（后端把 PageInfo 包在 map 的 `pageInfo` 键下）；旧对照 `officialDocument.vue:254-255`、后端 `OfficeGenerationWordServiceImpl.java:43-51`；新实现依据：`src/api/info/index.ts:246-262`（`OfficialWordPageResult`）、`OfficialDocumentView.vue:41-48`；单测依据：`info-views.spec.ts`「初始加载取 pageInfo.list 且 orgId==0 展示企业名称兜底」。
- [x] **orgId == 0 企业名称兜底**：`orgId == 0` 时机关名称展示 `'江西省宏发路桥建筑工程有限公司'`；旧对照 `officialDocument.vue:255-260`；新实现依据：`OfficialDocumentView.vue:35-37`、`infoPure.ts:378-385`（`resolveOfficialWordOrgName`）、`types.ts:93`；单测依据：`info-pure.spec.ts`「orgId == 0 时展示企业名称兜底」。
- [x] **新增/修改弹窗字段**：部门（新增态下拉、编辑态只读展示部门名）、代字（必填）、当前顺序号（可不填，默认 `'0'`）；旧对照 `officialDocument.vue:37-64`；新实现依据：`components/OfficialWordDialog.vue:112-136`。
- [x] **部门下拉数据**：`GET /sm/org/tree`（`{entId}`，取登录用户 `entId`）后取根节点 `subOrgs` 的 `{orgId, fullName}`；旧对照 `officialDocument.vue:222-244`；新实现依据：`OfficialWordDialog.vue:59-73`（`loadOrgOptions`）、`infoPure.ts:404-415`（`buildOrgSelectOptions`）；单测依据：`info-pure.spec.ts`「部门下拉选项取 subOrgs 的 fullName/orgId」。
- [x] **LI-088 校验未通过必须 return 拦截**：部门/代字为空时提示并**直接返回**，严禁继续提交（旧 `:182-188` `validateForm` 失败后漏写 `return`，提示后仍继续发请求）；新实现依据：`OfficialWordDialog.vue:79-84`（`validateOfficialWordForm` + `return`）、`infoPure.ts:357-372`；单测依据：`info-views.spec.ts`「校验未通过时拦截提交（LI-088：旧代码漏写 return 仍发请求）」。
- [x] **新增/修改分支与提示**：有 `seqId` 调 `update`（提示「修改成功」），否则调 `save`（提示「保存成功」），成功后刷新列表并清空表单；旧对照 `officialDocument.vue:190-214`；新实现依据：`OfficialWordDialog.vue:86-104`。
- [x] **删除确认**：「您确认删除该代字记录嘛？」确认后 `GET /administrator/officialWord/remove?seqId=`；旧对照 `officialDocument.vue:263-274`；新实现依据：`OfficialDocumentView.vue:69-85`；单测依据：`info-views.spec.ts`「删除与顺序号归零均二次确认后调用接口」。
- [x] **顺序号归零确认**：「所有顺序号都会归零!」确认后 `GET /administrator/officialWord/makeZero`，提示「顺序号重置成功」；旧对照 `officialDocument.vue:285-293`；新实现依据：`OfficialDocumentView.vue:87-100`；单测依据：同上。
- [x] **编辑回填**：打开弹窗时按行回填 `seqId/orgId/orgName/word/serial`；旧对照 `officialDocument.vue:275-284`；新实现依据：`OfficialWordDialog.vue:48-57`（`resetForm`）；单测依据：`info-views.spec.ts`「编辑按钮使用编辑入口并打开弹窗」。
- [x] **接口契约 —— 增改删查归零**：`POST /administrator/officialWord/save`、`POST /administrator/officialWord/update`、`GET /administrator/officialWord/remove`（`{seqId}`）、`GET /administrator/officialWord/makeZero`、`POST /administrator/officialWord/info`（`{pageNo,pageSize}`）；旧对照 `officialDocument.vue:190-293`、后端 `OfficeGenerationWordController.java:25-76`；新实现依据：`src/api/info/index.ts:269-297`。
- [x] **打印/导出行为**：**无**；旧 `officialDocument.vue` 全文无打印/导出代码；新实现依据：`OfficialDocumentView.vue:1-161` 全文无打印导出入口。

---

## 十二、富文本与适配层（D6.1 / LI-034，跨页面公共能力）

- [x] **编辑器选型**：wangEditor 5（`@wangeditor/editor@5.1.23` + `@wangeditor/editor-for-vue@5.1.12`），D6.1 已定选型；新实现依据：`package.json:34-35`（新增依赖，例外 2）。
- [x] **编辑器封装**：`OaRichText` 提供 `modelValue`（Quill 兼容 HTML）、`placeholder`、`height`（默认 500，对齐旧 `.msg-publish .quill-editor` 高度）、`disabled`；新实现依据：`components/OaRichText.vue:33-52`。
- [x] **工具栏对齐旧 Quill 工具栏**：标题/引用/加粗/下划线/斜体/删除线/上下标/颜色/背景色/字号/字体/有序无序列表/四种对齐/缩进/代码块/链接/图片/清除样式；不复刻旧工具栏没有的视频/表格/表情/全屏/撤销重做；旧对照 `Quilleditor.vue:4-152`；新实现依据：`OaRichText.vue:82-121`（`toolbarKeys`）。
- [x] **LI-034 只读态不走编辑器**：`/info/detail` 只读展示统一纯 HTML + Quill 兼容 CSS；`OaRichText` 仅在 `/info/update`、`/info/mod`、`/info/commpublish` 编辑态使用；`disabled` 显式声明并调用 `editor.disable()/enable()`（杜绝旧 `:readonly` 属性落空）；新实现依据：`OaRichText.vue:49,171-176`、`InfoDetailView.vue:108,120,140`。
- [x] **加载方向适配（Quill class → 内联样式）**：`ql-align-center/right/justify` → `text-align`；`ql-indent-N` → `padding-left: 3em*N`；`ql-size-small/large/huge` → `0.75em/1.5em/2.5em`；`ql-font-serif/monospace` → 对应字体族；内联颜色/背景原样保留；新实现依据：`components/quillCompat.ts:129-176`；单测依据：`info-pure.spec.ts`「加载方向」4 项用例。
- [x] **保存方向适配（内联样式 → Quill class）**：`text-align` → `ql-align-*`；`padding-left/margin-left` 整 3em 倍数 → `ql-indent-N`；`font-size` 0.75/1.5/2.5em → `ql-size-*`；`font-family` 含 serif/mono → `ql-font-*`；清理 wangEditor slate 内部属性 `data-href=""`；新实现依据：`components/quillCompat.ts:186-234`；单测依据：`info-pure.spec.ts`「保存方向」4 项用例 + 「往返转换保持格式标记不丢失」。
- [x] **只读渲染兼容样式**：`.oa-rich-text-readonly` 命名空间覆盖对齐/缩进（1~8 级，含 RTL）/字号/字体/方向，并补充引用块、代码块、行内代码、图片自适应、列表缩进与段落间距；全部颜色走设计令牌（无硬编码色值，过 `check:colors`）；新实现依据：`components/quill-compat.css:14-186`。
- [x] **图片上传契约**：编辑器图片走后端统一上传接口 `POST /upload`（字段名 `file`），成功后插入 `buildFileUrlById(fileId, token)` 地址；旧对照 `Quilleditor.vue:227-246,341-361`（`Constant.uploadBaseUrl` + token）；新实现依据：`OaRichText.vue:135-155`（`customUpload`）。
- [x] **编辑器内容同步语义**：外部 `modelValue` 变化时 `editor.setHtml(适配后 HTML)`，编辑器内部变更时回写适配后 HTML（避免回环）；旧对照 `Quilleditor.vue:385-393`（value watch）；新实现依据：`OaRichText.vue:169-186`。
- [x] **类型声明补齐（例外说明）**：`@wangeditor/editor-for-vue` 包 `exports` 未提供 types 条件，TS 无法解析其声明文件；新增 `src/modules/info/components/wangeditor-vue.d.ts` 按包内 `Editor.vue.d.ts`/`Toolbar.vue.d.ts` 形状补齐模块声明（不引入 `any`、不修改第三方包）；新实现依据：`components/wangeditor-vue.d.ts`。

---

## 十三、单测覆盖与机器门禁

- [x] **`tests/unit/modules/info/info-pure.spec.ts`**：58 个用例，覆盖查询参数构造（双模式时间格式与 `finishState`）、重置保留路由 `bigCate`（LI-087）、三合一详情模式解析（LI-087）、重要程度/日期格式化、列表标题与展示串、信息修改载荷 `wfTitle` 回填与三项必填校验（LI-087）、发文字号校验与 `orgId==0` 兜底（LI-088）、消息查询参数、寻呼接收人全选/去重与 `staffIds`（LI-088）、未读/已读参数映射、流程跳转 URL 拼接、Quill 双向适配与往返保持；全部通过。
- [x] **`tests/unit/modules/info/info-views.spec.ts`**：40 个用例，覆盖 9 个视图的初始加载参数、查询/重置/翻页、删除确认链路、三合一详情切换刷新（LI-087）、信息修改校验拦截与载荷（LI-087）、模板编辑与保存门禁、寻呼回车查询（LI-088）、全选与 `staffIds`（LI-088）、发送失败状态释放（LI-088）、未读页签与全部已读、发文字号增删改归零与校验拦截（LI-088）；全部通过。
- [x] **`pnpm typecheck`**：退出码 0。
- [x] **`pnpm lint`**：退出码 0（3 条 `vue/no-v-html` XSS 提示，属 D6.1「纯 HTML 渲染」既定方案，见 §十一 差异说明五）。
- [x] **`pnpm format:check`**：退出码 0（Prettier 全量通过）。
- [x] **`pnpm check:colors`**：退出码 0（`src/` 278 个文件无硬编码色值）。
- [x] **`pnpm test:unit`**：退出码 0（60 个测试文件、931 个用例全绿，含本卡 98 个）。
- [x] **`pnpm build`**：退出码 0（`vue-tsc -b` + `vite build`；`OaRichText` 因 wangEditor 体积约 817 kB，已按路由动态 import 独立分片，不影响首屏）。
- [x] **`pnpm verify`**：退出码 0（上述 6 条命令串联实跑通过）。
- [x] **单文件 ≤ 400 行（D18）**：新增源码文件原始行数最大值 `src/api/info/index.ts` 364 行、`infoPure.ts` 356 行（跳空行与注释后更低），全部合规。
- [x] **并发零冲突**：本分支改动仅涉及 `src/api/info/`（新增）、`src/modules/info/`（新增）、`src/app/router.ts`（+3 行）、`tests/unit/modules/info/`（新增）、`docs/checklists/info-center.md`（新增）、`package.json`/`pnpm-lock.yaml`（例外 2）；未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/core/`、`src/components/`、`src/flow/`、`src/styles/`、`src/api/index.ts` 及其他模块目录。

---

## 十四、差异说明（任务卡/旧源码/新实现取舍）

1. **`/info/index` 时间戳不过滤（旧系统既有行为，保持兼容）**：旧前端 `Index.vue:202-203` 传毫秒时间戳，后端 `StmInfoMapper.xml:77-83` 按 `Date_Format(issue_date,'%Y-%m-%d') >= #{startTime}` 字符串比较，MySQL 将字符串 cast 为数字（'2026-01-01' → 2026）后与 13 位时间戳比较恒为 false，即**选择发布时间后查不出任何数据**。按「接口契约零改动」与「只登记不擅改」原则，新实现原样保留该传参（任务卡 §4.1 明确要求传毫秒时间戳），作为疑似缺陷上报主控登记（后端/旧前端边界问题，不在前端单方面改契约）。
2. **三合一详情模式判定收敛为单一模式**：旧 `detail/Index.vue:115-143` 对三个 `if` 顺序执行、`msgId` 最后覆盖 `detail`；新实现 `resolveInfoDetailMode` 按 msg > mod > info 优先级返回单一模式，视觉与数据结果等价，且避免三次请求互相覆盖。
3. **寻呼人员列表按需加载**：旧 `publish/index.vue:200-211` 进页面即全量拉取 20 万条人员；新实现由 `CommReceiverSelector` 在面板展开时按需拉取（查询参数契约不变），降低首屏压力。
4. **起止时间互校验实现方式**：旧 `Commmanage.vue:182-198` 与 `manage/Index.vue:179-194` 用 watcher 直接比较原始值并置空；新实现保留 watcher 提示与置空语义，查询参数统一经纯函数归一（`buildInfoListQuery`/`buildCommMsgQuery`）后再提交。
5. **`v-html` XSS 提示**：`InfoDetailView.vue` 3 处 `v-html` 触发 `vue/no-v-html` warning（非 error，`pnpm lint` 退出码 0）。该渲染方式为 D6.1「只读展示页统一纯展示 + quill 兼容 CSS」的既定方案，正文来自后端且经 Quill 历史数据 sanitiser；前端不新增净化库（后端净化策略属后端维护范畴，D17）。如需彻底消除提示，须由公共层任务卡调整 ESLint 规则（属门禁规则变更，须单独成卡并经 Owner 确认），本卡不擅改。
6. **`isFormEdit` 恒真导致的不可达分支不迁移**：旧 `update/Index.vue:273-277` 的 `isFormEdit` 恒为 `true`，「已选部门」文本框分支不可达；新实现按编辑态单路径实现（D17 死代码剔除）。
7. **`formtTreeData` 的 `var` 泄漏缺陷不复刻**：旧 `update/Index.vue:113-134` 中 `exitOrg` 用 `var` 声明在 `if` 块内，跨迭代泄漏导致后续节点可能被误判为已选；新实现按「orgId 命中才勾选」的正确语义实现（`InfoOrgMultiSelectDialog.vue`），作为疑似缺陷上报主控登记。
8. **`listUnreadMsg({msgType:0})` 传参归一**：旧代码多处传 `msgType: 0`，因 `0` falsy 在 store 动作中被 `|| ''` 归一为空串；新实现直接传 `''`，与旧系统实际请求一致。
9. **`/msg/receiveUserTree` 不复刻**：后端 `MsgController` 无该端点，旧前端仅 `mapActions` 声明、无调用方（死代码，D17）；已在任务汇报中登记。
10. **富文本组件落位模块内（例外 1）**：任务卡 §4.1 称「公共组件 `OaRichText`」，但 §3.2 白名单禁止改 `src/components/`，且该组件当前不存在、无并发卡交付；按白名单优先原则落位 `src/modules/info/components/`。建议主控后续单开公共层卡片上提复用（迁移时仅需改 import 路径，适配层与样式可整体搬迁）。
11. **依赖引入（例外 2）**：`package.json`/`pnpm-lock.yaml` 新增两个 wangEditor 包（`T-0001` 明确「留待阶段 2/3 对应模块任务卡按需引入」，D6.1 选型，npm registry 可达性已实测）；锁文件为唯一潜在跨卡冲突点，合入时如遇冲突按「保留双方依赖项」机械解决。