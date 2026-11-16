# T-0053 核对表：`FlowFieldGrid` 防误用门禁加固与 7 个流程视图 `v-model="form"` 回归修复

> **任务卡**：`docs/tasks/T-0053.md`（阶段 3 · 公共层 `FlowFieldGrid` 防误用门禁加固与 7 个已合入流程视图 `v-model="form"` 回归修复，第四层收尾单卡）
> **角色**：执行（Worker，本会话同时作为卡内 Subagent 编排主 Agent）
> **分支 / Worktree**：`feat/T-0053-flow-field-grid-regression` / `D:\hf-project\oa-worktrees\oa-web-T-0053`
> **开工基准**：新仓 `main` = `17a3aa9`（任务卡指定）；旧前端只读基准 = `76d3468578c79a71bf2c14c58f364049fc76109a`（实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 与任务卡一致）
> **并行约束**：本卡涉及 `src/flow/` 与 `eslint.config.mjs` 公共层/门禁修改，严格单独成卡串行执行（`AGENTS.md` §4 / §6），卡内 3 个 Subagent 分片文件集严格正交（见第八节）。

---

## 一、任务与完成标准对照（任务卡 §6）

| # | 完成标准 | 结果 | 勾对 |
|---|---|---|---|
| 1 | 独立 worktree 隔离开发 | `D:\hf-project\oa-worktrees\oa-web-T-0053`，主工作区 `main` @ `17a3aa9` 全程 `git status` 干净、零改动 | [x] |
| 2 | 新规则对修复前 7 视图 15 处准确检出 15 error；修复后全仓 `pnpm lint` 0 error；门禁单测锁定正负向 | 修复前 **15 error / 25 warning**；修复后 **0 error / 25 warning**（25 个 warning 为既有 `vue/one-component-per-file`，与本卡无关）；门禁单测 11 例全绿 | [x] |
| 3 | 7 个视图全部新增「真实输入 → 保存/提交载荷包含输入值」回归单测且全绿；`HolidayApplyView.vue` 未定义 CSS 令牌清零 | 4 个新 spec 共 **38 例**全绿；HolidayApplyView 两处令牌已替换为已存在令牌 | [x] |
| 4 | 核对表逐项打勾；`pnpm verify` 全绿 | 本文件；`pnpm verify` 六项全 exit 0（见第九节） | [x] |
| 5 | 独立审查通过后 squash 合入 main 并清理 worktree/分支 | 已独立审查通过（绑定 `8aa6e12f70a9a33cd163ba845e9ffd7c199ff505`）并 squash 合入 `main`（`d4934e796b9d26ed955dc279d6e7e25b4436f44d`），worktree 与分支已清理 | [x] |

---

## 二、开工即时对齐复核（只读脚本，替代肉眼估算）

按 `AGENTS.md` §10「全量数据提取一律用只读脚本完成并给出 文件:行 依据」，开工以只读脚本扫描 `src/`：

| 口径 | 任务卡登记（主控） | 开工实测（基准 `17a3aa9`） | 结论 |
|---|---|---|---|
| 受影响视图数 | 7 个 | **7 个** | 一致 |
| `<FlowFieldGrid v-model="form">` 处数 | 15 处 | **15 处**（AST 口径） | 一致 |
| 引用 `FlowFieldGrid` 的 `.vue` 文件数 | 「其余已正确接线的 39+ 个视图」 | **51 个文件**（含 `components/` 子组件；其中 7 个为缺陷文件，44 个已正确接线） | 一致（任务卡表述为约数） |
| 已正确接线的 `:model-value="form"` 标签数 | — | **98 处** | — |
| 未定义 CSS 令牌（`--font-size-body` / `--text-regular`） | `HolidayApplyView.vue:294-295` 2 处 | `tokens.scss` 中 0 定义；全仓 `src/` 共 **7 个文件 14 处**（详见第七节） | 任务卡仅登记 1 个文件，其余 6 处本卡只上报不修改 |

