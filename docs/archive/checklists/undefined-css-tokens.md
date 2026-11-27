# T-0054 核对表：全仓未定义 CSS 设计令牌清零与 check:colors 门禁加固（undefined-css-tokens）

> **任务卡**：`docs/tasks/T-0054.md`（阶段 3 · 实机验收前收尾单卡：11 文件 44 处未定义 CSS 令牌清零 + `pnpm check:colors` 增补未定义变量检测）
> **角色**：执行（Worker）
> **分支 / Worktree**：`feat/T-0054-undefined-css-tokens` / `D:\hf-project\oa-worktrees\oa-web-T-0054`
> **开工基准**：新仓 `main` = `45aa70b`（任务卡指定最新 main，实测一致）；旧前端只读基准 = `76d3468578c79a71bf2c14c58f364049fc76109a`（与任务卡 §1 登记一致；本卡为新仓样式治理卡，无旧页面迁移对照）
> **本表为 T-0054 专用独立新文件**，未修改任何既有核对表，未触碰主控独占文档（tasks / ledger / decisions / MASTER-PLAN）。

---

## 一、任务卡完成标准对照（任务卡 §6）

| # | 完成标准 | 结果 | 勾对 |
|---|---|---|---|
| 1 | 独立 worktree `D:\hf-project\oa-worktrees\oa-web-T-0054` 隔离开发 | 从 `main` `45aa70b` 建分支 + worktree；全部改动仅在该 worktree；主工作区零改动 | [x] |
| 2 | 升级后的 `pnpm check:colors` 修复前准确检出 11 文件 44 处，修复后双零违规 | 探针 exit 1：0 硬编码色值 + **44 处未定义变量**（11 文件，逐行与任务卡 §3.2 一致）；修复后 exit 0，双类 0 违规 | [x] |
| 3 | 新增门禁正负向单测全绿，既有单测无回归 | 新增 `tests/unit/css-tokens-gate.spec.ts` 17 例全绿；既有 `gates.spec.ts` 11 例不修改全绿；任务卡 §7 定向命令 39 文件 700 测试全绿 | [x] |
| 4 | 独立核对表逐项打勾，`pnpm verify` 全绿 | 本文件；`pnpm verify` 实跑全绿（见第九节） | [x] |
| 5 | 独立审查通过后 squash 合入 main 并清理 worktree/分支 | 已独立审查通过（绑定 `40cf531fe952621fef4f7ea69698d5c6421d0182`）并 squash 合入 `main`（`22018396bbd707066b7a41bf5c8202ce53ec50be`），worktree 与分支已清理 | [x] |

---

## 二、开工即时对齐复核（只读脚本实测 vs 任务卡口径）

按 AGENTS.md §10「全量数据提取一律用只读脚本完成并给出 文件:行 依据」，开工以 Node 只读脚本对 `src/`（1392 个 `.vue/.ts/.scss/.css`，含 tokens.scss）做 `var(--*)` 全量提取与分类，与任务卡 §2.1/§3.2 口径逐项核对：

| 口径 | 任务卡登记 | 开工实测 | 结论 |
|---|---|---|---|
| 未定义变量合计 | 11 文件 44 处 | **11 文件 44 处** | 一致 |
| 簇 A（6 流程视图） | 12 处（`--font-size-body`×6 + `--text-regular`×6） | 12 处 / 6 文件，行号逐一吻合（265-266 / 343-344 / 417-418 / 393-394 / 174-175 / 188-189） | 一致 |
| 簇 B（个人中心 4 文件） | 31 处 | 31 处：CurrUserLoginInfo 7 + ChangePwdView 5 + CurrUserView 17（含 L300 嵌套 fallback 双重检出）+ PersonalScheduleView 2 | 一致 |
| 簇 C（绩效 V1） | 1 处（FormEditorShell.vue:182） | 1 处 | 一致 |
| 全仓其余文件误报 | 0 | 0（1380 个非违规文件零命中） | 一致 |
| 既有硬编码色值 | 0（T-0001 起门禁常驻） | 0（基线 `pnpm check:colors` exit 0） | 一致 |

