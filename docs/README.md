# OA 网页前端（oa-web）活文档体系总导航

本目录是 `oa-web` 仓库的长期权威活文档中心，统一承接架构白皮书、全站业务维护地图、开发与换皮指南、前后端安全审计、独立 App 演进、后端重写蓝图、破坏性验证与灰度运维手册，以及三份长期活台账和三角色协作规程。

## 1. 权威活文档手册（`docs/handbook/`，共 7 册，全部交付激活）

| 册序 | 权威手册名称 | 权威入口 | 核心内容概要 |
|---|---|---|---|
| 第 1 册 | 《总体架构与工程治理白皮书》 | [handbook/01-architecture-and-governance.md](./handbook/01-architecture-and-governance.md) | 技术栈与依赖版本基线、目录分层与单向依赖铁律、流程公共框架 `src/flow/`、八段机器门禁与 `/next/` 灰度构建、三角色治理及 `D1`～`D26` 架构决策速查 |
| 第 2 册 | 《全站 36 业务模块全景维护地图》 | [handbook/02-business-modules-map.md](./handbook/02-business-modules-map.md) | 26 个一级目录到 36 个业务模块标准恒等式、全站 36 模块路由/API/`BD`/`SEC` 号段与前后端定位总表、11 份父菜单守卫路由表与 `/myProfile` 白名单保护、高发 `LI-xxx` 避坑速查及暂缓/废弃范围 |
| 第 3 册 | 《开发规范、组件复用与换皮定制指南》 | [handbook/03-dev-guide-and-theming.md](./handbook/03-dev-guide-and-theming.md) | 新增页面与流程表单日常 SOP、五大加固铁律、Rule-of-Three 克制复用清单与 9 份异构自治反例、澄空浅色/星夜深色双主题换皮实战与第三套企业主题 5 步扩展模板 |
| 第 4 册 | 《前后端安全架构与全量安全审计报告》（4 卷） | • [00-overview-and-frontend-defense.md](./handbook/04-security-architecture/00-overview-and-frontend-defense.md)<br>• [01-backend-security-audit-001-399.md](./handbook/04-security-architecture/01-backend-security-audit-001-399.md)<br>• [02-backend-security-audit-400-699.md](./handbook/04-security-architecture/02-backend-security-audit-400-699.md)<br>• [03-new-backend-security-baseline.md](./handbook/04-security-architecture/03-new-backend-security-baseline.md) | 前端纵深安全防线（`SEC-001`～`SEC-039`）、后端全量只读穿透审计台账（唯一权威承接 147 条 `SEC-xxx` 并融合 Phase 3 实网坐实取证）与新后端安全基线 |
| 第 5 册 | 《独立桌面端 / 移动端 App 架构解耦与演进指南》 | [handbook/05-standalone-app-architecture.md](./handbook/05-standalone-app-architecture.md) | `src/core/platform/` 七文件薄适配层拓扑、动态换服/异步文件/受保护媒体 LRU/打印生命周期解耦，以及 Electron/Tauri 与 Capacitor/原生 WebView 壳层注入契约 |
| 第 6 册 | 《后端历史坏设计全景清算与新 REST 契约重写蓝图》（5 卷） | • [00-systemic-antipatterns.md](./handbook/06-backend-blueprint/00-systemic-antipatterns.md)<br>• [01-common-sys.md](./handbook/06-backend-blueprint/01-common-sys.md)<br>• [02-flow.md](./handbook/06-backend-blueprint/02-flow.md)<br>• [03-proj-stat-perf.md](./handbook/06-backend-blueprint/03-proj-stat-perf.md)<br>• [04-hr-asset-fin.md](./handbook/06-backend-blueprint/04-hr-asset-fin.md) | 分 5 卷唯一权威承接 26 条全局横切债 + 208 条模块级债（共 234 条 `BD-xxx`）与 `src/api/` 全量 181 文件 / 1,167 个导出 API 标识符，含 64 位雪花 ID、`/api/**=anon` 切流防护与绞杀者迁移路线 |
| 第 7 册 | 《全面破坏性验证报告与同域灰度发布运维手册》 | [handbook/07-destructive-testing-and-gray-release.md](./handbook/07-destructive-testing-and-gray-release.md) | Phase 3 多角色真写库/安全反向渗透/真 HTTP CSP 与双主题实测总结、`D25`～`D25.4` 隔离验收栈运维与清场铁律、Nginx `/next/` 灰度配置与 1 分钟秒级回退预案 |

> 门禁事实源说明：`pnpm check:anchors`（`--strict`）现已 100% 独立由第 4 册（`docs/handbook/04-security-architecture/`）与第 6 册（`docs/handbook/06-backend-blueprint/`）驱动，不再读取任何已归档的旧底稿。

## 2. 长期活台账（持续演进维护）

| 文档入口 | 职责定位 | 维护口径 |
|---|---|---|
| [decisions.md](./decisions.md) | Owner 关键决策记录（`D1`～`D26` / `D25.4`） | 编号只用一次不回收；新增架构或业务裁定先入汇总表再展开详情 |
| [legacy-issues.md](./legacy-issues.md) | 旧系统与后端固有问题登记表（`LI-001` 起顺序编号） | 只登记可核对源码证据与 Owner 裁定结论，严禁擅自更改旧业务规则 |
| [migration-ledger.md](./migration-ledger.md) | 全量页面与路由迁移台账（旧前端 329 条路由记录；对应新工程 320 条运行时路由） | 记录新旧页面映射、起始基线、验收状态以及暂缓/废弃清册 |

## 3. 三角色协作规程（`docs/roles/`）

仓库实行主控 / 执行 / 审查三角色物理隔离，具体操作细则见对应角色卡：

- [roles/controller.md](./roles/controller.md)：主控（Controller）—— 全局统筹、按需编制需求工单、维护活台账与阶段卡点
- [roles/worker.md](./roles/worker.md)：执行（Worker）—— 独立 worktree 编排编码、单测与自审，获批后合入清理
- [roles/reviewer.md](./roles/reviewer.md)：审查（Reviewer）—— 纯只读三方源码穿透核对与硬指标实测放行

## 4. 历史过程文档归档说明（已全部归档）

- 历史归档总索引与完整《旧路径 → 归档新路径映射表》见：[archive/README.md](./archive/README.md)
- **Step 1（`T-0092` 已完成）**：通过 `git mv` 将精确 `170` 个历史过程文档（`T-0001`～`T-0091` 任务卡、58 份历史核对单、17 份视觉基准素材与 4 份 Phase 0 调研报告）迁入 `docs/archive/`。
- **Step 2（`T-0095` 已完成）**：将剩余精确 `20` 个受管历史文档（3 份根级历史总纲规划、4 份 Phase 4 任务卡 `T-0092`～`T-0095`、5 份旧门禁锚点底稿、2 份 Phase 0 基线规格、4 份 Phase 3 实网报告与 2 份阶段回归报告）全部 `git mv` 迁入 `docs/archive/{plans,tasks,checklists}/`，并清理 `docs/tasks/.gitkeep` 与 `docs/checklists/.gitkeep`；受管归档总计 **190 份**，`docs/tasks/` 与 `docs/checklists/` 受管区已彻底清空。