**逐处 `文件:行`（修复前，与任务卡 §3 逐字一致）**：

| 视图 | 行 | 视图 | 行 |
|---|---|---|---|
| `holiday/views/HolidayApplyView.vue` | 141, 155 | `hr-attendance/views/AttendanceUnusualView.vue` | 119, 134 |
| `hr-attendance/views/OutApplyView.vue` | 101, 115 | `hr-attendance/views/WorkOvertimeView.vue` | 132, 147 |
| `hr-attendance/views/WorkTravelApplyView.vue` | 118, 132 | `admin-general/views/FinancialInvitationApplyView.vue` | 165, 175, 196 |
| `admin-general/views/StateOutApplyView.vue` | 115, 120 |  |  |

> 注：任务卡把 `StateOutApplyView.vue` 第二处记为 `:120`，实测该处 `v-model` 属性位于 **`:121`**（`:120` 是 `<FlowFieldGrid` 开标签行），属行号记法差异，非漏检。

---

## 三、公共层门禁规则设计（eslint.config.mjs）

### 3.1 规则落地内容

`**/*.vue` 规则块新增 `rules`（`languageOptions` 原样未动），规则 ID 为 **`vue/no-restricted-syntax`**，两条选择器分别覆盖 PascalCase 与 kebab-case：

```js
"VElement[name='flowfieldgrid'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='model'][argument=null]"
"VElement[name='flow-field-grid'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='model'][argument=null]"
```

中文提示：`严禁对 FlowFieldGrid 使用无参 v-model：reactive form 会被静默丢弃或与 composable 脱节，请改为 :model-value="form" 配合 @change 单键写回（或 @update:model-value 原地 Object.assign 合并）`

`eslint-comments/no-restricted-disable` 由 `['error', 'no-restricted-imports', 'max-lines']` 扩为
`['error', 'no-restricted-imports', 'max-lines', 'no-restricted-syntax', 'vue/no-restricted-syntax']`。

### 3.2 三项关键设计决策（均有实测依据，非文档推断）

1. **必须用 `vue/no-restricted-syntax`，不能用裸 `no-restricted-syntax`**（与任务卡字面的唯一偏离，详见第七节偏差 1）。
   实测：`vue-eslint-parser@9.4.3` 的 `parseForESLint` 只返回 `{ ast, services }`、**不返回 `visitorKeys`**；ESLint `SourceCode` 因此回退到 `Traverser.DEFAULT_VISITOR_KEYS`，而 `Program` 的访问键是 `['body']`，`templateBody` 从不被主遍历器进入 → 裸核心规则的选择器在 `<template>` AST 上**恒 0 命中**（实测：`Program` 选择器可命中，证明规则在跑；`VElement` 选择器 0 命中）。`vue/no-restricted-syntax` 是 eslint-plugin-vue 对同名核心规则的模板扩展包装（内部走 `defineTemplateBodyVisitor`），实测正常命中。
2. **必须用子代链 `>`，不能用后代组合符**。
   实测后代组合符 `VElement[name='flowfieldgrid'] VDirectiveKey[...]` 会命中插槽内的 `el-select v-model="form.xxx"` 等，全仓 **44 误报**；改用子代链后全仓 `src/` **恰好 15 命中**，全部落在 7 个目标视图、行号与任务卡 §3 完全一致。
3. **`eslint-comments/no-restricted-disable` 两个规则名并列登记**。实测该插件接受 `'no-restricted-syntax'` 与 `'vue/no-restricted-syntax'` 两种 ID；残留边界见第七节偏差 4。

### 3.3 负向探针：修复前 → 修复后

