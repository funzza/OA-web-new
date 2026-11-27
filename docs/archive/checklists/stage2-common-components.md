# 任务核对表 T-0006：通用列表与业务基础组件基座及附件下载链路闭环

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0006` |
| **所属阶段** | 阶段 2：公共框架与试点（第 1 卡 / 公共层先行合并） |
| **任务分支** | `feat/T-0006-common-components` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0006` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表只勾选本次已对照旧源码 `文件:行` 与后端源码核实的条目。

---

## 二、HTTP 与公共接口契约（旧源码与后端对照）

- [x] **POST Blob 下载扩展（`src/core/http/transfer.ts`）**：
  - 对照旧 `src/common/js/utils/util.js:488-511` 的 `postDownload` JSON POST 导出逻辑；
  - `downloadBlob` 保持原签名向后兼容，扩展支持可选 `method?: 'GET' | 'POST'` 与 POST JSON 请求体 `data`；
  - 提供 `downloadAndSaveBlob` 辅助函数一步完成下载与浏览器另存为。
- [x] **机构组织接口（`src/api/sys/org.ts`）**：
  - `GET /sm/org/tree`：旧 `src/store/modules/system/org/index.js:25-30`、`src/views/system/org/OrgTree.vue:39-51,165-182`；后端 `SysOrgController.java:128-138`；
  - 接口层统一将单根对象或数组归一为 `OrgTreeNode[]`，递归把非数组 `subOrgs`（`""`、`null`、缺省）归一为 `[]`，提供 `shortName || fullName` 显示名称，保留 `orgId`、`upOrgId`、`orgType`、`state` 原字段；
  - `GET /sm/org/info`：旧 `src/store/modules/system/org/index.js:41`；后端 `SysOrgController.java:151-154`，入参 `{ orgId }`。
- [x] **员工接口（`src/api/staff/index.ts`）**：
  - `GET /staff/base/page`：旧 `src/store/modules/crm/staff/index.js:15-20`、`src/views/crm/staff/StaffSelector.vue:61-69,182-185`；后端 `StaffHandler.java:72-78`；
  - 入参支持 `pageNo`、`pageSize`、`entId`、`orgId`、`staffName`、`stationName`、`loginName`、`hasUser`、`state`、`deleteMark`、`valid`，返回 `PageResult<StaffItem>`；
  - `GET /staff/base/valid/page`：旧 `src/store/modules/crm/staff/index.js:21-26`；后端 `StaffHandler.java:84-88`。
- [x] **通用文件接口（`src/api/file/index.ts`）**：
  - `uploadAttachmentApi`：后端 `FileController.java:114-185`，固定以 `file` 字段提交 FormData，返回 `UploadedFileItem[]`；
  - `getFileNameApi`：后端 `FileController.java:583-593`，旧 `src/common/js/utils/util.js:474`，入参 `{ fileId }`，返回文件名字符串；
  - `buildNotLoginFilePreviewHashUrl`：旧 `src/common/js/utils/util.js:18-22`，生成 `/#/notLoginOnlineFilePreview/Index?fileId=...&fileName=...` 并统一 URL 编码；
  - `buildOnlinePreviewUrl`：旧 `src/common/js/utils/util.js:535`，构造 `${apiBaseUrl}/onlinePreview?fileId=...&token=...&c=...&b=...&clientType=web`（落实 `LI-054` 移除死变量 `isPermit`，不擅加前端权限阻断）；
  - `requestFileAccessApi`：旧 `src/views/notLoginOnlineFilePreview/Index.vue:114`，后端 `FileAccessController.java:55-75`，`GET /fileAccess/requestFileAccess`；
  - `getFileAccessResultApi`：旧 `src/views/notLoginOnlineFilePreview/Index.vue:126`，后端 `FileAccessController.java:77-89`，`GET /fileAccess/getResult`（参数 `{ reqId }`）；
  - `buildAuthorizedFileDownloadUrl`：旧 `src/views/notLoginOnlineFilePreview/Index.vue:178`，后端 `FileController.java:363-364`，构造 `${apiBaseUrl}/authorizedFileDownload?fileId=...&down=1&reqId=...`（落实 `LI-027` 与 `D15`）。
