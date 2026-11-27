# 任务核对表 T-0014：阶段 3 第二层第 1 卡 —— 系统字典、菜单与机构部门管理（5 路由）

> **勾选状态**：全部条目已实现并核对通过（开发完成，提交独立审查）。
> 验证依据：worktree 内实跑 `pnpm verify`（typecheck / lint / format:check / check:colors / test:unit / build）退出码 0；
> 随卡单测 `dict-menu-org-pure.spec.ts` 45 例、`dict-menu-org-views.spec.ts` 28 例全部通过。

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0014` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第二层（系统管理与流程配置管理，`D24`） |
| **任务分支** | `feat/T-0014-system-dict-menu-org` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0014` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **后端只读对照** | `D:\hf-project\oa\backend\...\sys\controller\` 下 `SysDictController.java`、`CustomDictController.java`、`SysMenuController.java`、`SysOrgController.java` |

说明：核对表只勾选本次已对照旧前端与后端源码 `文件:行` 核实并已实现的条目；旧前端行号均基于上述基准 commit。`docs/migration-ledger.md` 与 `docs/legacy-issues.md` 按任务卡 §3.3 并发免冲突约定**不在本卡修改**（主控发卡时已统一登记）。

---

## 二、接口契约（旧源码逐条对照）

### 2.1 系统字典与自定义字典（`src/api/sys/dict.ts` 扩展）

- [x] **系统字典 KEY 分页 `pageSmDictKeyApi`**：`GET /sm/dict/pageDictKey`，参数 `{ pageNo, pageSize, keyName, state:'' }`；旧对照 `src/store/modules/system/dict/index.js:32-37`、`src/views/system/dict/sm/key/DictKeyGrid.vue:75-80`；后端 `SysDictController.java:78-111`。
- [x] **系统字典 KEY 新增/修改 `addSmDictKeyApi` / `updateSmDictKeyApi`**：`POST /sm/dict/addDictKey`、`POST /sm/dict/updateDictKey`，请求体 `{ keyId, keyName, keyCode, keyType, sort, state }`；旧对照 `store/modules/system/dict/index.js:49-60`；后端 `SysDictController.java:127-201`。
- [x] **系统字典 KEY 删除 `deleteSmDictKeyApi`**：`GET /sm/dict/deleteDictKey`，参数 `{ keyId }`；旧对照 `store/modules/system/dict/index.js:63-65`。
- [x] **系统字典值分页 `pageSmDictValApi`**：`GET /sm/dict/pageDictVal`，参数 `{ pageNo, pageSize, keyId, valueName, state:'' }`；旧对照 `store/modules/system/dict/index.js:69-74`、`src/views/system/dict/sm/value/DictValGrid.vue:58-64`；后端 `SysDictController.java:209-363`。
- [x] **系统字典值新增/修改 `addSmDictValApi` / `updateSmDictValApi`**：`POST /sm/dict/addDictVal`、`POST /sm/dict/updateDictVal`，请求体 `{ valueId, keyId, keyValue, valueName, valueDesc, sort, state }`；旧对照 `store/modules/system/dict/index.js:94-101`。
- [x] **系统字典值删除 `deleteSmDictValApi`**：`GET /sm/dict/deleteDictVal`，参数 `{ valueId }`；旧对照 `store/modules/system/dict/index.js:104-106`。
- [x] **自定义字典 KEY 四分页增改删 `pageUserDictKeyApi` / `addUserDictKeyApi` / `updateUserDictKeyApi` / `deleteUserDictKeyApi`**：`/custom/dict/pageDictKey|addDictKey|updateDictKey|deleteDictKey`，契约同系统字典 KEY；旧对照 `store/modules/system/dict/index.js:119-148`、`src/views/system/dict/user/key/DictKeyGrid.vue:74-79`；后端 `CustomDictController.java:75-216`。
- [x] **自定义字典值增改删分页 `pageUserDictValApi` / `addUserDictValApi` / `updateUserDictValApi` / `deleteUserDictValApi`**：`/custom/dict/*`，契约同系统字典值；旧对照 `store/modules/system/dict/index.js:152-189`、`src/views/system/dict/user/value/DictValGrid.vue:66-72`；后端 `CustomDictController.java:250-396`。
- [x] **自定义字典值批量删除 `deleteUserDictValBatchApi`**：`POST /custom/dict/deleteDictValBatch`，请求体为 `valueId` JSON 数组；旧对照 `src/views/system/dict/user/value/DictValGrid.vue:285-320`（`data.url` 与 `util.checkBatchOption` 取 `idName:'valueId'`）、`src/store/actions.js:26-30`（`httpCall.post(data.url, data.ids)`）；后端 `CustomDictController.java:404-415`（`@RequestBody List<Long> valueIds`）。
- [x] **差异记录**：旧 `DictValEdit.vue` 的 `formData` 另含 `dataType:1`、`dataValue:''`（UI 已注释但仍随表单提交），任务卡 §4.1 契约为 `{ valueId, keyId, keyValue, valueName, valueDesc, sort, state }`，按任务卡执行，差异如实记录。

### 2.2 系统菜单（`src/api/sys/menu.ts` 新建）

- [x] **菜单列表树 `listSmMenuApi`**：`GET /sm/menu/list`（返回 `SmMenu[]`，子节点在 `subMenus`）；旧对照 `src/store/modules/system/menu/index.js:16-21`；后端 `SysMenuController.java:74-77`。
- [x] **菜单详情 `getSmMenuApi`**：`GET /sm/menu/info`，参数 `{ menuId }`；后端 `SysMenuController.java:82-85`（`@GetMapping`）。差异记录：旧 store `menu/index.js:24-30` 写为 `POST /sm/menu/info`，与后端 `@GetMapping` 不一致且旧页面从未调用，按任务卡与后端取 GET。
- [x] **菜单新增/修改 `addSmMenuApi` / `updateSmMenuApi`**：`POST /sm/menu/add`、`POST /sm/menu/update`，请求体 `SmMenuPayload`（`menuId, menuCode, menuName, menuIcon, menuType, menuUrl, menuDesc, upperMenuId, perms, sort, isLeaf, state`）；旧对照 `store/modules/system/menu/index.js:33-40`、`src/views/system/menu/MenuEdit.vue:101-166`（formData 全字段）；后端 `SysMenuController.java:91-114`。
- [x] **菜单删除 `deleteSmMenuApi`**：`GET /sm/menu/delete`，参数 `{ menuId }`；旧对照 `store/modules/system/menu/index.js:43-45`；后端 `SysMenuController.java:120-135`。

### 2.3 机构部门（`src/api/sys/org.ts` 扩展）

- [x] **机构树 `getOrgTreeApi`（既有）**：`GET /sm/org/tree`，参数 `{ state, excludeVirtual, entId }`；旧对照 `src/views/system/org/OrgTree.vue:165-172`（`state: orgState` + `excludeVirtual: true`）；后端 `SysOrgController.java:128-138`。
- [x] **机构详情 `getOrgInfoApi`（既有）**：`GET /sm/org/info`，参数 `{ orgId }`；旧对照 `src/views/system/org/OrgInfo.vue:205-208`；后端 `SysOrgController.java:151-154`。
- [x] **下级机构分页 `pageOrgApi`（新增）**：`GET /sm/org/page`，参数 `{ pageNo, pageSize, upOrgId, deleteMark:0, orgName:'', orgType, state:'1' }`；`upOrgId` 规则：`selectedOrg.orgType == 1` 时传 `''`，否则传 `selectedOrg.orgId`（旧 `src/views/system/org/OrgGrid.vue:243`）；旧对照 `store/modules/system/org/index.js:33-38`、`OrgGrid.vue:75-83`；后端 `SysOrgController.java:143-146`。
- [x] **机构新增/修改 `addOrgApi` / `updateOrgApi`（新增）**：`POST /sm/org/add`、`POST /sm/org/update`，请求体 `SmOrgPayload`（`orgId, upOrgId, shortName, fullName, orgType, orgDesc, orgMan, orgManName, orgLeader, orgLeaderName, sort, state, type`）；旧对照 `store/modules/system/org/index.js:49-56`、`src/views/system/org/OrgEdit.vue:106-168`；后端 `SysOrgController.java:160-209`。
- [x] **机构删除 `deleteOrgApi`（新增）**：`GET /sm/org/delete`，参数 `{ orgId }`；旧对照 `store/modules/system/org/index.js:59-61`；后端 `SysOrgController.java:247-276`。
- [x] **机构停用/启用路径说明**：旧 `OrgInfo.vue:326-335` 停用/启用经 `updateSmOrg`（`POST /sm/org/update`，`state` 置 0/1）实现，本卡沿用同一路径（任务卡 §4.1(3) 亦仅列 add/update/delete），不使用 `/sm/org/enableOrg|disableOrg`。

---

## 三、纯函数（composables）

### 3.1 字典（`src/modules/system/dict/composables/dictPure.ts`）

- [x] **`validateDictKeyForm`**：`keyName` 空→`字典名称不能为空`；`keyCode` 空→`字典编码不能为空`；`sort` 空→`无效的数字`；非有限数字或 `< 0`→`大于等于0的数字`；对照旧 `src/views/system/dict/sm/key/DictKeyEdit.vue:43-67` 的 `required|is_positive` 与 `ruleTexts`。
- [x] **`validateDictValForm`**：`keyValue`→`字典值不能为空`；`valueName`→`字典值名称不能为空`；sort 同上；对照旧 `sm/value/DictValEdit.vue:85-117`。
- [x] **`buildDictKeyPayload`**：`sort` 转数字、`state` 转 0/1（缺省 1）、`keyType` 缺省 1（旧 `sm/key/DictKeyEdit.vue:57-60` 与 `user/key/DictKeyEdit.vue:57-60` 默认值均为 1）。
- [x] **`buildDictValPayload`**：`keyId` 缺省回填当前选中 KEY（旧 `SmDict.vue:182-186`）、`state` 布尔转 0/1（旧 `sm/value/DictValEdit.vue:245`）、`sort` 转数字。
- [x] **`buildDictValBatchIds`**：选中行取 `valueId` 滤空（旧 `user/value/DictValGrid.vue:288-290` 经 `checkBatchOption({idName:'valueId'})`）。
- [x] **`shouldLoadDictVal`（LI-069）**：仅 `Number(keyId) > 0` 才允许加载右侧字典值；旧 `sm/value/DictValGrid.vue:154-159` 与 `user/value/DictValGrid.vue:168-175`（`immediate:true` 且 `if(this.keyId)`，`-1` 为真值）导致进页即发 `keyId=-1` 空查。

### 3.2 菜单（`src/modules/system/menu/composables/menuPure.ts`）

- [x] **`formatMenuTree`**：`subMenus` 归一为 `children`、`title=menuName`；挂载虚拟根 `{ id:'rootid', menuName:'系统菜单' }`，后端返回空数组时标题 `系统菜单【尚未配置】`；对照旧 `src/views/system/menu/MenuTree.vue:46-57,87-94,136`。
- [x] **`filterMenuTree`**：按菜单名称过滤，保留命中节点及其祖先链；对照旧 `MenuTree.vue:212-214`（`$refs.tree.searchNodes`）。
- [x] **`isRealMenuNode`**：`Boolean(node?.menuId)`；虚拟根点击置 `selectedMenu=null`（LI-070，旧 `MenuTree.vue:219-225` 已按 `menuId` 判定，保留该语义）。
- [x] **`validateMenuForm`**：`menuName`→`名称不能为空`；`menuCode`→`编码不能为空`；`menuType`→`类型不能为空`；`menuUrl`→`菜单URL不能为空`；`sort`→`无效的数字`/`大于等于0的数字`；对照旧 `MenuEdit.vue:101-166`。
- [x] **`stripMenuTreeProps`**：剥离 `children`、`subMenus`、`parent`（旧 `MenuTree.vue:177-184`）。
- [x] **`buildMenuPayload`**：`upperMenuId` 归算（`addType==='top'`→0；`<0`→`selectedMenu?.menuId ?? 0`，旧 `MenuTree.vue:232-234,255-257`）；`menuType==2` 且图标为空→`'icon-shield'`（旧 `MenuEdit.vue:312-319` 类型切换联动）；`state` 转 0/1（旧 `MenuEdit.vue:299`）、`sort` 转数字。
- [x] **LI-070 校验反馈**：弹窗各字段独立校验反馈（旧 `MenuEdit.vue:64,71-72` 将 `perms`/`menuDesc` 反馈误绑 `form.menuType.feedback`，且 `menuDesc` 输入 `id` 误写 `input_menuType`）。

### 3.3 机构（`src/modules/system/org/composables/orgPure.ts`）

- [x] **`getSubOrgTypes`**：企业 `1`→`[2,3]`、分部 `2`→`[3]`、其他→`[]`；对照旧 `src/views/system/org/Index.vue:76-84`。
- [x] **`isSameEnterprise`**：空值判 false，否则字符串相等比较（`selectedOrg.entId` vs `authStore.userInfo?.entId`）；LI-071 修复旧 `Index.vue:86-95` 未判空 `userInfo` 直接读 `.entId` 的崩溃隐患。
- [x] **`formatOrgTreeNodeLabel`**：`【企业】`/`【分部】`/`【部门】` 前缀（`node.orgTypeName` 非空时用 `【orgTypeName】`），名称取 `shortName || fullName`，`!node.state` 标记已停用；对照旧 `OrgTree.vue:330-366`（`##已停用`）。
- [x] **`resolveUpOrgId`（LI-071）**：`addType==='top'` 或 `selectedOrg?.orgType==1`→`upOrgId=0`（企业与机构分离）；否则 `upOrgId<0`→`selectedOrg?.orgId ?? 0`；修复旧 `OrgTree.vue:277-284`（第二个 `if` 未判空 `selectedOrg`，添加顶级必抛 `TypeError`）。
- [x] **`validateOrgForm`**：`fullName`→`全称不能为空`；`orgType`→`类型不能为空`；`sort`→`无效的数字`/`大于等于0的数字`；对照旧 `OrgEdit.vue:119-159`。
- [x] **`buildOrgPayload`**：`state` 转 0/1（旧 `OrgEdit.vue:324`）、`sort` 转数字。

---

## 四、组件与视图（`src/modules/system/`）

### 4.1 字典子模块（`src/modules/system/dict/`）

- [x] **`DictKeyPanel.vue`**：工具栏「添加」「刷新」+ 搜索框「字典名称」（回车/点击搜索）；列：勾选指示（装饰性禁用 checkbox，当前行勾选，旧 `sm/key/DictKeyGrid.vue:28-33,281-288`）/字典名称/字典编码/排序/操作（编辑/删除）；分页器；`showActions=false` 时隐藏添加与操作列（自定义字典非管理员）。
- [x] **LI-069 刷新按钮**：KEY 工具栏同时展示「添加」与「刷新」（旧 `sm/key/DictKeyGrid.vue:122` 默认 `toolbar` 漏写 `'refresh'` 致按钮隐藏）；点击「刷新」重置 `keyName=''`、页码归 1 重新加载（旧 `user/key/DictKeyGrid.vue:288-293` 行为，sm 版 `:275-279` 未重置，本卡统一）。
- [x] **`DictValPanel.vue`**：工具栏「添加」「刷新」（`selectedKeyId<=0` 禁用，旧 `sm/value/DictValGrid.vue:8-9`）+ 自定义字典可选「批量删除」（未勾选禁用）；列：[勾选（自定义字典多选，旧 `user/value/DictValGrid.vue:16-22,324-341`）]/字典值/字典值名称/状态徽标（1 有效 / 0 无效，旧 `:23-25`）/排序/操作；分页器。
- [x] **`DictKeyEditDialog.vue`**：字典名称/字典编码/排序表单与校验；默认排序系统字典 10、自定义字典 9（旧 `sm/key/DictKeyEdit.vue:62` vs `user/key/DictKeyEdit.vue:62`）。
- [x] **`DictValEditDialog.vue`**：字典值/字典值名称/字典值描述（选填）/排序（默认 10）/是否有效（el-switch 默认 true，提交转 1/0，旧 `sm/value/DictValEdit.vue:60-65,245`）。
- [x] **`SystemDictView.vue`（/system/smdict）与 `CustomDictView.vue`（/system/userdict）主从联动（LI-069）**：初始未选 KEY 不发 `pageDictVal`、右侧空态、右侧「添加/刷新/批量删除」禁用；点击 KEY 行高亮/勾选并置 `selectedKeyId`、右侧页码归 1 加载；KEY 重新加载或点「刷新」→`selectedKeyId=-1` 并清空右侧数据与勾选。
- [x] **保存与提示**：KEY/字典值 添加成功 `添加成功！`、修改成功 `修改成功！`；**修改失败统一 `修改失败！`（LI-069 修正旧 `SmDict.vue:116`、`UserDict.vue:116` 误写 `添加失败！`）**；添加失败 `添加失败！`。
- [x] **删除确认**：KEY `您确认删除字典【<keyName>】吗？`（旧 `SmDict.vue:90`）、字典值 `您确认删除字典值【<valueName>】吗？`（旧 `:165`）、批量删除 `您确认删除选中的信息吗？`（旧 `user/value/DictValGrid.vue:295`）；成功均 `删除成功！`。
- [x] **自定义字典权限差异**：KEY「添加」与操作列「编辑/删除」仅 `Boolean(authStore.userInfo?.isAdmin)` 显示（旧 `user/key/DictKeyGrid.vue:10,34,155-158,190-194`）；系统字典不按 isAdmin 隐藏（旧 `sm/key/DictKeyGrid.vue` 无 isAdmin 判断）。
- [x] **自定义字典批量删除闭环**：未勾选禁用 → 确认框 → `deleteUserDictValBatchApi(ids)` → 刷新并清空勾选（旧 `user/value/DictValGrid.vue:285-320`）。

### 4.2 菜单子模块（`src/modules/system/menu/`）

- [x] **`SystemMenuView.vue` 工具栏**：「添加顶级」「添加子级」（未选实际节点禁用）「编辑」（禁用联动）「删除」（禁用联动）「全部展开」「全部折叠」「刷新」；右侧搜索「菜单名称」回车/点击过滤高亮（旧 `MenuTree.vue:9-28`）。
- [x] **菜单树渲染（LI-070）**：虚拟根 `系统菜单`（空数组 `系统菜单【尚未配置】`）不显示状态圆点、点击虚拟根 `selectedMenu=null` 不可编辑/删除；真实节点状态圆点（`state==1` 有效 / `state==0` 无效）、图标（`menuType==2` 盾牌标识，否则 `menuIcon`）、菜单名称（旧 `MenuTree.vue:280-298`；旧 `:287` 判断 `node.id != 'rootId'` 与 `:90` 定义 `'rootid'` 大小写不一致，本卡以虚拟根无 `menuId` 判定根治）。
- [x] **`MenuEditDialog.vue`**：标题三态——`菜单编辑【顶级菜单】`（`upperMenuId=0`）/`菜单编辑【上级菜单：<name>】`（`upperMenuId=selectedMenu.menuId`）/`菜单编辑`（回填前剥离 `children/subMenus/parent`）；图标 el-select（`filterable allow-create default-first-option`，默认 `icon-puzzle`）；类型菜单 1/按钮 2（切 2 联动 `icon-shield`）；URL 默认 `#`；授权标识多行选填；描述选填；排序默认 10；是否有效开关默认 true。
- [x] **菜单增删改提示**：删除确认 `您确认删除菜单【<menuName>】吗？`（旧 `MenuTree.vue:164`）；**修改失败 `修改失败！`（LI-070 修正旧 `MenuTree.vue:247` 笔误）**；添加/修改成功 `添加成功！`/`修改成功！`。

### 4.3 机构子模块（`src/modules/system/org/`）

- [x] **`OrgTreePanel.vue`**：挂载 `getOrgTreeApi({ state: 1, excludeVirtual: true })`；工具栏「刷新」+ 右侧切换按钮（`orgState==1` 显示「显示停用机构」传 `state=''`；否则「隐藏停用机构」传 `state=1`，旧 `OrgTree.vue:15-16,198-206`）；节点 `【类型】名称` + `##已停用` 危险标记（旧 `:330-366`）。
- [x] **`SystemOrgView.vue` 左树右面板联动**：点击节点存 `selectedOrg`（深拷贝去 `children/subOrgs`，旧 `Index.vue:114-124`）；顶栏左侧「当前机构：**<fullName||shortName||未选择>**」按钮点击 `showinfo=true, switchType=Number(selectedOrg.orgType)`（旧 `:12-14,126-130`）；右侧「下属机构：」企业→「分部（2）」「部门（3)」、分部→「部门（3）」、否则「无」；按钮仅 `isSameEnterprise` 时可用（LI-071）。
- [x] **`OrgInfoTable.vue`（LI-071）**：`showinfo && Boolean(selectedOrg?.orgId)` 时渲染，`orgType` 为 1/2/3 均展示当前机构详情单行表格（旧 `Index.vue:29-31` 注释 `<ent-info>` 且仅 `switchType==2||3` 渲染，点企业节点右侧空白）；列：机构全称/简称/机构类型/负责人/分管领导/在职人数/状态/排序/操作（编辑、停用|启用，旧 `OrgInfo.vue:114-125,326-335`）；**未选机构显示空态且不发 `orgId=undefined` 请求**（LI-071，旧 `OrgInfo.vue:177-180,205`）。
- [x] **`OrgSubGrid.vue`**：`showinfo==false && switchType∈{2,3}` 时渲染；`pageOrgApi` 的 `upOrgId` 规则（企业传 `''` 否则传 `orgId`，旧 `OrgGrid.vue:243`）；工具栏「添加」「刷新」+ 未选机构全部禁用（旧 `isEnabled`，`OrgGrid.vue:171-178`）；列：机构全称/简称/机构类型/机构负责人/机构领导/在职人数/状态/排序/操作（编辑/删除）；删除确认 `您确认删除<类型名>【<name>】吗？`（旧 `:305`）。
- [x] **`OrgEditDialog.vue`**：双页签「信息编辑」「选择员工」；全称必填、简称选填、类型（固定 `orgType>0` 禁用下拉，旧 `OrgEdit.vue:28`）、负责人（只读+选择/取消，旧 `:33-42`）、分管领导（只读+选择/取消，旧 `:44-53`）、描述、公司类别单选 4 项（旧 `:198-203`）、排序默认 10；Tab2 内嵌员工搜索分页表（`pageStaffApi`），行点击回填 `orgMan/orgManName` 或 `orgLeader/orgLeaderName`（旧 `:90-92,335-345`）。
- [x] **调试日志清理（LI-071）**：全链路零 `console.log`（旧 `Index.vue:89-94` 残留 4 行）。

---

## 五、路由注册与并发隔离

- [x] **`src/modules/system/dict/routes.ts`**：统一导出 `systemDictMenuOrgRoutes` 5 条路由——`/system`（`SystemRoot`，重定向 `/system/smdict`，标题 系统管理）、`/system/smdict`（`SystemSmDict`，系统字典）、`/system/userdict`（`SystemUserDict`，自定义字典）、`/system/menu`（`SystemMenu`，系统菜单）、`/system/org`（`SystemOrg`，机构部门）；路径/标题对齐旧 `src/router/system/index.js:25-58,127-134`。
- [x] **`src/app/router.ts`**：仅新增 1 行 `import` 与 1 行 `...systemDictMenuOrgRoutes` 展开（挂载 `AppShell` 子路由），零其他改动。
- [x] **未修改文件确认**：`docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/core/`、`src/components/`、`src/flow/`、`src/styles/` 及其他任务模块目录零改动。

---

## 六、机器门禁与验证

- [x] `pnpm typecheck` 退出码 0
- [x] `pnpm lint` 退出码 0（无 eslint-disable、无规则/排除清单改动）
- [x] `pnpm format:check` 退出码 0
- [x] `pnpm check:colors` 退出码 0（零硬编码色值，样式走 `var(--oa-*)` / Element Plus）
- [x] `pnpm test:unit` 退出码 0（含 `dict-menu-org-pure.spec.ts` 与 `dict-menu-org-views.spec.ts`）
- [x] `pnpm build` 退出码 0
- [x] `pnpm verify` 退出码 0
- [x] 单文件有效行数 ≤ 400（跳过空行与注释）
- [x] 主工作区 `D:\hf-project\oa\oa-web` 全程零改动；只读参考仓库零写入
