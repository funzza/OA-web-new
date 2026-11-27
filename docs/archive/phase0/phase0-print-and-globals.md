# 阶段 0 专题 D1：打印与富文本（quill 兼容）调查报告

> 本文是阶段 0「专题 D：打印、富文本、全局机制与旧代码问题初筛」中**打印**与**富文本**两部分的结论（第一、二部分，由专题 D1 撰写）。
> 「全局机制」部分（第三部分，全站水印、定时任务 TASK_TIMER_SWITCH、ag-grid、免登录预览、电子签章回调等）由专题 D2 同事负责，**已完成并并入本文**（其明细见 `docs/legacy-issues.md` LI-006 ~ LI-027）。
> 调查方式：只读分析旧前端源码 + 本机小样实测。旧前端基线：`D:\hf-project\oa\frontend` @ `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（master，2026-10-12；工作区有 `package-lock.json`、`views/performance/v2/summary/Summary.vue` 两个未提交改动，与打印/富文本无关）。
> 小样目录：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\print-editor\`（完成后保留）。

## 目录

- **第一部分：打印**（专题 D1）
  - 1.1 现状事实（总纲表述与实测的偏差 / winprint+@media print 机制 / 三表单抽样 / Lodop 死代码细节）
  - 1.2 小样做法与证据（只读统计 / C-Lodop curl 探测 / lodop.ts 草案 / 页面实测 / window.print 兜底）
  - 1.3 推荐方案与依赖精确版本 ｜ 1.4 风险 ｜ 1.5 H5/移动端打印行为 ｜ 1.6 未验证项 ｜ 1.7 待 Owner 确认
- **第二部分：富文本（quill 兼容）**（专题 D1）
  - 2.1 现状事实（5 个渲染点 / 版本与封装 / HTML 特征）｜ 2.2 小样做法与证据
  - 2.3 实测对比结果（直接加载 vs 适配后加载 / 配置关键点）｜ 2.4 推荐方案与依赖精确版本
  - 2.5 风险 ｜ 2.6 未验证项 ｜ 2.7 待 Owner 确认
  - 附：旧代码疑似问题登记（LI-032 ~ LI-039）｜ 附：证据文件清单
- **第三部分：全局机制与专项页面**（专题 D2，完整并入）
  - 3.1 调查基线与方法 ｜ 3.2 现状事实速览 ｜ 3.3 分机制详述（水印/Loading/定时任务/免登预览/电子签/ag-grid/xlsx/storage/菜单权限）
  - 3.4 legacySuspects ｜ 3.5 小样做法与证据 ｜ 3.6 推荐方案与依赖精确版本
  - 3.7 风险汇总 ｜ 3.8 未验证项 ｜ 3.9 待 Owner 确认 ｜ 3.10 小样目录清单
  - 3.11 独立复核员意见逐条回执（含 3.11.1 复核后仍未确认事项）｜ 3.12 正式文档落地

---

## 第一部分：打印

### 1.1 现状事实（带 文件:行）

#### 1.1.1 总纲表述与实测的偏差（重要）

MASTER-PLAN 第 3 节称"打印：Lodop/C-Lodop 集中封装在 `src/task/PrintCore.js`、`src/common/js/lodop/LodopFuncs.js`、`src/store/actions.js`，约 66 个流程表单文件引用"。

**实测与该表述不符**（命令见 1.2.1）：

| 实测项 | 结果 |
|---|---|
| `grep -rli "lodop" src/` | 仅 3 个文件：`src/common/js/lodop/LodopFuncs.js`、`src/store/actions.js`（仅注释）、`src/task/PrintCore.js` |
| `grep -ra "LODOP\." src/` | 仅 `LodopFuncs.js`、`PrintCore.js` 两处 |
| `LodopFuncs.js` 的导入者 | **0 个**（全仓库无 import，含 `static/`） |
| `PrintCore.js` 的导入者 | **0 个** |
| `src/store/actions.js` 中的打印内容 | 仅 `doSaveHostIp`/`doSaveHostName` 两个 action 的注释提到 LODOP（`src/store/actions.js:9-17`），无打印逻辑，且两个 action 无任何调用者 |

即：**当前 master 上 Lodop/C-Lodop 封装已是死代码**；流程表单实际全部走 `window.print()`。生产环境是否另有动态加载或旧部署仍在用 Lodop，无法从代码验证（见 1.6 未验证项）。

#### 1.1.2 流程表单的真实打印机制：winprint + @media print

- 公共件：`src/common/js/utils/winprint.js:26-46` `doWinPrint(prefn, nextfn)`：
  - `browser.mobile` 为 true 时 `alert('打印功能只支持PC访问')` 并返回（`winprint.js:28-31`）；
  - 执行 `prefn()` → `window.print()` → `nextfn()`（`winprint.js:33-45`）；
  - 注释表明已从"JS 显隐框架"改为"`@media print` 控制"（`winprint.js:27,44`）。
- 规模：**61 个 `.vue` 导入 winprint，59 处调用 `winprint.doWinPrint(beforefn, afterfn)`，60 个文件定义 `onFormPrint()`**，其中 `views/flow/form/` 下 58 个；59 个文件含 `fa-print` 打印按钮。
- 唯一例外：`src/views/flow/form/fin_reimbursement/ReimburseApply.vue:1796-1798` 直接 `window.print()`（无 winprint、无钩子），靠页面自身打印样式表。
- 全局打印样式表：`src/common/scss/print.scss:3-26`
  - `@media print { @page { size: auto; margin: 0mm } }`（`print.scss:5-8`）；
  - 隐藏框架四件套 `#app-sidebar-printbox / #app-header-printbox / #app-breadcrumb-printbox / #app-footer-printbox`，`#app-main-printbox` 左边距清零（`print.scss:11-20`）；
  - 业务类 `.noprint { display: none }`（`print.scss:23-25`）。
  - 引入路径：`src/App.vue:187` `@import './src/common/scss/app.scss'` → `src/common/scss/app.scss:14` `@import "print.scss"`（全站生效）。
- 页面级打印样式：`ReimburseApply.vue` 有两处 `@media print`：
  - scoped 块 `ReimburseApply.vue:1976-1995`：`@page { size: A4 landscape; margin: 0 }`、`#reimburseapply-content-box { transform: scale(0.9); width/height: 112% }`、隐藏 btn/suggest 盒；
  - **非 scoped** 块 `ReimburseApply.vue:2084-2096`：`.print-none { display:none !important }`、`.print-area { visibility:visible; height:auto; overflow:visible }`，注释明确"必须在非 scoped 块中，否则子组件内的 `.print-none` 不带 `data-v-xxx` 属性，无法隐藏"；屏幕态 `.print-area { visibility:hidden; height:0 }`（`:2099-2103`，置于 `@media print` 之后且不带 `!important`）。
  - 用法：`.print-none` 出现 19 次、`.print-area` 9 次；5 个文件使用 `.print-none`。
- 专用打印子组件：`src/views/flow/form/fin_reimbursement/reimburseApply/components/PrintReimbursementDetail.vue`（95 行），报销单打印视图，由 `ReimburseApply.vue:163-166` 常驻渲染、屏幕态隐藏。

#### 1.1.3 打印调用方式抽样（3 个典型表单）

| 表单 | 打印入口 | 调用方式 | 样式组织 |
|---|---|---|---|
| 请假 `views/flow/form/human_resource/HolidayApply.vue`（1519 行） | `onFormPrint()` `:1363-1382` | `winprint.doWinPrint(beforefn, afterfn)` `:1380` | beforefn 用 `document.all("holidayapply-btn-box")` 等显隐三个盒（`:1367-1370`），afterfn 恢复（`:1372-1377`） |
| 红头文件 `views/flow/form/publish_info/RedHeadFile.vue`（1326 行） | `onFormPrint()` `:1031-1053` | `winprint.doWinPrint(beforefn, afterfn)` `:1053` | 同 HolidayApply 模式（newscontent-* 盒） |
| 报销 `views/flow/form/fin_reimbursement/ReimburseApply.vue`（2103 行） | `onFormPrint()` `:1796-1798` | 直接 `window.print()` | 页面两处 `@media print`（横向 A4 + scale 0.9 + `.print-none`/`.print-area`）+ 专用打印子组件 `PrintReimbursementDetail.vue` |

**模板组织方式结论**：流程表单没有"打印模板库"概念，全是"**当前页面 + `@media print` 样式表 + 少量 JS 显隐钩子**"；每页重复写一遍 `document.all("xxx-btn-box")` 显隐（约 59 处同模式代码）。

#### 1.1.4 Lodop 封装（死代码）的技术细节

- `src/common/js/lodop/LodopFuncs.js`：
  - `needCLodop()` 第一行即 `return true`（强制 C-Lodop，UA 判断成为死代码，`:5-42`）；
  - 模块加载时向 `document.head` 注入 `http://localhost:8000/CLodopfuncs.js?priority=1` 与 `http://localhost:18000/CLodopfuncs.js?priority=0` 双端口脚本（`:45-55`）；
  - 默认导出为 Promise：已注入则直接 `getLodop()`，否则再次注入双端口脚本，`onload` 成功 / `onerror` 时操作 `#guidDownBox`、`#guidDown` 两个全局 DOM 提示安装（`:58-87`）；
  - `getLodop()` 内含安装/升级提示文案与安装包地址 `Constant.resourceBaseUrl + '/plugins/lodop/...'`（`:91-98`），`CLODOP.CVERSION < "2.0.8.0"` 版本校验（`:119-124`），注册语句 `SET_LICENSES("", "627B25...", "C94CEE...", "")`（`:172`）。
  - 注意：`Constant.resourceBaseUrl` 指向 `resovleHostIp() + "/" + env.CONTEXT_PATH`（`src/Constant.js:57`），但仓库 `static/plugins/` 目录不存在——安装包由部署环境提供，仓库内无副本。
- `src/task/PrintCore.js`（432 行）：学费/收据打印机。`PrintBase` 封装 `PRINT_INIT("票据"+Math.random())`、`SET_PRINTER_INDEXA(printObj.PrintSet.printerName)`、`SET_PRINT_MODE("POS_BASEON_PAPER", true)`、`ADD_PRINT_Line`、`ADD_PRINT_TEXT` + `SET_PRINT_STYLEA(FontName/FontSize)`、`PRINT()`（`:11-44`）；`DX()` 人民币大写（`:16-27`）；`PrinterPinA/PrinterPin140/PrinterPin93/PrinterPinA4/PrinterTicket80/76/50` 六种纸型硬编码坐标（`:47-390`）；`Print()` 按 `printObj.PrintSet.printerType` 分派并用 `setInterval(...,200)` 控制联数（`:392-431`）。同样无任何导入者。

### 1.2 小样做法与证据（全部为实际执行）

#### 1.2.1 只读统计命令与输出

```bash
cd D:/hf-project/oa/frontend
grep -rli "lodop" src/                     # -> 3 个文件（LodopFuncs.js / actions.js / PrintCore.js）
grep -ra "LODOP\." src/                    # -> 仅 LodopFuncs.js、PrintCore.js
grep -ral "LodopFuncs" src/ static/        # -> 0（无导入者）
grep -ral "PrintCore" --exclude-dir=node_modules --exclude-dir=.git .   # -> 仅自身
grep -ral "winprint" src/ --include="*.vue" | wc -l      # -> 61
grep -ra "winprint.doWinPrint" src/ --include="*.vue" | wc -l   # -> 59
grep -ral "<qeditor" src/ --include="*.vue" | wc -l      # -> 5（富文本部分）
```

> **复跑注意事项（编码陷阱）**：`src/task/PrintCore.js` 是 ISO-8859（GBK 类）编码文件，本机 GNU grep 递归模式下默认按二进制跳过；**必须加 `-a`**（如上所有命令均带 `-a`）才能统计到它。首次未加 `-a` 时 `grep -rli lodop src/` 只会返回 2 个文件（漏掉 PrintCore.js）；本文所有数字均为加 `-a` 后的结果。

#### 1.2.2 C-Lodop 服务探测（curl 只读，本机不可用）

```bash
curl -s -m 5 -o /tmp/clodop8000.txt -w "HTTP %{http_code} size=%{size_download}\n" "http://localhost:8000/CLodopfuncs.js?priority=1"
# -> HTTP 000 size=0 （curl exit=7，连接被拒绝）
curl -s -m 5 ... "http://localhost:18000/CLodopfuncs.js?priority=0"
# -> HTTP 000 size=0 （curl exit=7）
curl -sv -m 3 "http://localhost:8000/CLodopfuncs.js"
# -> Trying 127.0.0.1:8000... connect to ::1 port 8000 failed: Connection refused
#    connect to 127.0.0.1 port 8000 failed: Connection refused
netstat -an | grep -E ":8000|:18000"     # -> 无输出（无监听）
```

结论：**本机（开发机）未安装/未启动 C-Lodop 服务**，因此小样中的 C-Lodop 预览/直接打印**无法真实执行，标记为未实测**。

#### 1.2.3 TS 封装接口草案 `lodop.ts`（tsc 通过）

`D:\hf-project\oa-worktrees\oa-web-phase0-poc\print-editor\lodop.ts`（约 460 行），调用面：

- `LodopObject` 接口：只声明旧代码与模板打印实际用到的部分——`PRINT_INIT / SET_PRINTER_INDEX(A) / GET_PRINTER_COUNT / GET_PRINTER_NAME / SET_PRINT_PAGESIZE / SET_PRINT_MODE / SET_SHOW_MODE / SET_LICENSES / ADD_PRINT_HTM / ADD_PRINT_TABLE / ADD_PRINT_TEXT / ADD_PRINT_Line / ADD_PRINT_URL / SET_PRINT_STYLEA / NEWPAGE(A) / PREVIEW / PRINT / PRINT_SETUP / VERSION / CVERSION`；
- `getLodop(options)`：顺序探测 `localhost:8000 → 18000`（与旧代码一致），超时/失败换端口，成功则做 `CVERSION >= 2.0.8.0` 校验并执行 `SET_LICENSES`，返回 `{ ok: true, lodop, fromPort }` 或 `{ ok: false, reason: 'service-not-running' | 'script-load-error' | 'version-too-low' | 'timeout', detail }`；
- `previewWithLodop(builder)` / `printWithLodop(builder)`：`PRINT_INIT → builder(LODOP) → SET_SHOW_MODE('PREVIEW_IN_BROWSE') → PREVIEW()`（或 `PRINT()`）；
- 模板调用面：`addPrintHtm / addPrintTable / addPrintText / addPrintLine / applyStyle / setA4Paper`（`PrintRect`、`PrintItemStyle`、`PAPER_A4_PORTRAIT` 类型与预设）；
- 兜底：`printCurrentPageWithFallback({before, after})`（等价旧 `winprint.doWinPrint`）、`printHtmlWithFallback(html, printCss)`（隐藏 iframe + 内联样式表打印独立 HTML）、统一入口 `printWithFallback(builder, fallback)`（C-Lodop 优先，失败降级浏览器打印）。

类型检查（实际执行）：

```bash
cd D:/hf-project/oa-worktrees/oa-web-phase0-poc/print-editor
npx tsc --noEmit -p tsconfig.json     # 退出码 0，无错误输出
npx vite build                        # ✓ 87 modules transformed, ✓ built in 689ms（退出码 0）
```

#### 1.2.4 页面实测（浏览器，IAB）

- 「探测 C-Lodop」按钮实测输出：
  ```
  结果: 不可用
  原因: service-not-running
  详情: C-Lodop 云打印服务(localhost:8000/18000)未安装启动
  耗时: 4713ms
  ```
- 「C-Lodop 预览」实测输出：`模式: 预览 PREVIEW / 结果: 失败(service-not-running) / 详情: C-Lodop 云打印服务(localhost:8000/18000)未安装启动`——验证了"服务缺失 → 结构化失败原因 →（`printWithFallback` 中）降级浏览器打印"的链路。
- 截图：`screenshots/04-print-panel-lodop-probe.png`。

#### 1.2.5 window.print + 打印样式表兜底验证

