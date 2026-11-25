<script setup lang="ts">
/**
 * 个人信息页 - 登录信息详情面板组件
 */
import { computed } from 'vue'
import type { UserInfo } from '@/api'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'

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
  { label: '所属企业', val: props.currUser.entName, isPhone: false },
  { label: '所在部门', val: props.currUser.orgName, isPhone: false },
  { label: '所在岗位', val: props.currUser.stationName, isPhone: false },
  { label: '您的姓名', val: props.currUser.staffName, isPhone: false },
  { label: '手机号码', val: props.currUser.mobile, isPhone: true },
  { label: '系统用户', val: props.currUser.userName, isPhone: false }
])
</script>

<template>
  <div class="panel-section">
    <div class="panel-header">
      <h3 class="panel-title">【{{ currUser.userName || '' }}】的系统登录信息</h3>
      <span class="privacy-chip">内部保密</span>
    </div>

    <div class="user-header">
      <img :src="userAvatar" class="avatar-img" alt="用户头像" />
      <div class="user-meta">
        <div class="meta-row primary-row">
          <span class="meta-pair">
            <span class="meta-key">账号：</span>
            <b class="meta-val">{{ currUser.loginCode || '-' }}</b>
          </span>
          <span class="meta-divider">|</span>
          <span class="meta-pair">
            <span class="meta-key">角色：</span>
            <b class="meta-val">{{ currUser.roles || '-' }}</b>
          </span>
        </div>
        <div class="meta-row sub-row">
          <span class="meta-pair">
            <span class="meta-key">最后登录时间：</span>
            <b class="meta-val tabular-num">{{ currUser.lastTime || '-' }}</b>
          </span>
          <span class="meta-pair login-times">
            <span class="meta-key">累计登录次数：</span>
            <b class="meta-val tabular-num">{{ loginTimesText }}</b>
          </span>
        </div>
      </div>
    </div>

    <div class="detail-grid">
      <div v-for="item in detailItems" :key="item.label" class="detail-item">
        <span class="detail-label">{{ item.label }}</span>
        <span class="detail-text">
          <OaSensitiveText
            v-if="item.isPhone"
            :value="props.currUser.mobile"
            type="phone"
            empty-text="-"
          />
          <template v-else>{{ item.val || '-' }}</template>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line-soft);
}

.panel-title {
  margin: 0;
  font-size: var(--font-size-section);
  font-weight: 600;
  color: var(--text);
}

.privacy-chip {
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.user-header {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 18px 20px;
  border-radius: var(--radius-tile);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);

  .avatar-img {
    width: 68px;
    height: 68px;
    border-radius: var(--radius-tile);
    border: 1px solid var(--line);
    background: var(--card);
    object-fit: cover;
    flex-shrink: 0;
  }

  .user-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: var(--font-size-small);
    color: var(--muted);
    min-width: 0;

    .meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px 12px;
    }

    .meta-divider {
      color: var(--line-strong);
    }

    .meta-val {
      color: var(--text);
      font-weight: 600;
    }

    .tabular-num {
      font-variant-numeric: tabular-nums;
    }
  }
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
  margin-top: 18px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: var(--radius-tile);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);

  .detail-label {
    color: var(--muted);
    font-size: var(--font-size-mini);
  }

  .detail-text {
    color: var(--text);
    font-size: var(--font-size-small);
    font-weight: 600;
    word-break: break-all;
  }
}
</style>