| 阶段 | 命令 | 结果 |
|---|---|---|
| 修复前 | `pnpm lint` | **`✖ 40 problems (15 errors, 25 warnings)`**，15 个 error 全部为 `vue/no-restricted-syntax`，分布：FinancialInvitation 165/175/196、StateOut 115/121、HolidayApply 141/155、AttendanceUnusual 119/134、OutApply 101/115、WorkOvertime 132/147、WorkTravel 118/132 |
| 修复前 | ESLint API 对 `src/` 全量复扫 | **TOTAL = 15**，仅上述 7 个文件命中，44 个已正确接线文件 **0 误报**（交叉验证零漏检、零误报） |
| 修复后 | `pnpm lint` | **`✖ 25 problems (0 errors, 25 warnings)`**，warning 与基线逐条相同 |
| 修复后 | 模板内 `FlowFieldGrid` + 无参 `v-model` 残留 | **0 处**（唯一正则命中为 `FlowFieldGrid.vue` 头部契约注释里的示例文本，非模板用法；AST 口径 0） |

- [x] 修复前精准检出 15 处、修复后 0 处、39+ 已正确接线视图 0 误报
- [x] 未使用任何 `eslint-disable`、未改 ignores、未削弱其他门禁规则

---

## 四、`FlowFieldGrid.vue` 契约注释加固（任务卡 §3 序号 1）

仅新增注释，**`props` / `emits` / 模板 / 样式零改动**（`git diff` 仅 27 行新增、0 删除）：

- 头部块注释新增「【组件契约 · T-0053 加固】」段：说明 `reactive form` 必须 `:model-value="form"` 配合 `@change` 单键写回或 `@update:model-value` `Object.assign(form, next)` 原地合并；逐条解释 `const { form } = useXxxForm()` 时 `v-model` 编译为 `$event => (_isRef(form) ? (form.value = $event) : null)` 导致输入被静默丢弃、`let { form } = ...` 时与 composable 闭包脱节；注明插槽字段由插槽自行 `v-model="form.xxx"` 绑定；注明已由 `eslint.config.mjs` 机器封堵。
- `updateFieldValue` 上方补注释：明确「先 emit `update:modelValue`、后 emit `change`」的派发顺序，及消费者同时监听两者时的旧快照反覆盖风险（推荐只监听 `@change` 单键写回）。
- 回归验证：既有 `tests/unit/flow/flow-field-grid.spec.ts` 5 例全绿，组件对外契约未破坏。
- [x] 契约注释清晰、运行行为零改动、既有 44 个视图无回归

---

## 五、7 个视图修复明细（任务卡 §3 序号 3~9）

统一范式：`<FlowFieldGrid v-model="form" ...>` → `<FlowFieldGrid :model-value="form" ... @change="onFieldChange">`，并在 `<script setup>` 新增单键原地写回函数（保持同一 `reactive` `form` 实例引用不变）。

```ts
/**
 * FlowFieldGrid 内置控件单键原地写回（T-0053）
 * 保持同一 reactive form 实例引用不变；自定义插槽字段由插槽自行 v-model="form.xxx" 绑定，
 * 不经过本回调。严禁改回无参 v-model="form"（见 FlowFieldGrid.vue 组件契约注释）。
 */
function onFieldChange(key: string, value: unknown) {
  const target = form as unknown as Record<string, unknown>
  target[key] = value
}
```

`StateOutApplyView.vue` 按任务卡 §4.1 采用「先写回、后联动」顺序（联动派生 `*Name` 绝不被旧快照反覆盖）：

```ts
function onFieldChange(key: string, value: unknown) {
  const target = form as unknown as Record<string, unknown>
  target[key] = value
  handleFieldChange(key)   // 既有联动：sex / inOutStay / isContinue → *Name
}
```

