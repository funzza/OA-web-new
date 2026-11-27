# OA UI 升级：已确认视觉基准

确认日期：2026-10-13。Owner 原话：“好，这样就行了。就用你这版。”

采用 Controller 静态样板的当前版本，包含最终公路背景、阅读字号修订及手机演示。此记录确认设计选择，产品落地按后续分批 TASK 推进。

## 基准来源

- [完整静态样板](prototypes/controller-prototype/index.html)、[共用样式](prototypes/controller-prototype/styles.css)、[演示交互](prototypes/controller-prototype/script.js)。
- [电脑首页](prototypes/controller-prototype/screenshots/home-desktop-1440x900.jpg)、[电脑请假表单](prototypes/controller-prototype/screenshots/form-desktop-1440x900.jpg)、[手机请假表单](prototypes/controller-prototype/screenshots/form-mobile-390x844.jpg)、[手机演示窗口](prototypes/controller-prototype/screenshots/phone-demo-desktop.jpg)。
- 首页工程图片为 Owner 最新提供的 [公路原图](prototypes/controller-prototype/assets/owner-road.jpg)。此前桥梁图片保留作历史对照。
- 验证与样板边界见 [README](prototypes/controller-prototype/README.md)。

## 已确认的设计标准

| 项目 | 采用标准 |
|---|---|
| 总体表达 | 专业、简洁、美观，优先保证中文清晰和办公效率 |
| 色彩 | 蓝色主操作 `#176be5`；深蓝导航 `#19283d`；浅灰背景 `#f4f7fb`；白卡片；正文 `#26364c` |
| 字体与密度 | 网页优先使用微软雅黑及系统中文字体；主要文字 14–16px，手机输入 16px；按用途保持清晰层级 |
| 容器 | 细边框、轻阴影、适度圆角；当前普通卡片圆角 8px，减少装饰和大块空白 |
| 电脑首页 | 公路品牌横幅、四个常用流程入口、紧凑待办区、信息栏目与日程侧栏，沿用样板组织方式 |
| 表单 | 连续表单卡片按业务分组，电脑两列、手机单列；只读申请信息与可填写字段分层；长表单提供定位目录 |
| 操作与反馈 | 提交作为蓝色主要操作，保存为次要操作；操作区保持可见；校验、空态、附件及只读状态使用一致样式 |
| 动效 | 短促的导航、切换及操作反馈，尊重减少动效设置 |

H5 流程表单沿用已确认的手机布局方向。小程序沿用同一套品牌、颜色、层级和表单原则，并结合原生导航及手机操作实现；本轮样板没有展示或验收原生小程序页面。

## 后续实施口径

本次仍覆盖整个电脑 OA、H5 流程表单及小程序；管理类 H5 适配延后。按“公共样式与布局 + 代表页面 → 各模块和表单机制覆盖”推进，不等待全站逐页效果图。

网页第一批落公共布局、BootstrapVue/Element UI 外观对齐、真实首页与代表流程表单，并验证该表单 H5 布局。小程序根据同一基准落全局样式、高频模板与代表页面，再推广其余在用页面。具体所有权、范围与验收在各薄 TASK 中写明，由 Owner 选择并启动执行 Agent。

未展示的登录、列表、复杂表单、审批详情等页面沿用该视觉标准；其结构与端上适配由对应代表页面任务具体化，不把首页布局照搬到所有页面。

样板中的静态数据、本地演示按钮、流程节点和模拟提交不成为业务需求。正式实现沿用既有字段、校验、权限、请求、只读语义和路由路径；正式 Logo 使用已有或 Owner 确认的资产。手机演示窗口属于设计预览工具。

## 新仓使用注记（oa-web 主控追加，2026-10-29）

> 以上为 2026-10-13 Owner 确认原文，未做改动；以下注记仅说明在 `oa-web` 仓库中的使用口径。

1. **路径**：建仓拷入时样板目录位于本文同级的 `controller-prototype/`，上文链接中的 `prototypes/controller-prototype/` 在本仓库应读作 `controller-prototype/`（例：[完整静态样板](controller-prototype/index.html)、[共用样式](controller-prototype/styles.css)、[电脑首页截图](controller-prototype/screenshots/home-desktop-1440x900.jpg)）。
2. **令牌取值口径**：设计令牌以样板 `controller-prototype/styles.css` **最终生效值**为准。该文件第 24–28 行"阅读度修订"覆盖了第 2 行早期值：正文色 `#26364c` → `#233246`、次要文字 `#7b899c` → `#697b90`、边框 `#e7edf4` → `#e1e7ef`、字体栈改为 `"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Segoe UI", sans-serif`、基础字号 15px。上表"正文 `#26364c`"按此口径理解。
3. 样板中不存在、由新前端按裁定新设的令牌（如水印层级）为**派生令牌**，由任务卡与核对表注明来源。
