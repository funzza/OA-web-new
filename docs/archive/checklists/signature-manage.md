# 任务核对表 T-0029：阶段 3 第三层第 10 卡 —— 电子签章管理（/signatureManagement/* 共 6 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0029` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0029-signature-manage` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0029`（唯一工作目录，自 `main@4f8d207b35e71aa186f2bdf4c112858c99c5c66c` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核无误，与任务卡一致） |
| **新前端模块目录** | `src/modules/signature/`（`types.ts`、`routes.ts`、`composables/signaturePure.ts`、`components/` 5 个弹窗、`views/` 5 个视图） |
| **新前端接口文件** | `src/api/signature/index.ts`（本卡独占；**未修改** `src/api/index.ts` 及其他 API 文件） |
| **后端对照** | `EsignSealController.java:157-323`、`SysOrgController.java:49-62`、`EsignSettingController.java:34-111`、`SealSettingController.java:30-96`、`EntitySettingController.java:35-89`、`EsignFlowController.java:38-149`、`DefSealInfoMapper.xml:14-44`、`ESignEntityMapper.xml:20-33`、`AbstractService.java:67-70`（均为只读对照，接口契约零改动） |
| **本表编写与勾选方式** | 先经两路只读调研（旧前端 6 个源码文件 + 后端 5 组 Controller/2 个 Mapper/1 个 Service 基类）整理行为基线，再按新实现逐项读取代码与旧源码比对勾选，条目后附新代码 `文件:行` 依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§九 差异说明」记录。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/signature/routes.ts` 导出路由数组**：导出 `signatureRoutes: RouteRecordRaw[]`，集中定义本卡 6 条路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/signature/routes.ts:11-49`（6 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行展开（与 T-0014~T-0028 惯例一致）；新实现依据：`src/app/router.ts:25`（`import { signatureRoutes } from '@/modules/signature/routes'`）、`src/app/router.ts:203-204`（注释 + `...signatureRoutes`，展开于 `...crmHrRoutes` 之后、兜底路由之前）；`git diff --stat` 实测该文件仅 `3 insertions`。
- [x] **并发零冲突**：本任务分支内**未修改** `docs/migration-ledger.md` 与 `docs/legacy-issues.md`，未修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`，未修改 `src/modules/` 下除 `signature/` 以外的目录，未修改 `src/api/index.ts`；`git status` 实测改动仅 `src/app/router.ts`、`src/components.d.ts`（构建自动生成的 `ElLink` 声明，先例见 T-0020/T-0024 合入提交）与三个新增目录（`src/api/signature/`、`src/modules/signature/`、`tests/unit/modules/signature/`）。
- [x] **根路由重定向（LI-104-①）**：`/signatureManagement` 重定向至 `/signatureManagement/SignRecord`（旧 `src/router/signatureManagement/index.js:10` 误跳 `/signatureManagement/index`，该子路由不存在）；新实现依据：`src/modules/signature/routes.ts:14-18`（`path: 'signatureManagement'`、`name: 'SignatureManagementRoot'`、`redirect: '/signatureManagement/SignRecord'`、`meta.title` 取任务卡 §3.1 的 `电子签章管理`）。
- [x] **5 条子路由路径/名称/标题逐条对齐**（路径大小写原样，与旧 `index.js:18-55` 一致）：新实现依据：`src/modules/signature/routes.ts:20-49`（`SignRecord`/签章记录、`SignSetting`/签章设置、`SealSetting`/印章设置、`EntitySetting`/签章主体设置、`SignFlowManage`/签章流程管理）。
- [x] **路由鉴权方式与旧一致**：`/signatureManagement` 不在 `src/core/permission/whitelist.ts` 的 46 条 `IGNORE_AUTH_PAGES` 白名单内（旧系统同样经菜单树鉴权），新路由走菜单匹配，无需改白名单（公共层禁改）；`meta` 不设 `skipMenuAuth`。
- [x] **LI-104 回归锚点**：根重定向与 6 条路由名称/标题由 `tests/unit/modules/signature/signature-pure.spec.ts` 路由 describe 断言（见 §十）。

---

## 三、`/signatureManagement/SignRecord` 签章记录（`views/SignRecordView.vue` + `components/AttachFileListDialog.vue`）

- [x] **路由与注册**：路径 `signatureManagement/SignRecord`、路由名 `SignRecord`、页面标题 `签章记录`；旧对照 `src/router/signatureManagement/index.js:18-25`、旧组件 `src/views/signatureManagement/SignRecord.vue`（353 行）；新实现依据：`routes.ts:20-24`。
- [x] **查询栏与初始参数**：签章申请人（输入）、申请人所属部门（下拉，`GET /sm/org/listOrg`）、关联流程类别（下拉，8 个合同流程 wfId 硬编码）、关联流程名称、关联项目名称、合同类别（下拉，9 项含旧版重复的"采购类合同"）、合同名称、申请时间起止（date）；初始参数 `{ pageNo: 1, pageSize: 10, createName: '', createOrgId: null, wfId: null, wfInstName: '', projectName: '', contractCategory: '', contractNum: '', contractName: '', startTime: null, endTime: null }`；旧对照 `SignRecord.vue:142-155`；新实现依据：`types.ts` `DEFAULT_SIGN_RECORD_QUERY`、`views/SignRecordView.vue:136-231`（查询栏）。
- [x] **后端强制字符串键（契约要点）**：后端 `EsignSealController.java:163-182` 对 `createName/wfInstName/projectName/contractCategory/contractNum/contractName` 直接 `.toString()`，任一键缺失即 NPE；新实现经纯函数恒传全部字符串键（含无 UI 入口的 `contractNum`，与旧 paramData 一致）；`createOrgId/wfId` 经 `toIdOrNull` 归一为 `number|null`（旧为 null，空串会触发后端 `(Long)` 强转 ClassCastException）；新实现依据：`composables/signaturePure.ts:100-133`（`toIdOrNull`/`buildSignRecordQuery`）。
- [x] **表格列（11 列）**：序号、签章申请人 `createManName`、申请部门 `createOrgName`、关联流程类别 `wfType`、关联流程名称 `wfInstName`（链接，12 字截断复刻旧 `truncate`）、关联项目名称 `projectName`（空显示 `/`）、合同类别 `contractCategoryName`、合同名称 `contractName`、申请日期 `createTime`、签章文件数量 `signFileNum`、原件（查看）、已签章文件（查看）；旧对照 `SignRecord.vue:200-214`；新实现依据：`views/SignRecordView.vue:241-289`。**旧 `field15`「操作」列为无模板空列，不迁移**（见 §九-5）。
- [x] **接口契约 —— 分页查询**：`POST /esignSeal/pageList`，请求体即上述全键载荷，响应 `MyPageHelp<SignatureInfo>`（`list/total/pageNo/pageSize/pages`）；旧对照 `SignRecord.vue:283`、后端 `EsignSealController.java:157-158`；新实现依据：`api/signature/index.ts:88-90`（`pageSignRecordApi`）。
- [x] **接口契约 —— 机构列表**：`GET /sm/org/listOrg`（无参数），响应 `OrgIdAndNameDto[]`（`orgId/orgName`），空库时后端返回 `data` 为 null，API 层归一为 `[]`；旧对照 `SignRecord.vue:335`、后端 `SysOrgController.java:49-62`；新实现依据：`api/signature/index.ts:99-102`。
- [x] **查看关联 OA 流程（LI-104-②）**：点击关联流程名称 → `buildSignFlowPath(row.wfId, row.wfInstId)` 映射后 `router.push`；8 个合同类 wfId 映射 `/flow/contractCachetApplyNew?wfInstId=`；**无匹配时不跳转**（旧 `:308-310` 会 push 拼接出的数字路径落入 404）；新实现依据：`views/SignRecordView.vue:83-88`、`composables/signaturePure.ts:84-98`；旧对照 `SignRecord.vue:297-311`。
- [x] **原件/已签署文件弹窗**：标题「原件列表」「已签署文件列表」，逐文件展示 `fileName` + 预览/下载；旧对照 `SignRecord.vue:116-134`；新实现依据：`components/AttachFileListDialog.vue`（OaDialog 仅保留取消，旧 footer「保存」无实际动作）、`views/SignRecordView.vue:90-101`。
- [x] **预览/下载链路**：预览 `buildOnlinePreviewUrl({ fileId, token, staffId, entId })` + `window.open(url, '_blank')`（token/staffId/entId 取自 `useAuthStore`，旧 `util.js:519-542 previewFile`）；下载先 `getFileNameApi(fileId)` 再 `buildNotLoginFilePreviewHashUrl(fileId, fileName)` + `window.open`（旧 `util.js:468-485 downLoadFile`，取名称失败回退空串）；新实现依据：`views/SignRecordView.vue:102-122`；仓库同链路先例 `modules/profile-entrust/views/MyProfileListView.vue:112-134`。
- [x] **LI-104-③ 页码重置**：点击查询/重置时将 `pageNo` 重置为 1（旧 `getData/resetData` 不重置页码，翻页后搜索结果可能为空页）；新实现依据：`views/SignRecordView.vue:62-72`（`handleSearch`/`handleReset`）。
- [x] **权限码**：旧页面零权限控制（全文无 `v-permission`），新实现同样不引入权限码。
- [x] **打印/导出行为**：**无**；旧 `SignRecord.vue` 全文无打印/导出代码；新实现同样无。

---

## 四、`/signatureManagement/SignSetting` 签章设置（`views/SignSettingView.vue`）

- [x] **路由与注册**：路径 `signatureManagement/SignSetting`、路由名 `SignSetting`、页面标题 `签章设置`；旧对照 `index.js:26-33`、旧组件 `SignSetting.vue`（274 行）；新实现依据：`routes.ts:26-30`。
- [x] **启用开关与卡片标题**：标题随状态展示「启用线上签章 / 停用线上签章」（旧 `:5-6` 同款条件标题）；开关展示启用状态；新实现依据：`views/SignSettingView.vue`（`el-card` header + `el-switch`）。
- [x] **接口契约 —— 启用状态查询**：`GET /esignSettingController/getEnableStatus`，响应布尔；空库时后端返回 `data` 为 null，API 层归一为 `false`；旧对照 `SignSetting.vue:169`、后端 `EsignSettingController.java:104-111`；新实现依据：`api/signature/index.ts:143-146`。
- [x] **接口契约 —— 启用状态切换**：`GET /esignSettingController/enableStatusSwitch`（服务端取反，无参数）；旧对照 `SignSetting.vue:164`、后端 `:85-103`；新实现依据：`api/signature/index.ts:153-155`。
- [x] **接口契约 —— 设置信息查询**：`GET /esignSettingController/getSettingInfo`；后端返回前将 `id/eSignAppId/eSignAppSecret/eSignHost/eSignOrgId` 置空（`:76-80`），仅主体三字段有效；空库直接返回 null，API 层归一为 `{}`（规避旧版 `res.data` 为 null 时 `settingInfo.signingEntity` 的 TypeError）；旧对照 `SignSetting.vue:176`、后端 `:66-83`；新实现依据：`api/signature/index.ts:162-165`。
- [x] **LI-104-③ 开关状态一致性**：开关改为受控绑定（`:model-value` + `@change`），**仅在后端接口返回成功后再更新本地状态，失败时保持原状态**（旧版 `v-model` 即时翻转，接口失败后开关与后端状态不一致）；新实现依据：`views/SignSettingView.vue:77-86`（`handleEnableChange`）。
- [x] **基础设置四字段与逐项保存**：易签宝应用ID/应用密钥/接口调用域名/企业ID，各带 修改/保存 切换，输入框 `readonly` 除非编辑态，placeholder「非管理员请勿修改,误操作请及时联系管理员」；保存时值非空则按旧契约**单键**提交 `baseSettingUpdate`，随后清空字段并退出编辑（复刻旧 `:194-204` 等四个 EditFinish，清空动作不依赖接口结果）；旧对照 `SignSetting.vue:19-69,191-250`、后端 `:34-51`；新实现依据：`views/SignSettingView.vue:88-110`、`api/signature/index.ts:172-174`。
- [x] **接口契约 —— 主体设置更新**：`POST /esignSettingController/entitySettingUpdate`，请求体 `{ signingEntity, transactor, transactorPhone }`；旧对照 `SignSetting.vue:260`、后端 `:53-64`；新实现依据：`api/signature/index.ts:181-183`。**旧模板中"经办人/经办人电话/签章主体"区块整体为注释态死代码（`signEntityEditFinish` 无入口），新实现不渲染该区块**（见 §九-10）；`init` 仍按旧行为并行调用 `getEnableStatus` 与 `getSettingInfo`（`views/SignSettingView.vue:60-75`）。
- [x] **D18 配色令牌化**：开关 `active-color`/`inactive-color` 由旧硬编码 `#13ce66`/`#ff4949`（旧 `:10-11`）改走设计令牌 `var(--green)`/`var(--red)`；新实现依据：`views/SignSettingView.vue`（`el-switch` 属性）。
- [x] **权限码/打印导出**：均无（旧同）。

