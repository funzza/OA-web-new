# 历史过程文档归档索引与路径映射规则（`docs/archive/`）

返回活文档总入口：[docs/README.md](../README.md)

本目录统一收口 `oa-web` 重写及收官加固过程中产生的全部历史任务卡、阶段核对单、视觉基准素材、Phase 0 专项调研与历史总纲规划。所有归档文件均通过 `git mv` 保留完整 Git 演进历史，仅作只读溯源留档，不再修改正文内容。

## 1. 两步无断链归档完成状态与受管口径（全部归档已完成）

- **当前总状态**：**Step 1 + Step 2 全部归档已完成**，总计归档精确 **`190` 份**历史受管文件；`docs/tasks/` 与 `docs/checklists/` 受管区已彻底清空（`git ls-files docs/tasks docs/checklists` 输出为空）。
- **Step 1（`T-0092` 已完成）**：将精确 `170` 个不再被门禁脚本直接依赖的历史过程文件迁入 `docs/archive/{tasks,checklists,visual-baseline,phase0}/`，同步完成 [decisions.md](../decisions.md)、[legacy-issues.md](../legacy-issues.md)、[migration-ledger.md](../migration-ledger.md) 中全部 Step 1 已归档路径的原子改写。
- **Step 2（`T-0095` 已完成）**：在 `T-0093`（第 4、5 册）与 `T-0094`（第 6 册）完成 `SEC-xxx` / `BD-xxx` / API 标识符唯一事实源交接后，由 `T-0095` 将剩余精确 `20` 个受管历史文件迁入 `docs/archive/{plans,checklists,tasks}/`，并移除 `docs/tasks/.gitkeep` 与 `docs/checklists/.gitkeep`，同时完成全部活文档与规则卡路径终扫改写。
- **门禁独立驱动声明（`MF-5`）**：5 份旧锚点定义底稿（`phase0-fullstack-security-audit.md` + 4 份 `phase1-bd-draft-*.md`）已全部归档至 `docs/archive/checklists/` 且不再被门禁脚本读取；`pnpm check:anchors`（`--strict`）现 **100% 独立由 [第 4 册](../handbook/04-security-architecture/00-overview-and-frontend-defense.md)（`docs/handbook/04-security-architecture/`）与 [第 6 册](../handbook/06-backend-blueprint/00-systemic-antipatterns.md)（`docs/handbook/06-backend-blueprint/`）驱动**。
- **受管盘点口径（`MF-7`）**：一切归档清点严格以 `git ls-files docs` 为准；主工作区中与当前任务无关的未跟踪本地文件不移动、不清理、不提交。

### 1.1 归档目录精确统计汇总（共 `190` 份）

| 归档子目录 | 精确文件数 | 涵盖范围 |
|---|---:|---|
| `docs/archive/tasks/` | **95** | `T-0001.md` ～ `T-0095.md`（Step 1 `91` 份 + Step 2 `4` 份） |
| `docs/archive/checklists/` | **71** | 阶段核对单、旧门禁锚点底稿、Phase 0 基线规格、Phase 3 实网验收与阶段回归报告（Step 1 `58` 份 + Step 2 `13` 份） |
| `docs/archive/plans/` | **3** | `MASTER-PLAN.md`、`REFACTOR-PLAN.md`、`FINAL-HARDENING-MASTER-PLAN.md`（Step 2 `3` 份） |
| `docs/archive/visual-baseline/` | **17** | 视觉基准文档、静态样板与基准截图（Step 1 `17` 份） |
| `docs/archive/phase0/` | **4** | `phase0-api-and-types.md`、`phase0-flow-and-vform.md`、`phase0-print-and-globals.md`、`phase0-summary.md`（Step 1 `4` 份） |
| **合计** | **190** | 受管区 `docs/tasks/`（`0`）与 `docs/checklists/`（`0`）均已清空 |

## 2. 权威《旧路径 → 归档新路径映射规则表》

### 2.1 Step 1 已完成归档映射（精确 `170` 个受管文件）

| 分类 | 文件数 | 历史旧路径 | 归档新路径 | 状态 |
|---|---:|---|---|---|
| 历史任务卡 | 91 | `docs/tasks/T-0001.md` ～ `docs/tasks/T-0091.md` | `docs/archive/tasks/T-0001.md` ～ `docs/archive/tasks/T-0091.md` | Step 1 已归档 |
| 历史核对单与阶段验收单 | 58 | `docs/checklists/*.md`（不含 Step 2 归档的 13 份） | `docs/archive/checklists/*.md` | Step 1 已归档 |
| 视觉基准文档、静态样板与截图 | 17 | `docs/visual-baseline/**` | `docs/archive/visual-baseline/**` | Step 1 已归档 |
| Phase 0 专项调研与总结报告 | 4 | `docs/phase0-api-and-types.md`、`docs/phase0-flow-and-vform.md`、`docs/phase0-print-and-globals.md`、`docs/phase0-summary.md` | `docs/archive/phase0/phase0-*.md` | Step 1 已归档 |

### 2.2 Step 2 已完成归档与权威源接棒映射（精确 `20` 个受管文件 + 清理 `2` 个 `.gitkeep`）

