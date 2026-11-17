import { existsSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from '@playwright/test'

// 真机联调测试账号（D19）：默认从工程根目录 .env.local 加载 E2E_LOGIN_CODE / E2E_LOGIN_PWD。
// process.loadEnvFile 不会覆盖已存在的环境变量，因此进程环境变量优先于文件；
// 文件不存在时静默跳过，真机用例随后按 D19 安全 skipped。
//
// E2E_FORCE_OFFLINE === '1'（T-0055 离线开关）：纯环境变量控制的离线模式，命中时
//   1) 不读取磁盘 .env.local —— 执行会话与纯只读审查会话无需改动磁盘文件即可验证
//      真机探针的离线 skipped 行为；
//   2) 清空进程内的 E2E_LOGIN_CODE / E2E_LOGIN_PWD —— 真机探针随即安全 skipped，
//      且凭据不会被下面的 webServer.env 透传给 pnpm dev 子进程。
// 该开关只作用于本进程与 Playwright 拉起的开发服，不写盘、不修改 .env.local。
const forceOffline = process.env.E2E_FORCE_OFFLINE === '1'
if (forceOffline) {
  delete process.env.E2E_LOGIN_CODE
  delete process.env.E2E_LOGIN_PWD
} else {
  const envLocalPath = fileURLToPath(new URL('./.env.local', import.meta.url))
  if (existsSync(envLocalPath)) {
    process.loadEnvFile(envLocalPath)
  }
}

// webServer 显式透传进程环境（含 .env.local 加载进来的 VITE_API_PROXY_TARGET）给
// `pnpm dev` 子进程：Vite loadEnv 的覆盖顺序为「文件级 .env.development(.local) >
// .env.local > .env，进程环境变量最后覆盖一切文件值」（实测 vite/dist/node/chunks
// loadEnv 源码口径，T-0056 更正：并非 .env.local 优先于 .env.development）。由于
// 进程环境变量最后生效，无论 .env.development 是否设置代理目标，开发服都准确代理到
// .env.local 或进程环境变量指定的目标后端（T-0055）；D25.1 起 .env.development 已
// 注释默认 4890，手工 pnpm dev 同样以 .env.local 的 14930 为准。
// process.env 的值可能为 undefined（索引签名类型为 string | undefined），
// 这里过滤后收敛为 Record<string, string>，避免把 undefined 透传给子进程。
const webServerEnv: Record<string, string> = {}
for (const [key, value] of Object.entries(process.env)) {
  if (value !== undefined) {
    webServerEnv[key] = value
  }
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: 0,
  workers: 1,
  reporter: 'list',
  // T-0056 微调（任务卡 §4 授权）：阶段 3 全路由巡检用例单条需完成「导航落定 + 多接口
  // 健康度断言 + 页面级断言」，重页面（千行级视图）在 Vite 冷编译下首载可能超过 30s
  // 默认上限，故放宽到 90s；expect 超时同步放宽到 10s。不改变 workers/retries/reporter，
  // 不弱化任何断言。
  timeout: 90000,
  expect: { timeout: 10000 },
  use: {
    baseURL: 'http://localhost:5174',
    channel: 'msedge',
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
    env: webServerEnv
  }
})