---

## 五、`/signatureManagement/SealSetting` 印章设置（`views/SealSettingView.vue` + `components/SealSettingDialog.vue` + `components/EntityPickerDialog.vue`）

- [x] **路由与注册**：路径 `signatureManagement/SealSetting`、路由名 `SealSetting`、页面标题 `印章设置`；旧对照 `index.js:34-40`、旧组件 `SealSetting.vue`（437 行）；新实现依据：`routes.ts:32-36`。
- [x] **查询栏与初始参数**：印章编号、印章名称、印章类别（下拉，6 项：101 企业-公章/102 企业-人事专用章/103 企业-合同专用章/104 企业-财务专用章/105 企业-其他章/201 法人章）、所属公司/项目；初始参数 `{ pageNo: 1, pageSize: 10, sealCode: '', sealName: '', sealType: '', ownershipOfSeal: '', state: '' }`；旧对照 `SealSetting.vue:152-160`；新实现依据：`types.ts` `DEFAULT_SEAL_SETTING_QUERY`、`views/SealSettingView.vue:212-241`。
- [x] **LI-104-③ 页码重置**：点击查询/重置时将 `pageNo` 重置为 1（旧 `getData/resetData` 不重置）；新实现依据：`views/SealSettingView.vue:60-69`。
- [x] **接口契约 —— 分页查询**：`POST /sealSetting/pageList`，请求体 `{ pageNo, pageSize, sealCode, sealName, sealType, ownershipOfSeal, state }`，响应 `PageInfo<DefSealInfoExtend>`（行含 `createManName`/`relevanceEntityName` 两个扩展名称字段）；后端 Mapper 过滤 `delete_mark=0` + 可选四筛选项 + `state`；旧对照 `SealSetting.vue:362`、后端 `SealSettingController.java:85-96`、`DefSealInfoMapper.xml:14-44`；新实现依据：`api/signature/index.ts:244-246`。
- [x] **表格列（7 列）**：序号、印章名称 `sealName`、印章类别（`sealType` 经纯函数映射，未知回退「未知类型」，复刻旧 `transformedSealList`）、关联主体 `relevanceEntityName`、创建人 `createManName`、备注 `remark`、状态（`state==1` 已启用/已停用）；旧对照 `SealSetting.vue:257-266,294-303`；新实现依据：`views/SealSettingView.vue:253-272`、`composables/signaturePure.ts:309-323`。
- [x] **操作列 4 按钮**：编辑、关联签章主体、停用（`state==1` 时）/启用、删除；旧对照 `SealSetting.vue:59-65`；新实现依据：`views/SealSettingView.vue:273-297`。**旧版"选择"复选框列（`selectedItemsMap`/`selection-change`）无任何消费方，新实现不迁移**（见 §九-6）。
- [x] **接口契约 —— 新增/修改**：`POST /sealSetting/save`，请求体六字段（`sealCode/sealName/sealType/ownershipOfSeal/relevanceEntity/remark`），编辑态带 `seqId`（后端 `save:33-36` 凭 `seqId` 分流至 `doUpdate`）；新增与编辑均走 save（与旧 `onAddSealOk` 一致）；旧对照 `SealSetting.vue:342`、后端 `:30-48`；新实现依据：`components/SealSettingDialog.vue:67-92`、`composables/signaturePure.ts:260-277`、`api/signature/index.ts:255-257`。
- [x] **弹窗表单校验（任务卡 §3.2）**：印章编号、印章名称必填（规则取自旧弹窗 placeholder「请填入印章编号/请填入印章名称」；旧版零校验可直接提交空表单，新增为任务卡要求，见 §九-11）；仅校验通过且保存成功后才关窗并刷新；新实现依据：`components/SealSettingDialog.vue:67-92`、`composables/signaturePure.ts:216-228`。
- [x] **接口契约 —— 关联主体更新**：`POST /sealSetting/update`，请求体 `{ seqId, relevanceEntity }`（旧版回传整行，后端 `update` 为 `updateByPrimaryKeySelective`，仅传主键与变更字段数据库效果等价，见 §九-12）；旧对照 `SealSetting.vue:425`、后端 `:79-83`、`AbstractService.java:67-70`；新实现依据：`views/SealSettingView.vue:161-174`、`composables/signaturePure.ts:297-303`。
- [x] **接口契约 —— 停用/启用/删除**：`POST /sealSetting/{disable,enable,delete}`，请求体为**裸 id**（后端 `@RequestBody Long`）；确认文案逐字复刻旧版（「您确认要停用该印章嘛?」「您确认要启用该印章嘛?」「您确认要删除该印章信息嘛？」，`提示` + warning）；旧对照 `SealSetting.vue:374-403`、后端 `:56-77`；新实现依据：`views/SealSettingView.vue:95-151`、`api/signature/index.ts:273-293`。
- [x] **LI-104-③ 启停用状态一致性**：停用/启用/删除均**在接口返回成功后才刷新列表**，失败时行状态不变（不刷新、无成功提示，错误由 http 统一拦截器弹出）；新实现依据：`views/SealSettingView.vue:95-151`（三处 try/catch 守卫）。
- [x] **关联签章主体流程**：点击「关联签章主体」打开 `EntityPickerDialog`（复用 `POST /EntitySetting/pageList`，参数 `{ pageNo: 1, pageSize: 10 }`，与旧内嵌 EntitySetting 一致；旧版经 `seal-state="1"` 传参但 EntitySetting 未声明该 prop 为死属性，故列表实际不过滤启用状态，新实现同样不过滤）；行点选单选 → 确定回传 `seqId` → 父组件 `updateSealApi` + 提示「添加关联主体成功!」+ 刷新；旧对照 `SealSetting.vue:133-144,410-429`；新实现依据：`components/EntityPickerDialog.vue`、`views/SealSettingView.vue:152-174`。
- [x] **成功/提示文案**：「新建印章信息成功!」「印章信息修改成功!」「添加关联主体成功!」（旧 `:345,347,426` 原文）；新实现依据：`components/SealSettingDialog.vue:82-84`、`views/SealSettingView.vue:167`。
- [x] **权限码/打印导出**：均无（旧同）。

