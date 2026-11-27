# 任务核对表 T-0015：阶段 3 第二层第 2 卡 —— 系统角色与权限矩阵管理（8 路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0015` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第二层（系统管理与流程配置管理，`D24`） |
| **任务分支** | `feat/T-0015-system-role-auth` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0015` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表只勾选本次已对照旧前端与后端源码 `文件:行` 核实并已实现的条目。旧前端行号均基于上述基准 commit。

---

## 二、接口契约（旧源码逐条对照，`src/api/system/roleAuth.ts`）

- [x] **角色分页 `pageRoleApi`**：`GET /sm/role/page`，参数 `{ pageNo, pageSize, entId:'', roleName, state:'' }`；旧对照 `src/store/modules/system/role/index.js:16-21`、`src/views/system/role/RoleGrid.vue:94-100`。
- [x] **角色新增/修改 `addRoleApi` / `updateRoleApi`**：`POST /sm/role/add`、`POST /sm/role/update`，请求体 `{ roleId, roleName, roleDesc, sort, state }`；旧对照 `store/modules/system/role/index.js:31-42`（任务卡 §4.1.1；不回灌行全字段，见审查汇报差异项 7）。
- [x] **角色删除/启用/停用（单行）**：`GET /sm/role/delete|enableRole|disableRole`，参数 `{ roleId }`；旧对照 `store/modules/system/role/index.js:45-57`。
- [x] **角色批量操作**：`POST /sm/role/deleteBatch|enableRoleBatch|disableRoleBatch`，请求体为 roleId JSON 数组；旧对照 `src/views/system/role/RoleGrid.vue:298,304,310`。
- [x] **角色菜单树 `listRoleMenuApi`**：`GET /sm/role/listRoleMenu`，参数 `{ roleId }`；旧对照 `store/modules/system/rolemenu/index.js:15-20`。节点字段 `menuId/menuName/menuType/menuIcon/subMenus[]/checked`（旧 `role_menu/AuthTree.vue:25-38` formtTreeData）。
- [x] **保存角色菜单 `saveRoleMenuApi`**：`POST /sm/role/saveRoleMenu`，请求体 `{ roleId, menuIds }`（逗号拼接）；旧对照 `role_menu/AuthTree.vue:183-193`。
- [x] **清空角色菜单 `clearRelaMenuApi`**：`GET /sm/role/clearRelaMenu`，参数 `{ roleId }`；旧对照 `store/modules/system/rolemenu/index.js:35-39`。
- [x] **用户及关联角色分页 `listAllUserRoleApi`**：`GET /sm/user/listAllUserRole`，参数 `{ pageNo, pageSize, userName, orgId, haveRole }`；旧对照 `src/views/system/role_user/Index.vue:302-305`（查询字段见 `:8-37`；旧代码 param 初值为 `{}` 依赖服务端默认分页，新实现显式 `pageNo:1,pageSize:10`，行为等价）。
- [x] **保存用户角色分配 `saveUserRoleApi`**：`POST /sm/user/saveUserRole`，请求体 `{ roleIds, userIds }`（均逗号拼接）；旧对照 `role_user/Index.vue:370-393`。
- [x] **清空用户关联角色 `clearRelaRoleApi`**：`GET /sm/user/clearRelaRole`，参数 `{ userId }`；旧对照 `role_user/Index.vue:340-348`。
- [x] **机构下拉 `listOrgApi`**：`GET /sm/org/listOrg`，参数 `{ entId: 1, deleteMark: 0 }`；旧对照 `role_user/Index.vue:321-329`。
- [x] **权限管理用户分页 `pageAuthUserApi`**：`GET /sm/user/page`，参数 `{ pageNo, pageSize, entId:'', loginName, hasAuth, state:1, deleteMark:0 }`；旧对照 `src/views/system/auth_manage/UserGrid.vue:88-96`。
- [x] **复制用户菜单权限 `copyUserMenuApi`**：`POST /sm/user/copyUserMenu`，请求体 `{ fromUserId, toUserId }`；旧对照 `src/views/system/auth_manage/Index.vue:63-67`。
- [x] **用户菜单树 `listUserMenuApi`**：`GET /sm/user/listUserMenu`，参数 `{ userId }`；旧对照 `store/modules/system/authmanage/index.js:15-20`。
- [x] **保存用户菜单 `saveUserMenuApi`**：`POST /sm/user/saveUserMenu`，请求体 `{ userId, menuIds }`；旧对照 `auth_manage/AuthTree.vue:188-198`。
- [x] **清空用户菜单 `clearUserMenuApi`**：`GET /sm/user/clearUserMenu`，参数 `{ userId }`；旧对照 `auth_manage/AuthTree.vue:178-186`。
- [x] **角色流程树 `listRoleWfApi`**：`GET /sm/auth/listRoleWf`，参数 `{ roleId }`；旧对照 `store/modules/system/roleauth/index.js:15-20`。节点字段 `id/code/name/parentId/icon/sort/checked/childrens`（分类 id=wfCateId、流程 id=wfId；旧 `role_auth/AuthTree.vue:70-83`）。
- [x] **保存角色流程权限 `saveRoleWfApi`**：`POST /sm/auth/saveRoleWf`，请求体 `{ roleId, wfIds }`（**仅叶子流程 id**，修正旧实现含分类 id 的问题，见汇报差异项 3）；旧对照 `role_auth/AuthTree.vue:359-387`。
- [x] **清空角色流程权限 `clearRoleWfApi`**：`GET /sm/auth/clearRoleWf`，参数 `{ roleId }`；旧对照 `store/modules/system/roleauth/index.js:28-32`。
- [x] **角色流程机构范围查询 `pageRoleMenuOrgApi`**：`GET /sm/role/pageRoleMenuOrg`，参数 `{ roleId, wfId }`，响应为全量机构数组（含 `isCheck`）；旧对照 `role_auth/AuthTree.vue:335-351`。
- [x] **保存机构范围 `saveRoleWfOrgApi`**：`POST /sm/auth/saveRoleWfOrg`，请求体 `{ orgIds, roleId, wfId }`；旧对照 `role_auth/AuthTree.vue:232-255`（orgIds 去掉旧实现尾逗号，行为等价）。
- [x] **用户流程树 `listUserWfApi`**：`GET /sm/auth/listUserWf`，参数 `{ userId, wfAuthType }`；旧对照 `store/modules/system/userauth/index.js:15-20`。
- [x] **保存用户流程权限 `saveUserWfApi`**：`POST /sm/auth/saveUserWf`，请求体 `{ userId, wfIds, wfAuthType }`；旧对照 `user_auth/AuthTree.vue:191-196`。
- [x] **清空用户流程权限 `clearUserWfApi`（LI-072）**：`GET /sm/auth/clearUserWf`，参数 `{ userId, wfAuthType }`；旧对照 `store/modules/system/userauth/index.js:28-32`（旧两页误调 `clearRoleWf`，见 `user_auth/AuthTree.vue:183`、`user_search_auth/AuthTree.vue:184`）。
- [x] **类型与初始查询参数收敛**：`src/modules/system/role-auth/types.ts` 按 6 个旧页面副本的 paramData 分别定义初始查询（`role/RoleGrid.vue:94-100`、`role_menu/RoleGrid.vue:64-70`、`role_auth/RoleGrid.vue:78-85`、`role_user/Index.vue:156-161`、`auth_manage/UserGrid.vue:88-96`、`user_auth/RoleGrid.vue:73-80`、`auth_manage/PageUserModal.vue:150-157`）。

---

## 三、纯函数（`src/modules/system/role-auth/composables/roleAuthPure.ts`）

- [x] **`validateRoleForm`**：roleName 必填（`角色名称不能为空`）、sort 必填且 `>= 0`（`请输入大于等于0的数字`）；对照旧 `role/RoleEdit.vue:150-158` 的 `required|is_positive` 规则语义。
- [x] **`buildRolePayload`**：提交前 `state` 转 `0/1`、`sort` 转数字；新增态不回传空 `roleId`。
- [x] **`formatMenuTree` / `collectMenuDefaultCheckedKeys`**：`children←subMenus`、`checked` 归一布尔；默认勾选收集。
- [x] **`collectMenuAuthIds`（LI-073）**：保存 id = 全选 + 半选（祖先）节点，去重。
- [x] **`formatFlowTree` / `collectFlowDefaultCheckedKeys` / `collectFlowLeafIds`**：`children←childrens`；保存仅取叶子流程 id。
- [x] **`dedupeByIds` / `dedupeIds`（LI-074）**：角色用户全选按 userId 去重。
- [x] **`sliceOrgPage` / `getTotalPages`（LI-074）**：机构范围前端分页，currPage 初值 1、越界钳位。
- [x] **`checkRoleBatchOption` / `ROLE_BATCH_OPTION_META`**：空选与状态拦截、确认/成功文案；对照旧 `util.js:594-627` 与 `role/RoleGrid.vue:295-314`。
- [x] **`joinIds` / `buildRoleNamesText` / `formatUserTypeText` / `isOrgPageAllChecked`**：逗号拼接（去空）、角色配置情况列文本（旧 `role_user/Index.vue:307-315`）、账号类型文案（旧 `auth_manage/UserGrid.vue:43-47`）、机构全选判断。

---

## 四、可复用组件（`src/modules/system/role-auth/components/`）

- [x] **`RoleSelectGrid.vue`**（供 rolemenu/roleauth 复用）：角色名称搜索、分页（含页码跳转）、单行点击选中、装饰性勾选列；`onlyEnabled` 切换 rolemenu（`state:''`，旧 `role_menu/RoleGrid.vue:64-70`）与 roleauth（`state:1,deleteMark:0`，旧 `role_auth/RoleGrid.vue:78-85`）两套查询参数；列：勾选/角色名称/状态（0 已停用/1 已启用，旧 `role_menu/RoleGrid.vue:32-35`）。
- [x] **`UserSelectGrid.vue`**（供 authmanage/userauth/usersearchauth 复用）：姓名搜索、分页（含跳转）、单行点击选中；multi 模式（authmanage）支持多选目标用户与「考照赋权」按钮（旧 `auth_manage/UserGrid.vue:11,254-256`）、是否赋权下拉（旧 `:15-21`）；single 模式（userauth/usersearchauth）列为勾选(装饰)/用户名称/登录账号/账号类型/机构/锁定状态/启用状态（旧 `user_auth/RoleGrid.vue:132-140`）；sourcePickerMode 为权限复制源用户选择（`hasAuth:1,pageSize:5`，旧 `PageUserModal.vue:150-157`）。
- [x] **`MenuAuthTreePanel.vue`**（供 rolemenu/authmanage 复用）：el-tree `show-checkbox` + `node-key="menuId"` 父子联动；保存/清除权限/全部展开/全部折叠/刷新；搜索高亮；标题 `系统菜单` / `系统菜单【未选择角色】` / `系统菜单【未选择用户】`（LI-073 文案统一，修正旧 `auth_manage/AuthTree.vue:209` 的「未选择角色」笔误）；保存 menuIds 含全选+半选（LI-073，修正旧 `updatePrentTreeData` 遮蔽 bug，旧 `:49-63`）。
- [x] **`FlowAuthTreePanel.vue`**（供 roleauth/userauth/usersearchauth 复用）：el-tree `node-key="id"`；保存/清除权限/展开/折叠/刷新；搜索过滤；保存仅叶子 wfIds；role 模式点击/勾选已授权叶子流程打开机构弹窗（旧 `role_auth/AuthTree.vue:425-431`）；user 模式清空调 `clearUserWfApi`（LI-072）。全部展开/折叠经 el-tree 内部 store 节点集合实现（el-tree 无 expandAll/collapseAll 公开方法）。
- [x] **`RoleWfOrgDialog.vue`**：多选机构、全选/取消全选、前端分页 **currPage 初值 1**（LI-074，修正旧 `role_auth/AuthTree.vue:189,355-357` 的 `slice(-10,0)` 空白）、保存 `saveRoleWfOrgApi`、未选机构拦截且不关闭弹窗（修正旧 `:232-237` 校验失败仍关闭）。
- [x] **`RoleEditDialog.vue`**：roleName/roleDesc/sort/state 表单与校验，新增/修改提交。
- [x] **`RoleAssignDialog.vue`**（角色用户配置角色弹窗；D18 400 行硬门禁下的抽取件，偏离任务卡文件清单，汇报中列明）：角色独立分页 + 页码跳转绑**角色页** pages（LI-074，修正旧 `role_user/Index.vue:125,255-257` 误绑 `userRolePage.pages`）、角色多选、批量用户 IDs 提交。

---

## 五、视图（`src/modules/system/role-auth/views/`）

- [x] **`SystemRoleView.vue`（`/system/role`）**：查询（角色名称，旧 `role/RoleGrid.vue:20-23`）；列 多选/角色名称/角色描述/排序/状态/操作（旧 `:158-165`）；工具栏 添加/刷新/批量删除/批量启用/批量停用（旧 `:10-14`）；行内 编辑/停用(state==1)/启用(state==0)/删除（旧 `:50-55`）；批量校验与文案（旧 `:295-314`）；单行确认 `您确认删除角色【X】吗？`/`您确定启用【X】角色吗？`/`您确定停用【X】角色吗？`（旧 `Role.vue:57,72-73`）；删除后重置查询回第 1 页、启停/保存后保留当前页（旧 `Role.vue:60,77,82,103,113` 的 reload/curPageReload 语义）。
- [x] **`RoleMenuAuthView.vue`（`/system/rolemenu`）**：左 RoleSelectGrid + 右 MenuAuthTreePanel(role)；选中角色联动加载菜单树（旧 `role_menu/Index.vue:6-11,40-42`）。
- [x] **`RoleUserConfigView.vue`（`/system/roleuser`）**：查询 是否配置角色/所属部门/用户名称（旧 `role_user/Index.vue:8-37`）；全选/取消 + 按 userId 去重（LI-074，旧 `:476-494`）；列 多选/登录账号/用户名称/机构/岗位/角色配置情况/操作（旧 `:213-222`）；单行配置角色/清除角色 + 批量配置角色；弹窗角色分页与跳转（LI-074）；清空确认后 `clearRelaRoleApi`（旧 `:340-348` 无确认框，新实现按新仓破坏性操作惯例补确认，属 UX 一致性补充）。
- [x] **`UserMenuAuthView.vue`（`/system/authmanage`）**：左 UserSelectGrid(multi + 赋权筛选 + 考照赋权) + 右 MenuAuthTreePanel(user)；复制权限：目标用户多选 → 源用户弹窗单选 → `copyUserMenuApi({fromUserId,toUserId})` → `考照赋权成功`（旧 `auth_manage/Index.vue:53-76`、`UserGrid.vue:11,254-256`、`PageUserModal.vue`）；保存/清空用户菜单；未选用户标题统一 `系统菜单【未选择用户】`（LI-073）。
- [x] **`RoleFlowAuthView.vue`（`/system/roleauth`）**：左 RoleSelectGrid(onlyEnabled) + 右 FlowAuthTreePanel(role)；保存叶子 wfIds、空选确认清空；叶子流程机构范围弹窗。
- [x] **`UserFlowAuthView.vue`（`/system/userauth`）**：左 UserSelectGrid(single) + 右 FlowAuthTreePanel(user, wfAuthType=1)；保存 `saveUserWfApi`、清空 `clearUserWfApi`（LI-072，旧误调 `clearRoleWf`：`user_auth/AuthTree.vue:183`）。
- [x] **`UserSearchAuthView.vue`（`/system/usersearchauth`）**：同 UserFlowAuthView，wfAuthType=2（旧误调点 `user_search_auth/AuthTree.vue:184`）。

---

## 六、路由注册与并发隔离

- [x] **`src/modules/system/role-auth/routes.ts`**：导出 `systemRoleAuthRoutes`（8 条，路径/名称/标题对照旧 `src/router/system/index.js:64-197`）。
- [x] **`src/app/router.ts`**：仅新增 1 行 import 与 1 行 `...systemRoleAuthRoutes`（展开于 AppShell children 内兜底路由之前）。
- [x] **`/system/RoleAuthOrg` 重定向**：`redirect: '/system/roleauth'`（LI-074；旧 `AuthOrg.vue` 为 16 行测试桩，不建页面组件）。
- [x] **并发零冲突**：未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/api/index.ts`、`src/core/`、`src/components/`、`src/flow/`、`src/styles/` 及其他模块目录（`git status` 实测：仅 `src/app/router.ts`(+3 行)、自动生成的 `src/components.d.ts`(+2 行 Element Plus 声明) 及本卡新增文件）。

