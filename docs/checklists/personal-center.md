# 任务核对表 T-0013：阶段 3 第一层第 2 卡 —— 个人中心与顶栏账号日常入口（/system/change、/personal/curruser、/personal/index）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0013` |
| **所属阶段** | 阶段 3：业务模块批量迁移（第一层：顶层全局枢纽与高频入口收官卡，`D24`） |
| **任务分支** | `feat/T-0013-personal-center-and-pwd` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0013` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表用于对照旧前端与后端源码 `文件:行` 逐项核实。写代码前先建表，编码完成后逐项核对打勾。

---

## 二、HTTP 与后端接口契约（旧源码与后端对照）

- [x] **修改用户密码接口（`modPasswdApi`）**：
  - 路径与方法：`POST /sm/user/modPasswd`；
  - 旧前端对照：`src/store/modules/system/user/index.js:79-81`、`src/views/system/user/ChangePwd.vue:167-173`；
  - 后端对照：`SysUserController.java:102-128`（`@PostMapping("/modPasswd")`，接收 `Map<String, String>`，含 `oldPwd` 与 `newPwd`）；
  - 请求体：`{ oldPwd: string, newPwd: string }`（均为 32 位小写 MD5 摘要）；
  - 响应类型：`Result.success()`。
- [x] **上传更新用户头像接口（`uploadUserAvatarApi`）**：
  - 路径与方法：`GET /sm/user/uploadAvatar`；
  - 旧前端对照：`src/store/modules/system/user/index.js:89-94`、`src/views/system/user/CurrUserView.vue:204,221`；
  - 后端对照：`SysUserController.java:80-93`（`@GetMapping("/uploadAvatar")`，接收 `Long avatarId`）；
  - 参数：`{ avatarId: number | string }`；
  - 响应类型：`Result.success()`。
- [x] **附件上传接口（`uploadAttachmentApi`）**：
  - 路径与方法：`POST /upload`（`multipart/form-data`，字段名 `file`）；
  - 旧前端对照：`src/views/system/user/CurrUserView.vue:199`；
  - 复用既有：`src/api/file/index.ts:41`；
  - 响应类型：`UploadedFileItem[]`。
- [x] **修改日程接口（`updateScheduleApi`）**：
  - 路径与方法：`POST /busi/index/updateSchedule`；
  - 旧前端对照：`src/store/modules/index/index.js:32-34`、`src/views/personal/show/ScheduleEdit.vue:241`；
  - 后端对照：`dashboardController.java:108-112`（`@PostMapping("/updateSchedule")`，接收 `StmScheduleInfo`）；
  - 请求体：`SchedulePayload`（包含 `schId`, `schTitle`, `schRecord`, `startTime`, `endTime`, `schType`, `schToUser`, `schToUserName`, `importance: 1`）；
  - 响应类型：`Result.success()`。
- [x] **删除日程接口（`removeScheduleApi`）**：
  - 路径与方法：`GET /busi/index/removeSchedule`；
  - 旧前端对照：`src/store/modules/index/index.js:36-38`、`src/views/personal/Index.vue:173`；
  - 后端对照：`dashboardController.java:119-124`（`@GetMapping("/removeSchedule")`，接收 `Long schId`）；
  - 参数：`{ schId: number | string }`；
  - 响应类型：`Result.success()`。
- [x] **查询指定日期日程接口（`listScheduleApi`）**：
  - 路径与方法：`GET /busi/index/listSchedule`；
  - 旧前端对照：`src/views/personal/Index.vue:146`；
  - 参数：`{ someDay: string }`；
  - 响应类型：`ScheduleItem[]`（接口层扩展补充 `createUserName?: string`）。
- [x] **保存日程接口（`saveScheduleApi`）**：
  - 路径与方法：`POST /busi/index/saveSchedule`；
  - 旧前端对照：`src/views/personal/show/ScheduleEdit.vue:246`；
  - 复用既有：`src/api/home/index.ts:96`。
- [x] **日程类型字典接口（`getCustomDictValByKeyCodeApi('schType')`）**：
  - 路径与方法：`GET /sm/dict/key/schType`；
  - 旧前端对照：`src/views/personal/show/ScheduleEdit.vue:160`；
  - 复用既有：`src/api/sys/dict.ts`。

---

## 三、纯函数与规则核对（`personalPure.ts`）

- [x] **密码修改规则校验 `validatePasswordChange`（落实 `LI-066`）**：
  - 规则 1：`oldPwd` 必填（为空提示 `"原密码不能为空"`）；
  - 规则 2：`newPwd` 必填（为空提示 `"新密码不能为空"`）；
  - 规则 3：`onceNewPwd` 必填（为空提示 `"确认密码不能为空"`）；
  - 规则 4：最大长度拦截（`newPwd.length > 50 || onceNewPwd.length > 50` 提示 `"密码过长(不超过50个字符)"`）；
  - 规则 5：禁止初始密码（`newPwd === '000000'` 提示 `"新密码不能为初始密码！"`）；
  - 规则 6：禁止与原密码相同（`newPwd === oldPwd` 提示 `"新密码不能与旧密码相同！"`）；
  - 规则 7：复杂度正则校验（`is_password`）：
    - `PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-zA-Z])(?=.*\d).{8,}|(?=.*[a-zA-Z])(?=.*[\W_]).{8,}|(?=.*\d)(?=.*[\W_]).{8,}$/`
    - 不满足时提示 `"新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项"`；
  - 规则 8：两次输入一致性（`newPwd !== onceNewPwd` 提示 `"新密码两次输入不一致！"`）；
  - 点击提交时完整通过全部规则才放行。
- [x] **MD5 载荷计算 `buildModPasswdPayload`**：
  - 调用 `@/core/crypto/md5` 的 `md5Hex` 分别对 `oldPwd` 与 `newPwd` 进行 32 位十六进制编码。
- [x] **头像文件校验 `validateAvatarImageFile`（落实 `LI-067`）**：
  - 扩展名与 MIME 类型仅放行 `jpg/jpeg/png/gif`；
  - 不符时返回提示 `"头像必须为图片"`（对齐旧 `CurrUserView.vue:199`）。
- [x] **当天日期获取 `getTodayYmd`（落实 `LI-068`）**：
  - 产出 `YYYY-MM-DD` 格式日期，供初始化与重置恢复使用。
- [x] **日程时间格式化 `formatScheduleDateString`（落实 `LI-068`）**：
  - 支持 13 位毫秒时间戳、字符串或 Date 对象，统一格式化为 `YYYY-MM-DD HH:mm:ss`；
  - 严禁像旧代码截断时分秒。
- [x] **日程载荷组装 `buildScheduleSaveOrUpdatePayload`**：
  - `startTime` 与 `endTime` 转换为 13 位毫秒时间戳；
  - 存在 `schId` 时保留编辑 ID，正确回填或默认带入 `schToUser` / `schToUserName`。

---

## 四、页面与组件交互核对

### 1. 修改密码页（`/system/change`，`ChangePwdView.vue`）
- [x] 居中卡片布局，遵循 SCSS 设计令牌，无硬编码颜色；
- [x] 标题：`修改密码`；副标题：`为提高账号安全性,建议您定期修改密码 (系统初始密码：000000)`；
- [x] 三个密码输入框带小眼睛切换密码明文（`show-password`）；
- [x] 点击「确认修改」执行完整纯函数校验（`LI-066`）；
- [x] 提交成功后提示 `"密码修改成功。"`，调用 `authStore.logout(true)` 安全清理会话（含清理 `isTemporary`），跳转 `/auth/login`。

### 2. 用户信息页（`/personal/curruser`，`CurrUserView.vue`）
- [x] 顶部状态条：`账号状态：正常`；
- [x] 左侧导航栏点击切换与 `route.query.navIndex` 响应联动（默认 `navIndex = 1`）：
  - 1: `登录信息`（带危险色徽标 `密`）；
  - 2: `更换头像`；
  - 4: `系统介绍`（带信息色徽标 `HOT`）；
  - 3: 兼容展示 `我的档案- 努力完善中...`；
- [x] 登录信息面板：展示用户头像、账号、角色、最后登录时间、累计登录次数，以及所属企业、所在部门、所在岗位、姓名、手机号、系统用户；
- [x] 更换头像面板（`LI-067`）：
  - 方形（100×100）与圆形（100×100）并排预览；
  - 按钮文案按 `Boolean(currUser?.avatarId)` 动态展示为 `'更换用户系统头像'` 或 `'上传用户系统头像'`；
  - 头像图片校验与上传流程（`uploadAttachmentApi` → `uploadUserAvatarApi` → `fetchCurrentUser`），实时刷新顶栏与本页头像。
- [x] 系统介绍面板：完整展示协同办公系统介绍段落。

### 3. 个人日程页（`/personal/index`，`PersonalScheduleView.vue`）
- [x] 查询栏：默认日期为当天 `getTodayYmd()`，支持日期选择；
- [x] 查询按钮触发 `listScheduleApi`；
- [x] 重置按钮（`LI-068`）：将 `someDay` 恢复为当天日期 `getTodayYmd()` 并重新拉取列表；
- [x] 工具栏：「添加」按钮打开日程弹窗（新增模式）；
- [x] 表格 7 列展示完整：安排人、执行人、日程标题、开始时间、结束时间、日程类型、操作；
- [x] 操作列「修改」按钮打开弹窗并传入行数据；
- [x] 操作列「删除」按钮二次确认提示 `"您确认删除该条信息吗？"`，确认后调用 `removeScheduleApi` 并刷新列表。

### 4. 日程编辑弹窗（`ScheduleEditDialog.vue`）
- [x] 弹窗标题：动态显示「修改日程」或「新增日程」（`LI-068`）；
- [x] `watch` 监听弹窗显示事件初始化表单状态（严禁在 `computed` getter 中改状态，`LI-068`）；
- [x] 编辑模式下回填 `startTime` 与 `endTime` 完整保留 `YYYY-MM-DD HH:mm:ss`（`LI-068`）；
- [x] 起止时间联动校验：`startTime > endTime` 拦截并给出提示；
- [x] 日程类型下拉字典绑定；
- [x] 执行人只读展示，默认带入当前登录用户姓名；
- [x] 提交分支：有 `schId` 调用 `updateScheduleApi`，无 `schId` 调用 `saveScheduleApi`，成功触发 `@success` 刷新并关闭弹窗。

---

## 五、路由与台账核对

- [x] `src/app/router.ts` 在 `AppShell` 下注册 4 条路由：
  - `/system/change`（`ChangePwdView.vue`）
  - `/personal`（重定向至 `/personal/index`）
  - `/personal/index`（`PersonalScheduleView.vue`）
  - `/personal/curruser`（`CurrUserView.vue`）
- [x] `docs/migration-ledger.md` 将 4 条路由状态更新为 **`待验收`**。

---

## 六、验收门禁核对（`pnpm verify`）

- [x] `pnpm typecheck`（0 错误）
- [x] `pnpm lint`（0 错误、0 警告，所有新建/修改文件 ≤ 400 行）
- [x] `pnpm format:check`（Prettier 通过）
- [x] `pnpm check:colors`（0 硬编码颜色）
- [x] `pnpm test:unit`（全量单测通过，含新增 pure/view 单测）
- [x] `pnpm build`（构建成功）