---

## 六、`/signatureManagement/EntitySetting` 签章主体设置（`views/EntitySettingView.vue` + `components/EntitySettingDialog.vue`）

- [x] **路由与注册**：路径 `signatureManagement/EntitySetting`、路由名 `EntitySetting`、页面标题 `签章主体设置`；旧对照 `index.js:41-48`、旧组件 `EntitySetting.vue`（320 行）；新实现依据：`routes.ts:38-42`。
- [x] **页面结构**：工具栏「添加」+ 表格；旧版**无查询栏**（`paramData` 仅 `pageNo/pageSize`），新实现同样不设查询栏，按仓库标准以 OaTable 提供分页（`pageNo` 随翻页变更，行为改进，见 §九-7）；新实现依据：`views/EntitySettingView.vue`（OaTable + `handlePaginationChange:47-52`）。
- [x] **表格列（7 列）**：序号、主体名称 `orgName`、经办人 `transactorName`、经办人电话 `transactorPhone`、录入人 `entryManName`（后端 `ESignEntityExtend` 扩展字段，Mapper 取 modifier/creator 用户名）、备注 `remark`、状态（已启用/已停用）；旧对照 `EntitySetting.vue:178-188`；新实现依据：`views/EntitySettingView.vue`（表格列）。**旧版"选择"列（☑/☐ + `onRowClicked` 单选）在独立路由页无消费方（`selectedItem` 仅被内嵌于 SealSetting 时经 ref 读取），新实现将该单选能力保留于 `EntityPickerDialog`，本页不迁移死列**（见 §九-8）。
- [x] **接口契约 —— 分页查询**：`POST /EntitySetting/pageList`（**路径保留大写 `/EntitySetting`**，与旧前端及后端 `@RequestMapping` 一致），请求体 `{ pageNo, pageSize }`，响应 `PageInfo<ESignEntityExtend>`；旧对照 `EntitySetting.vue:253`、后端 `EntitySettingController.java:78-89`；新实现依据：`api/signature/index.ts:340-342`。
- [x] **接口契约 —— 新增/修改**：`POST /EntitySetting/save`，请求体五字段（`orgId/orgName/transactorName/transactorPhone/remark`），编辑态带 `seqId`（后端凭 `seqId` 分流）；旧对照 `EntitySetting.vue:234`、后端 `:35-52`；新实现依据：`components/EntitySettingDialog.vue:68-92`、`composables/signaturePure.ts:279-294`。
- [x] **弹窗表单校验（任务卡 §3.2）**：主体名称、经办人、经办人电话必填（规则取自旧弹窗 placeholder「请输入主体名称 必填」等标注，旧 `:48,58,67`）；仅校验通过且保存成功后才关窗；新实现依据：`composables/signaturePure.ts:230-248`。
- [x] **接口契约 —— 停用/启用/删除**：`POST /EntitySetting/{disable,enable,delete}`，请求体为裸 id；确认文案逐字复刻（「您确认要停用该签章主体嘛?」「您确认要启用该签章主体嘛?」「您确认要删除该签章主体嘛？」）；旧对照 `EntitySetting.vue:261-291`、后端 `:55-76`；新实现依据：`views/EntitySettingView.vue:71-127`。
- [x] **LI-104-③ 启停用状态一致性**：停用/启用/删除仅在接口返回成功后才刷新列表，失败时行状态不变；新实现依据：`views/EntitySettingView.vue:71-127`。**旧版无查询栏，LI-104-③「点击搜索或重置时将 pageNo 重置为 1」条款对本页不适用**（见 §九-7）。
- [x] **成功文案**：「新建签章主体信息成功!」「签章主体信息修改成功!」（旧 `:237,239` 原文）；新实现依据：`components/EntitySettingDialog.vue:83-85`。
- [x] **权限码/打印导出**：均无（旧同）。