**与任务卡字面口径无差异**：44 处 = 43 个替换点 + `CurrUserView.vue:300` 一行内嵌套 fallback 贡献的第 44 处（`var(--oa-bg-active, var(--oa-bg-hover))` 两个未定义引用），任务卡已按「300[2处合并为1处]…共 17 处」预登记，实测与登记口径自洽。

---

## 三、门禁升级设计与实现（任务卡 §3.1）

### 3.1 既有导出 100% 兼容

- `stripLineComment` / `scanContent` / `scanProject` / `ALLOWED_RELATIVE_PATH` 四个既有导出**签名与行为逐字保持**；
- 内部仅做两项等价重构（行为经单测锚定）：① `scanContent` 的行清洗逻辑（HTML / 块 / 行注释状态机）原样提取为内部生成器 `iterateCodeLines`，两类检查共用，`violation.content` 仍记原始行 trim；② `scanProject` 的文件遍历提取为共享 `walkSourceFiles`，目录 DFS 顺序、`scannedCount` 语义（含 tokens.scss 计数）与既有断言一致；
- `tests/unit/gates.spec.ts` **零修改**，11 例全绿（含 `scanProject` 临时工程精准豁免反例、`scannedCount=2` 断言）。

### 3.2 新增导出（`scripts/check-hardcoded-colors.d.mts` 同步声明，供 TS 侧类型解析）

| 导出 | 职责 |
|---|---|
| `parseDefinedTokens(content)` | 从 tokens 内容提取全部 `--xxx:` 定义名（剥离注释后逐行匹配；`:root` 与媒体查询块内声明均计入，注释内声明不计） |
| `collectLocalDefinedVars(content)` | 同文件局部定义集：样式块 `--xxx:` 声明 + Vue 动态内联样式引号键（对象字面量键位：行首或 `{`/`,` 之后 + 引号键 + 同行冒号） |
| `scanUndefinedCssVars(content, filePath?, definedTokens?)` | 单内容未定义变量扫描，复用 `ColorViolation` 结构（`match` 记未定义变量名） |
| `scanProjectCssVars(targetDir, rootDir?, tokensFile?)` | 工程级扫描；默认令牌文件 `<rootDir>/src/styles/tokens.scss`，缺失即抛错（fail-fast，防空定义集误报全仓）；tokens.scss 自身按定义源豁免（与 `ALLOWED_RELATIVE_PATH` 既有语义一致） |

### 3.3 引用解析算法

- 逐行（剥离 HTML / 块 / 行注释后）匹配 `\bvar\s*\(`，对每个调用以**括号配平**提取第一个参数；
- **嵌套 fallback**：`var(--a, var(--b))` 中每个 `var(` 独立提取 → 双重检出（`CurrUserView.vue:300` 真实形态）；
- **动态插值**：参数含 `${` 时取静态前缀，对「tokens 定义集 / 本文件局部集」做前缀匹配——`var(--chart-color-${(index % 8) + 1})`（`useSubordinateResult.ts:96`）命中 `--chart-color-1..8` 放行，`var(--oa-${x})` 不命中则报错，静态可判定的拼写错误零逃逸；
- **整体插值**：`var(${tokenName})`（`convert.ts:387`）不以 `--` 开头，无法静态判定，跳过不误报；
- **合法放行（满足任一，零文件名白名单）**：① `--el-` 前缀（Element Plus 官方变量）；② tokens.scss 已定义；③ 当前文件自身局部定义（样式块声明或 `:style="{ '--xxx': ... }"` 动态键）。

### 3.4 CLI（`pnpm check:colors`）

串联既有硬编码色值扫描与新增未定义变量扫描：分类分组输出（一、硬编码色值；二、未定义 CSS 变量引用），任一类非零即 exit 1；成功文案升级为「未在 src/ 中发现硬编码色值或未定义 CSS 变量引用」。

### 3.5 探针中间态说明（如实登记）

按任务卡 §3.1 要求，先升级脚本、**未动业务文件**时实跑 `pnpm check:colors`（见第九节）：exit 1 且精准 44 处。此时新增 spec 中的「全仓回归锚点」（真实 `src/` 扫描 0 违规）按预期尚未满足——属探针设计的必然中间态，业务修复后转绿（第九节复跑记录）。