---

## 七、机器门禁与测试验证

- [x] **`tests/unit/modules/system/role-auth-pure.spec.ts`**（33 项全过）：角色校验、菜单/流程树格式化与默认勾选、全选+半选收集（LI-073）、叶子收集、去重（LI-074）、机构分页切分（currPage=1）、批量校验全分支。
- [x] **`tests/unit/modules/system/role-auth-views.spec.ts`**（27 项全过）：角色增删改启停用与批量；角色菜单/用户菜单配置（含权限复制与 LI-073）；角色用户分配（含 LI-074 全选去重与弹窗独立分页）；角色流程权限与机构弹窗（currPage=1、回显、空选拦截）；用户流程发起/查询权限保存与 `clearUserWf` 清空（LI-072，含「严禁调 clearRoleWf」断言）。
- [x] **D18 门禁实跑**：`pnpm typecheck` / `pnpm lint` / `pnpm format:check` / `pnpm check:colors` / `pnpm test:unit` / `pnpm build` / `pnpm verify` 退出码全部为 0；无页面直调 axios、单文件 ≤ 400 行、零硬编码色值、零 eslint-disable。全仓单测 433 项通过（48 个文件）。

---

## 八、本次迁移的旧代码疑似问题候选（只登记不擅改，供 Owner 裁定）