- `src/print-fallback.css` 复刻旧 `print.scss` 三件套：`@media print { @page { size: A4; margin: 10mm } }`、`.no-print { display:none !important }`、`.print-only { display:block !important }`（屏幕态 `.print-only` 隐藏）。
- 实测 1（调用链路）：页面内以桩函数替换 `window.print`（避免真实打印对话框），点击「window.print() 打印当前页」按钮，实测 `window.__printCalled === 1`，面板输出 `结果: 成功(via browser)`。
- 实测 2（样式表生效，含前后对照截图）：`document.styleSheets` 中检出 1 条 `@media print` 规则，内含 `.no-print { display: none !important; }` 与 `.print-only { display: block !important; }`。呈现方式：IAB 未暴露 Playwright `emulateMedia`，故用 CSSOM 把该规则的 `mediaText` 临时改为 `screen`（等价于把打印规则应用到屏幕媒体），并做了**翻转前/后成对截图**：
  - `screenshots/05a-baseline-screen.png`（翻转前，屏幕态）：页头 `.page-header` 与控制区均可见；实测计算样式 `header=block, printOnly=none`；
  - `screenshots/05-print-media-stylesheet-effect.png`（翻转后，打印态）：页头与控制区消失、三栏编辑器上移到视口顶部；实测计算样式 `header=none, controls=none, printOnly=block`，且在**截图动作前后各复核一次**计算样式均为 `header=none`，排除"截图时样式已回退"的可能。
  - 两图内容不同（05a 484602 字节含页头，05 461070 字节无页头），可对照验证；`@page` 纸张设置无法可视化，仅验证规则存在。
  - 复核说明：独立复核员曾质疑 05"只见屏幕态"。经复核员提到的现象与实测记录不符（05 中页头/控制区确实不可见），但为彻底消除争议，本次补做了 05a/05 成对对照与截图前后计算样式双重校验，证据如上。

### 1.3 推荐方案与依赖精确版本

1. **保留"C-Lodop 封装 + 浏览器打印兜底"双轨**（与 MASTER-PLAN D6 一致），新前端落位于 `src/core/`：
   - 打印封装以小样 `lodop.ts` 为草案细化：统一入口 `printWithFallback`，C-Lodop 不可用或失败时自动降级 `window.print()`（或 iframe 独立打印），并对用户提示"未安装云打印服务"（对应旧 `#guidDown` 提示，改为 Element Plus 消息组件）。
   - 流程表单迁移：**废弃每页 `document.all("xxx-btn-box")` 钩子模式**，统一由流程框架（`src/flow/`）提供打印动作栏按钮 + 全局 `@media print` 设计令牌化样式（`.print-none`/`.print-area` 语义保留），审批动作栏内置打印（对应 MASTER-PLAN 6.3）。
   - 收据/票据打印（旧 `PrintCore.js`）：如 Owner 确认保留，建议把硬编码坐标的六种纸型重构为"HTML 模板 + `ADD_PRINT_HTM`/`ADD_PRINT_TABLE`"调用面（小样已提供 `addPrintHtm` 等助手），比移植 400 行绝对坐标代码更可维护；大写金额 `DX()` 可作为纯函数迁移并配单测。
2. **依赖精确版本**（打印部分无新增运行时依赖；C-Lodop 为客户端安装的本地服务，脚本从 `localhost:8000/18000` 加载）。安装包托管需 Owner 确认（见 1.7）。

### 1.4 风险

1. **C-Lodop 装机依赖**：与旧系统相同，客户端必须安装 C-Lodop 云打印服务；灰度期新旧前端并存，用户机器上已有装机则无感。需在部署清单中明确。
2. **混合内容**：旧代码注入 `http://localhost:8000` 脚本；若新前端以 `https://oa.jxhflq.com:4890/next/` 部署，浏览器对 https 页面注入 http 本地脚本的策略与旧系统一致（localhost 通常被放行），但需在灰度环境实测。
3. **死代码即事实**：Lodop 封装无导入者，说明生产流程表单打印早已是 `window.print`；若直接照总纲"保留 C-Lodop 封装"迁移收据打印，可能迁移的是生产已不用的能力（需 Owner 确认，见 1.7）。
4. **window.print 的浏览器差异**：Chrome/Edge/360 极速模式的页眉页脚、背景图形开关会影响输出，需在样式表中用 `-webkit-print-color-adjust: exact` 保证颜色打印（旧系统未处理，灰色文字/黄底在部分浏览器不打印）。
5. **iframe 兜底打印**（`printHtmlWithFallback`）在某些浏览器对 `@page` 支持不全，仅作最后兜底。

### 1.5 H5/移动端打印行为（总纲 2.1/6.3 要求，部分未实测）

- **旧系统行为**：`src/common/js/utils/winprint.js:28-31`——`browser.mobile` 为 true 时直接 `alert('抱歉，打印功能只支持PC访问')` 并 return，即旧前端**移动端完全不提供打印**。
- **总纲要求**：2.1 节"手机 H5 优先支持流程表单的填写、查看和审批"（未明确要求移动端打印）；6.3 节要求统一审批动作栏内置打印、框架含 H5 自适应布局。两者叠加的合理解释：打印按钮在 H5 布局中的显隐需要显式设计。
- **技术约束**：C-Lodop 是 Windows 本地服务（`localhost:8000/18000`），手机浏览器**无法连接**，移动端 C-Lodop 路线天然不可用；移动端只能依赖浏览器自身打印（`window.print`，iOS Safari 可 AirPrint/存 PDF，Android Chrome 可存 PDF）。
- **未实测项**：本会话无移动设备/模拟器，手机浏览器 `window.print` 的实际行为（是否弹系统打印、能否存 PDF）**未实测**；C-Lodop 是否有移动端方案未调研。
- **建议（待 Owner 确认）**：H5 端与 PC 端分策略——PC 走"C-Lodop + 浏览器打印兜底"双轨；H5 端要么按能力探测仅保留 `window.print`（存 PDF），要么与旧系统一致隐藏打印入口（避免坏体验）。打印按钮显隐逻辑纳入流程框架动作栏的统一设计，不逐页判断。

### 1.6 未验证项（未实测，不作结论）

1. C-Lodop 真实预览/直接打印效果（本机无服务，curl 连接被拒绝）。
2. 生产环境是否安装 C-Lodop、`PrintCore` 收据打印是否仍在用（代码无导入者，无法从仓库验证）。
3. 真实打印机（针式/票据机）联数与纸张效果。
4. https 部署下 localhost 脚本注入行为。
5. 手机浏览器 `window.print` 行为与 H5 打印按钮取舍（无移动端实测环境，见 1.5）。

### 1.7 待 Owner 确认

1. 收据/票据打印（旧 `PrintCore.js` 六种纸型）是否保留迁移？若保留，是整体迁移坐标代码还是重构为 HTML 模板 + `ADD_PRINT_HTM`？
2. C-Lodop 安装包（`CLodop_Setup_for_Win32NT.exe` 等）在新前端环境的托管位置（旧代码引用 `Constant.resourceBaseUrl + '/plugins/lodop'`，仓库内无副本）。
3. 新前端打印提示（未安装云打印服务）的形式与文案。

---

## 第二部分：富文本（quill 兼容）

### 2.1 现状事实（带 文件:行）

#### 2.1.1 使用页面（实测 5 个渲染点）

```bash
grep -ral "<qeditor" src/ --include="*.vue"
```

| 页面 | 渲染点 | 说明 |
|---|---|---|
| `src/views/flow/form/publish_info/NewsContent.vue` | `:212` | 资讯内容流程表单（编辑态） |
| `src/views/flow/form/publish_info/RedHeadFile.vue` | `:185` | 红头文件流程表单，传 `:readonly="true"` |
| `src/views/info/comm/publish/index.vue` | `:86` | 信息发布（`:83-85` 另有一段裸 `<quill-editor>` 已被注释） |
| `src/views/info/mod/Index.vue` | `:94` | 信息模块管理 |
| `src/views/info/update/Index.vue` | `:90` | 信息修改，`:readonly='!isFormEdit'` |

其他"quill"字样出现处均非编辑器渲染：`components/user/SelectUser.vue:303`、`WorkTravelApply.vue:1326` 只是 `.msg-publish.quill-editor` CSS 选择器；`system/user/CurrUserView.vue:103` 只 import 了 `CropUpload.vue`。总纲"约 6 页"与实测 5 个渲染点基本吻合（含 CSS 引用则 9 个文件）。

#### 2.1.2 版本与封装

- 依赖：`package.json` 声明 `"vue-quill-editor": "2.3.3"`；`package-lock.json` 中 `vue-quill-editor@2.3.3` 依赖 `quill@^1.3.0`，实际安装 **quill 1.3.7**（`node_modules/quill/package.json` 实测 version 1.3.7，`vue-quill-editor` 2.3.3）。
- 全局注册：`src/main.js:6,55` `Vue.use(VueQuillEditor)`。
- 业务封装组件：`src/components/Base/Quilleditor/Quilleditor.vue`（396 行），5 个页面统一使用 `<qeditor>`：
  - 自定义工具栏 `#toolbar`（`:4-152`）：header 1-6、bold/italic/underline/strike、blockquote、code-block、ordered/bullet 列表、sub/super、indent ±1、direction rtl、size（small/默认/large/huge）、color（34 个颜色 option + 1 个空 option）、background、font（serif/monospace）、align（center/right/justify）、clean、link、**自绘图片上传按钮**（`:139-146`，video 按钮被注释 `:147-151`）；
  - `editorOption` 固定 `height: 560, placeholder, modules.toolbar='#toolbar'`（`:208-214`）；
  - 图片上传：`imgClick` → `onFileChange`，XHR POST 到 `uploadUrl`（默认 `Constant.uploadBaseUrl`，带 token 参数，`:246-284`），成功后 `editor.insertEmbed(editor.getSelection().index, 'image', url)`，url = `Constant.imgBaseUrl + fileData.filePath`（`:317-318`）；裁切上传同理（`:343-345`）。**图片是上传后的 URL，不是 base64**。
  - `disabled` prop 存在（`:195-198`），但**没有 `readonly` prop**——RedHeadFile/info-update 传的 `:readonly` 不生效（疑似 legacy bug，见 2.6）。
- 保存：`v-model` → 表单字段（如 `form.infoDetail.value`）→ `httpCall.post("busi/info/...")` 提交（例：`NewsContent.vue:212,710`；`info/mod/Index.vue:94` + `busi/info/saveMod`）。内容以 HTML 字符串存后端。

#### 2.1.3 存入后端的 HTML 特征（依据 quill 1.3.7 源码）

quill 1.3.7 默认把多数格式注册为**类名归因器**（`node_modules/quill/quill.js:45-69`）：

| 格式 | class / 属性 | 源码依据 | 工具栏入口 |
|---|---|---|---|
| 对齐 | `ql-align-center / -right / -justify` | `formats/align.js`（AlignClass，白名单 right/center/justify） | `Quilleditor.vue:124-131` |
| 缩进 | `ql-indent-1 … ql-indent-8` | `formats/indent.js`（IdentAttributor，白名单 1-8） | `Quilleditor.vue:17-18` |
| 字号 | `ql-size-small / -large / -huge` | `formats/size.js`（SizeClass，白名单 small/large/huge） | `Quilleditor.vue:21-26` |
| 字体 | `ql-font-serif / -monospace` | `formats/font.js`（FontClass，白名单 serif/monospace） | `Quilleditor.vue:117-123` |
| 文字颜色 | **内联样式** `style="color: rgb(r, g, b)"` | `formats/color.js` + `quill.js:66-67` 注册 ColorStyle | `Quilleditor.vue:40-76` |
| 背景色 | **内联样式** `style="background-color: rgb(...)"` | `formats/background.js` + `quill.js:66-67` | `Quilleditor.vue:79-115` |
| 方向 | `ql-direction-rtl` | `formats/direction.js` | `Quilleditor.vue:19` |
| 图片 | `<img src="URL">`（Embed） | `formats/image.js`（sanitize 白名单 http/https/data） | 自绘上传 `Quilleditor.vue:139-146` |
| 代码块 | `<pre spellcheck="false">` | `formats/code.js`（CodeBlock, tagName PRE） | `Quilleditor.vue:10` |
| 链接 | `<a href rel="noopener noreferrer" target="_blank">` | `formats/link.js` | `Quilleditor.vue:136` |
| 列表 | `<ol>/<ul><li>` | `formats/list.js` | `Quilleditor.vue:13-14` |

这些 class 的显示规则写在 quill 核心样式表 `node_modules/quill/dist/quill.core.css`，且选择器**带 `.ql-editor` 前缀**，例如：
`.ql-editor .ql-align-center { text-align: center }`（:380-382）、
`.ql-editor .ql-size-large { font-size: 1.5em }`（:370-372）、
`.ql-editor .ql-indent-1:not(.ql-direction-rtl) { padding-left: 3em }`（:201-203）、
`.ql-editor .ql-font-serif { font-family: Georgia, Times New Roman, serif }`（:361-363）。
**推论：新前端只读展示页直接渲染后端返回的 HTML 会丢格式（没有 `.ql-editor` 容器），必须处理 ql-* class。**

### 2.2 小样做法与证据（全部为实际执行）

