<script setup lang="ts">
/**
 * 考勤入口主视图（/attendance/index）
 * 旧前端 src/views/attendance/Index.vue 仅 18 行占位组件（"我是attendance页面"），
 * 无任何数据与交互。新实现保留 /attendance 与 /attendance/index 路由兼容，
 * 提供个人考勤打卡与假期快捷入口，确保旧菜单/书签访问正常可用（任务卡 §3.5.4）。
 */
import { useRouter } from 'vue-router'
import { Calendar, Sunny, Tickets } from '@element-plus/icons-vue'

const router = useRouter()

/** 快捷入口（对齐 /vacation 家族三个已迁移页面） */
const ENTRIES = [
  {
    path: '/vacation/MyAttendance',
    title: '我的考勤打卡记录',
    description: '查看月度考勤汇总统计与每日打卡明细',
    icon: Calendar
  },
  {
    path: '/vacation/MyVacation',
    title: '我的假期',
    description: '查看个人假期余额、已休假期与销假记录',
    icon: Sunny
  },
  {
    path: '/vacation/LeaveRecord',
    title: '我的休假记录',
    description: '按类型与时间段查询个人休假记录',
    icon: Tickets
  }
]

function go(path: string) {
  router.push(path)
}
</script>

<template>
  <div class="attendance-index-view">
    <div class="entry-grid">
      <div
        v-for="item in ENTRIES"
        :key="item.path"
        class="entry-card card"
        role="button"
        tabindex="0"
        @click="go(item.path)"
        @keyup.enter="go(item.path)"
      >
        <el-icon class="entry-icon" :size="28"><component :is="item.icon" /></el-icon>
        <div class="entry-body">
          <div class="entry-title">{{ item.title }}</div>
          <div class="entry-desc">{{ item.description }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.entry-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  cursor: pointer;
  transition: box-shadow 0.2s ease;

  &:hover {
    box-shadow: var(--segmented-active-shadow);
  }
}

.entry-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-card);
  background-color: var(--blue-pale);
  color: var(--blue);
  flex-shrink: 0;
}

.entry-body {
  min-width: 0;
}

.entry-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 4px;
}

.entry-desc {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
