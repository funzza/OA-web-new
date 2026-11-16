<template>
  <!-- 页面级居中：承接旧 src/views/auth/Page404.vue:2-5 的
       app flex-row + container row justify-content-center col-md-6 布局，
       去掉 CoreUI/BootstrapVue 外壳类，改为页面级 flex 居中，适配电脑/平板/手机 H5 -->
  <div class="page-404">
    <div class="page-404-card">
      <h1 class="page-404-code">404</h1>
      <h2 class="page-404-title">哎呀!你迷路了。</h2>
      <p class="page-404-desc">找不到您要找的页面。</p>
      <div class="page-404-actions">
        <el-button size="large" @click="handleBack">返回</el-button>
        <el-button type="primary" size="large" @click="handleGoHome">去主页</el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

// 组件名沿用旧 src/views/auth/Page404.vue:32 的 name: 'Page404'
defineOptions({ name: 'Page404' })

const router = useRouter()

/**
 * 返回上一页
 * 旧 src/views/auth/Page404.vue:35 为 history.go(-1)，
 * 任务卡 T-0046 §3 裁定改用 router.back()（vue-router 语义等价且可被路由守卫感知）
 */
function handleBack(): void {
  router.back()
}

/**
 * 去主页：replace 替换当前路由栈，避免浏览器回退时再次回到 404 页
 * 承接旧 src/views/auth/Page404.vue:39 的 this.$router.replace('/dashboard')
 */
function handleGoHome(): void {
  void router.replace('/dashboard')
}
</script>

<style scoped lang="scss">
/* 居中容器（对齐同目录 NoAuthView.vue 错误页范式的页面级铺满与背景令牌） */
.page-404 {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg);
  padding: 24px;
}

/* 居中内容卡片：旧页面无卡片边框，此处按 NoAuthView.vue:62-71 范式收敛为居中卡片 */
.page-404-card {
  max-width: 480px;
  width: 100%;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-dialog);
  padding: 40px 32px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* 404 大号数字：clamp() 响应式字号（任务卡 §4 允许），电脑/平板/手机 H5 自适应；
   取品牌主色令牌，与 NoAuthView.vue:78 图标强调色一致 */
.page-404-code {
  margin: 0;
  font-size: clamp(72px, 18vw, 120px);
  line-height: 1;
  font-weight: 700;
  color: var(--blue);
}

/* 主文案：旧 :8 的 h4，字号取 --font-size-medium 档位 */
.page-404-title {
  margin: 20px 0 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}

/* 副文案：旧 :9 的 text-muted 段落，改走 --muted 令牌 */
.page-404-desc {
  margin: 8px 0 28px;
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: var(--line-height-base);
}

/* 操作按钮组：旧 :20-23 两个并列 btn-info，新版主次分明（返回为次级、去主页为主操作），
   允许换行避免窄屏溢出 */
.page-404-actions {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  justify-content: center;
}

/* 手机 H5：收紧页面与卡片内边距，进一步压缩大号数字占比 */
@media (max-width: 540px) {
  .page-404 {
    padding: 16px;
  }

  .page-404-card {
    padding: 32px 20px;
  }

  .page-404-code {
    font-size: clamp(64px, 22vw, 96px);
  }
}
</style>