---

## 七、`/signatureManagement/SignFlowManage` 签章流程管理（`views/SignFlowManageView.vue` + `components/SignFlowDetailDialog.vue`）

- [x] **路由与注册**：路径 `signatureManagement/SignFlowManage`、路由名 `SignFlowManage`、页面标题 `签章流程管理`；旧对照 `index.js:48-55`、旧组件 `SignFlowManage.vue`（444 行）；新实现依据：`routes.ts:44-48`。
- [x] **查询表单**：签署状态复选框组（1 签署中/2 已完成/3 撤销/5 过期/7 拒签，默认五态全选）、流程发起时间范围（date 起止，默认当月 1 日至当天）、签署完成时间范围（datetime 起止，`value-format="YYYY-MM-DD HH:mm:ss"`）；**仅「搜索」无「重置」**（旧版同，OaSearchBar `:show-reset="false"`）；旧对照 `SignFlowManage.vue:1-57,150-166,235-241`；新实现依据：`views/SignFlowManageView.vue`（查询表单）、`composables/signaturePure.ts:193-211`（`buildDefaultSignFlowQuery`）。
- [x] **接口契约 —— 分页查询**：`POST /esignFlow/signFlowList`；载荷经纯函数组装：`pageNo/pageSize`（Integer）、`signFlowStatus`（数组）、`signFlowStartTimeFrom/To` 与 `signFlowFinishTimeFrom/To` 转毫秒时间戳（截止日取当天 23:59:00，复刻旧 `getData:374-388`）、`initiatorOrgId` 恒空串；后端 `buildFlowListQuery:169-185` 仅消费前五者，finish 时间与 `initiatorOrgId` 为旧前端冗余参数，按契约零改动保留；空响应（后端 `Result.success()` 无 data）API 层归一为空分页；旧对照 `SignFlowManage.vue:366-397`、后端 `EsignFlowController.java:38-54`；新实现依据：`composables/signaturePure.ts:147-176`、`api/signature/index.ts:481-487`。
- [x] **表格列（7 列）**：操作、签署流程状态 `flowStatusStr`、签署类别 `flowType`、签署主题 `flowTitle`、我方签章企业 `orgInitiatorName`（12 字截断复刻旧 `:77-79`）、发起时间 `flowStartTime`、完结时间 `flowEndTime`（后端无值时返回 `/`）；旧对照 `SignFlowManage.vue:211-223`；新实现依据：`views/SignFlowManageView.vue`（表格列）。
- [x] **操作列显隐**：查看（恒显）；催签、撤销仅 `flowStatus==1`（签署中）；解约仅 `flowStatus==2`（已完成）；旧对照 `SignFlowManage.vue:81-87`；新实现依据：`composables/signaturePure.ts:326-334`、`views/SignFlowManageView.vue`（操作列）。
- [x] **LI-104-③ 页码重置**：点击搜索时将 `pageNo` 重置为 1（旧 `search:301-303` 直接 `getData` 不重置）；新实现依据：`views/SignFlowManageView.vue:67-70`。
- [x] **接口契约 —— 流程详情**：`POST /esignFlow/signFlowDetail`，请求体为签章流程 ID（裸值，后端 `@RequestBody String`），响应 `SignFlowDetailVo`（含 `signers` 六列子表与两个附件列表）；旧对照 `SignFlowManage.vue:307`、后端 `:57-60,130-146`；新实现依据：`api/signature/index.ts:493-495`。
- [x] **详情弹窗结构**：标题「签署流程详情」，`el-descriptions :column="2"` 九项（签署流程主题/发起人/是否已解约/签署流程状态/签署截止时间/发起时间/完结时间/关联项目/关联OA流程）+ 签署方六列表（签署顺序/签署人/签署人电话/签署企业/签署状态/签署时间）+ 原件与已签章附件列表（各带预览/下载）；旧对照 `SignFlowDetailModal.vue:12-130`；新实现依据：`components/SignFlowDetailDialog.vue`。旧版先开空窗后回填（`isModalVisible` 在 then 外置真），新实现等待详情返回后打开（见 §九-14）。
- [x] **接口契约 —— 催办**：`POST /esignFlow/signFlowUrge`，裸 flowId；确认「您确认要向该条流程签署方发送催签短信么？」→ 提示「催签成功」→ 延迟 1s 刷新（复刻旧 `:319-330` 的 `setTimeout` 语义）；旧对照、后端 `:87-100`；新实现依据：`views/SignFlowManageView.vue:90-111`。
- [x] **接口契约 —— 撤销**：`POST /esignFlow/signFlowRevoke`，裸 flowId；确认「您确认要撤销该条签署流程么？」→ 提示「撤销成功」→ 延迟 1s 刷新；旧对照、后端 `:78-85`；新实现依据：`views/SignFlowManageView.vue:113-134`。
- [x] **接口契约 —— 发起解约**：`POST /esignFlow/initiateRescission`，裸 flowId，响应 `RescindFlowResponse`（`data.rescissionUrl`）；确认「您确认要解约该条合同么？ 确认后将为您跳转至e签宝平台签署解约协议。」→ `window.open(rescissionUrl)`；旧对照 `SignFlowManage.vue:348-363`、后端 `:108-127`；新实现依据：`views/SignFlowManageView.vue:136-169`、`api/signature/index.ts:520-522`。
- [x] **LI-104-② 详情弹窗关联 OA 流程跳转**：弹窗内「关联OA流程」链接上抛 `open-flow` 事件，父组件经 `normalizeHashPath(buildSignFlowPath(...))` 归一后 `window.open(router.resolve(normalized).href, '流程详情')`（旧 `SignFlowDetailModal.vue:201` 与 `SignFlowManage.vue:428` 硬编码 `window.open('#' + flowPath + wfInstId, '流程详情')`）；新实现依据：`components/SignFlowDetailDialog.vue:45-51`、`views/SignFlowManageView.vue:171-176`。
- [x] **附件预览/下载**：与签章记录同链路（`buildOnlinePreviewUrl` / `getFileNameApi` + `buildNotLoginFilePreviewHashUrl`）；旧对照 `SignFlowManage.vue:431-437`；新实现依据：`views/SignFlowManageView.vue:178-199`。
- [x] **权限码/打印导出**：均无（旧同）。

