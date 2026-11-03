<template>
  <el-card class="contact-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <HomeCardTitle :icon="User">通讯录速查</HomeCardTitle>
      </div>
    </template>

    <div class="contact-filter-box">
      <el-input
        :model-value="keyword"
        placeholder="搜索姓名..."
        size="small"
        clearable
        @update:model-value="emit('update:keyword', $event)"
        @keyup.enter="emit('query')"
      >
        <template #append>
          <el-button size="small" :loading="loading" @click="emit('query')"> 查询 </el-button>
        </template>
      </el-input>

      <div class="contact-tabs">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 1 }"
          @click="emit('switchTab', 1)"
        >
          最近
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 2 }"
          @click="emit('switchTab', 2)"
        >
          我的下属
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 3 }"
          @click="emit('switchTab', 3)"
        >
          同部门
        </button>
      </div>
    </div>

    <div class="contact-list-container">
      <div v-if="contacts.length === 0" class="empty-tip">暂无联系人</div>
      <ul v-else class="contact-list">
        <li
          v-for="(item, idx) in contacts.slice(0, 5)"
          :key="String(item.staffId || idx)"
          class="contact-item"
        >
          <span class="staff-name">{{ item.staffName }}</span>
          <span class="staff-org">{{ item.orgName || '' }}</span>
          <span class="staff-phone">{{ item.mobile || item.officePhone || '—' }}</span>
        </li>
      </ul>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { User } from '@element-plus/icons-vue'
import HomeCardTitle from './HomeCardTitle.vue'
import type { ContactItem } from '@/api'

withDefaults(
  defineProps<{
    activeTab?: number
    keyword?: string
    contacts?: ContactItem[]
    loading?: boolean
  }>(),
  {
    activeTab: 1,
    keyword: '',
    contacts: () => [],
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'switchTab', tab: number): void
  (e: 'query'): void
}>()
</script>

<style scoped lang="scss">
.contact-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.contact-filter-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}

.contact-tabs {
  display: flex;
  gap: 6px;
}

.tab-btn {
  font-size: var(--font-size-mini);
  background: var(--bg);
  color: var(--muted);
  border: 1px solid var(--line);
  padding: 3px 10px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.16s;

  &.active {
    background: var(--pale);
    color: var(--blue);
    border-color: var(--blue-light-7);
    font-weight: 600;
  }
}

.contact-list-container {
  min-height: 120px;
}

.contact-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.contact-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 2px;
  border-bottom: 1px solid var(--divider-color);
  font-size: var(--font-size-small);

  &:last-child {
    border-bottom: none;
  }
}

.staff-name {
  font-weight: 500;
  color: var(--text);
  width: 70px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.staff-org {
  flex: 1;
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-mini);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.staff-phone {
  color: var(--muted);
  font-size: var(--font-size-mini);
  text-align: right;
  flex-shrink: 0;
}

.empty-tip {
  padding: 24px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