### 3.6 D18 / D5 合规

- 单文件有效行（跳过空行与注释）：`check-hardcoded-colors.mjs` 431 行 / **有效 265 行**；`.d.mts` 44 行 / 31 行；`css-tokens-gate.spec.ts` 351 行 / **有效 296 行**，均 ≤ 400（ESLint `max-lines` 仅覆盖 `src/**`，仍按任务卡 §4.3 自律达标）；
- 零 `eslint-disable`、未改任何 ESLint / Prettier 规则配置、未扩大任何排除清单（门禁加固全部落在检查脚本自身，即任务卡授权范围）；
- 注释、单测描述、核对表均为中文（D5）。

---

## 四、修复前探针证据（44 处，业务文件未动）

命令（worktree 内）：`pnpm check:colors` → **exit 1**，关键输出：

```
[check:colors] 失败：共发现 0 处硬编码颜色违规、44 处未定义 CSS 变量引用（共扫描 1392 个文件）：
[check:colors] 二、未定义 CSS 变量引用（请改用 src/styles/tokens.scss 已定义令牌、Element Plus 官方 --el-* 变量或本文件局部声明）：
```

逐文件处数（完整 `文件:行 -> [变量] 原文` 见第五节映射表）：

| 文件 | 处数 | 未定义变量 |
|---|---|---|
| `src/modules/flow/hr-attendance/views/OutApplyView.vue` | 2 | `--font-size-body`、`--text-regular` |
| `src/modules/flow/hr-attendance/views/WorkTravelApplyView.vue` | 2 | 同上 |
| `src/modules/flow/project-bid/views/BidProjectFlowView.vue` | 2 | 同上 |
| `src/modules/flow/project-bid/views/BidResultFlowView.vue` | 2 | 同上 |
| `src/modules/flow/project-bid/views/DetectionPurchaseView.vue` | 2 | 同上 |
| `src/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue` | 2 | 同上 |
| `src/modules/performance-v1/components/form-editor/FormEditorShell.vue` | 1 | `--font-size-large` |
| `src/modules/personal/components/CurrUserLoginInfo.vue` | 7 | `--oa-text-primary`×3、`--oa-text-secondary`×1、`--oa-border-color`×2、`--oa-radius-sm`×1 |
| `src/modules/personal/views/ChangePwdView.vue` | 5 | `--oa-radius-md`、`--oa-border-color`、`--oa-bg-card`、`--oa-text-primary`、`--oa-text-secondary` |
| `src/modules/personal/views/CurrUserView.vue` | 17 | `--oa-border-color`×5、`--oa-bg-card`、`--oa-radius-sm`×2、`--oa-text-primary`×3、`--oa-bg-hover`×2（L296 + L300 内层）、`--oa-bg-active`、`--oa-color-primary`、`--oa-text-secondary`×2 |
| `src/modules/personal/views/PersonalScheduleView.vue` | 2 | `--oa-border-color`、`--oa-bg-card` |
| **合计** | **44** | 11 文件 |

其余 1380 个文件零命中（0 误报）。

---

## 五、44 处逐处映射核对（行号为修复前基线 `45aa70b` 行号；令牌行号指 `src/styles/tokens.scss`）

### 5.1 簇 A：6 个流程视图侧栏说明标题（12 处，逐字对齐 T-0053 已合入 `HolidayApplyView.vue` 口径）

统一规则：`var(--font-size-body)` → `var(--font-size-small)`（tokens.scss:246）；`var(--text-regular)` → `var(--form-instructions-title)`（tokens.scss:190）。