---

## 八、`LI-104` 处置专节（Owner 已裁定，依据 `docs/legacy-issues.md:144`）

- [x] **LI-104-① 根路由死重定向**：旧 `src/router/signatureManagement/index.js:10` 将 `/signatureManagement` 重定向至不存在的 `/signatureManagement/index`；新仓落实：`routes.ts:16` 重定向至 `/signatureManagement/SignRecord`；单测锚点：`signature-pure.spec.ts`「LI-104-①：根路由重定向至 /signatureManagement/SignRecord」用例（断言 `SignatureManagementRoot` 与 redirect 值）。
- [x] **LI-104-② 关联流程 `'#' + flowPath` 硬编码**：旧 `SignFlowManage.vue:428` 与 `SignFlowDetailModal.vue:201` 用 `window.open('#' + flowPath + wfInstId)`；新仓落实：纯函数 `normalizeHashPath`（剥离前导 `#`）+ `buildSignFlowPath`（wfId 映射）后 `router.resolve(normalized).href`（签章记录为同页 `router.push`）；单测锚点：`signature-pure.spec.ts` 两个 LI-104-② describe（含多 `#`/空白/空值/三类映射/无匹配空串）+ `signature-views.spec.ts`「LI-104-②：点击关联流程名称按归一化路径 push」「LI-104-②：详情弹窗关联 OA 流程链接走 router.resolve 归一化 href 新窗口」用例。
- [x] **LI-104-③-a 搜索页码重置**：签章记录、印章设置、签章流程管理三个带查询的视图，点击搜索/重置时 `pageNo = 1`；单测锚点：三个「翻页后点击查询 pageNo 重置为 1」用例（签章主体设置旧版无查询栏，条款不适用，见 §九-7）。
- [x] **LI-104-③-b 启停用状态一致性**：全局签章开关受控绑定，仅接口成功后才更新状态、失败保持原状；印章/主体停用启用删除仅在接口成功后才刷新列表，失败行状态不变；单测锚点：「LI-104-③：开关切换仅在后端返回成功后才更新状态」「开关切换失败时保持原状态」「停用接口失败时保持原状态（不刷新）」等用例。
- [x] **LI-104-③-c 表单校验隐患（任务卡 §3.2 要求落地）**：印章（编号/名称必填）与签章主体（主体名称/经办人/经办人电话必填）新增纯函数校验，必填规则取自旧弹窗 placeholder 标注；单测锚点：`signature-pure.spec.ts` 两个校验 describe（各档文案）+ 视图层「编号为空被拦截」「主体名称为空被校验拦截」用例。

