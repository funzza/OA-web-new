# 任务核对表 T-0008：流程表单公共框架（二）——LogicFlow 实例流程图与模板流程图只读查看组件

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0008` |
| **所属阶段** | 阶段 2：公共框架与试点（第 3 卡 / 公共层先行合并） |
| **任务分支** | `feat/T-0008-flow-diagram-logicflow` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0008` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **参照的旧前端源文件** | `src/views/flow/base/show/WfInstShow.vue`、`src/views/flow/base/show/WfModShow.vue`、`src/views/flow/base/draw/WfDraw.vue`、`static/js/workflow/flow-instshow.js`、`static/js/workflow/sw/flowdraw.css`、`src/store/modules/flow/manage/base/index.js` |
| **阶段 0 小样成果参照** | `D:\hf-project\oa-worktrees\oa-web-phase0-poc\flow-chart\` |

---

## 二、依赖与接口层（`package.json` 与 `src/api/flow/`）

- [x] **依赖白名单（`package.json`）**：
  - 精确新增 `"@logicflow/core": "2.2.5"`（严禁 `^` 或 `~`，对齐 `D6.2`、`LI-031` 与总纲要求）
  - 不引入 `@logicflow/extension`（留给阶段 3 流程设计器）
  - 同步更新 `pnpm-lock.yaml`
- [x] **实例流程图接口（`src/api/flow/inst.ts`）**：
  - 对照旧前端：`src/store/modules/flow/manage/base/index.js:31-33`（`getProcInstDetail`）与 `WfInstShow.vue:134-141`
  - 新增 `getProcInstDetailApi(params: { wfInstId: number | string })`：`GET /process/inst/getProcess`
  - 响应契约：`InstFlowData`（`{ procInstId?: number | string; wfInstId?: number | string; flowInfo?: { id?: number | string; type?: number | string; actInfos?: InstActInfo[]; moveInfos?: InstMoveInfo[] } }`）
- [x] **模板流程图接口（`src/api/flow/mod.ts`）**：
  - 对照旧前端：`src/store/modules/flow/manage/base/index.js:16-28`
  - 新增 `getProcModDetailApi(params: { modId: number | string })`：`GET /process/mod/infoDetail`
  - 新增 `getProcModDetailByWfIdApi(params: { wfId: number | string })`：`GET /process/mod/infoDetailByWfId`
  - 新增 `saveProcModDetailApi(data: ModSavePayload)`：`POST /process/mod/saveDetail`
  - 在 `src/api/index.ts` 聚合导出

---

## 三、模型转换纯函数与类型（`src/flow/diagram/`）

- [x] **类型定义（`src/flow/diagram/types.ts`）**：
  - `ActType`：对照 `WfConstants`（`0` 开始 / `1` 结束 / `2` 任务 / `3` 自动 / `4` 分支 / `5` 汇聚 / `6` 子流程 / `10` 联接 / `20` 子流程启动 / `21` 子流程停止）
  - `ActState`：**严守 `LI-028` 真实渲染注释语义**（`1` 已过 `PASSED` / `2` 正处理 `CURRENT` / `3` 跳过 `SKIPPED` / `4` 取消 `CANCELED` / `5` 释放 `FREEED` / `6` 未过 `WAIT` / `7` 补偿等待 `FREEWAIT`）
  - 导出 `InstActInfo`、`InstMoveInfo`、`InstFlowData`、`ModFlowNode`、`ModFlowLink`、`ModFlowData`、`ModSavePayload`、`LfNode`、`LfEdge`、`LfGraphData`
- [x] **状态样式映射（`actStateStyle`）**：
  - 对照旧前端：`flow-instshow.js:856-878` 与 `flowdraw.css:19,68-111`
  - 1（已过）：`var(--flow-node-passed)`、标签“已过”
  - 2（正处理）：`var(--flow-node-current)`、标签“正处理”
  - 3（跳过）：`var(--flow-node-skipped)`、标签“跳过”
  - 4（取消）：`var(--flow-node-canceled)`、标签“取消”
  - 5（释放）：白底 `var(--flow-node-freeed-bg)` + 红色虚线边框 `var(--flow-node-freeed-stroke)` + `strokeDasharray: '5,4'`、标签“释放”
  - 6（未过）：`var(--flow-node-wait)`、标签“未过”
  - 7（补偿等待）：`var(--flow-node-freewait)`、标签“补偿等待”
  - `compensate === 1`：叠加红色虚线边框（对照 `flow-instshow.js:880-882`）
- [x] **实例图转换纯函数（`instFlowToGraphData`）**：
  - BFS 分层拓扑自动布局（起点优先 `actType=0` 否则入度为 `0`）
  - 防环重入死循环机制
  - 忽略悬空连线、空数据安全兜底
  - `actType` 映射 LogicFlow 形状（`0/1 → circle`，`4/5 → diamond`，其余 `rect`）
  - 尺寸与文本样式注入 `properties.style` / `properties.textStyle` 及尺寸属性
- [x] **模板图转换纯函数（`modFlowToGraphData`）**：
  - 解析 `nodeDataArray` / `linkDataArray` JSON 字符串（非法 JSON 兜底空图）
  - `loc`（`"x y"`）坐标映射
  - `stepType` 形状与颜色映射（开始 Circle/绿色、结束 Circle/红色、分支汇聚 Diamond/灰色、工作节点 Rect/默认）
- [x] **模板图反向保存载荷生成（`graphDataToModSavePayload`）**：
  - 对照旧前端：`WfDraw.vue:329-336`
  - 反向生成 GoJS `GraphLinksModel` 五字段 JSON 字符串保存载荷（`class`、`modelData`、`modId`、`nodeDataArray`、`linkDataArray`）
  - 开始/结束带 `figure: 'Circle'` 与 `fill`、分支/汇聚带 `figure: 'Diamond'` 与 `fill`、工作节点保留 `tacheId` 且不带 `figure/fill`
  - 保证往返关键字段无损

---

## 四、只读流程图组件与 FlowShell 页签 2 接入（`src/flow/components/`）

- [x] **`FlowDiagramCanvas.vue`（只读流程图画布组件）**：
  - 对照旧前端：`WfInstShow.vue:8-17` 与 `WfModShow.vue:8-15`
  - 顶部三色图例栏（已完成步骤 / 待处理步骤 / 未经过步骤）及右侧可选提示插槽/文案（实例图显示“点击环节查阅日志”）
  - LogicFlow 只读模式初始化：`isSilentMode: true`、`stopMoveGraph: true`、`grid: false`、`adjustNodePosition: false`、`keyboard: { enabled: false }`
  - 监听 `node:click` 事件向父组件抛出 `nodeClick(nodeData)`
  - 响应式与可见性适配：`ResizeObserver` 当容器宽高 `> 0` 时执行 `render` 与 `fitView`，解决隐藏页签切入时 0 宽高渲染问题
  - 销毁时清理观察器与 LogicFlow 实例
- [x] **`WfInstShow.vue`（实例流程图展示组件）**：
  - 对照旧前端：`src/views/flow/base/show/WfInstShow.vue:1-182`
  - 接收 `wfInstId`、`wfName`、`caption`
  - `Number(wfInstId) > 0` 调用 `getProcInstDetailApi({ wfInstId })`，保存 `procInstId` 并由 `instFlowToGraphData` 驱动画布
  - `!wfInstId || Number(wfInstId) <= 0` 提示“未找到您要查看的流程图信息。”
  - 节点点击日志查阅（严格对齐 `WfInstShow.vue:153-174` 与 `LI-028`）：
    - 开始节点（`actType == '0'`）：提示“流程开始任务系统自动处理，无日志可查阅。”
    - 结束节点（`actType == '1'`）：提示“流程结束任务系统自动处理，无日志可查阅。”
    - 正处理节点（`Number(actState) === 2`）：提示“流程活动正在处理，无日志可查阅。”
    - 未抵达节点（`Number(actState) === 6 || Number(actState) === 7`）：提示“流程活动尚未抵达该环节，无日志可查阅。”
    - 其余状态节点：记录 `actId` 并打开 `TaskLogDialog`（传入 `:proc-inst-id="procInstId"` 与 `:act-id="actId"`）
- [x] **`WfModShow.vue`（模板流程图展示组件）**：
  - 对照旧前端：`src/views/flow/base/show/WfModShow.vue:1-219`
  - 接收 `modId`、`wfId`、`wfName`、`caption`
  - 优先当 `Number(modId) > 0` 调 `getProcModDetailApi`，否则当 `Number(wfId) > 0` 调 `getProcModDetailByWfIdApi`
  - 修正旧代码 `:109` `!modId && !wfId || wfId <= 0` 运算符优先级缺陷：仅当 `!(Number(modId) > 0) && !(Number(wfId) > 0)` 时提示“未找到您所配置的流程模板”
  - 通过 `modFlowToGraphData` 驱动 `FlowDiagramCanvas`
- [x] **`FlowShell.vue` 页签 2 接入与聚合导出**：
  - 新增可选 props：`wfInstId`、`wfId`、`modId`
  - 页签 2 默认插槽内：当 `innerSwitchType === 2` 时，若 `Number(wfInstId) > 0` 自动渲染 `<WfInstShow />`，否则若 `Number(modId) > 0 || Number(wfId) > 0` 自动渲染 `<WfModShow />`，其余情况渲染空状态占位
  - `src/flow/index.ts` 具名导出 `FlowDiagramCanvas`、`WfInstShow`、`WfModShow` 及转换函数与类型

---

## 五、设计令牌与 D18 颜色门禁

- [x] **`src/styles/tokens.scss` 增补流程图专用色彩令牌**：
  - `--flow-node-passed: #4fba4f`
  - `--flow-node-current: #ff9001`
  - `--flow-node-wait: #7e7e7f`
  - `--flow-node-skipped: #a4aab0`
  - `--flow-node-canceled: #777777`
  - `--flow-node-freewait: #ffcc66`
  - `--flow-node-freeed-bg: #ffffff`
  - `--flow-node-freeed-stroke: #ff0000`
  - `--flow-node-text: #ffffff`
  - `--flow-node-stroke: #d0d0d0`
  - `--flow-mod-start: #4fba4f`
  - `--flow-mod-end: #ce0620`
  - `--flow-mod-branch: #d8d8d8`
  - `--flow-edge-stroke: #8a8a8a`
  - `--flow-edge-text: #555555`
