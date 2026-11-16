# T-0045 核对表：字号令牌补档与全仓同值收敛（font-size-tokens）

> **任务卡**：`docs/tasks/T-0045.md`（阶段 3 · 字号令牌补档与全仓同值残留收敛，公共层卡）
> **角色**：执行（Worker，本会话同时作为卡内 Subagent 编排主 Agent）
> **分支 / Worktree**：`feat/T-0045-font-size-tokens` / `D:\hf-project\oa-worktrees\oa-web-T-0045`
> **开工基准**：新仓 `main` = `0836ec3`（T-0042/T-0043 合入收口后，任务卡指定）；旧前端只读基准 = `76d3468578c79a71bf2c14c58f364049fc76109a`（LI-155 #20 登记基准；本卡为新仓样式治理卡，无旧页面迁移对照）
> **本表为 T-0045 专用独立新文件**，未修改任何既有核对表文件，与并行卡 T-0044（`docs/checklists/perf-adjudication-landing.md`）零冲突。

---

## 一、任务与完成标准对照（任务卡 §7）

| # | 完成标准 | 结果 | 勾对 |
|---|---|---|---|
| 1 | worktree 隔离开发；`pnpm verify` 全绿；新增/修改单文件 ≤400 行；零直调 axios；中文规范（D5） | 全部达成（见第十节） | [x] |
| 2 | tokens.scss 新增 13px/16px 全局档位，既有档位与手机端条件覆盖不变 | `--font-size-caption: 13px`、`--font-size-medium: 16px` 新增于 `:root`（退回修复追加 `--font-size-base-fixed: 15px`）；`base:15/small:14/mini:12` 与 `@media (max-width:540px)` 覆盖原样未动 | [x] |
| 3 | 全仓 `src/`（排除 tokens.scss）`font-size:\s*(12|13|14|15|16)px` 硬编码零命中 | 只读脚本复验零命中（234 处全部替换；修复后经断点验证脚本全量证明零视觉差异，见第九、十节） | [x] |
| 4 | 其余 42 处无令牌值逐处列明（文件:行），注明「新增档位须 Owner 另行裁定」 | 见第六节 | [x] |
| 5 | 全仓既有单测全绿；`pnpm build` 通过 | `pnpm verify`（含 test:unit 与 build）exit 0 | [x] |
| 6 | 新建独立核对表，逐项记录补档、收敛清单、无令牌值上报、范围扩展说明与回归结果；新发现疑似问题记末尾专节 | 本文件 | [x] |
| 7 | 审查通过后 squash 合入 main 并清理 worktree/分支 | **待独立审查通过且获 Owner 指示后执行**（本会话不自审、不合并） | [ ] |

---

## 二、开工即时对齐复核（只读脚本，替代肉眼估算）

按 AGENTS.md §10「全量数据提取一律用只读脚本完成并给出 文件:行 依据」，开工以 Python 只读脚本扫描 `src/`（排除 `src/styles/tokens.scss`，覆盖 `.vue/.scss/.css/.ts`，剥离注释后逐行匹配），与任务卡 §3.2 主控口径逐项核对：

| 口径 | 任务卡登记（主控 2026-11-13，基准 d8019e1） | 开工实测（基准 0836ec3） | 结论 |
|---|---|---|---|
| 可同值收敛合计 | 234 处 / 87 文件 | **234 处 / 87 文件** | 一致 |
| 12px | 57 处 | 57 处 | 一致 |
| 13px | 110 处 | 110 处（CSS 形态） | 一致 |
| 14px | 50 处 | 50 处 | 一致 |
| 15px | 5 处 | 5 处 | 一致 |
| 16px | 12 处 | 12 处 | 一致 |
| 无令牌值 | 42 处 | 42 处 / 34 文件 | 一致 |
| v2-settings 12/13/16px | 30 处 / 13 文件 | 30 处 / 13 文件 | 一致 |

**与任务卡字面口径的唯一差异（如实注明）**：实测共 235 处「12~16px 有令牌值」命中，多出 1 处为 `src/flow/dynamic-form/documentSchemas.ts:88` 的 `fontSize: '13px'`（TS camelCase 对象属性，非 CSS `font-size:` 形态，故任务卡以 `font-size\s*:` 为正则的扫描口径未覆盖，计 234）。该处**不收敛**，理由与登记见第七节 2。

---

## 三、tokens.scss 补档（任务卡 §4.1）

`src/styles/tokens.scss` `:root` 内（既有 `--font-size-base: 15px`、`--font-size-small: 14px`、`--font-size-mini: 12px` 之后）新增：