---

## 九、任务卡 §4.1/§4.2 与旧源码差异说明（取舍依据：`AGENTS.md` §6「接口契约零改动」与 §7 即时对齐规则）

- [x] **1. hash 模式与任务卡表述差异（重要事实记录）**：任务卡 §4.2.2 与 `docs/legacy-issues.md:144` 表述「新仓为 History 路由模式，无 `#` 前缀」，与仓库现状不符——`src/app/router.ts:215` 实为 `createWebHashHistory`（MASTER-PLAN §4 明确「Vue Router 4（hash 模式）…保持 `#/xxx` 路径兼容」）。LI-104 修复目标不变且模式无关：`router.resolve(path).href` 在 hash 模式下返回 `#/path`，`window.open`/`push` 均正确；实现按仓库现状（hash）落地，纯函数本身不依赖模式。
- [x] **2. 根路由标题与父路由名**：根路由 `meta.title` 取任务卡 §3.1 规定的「电子签章管理」（旧 `index.js:15` meta.label 为「签章管理」）；父路由名按任务卡规定为 `SignatureManagementRoot`（旧为小写 `signatureManagement`）；5 条子路由名与旧逐字一致。
- [x] **3. 签章记录 `endTime` 键**：旧 `paramData` 的 `entTime`（`SignRecord.vue:154`）为永不被模板绑定的拼写死键（模板绑定 `param.endTime`），新实现不保留该死键，`endTime` 显式声明并随载荷发送。
- [x] **4. `contractNum` 恒传**：旧查询栏该输入框整体注释（`:43-45`），但 `paramData` 恒传空串且后端 `EsignSealController.java:181` 强制读取；新实现按契约零改动恒传（无 UI 入口）。
- [x] **5. 签章记录空操作列**：旧 `fields` 的 `field15`「操作」列（`:213`）无对应模板，渲染空单元格；新实现不迁移空列。
- [x] **6. 印章设置死复选框列**：旧「选择」列（`:46-52,258`）及 `selectedItemsMap`/`selectedItems`/`selection-change`  machinery 在路由页无消费方；新实现不迁移。
- [x] **7. 签章主体设置无查询栏与分页**：旧版无查询栏/重置（LI-104-③ 页码重置条款对本页不适用）且无分页器（仅能查看第 1 页 10 条）；新实现按仓库标准以 OaTable 提供分页（行为改进，`pageNo` 随翻页变更）。
- [x] **8. 签章主体设置死选择列**：旧「选择」列 ☑/☐ 与 `onRowClicked`/`updateSelection` 单选仅在组件被 SealSetting 内嵌时有消费方；新实现将单选能力保留于 `EntityPickerDialog`（radio 列 + 行点选），独立路由页不迁移死列。
- [x] **9. 弹窗标题与占位文案修正（D17 先例）**：旧签章主体弹窗标题恒为「添加印章」（`EntitySetting.vue:32`，复制残留）且账号ID占位为「请输入印章编号 选填」（`:39`）；新实现标题按主键区分「添加签章主体/编辑签章主体」、占位修正为「请输入账号ID 选填」；印章弹窗标题同样按主键区分「添加印章/编辑印章」（旧恒为「添加印章」）。均按 D17 文案笔误修复先例处理并在 §十二登记。
- [x] **10. 签章设置主体区块**：旧模板「经办人/经办人电话（接收签章通知）/签章主体」整体注释（`SignSetting.vue:81-116`），`signEntityEditFinish` 无入口；新实现不渲染该区块，但 `entitySettingUpdate` 接口按任务卡 §4.1.2 定义（`api/signature/index.ts:181-183`），`init` 保留旧双调用行为。
- [x] **11. 表单校验为新增能力**：旧印章/主体弹窗零校验可直接提交空表单；按任务卡 §3.2/§6.4 要求新增纯函数校验，必填规则取自旧弹窗 placeholder 标注（不构成业务规则变更，仅拦截旧版可提交的空表单）。
- [x] **12. 保存载荷收敛（同端点同字段）**：旧编辑回传整行（含 `createTime` 等只读字段）至 `/sealSetting/save`、旧关联主体回传整行至 `/sealSetting/update`；新实现按后端 `updateByPrimaryKeySelective` 语义仅传主键与业务字段（端点、方法、字段名均不变，数据库效果等价）；`relevanceEntity` 空串归一为 `null`（后端列为 BIGINT，旧版传空串依赖数据库宽松转换）。
- [x] **13. 默认时间串零填充**：旧默认 `'2026-11-1'`/`'2026-11-09'` 未补零（`SignFlowManage.vue:151-152`）；新实现零填充（`buildDefaultSignFlowQuery`），仅影响日期选择器展示与解析，载荷均为毫秒时间戳与旧一致。
- [x] **14. 详情弹窗打开时序**：旧版 `showFlowDetail` 先置 `isModalVisible = true` 再回调填（先显空窗）；新实现等待详情返回后打开。
- [x] **15. 解约地址缺失防御**：旧版 `window.open(res.data.data.rescissionUrl)` 在地址缺失时打开空白页；新实现地址缺失时 `ElMessage.warning` 提示（接口业务失败已由 http 拦截器统一提示）。
- [x] **16. 旧自定义页码跳转框**：旧签章记录/签章流程管理页自带「页码输入 + 跳转」框（`SignRecord.vue:99-106` 等）；新实现统一由 OaTable 的 `el-pagination` jumper 承担，功能等价。
- [x] **17. 查询交互统一**：旧版查询/重置按钮即时触发（部分页 `@input` 逐字触发）；新实现按仓库标准模式统一为 OaSearchBar 查询/重置 + 回车查询（placeholder 与筛选项全部保留；签章流程管理按旧版仅保留查询）。
- [x] **18. 未匹配 wfId 守卫**：旧 `showFlow` 在 wfId 无匹配时仍 `push`/`window.open` 拼接出的数字路径（落入 404/空白）；新实现 `buildSignFlowPath` 返回空串时守卫不跳转。
- [x] **19. 空值归一（防御旧版崩溃）**：`listOrg`（空库返回 null）、`getEnableStatus`（空库 null）、`getSettingInfo`（空库返回 null，旧版会 TypeError）、`signFlowList`（空响应 null，旧版会 TypeError）均在 API 层归一；旧前端同场景会抛未捕获异常。
- [x] **20. LI-022 联动确认**：拖章定位功能后端已下线（`docs/legacy-issues.md:62` 已裁定不实现），本模块 5 页均无拖章定位相关内容，未引入。