| # | 视图 | 修复前行 → 修复后行（`:model-value` 所在行） | `onFieldChange` 位置 | 特殊处理 | 勾对 |
|---|---|---|---|---|---|
| 1 | `holiday/views/HolidayApplyView.vue` | 141 → **152**；155 → **171** | :103-111 | 另修 2 处未定义令牌（见第六节） | [x] |
| 2 | `hr-attendance/views/AttendanceUnusualView.vue` | 119 → **130**；134 → **150** | :81-89 | — | [x] |
| 3 | `hr-attendance/views/OutApplyView.vue` | 101 → **112**；115 → **131** | :68-76 | — | [x] |
| 4 | `hr-attendance/views/WorkOvertimeView.vue` | 132 → **143**；147 → **163** | :99-107 | — | [x] |
| 5 | `hr-attendance/views/WorkTravelApplyView.vue` | 118 → **129**；132 → **148** | :85-93 | — | [x] |
| 6 | `admin-general/views/FinancialInvitationApplyView.vue` | 165 → **176**；175 → **191**；196 → **217** | :127-135 | — | [x] |
| 7 | `admin-general/views/StateOutApplyView.vue` | 115 → **127**；121 → **137** | :76-86 | `@change="handleFieldChange"` 升级为 `@change="onFieldChange"`（写回 + 联动） | [x] |

合计 **15 处**，与任务卡 §3 序号 3~9 逐一对应，无遗漏、无多改。单行展开后均超 prettier `printWidth: 100`，故统一采用多属性折行；插槽、缩进、其余属性零改动。`handleFieldChange` 仍从 `useStateOutApplyForm()` 解构复用，**composable 未改**。

**关键事实核查（`StateOutApplyView` 普通字段原本无写回通道）**：composable 的 `handleFieldChange(key)` 只处理 `sex` / `inOutStay` / `isContinue` 三个联动键，`stayPerson` / `stayNumber` / `phone` / `remark` 等普通字段在修复前**完全没有写回通道**（内置控件输入既不走 `v-model` 生效路径、也无 `@change` 写回）。本改法一次性补齐，属任务卡 §3 序号 9 明确要求的动作。

- [x] 15 处全部改为 `:model-value="form"` + 单键原地写回，`reactive` `form` 实例引用不变
- [x] 联动字段防快照覆盖陷阱已按「先写回后联动」规避并单测实证
- [x] 未改动任何 API 路径 / 参数结构 / 必填校验 / 计算公式

---

## 六、`HolidayApplyView.vue` 未定义 CSS 令牌清零（任务卡 §3 序号 3②）

| 位置（修复前 → 修复后） | 原值 | 新值 | 依据 |
|---|---|---|---|
| `.holiday-instructions h4` `font-size`（:294 → :314） | `var(--font-size-body)` | `var(--font-size-small)` | `src/styles/tokens.scss:246` 已定义 |
| `.holiday-instructions h4` `color`（:295 → :315） | `var(--text-regular)` | `var(--form-instructions-title)` | `src/styles/tokens.scss:190` 已定义 |

被替换的两个令牌在全仓 `src/styles/tokens.scss` 中 **0 定义**（只读脚本复验），修复后 `HolidayApplyView.vue` 未定义令牌清零。
`pnpm check:colors`（D18 硬编码色值门禁）不受影响——本卡未引入任何十六进制色值 / `rgb()` / `hsl()`。

- [x] `HolidayApplyView.vue` 未定义 CSS 令牌清零，替换目标令牌均真实存在

---

## 七、门禁单测与 7 视图回归单测（任务卡 §3 序号 10）

### 7.1 新增 spec 与用例数

| 文件 | 用例数 | 内容 |
|---|---|---|
| `tests/unit/flow/flow-field-grid-gate.spec.ts` | **11** | 门禁负向（Pascal / kebab / 同文件多处 / 带参数 v-model 放行 / 其他组件 v-model 不误报 / 插槽内 v-model 不误报）、正向（`:model-value` + `@change` 放行 / `:model-value` + `@update:model-value` 放行）、防绕过（`eslint-disable` 被 `eslint-comments/no-restricted-disable` 拦截）、组件契约自检 2 例（单键写回生效 / 不监听则静默丢弃的反证） |
| `tests/unit/modules/flow/holiday/flow-field-grid-regression.spec.ts` | **4** | HolidayApplyView：真实 DOM 输入 → form；保存载荷；门禁接线；ESLint 零违规自锁 |
| `tests/unit/modules/flow/hr-attendance/flow-field-grid-regression.spec.ts` | **14** | 4 视图 ×（真实 DOM 输入 / 保存载荷 / 门禁接线）+ 门禁零违规自锁 2 例 |
| `tests/unit/modules/flow/admin-general/flow-field-grid-regression.spec.ts` | **9** | FinPay 与 Stay：真实 DOM 输入 / 保存载荷 / 门禁接线 + StateOut 联动陷阱专项 + 门禁零违规自锁 |
| **合计** | **38** | 全部挂载**真实视图 + 真实 `FlowFieldGrid`（未 stub）**，API 层以 `vi.spyOn` mock，不依赖后端 |

