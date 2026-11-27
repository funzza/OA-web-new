# 任务核对表 T-0028：阶段 3 第三层第 9 卡 —— 证件办理与证照管理（/licence/* 5 条 + /licencemanage/* 11 条，共 16 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0028` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0028-licence-manage` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0028`（自 `main@4f8d207b35e71aa186f2bdf4c112858c99c5c66c` 创建，全程未变基） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核无误，与任务卡一致） |
| **新前端模块目录** | `src/modules/licence/`（`types.ts`、`routes.ts`、`composables/` 7 个文件、`components/` 8 个弹窗/面板、`views/` 12 个视图） |
| **新前端接口文件** | `src/api/licence/index.ts` + `src/api/licence/types.ts`（本卡独占；**未修改** `src/api/index.ts` 及其他 API 文件） |
| **后端对照（只读）** | `LicenceInfoController.java`、`LicenceCateController.java`、`LicenceBackWarnController.java`、`LicenceCostController.java`（接口契约零改动） |
| **本表编写与勾选方式** | 先只读通读旧前端 11 个页面 + 路由 + store + 后端 4 个 Controller 整理行为基线，再按新实现逐项读取代码与旧源码比对勾选，条目后附新代码 `文件:行` 依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§十六 差异说明」记录（口径见 `docs/decisions.md` D22）。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/licence/routes.ts` 导出 16 条路由**：`/licence/*` 5 条 + `/licencemanage/*` 11 条集中定义，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/licence/routes.ts:16-118`（16 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行展开；新实现依据：`src/app/router.ts:25`（`import { licenceRoutes } from '@/modules/licence/routes'`）、`src/app/router.ts:203-204`（注释 + `...licenceRoutes`，展开于 `...crmHrRoutes` 之后、兜底路由之前）；`git diff --stat` 实测该文件仅 `3 insertions`。
- [x] **路由路径/名称/标题逐条对齐旧版**（大小写原样，旧路径即大小写混合，旧系统书签依赖原样路径）：新实现依据 `src/modules/licence/routes.ts:16-113`；旧对照 `src/router/licence/index.js:7-48`、`src/router/licenceManage/index.js:12-94`。页面标题与任务卡 §3.1 逐条一致（证件管理/证件信息录入/证件信息维护/证件查询/证照信息录入/证照查询/类别设置/到期查询/归还提醒设置/证件费用登记/证件费用台账/证件费用账单）。
- [x] **LI-103 ①：根路由与空壳 Index 重定向**：`/licence` 与 `/licence/index` 重定向至 `/licence/search`；`/licencemanage` 与 `/licencemanage/index` 重定向至 `/licencemanage/search`（替代旧 18 行 `Index.vue` 空占位组件）；新实现依据：`src/modules/licence/routes.ts:17-45`（4 条 redirect 路由）；旧对照 `src/views/licence/Index.vue:1-18`、`src/views/licenceManage/Index.vue:1-18`；回归单测：`tests/unit/modules/licence/licence-views.spec.ts` 「LI-103：两个根路由与两个空壳 Index 均重定向至对应 search 页」。
- [x] **并发零冲突**：本任务分支内**未修改** `docs/migration-ledger.md` 与 `docs/legacy-issues.md`，未修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`，未修改 `src/modules/` 非 licence 目录；`git status` 实测改动仅 `src/app/router.ts`（+3 行）、`src/components.d.ts`（构建自动生成的 `ElLink` 声明，先例见 T-0020/T-0024 合入提交）与三个新增目录。
- [x] **12 个业务页均懒加载组件**（路由解耦，与 T-0014~T-0024 惯例一致）：新实现依据 `src/modules/licence/routes.ts:47-113`（`component: () => import(...)`）。

---

## 三、`/licence/edit`、`/licence/maintain`、`/licence/search` 静态壳页（LI-103）

> 旧前端这 3 页（另含 `/licencemanage/expiresearch`）为零接口静态骨架：`items: []`、`onSearch(){}`/`onSave(){}` 空函数，见 `docs/legacy-issues.md` LI-103 ①。新仓按任务卡 §4.1.5 保留路由与筛选/表格结构，并提供前往在用证照管理页的快捷入口。

- [x] **`/licence/edit`（`views/LicenceStaticEditView.vue`）**：保留旧工具栏（添加/保存/删除/导入，旧 `licence/Edit.vue:8-12`）与旧表格列（勾选/公司名称/姓名/身份证号/证照类型/专业/备注/办理状态，旧 `:97-106`）；「添加」弹窗按旧 `licence_edit/LicenceEdit.vue` 字段标签（公司名称/姓名/身份证号/证件类型/专业/备注）逐项独立绑定——旧弹窗全部输入框误绑同一 `keyName` 字段（复制粘贴缺陷，旧 `:17-52`），新实现修复；数据仅本地演示，保存/删除/导入指引至 `/licencemanage/edit`；新实现依据：`src/modules/licence/views/LicenceStaticEditView.vue:15-103`（脚本）、`:105-190`（模板与弹窗）；列常量 `src/modules/licence/types.ts` `LICENCE_STATIC_EDIT_FIELDS`。
- [x] **`/licence/maintain`（`views/LicenceStaticMaintainView.vue`）**：保留旧筛选（专业/姓名/办理状态，旧 `licence/Maintain.vue:8-21`）、工具栏（删除/修改，旧 `:29-32`）与旧表格列（旧 `:103-112`，见 `LICENCE_STATIC_MAINTAIN_FIELDS`）；快捷入口前往 `/licencemanage/maintain`；新实现依据：`src/modules/licence/views/LicenceStaticMaintainView.vue:15-49`。
- [x] **`/licence/search`（`views/LicenceStaticSearchView.vue`）**：保留旧筛选（专业/姓名/办理状态，旧 `licence/Search.vue:8-21`）、工具栏（导出，旧 `:30`）与旧表格列（旧 `:101-110`）；导出指引至 `/licencemanage/search`；新实现依据：`src/modules/licence/views/LicenceStaticSearchView.vue:15-62`。
- [x] **`/licencemanage/expiresearch`（`views/LicenceExpireSearchView.vue`）**：保留旧筛选（办理类型/证照类型/证书编号/姓名，旧 `ExpireSearch.vue:8-29`）与旧 11 列（旧 `:114-126`，见 `LICENCE_EXPIRE_SEARCH_FIELDS`）；快捷入口前往 `/licencemanage/search`；新实现依据：`src/modules/licence/views/LicenceExpireSearchView.vue:15-48`。
- [x] **静态壳页零后端调用回归**：4 个静态视图全文无 `@/api/licence` 引入；回归单测：`tests/unit/modules/licence/licence-views.spec.ts` 「LI-103：静态壳页无任何后端接口调用」（断言 `pageLicenceInfoApi`/`getLicenceCateTreeApi` 均未被调用）。
- [x] **办理状态下拉选项**：旧版为占位选项 `['Please select','Option 1','Option 2','Option 3']`（旧 `licence/Maintain.vue:19`、`ExpireSearch.vue:9`），新实现保留 Option 1~3 占位语义（去掉无意义 'Please select'，下拉空值即"请选择"）；依据 `src/modules/licence/types.ts` `LICENCE_HANDLE_STATE_OPTIONS`。

---

## 四、`/licencemanage/edit` 证照信息录入（`views/LicenceManageEditView.vue` + `components/LicenceManEditDialog.vue`）

- [x] **公司/个人证照页签**：默认公司证照（旧 `licenceType: 1`），切换即清空本地列表与勾选（旧 `doSelectItem`，旧 `Edit.vue:182-186`）；新实现依据：`src/modules/licence/views/LicenceManageEditView.vue:47-52`。
- [x] **工具栏与显隐**：添加/保存/删除常显；保存与删除在无勾选时禁用（旧 `:17-18` `:disabled='indexs.length==0'`）；下载模板与导入仅个人证照可见（旧 `:19,25-28` `v-if="licenceType==2"`）；新实现依据：`src/modules/licence/views/LicenceManageEditView.vue:135-148`。
- [x] **两套表格列**：个人证照 13 列（旧 `Edit.vue:111-126 fields`，见 `LICENCE_INPUT_PERSONAL_FIELDS`）、公司证照 7 列（旧 `:127-135 fieldsCompany`，见 `LICENCE_INPUT_COMPANY_FIELDS`）；新实现依据：`src/modules/licence/views/LicenceManageEditView.vue:149-165`。
- [x] **录入弹窗字段与显隐**（旧 `LicenceManEdit.vue:19-268`）：个人证照显示姓名/性别/关联公司/证照类别/身份证号/专业名词/职称等级/日费用/证照编号/发证时间/年检日期/备注；公司证照显示证照名称替代姓名等个人字段；新实现依据：`src/modules/licence/components/LicenceManEditDialog.vue:104-186`。
- [x] **证照类别树选择**：弹窗内联树（旧 `:71-90` 点击展开 v-tree），按 `licenceType` 查询 `GET /licence/cate/cateTree`；新实现依据：`src/modules/licence/components/LicenceManEditDialog.vue:58-66`（加载）、`:155-170`（树交互）。
- [x] **关联公司下拉**：`POST /licence/cate/getHolderByCompanyList`（旧 `:537-542`）；新实现依据：`src/api/licence/index.ts:112-114`、`src/modules/licence/components/LicenceManEditDialog.vue:68-70,96`。
- [x] **录入校验**（旧 `:494-518` ok computed + `validateForm` 语义）：公司证照「证照名称不能为空」、个人证照「姓名不能为空/性别不能为空/身份证号码不能为空/请输入正确的身份证号码」、证照类别必填、日费用「日费用必须为有效的数字」（正数或 0，空值按旧 `is_positive` 松散比较通过）；新实现依据：`src/modules/licence/composables/licencePure.ts:270-300`（`validateLicenceInputForm`）、`:243-246`（`isPositiveNumber`）。
- [x] **录入载荷组装**（旧 `:626-651` onOk）：日期统一 `yyyy-MM-dd`（旧 `formatTime`）、`gender` 由 `sex` 转中文、附件挂 `fileInfos`、`checked` 恒 false；新实现依据：`src/modules/licence/composables/licencePure.ts:303-329`（`buildLicenceInputPayload`）。
- [x] **保存仅提交勾选行**（旧 `:222-247` onSave）：勾选行 `issuing`/`yearlyInspection` 转时间戳（旧 `util.formatTimeStamp`）后 `POST /licence/info/input`，成功后移除已保存行并清空勾选；新实现依据：`src/modules/licence/views/LicenceManageEditView.vue:82-99`、`src/modules/licence/composables/licencePure.ts:221-226`（`toTimestamp`）、`src/api/licence/index.ts:139-141`。
- [x] **删除**：移除勾选行（旧 `:209-220` 过滤 checked 项）；新实现依据：`src/modules/licence/views/LicenceManageEditView.vue:101-106`。
- [x] **下载模板（LI-103 ③）**：`GET /licence/info/template/file` 改 Blob 鉴权下载（旧 `:249-252` `window.open(Constant.apiBaseUrl + '/licence/info/template/file?token=' + token)`）；新实现依据：`src/api/licence/index.ts:232-234`（`downloadLicenceTemplateApi` 走 `downloadAndSaveBlob`）、`src/modules/licence/views/LicenceManageEditView.vue:108-110`；回归单测：`licence-views.spec.ts` 「LI-103：下载模板走 Blob 接口而非 window.open 明文 token URL」。
- [x] **导入**：`POST /licence/info/import`（multipart 字段名 `file`，旧 `:254-270` `util.uploadFile`，字段名默认 'file' 见旧 `util.js:366`）；新实现依据：`src/api/licence/index.ts:240-242`（`importLicenceInfoApi` 走 `uploadFiles`）、`src/modules/licence/views/LicenceManageEditView.vue:112-131`。
- [x] **日期控件统一（LI-103 ②）**：旧 `vue-datepicker-local` 替换为 `<el-date-picker value-format="YYYY-MM-DD">`；新实现依据：`src/modules/licence/components/LicenceManEditDialog.vue:171-184`。

---

## 五、`/licencemanage/search` 证照查询（`views/LicenceManageSearchView.vue` + 面板/卡片/弹窗组件 + 共享 composable）

- [x] **页签与左栏类别树**：公司/个人页签（旧 `Search.vue:8-9`）；左栏树按 `licenceType` 查询 `GET /licence/cate/cateTree`（旧 `:597-610` getCateList）；新实现依据：`src/modules/licence/composables/useLicenceCateTree.ts:38-47`、`src/modules/licence/views/LicenceManageSearchView.vue:126-146`。
- [x] **v-tree → el-tree 收敛**：旧 `vue-tree-halower`（旧 `main.js:33` 全局注册）新仓不引入，统一 el-tree（D6 技术栈收敛）；树节点 `title/children` 组装见 `src/modules/licence/composables/licencePure.ts:45-62`（`formatCateTreeNodes`，旧 `:392-409` formtTreeData）。
- [x] **左栏关键字过滤**：旧左栏输入框未绑定数据（死绑定，旧 `:34-38`），新实现按旧 TypeSetting `searchNodes` 语义改为客户端树过滤（保留命中节点全部祖先）；新实现依据：`src/modules/licence/composables/licencePure.ts:95-107`（`filterCateTreeByKeyword`）、`src/modules/licence/components/LicenceCateTreePanel.vue:33-35`。
- [x] **查询栏显隐**：个人证照显示姓名（持有人视图绑 `personLicenceParams.ownerName`、列表视图绑 `param.ownerName`）与专业名词（仅列表视图，旧 `:58-72`）；查询/重置按钮（重置仅非持有人视图，旧 `:78-82`）；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:148-176`。
- [x] **分页查询契约**：`GET /licence/info/page`，参数 `{ ownerName, idCard, keyword, cateId, pageNo, pageSize, professionalName, licenceType }`（旧 `:410-418` paramData + `:626` 挂 licenceType；`param.cateName` 旧 `:664` 树点击动态挂载原样保留）；新实现依据：`src/api/licence/index.ts:126-128`、`src/modules/licence/composables/licencePure.ts:232-241`（`createLicencePageQuery`/`buildLicencePageQuery`）。
- [x] **持有人视图（旧 `isHolderViewType` 默认 true）**：公司类别树 `POST /licence/cate/getLicenceCateByCompany`（旧 `:635-648`）；树节点点击以 `cateId`（实为持证人身份证号）为 `idCard` 查询 `POST /licence/info/getLicenceByHolder`（旧 `:651-666`）；新实现依据：`src/modules/licence/composables/useLicenceCateTree.ts:49-56`、`src/modules/licence/composables/useLicenceHolderView.ts:33-51`。
- [x] **多持证人选择弹窗**：查询结果多条时弹卡片列表供选择（旧 `:320-382,680-698`）；新实现依据：`src/modules/licence/components/LicenceHolderSelectDialog.vue:39-88`、`src/modules/licence/composables/useLicenceHolderView.ts:41-58`。
- [x] **持有人摘要与证照卡片**：摘要（姓名/身份证/性别/证书数量/所属公司，旧 `:106-137`）+ 证照卡片网格（类别名 + 附件列表 + 下载）；旧 hover tooltip 才展示的证照元数据（证书编号/专业名词/发证/年检/备注，旧 `:151-159`）改为卡片内常驻摘要行；新实现依据：`src/modules/licence/components/LicenceHolderCards.vue:75-135`。
- [x] **表格列与值映射**：公司证照 6 列（旧 `:499-508 fieldsCompany`，见 `LICENCE_SEARCH_COMPANY_FIELDS`）；个人列表视图按 `isShowDetails` 过滤详情列（旧 `:480-498 allFields` + `:553-557` computedFields，见 `LICENCE_SEARCH_ALL_FIELDS`）；`isLend` 已借出/未借出（旧 `:211-213`）；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:59-66,186-232`。
- [x] **旧 `fields`（个人证照简表）为死数据**：旧 `Search.vue:462-479` 定义的 `fields` 在旧模板中从未被引用（旧 `:203` 用 computedFields、`:249` 用 fieldsCompany），按 D17 死代码剔除原则不迁移；依据 `src/modules/licence/types.ts` `LICENCE_SEARCH_ALL_FIELDS` 注释。
- [x] **附件查看弹窗**：行尾「附件」按钮打开 `GET /licence/info/listAttachs` 列表（旧 `:744-752`），支持预览/下载；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:236-241`、`src/modules/licence/components/LicenceAttachDialog.vue:44-58`、`src/api/licence/index.ts:186-188`。
- [x] **显示/隐藏详细信息**（旧 `:94-100,780-782` toggleDetails）：仅个人列表视图展示；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:133-135,178-184`。
- [x] **导出（LI-103 ③）**：公司证照 `GET /licence/info/outPutLicenceCompany`、个人证照 `GET /licence/info/outPutLicence`（旧 `:579-595` outputLicences 直拼 `?token=`），均改 Blob 鉴权下载且参数与旧 `param`（含 licenceType）逐字一致；新实现依据：`src/api/licence/index.ts:250-260`、`src/modules/licence/views/LicenceManageSearchView.vue:137-143`；回归单测：`licence-views.spec.ts` 公司/个人导出两例（断言 Blob 接口被调用且 `window.open` 未被调用）。
- [x] **切换视图**（旧 `:771-778` switchCateType）：个人证照在持有人视图/列表视图间切换，切回持有人视图重新加载公司类别树；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:145-152`。
- [x] **分页**：旧 `b-pagination` + 页码跳转（旧 `:225-242`）统一为 OaTable 分页器（含页码跳转）；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:124-130`。
- [x] **只读模式（退回修复）**：查询页为只读页——持证人卡片不渲染「编辑/完成/添加」，证照卡片不渲染「上传/编辑/删除」，附件项仅「预览/下载」（旧 `Search.vue:106-199`：摘要行与卡片均无写操作按钮）；持有人摘要行在无证照数据时不渲染（旧 `:106`/`Maintain.vue:101` `v-if="licenceAttachAndDetailList.length > 0"`）；新实现依据：`src/modules/licence/components/LicenceHolderCards.vue:30-42`（`readonly` prop）、`:123`（摘要行条件）、`:130-147,177-186`（写操作按钮条件）；回归单测：`licence-views.spec.ts` 「持有人视图为只读：不渲染编辑/添加/上传/删除等写操作」。
- [x] **附件弹窗只读（退回修复）**：查询页附件弹窗无上传区、无勾选列，底部仅「关闭」（旧 `Search.vue:290-318` 弹窗仅展示 + 预览/下载）；新实现依据：`src/modules/licence/components/LicenceAttachDialog.vue:24-33`（`readonly` prop）、`:110-140`；回归单测：`licence-views.spec.ts` 「附件弹窗为只读：无上传区、无勾选列，底部仅关闭」。
- [x] **日期列格式化（退回修复）**：`issuing`/`yearlyInspection` 按旧 `dateFormat('yyyy-MM-dd')` 过滤器语义渲染为 `YYYY-MM-DD`（后端 `Date` 序列化为 `yyyy-MM-dd HH:mm:ss` 字符串，见 `WebMvcConfigurer.java:102`；旧 `Search.vue:215,218,255,258`）；新实现依据：`src/modules/licence/views/LicenceManageSearchView.vue:289-291,322-324`、`src/modules/licence/composables/licencePure.ts:209-215`（`formatDateText`）；回归单测：`licence-views.spec.ts` 「发证/年检时间列按 YYYY-MM-DD 格式化」。

---

## 六、`/licencemanage/maintain` 证照信息维护（`views/LicenceManageMaintainView.vue` + `composables/useLicenceMaintain.ts` + 6 个组件）

> LI-103 ②：旧 `Maintain.vue` 1630 行单文件拆分为视图（模板装配，348 行）+ 状态/动作 composable（396 行）+ 类别树面板 + 持证人卡片 + 录入/编辑弹窗 + 证照编辑弹窗 + 附件弹窗 + 持证人选择弹窗；`LicenceManEdit.vue` 703 行同步拆分（见 §四）。

- [x] **页签/左栏/查询栏/分页**：与证照查询页同源实现（旧 `Maintain.vue:6-77,289-306`）；差异点：公司证照筛选为「证书编号/名称」（`param.keyword`，旧 `:63-67`），个人证照仅有姓名（旧 `:50-56`）；新实现依据：`src/modules/licence/views/LicenceManageMaintainView.vue:113-147`、`src/modules/licence/composables/useLicenceMaintain.ts:96-133`。
- [x] **工具栏**：添加（旧 `:82-84`）、批量删除（旧 `:85-87`，**复刻旧 `v-if="!isHolderViewType"` 行为：仅个人证照列表视图可见，无勾选禁用**）、显示/隐藏详细信息（旧 `:91-94`）；新实现依据：`src/modules/licence/views/LicenceManageMaintainView.vue:149-170`；回归单测：`licence-views.spec.ts` 「批量删除按钮仅在个人证照列表视图可见且无勾选时禁用（复刻旧 v-if="!isHolderViewType" 行为）」。
- [x] **表格列**：个人列表视图 17 列（旧 `:640-658 allFields`，勾选列 + 详情列过滤，见 `LICENCE_MAINTAIN_ALL_FIELDS`）、公司证照 9 列（旧 `:659-669 fieldsCompany`，见 `LICENCE_MAINTAIN_COMPANY_FIELDS`）；操作列修改/删除/附件（旧 `:282-286,325-329`）；新实现依据：`src/modules/licence/views/LicenceManageMaintainView.vue:186-244`、`src/modules/licence/composables/useLicenceMaintain.ts:78-82`。
- [x] **新增（旧 `:899-937` onAdd/onSave）**：录入弹窗（`showAdd=0` 带附件区）→ 个人证照先行身份证校验位核验（旧 `util.idCardVerification`，`util.js:640-701`）→ 时间戳转换 → `POST /licence/info/input` → 刷新分页；新实现依据：`src/modules/licence/composables/useLicenceMaintain.ts:147-186`、`src/modules/licence/composables/licencePure.ts:141-215`（`isIdCardChecksumValid`）。
- [x] **修改（旧 `:894-898,939-963` onEdit/doLicenceOk）**：录入弹窗（`showAdd=1` 隐藏附件区，回填整行）→ 身份证核验 → `POST /licence/info/update` → 刷新；新实现依据：`src/modules/licence/composables/useLicenceMaintain.ts:160-186`、`src/api/licence/index.ts:151-153`。
- [x] **删除（旧 `:987-1009` onDelete）**：单条传 `[licenceId]`、批量传勾选 ID 数组，`POST /licence/info/delete`；成功后回第 1 页刷新，持有人视图额外按原持证人刷新；新实现依据：`src/modules/licence/composables/useLicenceMaintain.ts:189-215`、`src/api/licence/index.ts:144-146`。
- [x] **附件管理弹窗（旧 `:446-483,1118-1142`）**：`GET /licence/info/listAttachs` 列表 + 勾选；上传链路 `POST /upload` → `POST /licence/info/addAttachs`（`[{licenceId, attachId}]`，旧 `:1020-1069` onImport）；删除选中 `POST /licence/info/removeAttachs`（seqId 数组，旧 `:1091-1115`）；新实现依据：`src/modules/licence/components/LicenceAttachDialog.vue:44-116`、`src/api/licence/index.ts:191-208`。
- [x] **持证人信息编辑（旧 `:1227-1282` editHolder/editHolderOk）**：摘要行进入编辑态（姓名/身份证/性别可改、所属公司下拉），「完成」→ `POST /licence/info/updateHolder`（`{licenceIdList, ownerName, sex, idCard, companyId}`；性别中文转 1/0、数字原样，旧 `:1252-1257`）→ 刷新持有人视图；新实现依据：`src/modules/licence/components/LicenceHolderCards.vue:44-73`（本地编辑副本，避免修改 prop）、`src/modules/licence/composables/licencePure.ts:380-409`（`resolveSexValue`/`buildUpdateHolderPayload`）、`src/modules/licence/composables/useLicenceMaintain.ts:262-284`、`src/api/licence/index.ts:163-171`。
- [x] **持证人名下新增/编辑证照（旧 `:1296-1307,1352-1380`）**：卡片「添加/编辑」打开证照编辑弹窗（输入字段：证照编号/专业名词/备注；日期字段：颁发日期不超今日、年检到期日最多 10 年，旧 `:720-750`；证照类别内联树，旧 `:407-441`）→ 确认 → `POST /licence/info/updateLicenceInfoV2`（日期 `yyyy-MM-dd HH:mm:ss`，与旧 `formatDate`（旧 `:1328-1349`）产出一致）→ 刷新持有人；新增时带 `idCard`（旧 `:1366-1368`）；新实现依据：`src/modules/licence/components/LicenceEditLicenceDialog.vue:44-120`、`src/modules/licence/composables/licencePure.ts:412-453`、`src/api/licence/index.ts:156-158`。
- [x] **卡片附件删除（旧 `:1385-1395` newDeleteFile）**：`POST /licence/info/removeAttachByAttachId`（请求体为裸 attachId）→ 刷新持有人；新实现依据：`src/modules/licence/composables/useLicenceMaintain.ts:290-306`、`src/api/licence/index.ts:211-213`。
- [x] **卡片上传入口收敛**：旧版卡片「上传」为内联文件框直接走 onImport（旧 `:209-225`），新实现统一收敛为打开附件管理弹窗（上传→绑定→刷新链路一致，交互归一）；差异见 §十六-3。
- [x] **预览/下载**：旧 `util.previewFile`/`downLoadFile`（`util.js:468-542`）收口至 `src/api/file` 既有工具（先例见 `profile-entrust/FiledownListView.vue:103-125`），不新增 URL 明文 token；新实现依据：`src/modules/licence/composables/useLicenceFileActions.ts:22-48`。
- [x] **日期列格式化（退回修复）**：`issuing`/`yearlyInspection` 渲染为 `YYYY-MM-DD`（旧 `Maintain.vue:277,280,323` `dateFormat('yyyy-MM-dd')`）；新实现依据：`src/modules/licence/views/LicenceManageMaintainView.vue:213-215,250-252`；回归单测：`licence-views.spec.ts` 「发证/年检时间列按 YYYY-MM-DD 格式化」。
- [x] **持证人修改后刷新左栏公司树（审查非阻塞建议）**：旧 `Maintain.vue:1279-1280` 在 `updateHolder` 成功后除 `getLicenceByHolder()` 外还调用 `getLicenceCateByCompany()`；新实现依据：`src/modules/licence/composables/useLicenceMaintain.ts:303-312`。

---

## 七、`/licencemanage/typesetting` 类别设置（`views/LicenceTypeSettingView.vue`）

- [x] **页签与树加载**：公司/个人证照页签（旧 `TypeSetting.vue:9-10`），`GET /licence/cate/cateTree`（旧 `:152-165` getCateList，传 `{upCateId: 0, licenceType}`）；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:47-58`。
- [x] **树标题计费信息**（旧 `:74-103` formtTreeData）：个人证照叶子节点按 `isFree` 追加 `(金额)`/`(不计费)`/`(未设置金额)`；新实现依据：`src/modules/licence/composables/licencePure.ts:64-92`（`buildCateTreeLabel`/`formatTypeSettingTreeNodes`）；回归单测：`licence-views.spec.ts` 「个人证照叶子节点标题带计费信息」。
- [x] **工具栏**：添加顶级/添加子级/编辑/删除（选中节点后才可用，旧 `:18-21`）+ 全部展开/全部折叠（旧 `:22-23,312-326`）+ 刷新（旧 `:24,308-310`）；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:157-176`、`src/modules/licence/composables/licencePure.ts:110-116`（`setCateTreeExpanded`）。
- [x] **搜索**：旧 `$refs.tree.searchNodes(searchword)`（旧 `:281-283`）改为客户端树过滤；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:44,178-182`。
- [x] **树选中语义**（旧 `:286-306` treeSel）：根节点（cateId=0）不选中；选中节点同步 `isFree` 到弹窗；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:61-70`。
- [x] **新增（旧 `:235-249,252-266`）**：顶级 `upCateId=0`、子级取选中节点；名称必填；`GET /licence/cate/info/save`（`{upCateId, cateName, licenceType}`）；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:186-215`、`src/api/licence/index.ts:88-98`。
- [x] **编辑（旧 `:212-232,268-279`）**：个人证照叶子节点显示「是否计费 + 补贴标准金额」（不计费时金额只读且保存置 0，旧 `:52-61,220-222`）；计费金额为非正数时拦截（旧 `:214-218`）；`GET /licence/cate/info/update`（`{cateId, cateName, licenceType, price, isFree}`）；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:73-91,186-201`、`src/api/licence/index.ts:100-110`。
- [x] **删除（旧 `:188-204`）**：确认后 `GET /licence/cate/info/remove`（`{cateId}`），成功后清空选中并刷新；新实现依据：`src/modules/licence/views/LicenceTypeSettingView.vue:160-174`、`src/api/licence/index.ts:80-82`。

---

## 八、`/licencemanage/backwarnset` 归还提醒设置（`views/LicenceBackWarnSetView.vue` + `composables/licenceWarnPure.ts`）

- [x] **进入页面回填**：`GET /licence/warn/info`（无参）逐项覆盖同名字段（旧 `BackWarnSet.vue:157-171` getInfo）；新实现依据：`src/modules/licence/views/LicenceBackWarnSetView.vue:36-47`、`src/modules/licence/composables/licenceWarnPure.ts:51-65`（`fillLicenceWarnForm`）。
- [x] **三个预警天数**：省内/省外/项目无关（旧 `:23-49`），必填且非负整数（旧 `ruleTexts` 逐字沿用）；新实现依据：`src/modules/licence/composables/licenceWarnPure.ts:18-48`、`src/modules/licence/views/LicenceBackWarnSetView.vue:59-77`。
- [x] **保存（旧 `:196-218` onSave）**：载荷为表单值 + 原配置其余字段（seqId/entId 等），`POST /licence/warn/save`，成功后重新拉取配置；新实现依据：`src/modules/licence/composables/licenceWarnPure.ts:67-80`（`buildLicenceWarnPayload`）、`src/modules/licence/views/LicenceBackWarnSetView.vue:49-58`、`src/api/licence/index.ts:217-225`。
- [x] **保存按钮禁用语义**：旧版 `:disabled="!ok"`（validateForm 不通过即禁用，旧 `:146-148`）；新实现保留「校验不通过点击时提示且不请求」的等效行为（按钮常态可点、提交前校验），差异见 §十六-4。

---

## 九、`/licencemanage/expense` 证件费用登记（`views/LicenceExpenseView.vue` + `components/LicenceExpenseEditDialog.vue`）

- [x] **查询**：`POST /licence/cost/cateList`，参数 `{ pageNo, pageSize, entId: '1', cateName }`（旧 `Expense.vue:77-82` paramData，`entId` 旧版硬编码 '1' 原样保留）；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:27-31`、`src/modules/licence/views/LicenceExpenseView.vue:44-53`、`src/api/licence/index.ts:236-238`。
- [x] **表格 7 列**（旧 `:127-135` fields）：所属类别/类别名称/年金额/折价比例/折价后年金额/月金额/操作（编辑）；新实现依据：`src/modules/licence/views/LicenceExpenseView.vue:118-141`。
- [x] **编辑弹窗与保存（旧 `:49-71,191-214`）**：年金额必填（空则禁用确定/提示，旧 `:198-201`）、折价比例可空（placeholder「默认为0.9，可不填」）；`POST /licence/cost/saveCost` 请求体为整行 + price/discount；新实现依据：`src/modules/licence/components/LicenceExpenseEditDialog.vue:44-72`、`src/modules/licence/composables/licenceCostPure.ts:33-40`、`src/api/licence/index.ts:241-243`。
- [x] **分页与重置**：旧 `b-pagination` + 跳页（旧 `:29-44,175-189`）统一为 OaTable 分页器；新实现依据：`src/modules/licence/views/LicenceExpenseView.vue:55-77`。

---

## 十、`/licencemanage/account` 证件费用台账（`views/LicenceAccountView.vue` + `components/LicenceAccountEditDialog.vue`）

> LI-103 ②：旧 `Account.vue` 620 行拆分编辑弹窗（205 行）与纯函数校验（licenceCostPure.ts）。

- [x] **查询**：`POST /licence/cost/accountList`，参数 `{ pageNo, pageSize, ownerName, cateName, payMode, isStaff, isFree, isCompany, addItems }`（旧 `:260-270` paramData）；五个下拉为空串时不带条件（旧 `:413-443` search）；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:44-56,158-175`、`src/api/licence/index.ts:248-250`。
- [x] **筛选下拉**：人员类别/计费周期/是否为公司标准/是否增项（旧 `:12-44`，选项值与文案逐字保留；占位项值由旧 `null` 改为空串以消除 el-option 空值告警，语义等价）；新实现依据：`src/modules/licence/types.ts` `IS_STAFF_FILTER_OPTIONS` 等 4 组。
- [x] **表格 16 列与值映射**（旧 `:315-333` fields + `:69-109` slot）：人员类别（公司人员/外聘人员）、计费周期（月/年/三年/五年）、是否为公司标准、是否增项、公司标准/增项标准百分数展示（旧 `toPercent` 保留 1 位小数，旧 `:587-591`）、参考金额/实际金额、计费说明、操作（编辑/发起流程审批）；新实现依据：`src/modules/licence/views/LicenceAccountView.vue:196-262`、`src/modules/licence/composables/licenceCostPure.ts:59-62,99-113`（`toPercent`/`normalizeAccountRow`）。
- [x] **行预处理**（旧 `:400-408`）：标准列转百分数、`realAmount` 空则取 `amount`；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:101-113`。
- [x] **编辑弹窗（旧 `:133-250`）**：是否为本公司人员/是否计费/计费周期/是否为公司标准/公司标准/是否增项/增项标准/实际计费金额/计费说明；不计费时计费周期/公司标准/增项标准/实际金额禁用（旧 `:176,189,214,236`）；不计费时计费说明联动「不计费」（旧 `:361-364` watch）；新实现依据：`src/modules/licence/components/LicenceAccountEditDialog.vue:34-56,96-160`。
- [x] **保存校验与载荷（旧 `:484-566`）**：公司标准/增项标准须为浮点数或百分数、**还原为小数后**范围 0~1、**还原后**小数点后不超 4 位（旧 `checkForm` 原样移植：旧 `:537-538` 先 `formatStandard` 还原、`:541-559` 再对还原值校验）；`POST /licence/cost/saveAccount` 请求体为整行 + 编辑值，**两标准经 `parseStandardValue` 还原为小数后再提交**（后端 `LicenceAccountDto` 两字段为 `BigDecimal`，不接受带 `%` 字符串），不计费时 `amount`/`realAmount` 清零（旧 `:502-505`）；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:75-98`（`validateStandardValue`）、`:115-140`（`buildAccountSavePayload`）、`src/api/licence/index.ts:253-255`；回归单测：`licence-pure.spec.ts` 「公司标准/增项标准校验：格式、还原后范围 0~1、还原后精度 4 位」「保存载荷：编辑值写回整行，标准值还原为小数」、`licence-views.spec.ts` 「编辑弹窗保存 POST /licence/cost/saveAccount，不计费时金额清零」（断言载荷 `companyStandard: 0.7`/`addItemsStandard: 0.8`）「编辑弹窗标准值还原后精度超 4 位被拦截且不保存」。
- [x] **发起流程审批（旧 `:601-607`）**：`/flow/ConstructorLicenceExpense?licenceId=..`，不计费禁用（旧 `:108`）；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:155-157,183-185`、`src/modules/licence/views/LicenceAccountView.vue:96-99,170-176`。
- [x] **导出费用明细（LI-103 ③）**：`GET /licence/cost/downAccount` 改 Blob 鉴权下载（旧 `:593-600` 直拼 `?token=`），参数与查询一致；新实现依据：`src/api/licence/index.ts:264-266`、`src/modules/licence/views/LicenceAccountView.vue:102-110`；回归单测：`licence-views.spec.ts` 「LI-103：导出费用明细走 Blob 接口，不拼 URL token」。

---

## 十一、`/licencemanage/bill` 证件费用账单（`views/LicenceBillView.vue`）

- [x] **账单页签**：月付/年付/三年付/五年付即 `payMode` 0~3（旧 `Bill.vue:10-13,176-180` doSelectItem）；新实现依据：`src/modules/licence/views/LicenceBillView.vue:52-58`、`src/modules/licence/types.ts` `BILL_TYPE_OPTIONS`。
- [x] **查询**：`POST /licence/cost/bill`，参数 `{ pageNo, pageSize, orgName, ownerName, idCard, payMode }`（旧 `:84-91` paramData）；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:192-194`、`src/api/licence/index.ts:258-260`。
- [x] **表格 7 列**（旧 `:139-147` fields）：所属部门/姓名/身份证号/费用明细/证照数量/总计应付/操作（发起流程审批）；新实现依据：`src/modules/licence/views/LicenceBillView.vue:118-140`。
- [x] **导出账单（LI-103 ③）**：`GET /licence/cost/downBill` 改 Blob 鉴权下载（旧 `:204-211` 直拼 `?token=`）；新实现依据：`src/api/licence/index.ts:261-263`、`src/modules/licence/views/LicenceBillView.vue:69-72`。
- [x] **发起流程审批（旧 `:223-230`）**：`/flow/ConstructorLicenceExpense?idCard=..`；新实现依据：`src/modules/licence/composables/licenceCostPure.ts:197-199`、`src/modules/licence/views/LicenceBillView.vue:74-77`。

---

## 十二、接口契约汇总（`src/api/licence/`，契约零改动）

- [x] **证照类别（7 个）**：`GET /licence/cate/list/next`、`GET /licence/cate/cateTree`、`GET /licence/cate/info/remove`、`GET /licence/cate/info/save`、`GET /licence/cate/info/update`、`POST /licence/cate/getLicenceCateByCompany`、`POST /licence/cate/getHolderByCompanyList`；新实现依据：`src/api/licence/index.ts:52-114`；旧对照 `src/store/modules/licenceManage/index.js:16-48`、`LicenceManEdit.vue:539`、`Search.vue:639`、`Maintain.vue:1238`；后端 `LicenceCateController.java:42,55,81,127,158,223,239`。
- [x] **证照信息（13 个）**：`GET /licence/info/page`、`POST /licence/info/input`、`POST /licence/info/delete`、`POST /licence/info/update`、`POST /licence/info/updateLicenceInfoV2`、`POST /licence/info/updateHolder`、`GET /licence/info/listAttachs`、`POST /licence/info/addAttachs`、`POST /licence/info/removeAttachs`、`POST /licence/info/removeAttachByAttachId`、`POST /licence/info/getLicenceByHolder`、`GET /licence/info/template/file`（Blob）、`POST /licence/info/import`（multipart file）；另含旧页面注释掉的导出入口两枚（`GET /licence/info/outPutLicenceCompany`、`GET /licence/info/outPutLicence`，旧 `Search.vue:585-592` 注释代码中发现，新实现按 LI-103 ③ 以 Blob 下载落地）；新实现依据：`src/api/licence/index.ts:120-262`；后端 `LicenceInfoController.java:77,119,151,228,288,318,385,410,442,468,495,509,543,553,588`。
- [x] **归还预警（2 个）**：`GET /licence/warn/info`、`POST /licence/warn/save`；新实现依据：`src/api/licence/index.ts:217-225`；后端 `LicenceBackWarnController.java:39,62`。
- [x] **证件费用（7 个）**：`POST /licence/cost/cateList`、`POST /licence/cost/saveCost`、`POST /licence/cost/accountList`、`POST /licence/cost/saveAccount`、`POST /licence/cost/bill`、`GET /licence/cost/downBill`（Blob）、`GET /licence/cost/downAccount`（Blob）；新实现依据：`src/api/licence/index.ts:236-266`；后端 `LicenceCostController.java:57,65,96,119,139,161,204`。
- [x] **响应契约类型**：`LicenceCateNode/LicenceCateTree`（cateTree 的 subCates 结构）、`LicenceInfoItem`（page/input/update）、`LicenceAttachItem`（listAttachs 的 `{attInfo, seqId}`）、`LicenceHolderInfo`（getLicenceByHolder，含 `list[].attachs`）、`LicenceBackWarnItem`、`LicenceCateCostItem/LicenceAccountItem/LicenceBillItem`；新实现依据：`src/api/licence/types.ts:16-149`（经 `src/api/licence/index.ts:35-47` 再导出）。
- [x] **上传/下载收口**：`/upload` 与 `/licence/info/import` 走 `src/core/http` 的 `uploadFiles`（字段名 file）；模板与 4 个导出走 `downloadAndSaveBlob`（token 头鉴权，LI-103 ③）；依据 `src/api/licence/index.ts:29`。
- [x] **权限码**：旧证照页面全文无 `v-permission`/`checkCurrActionAuthed` 按钮级控制（后端 `@RequiresPermissions` 仍在），新实现同样不引入前端权限码，与旧行为一致；旧对照：`licenceManage/*.vue` 全文。

---

## 十三、LI-103 裁定项逐项落实

- [x] **① 根路由与空壳 Index 重定向**：4 条 redirect 路由替代旧 18 行占位组件；依据 `src/modules/licence/routes.ts:17-45`；回归单测见 §二。
- [x] **② 模块化拆分超大组件（≤400 行）**：`Maintain.vue` 1630 行 → 视图 348 + composable 396 + 6 组件（最大 321 行）；`LicenceManEdit.vue` 703 行 → 弹窗 258 + 纯函数；`Search.vue` 939 行 → 视图 385 + 面板/卡片/弹窗/composable；`Account.vue` 620 行 → 视图 303 + 弹窗 205 + 纯函数；实测全部门禁通过（`pnpm lint` max-lines 0 错误）。拆分后纯函数按职责拆为 `licencePure.ts`（455 行）与 `licenceCostPure.ts`/`licenceWarnPure.ts`（D18 门禁驱动）。
- [x] **② 日期控件统一**：旧 `vue-datepicker-local`（录入弹窗、编辑证照弹窗）全部替换为 `<el-date-picker>`；录入/回填用 `value-format="YYYY-MM-DD"`，V2 保存用 `value-format="YYYY-MM-DD HH:mm:ss"`（与旧 `formatDate` 产出的 payload 逐字一致，接口契约零改动优先）；依据 `src/modules/licence/components/LicenceManEditDialog.vue:171-184`、`src/modules/licence/components/LicenceEditLicenceDialog.vue:139-148`。
- [x] **③ 模板下载与导出移除 URL 明文 token**：`/licence/info/template/file`、`/licence/info/outPutLicenceCompany`、`/licence/info/outPutLicence`、`/licence/cost/downBill`、`/licence/cost/downAccount` 全部走 `downloadAndSaveBlob`（token 请求头）；附件预览/下载沿用 `src/api/file` 同源免登通道；依据 `src/api/licence/index.ts:232-266`；回归单测 4 例（录入模板、公司/个人导出、费用明细、账单导出均断言 `window.open` 未被调用）。

---

## 十四、单元测试覆盖

- [x] **`tests/unit/modules/licence/licence-pure.spec.ts`（34 例全绿）**：类别树组装/计费标题/关键字过滤/展开折叠；身份证格式与校验位；日期与时间戳；录入校验（公司/个人/类别/日费用）与载荷组装、编辑回填；分页参数；持有人摘要/性别回传/变更载荷；V2 编辑校验与载荷；预警校验/回填/保存载荷；费用登记/台账（百分数、标准校验含还原后精度、行预处理、保存载荷含标准还原小数、查询参数、流程跳转）/账单参数。依据 `tests/unit/modules/licence/licence-pure.spec.ts`（分节注释标注旧源码位置）。
- [x] **`tests/unit/modules/licence/licence-views.spec.ts`（31 例全绿）**：16 条路由与 LI-103 重定向回归；证照录入（页签显隐、弹窗录入→保存→时间戳载荷、模板下载 Blob）；证照维护（分页查询、删除、多持证人弹窗、批量删除可见性、日期列格式化）；证照查询（公司/个人导出 Blob、类别树过滤、日期列格式化、持有人视图只读、附件弹窗只读）；类别设置（新增/编辑/删除、计费标题）；归还预警（回填/保存合并/非法拦截）；费用登记/台账（查询、百分数展示、流程跳转、导出 Blob、编辑保存标准还原小数与不计费清零、精度超限拦截）/账单（页签 payMode、导出、流程跳转）；4 个静态壳页列结构与快捷入口、零后端调用。全部接口经 `vi.spyOn` mock，不依赖真实后端（D19）。
- [x] **全量回归**：`pnpm test:unit` 68 个测试文件 / 1288 例全绿（含本卡 65 例）。

---

## 十五、验证命令与结果（worktree 内实跑）

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 退出码 0 |
| `pnpm lint` | 退出码 0（3 条 warning 均为 `src/modules/info/views/InfoDetailView.vue` 既有 v-html 提示，非本卡引入；0 error） |
| `pnpm format:check` | 退出码 0 |
| `pnpm check:colors` | 退出码 0 |
| `pnpm test:unit` | 退出码 0（68 文件 / 1288 例） |
| `pnpm build` | 退出码 0（`vue-tsc -b && vite build`，✓ built） |
| `pnpm verify` | 退出码 0（上述六步串行全绿） |

---

## 十六、差异说明（与旧源码/任务卡不一致处）

1. **v-tree → el-tree**：旧左栏与弹窗类别树用第三方 `vue-tree-halower`（全局注册），新仓不引入该依赖，统一 el-tree；树数据由 `formatCateTreeNodes` 组装（title/children），交互（节点点击、展开）语义一致。旧左栏关键字输入框为死绑定（未接任何数据），新实现按旧 TypeSetting `searchNodes` 语义实现客户端过滤。
2. **旧 `Search.vue` 的 `fields`（个人证照简表）为死数据**：旧模板实际使用 `computedFields` 与 `fieldsCompany`，该字段集从未被引用；按 D17 死代码剔除原则不迁移（已在 `types.ts` 注释说明）。
3. **持证人卡片「上传」入口收敛**：旧版卡片上传为内联文件框（选择即上传并绑定），新实现统一收敛为打开附件管理弹窗（上传→`addAttachs`→刷新链路与旧一致），消除旧版“隐式当前证照”的隐藏状态。
4. **预警保存按钮禁用语义**：旧版 `:disabled="!ok"` 实时禁用；新实现按钮常态可点、提交前校验并提示（等效拦截，提示文案与旧 ruleTexts 一致）。
5. **静态壳页写操作**：旧版保存/删除/导入/导出均为空函数（无任何反馈）；新实现保留按钮结构，点击给出指引提示并跳转对应在用证照管理页（任务卡 §4.1.5 要求的快捷入口）；「添加」弹窗修复旧版全部输入框误绑同一字段的缺陷并按旧标签逐项绑定，数据仅本地演示。
6. **台账筛选下拉占位值**：旧版占位项 `value: null`，新实现改空串（`''`）以消除 Element Plus 空值 prop 告警；查询参数语义等价（旧 search 逻辑同样把 null 转为 `''`）。
7. **V2 编辑弹窗日期格式**：LI-103 ② 要求 `value-format="YYYY-MM-DD"`，但 `/licence/info/updateLicenceInfoV2` 旧 payload 为 `yyyy-MM-dd HH:mm:ss` 字符串（旧 `Maintain.vue:1328-1349` formatDate）；按「接口契约零改动」优先原则，该弹窗采用 `value-format="YYYY-MM-DD HH:mm:ss"`，录入弹窗（payload 为 `yyyy-MM-dd`）严格采用 `YYYY-MM-DD`。
8. **任务卡 §3.2 组件清单**：任务卡列举的 `components/` 拆分目标（证照编辑弹窗/持有人变更弹窗/附件管理弹窗/详情查看弹窗/费用台账编辑弹窗等）全部落地，另增类别树面板与持证人卡片两个共享组件；composable 按 D18 门禁拆为 `licencePure.ts` + `licenceCostPure.ts` + `licenceWarnPure.ts` + 3 个状态 composable，均在任务卡允许的 `composables/` 目录内。

---

## 十七、旧系统疑似问题上报（候选，未擅改）

1. **`src/views/licenceManage/Maintain.vue:658-668`（旧版）批量删除不可达**：批量删除按钮 `v-if="!isHolderViewType"`，而 `isHolderViewType` 默认 `true` 且仅个人证照可切换，导致公司证照视图永远看不到批量删除入口。本卡按“接口/行为兼容”原样复刻（已在 §六与回归单测中固化），建议 Owner 裁定是否在新版放开。
2. **`src/views/licenceManage/Search.vue:34-38`（旧版）左栏类别搜索为死绑定**：输入框未绑任何数据、回车调用空 `onSearch`。本卡按 TypeSetting 的 `searchNodes` 语义实现客户端过滤（功能补齐，非行为破坏）。
3. **`src/views/licenceManage/licenceMan_edit/LicenceManEdit.vue:17-52`（旧版）弹窗全部输入框误绑 `form.keyName`**：公司名称/姓名/身份证号/证件类型/专业/备注六个输入框绑同一字段。本卡在静态壳页复刻时按旧标签逐项独立绑定（缺陷修复）。
4. **`src/views/licenceManage/Maintain.vue:1004`（旧版）`this.licenceId` 隐式当前证照**：卡片内联上传依赖外部点击预设的 `licenceId` 隐藏状态，易错绑。本卡以附件弹窗显式当前证照替代（见 §十六-3）。
5. **`src/views/licenceManage/Expense.vue:80`（旧版）`entId` 硬编码 `'1'`**：费用登记查询固定传 `entId=1`。按接口契约零改动原样保留，建议 Owner 与后端确认是否应由后端注入。

> 以上均为登记候选，未在迁移中悄悄改动业务规则；`docs/legacy-issues.md` 按并发约定未在本分支修改，留待主控汇总登记。

---

## 十八、退回修复记录（审查会话对 `49c01ac` 退回 3 项阻塞 + 1 项非阻塞建议）

- [x] **阻塞 1：台账保存未还原标准小数 / 精度校验作用在还原前**：`buildAccountSavePayload` 现将 `companyStandard`/`addItemsStandard` 经 `parseStandardValue` 还原为小数再提交（旧 `Account.vue:537-538,561-562`：后端 `LicenceAccountDto` 两字段为 `BigDecimal`）；`validateStandardValue` 改为对还原后的小数做 4 位精度校验（旧 `:541-559`）。修复依据：`src/modules/licence/composables/licenceCostPure.ts:75-98,115-140`；回归：`licence-pure.spec.ts` 2 例 + `licence-views.spec.ts` 2 例（含 `'12.345%'` 还原为 0.12345 被拦截）。
- [x] **阻塞 2：只读查询页暴露写操作**：`LicenceHolderCards`/`LicenceAttachDialog` 新增 `readonly` 属性，查询页隐藏持证人编辑/添加、证照上传/编辑/删除、附件删除与上传区/勾选列，附件弹窗底部仅「关闭」；持有人摘要行补 `v-if="licenceList.length > 0"`（旧 `Search.vue:106`/`Maintain.vue:101`）。修复依据：`src/modules/licence/components/LicenceHolderCards.vue:30-42,123,130-147,177-186`、`src/modules/licence/components/LicenceAttachDialog.vue:24-33,110-140`、`src/modules/licence/views/LicenceManageSearchView.vue:259-266,339-346`；回归：`licence-views.spec.ts` 2 例。
- [x] **阻塞 3：日期列未格式化**：查询/维护两视图的个人与公司证照表格对 `issuing`/`yearlyInspection` 统一 `formatDateText`（`YYYY-MM-DD`，旧 `dateFormat('yyyy-MM-dd')`）；持证人卡片摘要行同步格式化。修复依据：`src/modules/licence/views/LicenceManageSearchView.vue:289-291,322-324`、`src/modules/licence/views/LicenceManageMaintainView.vue:213-215,250-252`、`src/modules/licence/components/LicenceHolderCards.vue:154-155`；回归：`licence-views.spec.ts` 2 例。
- [x] **非阻塞建议：持证人修改后刷新左栏公司树**：`handleSaveHolder` 成功后追加 `loadCompanyCateTree()`（旧 `Maintain.vue:1279`）。修复依据：`src/modules/licence/composables/useLicenceMaintain.ts:303-312`。
- [x] **附带修复**：`LicenceHolderCards.vue` 的 `<Document />` 图标按仓库惯例显式导入（`import { Document } from '@element-plus/icons-vue'`，先例见 `home/components/HomeInfoGrid.vue:38`），消除构建期未解析组件告警。