小样：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\print-editor\`（Vite 8.3.5 + Vue 3.5.44 + TypeScript 5.9.3，pnpm 安装并锁定精确版本）。

- 三栏对比页：① 只读展示（quill HTML + 兼容 CSS，无编辑器）② wangEditor 5 ③ Tiptap；同一段典型 quill HTML（`src/quill-sample.ts`，按 2.1.3 的特征构造：h2、ql-align-center 红字、ol + ql-indent-1/2、ql-size-large/small/huge、ql-font-serif/monospace、color/background 内联样式、em/u/s/sub/sup、blockquote、img、a、pre）。
- 「启用 quill 适配器」开关：直接加载 / 适配后加载两种模式热切换。
- 适配器 `src/quill-adapter.ts`：加载方向把 ql-align-\*→`text-align`、ql-indent-N→`text-indent`+`margin-left: 2em*N`、ql-size-\*→`font-size`、ql-font-\*→`font-family`、ql-direction-rtl→`dir="rtl"`；保存方向反向回写 ql-\* class（font-family 比较做引号归一化）。
- 「保存并对比 HTML」：导出两编辑器 HTML 并与原始 quill HTML 做 LCS 行 diff + 保真度评分（`src/html-diff.ts`）。
- 只读展示页 quill class 兼容 CSS 方案：`src/quill-compat.css`——从 quill.core.css 摘出 ql-* 规则并**去掉 `.ql-editor` 前缀**（数值与官方一致），附只读排版基础样式（line-height/img/blockquote/pre/a）。不依赖 quill 包，一份 CSS 解决只读展示。
- 验证命令（实际执行，均通过；后两条为复核后补充/复算）：
  ```bash
  cd D:/hf-project/oa-worktrees/oa-web-phase0-poc/print-editor
  npx tsc --noEmit -p tsconfig.json    # 退出码 0（fidelityScore 修正后复跑仍为 0）
  npx vite build                       # ✓ built in 698ms，退出码 0
  node scripts/html-diff-evidence.mjs  # 生成 evidence/html-diff-report.md
  node scripts/check-fidelity-marks.mjs  # 复算格式标记：原始 15、两编辑器保存结果均 15（剔除 data-URI 噪音后）
  ```
- 截图（`screenshots/`）：
  - `01-rich-text-compare-adapter.png`（适配后加载，三栏）
  - `02-rich-text-compare-direct.png`（直接加载，三栏）
  - `03-html-diff-after-save.png`（保存后 diff 展开视图；评分卡片头部的实测读数为两编辑器均 15/15 → 100%）
  - `04-print-panel-lodop-probe.png`、`05a-baseline-screen.png`、`05-print-media-stylesheet-effect.png`（打印部分，05a/05 为打印样式表翻转前/后成对照）

### 2.3 实测对比结果

#### 2.3.1 直接加载 quill HTML（无适配器）——两者都丢格式

| 格式特征 | wangEditor 5 | Tiptap 3.32.0 |
|---|---|---|
| 对齐 ql-align-\* | 丢（0 处 text-align） | 丢 |
| 字号 ql-size-\* | 丢 | 丢 |
| 字体 ql-font-\* | 丢 | 丢 |
| 缩进 ql-indent-\* | 丢（列表被拍平成 "1. 2. 3." 文本） | 丢（列表保留但无缩进） |
| 颜色/背景（内联样式） | **保留**（4 处 color） | 丢 |
| 图片 | 保留 | **丢**（Image 默认块级节点，段落内 img 被丢弃） |
| 加粗/斜体/下划线/删除线/sub/sup | 保留 | 保留 |
| 列表结构 | 拍平为文本编号 | 保留 `<ol><li><p>` |
| 引用/代码块/链接 | 保留 | 保留 |

依据：截图 `02-rich-text-compare-direct.png` + 页面内 DOM 特征统计（textAlign/fontSize/fontFamily/qlAlign/qlSize 计数均为 0）。

#### 2.3.2 适配后加载 + 保存回写——两者都达到 15/15 格式标记保留

| 编辑器 | 保真度（格式标记） | 与原始 quill HTML 行 diff |
|---|---|---|
| wangEditor 5（v5.1.23） | 15/15 → 100% | 相同 96 行 / 新增 8 / 删除 6（原始 102 行） |
| Tiptap（v3.32.0） | 15/15 → 100% | 相同 97 行 / 新增 15 / 删除 5 |

剩余差异（均不影响旧前端显示，证据：`evidence/html-diff-report.md`、`evidence/saved-*.html`）：

- wangEditor：`style="color: rgb(230, 0, 0);"` 尾分号被去掉（CSS 等价）；`<img>` 多一个 `data-href=""` 内部属性；链接属性顺序变化且丢 `rel`；`<pre spellcheck="false">` 变 `<pre><code>`。
- Tiptap：`<li>文本</li>` 变 `<li><p>文本</p></li>`、`<blockquote>` 内多包一层 `<p>`（quill CSS 的 `.ql-editor li`/blockquote 规则同样生效，显示无差异）；`<pre>` 内多 `<code>`；链接属性顺序变化（保留 rel）。
- 两者共有的 cosmetic 差异：color 尾分号。

> **保真度口径说明（重要）**：15/15 是"格式标记计数比"（`src/html-diff.ts` 的 `fidelityScore` 统计 ql-align-/ql-indent-/ql-size-/ql-font-/text-align/font-size/font-family/color:/background-color: 的出现次数），是**粗评而非逐标记匹配**；100% 保留的结论以完整行 diff（`evidence/html-diff-report.md`）为准。另：初版正则会把样例内联 SVG data-URI 中的 `font-size="16"` 误计为格式标记（两边各 +1，得 16/16），已修正为先剔除 data: URI 再计数（`scripts/check-fidelity-marks.mjs` 复算：原始 15、两个编辑器保存结果均 15），不影响"100% 保留"的结论。

#### 2.3.3 实测发现的配置关键点（迁移时必须照做）

wangEditor 5（`@wangeditor/editor@5.1.23` + `@wangeditor/editor-for-vue@5.1.12`）：
- `MENU_CONF.fontFamily.fontFamilyList` 的值**必须无引号**（`Georgia, Times New Roman, serif`）——其 `parseStyleHtml` 解析时会把 `font-family` 值中的引号剥掉再与配置比对（`basic-modules/dist/index.js` 中 `po(o,"font-family").replace(/"/g,"")`），带引号的配置值永远匹配不上（首轮实测字体全丢，改为无引号后 15/15）。
- `MENU_CONF.fontSize.fontSizeList` 需包含 em 值（`0.75em/1.5em/2.5em`）才能承接 quill 字号。
- 段落/列表/图片/颜色/背景开箱即认内联样式。

Tiptap（`@tiptap/vue-3@3.32.0`）：
- starter-kit 3.32.0 **不含**：text-style 系列（Color/BackgroundColor/FontSize/FontFamily，需从 `@tiptap/extension-text-style@3.32.0` 引入）、上下标（`@tiptap/extension-subscript|superscript@3.32.0`，旧 quill 工具栏恰好有 sub/super 按钮）、块级缩进（无官方扩展，小样用自定义 `BlockIndent` 扩展承接 `margin-left`，types 需含 `listItem`）。
- `Image` 必须 `inline: true`（quill 图片是段落内行内 embed）；data: 图片还需 `allowBase64: true`（旧系统实际为 http(s) URL，默认即可）。
- Vue3 挂载必须用 `useEditor`（手动 `new Editor()` + `EditorContent` 不挂载）。

### 2.4 推荐方案与依赖精确版本

1. **编辑器主推 wangEditor 5**（若 Owner 无倾向）：对"加载旧 quill HTML"的开箱兼容度更高（颜色/图片/列表默认保留，配置面小），中文生态与团队熟悉度占优；Tiptap 能力更强但需自行组装 7+ 个扩展并处理 `<li><p>` 等结构差异，维护成本更高。二者在"适配器 + 回写"前提下都能达到 15/15 格式保留，选型更多是工程偏好问题。
2. **无论选哪个，必须实现 quill 适配层**（`src/quill-adapter.ts` 为参考实现）：
   - 加载：ql-* class → 内联样式；
   - 保存：内联样式 → ql-* class 回写。原因：灰度期新旧前端同域并存（MASTER-PLAN 5.3），保存格式若变，旧前端只读展示立即丢格式。
3. **只读展示页**：引入 `quill-compat.css`（或全量 `quill.core.css` + 去前缀规则）；`v-html` 渲染即可，无需加载编辑器（旧前端 5 个页面中 RedHeadFile 等只读态也应走纯展示，顺带修复 readonly prop 失效问题）。
4. **图片继续走后端上传接口**（接口契约零改动，MASTER-PLAN 第 8 节），编辑器仅插入返回 URL。
5. **依赖精确版本**（二选一，已在小样 `pnpm-lock.yaml` 锁定）：
   - wangEditor 路线：`@wangeditor/editor@5.1.23`、`@wangeditor/editor-for-vue@5.1.12`（peer vue ^3.0.5）；
   - Tiptap 路线：`@tiptap/vue-3@3.32.0`、`@tiptap/starter-kit@3.32.0`、`@tiptap/extension-text-align@3.32.0`、`@tiptap/extension-link@3.32.0`、`@tiptap/extension-image@3.32.0`、`@tiptap/extension-text-style@3.32.0`、`@tiptap/extension-subscript@3.32.0`、`@tiptap/extension-superscript@3.32.0`、`@tiptap/core@3.32.0`、`@tiptap/pm@3.32.0`、`@floating-ui/dom@1.7.4`。
   - 小样其余依赖：`vue@3.5.44`、`vite@8.3.5`、`@vitejs/plugin-vue@6.0.10`、`typescript@5.9.3`。

### 2.5 风险

1. **适配器覆盖度**：本次样例覆盖了旧工具栏的全部格式（除 video 已注释、formula 未启用）；若历史数据中存在样例外格式（如旧版 quill 的 `ql-syntax`、表格），需在阶段 3 用真实数据回归。
2. **保存 HTML 的微小结构变化**（Tiptap 的 `<li><p>`、`<pre><code>`）：对旧前端 quill CSS 显示无影响（已从 quill.core.css 规则推断），但建议灰度前用真实内容并排验证。
3. **`v-html` 安全**：富文本内容来自后端且含用户输入，只读展示需确认后端已做 XSS 净化（quill 本身有 sanitize，但历史数据未经确认）；新编辑器自身输出同样需要净化策略（MASTER-PLAN 未覆盖，建议登记）。
4. **Tiptap 结构差异累积**：若后续要支持表格等复杂格式，Tiptap 与 quill 的 HTML 结构差异会扩大，适配器维护量上升。
5. **wangEditor 的 slate 内部属性泄漏**：保存 HTML 中出现 `data-href=""` 等内部属性，量大时略增存储体积，需在回写管线中清理。

### 2.6 未验证项（未实测，不作结论）

1. 未连接后端/数据库，全部基于本地构造的典型 HTML；真实历史内容的格式分布未统计。
2. 未测 video、formula、表格等样例外格式。
3. 未测移动端/H5 编辑体验（旧系统 `winprint` 明确移动端不支持打印；富文本移动端编辑旧系统可用，新前端 H5 适配需阶段 2/3 验证）。
4. 未做与旧前端的并排显示一致性验证（灰度期进行）。
5. quill 1.3.7 的运行时行为依据其源码与 node_modules 安装版本，未在旧前端页面中实际渲染对比。

### 2.7 待 Owner 确认

1. 富文本选型：wangEditor 5（推荐）还是 Tiptap 3.32.0？
2. 是否接受 Tiptap 路线保存 HTML 的 `<li><p>` 等结构变化（选 wangEditor 则无此问题）？
3. 只读展示页统一走"纯展示 + 兼容 CSS"（推荐，顺带修复旧 `readonly` prop 失效问题）是否认可？
4. 富文本 XSS 净化责任边界（后端入库前净化 vs 前端输出净化）需明确，已登记 `docs/legacy-issues.md`（LI-030 关联项）由 Owner 拍板。
5. **decisions.md 缺失提示**：总纲阶段 0 完成标准要求"技术选型尾项结论写入 `docs/decisions.md`"，但该文件目前在 `docs/` 下不存在（本次只按任务要求写本报告；`legacy-issues.md`、`migration-ledger.md` 已由他人建立）。建议 Controller 创建 `docs/decisions.md` 后，将本报告的打印/富文本选型结论（D6 尾项）落档；本文 1.3/2.4 节即为可直接录入的结论草案。
6. H5/移动端打印策略（见 1.5）：移动端保留 `window.print`（存 PDF）还是与旧系统一致隐藏打印入口。

---

## 附：旧代码疑似问题登记（已按编号规则写入 docs/legacy-issues.md，LI-032 ~ LI-039）

| LI 编号 | 问题 | 位置 | 影响 |
|---|---|---|---|
| LI-032 | Lodop 封装（LodopFuncs.js / PrintCore.js）无任何导入者，已成死代码 | `src/common/js/lodop/LodopFuncs.js`、`src/task/PrintCore.js` | 总纲"约 66 个流程表单引用 LODOP"表述与事实不符；迁移前需确认生产实际打印方式 |
| LI-033 | `src/store/actions.js` 的 `doSaveHostIp`/`doSaveHostName` 无调用者 | `src/store/actions.js:10-17` | 死代码 |
| LI-034 | RedHeadFile/info-update 给 `qeditor` 传 `:readonly`，但 Quilleditor 未声明该 prop（只有 `disabled`），只读态实际仍可编辑 | `RedHeadFile.vue:185`、`info/update/Index.vue:90` vs `Quilleditor.vue:195-198` | 疑似功能 bug |
| LI-035 | `winprint.js` 的 `presetFrameHidden/doSetFrameDefault` 已被注释废弃但函数保留 | `src/common/js/utils/winprint.js:7-22` | 死代码 |
| LI-036 | `needCLodop()` 首行 `return true`，UA 判断整体为死代码 | `LodopFuncs.js:5-42` | 死代码 |
| LI-037 | 打印安装包引用 `static/plugins/lodop/` 但仓库无此目录 | `LodopFuncs.js:3,80,91-98` | 部署依赖外部资源，需明确托管位置 |
| LI-038 | `Quilleditor.vue` `onFileChange` 中 `data.append(this.fileName, fileInput.files[0], name)` 的 `name` 是未定义变量（该函数实际未被 toolbar 调用，真正上传走 CropUpload 或 input.onchange 链） | `Quilleditor.vue:244` | 潜在 ReferenceError（当前路径未触发） |
| LI-039 | `winprint.js:2` `import html2canvas from 'html2canvas'` 全文件未使用（死依赖导入） | `src/common/js/utils/winprint.js:2` | 死依赖导入 |

## 附：证据文件清单

- 小样：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\print-editor\`（`lodop.ts`、`src/quill-sample.ts`、`src/quill-compat.css`、`src/quill-adapter.ts`、`src/tiptap-indent.ts`、`src/html-diff.ts`、`src/components/*.vue`、`src/print-fallback.css`、`README.md`、`package.json`、`pnpm-lock.yaml`）
- 只读脚本：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\scripts\html-diff-evidence.mjs`、`scripts\check-fidelity-marks.mjs`（保真度口径复算）
- 数据证据：`print-editor\evidence\original-quill.html`、`saved-wangeditor-adapter.html`、`saved-tiptap-adapter.html`、`html-diff-report.md`
- 截图：`print-editor\screenshots\01-rich-text-compare-adapter.png`、`02-rich-text-compare-direct.png`、`03-html-diff-after-save.png`、`04-print-panel-lodop-probe.png`、`05a-baseline-screen.png`（打印样式表翻转前基线）、`05-print-media-stylesheet-effect.png`（翻转后打印态，与 05a 成对对照）

---

# 第三部分：全局机制与专项页面（阶段 0 专题 D2）

> **并入说明**：本部分由专题 D2（全局机制与专项页面）完成，2026-10-28 按其完整报告
> 原样并入本文（结论、证据、未验证项与「未确认」标注均未改动；仅做标题层级编排）。
> 完整报告原文：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\globals\REPORT.md`
> 小样目录：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\globals\`（完成后保留）。
> 旧代码基线与 D1 一致：旧前端 `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`、后端
> `94e9638baa44a6ed5886b26d25a4f2a48a36b80d`。
> **并入者注（D1，2026-10-28）**：本报告 §3.12/§3.11 中「D1 的 7 条待登记项建议从
> LI-028 起编号」的表述已被实际进展取代——D1 的 8 条疑似问题已于同日按编号规则登记为
> **LI-032 ~ LI-039**（见本文第二部分文末附录与 `docs/legacy-issues.md`；LI-028~LI-031
> 已由专题 C1 占用）。本部分结论不受影响。

---

## 3.1 调查基线与方法

### 0.1 旧代码基线（只读）

| 仓库 | HEAD commit | 提交时间 | 说明 |
|---|---|---|---|
| 旧前端 `D:\hf-project\oa\frontend` | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95` | 2026-10-12 21:48:22 +0800 | 工作区**不干净**：`package-lock.json`、`src/views/performance/v2/summary/Summary.vue` 有未提交修改（`git status --short` 输出见 §4.3 第 1 项） |
| 后端 `D:\hf-project\oa\backend` | `94e9638baa44a6ed5886b26d25a4f2a48a36b80d` | 2026-10-12 20:53:32 +0800 | 本次只读查看了 config / controller / service / scheduled。**工作区同样不干净**：`SmsScheduled.java`、`WechatTokenScheduled.java`、`application.yml` 有未提交本地改动（`git diff --stat` 实测，3 个文件共 7 处）。本报告引用的 `SmsScheduled.java:541-597`（noticePreHandle）与 `application.yml:9`（port 4890）均**不在**这些未提交改动范围内，引用有效；未提交改动内容属本地环境配置，不在本报告复述 |

> 本报告所有「文件:行」均以上述工作区实时源码为准（即包含上述未提交改动的当前磁盘内容）。

### 0.2 方法

1. 逐文件阅读关键源码（本报告每条结论都带 `文件:行`）。
2. 用只读 Node 脚本做全量计数，不靠肉眼估算：`scripts/count-mechanisms.mjs`、`scripts/scan-unregistered.mjs`（脚本与原始输出均在本目录，见 §4.1、§4.3）。
3. 对「storage 兼容格式」与「菜单/权限匹配」写了 TS 小样 + Vitest 单测并实际跑通（见 §4、§5）。

### 0.3 硬性边界遵守声明

- 未修改 `D:/hf-project/oa/frontend`、`D:/hf-project/oa/backend`、`D:/hf-project/oa-worktrees/control-main-20260807` 任何文件（含未在其中生成临时文件、未执行 git 写操作 / install / mvn）。
- 未启动后端、未连数据库、未访问生产环境、未使用任何凭据。
- 写入仅发生在 `D:/hf-project/oa-worktrees/oa-web-phase0-poc/globals/`（本目录）与允许的 `D:/hf-project/oa/oa-web`（本报告属阶段 0 小样产物，按任务要求落在本目录，稍后由脚本并入正式文档）。
- 未在 oa-web 执行 git commit / push。
- 未搬运控制仓库 inventory/ 下的 JSONL。

---

## 3.2 现状事实速览（每个机制一行）

| # | 机制 | 旧实现关键位置 | 一句话事实 |
|---|---|---|---|
| 1 | 全站水印 | `src/main.js:41-45` + `src/common/js/utils/waterMark.js:72-82` | `router.afterEach` 每次跳转都调 `watermark.set(用户名+时间戳)`；内部 `setInterval(500ms)` 永不清闭、只注释说"只允许调用一次"；`zIndex='1'` 几乎必被内容盖住 |
| 2 | 全局 Loading | `src/store/modules/frame/comp/index.js:6-37` + `src/App.vue:7` | 全局开关只有「关」没有「开」：axios 拦截器只 dispatch `false`（`src/common/js/http/axios.js:53,66`），全靠页面手动 `showLoading(true)`，实测 **678 处 / 236 个文件** |
| 3 | 定时任务 | `src/App.vue:60-110` + `src/Constant.js:17` | `TASK_TIMER_SWITCH=true` 时 6 秒轮询 `/msg/getNewestMsg`；`src/task/Job.js`（startJobEveryDay 等）**全仓 0 处 import，是死代码** |
| 4 | 免登录文件预览 | `src/views/notLoginOnlineFilePreview/Index.vue` + 后端 `FileAccessController` / `OnlinePreviewController` / `SmsScheduled` | 前端只做「申请 + 3 秒轮询」；真正的预览页是**后端 freemarker 渲染**（`src/main/resources/web/*.ftl`）；`/#/notLoginOnlineFilePreview/Index` 未列入 `ignoreLoginPage`，靠路由鉴权被注释掉才能匿名访问 |
| 5 | 电子签章回调 | 后端 `EsignServiceImpl.java:386` | 硬编码 `https://oa.jxhflq.com:8888/#/index/mfindex`，端口 8888 与实际部署端口 4890 不一致；签章本身在电子签平台托管页完成，前端只查状态 |
| 6 | ag-grid | `src/views/performance/resultManagement/Summary.vue:28-35` | 全站仅 1 页使用（V1 绩效成绩汇总表），`ag-grid-vue@17.1.0` + `ag-grid-community@19.1.4`（装在 devDependencies）；另有 `ag-grid@18.1.2`、`ag-grid-vue3@31.3.2` 躺在 dependencies 里无人用 |
| 7 | xlsx 导入导出 | `package.json:68-69` + 3 个上传点 | `xlsx@0.18.5`、`xlsx-style@0.8.13` **全仓 0 处 import**；Excel 导入全部是「上传文件给后端解析」（3 个端点），导出全部是「`window.open` 后端地址」 |
| 8 | 登录 / storage | `src/common/js/utils/storage.js` + `src/store/modules/frame/auth/index.js` | 键名 `_SW_<NODE_ENV 大写>_`，值 `{value, expires, time}`；`expires` 是**时长（毫秒）**不是时间戳；`removeAll()` 直接 `localStorage.clear()` 清空整个域；`cookies.has()` 用未加前缀的键判断导致 `remove` 永远不删 |
| 9 | 菜单权限 | `src/Constant.js:44-51` + `src/interceptor/index.js:36-79` + `src/containers/Full.vue:69-80` | `ignoreAuthPage` 共 46 条，匹配用的是**子串包含**（不是总纲说的"前缀匹配"）；按钮权限 `checkCurrActionAuthed` 实测 71 处调用；**路由级鉴权整段被注释掉**（`src/interceptor/index.js:106-143`），客户端不拦 URL |

---

## 3.3 分机制详述

### 3.3.1 全站水印（router.afterEach）

#### 旧实现

- 注册点：`src/main.js:23` 导入，`src/main.js:41-45`：
  ```js
  router.afterEach((item) => {
    if(item.name !== 'login'){
      warterMark.set(utils.storage.local.get('userInfo').userName +  new Date().getTime())
    }
  })
  ```
- 实现：`src/common/js/utils/waterMark.js`
  - `setWatermark(str)`（:5-69）：canvas 230×100，旋转 12°，字体 `'15px Vedana'`（拼写错误，浏览器回退默认字体），填充色 `rgba(200,200,200,1)`，生成 dataURL 作为 `div` 背景平铺；div 固定 id `'1.23452384164.123412416'`，`position:fixed`，尺寸取 `document.documentElement.clientWidth/clientHeight`，**`zIndex = '1'`**（:43），`opacity = 0.15`（:52-54）。
  - `watermark.set(str)`（:72-82）：注释写"该方法只允许调用一次"，实际每次 afterEach 都调用；每次调用都 `setInterval(..., 500)` 检测 div 是否被移除并重画，**interval 永不 clearInterval**；并整体覆写 `window.onresize`（:79-81）。
- 依赖：`utils.storage.local.get('userInfo').userName`（`src/common/js/utils/storage.js`）；`userInfo` 由 `GET /sm/user/getCurrUser` 写入（`src/store/modules/frame/auth/index.js:74-80,143-153`）。

#### 旧代码问题（已核实）

1. **每次跳转泄漏一个 500ms interval**：`afterEach` 每次触发都新建 interval 且不清理；旧闭包仍在跑，会用它自己那份「用户名+旧时间戳」字符串重画水印。
2. **匿名页必抛 TypeError**：`userInfo` 为 null 时（未登录访问 `/#/notLoginOnlineFilePreview/index`、`/auth/noauth`、`/auth/forget` 等非 login 页）`.userName` 直接抛错。`vue-router@3.0.1` 的 `History.updateRoute`（`node_modules/vue-router/dist/vue-router.esm.js:1995-2000`）调用 afterHooks 时**没有 try/catch**，所以是未捕获异常（路由本身已切换完成，控制台报错、该次水印不生效）。
3. **水印文本带时间戳**：每次跳转水印内容都变（`userName + Date.now()`），同一会话内水印文字不一致，不利于溯源。
4. **zIndex=1 基本不可见**：应用主体内容层级远高于 1，水印实际常被盖住（代码里 `zIndex:'100000'` 那行被注释掉了，见 :42）。
5. `document.body.removeChild(...)`（:9）在元素不在 body 下时会抛错。

#### 新前端方案（推荐）

- 位置：`src/core/watermark.ts`（总纲 6.1 已把「水印」列入 `src/core/`）。
- 做法：Vue Router 4 `afterEach` 里调用**同一个** `useWatermark()` 单例（幂等）：首次进入已登录区域时创建，登出/进入匿名页时销毁；用 `ResizeObserver` 或 `window.resize`（addEventListener，不覆写 onresize）+ `MutationObserver` 防删；z-index 用设计令牌（如 `--wm-z-index: 2000`）并加 `pointer-events:none`。
- 文本：建议只用「用户名」（或 用户名+工号），**不带时间戳**，保证可溯源；如需防伪造可加当前日期。
- 与旧前端关系：水印纯前端行为，不涉及接口，可自由改进；但「哪些页面不显示水印」（匿名页/登录页）要照旧。

#### 风险

- 若新前端把水印 z-index 提太高，会挡住 Element Plus 弹窗/下拉的交互（必须 `pointer-events:none`，且不盖住 `el-dialog` 的按钮热区——实际 pointer-events:none 已解决）。
- 打印场景：旧代码用水印 div 盖全屏，打印时也会印出来（旧侧栏有 `noprint` class 但水印 div 没有）。新前端要明确「打印是否带水印」。

#### 未验证项

- 未在真实浏览器里验证旧水印实际可见性/层级遮挡（只读源码得出 z-index 结论，未跑页面）。
- 未验证 Vue 3 下 MutationObserver 方案在 el-dialog 等 Teleport 场景的表现。

---

### 3.3.2 全局 Loading

#### 旧实现

- 状态：`src/store/modules/frame/comp/index.js:6`（`loading:false`）、action `showLoading`（:16-18）、mutation `types.LOADING`（:25-27）。
- 渲染：`src/App.vue:7` `<c-loading v-show="loading">`；组件 `src/components/Base/Loading/Loading.vue:2`（三个跳动圆点，全屏遮罩），并通过 `src/components/Base/Loading/index.js:7` 全局注册为 `loading-box`（**全仓无人使用该全局名**，只有 App.vue 局部用的 `c-loading`）。
- 关键事实：**请求链路只负责关，不负责开**。`src/common/js/http/axios.js:53`（业务错误分支）与 `:66`（网络错误分支）`store.dispatch('showLoading', false)`；没有任何地方在请求开始时打开。打开一律靠页面手动：实测 `showLoading(true)` **678 处，分布在 236 个文件**；`mapActions` 绑定 `showLoading` 的 257 个文件（脚本输出见 §5.3）。
- 相关全局 UI：`src/App.vue:10` `<c-progress>` 上传进度弹窗（`src/components/Base/Progress/Progress.vue`），唯一 dispatch 点是 Quill 编辑器图片上传（`src/components/Base/Quilleditor/Quilleditor.vue:275`）。
- `Constant.js:16` 的 `GLOBAL_LOADING_SWITCH` **声明后从未被引用**（死开关）。

#### 新前端方案（推荐）

- `src/core/http.ts` 里做**请求计数**：`pending++` 开 / `pending--` 关，`pending>0` 时显示全屏 Loading；配合 `src/core/loading.ts`（或 Element Plus 的 `v-loading` 指令 / `ElLoading.service`）。
- 这样 678 处手动调用全部消失（新前端页面是重写的，不需要兼容旧调用）；对「短请求闪烁」可加 150~200ms 延迟显示。
- 需要保留旧行为的两个特例：① 轮询类请求（消息 6 秒轮询）不触发全局 Loading；② 文件下载/预览（`window.open`）不触发。

#### 风险

- 计数法要处理「请求取消/中断」时的计数泄漏（AbortController 或 finally 统一递减）。
- 旧体验是「整页遮罩」，新前端若改成局部 loading，视觉差异需 Owner 确认（建议阶段 1 先整页遮罩，与旧一致）。

#### 未验证项

- 未统计「旧代码中 showLoading(false) 与 true 配对失败导致遮罩卡死」的实际页面数（需要运行时观察，静态无法判定）。

---

### 3.3.3 定时任务（TASK_TIMER_SWITCH / src/task/Job.js）

#### 旧实现

- 开关：`src/Constant.js:17` `TASK_TIMER_SWITCH: true`（仅 `src/App.vue:60` 一处引用）。
- 实际任务：`src/App.vue:60-110`，`setInterval` **6000ms**：
  - in-flight 互斥（`this._oaMessagePollInFlight`，:63-65,70,78,105）；
  - 条件 `!isNotNeedLoginPage() && this.accessed`（:67）；
  - 调 `getOaNewestMessage({allowed, isAlive})`（:72-77）→ `src/store/modules/frame/task/index.js:13-37` → `GET /msg/getNewestMsg`（`skipInterceptor=true`，即业务 code≠0 不弹错、不触发登出流程）；
  - 有消息时按 `msgType` 1/2/3 播放 `static/media/message.mp3|task.mp3|notice.mp3`（`src/App.vue:13-15,83-98`；三个文件实测存在，见 §5.3 `audioFiles`），并 `listUnreadMsg()` 刷新未读（`src/store/modules/info/comm/index.js:47-57` → `GET /msg/listUnreadMsg`）；
  - 实例销毁保护：`_oaMessagePollDestroyed`（:74-81,120-124），`destroyed()` 里 `clearInterval(window.doOaMessageTask)`。
- 语音/弹窗开关：`src/store/modules/frame/setting/index.js`，`voiceStatus` / `msgWinAllowed` 持久化到 localStorage。
- 后端对应：`MsgController.java:125-127`（getNewestMsg）、`:106-108`（listUnreadMsg）。
- **`src/task/Job.js` 是死代码**：提供 `startJobEveryDay` / `startJobEveryTimegap` / `doJobBytimegap` / `date_util`，全仓 **0 处 import**（脚本 `jobModuleImporters=0`，见 §5.3）。

#### 新前端方案（推荐）

- 用 `src/core/timer.ts`（或 `@vueuse/core` 的 `useIntervalFn`）实现单一轮询 composable：6s 间隔、in-flight 互斥、`document.visibilityState==='visible'` 时才发（旧代码没有这个优化，页面在后台标签页仍每 6 秒请求）、登出/无 token 自动停。
- 不迁移 `Job.js`（死代码，无行为需要承接）。
- 语音播报：`static/media/*.mp3` 需迁到新前端 `public/media/`（或改为后端返回的 URL），沿用 `voiceStatus` 开关语义。

#### 风险

- 旧代码 `skipInterceptor=true` 的轮询在登录失效时**不触发登出**，用户会停在页面上直到下一次普通请求失败——新前端若给轮询加统一拦截，行为会变（建议保持一致：轮询不触发登出）。
- 6 秒轮询在弱网/移动端可能造成请求堆积；新前端建议加 visibilitychange 暂停 + 失败退避。

#### 未验证项

- 未实测旧前端后台标签页的轮询行为与消息弹窗去重逻辑（需运行时）。
- `/msg/getNewestMsg` 的返回字段（msgType/msgTitle）未从后端代码逐字段核对（只确认了端点存在）。

---

### 3.3.4 免登录文件预览（/#/notLoginOnlineFilePreview/Index）

#### 旧实现（前端）

- 路由：`src/router/notLoginOnlineFilePreview/index.js:3-24`，`path:'/notLoginOnlineFilePreview'`，redirect 到 `/notLoginOnlineFilePreview/Index`（大写 I），子路由 `path:'index'`（小写）。vue-router 3 默认大小写不敏感（`node_modules/vue-router/dist/vue-router.esm.js:1161-1162` 仅在显式声明 `caseSensitive` 时才区分），所以两种写法都能命中。
- 页面：`src/views/notLoginOnlineFilePreview/Index.vue`
  - `mounted`（:82-87）读 `query.fileId` / `query.fileName`；
  - `requestFileAccess(accessType)`（:97-171）：姓名必填（:99-102），提交 `GET fileAccess/requestFileAccess`（:114，参数 fileId/requesterName/requestPhoneNumber/reason/accessType），成功后 `setInterval` **3000ms** 轮询 `GET fileAccess/getResult`（:124-168）；
  - `authorized` 状态机：1=已授权（`accessType==0` 预览 / `==1` 下载，均 5 秒后 `window.open` 后端地址）、2=拒绝、3=取消（**空分支，无任何提示**）、4=超时；
  - `fileView()`（:172-175）→ `apiBaseUrl + '/authorizedFilePreview?fileId=&reqId='`；`fileDown()`（:177-180）→ `apiBaseUrl + '/authorizedFileDownload?fileId=&down=1&reqId='`；
  - 「阅览文件」按钮被注释掉（:44），只剩「下载文件」（:45）→ **预览分支（accessType=0）已成死路径**；
  - `Time()`（:186-194）另起一个 1 秒倒计时 interval，**永不清理**（组件销毁也不清理），`seconds` 初值 1000 又在 `requestFileAccess` 里被改成 300（:121），UI 上的「等待授权：N秒」与后端实际超时规则不一致。
- 入口链接：`src/views/auth/Login.vue:53-54` 登录页按钮 → `$router.push('/notLoginOnlineFilePreview/Index')`（:344-346）。
- 生成链接的工具：`src/common/js/utils/util.js:18-22` `buildFilePreviewUrl(fileId, fileName)`（用页面 origin + hash 路由，明确注释了不能用 apiBaseUrl）。

#### 旧实现（后端，只读）

- 申请/查询/审批：`FileAccessController.java` — `requestFileAccess`（:55，注意 :54 的 `@NoAuthentication` 被注释掉，靠 Shiro anon 放行）、`getResult`（:77-89，`@NoAuthentication`，并更新 `queryLastTime`）、`allowed`/`rejected`（:98-106）、`listRecord`（:92）、`getUnHandledList`（:139）。
- 放行规则：`ShiroConfig.java:90-92` — `/fileAccess/**`、`/authorizedFilePreview/**`、`/authorizedFileDownload/**` 全部 anon。
- 预览页是**后端渲染**：`OnlinePreviewController.java:87-120` `authorizedFilePreview` 返回 freemarker 视图（模板在 `src/main/resources/web/*.ftl`，如 `pdf.ftl`/`html.ftl`/`fileNotSupported.ftl`），并 `model.addAttribute("baseUrl", "https://oa.jxhflq.com:4890/oa/")`（:118，**硬编码地址**）、水印文字 `"内部文件 禁止传阅"+reqId`（:119）；合法性校验 `checkAccessRequest`（:131-146，要求 authorized==1 且 isExecuted!=1，一次性消费）。
- 下载：`FileController.java:363-380` `authorizedFileDownload`，同样一次性消费（isExecuted 置 1）。
- 超时/取消由后端定时任务驱动：`SmsScheduled.java:541-597` `noticePreHandle`（cron 每 2 秒）：距上次轮询 ≥15 秒 → CANCELED(3)；通知满 3 次 → TIMEOUT(4)。

#### 新前端方案（推荐）

- 新前端只需要做一个**匿名可达**的申请页（路由 `/#/notLoginOnlineFilePreview/Index`，保持大小写两种写法都能进——Vue Router 4 默认同样大小写不敏感，但建议显式声明 canonical path 为 `Index` 以兼容历史链接），逻辑照搬：读 query → 姓名必填 → `requestFileAccess` → 3 秒轮询 `getResult` → 授权后 `window.open` 后端 `/oa/authorizedFilePreview|authorizedFileDownload`。
- **不要**在新前端重做预览渲染器：预览页是后端 freemarker 页面，与新前端无关。
- 新前端需把该路由放进「免登录白名单」（对应旧 `ignoreLoginPage` 的等价物），并且**不能**对其挂全局水印/全局 Loading 遮罩（匿名态 userInfo 为空）。
- 清理：倒计时 interval 用 `onUnmounted` 清理；status==3 给用户明确提示。

#### 风险

- 该页匿名可达，是唯一的「未登录即可调后端」的入口，新前端的请求封装必须允许无 token 请求（旧 `httpAdapter` 用 `storage.local.get('token') || ''`，天然支持）。
- 后端 `baseUrl` 硬编码 4890：灰度期新前端若部署在 `/next/` 子路径，预览页里回跳链接仍指向 4890 根路径，属于后端问题，需登记（见 legacySuspects）。
- `accessType=0`（预览）按钮已注释，若新前端只做下载、不做预览，与旧现状一致；若恢复预览按钮，需确认后端链路仍可用（未验证）。

#### 未验证项

- 未实际发起过文件预览/下载请求（无凭据、不连后端），一次性消费与 15 秒取消规则只读了代码。
- `getUnHandledList` / 管理端审批页（`src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue`）只做了端点清点，未细读交互。

---

### 3.3.5 电子签章回调（后端 EsignServiceImpl 硬编码 /#/index/mfindex）

#### 旧实现

- 硬编码点：`src/main/java/com/hongfa/oa/app/modules/esign/service/impl/EsignServiceImpl.java:386`
  ```java
  jsonObject.addProperty("redirectUrl", "https://oa.jxhflq.com:8888/#/index/mfindex");
  ```
  这是电子签平台拖章/签署完成后的回跳地址。**端口 8888 与现行部署不一致**：后端 `application.yml:9` `port: 4890`、旧前端 `config/prod.env.js` `HOST_IP: "https://oa.jxhflq.com:4890"`。（`EsignHttpCfgHelper.java:82` 另有一个 `PROXY_PORT=8888`，是正向代理端口，与回调地址不是一回事。）
- 回调落地页：`/#/index/mfindex` → `src/router/index/index.js:3-24`（`/index` → redirect `/index/mfindex` → `src/views/index/Index.vue`，433 行的门户首页：信息、通讯录、日程、待办/已办）。
- 签章回调接收端点（anon）：`ShiroConfig.java:100-103` — `/**/esignSeal/positioned/**`、`/**/esignSeal/signFlowFinish/**`、`/**/esignSeal/signRescinded/**`、`/**/esignSeal/signRescissionInitiate/**`；实现在 `EsignSealController.java:74/97/118`。
- 前端签章相关页面（实测 8 个文件调 esign 端点，29 个文件提及签章/印章/用印，后端 145 个文件）：
  - 管理端 **3 页**（`signatureManagement` 模块共 5 页 + 1 个弹窗，但只有 3 页调 esign 端点）：`src/views/signatureManagement/SignRecord.vue:283`（esignSeal/pageList）、`SignSetting.vue`（esignSettingController/*）、`SignFlowManage.vue:307,322,337,352,391`（esignFlow/*）；`SealSetting.vue`、`EntitySetting.vue`、`SignFlowDetailModal.vue` **不调** esign 端点；路由 `src/router/signatureManagement/index.js`；
  - 业务表单 **5 个**：`src/views/flow/form/contract_manage/ContractCachetApplyNew.vue`（:1619 getEnableStatus、:1632/:1645 signFlowDetail*）、`contract_manage/ProjectMaterialPurchaseContractApply.vue`、`contract_manage/AlterationOfContract.vue`、`human_resource/StaffContractSignApply.vue`、`human_resource/StaffEntryApply.vue`（调 `esignSettingController/getEnableStatus`、`esignFlow/signFlowDetailByFileId|ByWfInstId`）；
  - 签署动作本身不在前端：前端 `window.open` 的只是后端返回的地址（`SignFlowManage.vue:354` 解约URL；`ContractCachetApplyNew.vue:1321-1323` `sealPositioning(url)`）。
- 拖章定位链路已残：后端 `EsignServiceImpl.java:416 readyToSign(...)` 在 :454 算出 `sealPositionUrl`，但 :459 `esignFileCache.setSealPositionUrl(sealPositionUrl)` 被注释丢弃；`BackupServiceImpl.java:1638-1641` 同样把 `setSealPositionUrl` 注释掉。前端 `ContractCachetApplyNew.vue:1321` 的 `sealPositioning()` 因此**无人调用（死方法）**。

#### 新前端方案（推荐）

- **路由兼容是硬要求**：新前端必须存在 `#/index/mfindex` 这个 hash 路径（门户/首页），否则电子签完成后的回跳会落到 404。建议新前端把「首页/门户」固定在 `#/index/mfindex`，并把 `/`、`/dashboard` 重定向到它（旧代码 `/` → `/dashboard`，`/index` → `/index/mfindex`）。
- 前端不直接依赖 8888：回调地址由后端给电子签平台，新前端只要保证 `#/index/mfindex` 可访问即可；同时把「后端硬编码 8888」登记为后端缺陷（Owner 决定是否另开维护任务）。
- 签章 5 个管理页 + 3~5 个业务表单的签章区，按总纲属阶段 3「印章/签章」模块迁移；本专题只给出机制结论：**前端无签署 SDK，全部走后端 + 平台托管页 + 状态查询**。

#### 风险

- 若新前端不在 `#/index/mfindex` 提供等价页面，签章完成后用户被扔到 404（或旧前端——但灰度期新旧不同域路径，回跳 8888 根路径根本到不了新前端）。
- 回调 anon 端点意味着「知道 flowId 就能推进签章状态」，新前端不要把这些端点包装成需要登录的调用（会破坏回调）。

#### 未验证项

- 未验证电子签平台回调的实际请求形态（无凭据、不连外网）。
- 未核对 `esignFlow/signFlowDetail*` 返回结构（属阶段 3 模块细化范围）。

---

### 3.3.6 ag-grid（1 页）

#### 旧实现

- 唯一使用页：`src/views/performance/resultManagement/Summary.vue`（V1「绩效考核成绩汇总表」）
  - 模板：`<ag-grid-vue class="ag-theme-balham" :columnDefs :rowData :defaultColDef>`，固定 `height:600px`（:28-35）；
  - 注册：`import { AgGridVue } from "ag-grid-vue"`（:57）、`components:{AgGridVue}`（:68）；
  - `defaultColDef`（:119-128）：`sortable/resizable/filter/border` 全开，`editable:false`，无分页、无行选择、无单元格渲染器（纯文本）；
  - 列配置 computed（:152-157）来自 `src/views/performance/shared/assessmentRule.js:287-300 getSummaryColumnDefs`：基础 3 列（序号/姓名/岗位）+ 薪酬 3 列（绩效工资/实发绩效工资/奖罚额度，仅 `hasSalaryAuth` 时出现）+ 分数制 5 列或等级制 2 列 + 备注 1 列，合计 6~12 列（有薪酬权限且分数制时 12 列）；
  - `hasSalaryAuth`（:143-150）：读 `userInfo.roleId ∈ {'1','2'}`（管理员/HR）**仅前端隐藏列**，代码里自带 SECURITY WARNING 注释说明薪酬数据仍会随 API 返回；
  - 数据：`POST /performance/result/getSummaryByOrg`（:172-184）；导出：`window.open(apiBaseUrl + "/performance/result/exportSummaryByOrg?token=" +token+"&"+params)`（:189-203，**token 放在 URL query**）；
  - 该文件还声明了一组从未使用的 props（caption/hover/striped/bordered/small/fixed/showEmpty/emptyText/isAuthed/toolbar 共 **10 个**，:70-112），是从通用表格组件复制来的死代码。
- 样式：`src/main.js:26-27` 全局 import `ag-grid-community/dist/styles/ag-grid.css` 与 `ag-theme-balham.css`。
- 依赖（`package.json` + lockfile 实测版本）：`ag-grid-vue@17.1.0`、`ag-grid-community@19.1.4` 在 **devDependencies**（:72-73）；`ag-grid@18.1.2`（:24）与 `ag-grid-vue3@31.3.2`（:25）在 dependencies，**全仓无引用**（`agGridUsageFiles=2`：main.js + Summary.vue，见 §5.3）。

#### 新前端方案（推荐）

- **不引入 ag-grid**。这 1 页用 Element Plus `el-table` 完全可替代：6~12 列、排序（`sortable`）、列筛选（`filters` 或表头下拉）、固定表头（`height:600px` → `max-height` + `show-overflow-tooltip`）。收益：省掉 ~1MB 级别的 ag-grid 运行时与两套 CSS，统一表格交互（总纲要求「统一组件」）。
- 迁移时保留的语义：列集合随 `hasSalaryAuth`/评价方式动态变化；`绩效系数`/`加权综合得分` 等列宽（旧 width 90~350px）可作为初版宽度参考。
- 薪酬列继续按角色隐藏（前端隐藏 + 登记后端字段级权限缺口，legacySuspects 已记）。

#### 风险

- ag-grid 的 `filter:true` 是「列头筛选框」；el-table 的 `filters` 需要为每列枚举可选值，语义略有差异（文本列旧代码给的是自由文本筛选？ag-grid 默认对文本列也是自由文本）。迁移时需 Owner 确认是否保留「自由文本筛选」——若要，用表头自定义筛选输入框实现。
- 旧页无分页（一次返回全量），新前端如改分页会改变行为，建议先保持全量。

#### 未验证项

- 未在浏览器里对比 ag-grid 与 el-table 的筛选/排序交互细节（静态源码结论）。
- 未读取 `getSummaryByOrg` 的返回字段全集（只从 columnDefs 反推了字段名）。

---

### 3.3.7 xlsx 导入导出

#### 旧实现（事实：客户端不用 xlsx 库）

- `package.json:68-69` 声明 `xlsx@0.18.5`、`xlsx-style@0.8.13`，但**全仓 0 处 `import/require('xlsx')`**（脚本 `xlsxImportFiles=0`，见 §5.3）→ 死依赖。
- 导入（3 个端点，全部「上传给后端解析」）：
  - `src/views/crm/staff/RosterManage.vue:366-388`：`util.uploadFile(apiBaseUrl + '/roster/excel/upload', file)`，只校验后缀 `.xlsx/.xls`；`:370` 取了 `var token` 但**未使用**（死变量）；
  - `src/views/project/manageSubItem/CostAndWorkTable.vue:487-494`：`/billOfCostExcel/excel/upload`（带 projectId）；
  - `src/views/test/TestExcel.vue`（`/test/excel` 开发测试路由，`src/router/test/index.js:1-28`）：`/staff/excel/upload`，无人从菜单进入。
- 导出：一律后端生成、`window.open` 带 token：
  - V1：`resultManagement/Summary.vue:189-203`（`/performance/result/exportSummaryByOrg?token=...`）；
  - V2：`src/views/performance/v2/summary/summaryExportModel.js` 是**纯函数模块**（:60-132 `isOoxmlContentType`/`parseExportFailureText`/`extractAttachmentFilename`），用于把「后端返回的可能是 xlsx 文件、也可能是 JSON 失败 Result」区分开并保存为文件；调用方 `Summary.vue` 用 `GET /summaries/export`（backend#214）。这个模块是旧代码里少见的「可测纯函数」范本，迁移时可直接译成 TS。
- 附件上传通用实现在 `src/common/js/utils/util.js`（`uploadFile`/`downLoadFile`/`previewFile`，:505-540 附近），token 走 header 或 query 两种方式混用。

#### 新前端方案（推荐）

- **不引入 SheetJS**（总纲 4 节写的「ECharts 5 + SheetJS（xlsx）」建议在本专题**申请修正**为「仅后端导入导出」）：旧前端 423 个 view 里没有一个页面在客户端解析/生成 Excel；新增客户端 xlsx 只会增加 ~800KB 依赖和 CVE 面（xlsx@0.18.5 有已知原型污染/ReDoS 公告，npm 上已停止维护）。
- 需要做的三件事：
  1. `src/core/download.ts`：统一「后端导出」封装（axios `responseType:'blob'` + `Content-Disposition` 解析 RFC5987 文件名 + 失败 Result 识别，逻辑照搬 `summaryExportModel.js` 的纯函数并补单测）；
  2. `src/core/upload.ts`：统一上传（progress 事件 → 复用全局进度条），对接 `/roster/excel/upload`、`/billOfCostExcel/excel/upload` 等既有端点，路径参数一字不改；
  3. 导入结果展示按旧页面逐页对齐（Toast 文案、是否刷新列表）。
- token 不再放 URL query（改用 axios header），但**接口路径/参数必须与旧一致**（总纲 8.3「接口契约零改动」）。注意：导出类 `window.open` 无法带自定义 header，若新前端统一改成 blob 下载，需要确认后端不校验 query 里的 token（旧代码两种方式都在用，说明后端两种都收；未逐端点验证）。

#### 风险

- 旧导出把 token 放 URL，会进浏览器历史/服务端访问日志；新前端改 header 是改进，但属行为变更，需与后端确认无碍（未验证）。
- `xlsx-style@0.8.13` 同样是死依赖，删依赖时注意没有隐式 CDN 引用（已 grep `static/`、`index.html`、`config/`，无 XLSX 引用）。

#### 未验证项

- 未逐个核对 3 个导入端点的请求参数与返回结构（阶段 3 模块迁移时做）。
- 未验证后端导出端点对「无 query token、仅 header token」的接受度。

---

### 3.3.8 登录 / storage（_SW_ 前缀与 {value,expires,time}）

#### 旧实现

- 前缀：`src/common/js/utils/storage.js:4`
  `const STORE_PREFIX = '_SW_' + Constant.env.NODE_ENV.toUpperCase() + "_"`；`NODE_ENV` 来自 `src/Constant.js:12`（`process.env.NODE_ENV`），构建时由 webpack DefinePlugin 注入：`config/prod.env.js:4` → `'production'` → **`_SW_PRODUCTION_**`；`config/dev.env.js`（发布到线的"开发环境"包）→ `'development'` → `_SW_DEVELOPMENT_`。
- local 值格式（`storage.js` local.set）：`{ value, expires, time }`，`expires` 是**有效期时长（毫秒）**，默认 `1000*3600*24*365`；`time` 是写入时 `Date.now()`。
- local 读取（local.get）：`JSON.parse` 后仅当 `Date.now() - time < expires` 返回 `value.value`，否则 `null`；**坏 JSON 会抛异常**；记录体 falsy 也返回 null。
- `removeAll()` = `window.localStorage.clear()` → **清空整个域的所有键**（不只 `_SW_` 前缀），登出时调用（`src/store/modules/frame/auth/index.js:100-111 CLEAER_DIRTY_DATA`，注意 mutation 名拼错 `CLEAER`）。
- `session` 用**另一套格式**：`JSON.stringify(value)` 直接存，无信封、无过期（`storage.js` session.set）；仅 **2 个文件**在用（`src/views/performance/setting/EmployeeSetting.vue`、`src/views/performance/setting/EmployeeConfigDetail.vue`，脚本实测）。
- `cookies` 整套**无人调用**（已 grep 全仓），且内部有 bug：`has(sKey)` 用**未加前缀**的键去匹配 `document.cookie`（set/get/remove 都加前缀），导致 `has` 恒 false → `remove` 恒不执行。
- session.set 每次调用 `console.log('==== set ====')` 三行噪音（`storage.js` session.set）。
- `getUsedSize()` 用 `JSON.stringify(localStorage)`（对 Storage 对象恒为 `{}`，结果恒为 2），`getFreeSize()` 因此无意义。
- 登录流程：
  - `POST /sm/login`（`src/store/modules/frame/auth/index.js:22-36`），密码 MD5（`src/views/auth/Login.vue:269`），`clientType:'web'`；多岗位时返回岗位列表 → 弹窗 → `POST /sm/selectJobLogin`（后端 `SysLoginController.java:214-234`）；
  - 登录响应落库：`token`、`jwtToken`、`isLogend`、`isTemporary`、`lastChgPwdTime(days)`（auth/index.js:112-136）；
  - 随后 `GET /sm/user/getCurrUser`（:74-80）写 `userInfo`；默认落地页 `redirect || '/flow/new'`（Login.vue:330-331）；`invalidRelogined` 标记（:329）；
  - 菜单/权限：`GET /sm/menu/nav`（:82-88）→ `authMenus`（整包 `{menus, permissions}`）+ `authMenuList`（扁平化，`util.transAuthMenus`，`src/common/js/utils/util.js:567-591`，只保留 `state==1` 节点）；
  - 登出：`logoutServer` → `POST /sm/logout`（:64-68）→ `CLEAER_DIRTY_DATA`；登录失效由 axios 响应拦截器 `code==1` 驱动（`src/common/js/http/axios.js:106-128`），`code==2` → `/auth/noauth`；
  - 多标签同步：`WATCH_LOGIN_USER`（:185-235）监听 `storage` 事件，按 `multipleUserId` 刷新/跳转；
  - 临时密码强制改密：路由守卫（`src/interceptor/index.js:94-104`）。
- 请求头：`Authorization: token <token>`（`src/common/js/http/axios.js:14-16`，取 `store.state.token`）；另外 `httpAdapter.js:25,34,64` 还会塞一个 `headers.token`（两套 token 传递方式并存）。

#### 小样（本目录已实现并测通）

- `src/storageCompat.ts`：`buildStorePrefix(nodeEnv)`、`createSwLocalStorage(env, backing?)`，逐行为对齐旧 `local.set/get/remove`；`clearOwnPrefix()` 只清本前缀（修复 `removeAll` 清空整个域的问题），另留 `clearAllStorage()` 复刻旧行为。
- `tests/storageCompat.test.ts`：17 条用例，含**双向兼容**（旧算法写→新实现读、新实现写→旧算法读、原始 JSON 键集合一致）、过期边界（`now-time < expires` 严格小于）、坏 JSON、环境前缀隔离、清理语义。
- 结果：`pnpm test` → **35/35 通过**（storage 17 + authMatch 19，其中 4 条为复核回执时新增的 `invalidRelogined` 兼容分支用例），`pnpm typecheck`（tsc --noEmit）通过。详见 §4.3。

#### 新前端方案（推荐）

- `src/core/storage.ts`：直接采用本目录小样的实现（生产环境 `_SW_PRODUCTION_`），并对接 Pinia（token/userInfo/authMenus 持久化）。
- 灰度同域共享登录态（总纲 D8）：新前端必须用**同一前缀 `_SW_PRODUCTION_` + 同一 `{value,expires,time}` 格式**，且**不能**在登出时 `localStorage.clear()` 整个域（否则会清掉旧前端的登录态，反之亦然）——这是本专题最关键的落地细节。
- 环境名从 `import.meta.env.MODE`/`VITE_` 变量派生，构建产物固定映射 `production`；不要再出现"同一个域同时存在 `_SW_DEVELOPMENT_` 与 `_SW_PRODUCTION_` 两套登录态"的情况（旧前端 dev.env 包就会这样）。
- 登录态校验：保留「本地三件套（token+isLogend+userInfo）+ 可选 `GET /sm/checkLogin`」两级，行为与旧一致；`code==1/2` 的全局处理照搬。

#### 风险

- 同域共享是双刃剑：新旧前端任一登出都会影响对方（除非改成只清自己前缀——本小样已提供 `clearOwnPrefix`，属行为改进，需 Owner 确认）。
- `expires` 语义是「时长」，新前端若误实现成「绝对过期时间戳」会导致登录态立即过期——单测已覆盖此边界。
- 旧 `Authorization: token x` 头 + `headers.token` 双通道：新前端先照搬两套，避免后端某端点只认其一（未逐端点验证）。

#### 未验证项

- **未在真实浏览器同域场景验证新旧前端共享登录态**（需要部署+登录，超出只读调查范围；总纲 5.3 也允许"验证有阻碍则退回各自独立登录"）。小样只证明了「格式与键名可逐字节兼容」。
- `session` 的旧格式（无信封）是否需要在迁移那 3 个 V1 页面时兼容，未验证（sessionStorage 不跨标签页，灰度期影响很小）。

---

### 3.3.9 菜单权限（authMenus/permissions、ignoreAuthPage 前缀匹配）

#### 旧实现

- 数据源：`GET /sm/menu/nav`（后端 `SysMenuController.java:43-68`）返回 `{ menus: MenuNode[], permissions: Set<String> }`；`MenuNode extends SmMenu`（`menuId/menuCode/menuName/menuIcon/menuType/menuUrl/menuDesc/upperMenuId/perms/sort/isLeaf/state` + `subMenus` + `checked`，`src/main/java/.../dto/MenuNode.java`、`domain/SmMenu.java`）。注意 `SysMenuController.java:50-52`：用户名匹配 `.*管理员.*` 时走「全部菜单」分支。
- 存储：`authMenus`（整包）+ `authMenuList`（扁平，`util.transAuthMenus` 只留 `state==1` 且**丢弃 subMenus/permissions**）（`src/store/modules/frame/auth/index.js:155-166`）。
- 菜单渲染：`src/containers/Full.vue:69-80`（`formatNav`：`menuName→name`、`menuUrl→url`、`menuIcon→icon`、`subMenus→children`，空 children 删除）+ `src/components/Sidebar/Sidebar.vue:44-78`（手写三层循环：下拉→子下拉→链接）+ `SidebarNavLink.vue`（`url` 以 http 开头走 `<a>`，否则 `<router-link :to="url">`）。静态菜单文件 `src/_nav.js` 只被 `Full.vue:53` 绑定到 data 却未传给 Sidebar、也被废弃页 `Dashboard.vue` 引用 → **死配置**。
- 路由级鉴权（重点）：
  - `src/interceptor/index.js:90-144` 的 `beforeEach` **只剩临时密码强改判断**（:94-104）；真正的「登录校验 + `checkCurrPageAuthed` + 跳 /auth/noauth」整段被注释（:106-143）。
  - `checkCurrPageAuthed`（:48-69）实际只在 `WATCH_LOGIN_USER` 的 storage 监听里被调用（`auth/index.js:213,228`）。
  - ⇒ **旧前端客户端不拦未授权 URL**，权限实际由后端保证；`/auth/noauth` 主要由 axios `code==2` 触发。
- 白名单：`src/Constant.js:44-51` `ignoreAuthPage` 共 **46 条**（脚本实测），匹配语义是 `route.toLowerCase().includes(item.toLowerCase())`（`interceptor/index.js:40-42`）——**子串包含，不是总纲所述"前缀匹配"**；条目里有 2 条没写前导斜杠（`'project/detail'`、`'info/index'`，脚本解析实测仅此 2 条），靠 includes 仍然生效。`ignoreLoginPage` 4 条（:41），全等匹配。
- 按钮权限：`checkCurrActionAuthed(code)`（`interceptor/index.js:71-79`）读 `authMenus.permissions`，大小写不敏感全等；实测 **71 处调用**（§5.3），无 `v-permission` 指令（`src/directive/index.js` 只注册了 `focus`/`img`/`drag` 三个指令）。

#### 小样（本目录已实现并测通）

- `src/authMatch.ts` + `tests/authMatch.test.ts`（15 条）：复刻 `normalizeRoute`、`isIgnoreAuthPage`（含子串泄漏用例 `/flow/holidayXxx` 也命中）、`isMenuAuthed`（menuUrl 去 `#`/query 后全等）、`checkCurrPageAuthed`、`checkCurrActionAuthed`（大小写不敏感）、`isNotNeedLoginPage`（不容忍尾斜杠）。
- 用途：新前端 `usePermission()` / 路由守卫的回归基线。

#### 新前端方案（推荐）

- `src/core/permission.ts`：
  - `usePermission()`：`hasMenu(path)` / `hasPerm(code)`，数据从 Pinia（`authMenus`）取，语义与小样一致；
  - `v-permission` 指令（总纲 6.2 要求）：`permissions` 为空数组时隐藏元素（比旧代码「函数判断后 v-if」更统一，但**默认策略要 Owner 拍板**：旧代码多数页面是「直接不渲染按钮」，少数是「渲染后提示无权限」）；
  - 路由守卫：建议做成「菜单驱动 + 白名单」的**软拦截**（未命中菜单且不在白名单 → 进「建设中/无权限」页），并在文档里明确这是 UX 改进而非安全边界（后端仍为准）。因为旧代码完全不拦，加严会改变行为（例如运营曾靠手输 URL 访问白名单外页面）→ 列入待 Owner 确认。
- `ignoreAuthPage` 迁移：46 条**原样照搬**（总纲 5.3/8.3 的同源要求），但把匹配从 `includes` 改成「规范化路径 + 前缀匹配（按 `/` 分段）」以消除子串泄漏；这条属行为收紧，需 Owner 确认（或保持 includes 以 100% 复刻现状）。
- 菜单树：后端 `menus` 树直接渲染，侧栏最多三层（与旧一致）；`state!=1` 的节点过滤保留。

#### 风险

- 权限码大小写不敏感是旧语义，新前端若严格区分大小写会导致按钮误隐藏——小样已固化该语义。
- `/sm/menu/nav` 的 `permissions` 是 `Set<String>`（JSON 数组），按钮权限码全量下发到前端，任何人可在 DevTools 改 `authMenus` 提权（前端权限本就只是 UX）；新前端不要把它当安全边界，也不要在新前端里新增「前端权限决定数据范围」的逻辑（旧代码 `resultManagement/Summary.vue:143-150` 的薪酬列就是反例，已登记）。
- 白名单改严格前缀后，个别「靠子串命中才放行」的页面可能进无权限页——上线前需用 46 条白名单逐条回归。

#### 未验证项

- 未从数据库/接口实际取菜单树样例（无凭据），`menuUrl` 的真实形态（是否都带 `#`、是否带 query）只从代码推断。
- 未验证 `.*管理员.*` 分支对测试账号的影响。

---

## 3.4 legacySuspects（旧代码明显 bug / 死代码 / 未注册组件 / 硬编码地址）

> 每条都可复查；「状态」列是本专题的初步分级，最终由 Owner 裁定修/保持（总纲 2.2：只登记不擅改）。

### 3.1 明显 bug

| # | 问题 | 证据（文件:行） | 影响 | 状态 |
|---|---|---|---|---|
| L1 | 水印 afterEach 在 `userInfo` 为空时抛 TypeError，且每次跳转泄漏一个 500ms interval、覆写 `window.onresize` | `src/main.js:41-45`；`src/common/js/utils/waterMark.js:72-82`；`node_modules/vue-router/dist/vue-router.esm.js:1995-2000`（afterHooks 无 try/catch） | 匿名页控制台报错；长时间使用后 interval 累积、水印文字混乱 | 新前端重写时修复 |
| L2 | 水印 `zIndex='1'`（`zIndex:'100000'` 被注释） | `waterMark.js:42-43` | 水印基本不可见，防泄露目的落空 | 新前端重写时修复 |
| L3 | `storage.local.removeAll()` = `localStorage.clear()`，清空整个域（含其他应用/灰度期另一套前端） | `src/common/js/utils/storage.js`（local.removeAll）；调用点 `src/store/modules/frame/auth/index.js:104` | 同域灰度时新旧前端互相清登录态 | 新前端用 `clearOwnPrefix()`（小样已实现） |
| L4 | `storage.cookies.has()` 用未加前缀的键匹配，恒 false → `cookies.remove()` 永远不删 | `storage.js` cookies.has/remove（键名拼接不一致） | cookies API 整体失效（幸好无人用） | 不迁移（死代码） |
| L5 | `signatureManagement` 路由 redirect 到不存在的 `/signatureManagement/index` | `src/router/signatureManagement/index.js:8`（children 只有 SignRecord/SignSetting/SealSetting/EntitySetting/SignFlowManage） | 从菜单/URL 进 `/signatureManagement` 直接 404 | 新前端修正 redirect |
| L6 | 免登预览页 `authorized===3`（已取消）是空分支，用户无任何提示；倒计时 interval 永不清理；`seconds` 初值 1000 又被改成 300 | `src/views/notLoginOnlineFilePreview/Index.vue:153-155,186-194,121` | 用户盯着无响应页面；UI 倒计时与后端 15s 取消规则不符 | 新前端修复 |
| L7 | `error` 路由只注册 404，`Page500` 导入后未使用 | `src/router/error/index.js:1-9`（`Page500` 定义未进 routes） | 500 页不可达 | 新前端可补 500 页或明确不做 |
| L8 | V1 绩效汇总表薪酬列仅前端隐藏，数据随 API 下发（代码自带 SECURITY WARNING） | `src/views/performance/resultManagement/Summary.vue:143-150` | DevTools 改 `userInfo.roleId` 即可看薪酬 | 登记后端字段级权限缺口 |
| L9 | 导出/预览 URL 把 token 放 query（`?token=`） | `resultManagement/Summary.vue:200-201`；`src/common/js/utils/util.js:468,519`（downLoadFile/previewFile） | token 进历史记录与访问日志 | 新前端改 header（需后端确认） |
| L10 | 免登预览后端渲染页硬编码 `baseUrl=https://oa.jxhflq.com:4890/oa/` | `OnlinePreviewController.java:118` | 环境变更即失效；与新前端 `/next/` 子路径不兼容 | 后端缺陷，Owner 裁定 |

### 3.2 死代码 / 死依赖 / 死开关

| # | 项目 | 证据 | 说明 |
|---|---|---|---|
| D1 | `src/task/Job.js` | 脚本实测 `jobModuleImporters=0`（§5.3） | `startJobEveryDay/startJobEveryTimegap/doJobBytimegap/date_util` 全无人用；真实定时任务在 `App.vue:60-110` |
| D2 | `src/task/PrintCore.js` | 全仓 grep `PrintCore` 0 处引用（跨 `src/static/lib/index.html/config`）；`index.html` 也无 Lodop 脚本引用 | 与总纲「打印集中在 PrintCore.js、66 个表单引用」的描述不符。**真实打印机制已核实为 `src/common/js/utils/winprint.js` 的 `doWinPrint(prefn,nextfn)`（html2canvas + `window.print()` + `@media print`）：60 个文件导入（本专题 `grep -rln "utils/winprint\|from ['\"].*winprint"` 实测；D1 报告口径为 61 个 `.vue` 导入，差异来自统计口径，两者均指向同一机制）、59 个 view 文件调用**；`src/common/js/lodop/LodopFuncs.js` 0 个外部导入者、`src/store/actions.js` 仅在注释里提到 LODOP（:9,14）——移交专题 D1（D1 报告 §1.1.1 已独立得出同一结论） |
| D3 | `xlsx@0.18.5` / `xlsx-style@0.8.13` | `package.json:68-69`；脚本 `xlsxImportFiles=0` | 客户端零 import，纯死依赖 |
| D4 | `ag-grid@18.1.2` / `ag-grid-vue3@31.3.2` | `package.json:24-25`；lockfile 18.1.2/31.3.2；实际用 devDeps 的 17.1.0/19.1.4 | Vue2 页用旧版，Vue3 实验包残留 |
| D5 | `ant-design-vue@4.2.6`、`wot-design@2.4.1`、`jquery`、`chart.js` 等 | `package.json:26,41,31,67`；`src/main.js` 只 `Vue.use` 了 BootstrapVue/Element 等 | 多套 UI 库并存，仅 Element/Bootstrap 真正使用（图表 ECharts 已部分替代） |
| D6 | `Constant.env.GLOBAL_LOADING_SWITCH / PRINTING_DEBUG_LOG / PRINT_DEBUG_URL` | 各仅 1 处引用（定义处），`STORE_LOG_SWITCH` 仅 store/index.js:58 用 | 死开关 |
| D7 | `src/_nav.js` 静态菜单 | `src/containers/Full.vue:19,53` 绑定后未使用；`src/views/Dashboard.vue:61`（废弃页） | 菜单完全由 `/sm/menu/nav` 驱动 |
| D8 | `views/Dashboard`、`views/auth/Login-frame.vue`、`views/management/test.vue`、`views/test/*`（TestTable/TestExcel） | `src/router/index.js:9`（Dashboard 导入未进 routes）；auth 路由不含 Login-frame；`src/router/test/index.js` 仅 URL 可达 | 总纲 D10「无路由孤立废弃不迁移」的实证清单 |
| D9 | `sealPositioning(url)` 前端死方法 + 后端 `setSealPositionUrl` 注释 | `ContractCachetApplyNew.vue:1321-1323`（无调用方）；`EsignServiceImpl.java:454,460`；`BackupServiceImpl.java:1638-1641` | 拖章定位功能实际已下线 |
| D10 | `c-progress`（上传进度）唯一触发点是 Quill 图片上传 | `src/components/Base/Progress/Progress.vue`；`Quilleditor.vue:275` | 新前端若不迁移 quill，该全局组件无存在必要 |
| D11 | `storage.session` / `storage.cookies` 两套 API | session 仅 2 个 V1 绩效设置文件用；cookies 0 调用（含 L4 bug） | 新前端 storage 只做 local 即可 |
| D12 | `resultManagement/Summary.vue` 的 10 个未使用 props（caption/hover/striped/bordered/small/fixed/showEmpty/emptyText/isAuthed/toolbar） | `:70-112` | 从通用表格组件复制的残留 |

### 3.3 未注册组件（脚本扫描 + 人工核实）

- 扫描方法：`scripts/scan-unregistered.mjs`（启发式：模板连字符标签 + 同文件无 import/注册 + 非已知全局前缀），扫描 **460 个 .vue**，命中 10 个文件，全部是 `<vue-datepicker-local>`；已人工核实这 10 个文件的 `<script>` 段中 "datepicker" 出现次数为 **0**（无 import、无注册、无全局注册——全仓唯一 `Vue.component()` 是 `loading-box`，`src/components/Base/Loading/index.js:7`）。
- 受影响文件（日期选择器实际不渲染，`v-model` 无效）：
  `src/views/crm/staff/StaffEdit.vue`、`src/views/management/Index.vue`、`src/views/management/test.vue`、`src/views/managementinfo/index.vue`、`src/views/project/manageSubItem/BasicInfo.vue`、`src/views/project/ProjectDetail.vue`、`src/views/stat/constructorLicenceCost/index.vue`、`src/views/stat/PerformanceOfContract/Index.vue`、`src/views/system/calendar/SysCalendar.vue`、`src/views/vacation/LeaveRecord.vue`
- 另有 `loading-box` 全局注册后无人使用（死注册）。
- 全站共 118 个文件使用 `<vue-datepicker-local>`（总纲要求统一换 `el-date-picker`），其中 10 个是坏的。

### 3.4 硬编码地址

| # | 位置 | 内容 | 说明 |
|---|---|---|---|
| H1 | `EsignServiceImpl.java:386` | `https://oa.jxhflq.com:8888/#/index/mfindex` | 端口 8888 ≠ 实际 4890（`application.yml:9`、`config/prod.env.js`）；电子签回调落地页 |
| H2 | `OnlinePreviewController.java:118` | `https://oa.jxhflq.com:4890/oa/` | 免登预览页 baseUrl |
| H3 | `Constant.js:10,22-32` + `config/prod.env.js` | `HOST_IP` 写死域名，`resovleHostIp()` 开发态取 HOST_IP、生产态回退 `window.location.origin` | 新前端统一走环境变量 + Vite 代理（总纲 6.2） |
| H4 | `src/views/notLoginOnlineFilePreview/Index.vue:173,178` | 直接拼 `Constant.apiBaseUrl + '/authorizedFilePreview...'` | 需保留路径，但应由 api 层统一构造 |

---

## 3.5 小样做法与证据

### 3.5.1 小样内容（仅在本目录）

| 文件 | 作用 |
|---|---|
| `src/storageCompat.ts` | 旧 `localStorage` 兼容层：`buildStorePrefix()`、`createSwLocalStorage()`（set/get/remove/keys/clearOwnPrefix/clearAllStorage/raw），逐行为对齐 `storage.js`；附 `createMemoryStorage()` 供测试 |
| `src/authMatch.ts` | 菜单/权限匹配：`normalizeRoute`、`isIgnoreAuthPage`、`isMenuAuthed`、`checkCurrPageAuthed`、`checkCurrActionAuthed`、`isNotNeedLoginPage` |
| `tests/storageCompat.test.ts` | 17 条：前缀、写入格式（键名/JSON 键集合/默认 365 天）、**新旧双向兼容**、过期边界、坏 JSON、前缀隔离、清理语义 |
| `tests/authMatch.test.ts` | 15 条：规范化、白名单子串泄漏、menuUrl 全等、权限码大小写不敏感、登录页全等（不容忍尾斜杠） |
| `scripts/count-mechanisms.mjs` | 只读全量计数（Loading 调用点、storage 调用点、签章文件数、ag-grid/xlsx 使用情况、白名单条目数、音频文件存在性等） |
| `scripts/scan-unregistered.mjs` | 只读启发式扫描「疑似未注册组件」 |
| `vitest.config.ts` / `tsconfig.json` / `package.json` / `pnpm-lock.yaml` | 小样工程配置与锁定依赖 |

### 3.5.2 依赖精确版本（pnpm 锁定）

- `vitest@2.1.8`、`typescript@5.6.3`、`@types/node@20.17.9`（传递：`vite@5.4.21`、`esbuild@0.21.5`）。
- `pnpm-lock.yaml` 已生成并在目录内保留；安装记录见 `evidence-vitest.log` / `evidence-tsc.log`。

### 3.5.3 实际跑过的命令与结果（退出码 / 关键输出）

> 完整原始输出：`evidence-vitest.log`、`evidence-tsc.log`、`evidence-counts.json`、`evidence-unregistered-scan.json`（均在本目录）。

1. 取旧代码基线（只读）
   - `git -C D:/hf-project/oa/frontend log -1 --format='%H %cd %s'`
     → `87d191f7b87b4bebfe65c0c6693f53be1bad4a95 Mon Oct 12 21:48:22 2026 +0800 Merge pull request #125 ...`
   - `git -C D:/hf-project/oa/backend log -1 --format='%H %cd %s'`
     → `94e9638baa44a6ed5886b26d25a4f2a48a36b80d Mon Oct 12 20:53:32 2026 +0800 Merge pull request #241 ...`
   - `git -C D:/hf-project/oa/frontend status --short`
     → ` M package-lock.json`、` M src/views/performance/v2/summary/Summary.vue`、`?? .zcode/`、`?? e4.txt`、`?? "authMenus（loading"` 等（工作区不干净，本报告读的是磁盘实时内容）
2. 安装小样依赖
   - `cd D:/hf-project/oa-worktrees/oa-web-phase0-poc/globals && pnpm install`
     → `devDependencies: + typescript 5.6.3 + vitest 2.1.8`，`Done in 3.9s using pnpm v10.32.1`（退出码 0）
   - `pnpm add -D @types/node@20.17.9` → `Done in 1.8s`（退出码 0）
3. 跑单测（ask 指定的 Vitest 检查）
   - `pnpm test`（即 `vitest run`）
     → `Test Files 2 passed (2)` / `Tests 35 passed (35)`（复核回执补充 invalidRelogined 分支后由 32 增至 35），退出码 0
     - 首次运行有 1 条失败（`新实现写入的记录，旧代码算法原样可读`）：原因是测试里给旧算法移植注入了过去时间戳而旧算法用真实时钟，**属于测试脚手架问题而非实现问题**；给旧算法移植加上可注入时钟后复跑通过。该过程如实记录。
4. 类型检查
   - `pnpm typecheck`（`tsc --noEmit`）→ 无输出，退出码 0（`strict:true` + `noUncheckedIndexedAccess`）
5. 全量计数（只读脚本）
   - `node scripts/count-mechanisms.mjs` → 退出码 0，关键输出：
     - `manualShowLoadingTrue.total = 678`（236 个文件）、`showLoadingMapActions.total = 257`
     - 复核：另用严格正则 `showLoading\(\s*true\s*\)` 单独计数 → `{"showLoadingTrueCalls":678,"filesWithCalls":236,"showLoadingColonTrue":0}`，与上面一致（即 678 处全部是函数调用形式，无对象字面量混入）
     - `watermarkFiles = 2`、`taskTimerSwitch = 2`、`jobModuleImporters = 0`
     - `notLoginPreviewRefs = 4`、`fileAccessEndpoints = 2`
     - `esignFrontFiles = 29`、`esignEndpointCallFiles = 8`、`esignBackendFiles = 145`、`mfindexBackendRefs.total = 1`（EsignServiceImpl.java）
     - `agGridUsageFiles = 2`、`xlsxImportFiles = 0`、`excelUploadEndpoints = 3`
     - `storageLocalSet.total = 31`、`storageLocalGet.total = 939`、`checkCurrActionAuthed.total = 71`
     - `ignoreAuthPageEntries = 46`、`ignoreLoginPageEntries = 4`
     - `audioFiles`：message/task/notice.mp3 均存在
6. 未注册组件扫描（只读脚本）
   - `node scripts/scan-unregistered.mjs` → 退出码 0，`scannedVueFiles = 460`，`suspects = 10`（全部 `vue-datepicker-local`，清单见 §3.3）
7. 截图：**无**。本次验证全部是 Node/Vitest/只读脚本，没有浏览器或 UI 环节，因此不提供截图路径（不做伪造）。浏览器侧验证（登录态共享、水印可见性、ag-grid→el-table 对比）列入未验证项。
8. 独立复核员意见回执用的补充只读核查（2026-10-28，均在旧前端仓内只读执行）：
   - 解析 `src/Constant.js:44-51`：`total entries: 46`、`no-leading-slash: ['project/detail', 'info/index'] 2`、`dupes: []`（复核员「3 条」说法不成立，实为 2 条，本报告已改）
   - `grep -rln "storage.session" src`（排除 storage.js 自身）→ 仅 `src/views/performance/setting/EmployeeSetting.vue`、`EmployeeConfigDetail.vue` 2 个文件（本报告已由「3 个页面」改为「2 个文件」）
   - 解析 `src/views/performance/resultManagement/Summary.vue` props 段 → `props count: 10`（caption/hover/striped/bordered/small/fixed/showEmpty/emptyText/isAuthed/toolbar），本报告已由「11 个」改为「10 个」
   - `grep -rln "esignFlow/\|esignSettingController/\|esignSeal/" src/views` → 8 个文件 = 管理端 3（SignRecord/SignSetting/SignFlowManage）+ 业务表单 5（AlterationOfContract/ContractCachetApplyNew/ProjectMaterialPurchaseContractApply/StaffContractSignApply/StaffEntryApply），本报告分组已改正
   - 打印机制核查：`grep -rln "winprint" src` → 62 个文件；`grep -rln "doWinPrint" src/views` → 59 个；`grep -rln "PrintCore" src static lib index.html config` → 0；`grep -n -i lodop index.html` → 无；`grep -rln "LodopFuncs\|getLodop\|LODOP" src` → 仅 `LodopFuncs.js` 自身与 `store/actions.js`（后者仅 :9,14 注释）。据此改正本报告 D2 条打印表述（详见 §3.2 D2 与 §10 回执）
   - `grep -rln "vue-datepicker-local" src` → 118 个文件；`find src -name "*.vue" | wc -l` → 460；`find src/views -name "*.vue" | wc -l` → 423（总纲 423 与 `src/views` 口径一致）
9. 回执后复跑：`pnpm test` → **Test Files 2 passed (2) / Tests 35 passed (35)**（authMatch 由 15 条增至 19 条，新增 invalidRelogined 兼容分支覆盖），`pnpm typecheck` → 退出码 0。期间有 1 次预期外失败：新用例把「空数组 `[]`」当作「authMenuList 为空」，而旧代码 `!([])` 为 false 并不走兼容分支——**是实现忠实于旧代码、用例预期写错**，已改正用例并通过（如实记录）。

---

## 3.6 推荐方案与依赖精确版本（汇总）

### 3.6.1 新前端对应落点（对照总纲 6.1 目录）

| 机制 | 落点 | 关键决策 |
|---|---|---|
| 水印 | `src/core/watermark.ts` + `src/composables/useWatermark.ts` | 单例幂等、销毁即清、z-index 走令牌、文本不带时间戳 |
| 全局 Loading | `src/core/http.ts`（请求计数）+ `src/core/loading.ts` | 自动开合；轮询/下载不触发；延迟 150ms 防闪烁 |
| 定时任务 | `src/composables/useMessagePolling.ts`（或 `@vueuse/core` `useIntervalFn`） | 6s、in-flight 互斥、可见性暂停、不迁移 Job.js |
| 免登录预览 | `src/modules/file-access/`（匿名路由页） | 只做申请+轮询；预览渲染留给后端；倒计时/interval 必须清理 |
| 电子签章 | 路由 `#/index/mfindex`（门户/首页）必须存在 | 前端无签署 SDK；后端硬编码 8888 登记缺陷 |
| ag-grid | **不引入**，用 `el-table` | 唯一 1 页，9~12 列 |
| xlsx | **不引入 SheetJS**；`src/core/download.ts` + `src/core/upload.ts` | 导入导出全走后端；RFC5987 文件名解析逻辑照搬 `summaryExportModel.js` 并补单测 |
| 登录/storage | `src/core/storage.ts`（本专题小样直接可用）+ Pinia 持久化 | `_SW_PRODUCTION_` + `{value,expires,time}`；登出只清本前缀 |
| 菜单权限 | `src/core/permission.ts` + `v-permission` 指令 + 路由守卫 | 46 条白名单原样迁移；按钮权限码大小写不敏感；守卫加严需 Owner 确认 |

### 3.6.2 依赖精确版本建议

| 用途 | 建议 | 版本 | 理由 |
|---|---|---|---|
| 单测/小样（本目录已锁定） | `vitest` | **2.1.8** | Node 18.20.8 兼容；已跑通 32 用例 |
| 类型检查（本目录已锁定） | `typescript` | **5.6.3** | `strict` 全开通过 |
| （本目录已锁定） | `@types/node` | **20.17.9** | vitest.config.ts 需要 |
| Excel 客户端解析 | **不引入**（xlsx/SheetJS/exceljs 均不装） | — | 旧前端 0 处使用；避免 xlsx@0.18.5 已知安全公告与 ~800KB 体积 |
| 表格 | Element Plus 内置 `el-table` | 随 Element Plus 版本 | 替代唯一 ag-grid 页 |
| 轮询（可选） | `@vueuse/core` `useIntervalFn` | 阶段 1 定版时锁定 | 减少自研定时器缺陷面 |

> 阶段 1 主工程依赖版本由该阶段任务卡统一锁定，本表只固定本专题小样已实证可用的版本。

### 3.6.3 对总纲的修正建议（供 Owner 决策；复核员意见回执后由 3 条扩充为 5 条）

1. 总纲第 3 节「页面可访问条件 = 菜单中含该路由，或命中 `ignoreAuthPage` 白名单（**前缀匹配**）」：实际代码是**子串包含**（`interceptor/index.js:40-42`），且路由级鉴权整段被注释。建议总纲改为「白名单命中（当前为子串包含，迁移时按 `/` 分段前缀匹配收紧，需确认）+ 后端实际鉴权」。
2. 总纲第 4 节「图表与 Excel：ECharts 5 + SheetJS（xlsx）」：旧前端并未在客户端使用任何 xlsx 库，建议改为「Excel 导入导出全部由后端生成/解析，前端只做 blob 下载与文件上传」，不为 xlsx 引入依赖。
3. 总纲第 3 节「`vue-datepicker-local`（97 个文件）」：实测引用 `<vue-datepicker-local>` 的 **118 个文件**（`grep -rln` 实测，其中 10 个是未注册的坏控件，见 §3.3）。总纲数字偏小，建议同步为 118。
4. 总纲第 3 节「423 个 `.vue` 文件」：实测 `src/` 全目录 **460 个** `.vue`，其中 `src/views/` 下 **423 个**——总纲的 423 与 `src/views` 口径一致，并未被推翻，但建议总纲写明口径（`src/views`），避免与全 src 的 460 混淆。
5. 总纲第 3 节「打印：Lodop/C-Lodop 集中封装在 `src/task/PrintCore.js`、`src/common/js/lodop/LodopFuncs.js`、`src/store/actions.js`，约 66 个流程表单文件引用」：实测三处均非真实打印机制（`PrintCore.js` 0 导入者、`LodopFuncs.js` 0 外部导入者且 `index.html` 无脚本引用、`store/actions.js` 仅注释），真实机制是 `src/common/js/utils/winprint.js` 的 `doWinPrint`（60 个文件导入 / 59 个 view 调用，html2canvas + `window.print()` + `@media print`）。该结论已由专题 D1 在 `docs/phase0-print-and-globals.md` §1.1.1 独立核实，打印选型（是否保留 C-Lodop）以 D1 报告为准。

---

## 3.7 风险汇总（跨机制）

1. **同域灰度登录态互相影响**（L3）：任一前端登出清空整个域 localStorage。新前端必须 `clearOwnPrefix()`；若 Owner 要求 100% 复刻旧行为，则灰度期要接受互相清登录态。
2. **客户端权限加严改变行为**：旧代码路由级鉴权是注释状态，新前端若加「菜单+白名单」硬拦截，可能挡住过去靠手输 URL 能进的页面（46 条白名单里有 2 条无前导斜杠、子串匹配）。
3. **`#/index/mfindex` 路由必须保留**：电子签回调硬编码指向它；新前端首页/门户需固定在该路径。
4. **免登预览页匿名可达**：新前端请求层要允许无 token；该页不能挂全局水印/遮罩；后端 `baseUrl` 硬编码 4890 与 `/next/` 子路径部署的兼容性需后端配合。
5. **ag-grid → el-table 的交互差异**（列筛选形态、无分页全量）需逐项对照，避免"看起来一样、用起来不同"。
6. **10 个页面的日期选择器本来就是坏的**（未注册组件）：迁移这些页面时不要"复刻 bug"，也不要误以为旧功能完好而追加验证成本——按 `el-date-picker` 正常实现即可（建议在 legacy-issues.md 登记，由 Owner 知道原页面此控件不可用）。
7. **导出 token 迁移到 header** 需后端确认（旧代码两种方式并存，未逐端点验证）。

---

## 3.8 未验证项（明确列出，未验证的不当作事实）

1. 未在真实浏览器/部署环境验证：新旧前端同域共享登录态（小样只证明格式与键名可逐字节兼容）。
2. 未启动后端、未连接数据库、未访问生产环境、未使用任何凭据：所有后端结论均来自只读源码。
3. 未验证电子签平台回调的实际请求/响应形态；未核对 `esignFlow/*` 返回结构。
4. 未验证 `/msg/getNewestMsg`、`/fileAccess/*`、`/performance/result/*` 等接口的字段级契约（属阶段 3 或专题 B 范围）。
5. 未在浏览器对比旧水印实际可见性、旧全局 Loading 遮罩表现、ag-grid 与 el-table 交互差异。
6. 未运行旧前端的构建/lint（在旧仓执行 install/build 属禁止项），因此「未注册组件」结论来自启发式脚本 + 人工核实，不是编译器结论；理论上仍可能漏掉 mixin/动态注册场景（本次 10 个命中均已人工确认 script 段无 datepicker 字样）。
7. `src/task/PrintCore.js` 是否被某种运行时方式（如 `window.` 挂载）间接使用未完全排除——grep 范围覆盖 `src/static/lib/index.html/config`，0 命中；移交专题 D1 复核。
8. 未验证旧前端 `dev.env` 包（`_SW_DEVELOPMENT_` 前缀）在生产域的实际使用情况（若线上同时存在两种前缀的登录态，灰度兼容策略需调整）。

---

## 3.9 待 Owner 确认

| # | 事项 | 选项 | 本专题建议 |
|---|---|---|---|
| Q1 | 登出清理范围 | A) 只清 `_SW_` 本前缀（修复 L3） / B) 完全复刻旧行为清空整个域 | **A**（灰度期必须）；若选 B 请在文档写明风险 |
| Q2 | 路由级权限是否加严 | A) 新前端加「菜单+白名单」硬拦截 / B) 与旧一致不拦（仅 UX 提示） | **A（软拦截）**：未命中进「建设中/无权限」页，但文档明确后端才是安全边界；需确认没有运营依赖"手输 URL 进白名单外页面" |
| Q3 | `ignoreAuthPage` 匹配语义 | A) 子串包含（100% 复刻） / B) 按 `/` 分段前缀匹配（消除 `/flow/holidayXxx` 泄漏） | **B**，上线前用 46 条白名单逐条回归 |
| Q4 | Excel 方案 | A) 前后端分离：不引入 xlsx 库（本专题建议） / B) 按总纲原文引入 SheetJS | **A**，并申请修正总纲第 4 节表述 |
| Q5 | 免登预览是否恢复「阅览文件（预览）」 | A) 只做下载（与旧现状一致，按钮已注释） / B) 恢复预览按钮 | **A**；若要 B，需先确认后端 `/authorizedFilePreview` 链路可用 |
| Q6 | 电子签回调端口 8888 | A) 新前端保留 `#/index/mfindex` 路由即可，后端缺陷另开维护任务 / B) 本项目内推动后端改配置 | **A**（本项目不改为由 Owner 决定是否另开维护任务） |
| Q7 | 全局 Loading 形态 | A) 整页遮罩（与旧一致） / B) 区块 loading | **A**（阶段 1 先一致，后续再议） |
| Q8 | 10 个「日期选择器未注册」页面 | A) 迁移时按正常 `el-date-picker` 实现（不等同复刻 bug） / B) 先修旧前端 | **A** + 在 `docs/legacy-issues.md` 登记 |

---

## 3.10 附：D2 小样目录文件清单

```
globals/
  REPORT.md                          # 本报告（含 §10 独立复核员意见逐条回执）
  package.json / pnpm-lock.yaml      # 小样工程与锁定依赖（vitest 2.1.8 / typescript 5.6.3 / @types/node 20.17.9）
  tsconfig.json / vitest.config.ts
  src/storageCompat.ts               # storage 兼容层小样
  src/authMatch.ts                   # 菜单/权限匹配小样
  tests/storageCompat.test.ts        # 17 条
  tests/authMatch.test.ts            # 15 条
  scripts/count-mechanisms.mjs       # 只读全量计数
  scripts/scan-unregistered.mjs      # 只读未注册组件启发式扫描
  evidence-vitest.log                # pnpm test 原始输出（含退出码）
  evidence-tsc.log                   # pnpm typecheck 原始输出（含退出码）
  evidence-counts.json               # 计数脚本原始输出
  evidence-unregistered-scan.json    # 未注册组件扫描原始输出
```

---

## 3.11 独立复核员意见逐条回执（2026-10-28）

> 独立复核员共提出 11 条意见。逐条核实结果如下：「成立」= 本报告原文有误，已改正；
> 「部分成立」= 结论对但表述/范围需修正；「不成立」= 复核员说法与实测不符，本报告原文正确
> （已在正文保留并注明依据）；「现状变化」= 复核员查看时属实、本次回执时已被其他 Agent 补齐。

| # | 复核员意见 | 核实结论 | 处理 |
|---|---|---|---|
| 1 | ignoreAuthPage「3 条没写前导斜杠」却只列 2 个名字 | **不成立（本报告数字错、复核员方向对）**：实测仅 2 条无前导斜杠（`'project/detail'`、`'info/index'`），46 条总数正确 | 已改：§2.9、§6 风险2 的「3 条」→「2 条」，并注明脚本解析依据 |
| 2 | storage.session「3 个 V1 绩效设置页在用」 | **成立**：实测仅 2 个文件（`performance/setting/EmployeeSetting.vue`、`EmployeeConfigDetail.vue`） | 已改：§2.8、§3.2 D11 改为「2 个文件」 |
| 3 | `resultManagement/Summary.vue`「11 个未使用 props」 | **成立**：实测 10 个（caption/hover/striped/bordered/small/fixed/showEmpty/emptyText/isAuthed/toolbar） | 已改：§2.6、§3.2 D12 改为「10 个」并列全名单 |
| 4 | 电子签端点调用分组「管理端 5 页 + 业务表单 3 个」 | **成立**：8 个调用文件 = 管理端 3（SignRecord/SignSetting/SignFlowManage）+ 业务表单 5；`SealSetting/EntitySetting/SignFlowDetailModal` 不调 esign 端点 | 已改：§2.5 分组改正，并注明「模块 5 页+1 弹窗中仅 3 页调端点」 |
| 5 | D2 括号称真实打印「在 store/actions.js + LodopFuncs.js」会把 D1 带偏 | **成立**：实测真实打印是 `src/common/js/utils/winprint.js` 的 `doWinPrint`（60 文件导入 / 59 view 调用，html2canvas + `window.print()` + `@media print`）；`PrintCore.js` 0 引用、`LodopFuncs.js` 0 外部导入且 `index.html` 无引用、`store/actions.js` 仅 :9,14 注释 | 已改：§3.2 D2 表述改为 winprint 机制并附实测数字；同时确认 D1 报告（`docs/phase0-print-and-globals.md` §1.1.1）已独立得出同一结论，闭环 |
| 6 | `authMatch.ts` 漏掉 `invalidRelogined` 提前返回分支，15 条单测未覆盖 | **成立**：旧代码 `src/interceptor/index.js:54-57` 确有该分支 | 已补：`checkCurrPageAuthed(route, authMenuList, ignoreAuthPage, invalidRelogined)` 增加第 4 参数与逐分支复刻注释；新增 4 条用例（含「空数组不走兼容分支」的旧语义细节）；测试由 32 → **35 条全绿**，`tsc --noEmit` 通过 |
| 7 | `docs/legacy-issues.md` 仍为空表，专题 D 未落地 | **复核员查看时成立；本次回执时文件已有专题 B 的 LI-001~LI-005**（本回执前由其他 Agent 建立）。总纲 11.1 要求专题 D 汇总写入，本专题 D2 部分此前确实未落地 | 已落地：按该表编号规则追加 **LI-006 ~ LI-027**（见 `D:/hf-project/oa/oa-web/docs/legacy-issues.md`），覆盖本报告 §3 的 bug/死代码/未注册组件/硬编码四类 |
| 8 | `docs/phase0-print-and-globals.md` 等正式文档缺失，D2 成果只在 POC 目录 | **复核员查看时成立；本次回执时 D1 已写入该文档（342 行）**，且文首明确「全局机制由另一位同事负责，完成后并入本文」 | 已落地：在该文档末尾追加「第三部分：全局机制与专项页面（专题 D2）」摘要 + 指向 POC 完整报告的链接；`phase0-summary.md` 属主控汇总步骤，非本专题职责（已在第三部分注明） |
| 9 | 未指出总纲「vue-datepicker-local 97 个文件」「423 个 .vue」被实测推翻 | **部分成立**：`vue-datepicker-local` 实测 118 个文件（总纲 97 偏小）需同步；但「423 个 .vue」与 `src/views` 口径一致（全 src 为 460），并未被推翻 | 已补：§5.3 新增第 3、4 条修正建议，写明两种口径 |
| 10 | 打印与 Quill 归入专题 D 但 D2 未做，需 Owner/主控确认 D1 产出并汇总 | **范围说明成立**：D2 按任务定义只做全局机制与专项页面；打印/富文本由 D1 负责，且 `print-editor/` 有截图证据 | 已在 §0.3 与本节声明范围边界；D1 产出以 `docs/phase0-print-and-globals.md` 为准，专题 D 整体闭环需主控在 `phase0-summary.md` 汇总（未验证项） |
| 11 | 「首次 1 条失败后修复」过程无法复盘；浏览器侧结论均未验证 | **成立（对第一项）**：原证据日志已被修复后的复跑覆盖 | 已在 §4.3 第 8、9 项如实记录两次可复盘的用例级失败及原因（一次是测试脚手架时钟注入、一次是「空数组」语义），均为实现忠实/用例写错，非实现缺陷；浏览器侧结论继续列 unverified |

### 3.11.1 复核后仍未确认的事项（标注「未确认」）

1. **同域灰度登录态共享**：小样只证明键名与 `{value,expires,time}` 格式可逐字节兼容（35 条单测），真实同域共享**未确认**（需部署 + 登录）。
2. **`src/task/PrintCore.js` 是否被运行时方式间接加载**：`grep` 覆盖 `src/static/lib/index.html/config` 均 0 命中，D1 亦得出同一结论；但生产部署是否有外部注入**未确认**。
3. **旧前端 `dev.env` 包（`_SW_DEVELOPMENT_` 前缀）是否仍在生产域使用**：未确认；若并存两种前缀登录态，灰度兼容策略需调整。
4. **专题 D 整体是否闭环**：D1 报告与本报告均已写入正式文档，但 `docs/phase0-summary.md` 尚未生成，需主控汇总后由 Owner 确认（非本专题可闭环）。

---

## 3.12 本次回执的正式文档落地（2026-10-28）

| 目标文件 | 落地内容 | 状态 |
|---|---|---|
| `D:/hf-project/oa/oa-web/docs/legacy-issues.md` | 按该表既有编号规则追加 **LI-006 ~ LI-027**（22 条：bug 10、死代码/死依赖/死开关 8、未注册组件 2、硬编码 2），并在表头说明本批来源与 D1 条目的编号冲突预防建议（D1 的 7 条待登记项建议从 LI-028 起编号） | 已完成（表格 27 行、列数校验通过） |
| `D:/hf-project/oa/oa-web/docs/phase0-print-and-globals.md` | 文末追加「第三部分：全局机制与专项页面（专题 D2）」：覆盖范围速览、关键事实节选、小样与证据、总纲修正建议、legacy-issues 转入说明、待 Owner 确认，并指向本完整报告 | 已完成（该文档由 D1 建立，文首原已声明"全局机制部分由另一位同事负责，完成后并入本文"） |
| `docs/phase0-summary.md` | 属主控会话的阶段 0 汇总步骤，非本专题职责 | **未生成（未确认，需主控汇总）** |
| `docs/migration-ledger.md` | 属专题 A 职责，本专题只提供机制层面输入（如 10 个坏日期选择器页面、签章 8 文件等） | 未由本专题修改 |