### 7.2 逐视图「真实输入 → 载荷生效」验证结果

| 视图 | 第 1 层：真实 DOM 输入 → composable 状态 | 第 2 层：保存/提交载荷携带新值 | 第 3 层：门禁接线回归（`$emit('change', k, v)` → `form` 原地更新） | 勾对 |
|---|---|---|---|---|
| `HolidayApplyView.vue` | `wfTitle` 内置 `<input>`（`.field-wide` 第 1 个 `.el-input__inner`）与 `tripReason` 内置 `<textarea>` `setValue` → `form.wfTitle` / `form.tripReason` 更新 | 点「保存」→ `saveHolidayApi` 调 1 次，`payload.wfBaseMsg.wfTitle` 与 `payload.holiday.tripReason` 携带 DOM 输入值 | 2 张网格逐个 emit `wfTitle` / `importance` → 原地更新 + 同一 reactive 实例 | [x] |
| `AttendanceUnusualView.vue` | 插槽内 `clockReason` `<textarea>` `setValue` → `form.clockReason` | 点「保存」→ `saveAttenApi` 调 1 次，`payload.attenAllege.clockReason` 携带新值 | 2 张网格 emit `wfTitle` → 原地更新 | [x] |
| `OutApplyView.vue` | 插槽内 `outReason` `<textarea>` → `form.outReason` | `saveOutApi` 调 1 次，`payload.outReason`（**顶层扁平键**） | 同上 | [x] |
| `WorkOvertimeView.vue` | 插槽内 `workReason` `<textarea>` → `form.workReason` | `saveOvertimeApi` 调 1 次，`payload.overtime.workReason` | 同上 | [x] |
| `WorkTravelApplyView.vue` | 插槽内 `tripReason` `<textarea>` → `form.tripReason` | `saveTripApi` 调 1 次，`payload.tripReason`（**顶层扁平键**） | 同上 | [x] |
| `FinancialInvitationApplyView.vue` | `transferAmount` 数字框 / `outAccount` 输入框 / `outBank` 文本域 `setValue` → `form` 同键更新 + 实例引用不变 | `saveFinPayApi` 调 1 次，`payload.finPay.{transferAmount,outAccount,outBank}` 携带新值 | 3 张网格逐个 emit（`applyDate` / `depositDisplay` / `outAccount`）→ 原地更新 | [x] |
| `StateOutApplyView.vue` | `stayPerson` / `phone` 输入框、`remark` 文本域 `setValue` → `form` 同键更新 | `saveStayApi` 调 1 次，`payload.stay.{stayPerson,phone,remark}` 携带新值 | 2 张网格 emit（`orgName` / `phone`）→ 原地更新；**联动陷阱**：`sex='1'` → `form.sex==='1'` 且 `form.sexName` 等于 `STAY_SEX_OPTIONS` 中 `value==='1'` 的 label（`inOutStay` / `isContinue` 同）；`stayPerson` 经 change 原地写回 | [x] |

> 载荷键路径均由实现方先读 composable / `finPayStayPure.ts` 的 payload 组装函数确认后断言，未猜测。`transferAmount` 经 `el-input` 写回的值为**字符串**（未加 `.number` modifier），按实测值断言。

### 7.3 「修复前必失败」负向实证（回归网有效性）