---

## 十、单元测试覆盖清单（按两个 spec 实际用例勾选）

**`tests/unit/modules/signature/signature-pure.spec.ts`（实际 42 条用例，全部通过）**

- [x] LI-104-② `normalizeHashPath`：单 `#`/无 `#`/多 `#` 与空白/空值归一（`:41-73`）
- [x] LI-104-② `buildSignFlowPath`：8 个合同 wfId 映射、员工合同签申 wfId 映射、字符串数字宽松比较、无匹配空串（`:75-99`）
- [x] `toIdOrNull`：空串/null/undefined → null、数字与数字串转换、非法值 → null（`:101-113`）
- [x] `buildSignRecordQuery`：初始全键载荷（六字符串键恒传 + 双 id 为 null）、筛选值参与载荷（`:115-159`）
- [x] `buildSealSettingQuery`：全字段透传（`:161-173`）
- [x] `buildSignFlowListParams`：起止毫秒转换与截止日 23:59:00、完结时间毫秒、空值空串、状态数组复制不改入参（`:175-227`）
- [x] `buildDefaultSignFlowQuery`：默认五态与当月 1 日~当天、补零（`:229-249`）
- [x] `validateSealForm`：编号空/名称空与纯空白/齐备通过（`:251-275`）
- [x] `validateEntityForm`：三档必填文案与齐备通过（`:277-301`）
- [x] `buildSealSavePayload`：新增六字段无 seqId 且关联主体空串归 null、编辑带 seqId、数字保留（`:303-333`）
- [x] `buildEntitySavePayload`：新增五字段、编辑带 seqId（`:335-353`）
- [x] `buildSealRelevancePayload`：主键 + 变更字段（`:355-359`）
- [x] `resolveSealTypeName`：六类映射、字符串数字、未知/空值回退（`:361-373`）
- [x] 启停用状态与操作显隐：`isEnabledState`/`formatEnableState`/催办撤销/解约（`:375-391`）
- [x] `truncateText`：超长截断、未超长、空值归一（`:393-403`）；`formatDateValue` 补零（`:405-411`）
- [x] 路由回归：LI-104-① 根重定向、6 条路由名称/标题逐条对齐、签署状态选项对齐（`:413-468`）

**`tests/unit/modules/signature/signature-views.spec.ts`（实际 35 条用例，全部通过）**

