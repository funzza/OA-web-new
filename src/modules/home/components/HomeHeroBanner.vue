<template>
  <div class="home-hero-banner">
    <div class="hero-overlay" />
    <div class="hero-content">
      <span class="hero-kicker">HONGFA ROAD &amp; BRIDGE</span>
      <h2 class="hero-title">宏发路桥 · 协同办公平台</h2>
      <p class="hero-slogan">笃行实干 · 铺就通途</p>
    </div>
    <div class="hero-date-box">
      <span class="today-date">{{ currentDateStr }}</span>
      <span class="today-week">{{ currentWeekDay }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const now = new Date()

const currentDateStr = computed(() => {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}年${m}月${d}日`
})

const currentWeekDay = computed(() => {
  const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  return days[now.getDay()]
})
</script>

<style scoped lang="scss">
.home-hero-banner {
  height: 120px;
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-card);
  background-image: url('@/assets/images/owner-road.jpg');
  background-position: center 30%;
  background-size: cover;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  margin-bottom: 20px;
  color: var(--card);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: var(--hero-overlay-gradient);
  z-index: 1;
}

.hero-content {
  position: relative;
  z-index: 2;
}

.hero-kicker {
  font-size: var(--font-size-mini);
  letter-spacing: 2px;
  color: var(--nav-caption-text);
  display: block;
}

.hero-title {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 1.5px;
  margin: 2px 0 4px;
  color: var(--card);
}

.hero-slogan {
  font-size: var(--font-size-small);
  color: var(--card);
  margin: 0;
  letter-spacing: 1px;
  opacity: 0.9;
}

.hero-date-box {
  position: relative;
  z-index: 2;
  text-align: right;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.today-date {
  font-size: var(--font-size-small);
  color: var(--card);
  font-weight: 500;
}

.today-week {
  font-size: var(--font-size-mini);
  color: var(--nav-caption-text);
}

@media (max-width: 760px) {
  .home-hero-banner {
    height: 100px;
    padding: 0 20px;
  }

  .hero-title {
    font-size: 19px;
  }

  .hero-date-box {
    display: none;
  }
}
</style>