- [x] **接口聚合导出（`src/api/index.ts`）**：聚合导出 `sys/org`、`staff`、`file` 模块。

---

## 三、通用业务组件基座（`src/components/`）

- [x] **标准列表筛选栏 `OaSearchBar.vue`**：
  - 响应式栅格布局，支持回车触发 `search`；
  - 内置“查询/重置”按钮及扩展动作插槽；
  - 视觉样式对齐样板卡片与按钮规范（`styles.css:12,47`）。
- [x] **标准数据表格 `OaTable.vue`**：
  - 封装 `el-table` + `el-pagination`；
  - 入参 `list`、`total`、`loading`、`v-model:pageNo`、`v-model:pageSize` 严格对齐 `src/types/api.ts` 的 `PageResult<T>` 契约；
  - 支持多选 `selection-change`、工具栏左/右插槽、空态提示。
- [x] **标准业务弹窗 `OaDialog.vue`**：
  - 视觉对齐样板 `styles.css:13,56`；
  - 支持 `v-model`、`title`、`width`、`confirmText` / `cancelText`、`confirmLoading` 防重复提交、`destroyOnClose`；
  - 统一由 `<el-dialog @close>` 触发 `close` 事件，移除 visible setter 与 `@closed` 的重复派发，确保单次关闭生命周期仅派发一次 `close`。
- [x] **数据字典选择 `useDict.ts` 与 `OaDictSelect.vue`**：
  - `useDict` 按 `source: 'sm' | 'custom'`（对接 `src/api/sys/dict.ts`）+ `keyCode` 做内存缓存与并发去重，提供手动刷新与测试清理方法；
  - `OaDictSelect.vue` 支持 `number | string | null` 绑定值与字典项 `keyValue` 的跨类型归一化回显匹配（在 `readonly: true` 纯文本态与 `readonly: false` 可编辑下拉态均生效）、清空时统一归一化派发 `null`（解决 Element Plus 默认派发 `undefined` 违背契约问题）。
- [x] **组织机构树与选部门弹窗 `OaOrgTree.vue` 与 `OaOrgSelectDialog.vue`**：
  - 组织机构树面板支持关键字前端过滤、可选“显示停用机构 / 隐藏停用机构”切换、`excludeVirtual` 参数透传；
  - 节点点击抛出完整 `OrgTreeNode`；配套弹窗 `OaOrgSelectDialog` 封装选部门交互，弹窗开关时重置内部 `selectedNode = null`，杜绝取消后残留脏选择。
- [x] **通用选员工弹窗 `OaStaffPickerDialog.vue`**：
  - 默认调用 `pageStaffApi`（`GET /staff/base/page`，携带 `state: 1, deleteMark: 0`，对齐旧 `StaffSelector.vue` 与 `SelectUser.vue`），支持通过 `validOnly?: boolean` prop 按需切换至 `pageValidStaffApi`（对齐旧 `ValidStaffSelector.vue`）；
  - `hasUser` 参数归一化：falsy 值（`false`、`null`、`undefined`、`""`）统一归一为 `undefined`（不向后端传递），仅在真值时透传，避免触发后端 MyBatis `hasUser != ''` 误判；
  - 弹窗开关时严格按外部 `props.selected` 重置内部选择与搜索筛选条件（`staffNameFilter`、`stationNameFilter`、`currentOrgId`、`currentEntId`），`onReset` 同步清空机构筛选；
  - `multiple` 支持单选与多选；多选时支持当前页全选及已选人员标签增删（对齐 `SelectUser.vue:265-275`）；
  - `showOrgTree` 开启时左侧嵌入 `OaOrgTree`，点击节点按 `node.orgType === 1` 传 `entId = node.orgId, orgId = ''`，否则传 `orgId = node.orgId, entId = ''`（严格对齐 `SelectUser.vue:254-261`）。