| 分类 | 文件数 | 历史旧路径 | 归档新路径 | 长期权威活文档接棒源（已激活） |
|---|---:|---|---|---|
| 历史总纲规划 | 3 | `docs/MASTER-PLAN.md`、`docs/REFACTOR-PLAN.md`、`docs/FINAL-HARDENING-MASTER-PLAN.md` | `docs/archive/plans/MASTER-PLAN.md`、`docs/archive/plans/REFACTOR-PLAN.md`、`docs/archive/plans/FINAL-HARDENING-MASTER-PLAN.md` | [docs/README.md](../README.md) 与 `docs/handbook/` 全部 7 册 |
| Phase 4 收官任务卡 | 4 | `docs/tasks/T-0092.md` ～ `docs/tasks/T-0095.md`（同步清理 `docs/tasks/.gitkeep`） | `docs/archive/tasks/T-0092.md` ～ `docs/archive/tasks/T-0095.md` | 历史工单只读留档 |
| 旧全栈安全审计与全局债务源（原门禁源） | 1 | `docs/checklists/phase0-fullstack-security-audit.md` | `docs/archive/checklists/phase0-fullstack-security-audit.md` | `147` 条 `SEC-xxx` 已交接至 `docs/handbook/04-security-architecture/`（[第 4 册总览](../handbook/04-security-architecture/00-overview-and-frontend-defense.md)）；`26` 条全局 `BD-001`～`BD-051` 已交接至 `docs/handbook/06-backend-blueprint/`（[第 6 册总纲](../handbook/06-backend-blueprint/00-systemic-antipatterns.md)） |
| 4 份 Phase 1 后端债模块底稿（原门禁源） | 4 | `docs/checklists/phase1-bd-draft-100-common-sys.md`、`docs/checklists/phase1-bd-draft-200-flow.md`、`docs/checklists/phase1-bd-draft-400-600-proj-stat-perf.md`、`docs/checklists/phase1-bd-draft-500-hr-asset-fin.md` | `docs/archive/checklists/phase1-bd-draft-*.md` | `208` 条模块 `BD-100`～`BD-690` 与 `src/api/` 全量 `1,167` 个导出 API 标识符已全部交接至 `docs/handbook/06-backend-blueprint/`（卷 1～卷 4） |
| Phase 0 代码基线与平台解耦规格 | 2 | `docs/checklists/phase0-code-and-type-baseline.md`、`docs/checklists/phase0-platform-decoupling-spec.md` | `docs/archive/checklists/phase0-code-and-type-baseline.md`、`docs/archive/checklists/phase0-platform-decoupling-spec.md` | 分别沉淀至 [第 2 册](../handbook/02-business-modules-map.md) 与 [第 5 册](../handbook/05-standalone-app-architecture.md) |
| Phase 3 破坏性实网验收报告 | 4 | `docs/checklists/phase3-write-closure-report.md`、`docs/checklists/phase3-security-pentest-report.md`、`docs/checklists/phase3-csp-theme-app-report.md`、`docs/checklists/phase3-final-acceptance.md` | `docs/archive/checklists/phase3-*.md` | 结论汇总沉淀至第 4 册、第 5 册与 [第 7 册](../handbook/07-destructive-testing-and-gray-release.md) |
| 阶段回归验收报告 | 2 | `docs/checklists/stage4-gray-and-regression.md`、`docs/checklists/stage6-final-regression.md`（同步清理 `docs/checklists/.gitkeep`） | `docs/archive/checklists/stage4-gray-and-regression.md`、`docs/archive/checklists/stage6-final-regression.md` | 阶段回归历史只读留档，灰度与运维基线沉淀至 [第 7 册](../handbook/07-destructive-testing-and-gray-release.md) |

## 3. 历史源码与配置注释冻结声明（`MF-3` / `MF-12`）

为避免对已通过 Phase 3 实网验收与全量单测的业务代码、测试与工具脚本引入纯注释噪音变更，仓库中既有的历史源码与配置注释内出现的旧 `docs/...` 路径引用**一律冻结不改写**，研发与审计人员查阅源码注释时统一按第 2 节映射表溯源。

经 Phase 4 实盘核定，冻结范围与精确统计口径如下：

| 目录 / 配置文件 | 冻结口径（实盘核定） | 处置策略 |
|---|---|---|
| `src/` | `74` 个文件，共 `76` 处注释引用 | 冻结不改写，按第 2 节映射表溯源 |
| `tests/` | `29` 个文件，共 `29` 行注释引用（另 `tests/unit/debt-anchors-gate.spec.ts` 中 `15` 行属门禁测试临时夹具字符串，不计入历史注释引用） | 冻结不改写，按第 2 节映射表溯源 |
| `scripts/` | `2` 处具名归档文档注释引用（`scripts/check-debt-anchors.mjs:73`、`scripts/preview-gray-next.mjs:3`；不含 `scripts/check-debt-anchors.mjs:937` 的目录通配说明注释） | 冻结不改写，按第 2 节映射表溯源 |
| 根配置 `vitest.config.ts:29` | `1` 处注释引用 | 冻结不改写，按第 2 节映射表溯源 |

## 4. 查阅与后续维护约定

- 归档目录下的历史文件仅作为审计证据与演进溯源保留，原则上不再编辑。
- 日常迭代产生的新决策、旧系统缺陷备案与路由台账变更，继续登记于 [decisions.md](../decisions.md)、[legacy-issues.md](../legacy-issues.md) 与 [migration-ledger.md](../migration-ledger.md)；架构规范、模块地图、安全审计、独立 App 演进、后端契约与运维手册统一更新至 `docs/handbook/` 对应分册。
