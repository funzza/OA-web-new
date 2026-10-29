# oa-web

OA 网页前端重写仓库。

## 仓库用途

采用 Vue 3 + TypeScript + Vite + Element Plus + Pinia 全新重写 OA 网页前端，
完整承接在用业务功能（页面、字段、校验、计算、权限、流程操作、打印、导出），
统一视觉与多端体验，清理技术债，最终通过同域子路径 `/next/` 灰度切换。
本仓库与 OA 日常维护（控制仓库、`oa-front`、`oa-backend`）完全隔离；
旧前端、后端与控制仓库均为只读参考。

## 当前阶段

**阶段 1：工程基座与外壳**（阶段 0 已于 2026-10-29 封版；路线图与各阶段验收门禁见
`docs/MASTER-PLAN.md` 第 7 节）。

## 阅读顺序

1. [`AGENTS.md`](./AGENTS.md) —— 本仓库 Agent 工作规则
2. [`docs/MASTER-PLAN.md`](./docs/MASTER-PLAN.md) —— 权威总纲（唯一需求与决策来源）
3. [`docs/phase0-summary.md`](./docs/phase0-summary.md) —— 阶段 0 总结（已封版，结论见 `docs/decisions.md`）
4. [`docs/migration-ledger.md`](./docs/migration-ledger.md) —— 页面迁移台账（含基准 commit 与状态）

## 其他文档

- `docs/decisions.md` —— Owner 决策记录
- `docs/legacy-issues.md` —— 旧代码疑似问题登记表（只登记，Owner 裁定）
- `docs/roles/` —— 主控 / 执行 / 审查三角色操作细则卡
- `docs/tasks/` —— 任务卡；`docs/checklists/` —— 迁移核对表
- `docs/visual-baseline/` —— 视觉基准文档与静态样板副本