- [x] 签章记录（7 条）：初始全键契约载荷 + 机构下拉；LI-104-③ 翻页后查询 pageNo 重置；重置回默认；LI-104-② 关联流程名称按归一化路径 push；LI-104-② 无匹配不跳转；原件弹窗与预览通道；已签文件下载先取文件名（`:79-233`）
- [x] 签章设置（5 条）：初始化双调用与启用态展示；停用态隐藏表单主体；LI-104-③ 开关成功后才更新状态；LI-104-③ 开关失败保持原状态；基础设置 修改→保存 单键提交并清空退编辑（`:235-336`）
- [x] 印章设置（9 条）：初始契约参数与类别/状态映射；LI-104-③ 页码重置；新增空编号拦截不关窗；新增六字段提交成功后关窗刷新；编辑回填按 seqId 提交；停用/启用/删除确认文案与裸 id 接口并刷新；LI-104-③ 停用失败不刷新；关联签章主体选行后按主键+变更字段更新并提示（`:338-556`）
- [x] 签章主体设置（6 条）：初始仅 pageNo/pageSize；新增主体名称为空拦截；新增五字段提交刷新；编辑回填按 seqId 提交；停用/启用/删除确认文案与裸 id；LI-104-③ 停用失败不刷新（`:558-730`）
- [x] 签章流程管理（8 条）：初始默认五态 + 当月毫秒时间戳；LI-104-③ 搜索页码重置；详情弹窗渲染九项/签署人/附件；催办确认 + toast + 延迟 1s 刷新；撤销确认 + toast + 延迟 1s 刷新；解约确认后打开 e签宝地址；LI-104-② 详情弹窗关联流程走 router.resolve 归一化 href（`:732-963`）

---

## 十一、门禁清单（在任务 worktree 内实跑回填）

- [x] `pnpm typecheck`：退出码 **0**（注：根 `tsconfig.json` 为 `files: []` + 项目引用，该命令实际纳入 0 个文件，真实类型门禁由 `pnpm build` 的 `vue-tsc -b` 承担，详见 §十二-8）
- [x] `pnpm lint`：退出码 **0**（0 error；3 个 warning 均为 T-0020 既有文件 `src/modules/info/views/InfoDetailView.vue` 的 `v-html` 提示，非本卡文件）
- [x] `pnpm format:check`：退出码 **0**
- [x] `pnpm check:colors`：退出码 **0**（扫描 392 个文件，未发现硬编码色值）
- [x] `pnpm test:unit`：退出码 **0**（68 个测试文件、**1300** 条用例全部通过，含本卡 `signature-pure.spec.ts` 42 条 + `signature-views.spec.ts` 35 条）
- [x] `pnpm build`：退出码 **0**（内含 `vue-tsc -b`；曾报 2 处类型错误——el-option value 可 undefined 与测试入参宽度不足——已修复后通过）
- [x] `pnpm verify`：退出码 **0**（串联 typecheck → lint → format:check → check:colors → test:unit → build 全绿）

---

## 十二、旧代码疑似问题候选、行为差异观察项与知识沉淀（只登记不擅改，供 Owner 裁定）

1. **签章主体弹窗标题与账号ID占位复制残留（已在本次迁移中按 D17 先例修正）**：旧 `EntitySetting.vue:32` 标题恒为「添加印章」、`:39` 账号ID占位为「请输入印章编号 选填」；印章弹窗旧标题编辑态亦恒为「添加印章」。已按主键区分标题并修正占位，在此登记备查。
2. **签章主体旧版仅可见第 1 页（已在本次迁移中改善）**：旧 `EntitySetting.vue` 无分页器，主体超过 10 条时第 2 页起不可达；新实现以 OaTable 提供标准分页。
3. **印章「关联主体」输入框为自由文本**：旧 `SealSetting.vue:114` 关联主体为文本输入（后端 `relevance_entity` 为 BIGINT，非数字串将 400）；新实现保留输入框（契约兼容）并以占位文案引导走「关联签章主体」弹窗选择。
4. **签章设置基础字段服务端不回显**：后端 `EsignSettingController.java:76-80` 返回前将 appId/secret/host/orgId 置空，故四字段恒以空串起步、保存后即清空（旧版同一行为）；如需回显需后端调整，未擅改。
5. **签章流程冗余参数**：`signFlowFinishTimeFrom/To` 与 `initiatorOrgId` 后端 `buildFlowListQuery` 不消费（`EsignFlowServiceImpl.java:169-185`），旧前端原样发送；新实现按契约零改动保留。
6. **签章记录申请时间截止日语义**：后端 `EsignSealController.java:191-195` 将 `endTime` 按 `yyyy-MM-dd` 解析为当天 00:00:00，与 `createTime` 比较时当天稍晚的记录会被排除（`before/after` 判定）；属后端语义，前端未擅改，建议联调确认。
7. **LI-022 联动确认**：拖章定位功能已下线（`docs/legacy-issues.md:62` 已裁定），本模块无相关内容，未实现。
8. **仓库工程配置问题（沿用 T-0017/T-0024 登记，本轮复现）**：`pnpm typecheck`（`vue-tsc --noEmit`）因根 `tsconfig.json` 为 `files: []` + 项目引用而实际纳入 0 个文件（`--listFilesOnly` 实证），真实类型检查仅由 `pnpm build` 的 `vue-tsc -b` 承担；本卡 2 处类型错误即由 build 门禁捕获而非 typecheck。属工程配置层问题，建议单独成卡评估。
9. **`src/components.d.ts` 为构建自动生成产物**：本卡引入 `el-link` 后该文件新增 1 行 `ElLink` 声明（`vite build` 的 unplugin-vue-components 生成），与 T-0020/T-0024 合入提交同样携带该文件更新的先例一致；非手写改动。
10. **jsdom 测试环境说明**：el-switch 的 DOM 点击可触发 `change` 事件（本卡开关用例即以此驱动）；el-form `validate()` 在 teleport 弹窗内不生效的已知问题（T-0024 §十二-8 登记）本卡以纯函数校验模式规避。

> 本卡 5 个页面在旧源码中均无打印/导出能力，无需就此登记问题。
