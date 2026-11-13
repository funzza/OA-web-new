import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

export default defineConfig({
  plugins: [
    vue(),
    Components({
      resolvers: [
        ElementPlusResolver({
          importStyle: false
        })
      ],
      dts: false
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/unit/**/*.{test,spec}.ts'],
    // 高负载并发下 Element Plus 视图挂载与 ESLint 实例化偶发超过默认 5s（实测最大
    // 6.5s，见 docs/checklists/engineering-gate-config.md 第四节）；放宽到 30s 只吸收
    // 调度抖动，不掩盖缺陷——真实死锁/未决 Promise 仍会失败，只是更晚暴露。
    testTimeout: 30000,
    // beforeAll 收集/装载多个重视图（info-views.spec.ts 等）同样可能超过默认 10s，
    // 一并放宽到同一量级，避免 hook 先于测试体超时。
    hookTimeout: 30000
  }
})
