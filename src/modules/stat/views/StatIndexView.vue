<script setup lang="ts">
/**
 * 统计分析入口视图（T-0036，/stat/index · name statindex）
 * 对照旧前端：src/views/stat/Index.vue:1-52（name 'stat'，52 行）
 * - 旧页仅一张 120×120 卡片（图标 + 文案「公章使用统计」），点击 jumpRpt('sealuse')
 *   → $router.push('/stat/sealuse')（旧 :5-8,22-26）；无其他报表入口与占位文案。
 * - 旧图标为 /static/img/favicon.png（站点图标，新仓 public/ 无该静态资源），
 *   以 Element Plus Stamp 印章图标等价承接，尺寸对齐旧 60×60。
 * - 样式全走设计令牌（旧内联 #FFFFFF 硬编码改 var(--card)，D18）。
 */
import { useRouter } from 'vue-router'
import { Stamp } from '@element-plus/icons-vue'

const router = useRouter()

/** 旧 jumpRpt(action)：跳转 /stat/<action>（旧 :22-26） */
function jumpRpt(action: string) {
  router.push({ path: `/stat/${action}` })
}
</script>

<template>
  <div class="stat-index-view">
    <div class="menu-box">
      <!-- 旧 :5-8 单卡片入口：图标 + 「公章使用统计」，点击跳 /stat/sealuse -->
      <button type="button" class="menu-item" @click="jumpRpt('sealuse')">
        <el-icon :size="60" class="menu-item-icon"><Stamp /></el-icon>
        <p class="menu-item-text">公章使用统计</p>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.stat-index-view {
  display: block;
}

.menu-box {
  display: flex;
  clear: both;
}

/* 旧 :33-50 内联 SCSS 的令牌化等价（120×120 白底方块、右/下外边距） */
.menu-item {
  display: block;
  width: 120px;
  height: 120px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  text-align: center;
  cursor: pointer;
  margin-right: 16px;
  margin-bottom: 14px;

  &:hover {
    border-color: var(--blue-light-5);
  }

  &:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 2px;
  }
}

/* 旧 img 60×60、margin 20px 30px 10px */
.menu-item-icon {
  margin: 20px 30px 10px;
  color: var(--blue);
}

/* 旧 p font-size 12px */
.menu-item-text {
  margin: 0;
  font-size: var(--font-size-mini);
  color: var(--text);
}
</style>
