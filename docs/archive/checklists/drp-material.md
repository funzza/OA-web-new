# 进销存物资与材料库管理迁移核对表（T-0027）

> **任务卡**：`docs/tasks/T-0027.md`
> **任务分支**：`feat/T-0027-drp-material`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0027`
> **参照旧前端基准 commit**：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（只读路径 `D:\hf-project\oa\frontend`，`master` HEAD 实测一致）
> **新仓基线 commit**：`4f8d207b35e71aa186f2bdf4c112858c99c5c66c`（`main`）
> **路由范围**：`/drp/*` 8 条 + `/material/*` 5 条，共 **13 条**
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。

---

## 一、路由与页面清单

| # | 路由路径 | 路由名称 | 页面标题 | 旧前端文件（实测路径:行） | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/drp` | `DrpRoot` | 进销存管理 | `src/router/drp/index.js:9-19`（根仅 router-view 容器，无 redirect） | 重定向至 `/drp/goodsTypeSettings`（`LI-102①`） | [x] |
| 2 | `/drp/goodsTypeSettings` | `DrpGoodsTypeSettings` | 物资类别设置 | `src/views/drp/GoodsTypeSetting.vue`（242 行） | `src/modules/drp-material/views/GoodsTypeSettingsView.vue` | [x] |
| 3 | `/drp/goodsEdit` | `DrpGoodsEdit` | 物资新增与编辑 | `src/views/drp/GoodsEdit.vue`（198 行） | `src/modules/drp-material/views/GoodsEditView.vue` | [x] |
| 4 | `/drp/goodMaintain` | `DrpGoodsMaintain` | 物资盘点与维护 | `src/views/drp/GoodsMaintain.vue`（355 行） | `src/modules/drp-material/views/GoodsMaintainView.vue` | [x] |
| 5 | `/drp/goodsSearch` | `DrpGoodsSearch` | 物资盘点及查询 | `src/views/drp/GoodsSearch.vue`（256 行） | `src/modules/drp-material/views/GoodsSearchView.vue` | [x] |
| 6 | `/drp/goodsbaseadd` | `DrpGoodsBaseAdd` | 物资入库 | `src/views/drp/NewGoodsbaseAdd.vue`（656 行） | `src/modules/drp-material/views/GoodsBaseAddView.vue` | [x] |
| 7 | `/drp/storeRecord` | `DrpStoreRecord` | 物资出入库记录 | `src/views/drp/StoreRecord.vue`（838 行） | `src/modules/drp-material/views/StoreRecordView.vue` | [x] |
| 8 | `/drp/outStore` | `DrpGoodsOutStore` | 物资出库 | `src/views/drp/GoodsOutStore.vue`（210 行） | `src/modules/drp-material/views/GoodsOutStoreView.vue` | [x] |
| 9 | `/material` | `MaterialRoot` | 材料库 | `src/router/material/index.js:5-19`（`redirect` 被注释于 :8） | 重定向至 `/material/catalog`（`LI-102①`） | [x] |
| 10 | `/material/catalog` | `MaterialCatalog` | 材料字典 | `src/views/material/MaterialCatalog.vue`（778 行） | `src/modules/drp-material/views/MaterialCatalogView.vue` | [x] |
| 11 | `/material/category` | `MaterialCategory` | 材料类别 | `src/views/material/MaterialCategory.vue`（305 行） | `src/modules/drp-material/views/MaterialCategoryView.vue` | [x] |
| 12 | `/material/suppliers` | `MaterialSuppliers` | 供应商目录 | `src/views/material/MaterialSuppliers.vue`（330 行） | `src/modules/drp-material/views/MaterialSuppliersView.vue` | [x] |
| 13 | `/material/decompose` | `MaterialDecompose` | 材料分解表 | `src/views/material/MaterialDecompose.vue`（297 行） | `src/modules/drp-material/views/MaterialDecomposeView.vue` | [x] |

**任务卡 §3.1 路径差异说明**：任务卡列出的旧文件路径形如 `src/views/drp/goods_edit/GoodsEdit.vue`（345 行）等带子目录，实测旧仓为扁平结构 `src/views/drp/GoodsEdit.vue`（198 行）；`GoodsMaintain.vue` 355 行、`GoodsSearch.vue` 256 行、`NewGoodsbaseAdd.vue` 656 行、`StoreRecord.vue` 838 行、`GoodsOutStore.vue` 210 行、`GoodsTypeSetting.vue` 242 行。本核对表一律以**实测路径:行**为准。`docs/legacy-issues.md` `LI-102` 行亦引用带子目录路径，属台账既有笔误，本卡按并发约定不修改该文件。

**标题差异说明**：页面标题按任务卡 §3.1（如「物资盘点及查询」），与旧 `meta.label`（「物资查询」）不同处以任务卡为准。

---

## 二、物资类别设置（`/drp/goodsTypeSettings`）

对照旧 `src/views/drp/GoodsTypeSetting.vue:1-242`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 工具栏 | `:9-17` | 添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新 共 7 个按钮 | [x] |
| 树结构 | `:21` `:77-84` | 根节点「物资类别」`typeId='0'` 不可选中；`formtTreeData` 映射 `subTypes`→`children`、`title=typeName`、`halfcheck` | [x] |
| 树选中 | `:208-215` | 仅 `typeId > 0` 可选中，根节点点击清空选中 | [x] |
| 展开/折叠 | `:221-235` | 重新请求并以 `expanded` 标志重格式化（新仓经 `expandAll` + `:key` 重挂载，见第七节） | [x] |
| 新增顶级 | `:162-166` `:115-125` | 弹窗标题「物资类别新增【顶级物资类别】」，`upTypeId=0` | [x] |
| 新增子级 | `:120-124` | 标题「物资类别新增【上级类型：X】」，`upTypeId=selectedMenu.typeId` | [x] |
| 编辑 | `:131-135` `:153-159` | 标题「物资类别编辑」，修改 `selectedMenu.typeName` | [x] |
| 删除 | `:136-152` | 确认文案「您确认删除物资类别【X】吗？」，成功后清空选中并刷新 | [x] |
| 空名校验 | `:167-171` | 「请输入物资类别名称」，`event.preventDefault()` 保持弹窗打开 | [x] |
| 接口 | `src/store/modules/drp/index.js:10-32` | `GET /drp/goodstype/typeTree|save|update|remove`（均为 GET + 查询参数） | [x] |
| 成功提示 | `:145,181,196` | 「删除成功！」「保存成功！」「修改成功！」 | [x] |

---

## 三、物资新增与编辑（`/drp/goodsEdit`）

对照旧 `src/views/drp/GoodsEdit.vue:1-198` + `src/views/drp/drpManage/GoodShopEdit.vue:1-363`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 工具栏 | `:8-11` | 添加 / 保存 / 删除；保存与删除在无勾选时禁用 | [x] |
| 表格列 | `:81-91` | 勾选 / 商品名称 / 商品类别 / 单价(元) / 单位 / 数量 / 仓库名称 / 入库时间 / 备注 | [x] |
| 勾选 | `:117-134` | 单选切换后重算 `indexs`（勾选项集合） | [x] |
| 添加弹窗 | `GoodShopEdit.vue:5-73` | 物资类别（内联树选择）/ 物资名称 / 单价 / 单位 / 数量 / 仓库名称 / 入库时间 / 备注 / 物资图片 | [x] |
| 必填 | `GoodShopEdit.vue:132-156` | 类别「商品类别不能为空」、名称「商品名称不能为空」、单价「商品单价不能为空」 | [x] |
| 仓库名称 | `:88` | 列取 `entrepot` 键（旧 `{ key: 'entrepot', label: '仓库名称' }`），与保存体字段一致 | [x] |
| 添加入队 | `:144-147` | 弹窗确认后 `push` 到本地列表（不入库） | [x] |
| 保存 | `:168-193` | 勾选项 `entrepotDate` 经 `formatTimeStamp` 转时间戳，`POST /drp/goodsbase/save`（**数组体**，旧 `GoodsEdit.vue:170-179` 原样保留；与后端单对象 `@RequestBody GoodsbaseDto` 的冲突已作为候选旧问题上报，见第十四节）；成功后移除已保存行 | [x] |
| 删除 | `:153-166` | 仅移除本地未保存行，**不调用接口**（旧行为原样保留） | [x] |
| 入库时间 | `GoodShopEdit.vue:49` | 旧用 `<vue-datepicker-local>`（已注册）；新仓统一 `<el-date-picker value-format="YYYY-MM-DD">` | [x] |
| 图片上传 | `GoodShopEdit.vue:57-67,320-337` | 上传 / 预览 / 下载 / 删除，`fileInfos` 随保存体提交 | [x] |

---

## 四、物资盘点与维护（`/drp/goodMaintain`）

对照旧 `src/views/drp/GoodsMaintain.vue:1-355`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 布局 | `:3-9` | 左类别树（lg=3）+ 右内容（lg=9） | [x] |
| 查询条件 | `:12-22` | 物资名称、余量查询 | [x] |
| 余量选项 | `:184-190` | 全部'' / 50-100'1' / 20-50'2' / 10-20'3' / 小于等于0'4' | [x] |
| 按钮 | `:23-26` | 查询 / 重置 / 导出 / 校正数据 | [x] |
| 表格列 | `:161-178` | 物资名称 / 商品类别 / 单价(可排序) / 单位 / 首次录入数量 / 入库总数量 / 出库总数量 / 余量 / 盘点数量 / 仓库名称 / 二维码 / 操作 | [x] |
| 二维码 | `:40-42` `:203-207` `:322-327` | 按钮「二维码」+ 弹窗预览 `/dlfile/imgGoods/{goodsId}.jpg` | [x] |
| 盘点操作 | `:43-46` `:274-295` | 「物资盘点」弹窗 → `POST /drp/goodsbase/update`，**仅传 goodsId/price/num/physical** | [x] |
| 分页 | `:49-66` | 上页/下页 + 页码输入 + 跳转按钮（越界禁用）+ 「N条/页 \| 共 M 条」 | [x] |
| 分类联动 | `:250-256` | 树点击置 `typeId`、`cateName`，回第 1 页 | [x] |
| 导出 | `:329-337` | `/drp/goodsbase/outOutputGoods`，参数与 `obj2String(param)` 同键（含 `pageNo/pageSize`） | [x] |
| 校正数据 | `:343-349` | `GET /drp/goodsbase/correctionData`，提示「数据修正成功！」 | [x] |
| `isGoOk` | `:200-202` | `toPage <= pages && toPage >= 1` | [x] |

---

## 五、物资盘点及查询（`/drp/goodsSearch`）

对照旧 `src/views/drp/GoodsSearch.vue:1-256`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 布局 | `:3-9` | 左类别树 + 右内容 | [x] |
| 查询 | `:12-16` | 物资名称 + 查询 / 重置 | [x] |
| 表格列 | `:145-156` | 商品名称 / 商品类别 / 单价(可排序) / 单位 / 数量 / 仓库名称 / 入库时间 / 入库人 / 二维码 / 备注 | [x] |
| 分页 | `:39-56` | 同物资盘点页 | [x] |
| 二维码 | `:34-36` `:173-177` `:219-224` | 同上 | [x] |
| 接口 | `:191` | `GET /drp/goodsbase/info` | [x] |
| 死控件清理 | `:17-21` | 旧存在第二个**无 `v-model`** 的「物资名称」输入框，新仓不再渲染 | [x] |
| 死方法清理 | `:205-210` `:227-232` | 旧 `reloadData` 重复定义两次（后者覆盖前者，内容相同），新仓仅一份 | [x] |

---

## 六、物资入库（`/drp/goodsbaseadd`）

对照旧 `src/views/drp/NewGoodsbaseAdd.vue:1-656`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询条件 | `:5-45` | 物资名称 / 物资类别 / 库存量 / 所在仓库 / 入库人，共 5 项 | [x] |
| 类别下拉 | `:463-482` | 仅收录 `isLeaf===1` 或无子级节点 | [x] |
| 库存量 | `:19-23` | 有库存'1' / 无库存'0'（后端 `info` 将 `'0'` 映射为 `'2'`） | [x] |
| 仓库字典 | `:378-380` | `getDictValByKeyCode('entrepot')` | [x] |
| 入库人 | `:457-461` | `GET /drp/instore/getOperatorList` | [x] |
| 工具栏 | `:52-54` | 添加 | [x] |
| 表格列 | `:237-248` | 商品名称 / 商品类别 / 单价(可排序) / 单位 / 余量 / 仓库名称 / 入库时间 / 入库人 / 备注 / 操作 | [x] |
| 余量标红 | `:60-63` | `allNum <= 0` 时红色 | [x] |
| 操作 | `:64-69` | 编辑 / 删除 / 入库 | [x] |
| 新增/修改 | `:529-565` | 表单校验 → `goodsId` 有值走 `POST /drp/goodsbase/update`，否则 `POST /drp/goodsbase/save`（**单对象**提交，对齐后端 `@RequestBody GoodsbaseDto`）；`entrepotDate` 经 `formatTimeStamp` 转时间戳；`fileInfos` 随提交 | [x] |
| 删除 | `:584-593` | 确认「您确认删除该条信息吗？」→ `GET /drp/goodsbase/deleteGoodsbaseInfo?goodsId=` | [x] |
| 入库 | `:594-628` | 弹窗「入库数量」+ 备注 → `POST /drp/instore/save`，`storeType` 固定 `0` | [x] |
| 分页 | `:72-88` | 同上 | [x] |
| `debugger` 清理 | `:596` | 旧残留 `debugger` 语句，新仓不携带 | [x] |
| 查询参数 | `:192-201` | `goodsName/selectedType/inStock/entrepot/operator/typeId/pageNo/pageSize` | [x] |

---

## 七、物资出库（`/drp/outStore`）

对照旧 `src/views/drp/GoodsOutStore.vue:1-210` + `src/views/drp/list/GoodsInfoGrid.vue:1-250`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 工具栏 | `:7-10` | 添加 / 保存（无数据时保存禁用） | [x] |
| 领用部门 | `:22-27` `:187-190` | 必填，为空提示「请填写领用部门！」 | [x] |
| 领用人 | `:16-21` | 旧已注释，新仓不渲染 | [x] |
| 表格列 | `:99-108` | 序号 / 物资名称 / 单价 / 单位 / 库存数量 / 领用数量(可编辑) / 操作 | [x] |
| 选物资弹窗 | `:44-46` | `GoodsInfoGrid`（查询 + 分页 + 多选 + 行点击回传勾选集合） | [x] |
| 关键字查询 | `GoodsInfoGrid.vue:76` `:176` | `onSearch` 将输入框关键字同步进 `param.goodsName` 后再请求 | [x] |
| 勾选回传 | `GoodsInfoGrid.vue:231-234` `:146-152` | 行点击 emit `(row, selectLists)`；`neckNum` 置 0、`note` 置 '' | [x] |
| 去重合并 | `:154-171` | `selectGoodsList.length > saveGoodsList.length` 时按 `goodsId` 去重入队 | [x] |
| 删除行 | `:176-182` | 确认「您确认删除该条数据吗？」后 `splice` | [x] |
| 保存 | `:184-204` | `POST /drp/outstore/save`，体 `{ receiver, receiverDept, lists }`；成功后清空列表与勾选 | [x] |
| 备注列 | `:106` `:35-37` | 旧备注列被注释、插槽为死代码 → 新仓不展示备注列（如实保留） | [x] |
| 出库库存校验 | 任务卡 §4.1.2 | 领用数量不得大于当前库存（旧前端无此前置校验，按任务卡授权补齐） | [x] |

---

## 八、物资出入库记录（`/drp/storeRecord`）

对照旧 `src/views/drp/StoreRecord.vue:1-838`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 模式切换 | `:5-10` `:786-789` | 入库记录 / 出库记录，切换即重置查询条件并重查 | [x] |
| 查询条件 | `:14-47` | 物资名称 + 入库人/出库人；出库模式追加领用部门 + 起 + 止 | [x] |
| 导出按钮 | `:43-45` | 入库导出（storeType=1）/ 出库导出 / 费用归属情况导出（storeType=2） | [x] |
| 左类别树 | `:50-56` `:769-785` | 树点击置 `typeId`/`cateName`，回第 1 页 | [x] |
| 入库台账列 | `:231-244` | 商品名称 / 单价(可排序) / 单位 / 入库数量 / 余量 / 仓库名称 / 入库时间 / 入库人 / 备注 / 操作 | [x] |
| 出库台账列 | `:246-259` | 商品名称 / 单价(可排序) / 单位 / 领用数量 / 余量 / 出库时间 / 仓库名称 / 领用部门 / 操作 | [x] |
| 退货角标 | `:70-73` `:86-89` | `num(returnNum)` / `neckNum(returnNum)`，红色可点击查看退货详情 | [x] |
| 时间格式 | `:63` `:84` | `yyyy-MM-dd hh:mm:ss` | [x] |
| 分页 | `:96-112` | 同上 | [x] |
| 入库退货弹窗 | `:131-145` `:592-607` `:644-661` | 商品名称只读 + 退货数量（占位「退货数量应为 1~X」）+ 备注；`POST /drp/instore/update` | [x] |
| 出库退货弹窗 | `:115-129` `:610-642` | 同上，`POST /drp/outstore/update` | [x] |
| 退货校验 | `:663-699` | 备注必填「请检查是否填写备注！」；数量 `1 ~ num+returnNum` | [x] |
| 退货详情弹窗 | `:148-154` `:792-806` | `POST /drp/{instore,outstore}/getReturnInfo`（**数组体**）；列：数量/备注/退货时间/退货人/操作 | [x] |
| 删除记录 | `:721-743` | `GET /drp/instore/deleteinstore?inStoreId=` / `GET /drp/outstore/deleteoutstore?outStoreId=` | [x] |
| 删除退货 | `:745-767` | `GET /drp/{instore,outstore}/deleteReturnOperation` | [x] |
| 起止联动 | `:462-479` | 开始晚于结束 → 清空并提示「开始时间不能晚于结束时间」；反之「结束时间不能早于开始时间」 | [x] |
| 费用归属导出 | `:554-571` | 起止必须成对，否则「请先选择时间范围!」；仅传 `startTime`/`endTime` | [x] |
| 查询参数 | `:184-194` `:523-534` | `goodsName/userName/typeId/pageNo/pageSize/startTime/endTime/storeType/receiverDept`；起止格式化 `yyyy-MM-dd` | [x] |
| 取消缺陷修复 | `:116` `:132` | 旧 `@cancel` 绑定 `outUpdateCancel`/`inUpdateCancel` **两个未定义方法**，点击取消即抛错；新仓由 `OaDialog` 统一处理取消 | [x] |

---

## 九、材料字典（`/material/catalog`）

对照旧 `src/views/material/MaterialCatalog.vue:1-778`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 模式切换 | `:3-14` | 「导入数据」（标准目录）/「待批改信息」 | [x] |
| 标准目录列 | `:39-93` | 选择(可选) / 材料名称 / 材料类别 / **规格型号** / 单位 / 参考单价（元） / 最新采购价（元） / 备注 | [x] |
| 列显隐开关 | `:331-358` | 9 个 `show*` props，供分解表等复用 | [x] |
| 分页 | `:97-132` | 同上 | [x] |
| 行勾选 | `:505-527` | 单选语义，回传 `catalogSelected` | [x] |
| 待批改列 | `:147-239` | 选择 / 初始材料名称 / 修正材料名称 / **初始材料单位** / 修正材料单位 / 材料类别 / 批改状态 / 操作（无规格型号、参考单价、最新采购价、备注四列） | [x] |
| 待批改回填 | `:559-562` | `standardMaterialName=materialName`、`standardUnit=unit` | [x] |
| 完成批改 | `:591-621` | 依次校验修正名称 / 修正单位 / 所属类别 | [x] |
| 标记非材料 | `:623-642` | 切换 `notMaterial` | [x] |
| 提交 | `:673-691` | 存在未完成行时定位到首个并提示；否则 `POST /materialDictionary/saveCheckedMaterials` | [x] |
| 选择类别弹窗 | `:294-303` | `MaterialCategory` + `showCheckBox=true` | [x] |
| 选择类别回写 | `:531-538` | 回写 `categoryId` 与 `categoryName` | [x] |
| 接口 | `:488,545,558,686` | `POST /materialDictionary/editSave|pageList|pageUnCheckedMaterials|saveCheckedMaterials` | [x] |
| 提交按钮 | `:244-246` | 「提交」 | [x] |
| 死绑定清理 | `:17` | 旧 `@expand-change="handleExpandChange"` 方法未定义，新仓移除 | [x] |
| 死引用清理 | `:310` | 旧 `import SealSetting` 从未使用，新仓移除 | [x] |
| 硬编码底色 | `:667-670` | 旧 `#ffcccc` / `#aff1b8`，新仓改用设计令牌 `var(--red)` / `var(--green)` | [x] |
| `enableV1` 差异 | `:395` | 旧恒为 `false` 致「待批改信息」按钮**永不可达**、两个接口不可达；任务卡 §4.1.3 要求实现，新仓双模式均可达（见第十一节） | [x] |

---

## 十、材料类别 / 供应商目录 / 材料分解表

### 10.1 材料类别（`/material/category`）——对照旧 `src/views/material/MaterialCategory.vue:1-305`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 工具栏 | `:9-15` | 添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新 | [x] |
| 搜索 | `:19-24` `:292-299` | 关键词 + 搜索，`filterNode` 按 `categoryName` 包含匹配 | [x] |
| 树 | `:34-48` | `el-tree`，`node-key=categoryId`，`check-strictly`，`show-checkbox` 可配 | [x] |
| 单选互斥 | `:240-248` | `checkChange` 勾选时 `setCheckedNodes([node])`，仅保留一个勾选节点 | [x] |
| 树格式化 | `:137-152` | `subCate`→`children`；**有子节点的节点 `disabled=true`，仅叶子可选** | [x] |
| 根节点 | `:112-119` | 「材料类别」`categoryId='0'` | [x] |
| 新增 | `:154-164` `:193-213` | 标题「材料类型新增【顶级材料类型】/【上级类型:X】」，`upCategoryId` 顶级为 0 | [x] |
| 修改 | `:166-191` | `POST /materialCategory/updateCate`，体 `{categoryId, categoryName}` | [x] |
| 删除 | `:256-274` | 确认「您确认删除材料类型【X】吗？」，`POST /materialCategory/deleteCategory`（**裸主键**） | [x] |
| 空名校验 | `:174-177` `:199-203` | 「请输入材料类型名称」 | [x] |
| 选中回传 | `:231-248` | `node-click` 与 `check-change` 均回传 `categorySelected` | [x] |
| 展开实现 | `:276-286` | 旧直接操作 `$refs.tree.store.nodesMap`（Element Plus 已不暴露），新仓改为受控重格式化 + `:key` 重挂载 | [x] |
| 接口 | `:184,206,221,266` | `POST /materialCategory/updateCate|addCate|cateTree|deleteCategory` | [x] |

### 10.2 供应商目录（`/material/suppliers`）——对照旧 `src/views/material/MaterialSuppliers.vue:1-330`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 工具栏 | `:5-6` | 添加供应商 | [x] |
| 操作列 | `:12-21` | 编辑 / 完成 / 取消 / 删除 | [x] |
| 表格列 | `:23-78` | 公司名称 / 联系人姓名 / 职位 / 联系电话 / 省份 / 城市 / 详细地址 / 电子邮件 | [x] |
| 展开行 | `:80-126` | 业务往来信息：合作次数（签订合同）/ 发生业务金额(元) / 采购类目（材料类别）/ 相关项目 / 备注 | [x] |
| 新增行 | `:230-253` | `id='temp{n'}`、`editing=true`、自动展开 | [x] |
| 取消编辑 | `:222-227` | `isNaN(Number(row.id))` 为真（新增行）→ 移除该行；否则退出编辑态 | [x] |
| 保存 | `:260-274` | 确认「请确认需要保存您本次编辑的数据么？」→ `POST /materialSuppliers/editSave`；新增行提交前 `id=''` | [x] |
| 删除 | `:275-283` | 确认「请确认是否需要删除该条数据」→ `POST /materialSuppliers/remove`（**裸 id**） | [x] |
| 分页 | `:130-163` | 同上 | [x] |
| 查询参数 | `:171-174` | `{pageNo, pageSize}` | [x] |
| 假数据修复 | `:89,94,102-115` | 旧展开区「合作次数 16」「发生业务金额 18,356,220」「【透层】」等为**硬编码假数据**，真实绑定 `index1~index4` 被注释；新仓恢复字段绑定，无值显示 `-` | [x] |
| 新增行判定 | `:222` `:263` | 旧用 `isNaN(Number(row.id))` 嗅探临时 id；新仓用显式 `isNew` 标记 | [x] |

### 10.3 材料分解表（`/material/decompose`）——对照旧 `src/views/material/MaterialDecompose.vue:1-297`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 三栏布局 | `:6-37` | 左材料分类树 / 中材料目录 / 下材料配比 | [x] |
| 分类树 | `:9-17` | `showCheckBox=true`，其余按钮全关 | [x] |
| 材料目录 | `:25-36` | `pageSize=5`、复选、隐藏最新采购价与备注 | [x] |
| 配比表头 | `:39-50` | 「材料配比」+ 当前材料名 + 编辑 / 完成 / 添加 | [x] |
| 配比列 | `:56-81` | 材料名称(只读，点击选材) / 单位 / 数量(可编辑) / 操作(删除) | [x] |
| 选材弹窗 | `:90-101` | 复用 `MaterialCatalogPanel`（材料字典 `/materialDictionary/pageList`），列显隐：仅材料名称 + 复选 | [x] |
| 选材回写 | `:221-226` | 勾选后立即回写 `childMaterialId=catalog.materialCode`、`childMaterialName=catalog.materialName`、`unit=catalog.unit` 并关闭弹窗 | [x] |
| 初始分类 | `:117` | `selectedCategoryId` 初始为 `1`（旧字面量原样保留） | [x] |
| 查询 | `:144-149` | `POST /materialDecompose/getDecompose`（**裸 parentMaterialId**） | [x] |
| 完成校验 | `:154-181` | ≥2 个材料；`childMaterialId` 必选；不得重复；`ratioQuantity` 必填 | [x] |
| 保存 | `:184-204` | `POST /materialDecompose/editSave`，体 `{parentMaterialId, parentMaterialName, childMaterials[]}`，`ratioQuantity` 经 `parseFloat` | [x] |
| 添加/删除 | `:205-213` `:229-231` | 新增空行 / 按索引移除 | [x] |

---

## 十一、`LI-102` 已裁定修复项逐条核验

| 编号 | 旧源码位置 | 裁定内容 | 新仓落实 | 打勾 |
|---|---|---|---|---|
| `LI-102①` | `src/router/drp/index.js:10`、`src/router/material/index.js:6,8` | `/drp` 与 `/material` 根路由仅配 router-view 容器、未设 `redirect`，访问根路径渲染空白外壳 | `/drp` → `redirect: '/drp/goodsTypeSettings'`；`/material` → `redirect: '/material/catalog'`（`src/modules/drp-material/routes.ts`）；内存路由解析回归单测通过 | [x] |
| `LI-102②` | `src/views/drp/NewGoodsbaseAdd.vue:132,174`、`src/views/drp/StoreRecord.vue:167` | 导入 `VueDatepickerLocal` 却未在 `components` 中注册，出入库日期选择器无法渲染 | 新仓全模块**零处** `vue-datepicker-local`；`GoodsEditDialog.vue`（入库时间）与 `StoreRecordFilterBar.vue`（起止时间）统一 `<el-date-picker value-format="YYYY-MM-DD">`；源码扫描回归单测通过 | [x] |
| `LI-102③` | `src/views/drp/GoodsMaintain.vue:334`、`src/views/drp/StoreRecord.vue:539,549,567` | 导出在 URL 直拼明文 `?token=`，暴露 token | 4 处导出全部改为 `downloadAndSaveBlob` 走 `token` 请求头 + `responseType: 'blob'`；后端导出路径与查询参数逐字不变；源码扫描 + 请求断言回归单测通过 | [x] |

---

## 十二、接口契约零改动核验（`src/api/drp-material/`）

全部接口经 axios adapter 拦截断言路径、HTTP 方法与请求体（`tests/unit/modules/drp-material/drp-material-views.spec.ts` 第三节，共 10 组用例）。

| 模块 | 接口 | 方法 | 打勾 |
|---|---|---|---|
| 物资类别 | `/drp/goodstype/typeTree` `save` `update` `remove` | GET ×4 | [x] |
| 物资基础 | `/drp/goodsbase/info` `save` `update` `remove` `deleteGoodsbaseInfo` `correctionData` `outOutputGoods` | GET/POST/POST/POST/GET/GET/GET | [x] |
| 物资入库 | `/drp/instore/getOperatorList` `save` `info` `deleteinstore` `update` `deleteReturnOperation` `getReturnInfo` `inOutputStore` | GET/POST/GET/GET/POST/GET/POST/GET | [x] |
| 物资出库 | `/drp/outstore/save` `info` `deleteoutstore` `update` `deleteReturnOperation` `getReturnInfo` `outOutputStore` `outputStoreByDepartment` | POST/GET/GET/POST/GET/POST/GET/GET | [x] |
| 材料字典 | `/materialDictionary/pageList` `editSave` `remove` `pageUnCheckedMaterials` `saveCheckedMaterials` | POST ×5 | [x] |
| 材料类别 | `/materialCategory/cateTree` `addCate` `updateCate` `deleteCategory` | POST ×4 | [x] |
| 供应商 | `/materialSuppliers/pageList` `editSave` `remove` | POST ×3 | [x] |
| 分解表 | `/materialDecompose/getDecompose` `editSave` | POST ×2 | [x] |

**裸主键 / 数组请求体（原样保留）**：
- `POST /drp/goodsbase/save` 请求体为**数组**（旧 `GoodsEdit.vue:170-179`）
- `POST /drp/goodsbase/remove` 请求体为 `Long[]`（旧 `GoodsSearch.vue:313`）
- `POST /drp/{instore,outstore}/getReturnInfo` 请求体为 id **数组**（旧 `StoreRecord.vue:794,801`）
- `POST /materialDictionary/remove`、`/materialCategory/deleteCategory`、`/materialSuppliers/remove` 请求体为**裸主键**
- `POST /materialDecompose/getDecompose` 请求体为**裸 `parentMaterialId`**
- `POST /drp/instore/save` 固定 `storeType: 0`（旧 `NewGoodsbaseAdd.vue:600`）
- `POST /drp/outstore/save` 请求体为 `{ receiver, receiverDept, lists }`（旧 `GoodsOutStore.vue:197-198`）

**权限码核验**：对 `src/views/drp/` 与 `src/views/material/` 全目录 grep `permission|v-perm|hasPerm`，**实测 0 处命中**，旧页面无任何按钮权限码；新仓同样不引入 `v-permission`，路由访问控制沿用 `D15` 菜单树软拦截。

---

## 十三、门禁与工程规范核验

| 项 | 依据 | 结果 | 打勾 |
|---|---|---|---|
| 单文件 ≤ 400 行（跳过空行与注释） | `D18` / ESLint `max-lines` | `pnpm lint` exit 0 | [x] |
| 无硬编码色值 | `D18` / `pnpm check:colors` | exit 0（407 个文件扫描） | [x] |
| 页面不直调 axios / `@/core/http` | `D18` / `no-restricted-imports` | 全部接口收口于 `src/api/drp-material/` | [x] |
| Prettier 格式 | `D18` | `pnpm format:check` exit 0 | [x] |
| 类型检查 | — | `pnpm typecheck` exit 0 | [x] |
| 逻辑与视图分离 | `AGENTS.md` §6 | 树构建/校验/参数组装全部下沉 `composables/drpMaterialPure.ts` | [x] |
| 中文注释与提交信息 | `D5` | 全部中文 | [x] |
| 并发隔离 | 任务卡 §5 | 未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/core`、`src/components`、`src/flow`、`src/styles` 及其他 `src/modules/*` | [x] |
| 路由注册改动面 | 任务卡 §3.2 | `src/app/router.ts` 仅 +1 import、+1 spread（源码断言单测） | [x] |

---

## 十四、与旧实现的差异汇总（均已在对应章节备注依据）

| # | 差异 | 依据 |
|---|---|---|
| 1 | 旧 `MaterialCatalog.vue:395` `enableV1` 恒为 `false`，导致「待批改信息」入口永不可达、`pageUnCheckedMaterials` / `saveCheckedMaterials` 两个接口不可达；新仓双模式均可达 | 任务卡 §4.1.3 明确要求实现这两个接口 |
| 2 | 旧 `MaterialSuppliers.vue:89-115` 展开区为硬编码假数据（真实绑定 `index1~index4` 被注释）；新仓恢复字段绑定，无值显示 `-` | `D17` 总则：纯前端 bug/死代码在新仓直接修好或剔除 |
| 3 | 旧 `GoodsSearch.vue:17-21` 无 `v-model` 的死输入框、`:205-232` 重复定义的 `reloadData`；新仓清理 | `D17` 总则 |
| 4 | 旧 `StoreRecord.vue` `@cancel` 绑定两个未定义方法；新仓由 `OaDialog` 统一处理取消 | `D17` 总则 |
| 5 | 旧 `MaterialCatalog.vue:17` `handleExpandChange` 未定义、`:310` `SealSetting` 死引用；新仓移除 | `D17` 总则 |
| 6 | 旧 `NewGoodsbaseAdd.vue:596` 残留 `debugger`；新仓不携带 | `D17` 总则 |
| 7 | 旧 `MaterialCategory.vue:279-286` 直接操作 `$refs.tree.store.nodesMap`；新仓改为受控重格式化 + `:key` 重挂载 | Element Plus 2.14.7 已不暴露 `tree.store` |
| 8 | 旧 `MaterialCatalog.vue:667-670` 待批改行底色硬编码 `#ffcccc`/`#aff1b8`；新仓改用设计令牌 | `D18` 颜色门禁 |
| 9 | 出库页新增「领用数量不得大于当前库存」前置校验 | 任务卡 §4.1.2 |
| 10 | `GoodsOutStore.vue:106` 备注列旧已注释；新仓同样不展示备注列 | 旧行为原样保留 |
| 11 | `GoodsEditDialog` 三态（新增/编辑/盘点）按旧 `NewGoodsbaseAdd.vue` 与 `GoodShopEdit.vue` **两套独立语义**分别实现字段显隐、只读与校验 | 旧 `isEdit`（入库页编辑）与 `editForm`（盘点）并非同一标志 |
| 12 | `GoodsBaseAddView` 新增物资按旧 `NewGoodsbaseAdd.vue:558` 以**单对象**提交 `/drp/goodsbase/save`（与后端 `@RequestBody GoodsbaseDto` 匹配）；`GoodsEditView` 仍按旧 `GoodsEdit.vue:179` 以**数组体**提交 | 接口契约零改动；数组体与后端单对象 DTO 的冲突见第十五节候选旧问题 |
| 13 | `MaterialDecomposeView` 子材料选择弹窗复用材料字典面板（`/materialDictionary/pageList`）而非进销存选物资组件 | 旧 `MaterialDecompose.vue:91-100` 内嵌 `MaterialCatalog` |
| 14 | `GoodsEditView` 仓库名称列取 `entrepot` 键（原始字典值），不做键值转换 | 旧 `GoodsEdit.vue:88` 列键即 `entrepot` |
| 15 | `MaterialDecomposeView` 初始 `selectedCategoryId` 为 `1` | 旧 `MaterialDecompose.vue:117` 字面量 |

---

## 十五、审查退回修复记录（T-0027 首轮审查）

首轮独立审查（`f194152`）提出 6 项阻塞性问题，已逐条修复并补齐单测：

| # | 退回问题 | 修复内容 | 回归单测 |
|---|---|---|---|
| 1 | `GoodsBaseAddView` 新增物资误包为数组体，且漏做 `entrepotDate` 时间戳转换 | `saveGoodsbaseApi` 放宽为 `单对象 \| 数组`；入库页按旧 `:558` 传单对象，提交前统一 `formatTimeStamp`；`GoodsEditView` 保留旧数组体 | 「新增以单对象提交」「entrepotDate 转时间戳」「数组体保留」3 例 |
| 2 | `GoodsEditDialog` 将 `edit` 与 `check` 混同，导致入库页无法编辑物资 | 拆出 `isAdd`/`isEdit`/`isCheck` 三态，分别控制字段显隐、只读、`entrepotDate` 回填格式化（`formatDateYmd`）与提交校验 | 「编辑态可改类别/名称/单价」「盘点态仅名称/单位只读 + 盘点数量」2 例 |
| 3 | `MaterialDecomposeView` 子材料弹窗误挂 `GoodsInfoGridPanel`（查 `/drp/goodsbase/info`） | 改用 `MaterialCatalogPanel`（查 `/materialDictionary/pageList`），勾选后回写 `materialCode/materialName/unit` | 「子材料弹窗复用材料字典面板并回写」1 例 |
| 4 | `MaterialCatalogPanel` 漏「规格型号」列；待批改模式多渲染 3 列；单位列标题不一致 | 标准模式补 `specification`；待批改模式隐藏 `referencePrice`/`latestPurchasePrice`/`remark`，单位列标题改「初始材料单位」 | 「标准目录渲染规格型号」「待批改不渲染三列且单位为初始材料单位」2 例 |
| 5 | `GoodsInfoGridPanel` 关键字与请求参数脱节，查询失效 | `onSearch`/`onReset` 将 `goodsName` 同步进 `param.goodsName` | 「选物资弹窗关键字查询参数携带 goodsName」1 例 |
| 6 | `GoodsEditView` 仓库列 `prop` 错配；`MaterialCategoryTreePanel` 漏 `check-strictly` 与单选互斥；`MaterialDecomposeView` 初始 `categoryId` 不一致 | 列改 `entrepot`；补 `check-strictly` + `setCheckedNodes([node])` 单选互斥；初始 `categoryId` 对齐 `1` | 「复选框单选互斥」「初始分类 id 为 1」2 例 |

---

## 十六、单测覆盖清单

| 文件 | 覆盖内容 |
|---|---|
| `tests/unit/modules/drp-material/drp-material-pure.spec.ts` | 纯函数 62 例：类别树构建、叶子下拉展平、节点可选性、金额汇总、出库库存校验、退货数量校验与角标、选物资去重合并、查询参数组装、起止日期格式化（含毫秒时间戳）与联动校验、页码跳页、余量选项反查、待批改行校验与首个未完成行定位、状态文案、分解表校验与 payload 组装 |
| `tests/unit/modules/drp-material/drp-material-views.spec.ts` | 视图与回归 83 例：13 条路由注册与 `LI-102①` 重定向；`LI-102②③` 源码级回归；40+ 个接口契约；11 个视图全链路；第十五节 6 项退回修复的专项回归 |

---

## 十七、候选旧问题清单（供 Owner 裁定，本卡未修改 `docs/legacy-issues.md`）

| # | 候选问题 | 位置 | 本卡处置 |
|---|---|---|---|
| 1 | `/drp`、`/material` 根路由缺 `redirect` | `src/router/drp/index.js:10`、`src/router/material/index.js:6,8` | 已按 `LI-102①` 修复（已裁定项） |
| 2 | `NewGoodsbaseAdd` / `StoreRecord` 导入未注册 `VueDatepickerLocal` | `src/views/drp/NewGoodsbaseAdd.vue:132,174`、`src/views/drp/StoreRecord.vue:167` | 已按 `LI-102②` 修复（已裁定项） |
| 3 | 4 处导出 URL 直拼明文 `token` | `src/views/drp/GoodsMaintain.vue:334`、`src/views/drp/StoreRecord.vue:539,549,567` | 已按 `LI-102③` 修复（已裁定项） |
| 4 | `MaterialCatalog.vue` `enableV1` 恒为 `false`，致「待批改信息」入口与两个接口永不可达 | `src/views/material/MaterialCatalog.vue:395` | 按任务卡 §4.1.3 实现，双模式均可达（**显式偏差**） |
| 5 | `MaterialSuppliers.vue` 展开区硬编码假数据 | `src/views/material/MaterialSuppliers.vue:89,94,102-115` | 按 `D17` 恢复字段绑定 |
| 6 | `StoreRecord.vue` `@cancel` 绑定两个未定义方法 | `src/views/drp/StoreRecord.vue:116,132` | 按 `D17` 修复 |
| 7 | `MaterialCatalog.vue` `handleExpandChange` 未定义、`SealSetting` 死引用 | `src/views/material/MaterialCatalog.vue:17,310` | 按 `D17` 移除 |
| 8 | `NewGoodsbaseAdd.vue` 残留 `debugger` | `src/views/drp/NewGoodsbaseAdd.vue:596` | 按 `D17` 剔除 |
| 9 | `GoodsSearch.vue` 死输入框与重复 `reloadData` | `src/views/drp/GoodsSearch.vue:17-21,205-232` | 按 `D17` 清理 |
| 10 | `MaterialCategory.vue` 依赖 Element Plus 已移除的 `tree.store` | `src/views/material/MaterialCategory.vue:279-286` | 改为受控展开 |
| 11 | **`GoodsEdit.vue:179` 以数组体 POST `/drp/goodsbase/save`，与后端 `@RequestBody GoodsbaseDto` 单对象冲突，旧「物资新增与编辑」页保存实际会反序列化失败** | `src/views/drp/GoodsEdit.vue:170-179` | 新仓 `GoodsEditView` **原样保留数组体**（接口契约零改动 + 不擅自改变业务规则），仅在上报中登记，待 Owner 裁定是否随维护任务修正 |
| 12 | 任务卡 §3.1 与 `legacy-issues.md` `LI-102` 行引用的旧文件路径带子目录，实测旧仓为扁平结构 | `docs/tasks/T-0027.md` §3.1、`docs/legacy-issues.md:142` | 核对表按实测路径记录；两份文档按并发约定未修改 |
| 13 | 出库页旧无「领用数量不得大于库存」前置校验 | `src/views/drp/GoodsOutStore.vue:199` | 按任务卡 §4.1.2 补齐 |
| 14 | `GoodsEditView` 仓库名称列展示原始字典 `keyValue` 而非名称 | `src/views/drp/GoodsEdit.vue:88` | 旧行为原样保留（列键即 `entrepot`） |