| 分片 | 实证方式 | 结果 |
|---|---|---|
| A（holiday） | 临时摘除 `@change="onFieldChange"` 后复跑 | 第 1/2/3 层全部失败（`expected '' to be '系统管理员_请假申请'` / `'门禁回归值'`），已完整还原 |
| B（hr-attendance） | 临时 spec 逐字复刻 Vue 3 编译器对 `v-model="form"`（reactive 非 ref）生成的处理器 `$event => (_isRef(form) ? (form.value = $event) : null)`，挂载真实 `FlowFieldGrid` 后 `setValue` | 实测 `form.wfTitle` 仍为 `''`，证明修复前输入被静默丢弃；临时 spec 跑完已删除，`git status` 干净 |
| C（admin-general） | 临时把两视图改回修复前接线（`v-model="form"` / `@change="handleFieldChange"`）后重跑 | **exit 1，9 failed (9)**（`expected '' to be '123'`、`expected '技术部' to be '门禁回归值'`、`expected '' to be '1'`、ESLint 自锁报 3 处命中），随后完整还原并复核 diff |

- [x] 门禁单测锁定正负向用例（含 kebab-case、带参数 v-model、其他组件、插槽内 v-model 四类不误报）
- [x] 7 个视图全覆盖「真实输入 → 保存/提交载荷包含输入值」回归单测且全绿
- [x] 三个分片均以「改回修复前接线必失败」实证回归网有效性

---

## 八、卡内 Subagent 编排与写权限边界（任务卡 §2.3）

| 分片 | 负责视图 | 独占写范围 | 结果 |
|---|---|---|---|
| 主 Agent（串行先行） | 公共层 | `src/flow/components/FlowFieldGrid.vue`、`eslint.config.mjs`、`tests/unit/flow/**`、`docs/checklists/flow-field-grid-regression.md` | 已完成：注释加固 + 门禁规则 + 11 例门禁单测；`pnpm lint` 修复前 15 error 交叉验证通过后才派发分片 |
| Subagent A | `holiday` | `src/modules/flow/holiday/views/HolidayApplyView.vue`、`tests/unit/modules/flow/holiday/**` | 完成：4 例全绿 |
| Subagent B | `hr-attendance` 4 视图 | 4 个 `.vue`、`tests/unit/modules/flow/hr-attendance/**` | 完成：14 例全绿 |
| Subagent C | `admin-general` 2 视图 | 2 个 `.vue`、`tests/unit/modules/flow/admin-general/**` | 完成：9 例全绿 |

三分片文件集严格正交，无写冲突；均未执行 `git` 写操作、未跑 `pnpm verify` / `build` / `typecheck`（避免与并行分片争抢 `tsconfig.tsbuildinfo`）。共享任务看板已建 3 条任务并绑定 Owner 与写范围。

- [x] 主 Agent 公共层先行 + 3 分片文件集正交并行 + 主 Agent 收口

---

## 九、验证命令与真实退出码（均在 worktree 内）

| # | 命令 | 退出码 | 关键输出 |
|---|---|---|---|
| 1 | `pnpm install --frozen-lockfile` | 0 | Done in 11.5s |
| 2 | `pnpm vitest run tests/unit/flow/flow-field-grid-gate.spec.ts` | 0 | **11 passed (11)** |
| 3 | `pnpm vitest run tests/unit/flow` | 0 | **11 files / 108 passed**（含既有 `flow-field-grid.spec.ts` 5 例，公共层无回归） |
| 4 | `pnpm vitest run tests/unit/flow tests/unit/modules/flow/holiday tests/unit/modules/flow/hr-attendance tests/unit/modules/flow/admin-general`（任务卡 §7 指定） | 0 | **24 files / 410 passed** |
| 5 | `pnpm lint`（修复后） | 0 | `✖ 25 problems (0 errors, 25 warnings)`，warning 与基线逐条相同 |
| 6 | `npx prettier --check <本卡 13 个文件>` | 0 | All matched files use Prettier code style! |
| 7 | `pnpm verify` | 0 | 见第十节：typecheck / lint(0 error, 25 warning) / format:check / check:colors / **test:unit 255 files·5027 tests 全过** / build 全绿 |
| 8 | 主工作区 `git -C D:\hf-project\oa\oa-web status` | — | 全程干净，HEAD 恒为 `17a3aa9`，主工作区零改动 |