| 文件 | 行:属性 原引用 → 新引用 | 处数 |
|---|---|---|
| `src/modules/flow/hr-attendance/views/OutApplyView.vue` | L265 `font-size: var(--font-size-body)` → `var(--font-size-small)`；L266 `color: var(--text-regular)` → `var(--form-instructions-title)` | 2 |
| `src/modules/flow/hr-attendance/views/WorkTravelApplyView.vue` | L343、L344 同上 | 2 |
| `src/modules/flow/project-bid/views/BidProjectFlowView.vue` | L417、L418 同上 | 2 |
| `src/modules/flow/project-bid/views/BidResultFlowView.vue` | L393、L394 同上 | 2 |
| `src/modules/flow/project-bid/views/DetectionPurchaseView.vue` | L174、L175 同上 | 2 |
| `src/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue` | L188、L189 同上 | 2 |

- [x] 6 文件 12 处全部替换，替换后 `font-size`/`color` 属性均指向真实令牌
- [x] 与 T-0053（`d4934e7`）对 `HolidayApplyView.vue` 的替换逐字一致（git show 实测），仓内口径统一

### 5.2 簇 B：个人中心 4 文件 `--oa-*` 前缀对齐（31 处）

统一映射：`--oa-text-primary`→`--text`(:29)；`--oa-text-secondary`→`--muted`(:30)；`--oa-border-color`→`--line`(:26)；`--oa-bg-card`→`--card`(:25)；`--oa-radius-md`→`--radius-card`(:56)；`--oa-radius-sm`→`--radius-button`(:58)；`--oa-bg-hover`→`--table-hover-bg`(:153)；`--oa-color-primary`→`--blue`(:9)；`var(--oa-bg-active, var(--oa-bg-hover))`（仅 CurrUserView L300）→`var(--tree-selected-bg)`(:155)。

| 文件 | 行:属性 原引用 → 新引用 | 处数 |
|---|---|---|
| `src/modules/personal/components/CurrUserLoginInfo.vue` | L68 `color` oa-text-primary→text；L79 `border-radius` oa-radius-sm→radius-button；L80 `border` oa-border-color→line；L89 `color` oa-text-secondary→muted；L93 `color` oa-border-color→line；L97 `color` oa-text-primary→text；L124 `color` oa-text-primary→text | 7 |
| `src/modules/personal/views/ChangePwdView.vue` | L167 `border-radius` oa-radius-md→radius-card；L168 `border` oa-border-color→line；L169 `background` oa-bg-card→card；L179 `color` oa-text-primary→text；L186 `color` oa-text-secondary→muted | 5 |
| `src/modules/personal/views/CurrUserView.vue` | L230 `border` oa-border-color→line；L231 `background` oa-bg-card→card；L247 `border-right` oa-border-color→line；L253 `border-bottom` oa-border-color→line；L282 `border-radius` oa-radius-sm→radius-button；L284 `color` oa-text-primary→text；L296 `background` oa-bg-hover→table-hover-bg；**L300 `background: var(--oa-bg-active, var(--oa-bg-hover))` → `var(--tree-selected-bg)`（一行 2 处，整串优先替换）**；L302 `color` oa-color-primary→blue；L316 `color` oa-text-primary→text；L333 `color` oa-text-secondary→muted；L340 `border` oa-border-color→line；L341 `border-radius` oa-radius-sm→radius-button；L348 `border` oa-border-color→line；L367 `color` oa-text-secondary→muted；L374 `color` oa-text-primary→text | 17 |
| `src/modules/personal/views/PersonalScheduleView.vue` | L171 `border` oa-border-color→line；L172 `background` oa-bg-card→card | 2 |

- [x] 31 处全部替换，目标令牌均为 tokens.scss 既有标准令牌（行号依据如上）
- [x] **替换顺序正确**：L300 嵌套 fallback 整串优先替换为 `var(--tree-selected-bg)`，随后才替换其余单项——顺序颠倒会残留 `--oa-bg-active`（修复后 `git grep var(--oa-` 零命中实证）
- [x] 未在 tokens.scss 新增任何 `--oa-*` 同义别名（任务卡 §4.1）

### 5.3 簇 C：绩效 V1 死变量收敛（1 处）

| 文件 | 行:属性 原引用 → 新引用 | 处数 |
|---|---|---|
| `src/modules/performance-v1/components/form-editor/FormEditorShell.vue` | L182 `font-size: var(--font-size-large, 18px)` → `font-size: 18px` | 1 |

