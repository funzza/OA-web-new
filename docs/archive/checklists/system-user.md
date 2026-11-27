# 任务核对表 T-0009：阶段 2 试点 ③——系统用户管理模块（`/system/user`）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0009` |
| **所属阶段** | 阶段 2：公共框架与试点（试点 ③ 标准列表管理模块，`D11.2`） |
| **任务分支** | `feat/T-0009-pilot-system-user` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0009` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表只勾选本次已对照旧前端与后端源码 `文件:行` 核实并已实现的条目。

---

## 二、HTTP 与公共接口契约（旧源码与后端对照）

- [x] **系统用户分页查询接口（`pageUserApi`）**：
  - 路径与方法：`GET /sm/user/page`；
  - 旧前端对照：`src/store/modules/system/user/index.js:19-24`、`src/views/system/user/UserGrid.vue:112-119,239`；
  - 后端对照：`SysUserController.java:54-57`（`@GetMapping("/page")`，接收 `params` 参数并调用 `smUserService.pageUser`）；
  - 请求参数类型 `UserPageQueryParams`：`{ loginName?: string; keyword?: string; state?: string | number | null; entId?: string | number; deleteMark?: number; pageNo?: number; pageSize?: number }`；
  - 默认参数值：`entId: '', deleteMark: 0, pageNo: 1, pageSize: 10`；
  - 响应类型：`PageResult<SystemUserItem>`（包含 `userId, staffId, userName, loginCode, userType, orgId, orgName, entId, lockState, state, createTime, loginTimes, lastTime`）。
- [x] **新增与修改系统用户接口（`addUserApi` / `updateUserApi`）**：
  - 新增：`POST /sm/user/add`，旧前端 `src/store/modules/system/user/index.js:40-44`，后端 `SysUserController.java:192-200`（`@RequiresPermissions("sm:user:add")`）；
  - 修改：`POST /sm/user/update`，旧前端 `src/store/modules/system/user/index.js:47-51`，后端 `SysUserController.java:206-230`（`@RequiresPermissions("sm:user:update")`）；
  - 请求体类型 `SaveUserPayload`：`{ userId?: number | string; staffId: number | string; userName: string; userType: number | string; loginCode: string; state: number }`。
- [x] **删除用户接口（`deleteUserApi`，单行与批量共用）**：
  - 路径与方法：`GET /sm/user/delete`，查询参数 `{ userIds: number | string }`；
  - 旧前端对照：`src/store/modules/system/user/index.js:54-56`、`src/views/system/user/UserGrid.vue:272,291-294`（单行传单个 `userId`，批量传逗号拼接的 `ids.join(',')`）；
  - 后端对照：`SysUserController.java:372-398`（`@GetMapping("/delete")`，接收 `String userIds`，逗号分割转换为 `List<Long>` 批量删除）。
- [x] **单行状态切换与重置密码接口**：
  - 启用用户 `enableUserApi`：`GET /sm/user/enableUser?userId=...`，旧前端 `index.js:69-71`，后端 `SysUserController.java:237-248`；
  - 停用用户 `disableUserApi`：`GET /sm/user/disableUser?userId=...`，旧前端 `index.js:74-76`，后端 `SysUserController.java:270-282`；
  - 锁定用户 `lockUserApi`：`GET /sm/user/lockUser?userId=...`，旧前端 `index.js:59-61`，后端 `SysUserController.java:304-316`；
  - 解锁用户 `unlockUserApi`：`GET /sm/user/unlockUser?userId=...`，旧前端 `index.js:64-66`，后端 `SysUserController.java:338-350`；
  - 重置密码 `resetPwdApi`：`GET /sm/user/resetPwd?userId=...`，旧前端 `index.js:84-86`，后端 `SysUserController.java:134-153`。
- [x] **批量状态切换与批量重置密码接口**：
  - 批量重置密码 `resetPwdBatchApi`：`POST /sm/user/resetPwdBatch`，旧前端 `UserGrid.vue:312`、`store/actions.js:26-30`，后端 `SysUserController.java:159-169`（请求体为 `List<Long>` JSON 数组）；
  - 批量启用用户 `enableUserBatchApi`：`POST /sm/user/enableUserBatch`，旧前端 `UserGrid.vue:318`，后端 `SysUserController.java:254-264`；
  - 批量停用用户 `disableUserBatchApi`：`POST /sm/user/disableUserBatch`，旧前端 `UserGrid.vue:324`，后端 `SysUserController.java:287-298`；
  - 批量锁定用户 `lockUserBatchApi`：`POST /sm/user/lockUserBatch`，旧前端 `UserGrid.vue:330`，后端 `SysUserController.java:321-332`；
  - 批量解锁用户 `unlockUserBatchApi`：`POST /sm/user/unlockUserBatch`，旧前端 `UserGrid.vue:336`，后端 `SysUserController.java:356-366`。
- [x] **员工分页查询接口（`pageStaffApi`）**：
  - 复用 `src/api/staff/index.ts` 中已定义的 `pageStaffApi`（`GET /staff/base/page`），对齐旧前端 `src/views/crm/staff/StaffSelector.vue:61-69,182-185`。
- [x] **接口聚合导出（`src/api/index.ts`）**：
  - 在 `src/api/index.ts` 聚合导出 `export * from './sys/user'`，严格遵循 D18 机器门禁。

---

## 三、批量操作前置校验纯函数（`useUserBatchCheck.ts`）

- [x] **批量校验核心函数 `checkUserBatchOption(rows, type)`**：
  - 对照旧前端 `src/common/js/utils/util.js:594-627`（`checkBatchOption`）与 `src/views/system/user/UserGrid.vue:302-365`；
  - 判空：若 `!rows || rows.length === 0`，返回 `{ isOk: false, ids: [], error: '请选择需要操作的信息！' }`；
  - 遍历收集 `ids`（提取 `userId`）；
  - `type === 2`（批量启用）：若存在 `Number(item.state) !== 0`，拦截并返回 `error: '不能启用已经启用的信息！'`；
  - `type === 3`（批量停用）：若存在 `Number(item.state) !== 1`，拦截并返回 `error: '不能停用已经停用的信息！'`；
  - `type === 4`（批量锁定）：若存在 `Number(item.lockState) !== 0`，拦截并返回 `error: '不能锁定已经锁定的信息！'`；
  - `type === 5`（批量解锁）：若存在 `Number(item.lockState) !== 1`，拦截并返回 `error: '不能解锁未锁定的信息！'`；
  - `type === 1`（批量重置密码）：无状态拦截限制，返回 `{ isOk: true, ids, error: '' }`。
- [x] **批量操作文案配置元数据 `BATCH_OPTION_META`**：
  - 对照旧前端 `UserGrid.vue:309-340`：
    - `1`：确认 `您确认重置选中的用户的密码吗？` / 成功 `重置密码成功！`；
    - `2`：确认 `您确认启用选中的用户吗？` / 成功 `启用成功！`；
    - `3`：确认 `您确认停用选中的用户吗？` / 成功 `停用成功！`；
    - `4`：确认 `您确定锁定选中的用户吗？` / 成功 `锁定成功！`；
    - `5`：确认 `您确定解锁选中的用户吗？` / 成功 `解锁成功！`。

---

## 四、系统用户列表主视图（`SystemUserView.vue`）

- [x] **查询栏（复用 `OaSearchBar`）**：
  - 对照旧前端 `UserGrid.vue:7-27`；
  - 用户名称：`v-model="query.loginName"`，支持回车查询；
  - 机构名/系统角色：`v-model="query.keyword"`，落实 `LI-057` 初值与重置均清空、落实 `LI-058` 原样透传查询参数；
  - 是否启用：`v-model="query.state"` 下拉（`null` 请选择... / `'1'` 已启用 / `'0'` 已停用）；
  - 点击“查询”重置 `pageNo = 1` 并请求；点击“重置”重置全部查询参数为初始值并重新加载。
- [x] **工具栏操作按钮（复用 `OaTable` 的 `toolbar-left` 插槽）**：
  - 对照旧前端 `UserGrid.vue:28-36`；
  - `添加`：打开 `UserEditDialog`，传入 `null` 代表新增；
  - `批量删除`、`批量启用`、`批量停用`、`批量锁定`、`批量解锁`、`批量重置密码`：在无选中行时置 `disabled`；
  - 批量删除：确认框提示 `您确认删除用户吗？` → 调 `deleteUserApi(ids.join(','))` → 成功提示 `删除成功！` → 刷新列表；
  - 其余 5 类批量操作：调用 `checkUserBatchOption` 前置校验，校验不通过弹出警告提示；通过则弹出确认框 → 调对应批量接口 → 提示对应成功文案（`type === 1` 时重置 `pageNo = 1`）→ 清空选中项并刷新列表。
- [x] **表格列与状态展示（复用 `OaTable`）**：
  - 对照旧前端 `UserGrid.vue:39-77,172-181`，落实 `LI-057` 使用 `el-table` 多选列 `@selection-change` 替代原生 checkbox；
  - 多选列：`type="selection"`；
  - 用户名称：`userName`；
  - 登录账号：`loginCode`；
  - 账号类型：`userType`（`1`→系统管理员、`2`→管理员、`3`→普通用户）；
  - 机构：`orgName`；
  - 锁定状态：`lockState`（`0`→未锁定、`1`→已锁定）；
  - 启用状态：`state`（`0`→已停用 危险标签 `el-tag type="danger"`、`1`→已启用）；
- [x] **行内 6 组操作按钮**：
  - 对照旧前端 `UserGrid.vue:67-76,403-457` 与 `Index.vue:89-99`；
  - 1. `编辑`：打开 `UserEditDialog` 并传入当前行数据；
  - 2. `停用`（`row.state == 1` 显示，确认 `您确定停用【${row.userName}】用户吗？` → `disableUserApi` → 提示 `已停用！`）/ `启用`（`row.state == 0` 显示，确认 `您确定启用【${row.userName}】用户吗？` → `enableUserApi` → 提示 `已启用！`）；
  - 3. `解锁`（`row.lockState == 1` 显示，确认 `您确定解锁【${row.userName}】用户吗？` → `unlockUserApi` → 提示 `已解锁！`）/ `锁定`（`row.lockState == 0` 显示，确认 `您确定锁定【${row.userName}】用户吗？` → `lockUserApi` → 提示 `已锁定！`）；
  - 4. `删除`：确认 `您确认删除【${row.userName}】用户吗？` → `deleteUserApi(row.userId)` → 提示 `删除成功！` → 刷新；
  - 5. `配置权限`：`router.push({ path: '/system/authmanage' })`（对齐 `Index.vue:96-98` 与 `LI-056`，移除未引用的 `UserRoleEdit.vue` 死组件）；
  - 6. `重置密码`：确认 `您确定将用户【${row.userName}】密码重置为初始密码 000000 吗？` → `resetPwdApi(row.userId)` → 提示 `密码重置成功！` → 刷新。

---

## 五、用户新增/编辑与员工选择双页签弹窗（`UserEditDialog.vue`）

- [x] **双页签弹窗结构（复用 `OaDialog`）**：
  - 标题 `用户编辑`，对话框宽度 `780px`；
  - 页签 0 `信息编辑` 与 页签 1 `企业员工`。
- [x] **页签 0 `信息编辑` 表单与字段校验**：
  - 对照旧前端 `UserEdit.vue:8-35,50-80,179-225`；
  - 选择员工（必填）：只读输入框 `form.userName`，右侧“选择员工”按钮，点击切换到页签 1；
  - 登录账号（必填）：输入框 `form.loginCode`，占位符 `设置登录账号,初始密码默认【000000】`；
  - 账号类型（必选）：下拉框 `form.userType`，选项包含 `1` 系统管理员、`2` 管理员、`3` 普通用户（新增默认 `3`）；
  - 提交校验：员工必选（`userName` 非空且 `staffId` 有效，为空提示 `请选择员工！` 或 `员工必选`）、登录账号非空（为空提示 `登录账号不能为空`）；
  - 保存提交：编辑态（`form.userId` 存在）调 `updateUserApi` 成功提示 `修改成功！`；新增态调 `addUserApi` 成功提示 `添加成功！`；保存成功后派发 `saved` 事件并关闭弹窗；
  - 关闭弹窗时重置表单与页签索引至 `0`。
- [x] **页签 1 `企业员工` 员工查询与选择**：
  - 对照旧前端 `UserEdit.vue:36-38` 与 `StaffSelector.vue:1-270`；
  - 顶部员工名称输入框（支持回车与“搜索”按钮查询）；
  - 分页表格调用 `pageStaffApi`，默认参数 `{ pageNo: 1, pageSize: 10, entId: '', staffName: '', state: 1, deleteMark: 0, valid: 0 }`；
  - 展示列：员工姓名 `staffName`、岗位 `stationName`、移动电话 `mobile`、机构 `orgName`；
  - 点击员工行（`@row-click`）：回填选中行的 `staffId` 与 `staffName` 到表单，自动切回页签 0。

---

## 六、路由注册与迁移台账更新

- [x] **路由注册（`src/app/router.ts`）**：
  - 在 `AppShell` 子路由中注册 `/system/user`：
    ```ts
    {
      path: 'system/user',
      name: 'SystemUser',
      component: () => import('@/modules/system/user/views/SystemUserView.vue'),
      meta: { title: '系统用户' }
    }
    ```
- [x] **迁移台账更新（`docs/migration-ledger.md`）**：
  - 将第 339 行 `/system/user` 状态由 `开发中` 更新为 `待验收`。

---

## 七、机器门禁与测试验证

- [x] **单元测试覆盖**：
  - `tests/unit/modules/system/user-batch-check.spec.ts`：覆盖判空、类型 1~5 各分支状态校验、文案元数据映射；
  - `tests/unit/modules/system/system-user-view.spec.ts`：覆盖页面渲染、查询/重置、单行操作（编辑、启用/停用、锁定/解锁、删除、重置密码、权限跳转）、批量操作与校验拦截、双页签弹窗交互与员工回填。
- [x] **D18 机器门禁检验**：
  - 无页面直调 axios / `@/core/http`；
  - 单文件 ≤ 400 行；
  - 颜色/变量严格走设计令牌，零十六进制色值；
  - 零 `eslint-disable` / `@ts-ignore` / `@ts-expect-error`；
  - `pnpm verify` 退出码为 `0`。