---

## 十、`pnpm verify` 全量结果（收口实跑，exit 0）

| 子命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm typecheck`（`vue-tsc -b`） | 0 | 无输出（无类型错误） |
| `pnpm lint`（`eslint .`） | 0 | `✖ 25 problems (0 errors, 25 warnings)`；25 个 warning 全部为既有 `vue/one-component-per-file`，与开工基线逐条相同 |
| `pnpm format:check`（`prettier --check .`） | 0 | `Checking formatting... All matched files use Prettier code style!` |
| `pnpm check:colors` | 0 | 无违规输出 |
| `pnpm test:unit`（`vitest run`，全仓） | 0 | **`Test Files 255 passed (255)` / `Tests 5027 passed (5027)`**，Duration 132.35s |
| `pnpm build`（`vue-tsc -b && vite build`） | 0 | `✓ built in 40.57s`（chunk >500kB 提示为既有告警，非本卡引入） |

`pnpm verify` 串联命令 `pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:colors && pnpm test:unit && pnpm build` 整体 **exit 0**。

- [x] `pnpm verify` 六项全绿，`max-lines`（≤400 有效行）全部通过：本卡最大文件 `WorkTravelApplyView.vue` 336 有效行，其余均更低；零直调 `axios` / `@/core/http`；零硬编码色值；中文规范（D5）

---

## 十一、偏差、残留与上报（不隐瞒）

### 偏差 1（需独立审查/Owner 知悉）：门禁规则 ID 用 `vue/no-restricted-syntax`，非任务卡字面的 `no-restricted-syntax`

任务卡 §3 序号 2 要求「新增针对 `.vue` 文件的 `no-restricted-syntax` 规则」。实测本仓工具链下**裸 `no-restricted-syntax` 的选择器在 Vue 模板 AST 上恒不命中**（`vue-eslint-parser@9.4.3` 的 `parseForESLint` 不返回 `visitorKeys` → ESLint 主遍历器不进入 `Program.templateBody`；实测 `Program` 选择器命中、`VElement` 选择器 0 命中），若按字面落地将得到一条**永不生效的门禁**。故采用 eslint-plugin-vue 对同名核心规则的模板扩展 `vue/no-restricted-syntax`（内部走 `defineTemplateBodyVisitor`），AST 口径（`VElement.name` 小写、`VDirectiveKey[name.name='model'][argument=null]`）、选择器语义、中文提示、防绕过配置全部按任务卡执行；`eslint-comments/no-restricted-disable` 中并列登记 `'no-restricted-syntax'` 与 `'vue/no-restricted-syntax'` 两个 ID。**此举是让门禁生效，不是绕过门禁。**

### 偏差 2：4 个 hr-attendance 视图无内置可编辑字段，回归单测分层设计

`isFieldEditable()` 对 `readonly: true` 恒返回 false。实测 4 个 hr-attendance 视图唯一非插槽字段 `wfTitle` 均为 `readonly: true`，**没有任何内置可编辑字段**，全部可编辑字段走 `slotName` 插槽；即这 4 处 `v-model` 属**潜在陷阱**（内置控件一旦启用即静默丢值）而非当期功能缺陷。回归单测因此分三层：插槽内真实控件 DOM 输入 → 载荷生效；`$emit('change', k, v)` 门禁接线回归；ESLint 零违规自锁。**未为凑测试而修改任何视图字段定义。**

### 偏差 3：未定义 CSS 令牌仅按任务卡修 `HolidayApplyView.vue`，其余 6 处只上报

`--font-size-body` / `--text-regular` 在 `tokens.scss` 中 0 定义，全仓 `src/` 共 7 个文件 14 处：

| 文件 | 行 | 是否本卡范围 | 处理 |
|---|---|---|---|
| `holiday/views/HolidayApplyView.vue` | 294, 295 | 是（任务卡 §3 序号 3②） | **已修** |
| `hr-attendance/views/OutApplyView.vue` | 245, 246 | 是（允许改写文件集） | **未改**，上报 |
| `hr-attendance/views/WorkTravelApplyView.vue` | 323, 324 | 是（允许改写文件集） | **未改**，上报 |
| `project-bid/views/LetterOfGuaranteeApplyView.vue` | 188, 189 | 否（任务卡 §5 明令不改 `project-bid`） | 未改，上报 |
| `project-bid/views/DetectionPurchaseView.vue` | 174, 175 | 否 | 未改，上报 |
| `project-bid/views/BidResultFlowView.vue` | 393, 394 | 否 | 未改，上报 |
| `project-bid/views/BidProjectFlowView.vue` | 417, 418 | 否 | 未改，上报 |

严格按任务卡字面执行（「严格按照任务卡」+ §5 不改 `project-bid`），其中 `OutApplyView` / `WorkTravelApplyView` 两处虽在允许改写文件集内，仍不越权修改，交由 Owner/主控裁定（建议与 T-0045 字号令牌收敛一并处理）。

### 残留 4：`eslint-comments/no-restricted-disable` 覆盖不到 `.vue` 模板 HTML 注释

实测 `.vue` 模板内 `<!-- eslint-disable-next-line vue/no-restricted-syntax -->` **可压制本规则且不被 `eslint-comments/no-restricted-disable` 拦截**（该插件读不到由 `vue/comment-directive` 处理的模板注释）；`<script>` 块内 `// eslint-disable` 与 `.ts` / `.mjs` 文件已被覆盖。此限制对**全部 `vue/*` 规则**一视同仁，属工具链既有缺口，非本卡引入。已在 `eslint.config.mjs` 注释中如实注明。

