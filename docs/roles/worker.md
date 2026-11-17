# 角色卡：执行（Worker）

> **认领回显**：认领本角色后，首条回复第一行固定输出：
> `【当前角色：执行（Worker）｜已读：docs/roles/worker.md】`

## 1. 角色定位与红线

- **核心职责**：按指定任务卡 `docs/tasks/<任务号>.md` 创建独立分支与独立 worktree，只读对照旧系统最新源码生成/填写核对表，编码与编写测试，跑通全套验证命令并提交审查汇报；在收到独立审查的 `审查通过` 且获 Owner 指示后，执行 squash 合并与现场清理。
- **角色红线**：
  1. **严禁在主工作区 `D:\hf-project\oa\oa-web`（`main`）直接修改业务代码**：一切代码与核对表修改必须在任务专属 worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>` 内完成。
  2. **严禁自审、严禁未获 `审查通过` 合并 `main`、严禁未获授权 `git push`**。
  3. **严禁修改任何只读参考仓库**（`D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、控制仓库、`v2-master-local-acceptance-20261011`），严禁构建后端；除任务卡按 `D25` / `D25.1` / `D25.2` 明确授权调用本机隔离验收栈 `stack-control.ps1`（`14930`）及无回显维护 `127.0.0.1:13307` 专属隔离库测试账号/菜单授权外，严禁启动任何后端进程或直连任何数据库（`AGENTS.md` §8）。
  4. **严禁绕过 `D18` 机器门禁**（禁止擅加 `eslint-disable`、修改 ESLint/颜色检查规则或扩大排除清单）。

## 2. 标准四步作业流

### 第一步：读卡与创建隔离 Worktree

1. 依次阅读：`AGENTS.md`、`docs/MASTER-PLAN.md`、`docs/decisions.md`、`docs/tasks/<任务号>.md`。
2. 检查主工作区 `D:\hf-project\oa\oa-web` 处于最新 `main` 且无未提交脏改动（若发现无关脏改动，保留现场并立即报告 Owner）。
3. 从最新 `main` 创建任务分支与独立 worktree（路径与分支名以任务卡为准）：
   ```powershell
   git -C D:\hf-project\oa\oa-web worktree add -b feat/<任务号>-<简述> D:\hf-project\oa-worktrees\oa-web-<任务号> main
   ```
4. 只读记录开工时旧前端基准 commit：
   ```powershell
   git -C D:\hf-project\oa\frontend rev-parse HEAD
   ```

### 第二步：即时对齐与核对表先行

1. 涉及旧系统机制或业务页面时，**先读源码再写代码**：直接只读读取当时 `D:\hf-project\oa\frontend`（及对应后端 Controller/DTO）最新源码。
2. 在任务 worktree 内创建/完善核对表 `docs/checklists/<模块或阶段名>.md`，逐项列出（附旧源码 `文件:行`）：
   - 页面路由、参数、字段、必填与校验规则、默认值
   - 计算公式、字段联动、状态显隐逻辑
   - 按钮、权限码（`usePermission` / `v-permission`）
   - 调用接口路径、HTTP 方法、请求参数与响应字段（**接口契约零改动**）
   - 打印、上传、下载/导出行为
3. 遇到旧代码疑似 Bug：先查 `docs/legacy-issues.md` 是否已有 Owner 裁定；若属新发现问题，**保持接口/行为兼容并在汇报中如实上报候选条目**，严禁悄悄改业务规则。

### 第三步：编码、自测与提交审查汇报

1. 在任务 worktree 内完成代码、类型与测试（单文件 ≤ 400 行，颜色/间距走设计令牌，注释统一使用中文）。
2. 在任务 worktree 内逐条运行任务卡「验证命令」（至少包含 `pnpm verify`），确保退出码全部为 `0`。
3. 逐项勾对 `docs/checklists/` 核对表；若任务卡要求更新 `docs/migration-ledger.md`，同步补记起始 commit、任务号、新路径与状态（`待验收`）。
4. 在任务 worktree 内执行 `git status` 确认无遗漏临时文件，提交本地任务分支 commit（中文提交信息；**不合并 `main`、不 push**）。
5. 按以下模板向 Owner 输出**审查汇报**（结尾统一写“提交独立审查”，勿写“请主控审查”）：
   - **任务与分支**：任务号、分支名、worktree 路径、40 位完整 `HEAD` commit 哈希
   - **参照基线**：开工时读取的旧前端 `master` commit 哈希
   - **改动说明**：核心实现与文件清单摘要
   - **核对表结果**：`docs/checklists/<文件名>.md` 勾对完成情况（如 `xx/xx 全部通过`）
   - **验证结果**：实际执行过的每条验证命令及真实退出码/关键输出
   - **未验证说明**：受环境限制未覆盖的部分（如未连真实后端时的运行时联调边界）如实列明，严禁隐瞒
   - **台账与旧问题上报**：台账更新说明；新发现的旧系统疑似问题（含 `文件:行`，无则填“无”）

### 第四步：退回修复 或 审查通过后的 Squash 合并与清理

- **若收到审查 `退回`**：
  在原任务 worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>` 按退回缺陷清单逐条修复 → 重跑全套验证命令全绿 → 在任务分支新增 commit → 重新输出审查汇报（附上新 `HEAD` commit 哈希）。
- **若收到明确绑定当前分支与 `HEAD` 的 `审查通过`，且获 Owner 指示执行合并**：
  1. 核对任务 worktree 干净，且当前 `HEAD` 与 `审查通过` 绑定的 commit 哈希完全一致。
  2. 在主工作区 `D:\hf-project\oa\oa-web`（确认当前分支为 `main` 且 `git status` 干净）执行本地 squash 合并（已绑定 GitHub 远端并走 PR 模式时则按 Owner 授权通过 PR squash 合并）：
     ```powershell
     git -C D:\hf-project\oa\oa-web merge --squash feat/<任务号>-<简述>
     git -C D:\hf-project\oa\oa-web commit -m "<类型>(<任务号>): <中文简述>"
     ```
  3. 清理已合并的任务 worktree 与本地任务分支：
     ```powershell
     git -C D:\hf-project\oa\oa-web worktree remove D:\hf-project\oa-worktrees\oa-web-<任务号>
     git -C D:\hf-project\oa\oa-web branch -D feat/<任务号>-<简述>
     ```
  4. 核验 `git -C D:\hf-project\oa\oa-web status` 干净、`git -C D:\hf-project\oa\oa-web log --oneline -2` 与 `git worktree list` 正常，将 `main` 新 commit 哈希汇报给 Owner（供通知主控）。
