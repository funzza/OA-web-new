<script setup lang="ts">
/**
 * 个人信息页 - 登录信息详情面板组件
 * 对照旧前端：src/views/system/user/CurrUserView.vue:24-60
 */
import { computed } from 'vue'
import type { UserInfo } from '@/api'

const props = defineProps<{
  currUser: Partial<UserInfo>
  userAvatar: string
}>()

/**
 * 累计登录次数展示：空串非空守卫（后端 Jackson2Object 把 null 序列化为 ""，
 * 旧前端 `loginTimes || 0` 口径，?? 不拦截空串；运行时仅数值按原值展示，其余回落 0）
 */
const loginTimesText = computed(() => {
  const times = props.currUser.loginTimes
  return typeof times === 'number' && !Number.isNaN(times) ? times : 0
})

const detailItems = computed(() => [
  { label: '所属企业：', val: props.currUser.entName, tag: 'danger' as const },
  { label: '所在部门：', val: props.currUser.orgName, tag: 'info' as const },
  { label: '所在岗位：', val: props.currUser.stationName, tag: 'success' as const },
  { label: '您的姓名：', val: props.currUser.staffName, tag: 'success' as const },
  { label: '手机号码：', val: props.currUser.mobile, tag: 'success' as const },
  { label: '系统用户：', val: props.currUser.userName, tag: 'success' as const }
])
</script>

<template>
  <div class="panel-section">
    <h3 class="panel-title">【{{ currUser.userName || '' }}】的系统登录信息 (保密)</h3>

    <div class="user-header">
      <img :src="userAvatar" class="avatar-img" alt="用户头像" />
      <div class="user-meta">
        <div class="meta-row">
          <span
            >账号：<b>{{ currUser.loginCode || '-' }}</b></span
          >
          <span class="meta-divider">|</span>
          <span
            >角色：<b>{{ currUser.roles || '-' }}</b></span
          >
        </div>
        <div class="meta-row sub-row">
          <span
            >最后登录时间：<b>{{ currUser.lastTime || '-' }}</b></span
          >
          <span class="login-times"
            >累计登录次数：<b>{{ loginTimesText }}</b></span
          >
        </div>
      </div>
    </div>

    <el-divider />

    <div class="detail-grid">
      <div v-for="item in detailItems" :key="item.label" class="detail-item">
        <el-tag :type="item.tag" effect="light" class="detail-tag">{{ item.label }}</el-tag>
        <span class="detail-text">{{ item.val || '-' }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.panel-title {
  margin: 0 0 20px;
  font-size: 17px;
  font-weight: 600;
  text-align: center;
  color: var(--text);
}

.user-header {
  display: flex;
  align-items: center;
  gap: 20px;

  .avatar-img {
    width: 72px;
    height: 72px;
    border-radius: var(--radius-button);
    border: 1px solid var(--line);
    object-fit: cover;
  }

  .user-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: var(--font-size-small);
    color: var(--muted);

    .meta-divider {
      margin: 0 8px;
      color: var(--line);
    }

    .meta-row b {
      color: var(--text);
    }

    .sub-row .login-times {
      margin-left: 16px;
    }
  }
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--font-size-small);

  .detail-tag {
    flex-shrink: 0;
  }

  .detail-text {
    color: var(--text);
    font-weight: 500;
    word-break: break-all;
  }
}
</style>