- [x] **通用附件上传与列表 `OaAttachmentUpload.vue`**：
  - 视觉对齐样板 `styles.css:12,53` `.attachment-area` / `.attachment-list`；
  - 行为收敛旧 `AttachmentSection.vue` 与 `HolidayApply.vue:1462-1485`；
  - 支持 `v-model` 附件列表、`readonly`（只读态隐藏上传与删除，上传区带 `print-none` 打印隐藏类）；
  - 多文件上传后重置 `<input type="file">` 的 `value` 以支持重复选择同名文件；
  - 单条“预览”（打开 `buildOnlinePreviewUrl`）、“下载”（调 `getFileNameApi` 后新窗口打开 `buildNotLoginFilePreviewHashUrl`）、“删除”。
- [x] **组件统一导出（`src/components/index.ts`）**：具名导出全部通用组件与 composable。

---

## 四、免登录文件授权下载页（`src/app/views/NotLoginPreviewView.vue`）

- [x] **路由与外壳隔离**：
  - 独立于 `AppShell`，不挂水印（`LI-008`）；
  - 路由保持大小写不敏感匹配（`LI-043`）；
  - 读取 `route.query.fileId` 与 `route.query.fileName`。
- [x] **表单与行为（对照旧 `Index.vue:1-214`）**：
  - 表单含文件名（只读）、姓名（必填，空值提示“请按要求填写姓名、申请理由等信息！”）、手机号、申请理由；
  - 仅展示“下载文件”按钮（`accessType = 1`），按 `D15` 彻底移除阅览按钮；
  - 发起 `requestFileAccessApi` 后以 3000ms 轮询 `getFileAccessResultApi`；
  - 状态 `1`（授权通过）：提示“恭喜！已获得管理员授权...”并触发 `buildAuthorizedFileDownloadUrl` 下载后重置；
  - 状态 `2`（授权被拒绝）：提示“抱歉！未获得管理员授权...”并重置；
  - 状态 `3`（请求已取消）：落实 `LI-013`，补齐明确中文提示“此次申请已被取消...”并重置；
  - 状态 `4`（请求已超时）：提示“抱歉！此次请求已超时...”并重置。
- [x] **定时器与内存安全（`LI-013`）**：
  - 倒计时与轮询 `setInterval` / 延迟跳转 `setTimeout` 仅在发起申请等待期间运行；
  - 终态重置与组件 `onBeforeUnmount` 时彻底清理，无任何定时器泄漏。
- [x] **迁移台账更新（`docs/migration-ledger.md`）**：
  - 更新第 628～629 行 `notLoginOnlineFilePreview` 模块 2 条路由记录；
  - 补记起始 commit `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`、任务号 `T-0006`、新路径 `src/app/views/NotLoginPreviewView.vue`，状态改为 `待验收`。

---

## 五、门禁与测试验证

- [x] **`D18` 机器门禁**：
  - 单文件 ≤ 400 行；
  - 颜色/阴影仅落 `src/styles/tokens.scss`；
  - 零 `eslint-disable`、零 `@ts-ignore`、零 `@ts-expect-error`；
  - 视图与组件层零直调 `axios` 或 `@/core/http`。
- [x] **单测全绿（28 个测试文件、186 个测试用例全部通过）**：
  - `tests/unit/core/transfer.spec.ts`：覆盖 POST Blob 下载及 `downloadAndSaveBlob`；
  - `tests/unit/api/org-api.spec.ts`：覆盖单根/数组与 `subOrgs: ""` 归一；
  - `tests/unit/components/use-dict.spec.ts`：覆盖内存缓存去重、readonly 态与可编辑态数字/字符串跨类型归一回显、清空归一为 null；
  - `tests/unit/components/oa-table.spec.ts`：覆盖列表/分页/多选契约；
  - `tests/unit/components/oa-staff-picker.spec.ts`：覆盖默认调用 `pageStaffApi`、`validOnly` 切换、`hasUser` 参数归一化、单选/多选/全选、树联动及状态重置；
  - `tests/unit/components/oa-org-select-dialog.spec.ts`：覆盖弹窗开关状态重置与确定/取消交互；
  - `tests/unit/components/oa-dialog.spec.ts`：覆盖单次关闭仅触发一次 close 事件及确认/取消事件；
  - `tests/unit/components/oa-attachment.spec.ts`：覆盖上传/只读态/预览/下载链路及 `<input>` 清理；
  - `tests/unit/views/not-login-preview.spec.ts`：覆盖姓名校验、1/2/3/4 状态分支、卸载定时器清理零泄漏。