- [x] `--font-size-large` 全仓未定义，浏览器恒取 fallback `18px`；收敛为等效字面值，零视觉变化（对齐 T-0045 展示型字号备案口径）

### 5.4 diff 纯净度审计

- [x] 11 个业务文件 diff 共 44 个变更行（22 删 + 22 增），**全部**为 `<style>` 块内属性声明行（`font-size` / `color` / `border` / `border-radius` / `background`）；零模板结构、零脚本逻辑、零接口改动（任务卡 §5）
- [x] 改动文件面精确：13 个已跟踪修改 + 2 个新增（spec + 本核对表），无临时文件、无范围外文件

---

## 六、合法放行锚点与 0 误报证据

以下真实用法经探针与单测双重锚定，修复前后均正确放行（零误报、零文件名特判）：

| 锚点 | 位置 | 放行依据 |
|---|---|---|
| Element Plus 官方变量 `--el-bg-color`、`--el-text-color-primary` 等 8 种 | `src/modules/performance-v2-settings/**`、`src/styles/element-theme.scss` 等 | 规则① `--el-` 前缀 |
| 工具箱填充色动态键 | `src/modules/flow/engine-manage/components/WfDiagramDesigner.vue:159` `:style="{ '--palette-fill': getNodeFillVar(item.stepType) }"` + `:322` `var(--palette-fill, var(--flow-node-wait))` 消费 | 规则③ 局部动态键 |
| 帮助徽标填充色动态键 | `src/modules/flow/engine-manage/components/WfDrawHelpDialog.vue:82` + `:117` | 规则③ 局部动态键 |
| 图表色盘循环插值 | `src/modules/performance-v1/composables/useSubordinateResult.ts:96` `var(--chart-color-${(index % 8) + 1})` | 动态前缀命中 `--chart-color-1..8` |
| 水印层级字符串引用 | `src/core/watermark/index.ts:105` `'var(--z-watermark, 9000)'` | 规则② 已定义令牌 |
| 流程图节点填充整体插值 | `src/flow/diagram/convert.ts:387` `var(${tokenName})` | 非 `--` 开头，无法静态判定不误报 |
| 侧栏/开关等 `--el-*` 局部声明 | `src/layouts/components/sidebar-menu.scss:9-13`、`src/modules/performance-v1/views/GeneralSettingsView.vue:385-386` | 规则①+③ 双重满足 |

---

## 七、新增门禁单测清单（`tests/unit/css-tokens-gate.spec.ts`，17 例）

对应任务卡 §3.1-2 逐项：

| 任务卡要求 | 单测 |
|---|---|
| 已定义令牌放行 | 正例 1（tokens 令牌 + `--el-*` 混合放行） |
| 同文件局部 `--xxx:` 放行 | 正例 2（作用域样式自定义属性声明与消费） |
| `:style="{ '--xxx': ... }"` 放行 | 正例 3（WfDiagramDesigner/WfDrawHelpDialog 真实双形态） |
| （加固项）动态插值 / 字符串 fallback / 整体插值不误报 | 正例 4（`--chart-color-${i}`）、正例 5（`'var(--z-watermark, 9000)'`）、正例 6（`var(${tokenName})`） |
| 注释内 `var(--fake)` 忽略 | 负例 5（行 / 块 / HTML / 跨行块四类注释） |
| 未定义 `var(--non-existent)` 报错 | 负例 1（含 `file`/`line`/`match`/`content` 字段完整性断言） |
| 嵌套 fallback 双重检出 | 负例 2（CurrUserView.vue:300 真实形态）、负例 3（`var(--card, var(--oa-bg-card))` 仅检出未定义条） |
| （加固项）动态前缀不命中报错 | 负例 4（`var(--oa-${x})` → `--oa-${...}`） |
| （加固项）职责分离 | 负例 6（`scanContent` 不染指未定义变量、`scanUndefinedCssVars` 不染指硬编码色值） |
| （加固项）定义解析 | `parseDefinedTokens`（媒体查询块内声明计入、注释内声明不计）；`collectLocalDefinedVars`（同行三元引号不误计） |
| （加固项）工程级扫描 | `scanProjectCssVars` 临时工程精准检出（干净文件 0 误报、scannedCount 语义、tokens 缺失 fail-fast）；全仓回归锚点（真实 `src/` 0 违规常驻断言） |