1. `role_user/Index.vue:534` `changeCurrPageRole` 清错变量（清 `toPage` 而非 `roleToPage`）。
2. `role_user/Index.vue` param 初值为 `{}`，首屏依赖服务端默认分页参数。
3. `auth_manage/PageUserModal.vue:26,174-205` 按 `staffId` 维护选中但 `/sm/user/page` 行无该字段，单选实际失效。
4. `role_auth/AuthTree.vue:427` 分类节点被勾选也会打开机构弹窗（wfId 实为 wfCateId）。
5. `role_auth/AuthTree.vue:232-237` 机构弹窗校验失败未阻止关闭；`:250-255` 保存成功后弹窗不关闭。
6. `role_auth/AuthTree.vue:43-44` b-pagination 缺 `:per-page`（默认 20）与切片 pageSize=10 不一致。
7. `user_auth/RoleGrid.vue:170-173`（及 user_search_auth 同）搜索不重置 `pageNo`；`:196` 双击事件名拼写 `rowdblClicked`。
8. 各页 `formtTreeData` 对所有节点强制 `halfcheck=true`，未勾选复选框也呈半选灰态。
9. 旧 `Role.vue:105` 修改失败提示文案误为「添加失败！」；`RoleEdit.vue:63-69` sort 规则提示文案错位。
10. `store/modules/system/role/index.js:24-28` `getRole` 为死代码（引用未定义变量且后端无 `/sm/role/get` 路径）。