```scss
  /* T-0045：补齐 13px/16px 全局默认档位（caption 辅助说明文字、medium 强调标题），
     供全仓同值硬编码收敛引用；既有 base/small/mini 语义与值不变 */
  --font-size-caption: 13px;
  --font-size-medium: 16px;
  /* T-0045 审查退回修复（Owner 2026-11-16 裁定）：固定 15px 档位。
     --font-size-base 在手机端 @media (max-width: 540px) 被响应式覆盖为 16px，
     原 5 处硬编码 15px 为固定值（不参与响应式策略），同值收敛须引用本令牌，
     以保证桌面与手机宽度均保持 15px（零视觉差异） */
  --font-size-base-fixed: 15px;
```

- [x] 值恰为 13px/16px，与旧硬编码同值（零视觉差异）
- [x] **审查退回修复追加**：新增 `--font-size-base-fixed: 15px`（仅 `:root` 桌面档、无手机端覆盖），承接原 5 处固定 15px 硬编码（根因与验证详见第九节）
- [x] 既有 `base/small/mini` 语义与值未改
- [x] 手机端 `@media (max-width: 540px)` 条件覆盖（`--font-size-base: 16px` / `--font-size-input: 16px`，响应式策略）原样保留，未与新档位混淆
- [x] diff 仅新增 3 行令牌（caption/medium/base-fixed）+ 中文注释，无其他改动

---

## 四、卡内 Subagent 并行编排执行情况（任务卡 §2.2）

主 Agent（执行 Worker）完成第一步（pnpm install、tokens.scss 补档、只读脚本导出全量清单）后，按任务卡授权并行派发 4 个目录分片 Subagent 同时作业，各分片文件集合严格隔离：

| 分片 | 独占范围 | 文件数 | 处数 | 按值（12→mini / 13→caption / 14→small / 15→base / 16→medium） | 结果 |
|---|---|---|---|---|---|
| Subagent 1（s1-v2eval） | `src/modules/performance-v2-eval/**`（31 个 `.vue`） | 31 | 89 | 18 / 50 / 16 / 0 / 5 | 完成，自验通过 |
| Subagent 2（s2-v2hr） | `src/modules/performance-v2-hr/**`（21 个 `.vue`，未触碰 ProgressView.vue 等无命中文件） | 21 | 72 | 20 / 35 / 16 / 0 / 1 | 完成，自验通过 |
| Subagent 3（s3-settings-v1） | `src/modules/performance-v2-settings/**`（13 文件）+ `src/modules/performance-v1/**`（7 文件） | 20 | 46 | 16 / 15 / 9 / 2（base-fixed）/ 4 | 完成，自验通过 |
| Subagent 4（s4-rest） | `src/modules/` 其余模块（排除 stat/performance-\*）+ `src/components/**` + `src/flow/**` + `src/layouts/**` | 15 | 27 | 3 / 10 / 9 / 3（base-fixed）/ 2 | 完成，自验通过 |
| **合计** | | **87** | **234** | **57 / 110 / 50 / 5（均为 base-fixed）/ 12** | 与任务卡口径一致 |

各 Subagent 均只改 `font-size` 属性值、未执行 git 写操作、未触碰分片外文件；主 Agent 收口复验（第九节）确认 87 个文件 diff 的 468 个变更行（234 删 + 234 增）**全部**为 `font-size` 属性行。

---

## 五、234 处同值收敛清单（文件:行，替换后均为 `font-size: var(--font-size-*)`）

> 行号为替换前（基线 `0836ec3`）行号；「原值→令牌」即同值映射。

### 5.1 分片 1：performance-v2-eval（89 处 / 31 文件）