### 上报 5：`AttendanceUnusualView.vue` 保存**会**跑字段校验（与普遍认知不符）

实测该视图保存路径要求 `clockDate` → `clockType`（旧 `onSave` validateForm :521, :548），与其余 6 个视图「保存不跑校验」不同。已在单测中先补 `form.clockDate` / `form.clockType` 再点保存，**未改视图行为**。请主控核对该视图既有核对表口径是否需要修订。

### 上报 6：`ReturnToWorkEarlyView.vue`（hr-attendance，非本卡范围）存在多余事件告警

该视图已正确使用 `@update:model-value`（eslint 0 error），但未监听 `FlowFieldGrid` 的 `change` 事件，跑 `resumption-return.spec.ts` 时会打 `[Vue warn]: Component emitted event "change" but it is neither declared...`（3 条 stderr，测试仍全过）。建议由对应分片 Owner 裁定是否补 `@change` 监听或调整 `FlowFieldGrid`  emits 声明。**本卡未修改该视图。**

### 上报 7：`el-input` 的 `:id` 透传行为在不同挂载上下文下表现不一致（观察项，无需动作）

主 Agent 直挂 `FlowFieldGrid` 实测 `:id` **未**透传到内层 `<input>`（仅落在 `<label for>`）；分片 C 在全视图上下文下实测 `#field-outAccount` **可**定位成功（element-plus@2.14.7 `input.vue` 模板 `:id="inputId"`，`useFormItemInputId` 取 `props.id`）。本卡全部单测统一采用 `placeholder` / `.el-input__inner` / `.el-textarea__inner` 定位，两种上下文下均稳定，故无需处理；仅登记供后续测试编写参考。

### 上报 8：旧系统疑似问题

无新增（本卡为新仓门禁与回归修复卡，无旧页面迁移对照；未发现旧前端 `76d34685` 新疑似 bug）。

---

## 十二、台账更新说明

任务卡未要求更新 `docs/migration-ledger.md`（主控独占文档），本卡不触碰。`docs/legacy-issues.md` 同样为主控独占，本卡不改动；上述上报 5/6 已在本核对表逐条列明，供主控决定是否登记 LI 条目。