- [x] **严守 D18 门禁**：
  - `src/flow/` 及其子目录下零 `#xxxxxx`、零 `rgb()/rgba()/hsl()`
  - 单文件不超过 400 行
  - 零 `eslint-disable` / `@ts-ignore` 绕过注释

---

## 六、单元测试与机器门禁验证

- [x] **`tests/unit/flow/flow-diagram-convert.spec.ts`**：
  - 覆盖 `instFlowToGraphData`（节点与连线数量、形状映射、7 种 `actState` 样式含释放态白底红虚线、`compensate=1` 红虚线、BFS 层序、环路防重入、悬空连线过滤、空数据兜底）
  - 覆盖 `modFlowToGraphData`（JSON 解析、坐标/形状/颜色映射、非法 JSON 容错）
  - 覆盖 `graphDataToModSavePayload`（五字段 JSON 字符串格式、开始/结束/分支/汇聚 `figure/fill` 与工作节点 `tacheId` 往返无损）
- [x] **`tests/unit/flow/wf-inst-mod-show.spec.ts`**：
  - 覆盖 `WfInstShow`（按 `wfInstId` 调 `getProcInstDetailApi`、4 类节点点击日志拦截提示 vs 已过节点打开 `TaskLogDialog`、无有效 ID 提示）
  - 覆盖 `WfModShow`（`modId` 分支、`wfId` 分支、运算符优先级缺陷修复、无有效 ID 提示）
  - 覆盖 `FlowShell` 页签 2 自动切换 `WfInstShow` / `WfModShow`
- [x] **`pnpm verify` 全绿**：
  - `pnpm typecheck` 退出码 0
  - `pnpm lint` 退出码 0
  - `pnpm format:check` 退出码 0
  - `pnpm check:colors` 退出码 0
  - `pnpm test:unit` 全部通过
  - `pnpm build` 构建成功