| 文件 | 行:原值→令牌 | 处数 |
|---|---|---|
| `src/modules/performance-v2-eval/components/departmentHistory/DepartmentHistoryDetailDrawer.vue` | L192:16px→medium; L199:12px→mini; L218:14px→small; L225:12px→mini; L242:12px→mini; L248:13px→caption | 6 |
| `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreAssignmentsPanel.vue` | L175:12px→mini; L185:13px→caption; L192:12px→mini; L199:12px→mini | 4 |
| `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreDetailPanel.vue` | L196:13px→caption; L208:13px→caption; L250:13px→caption; L297:13px→caption | 4 |
| `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreRejectDialog.vue` | L67:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreSubmitDialog.vue` | L131:13px→caption; L143:13px→caption | 2 |
| `src/modules/performance-v2-eval/components/finalRating/FinalEvidenceSection.vue` | L94:14px→small; L101:12px→mini; L118:12px→mini | 3 |
| `src/modules/performance-v2-eval/components/finalRating/FinalRatingDrawer.vue` | L245:16px→medium; L252:12px→mini; L275:14px→small | 3 |
| `src/modules/performance-v2-eval/components/finalRating/FinalSubmitDialog.vue` | L148:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/finalRating/FinalTargetsTable.vue` | L133:14px→small | 1 |
| `src/modules/performance-v2-eval/components/mutualEvaluation/MutualBatchSection.vue` | L231:16px→medium; L241:13px→caption; L259:13px→caption; L263:13px→caption; L275:14px→small | 5 |
| `src/modules/performance-v2-eval/components/mutualEvaluation/MutualSubmitDialog.vue` | L96:13px→caption; L107:13px→caption | 2 |
| `src/modules/performance-v2-eval/components/mutualWithdraw/WithdrawCandidatesCard.vue` | L142:12px→mini; L160:14px→small; L166:12px→mini | 3 |
| `src/modules/performance-v2-eval/components/mutualWithdraw/WithdrawDetailDrawer.vue` | L174:16px→medium; L180:13px→caption; L186:12px→mini; L202:14px→small | 4 |
| `src/modules/performance-v2-eval/components/mutualWithdraw/WithdrawExecuteDialog.vue` | L129:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/mutualWithdraw/WithdrawPreviewPanel.vue` | L95:14px→small; L102:13px→caption; L117:12px→mini | 3 |
| `src/modules/performance-v2-eval/components/officialResult/ExecuteConfirmDialog.vue` | L105:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/officialResult/OfficialCorrectionPanel.vue` | L140:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/officialResult/OfficialDrawerContent.vue` | L133:16px→medium; L162:13px→caption | 2 |
| `src/modules/performance-v2-eval/components/personalResult/PersonalResultFormViewDialog.vue` | L176:14px→small; L182:13px→caption; L187:13px→caption | 3 |
| `src/modules/performance-v2-eval/components/personalResult/PersonalResultPublishedCard.vue` | L223:13px→caption; L230:13px→caption; L237:14px→small; L254:13px→caption | 4 |
| `src/modules/performance-v2-eval/components/selfForm/SelfFormSubmitDialog.vue` | L78:13px→caption | 1 |
| `src/modules/performance-v2-eval/components/selfForm/SelfFormTaskChooser.vue` | L66:14px→small; L88:12px→mini; L93:13px→caption; L104:13px→caption | 4 |
| `src/modules/performance-v2-eval/components/selfForm/SelfFormWorkArea.vue` | L190:13px→caption; L202:13px→caption; L250:13px→caption | 3 |
| `src/modules/performance-v2-eval/views/DepartmentHistoryView.vue` | L277:13px→caption; L284:14px→small; L306:12px→mini; L325:14px→small; L331:12px→mini | 5 |
| `src/modules/performance-v2-eval/views/DeptV2MutualView.vue` | L269:13px→caption; L278:14px→small; L290:13px→caption | 3 |
| `src/modules/performance-v2-eval/views/EvaluatorScoreView.vue` | L243:13px→caption; L250:13px→caption; L263:13px→caption; L276:13px→caption | 4 |
| `src/modules/performance-v2-eval/views/FinalRatingView.vue` | L240:13px→caption; L247:14px→small; L262:13px→caption; L266:12px→mini | 4 |
| `src/modules/performance-v2-eval/views/MutualWithdrawView.vue` | L261:13px→caption; L268:14px→small; L283:13px→caption; L288:12px→mini | 4 |
| `src/modules/performance-v2-eval/views/OfficialResultView.vue` | L197:13px→caption; L221:13px→caption | 2 |
| `src/modules/performance-v2-eval/views/PersonalResultView.vue` | L270:13px→caption; L290:13px→caption; L294:13px→caption | 3 |
| `src/modules/performance-v2-eval/views/SelfFormView.vue` | L318:13px→caption; L339:13px→caption | 2 |

### 5.2 分片 2：performance-v2-hr（72 处 / 21 文件）

| 文件 | 行:原值→令牌 | 处数 |
|---|---|---|
| `src/modules/performance-v2-hr/components/DepartmentReplaceDrawer.vue` | L248:16px→medium; L253:13px→caption; L259:12px→mini; L278:14px→small; L309:13px→caption; L328:13px→caption; L335:13px→caption; L340:12px→mini; L346:12px→mini | 9 |
| `src/modules/performance-v2-hr/components/DepartmentReplaceExecuteDialog.vue` | L132:13px→caption | 1 |
| `src/modules/performance-v2-hr/components/EmployeeReplaceConfirmCard.vue` | L207:14px→small; L221:13px→caption; L241:13px→caption; L247:13px→caption; L254:12px→mini; L259:12px→mini | 6 |
| `src/modules/performance-v2-hr/components/EmployeeReplaceExecuteDialog.vue` | L135:13px→caption | 1 |
| `src/modules/performance-v2-hr/components/EmployeeReplaceQueryCard.vue` | L98:14px→small; L105:12px→mini; L111:12px→mini | 3 |
| `src/modules/performance-v2-hr/components/EmployeeReplaceSnapshotCard.vue` | L77:14px→small; L85:13px→caption; L91:12px→mini | 3 |
| `src/modules/performance-v2-hr/components/PublicationConfirmDialog.vue` | L218:14px→small; L226:13px→caption; L241:13px→caption; L248:12px→mini; L253:12px→mini; L260:13px→caption | 6 |
| `src/modules/performance-v2-hr/components/PublicationReadyPanel.vue` | L194:12px→mini; L208:14px→small; L222:13px→caption | 3 |
| `src/modules/performance-v2-hr/components/ResultQueryDetailDialog.vue` | L256:14px→small | 1 |
| `src/modules/performance-v2-hr/components/ResultQueryFilterBar.vue` | L168:13px→caption | 1 |
| `src/modules/performance-v2-hr/components/ScoreWithdrawExecuteDialog.vue` | L111:13px→caption | 1 |
| `src/modules/performance-v2-hr/components/ScoreWithdrawFrozenAlerts.vue` | L79:13px→caption | 1 |
| `src/modules/performance-v2-hr/components/ScoreWithdrawPreviewCard.vue` | L47:14px→small; L54:13px→caption; L73:12px→mini; L79:12px→mini; L85:13px→caption | 5 |
| `src/modules/performance-v2-hr/components/SummaryExpandPanel.vue` | L105:14px→small; L138:13px→caption | 2 |
| `src/modules/performance-v2-hr/components/SummaryFormViewDialog.vue` | L176:14px→small; L196:13px→caption | 2 |
| `src/modules/performance-v2-hr/views/DepartmentReplaceView.vue` | L405:13px→caption; L424:13px→caption; L430:12px→mini; L447:14px→small; L452:12px→mini | 5 |
| `src/modules/performance-v2-hr/views/EmployeeReplaceView.vue` | L319:13px→caption; L326:14px→small; L341:13px→caption; L345:12px→mini | 4 |
| `src/modules/performance-v2-hr/views/PublicationView.vue` | L367:13px→caption; L374:14px→small; L389:13px→caption; L393:12px→mini; L407:14px→small; L414:12px→mini | 6 |
| `src/modules/performance-v2-hr/views/ResultQueryView.vue` | L340:13px→caption; L366:13px→caption | 2 |
| `src/modules/performance-v2-hr/views/ScoreWithdrawView.vue` | L339:13px→caption; L346:14px→small; L361:12px→mini; L375:14px→small; L382:12px→mini; L402:13px→caption | 6 |
| `src/modules/performance-v2-hr/views/SummaryView.vue` | L344:13px→caption; L370:13px→caption; L376:13px→caption; L387:13px→caption | 4 |

### 5.3 分片 3：performance-v2-settings + performance-v1（46 处 / 20 文件）

| 文件 | 行:原值→令牌 | 处数 |
|---|---|---|
| `src/modules/performance-v1/components/my-report/ReportInterceptState.vue` | L79:16px→medium; L85:14px→small; L91:13px→caption | 3 |
| `src/modules/performance-v1/components/my-report/ReportStatusBar.vue` | L66:14px→small; L71:14px→small | 2 |
| `src/modules/performance-v1/views/DepartmentScoringView.vue` | L303:15px→base-fixed | 1 |
| `src/modules/performance-v1/views/MutualEvaluationView.vue` | L264:15px→base-fixed | 1 |
| `src/modules/performance-v1/views/MyPerformanceReportView.vue` | L443:14px→small; L450:14px→small; L465:14px→small | 3 |
| `src/modules/performance-v1/views/MyPerformanceResultView.vue` | L40:16px→medium; L46:14px→small | 2 |
| `src/modules/performance-v1/views/SelfEvaluationView.vue` | L80:16px→medium; L86:14px→small; L92:13px→caption | 3 |
| `src/modules/performance-v2-settings/components/departments/DepartmentConfigEditorDialog.vue` | L380:12px→mini; L391:12px→mini | 2 |
| `src/modules/performance-v2-settings/components/departments/MutualRelationMatrixPanel.vue` | L327:12px→mini; L350:12px→mini; L394:12px→mini | 3 |
| `src/modules/performance-v2-settings/components/departments/ParticipationTable.vue` | L136:12px→mini | 1 |
| `src/modules/performance-v2-settings/components/publication-groups/GroupChecksBand.vue` | L118:13px→caption; L143:13px→caption; L156:13px→caption | 3 |
| `src/modules/performance-v2-settings/components/publication-groups/GroupListTable.vue` | L215:13px→caption | 1 |
| `src/modules/performance-v2-settings/components/publication-groups/RecoveryPreviewPanel.vue` | L180:13px→caption | 1 |
| `src/modules/performance-v2-settings/components/schemes/PersonalSchemeTransferDialog.vue` | L463:13px→caption | 1 |
| `src/modules/performance-v2-settings/components/template-designer/TemplateDesignerDialog.vue` | L378:16px→medium | 1 |
| `src/modules/performance-v2-settings/components/template-designer/TemplateSourcePickerDialog.vue` | L275:13px→caption | 1 |
| `src/modules/performance-v2-settings/components/templates/TemplatePushDialog.vue` | L168:13px→caption; L181:13px→caption | 2 |
| `src/modules/performance-v2-settings/views/DepartmentsView.vue` | L315:12px→mini; L322:13px→caption; L357:12px→mini | 3 |
| `src/modules/performance-v2-settings/views/PublicationGroupsView.vue` | L345:13px→caption | 1 |
| `src/modules/performance-v2-settings/views/preflight-page.scss` | L30:13px→caption; L73:13px→caption; L86:12px→mini; L91:12px→mini; L126:12px→mini; L148:12px→mini; L153:12px→mini; L159:12px→mini; L195:14px→small; L200:12px→mini; L210:12px→mini | 11 |

### 5.4 分片 4：其余模块与公共层（27 处 / 15 文件）

| 文件 | 行:原值→令牌 | 处数 |
|---|---|---|
| `src/flow/components/FlowActionBar.vue` | L160:14px→small | 1 |
| `src/flow/components/FlowDiagramCanvas.vue` | L230:14px→small | 1 |
| `src/flow/components/FlowInstructions.vue` | L39:15px→base-fixed | 1 |
| `src/flow/components/FlowNavRail.vue` | L125:14px→small | 1 |
| `src/layouts/components/AppSidebar.vue` | L291:13px→caption | 1 |
| `src/layouts/components/sidebar-menu.scss` | L69:13px→caption; L88:13px→caption | 2 |
| `src/modules/financial/components/InvoiceUploadPanel.vue` | L220:16px→medium | 1 |
| `src/modules/flow/center/components/FlowCategoryLaunchGrid.vue` | L137:15px→base-fixed; L144:13px→caption; L179:13px→caption | 3 |
| `src/modules/flow/center/views/FlowCenterListView.vue` | L336:13px→caption | 1 |
| `src/modules/flow/reimburse/components/ReimbursementItemsTable.vue` | L378:14px→small | 1 |
| `src/modules/performance-shared/components/HandlingPeriodTypeSwitch.vue` | L216:13px→caption; L223:13px→caption; L233:12px→mini | 3 |
| `src/modules/performance-shared/components/PerformanceEmptyState.vue` | L65:16px→medium; L71:14px→small | 2 |
| `src/modules/personal/components/CurrUserLoginInfo.vue` | L88:14px→small; L117:14px→small | 2 |
| `src/modules/personal/views/ChangePwdView.vue` | L184:13px→caption; L201:15px→base-fixed | 2 |
| `src/modules/personal/views/CurrUserView.vue` | L264:13px→caption; L285:14px→small; L332:12px→mini; L366:12px→mini; L372:14px→small | 5 |

---

## 六、无令牌值上报清单（42 处 / 34 文件，仅上报不收敛）

以下字号值在全仓无对应设计令牌。按任务卡 §4.3/§6：**不收敛、不新增档位**——取最接近档会造成 1px 视觉差异（LI-155 #20 登记口径），新增档位属设计系统扩展，**须 Owner 另行裁定**（建议后续单卡处理）。

| 文件 | 行:值 | 处数 |
|---|---|---|
| `src/app/views/UnderConstructionView.vue` | L89:20px | 1 |
| `src/components/BrandMark.vue` | L73:27px; L84:36px | 2 |
| `src/flow/components/FlowSection.vue` | L77:17px | 1 |
| `src/flow/components/flow-shell.scss` | L17:26px; L119:17px; L141:17px; L156:32px | 4 |
| `src/layouts/components/AppSidebar.vue` | L236:21px | 1 |
| `src/layouts/components/SidebarMenuNode.vue` | L88:17px | 1 |
| `src/modules/auth/views/LoginView.vue` | L258:26px; L297:18px; L350:20px; L370:18px | 4 |
| `src/modules/auth/views/NoAuthView.vue` | L91:20px | 1 |
| `src/modules/financial/components/InvoiceUploadPanel.vue` | L182:28px | 1 |
| `src/modules/flow/reimburse/components/InvoiceUploadSection.vue` | L214:36px | 1 |
| `src/modules/home/components/HomeCardTitle.vue` | L30:18px | 1 |
| `src/modules/home/components/HomeFlowCenterCard.vue` | L251:21px | 1 |
| `src/modules/home/components/HomeHeroBanner.vue` | L63:24px; L106:19px | 2 |
| `src/modules/home/components/HomeInfoGrid.vue` | L169:10px | 1 |
| `src/modules/home/components/HomeNoticeCard.vue` | L160:10px | 1 |
| `src/modules/home/components/HomeQuickEntries.vue` | L200:11px | 1 |
| `src/modules/performance-v1/views/DepartmentScoringView.vue` | L284:20px | 1 |
| `src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreDetailPanel.vue` | L245:20px | 1 |
| `src/modules/performance-v2-eval/components/personalResult/PersonalResultPublishedCard.vue` | L216:22px | 1 |
| `src/modules/performance-v2-eval/components/selfForm/SelfFormWorkArea.vue` | L214:20px | 1 |
| `src/modules/performance-v2-eval/views/DepartmentHistoryView.vue` | L270:18px | 1 |
| `src/modules/performance-v2-eval/views/DeptV2MutualView.vue` | L264:20px | 1 |
| `src/modules/performance-v2-eval/views/FinalRatingView.vue` | L233:18px | 1 |
| `src/modules/performance-v2-eval/views/MutualWithdrawView.vue` | L254:18px | 1 |
| `src/modules/performance-v2-eval/views/OfficialResultView.vue` | L191:18px | 1 |
| `src/modules/performance-v2-hr/views/EmployeeReplaceView.vue` | L312:18px | 1 |
| `src/modules/performance-v2-hr/views/PublicationView.vue` | L360:18px | 1 |
| `src/modules/performance-v2-hr/views/ScoreWithdrawView.vue` | L332:18px | 1 |
| `src/modules/performance-v2-settings/components/departments/MutualRelationMatrixPanel.vue` | L331:18px | 1 |
| `src/modules/performance-v2-settings/views/DepartmentsView.vue` | L361:20px | 1 |
| `src/modules/performance-v2-settings/views/employee-configs-page.scss` | L89:18px | 1 |
| `src/modules/personal/components/CurrUserLoginInfo.vue` | L65:17px | 1 |
| `src/modules/personal/views/ChangePwdView.vue` | L177:20px | 1 |
| `src/modules/personal/views/CurrUserView.vue` | L313:17px | 1 |

按值分布：10px×2、11px×1、17px×6、18px×12、19px×1、20px×9、21px×2、22px×1、24px×1、26px×2、27px×1、28px×1、32px×1、36px×2，合计 42 处，与任务卡 §3.2 一致。

---

## 七、范围扩展与例外登记

### 7.1 范围扩展说明（LI-155 #20 → 全仓 234 处）

- LI-155 #20 登记范围仅 `performance-v2-settings`（T-0041 残留 4 处 + T-0038 残留登记 24 处，登记合计 28 处）；实测 v2-settings 12/13/16px 共 30 处/13 文件（T-0038 残留实为 26 处：12px×16 + 13px×10，较登记多 2 处 13px；T-0041 残留 4 处与登记一致）。
- 即便已有令牌的 12/14/15px，全仓仍 112 处硬编码——硬编码字号是**仓库级缺口**。本卡经 Owner 2026-11-13 确认（「同意，按照你的意见来」）将收敛范围扩展为全仓 234 处同值收敛；开工实测与任务卡口径 234 处/87 文件完全一致。
- 行号漂移注明：任务卡 §3.3 登记的 `PersonalSchemeTransferDialog.vue:459`（13px）因 T-0043 合入后文件变动，开工实测位于 L463；按磁盘实际内容替换，处数与按值口径不变。

### 7.2 唯一未收敛项（有令牌值但不替换）——登记上报

| 位置 | 内容 | 不收敛理由 |
|---|---|---|
| `src/flow/dynamic-form/documentSchemas.ts:88` | `fontSize: '13px'`（VForm `static-text` widget schema 缺省选项，忠实移植旧 `vformDocumentAdapter.js`） | 该值是**持久化 formJson 数据契约缺省值**：设计器新建 widget 时由 `makeFieldWidget`→`applySchema` 落入文档并随模板保存至后端 `/performance/formBuilder/*`，灰度期与旧前端**共享同一份 formJson**。若改为 `var(--font-size-caption)`，旧前端渲染该行内样式时 CSS 变量未定义将失效回退，造成灰度期视觉回归；且违反任务卡 §5.3「接口契约零改动」。渲染消费点 `src/flow/dynamic-form/widgets/FieldWidget.vue:368`（`style.fontSize = String(o.fontSize)`）为数据驱动，故不收敛。**建议 Owner 裁定**：保持 px 原值（本卡口径）或另行设计「渲染层映射」方案。 |

---

## 八、并行隔离与 T-0044 零冲突

- [x] 本卡改动范围仅限：`src/styles/tokens.scss` + 87 个含 `font-size: 12~16px` 的文件 + 本独立核对表；`git status` 实测 88 个已跟踪修改 + 1 个新核对表，无其他文件、无 untracked 残留。
- [x] 与 T-0044 目标文件 100% 零交集：T-0044 仅改 `src/modules/stat/**`（本卡扫描零命中）、`performance-v2-settings` 的 composables/models/tests（本卡仅触及其 13 个 `.vue/.scss` 样式文件）、`performance-v2-hr` 的 composables 与 `src/api/performance-v2-hr/**`（本卡仅触及其 21 个 `.vue` 样式文件，ProgressView.vue 等无命中文件未触碰）、`performance-v2-eval/composables/officialResultModel.ts` 与 tests（本卡仅触及其 31 个 `.vue` 样式文件）。
- [x] 核对表固定新建独立文件 `docs/checklists/font-size-tokens.md`，未修改任何既有核对表（含 T-0044 正在写的 `perf-adjudication-landing.md`）。
- [x] 未触碰主控独占文档（tasks/ledger/decisions 等）。

---

## 九、审查退回修复记录（2026-11-16，P2 阻塞项：5 处字号替换导致手机端字号增大）

### 9.1 退回结论与根因

独立审查对首轮提交 `f79294b` 出具**退回**：`--font-size-base` 在 `@media (max-width: 540px)` 被响应式覆盖为 16px（T-0001 工程基座的既定响应式策略），首轮将 5 处**固定** 15px 硬编码替换为该令牌后，≤540px 视口下字号由 15px 变 16px，违反任务卡 §5.1「零视觉差异」。审查以离线 SCSS + Edge 计算样式实测：视口 541px 为 15px/15px（无差异），540px、390px 为 15px/16px（有差异）。

受影响位置（首轮 15px→`--font-size-base` 的 5 处，即全仓 15px 硬编码的全部）：

| 文件:行 | 基线值 | 首轮令牌 | 修复后令牌 |
|---|---|---|---|
| `src/flow/components/FlowInstructions.vue:39` | 15px | `--font-size-base` | `--font-size-base-fixed` |
| `src/modules/flow/center/components/FlowCategoryLaunchGrid.vue:137` | 15px | `--font-size-base` | `--font-size-base-fixed` |
| `src/modules/performance-v1/views/DepartmentScoringView.vue:303` | 15px | `--font-size-base` | `--font-size-base-fixed` |
| `src/modules/performance-v1/views/MutualEvaluationView.vue:264` | 15px | `--font-size-base` | `--font-size-base-fixed` |
| `src/modules/personal/views/ChangePwdView.vue:201` | 15px | `--font-size-base` | `--font-size-base-fixed` |

### 9.2 Owner 裁定与修复方案

审查要求升级裁定的「任务卡 §2.2 映射（15px→`--font-size-base`）与 §5.1 零视觉差异冲突」事项，经会话升级，**Owner 2026-11-16 裁定：新增固定 15px 令牌**（不回退硬编码、不接受 16px）。据此实施：

1. `src/styles/tokens.scss` 新增 `--font-size-base-fixed: 15px`（仅 `:root` 桌面档，**无手机端覆盖**），并以中文注释说明与 `--font-size-base` 的分界；
2. 上述 5 处由 `var(--font-size-base)` 改引 `var(--font-size-base-fixed)`；
3. 其余 229 处（12/13/14/16px 四档，无手机端覆盖）首轮即为真正同值，不动；仓内既有 63 处 `var(--font-size-base)` 响应式用法（含全局 body、`--el-font-size-base`）为既定设计语义，不动；
4. 任务卡 §2.2 的 15px 映射口径按裁定实质修正为「固定 15px → `--font-size-base-fixed`」，**需主控同步修订任务卡表述**（本卡只登记，不擅改主控独占文档）。

### 9.3 断点验证（修复后，只读脚本）

编写只读 Python 断点验证脚本，对**全部 234 处**（非仅 5 处）做全断点同值证明：解析 `tokens.scss` 桌面档位与手机端覆盖表，将每处令牌引用按视口宽度（1200/561/541px 覆盖不生效；540/390px 覆盖生效）解析实际生效值，与基线 `0836ec3` 同一 `文件:行` 的硬编码值逐一比对：

| 检查项 | 结果 |
|---|---|
| `font-size: (12|13|14|15|16)px` 硬编码残留 | **0 处** |
| 基线 234 个位置被令牌引用覆盖 | 234/234（无遗漏） |
| 234 处在 5 个断点解析值 vs 基线硬编码值 | **全部一致（零视觉差异）** |
| 退回 5 处各断点生效值 | 1200/561/541/540/390px 均为 **15px**（令牌 `--font-size-base-fixed`） |
| 手机端 `@media (max-width: 540px)` 覆盖块 vs 基线 | 逐字一致（`--font-size-base: 16px` / `--font-size-input: 16px` 未动） |

修复后 `pnpm verify` 重跑全绿（见第十节）；Prettier 对 6 个修复文件检查通过。

---

## 十、回归与验证结果（真实执行记录）

| 命令 | 结果 |
|---|---|
| `pnpm install`（worktree 内） | exit 0（Done in 11.2s） |
| 只读脚本全量扫描（开工） | 234 处/87 文件（CSS 形态）+ 42 处无令牌值，与任务卡口径一致（见第二节） |
| 只读脚本复验（替换后） | `font-size:\s*(12|13|14|15|16)px` 在 `src/`（排除 tokens.scss）**零命中**；42 处无令牌值原样保留 |
| `git grep -E "font-size\s*:\s*(12|13|14|15|16)px" -- src ":!src/styles/tokens.scss"` | 零命中 |
| diff 纯净度审计 | 87 个样式文件 468 个变更行（234 删 + 234 增）全部为 `font-size` 属性行；tokens.scss 仅 +3 令牌行（caption/medium/base-fixed）+ 中文注释 |
| 各分片 Prettier `--check` | 87 个文件全部 "All matched files use Prettier code style!" |
| 首轮 `pnpm verify`（提交 f79294b 前，最终树状态） | exit 0，全绿（build ✓ built in 1m 10s / 复跑 40.91s） |
| **审查退回后：断点验证脚本（只读，全量 234 处）** | **4/4 项通过**：硬编码 0 处；234 处在 5 个断点（1200/561/541/540/390px）解析值与基线完全一致；退回 5 处全断点 15px；手机端覆盖块未动（详见第九节） |
| **审查退回后：修复文件 Prettier `--check`** | 6 个文件（tokens.scss + 5 处 .vue）全部通过 |
| **审查退回后：`pnpm verify`（最终树状态完整重跑）** | exit 0，全绿：typecheck → lint → format:check → check:colors → test:unit → build |

- [x] **零视觉差异（经全断点证明）**：修复后对全部 234 处按视口宽度解析令牌实际生效值，与基线硬编码值在桌面（1200/561/541px）与手机（540/390px）**全部一致**；其中 5 处固定 15px 改引无手机端覆盖的 `--font-size-base-fixed`，各断点均为 15px（首轮误引响应式 `--font-size-base` 导致手机端 16px 的缺陷已消除，经第九节脚本复验）
- [x] 零业务逻辑改动：diff 仅含 `font-size` 属性行，无 TS/模板/接口改动
- [x] 既有单测全绿：`pnpm verify` 含 `vitest run` 全量通过；开工已核实无任何单测断言被替换的样式字符串（tests 内仅 `mixed-v1-style.json` fixture 的 formJson `fontSize` 与 echarts 配置的数值型 fontSize，均不在本卡范围）
- [x] D18 门禁：单文件均远小于 400 行（仅改属性行）；零直调 axios；`check:colors` 不受影响；Prettier 通过
- [x] D5 中文规范：注释、核对表、提交信息均为中文

---

## 十一、未验证说明（如实列明）

- 本卡为纯样式令牌同值替换，无接口与业务逻辑改动；后端未启动（D19），`pnpm verify` 不依赖后端，全部使用 mock/fixture。
- 未执行 Playwright E2E（`pnpm verify` 不含 E2E，任务卡验证命令亦未要求）；样式替换的视觉等价性由「同值替换 + 全断点令牌解析比对（第九节 9.3）+ diff 纯净度审计 + 构建通过」保证，灰度前可由 Owner 实机抽查。
- 42 处无令牌值字号的最终处置（是否新增档位）须 Owner 另行裁定，本卡仅登记上报。

---

## 十二、新发现疑似问题上报专节

| # | 问题 | 证据（文件:行） | 建议 |
|---|---|---|---|
| 1 | `documentSchemas.ts:88` 的 `fontSize: '13px'` 为持久化数据契约值，无法按纯样式口径收敛（详见 7.2） | `src/flow/dynamic-form/documentSchemas.ts:88`；消费点 `src/flow/dynamic-form/widgets/FieldWidget.vue:368` | 保持 px 原值或由 Owner 裁定渲染层映射方案；不建议直接写 `var()` 落库 |
| 2 | 42 处无令牌字号为仓库级设计系统缺口（10~36px 共 14 个值） | 见第六节清单 | 建议后续单卡补档或 Owner 裁定分批收敛口径 |
| 3 | 任务卡 §3.2 扫描口径（正则 `font-size\s*:`）未覆盖 TS camelCase `fontSize:` 写法，导致登记数 234 与实际可命中数 235 差 1 | 开工实测（第二节） | 后续同类扫描建议正则同时覆盖两种写法；本卡已按磁盘实际逐处替换并零逃逸 |
| 4 | **令牌同值收敛的断点陷阱（本轮审查退回根因，已修复）**：`--font-size-base` 存在手机端 `@media (max-width: 540px)` 覆盖（15px→16px），固定值收敛到该令牌会在手机端变值；任务卡 §2.2 的 15px→base 映射与 §5.1 零视觉差异存在口径冲突 | `src/styles/tokens.scss:262-267`（T-0001 引入）；受影响 5 处见第九节 9.1 | Owner 2026-11-16 裁定新增 `--font-size-base-fixed: 15px` 已修复；**请主控同步修订任务卡 §2.2 映射口径**，后续同类「硬编码→令牌」治理须先核对目标令牌是否有断点/条件覆盖，并补断点验证 |
