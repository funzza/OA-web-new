import { existsSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from '@playwright/test'

// 真机联调测试账号（D19）：从工程根目录 .env.local 加载 E2E_LOGIN_CODE / E2E_LOGIN_PWD。
// process.loadEnvFile 不会覆盖已存在的环境变量，因此进程环境变量优先于文件；
// 文件不存在时静默跳过，真机用例随后按 D19 安全 skipped。
const envLocalPath = fileURLToPath(new URL('./.env.local', import.meta.url))
if (existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath)
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    channel: 'msedge',
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI
  }
})