---

## 八、既有单测回归与门禁兼容

- [x] `tests/unit/gates.spec.ts` 零修改，11/11 通过（重构后 `scanContent`/`scanProject` 行为不变）
- [x] 任务卡 §7 定向命令（gates + personal + hr-attendance + project-bid + performance-v1）：**39 个测试文件 / 700 个测试全部通过**
- [x] 既有全仓单测无回归（`pnpm verify` 内含 `vitest run` 全量，见第九节）

---

## 九、验证命令实跑记录（真实退出码）

| 命令 | 结果 |
|---|---|
| `git worktree add -b feat/T-0054-undefined-css-tokens ... main` | 成功，HEAD = `45aa70b` |
| `pnpm install`（worktree 内） | exit 0（Done in 14.7s，store 复用） |
| `pnpm check:colors`（**探针**：脚本升级后、业务修复前） | **exit 1**，0 硬编码 + 44 未定义变量，11 文件（第四节） |
| `git grep -nE "var\(--oa-\|var\(--font-size-body\)\|var\(--text-regular\)\|var\(--font-size-large" -- src`（修复后残留复验） | 零命中（exit 1） |
| `pnpm check:colors`（修复后） | **exit 0**「通过：未在 src/ 中发现硬编码色值或未定义 CSS 变量引用（共扫描 1392 个文件）」 |
| `pnpm vitest run tests/unit/css-tokens-gate.spec.ts tests/unit/gates.spec.ts` | exit 0，**28/28 通过** |
| `pnpm vitest run`（任务卡 §7 定向五目录 + gates） | exit 0，**39 文件 / 700 测试通过** |
| `pnpm exec prettier --check`（15 个改动文件） | 初检 2 文件（脚本 + 新 spec）格式警告 → `--write` 修复 → 复跑 `check:colors` 与两个门禁 spec 仍全绿 |
| `pnpm verify`（typecheck → lint → format:check → check:colors → test:unit → build） | **exit 0，全绿**（提交前最终树状态完整重跑） |

---

## 十、未验证说明（如实列明）

- 后端未启动（D19）：本卡为纯样式令牌治理，`pnpm verify` 不依赖后端，全部 mock/fixture；
- 未执行 Playwright E2E（`pnpm verify` 不含 E2E，任务卡验证命令亦未要求）；
- 簇 B 的 31 处修复是把「未定义变量失效」恢复为任务卡 §2.1 所述的预期视觉（实机中曾表现为卡片无背景色、边框透明失效），**不是新增视觉设计**；灰度前建议由 Owner 实机抽查个人中心 4 页（卡片背景/边框/导航悬停与选中态）与 6 个流程视图侧栏说明标题；
- 簇 C 为等效值收敛（fallback 恒生效 18px），零视觉变化；簇 A 与 T-0053 已合入口径逐字一致（该口径已经 T-0053 审查通过）。

---

## 十一、新发现疑似问题上报专节

| # | 问题 | 证据（文件:行） | 建议 |
|---|---|---|---|
| 1 | 无——任务卡 §3.2 登记行号与开工磁盘实测完全一致（`45aa70b` 与主控扫描基准同一 commit），无行号漂移 | 开工只读脚本实测（第二节） | 无需处理 |
| 2 | `--chart-color-${...}` / `var(${tokenName})` 两类动态用法无法静态精确定名，门禁按「前缀匹配 / 整体跳过」放行 | `useSubordinateResult.ts:96`、`convert.ts:387` | 已用正例 4/6 单测锚定；后续若新增动态令牌循环，须保持「静态前缀命中已定义令牌」形态 |
| 3 | 探针中间态：仅升级脚本未修业务文件时，新增 spec 的全仓回归锚点按预期失败（44 处） | 第九节探针记录 | 属探针设计使然，非缺陷；业务修复后转绿 |
