<template>
  <el-popover
    v-model:visible="popoverVisible"
    trigger="click"
    placement="bottom-end"
    :width="360"
    popper-class="message-popover"
  >
    <template #reference>
      <div class="message-badge-btn" data-tour-target="topbar-messages" role="button" tabindex="0">
        <el-badge :value="totalUnread" :hidden="totalUnread === 0" :max="99">
          <el-button circle size="default" class="icon-circle-btn">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              class="bell-icon"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </el-button>
        </el-badge>
      </div>
    </template>

    <div class="message-box">
      <div class="message-header">
        <span class="message-title">未读站内消息</span>
        <el-button link type="primary" size="small" @click="handleViewAll"> 查看全部 </el-button>
      </div>

      <el-tabs v-model="activeTab" class="message-tabs">
        <el-tab-pane label="寻呼消息" name="1">
          <div v-if="tabMessages.length === 0" class="empty-tip">暂无未读寻呼</div>
          <ul v-else class="message-list">
            <li
              v-for="msg in tabMessages"
              :key="String(msg.msgId || msg.seqId)"
              class="message-item"
              @click="handleMessageClick(msg)"
            >
              <div class="msg-main">
                <span class="msg-title">{{ msg.msgTitle || msg.title || '站内消息' }}</span>
                <span class="msg-time">{{ formatTime(msg.sendTime || msg.createTime) }}</span>
              </div>
            </li>
          </ul>
        </el-tab-pane>

        <el-tab-pane label="流程待办" name="2">
          <div v-if="tabMessages.length === 0" class="empty-tip">暂无待办任务</div>
          <ul v-else class="message-list">
            <li
              v-for="msg in tabMessages"
              :key="String(msg.msgId || msg.seqId)"
              class="message-item"
              @click="handleMessageClick(msg)"
            >
              <div class="msg-main">
                <span class="msg-title">{{ msg.msgTitle || msg.title || '待办任务' }}</span>
                <span class="msg-time">{{ formatTime(msg.sendTime || msg.createTime) }}</span>
              </div>
            </li>
          </ul>
        </el-tab-pane>

        <el-tab-pane label="预警通知" name="3">
          <div v-if="tabMessages.length === 0" class="empty-tip">暂无未读通知</div>
          <ul v-else class="message-list">
            <li
              v-for="msg in tabMessages"
              :key="String(msg.msgId || msg.seqId)"
              class="message-item"
              @click="handleMessageClick(msg)"
            >
              <div class="msg-main">
                <span class="msg-title">{{ msg.msgTitle || msg.title || '系统通知' }}</span>
                <span class="msg-time">{{ formatTime(msg.sendTime || msg.createTime) }}</span>
              </div>
            </li>
          </ul>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getProcByWfInstIdApi, listUnreadMsgApi, type MsgItem } from '@/api'
import { sanitizeInternalRoutePath } from '@/core/utils/safeRedirect'

const router = useRouter()
const popoverVisible = ref<boolean>(false)
const activeTab = ref<string>('2')
const messages = ref<MsgItem[]>([])

const totalUnread = computed(() => messages.value.length)

const tabMessages = computed(() => {
  const targetType = Number(activeTab.value)
  return messages.value.filter((m: MsgItem) => Number(m.msgType) === targetType).slice(0, 5)
})

function formatTime(timeStr?: string): string {
  if (!timeStr) return ''
  return timeStr.slice(5, 16)
}

async function refreshUnread(msgType?: number): Promise<void> {
  try {
    const list = await listUnreadMsgApi(msgType)
    messages.value = list || []
  } catch {
    // 静默兜底
  }
}

onMounted(() => {
  void refreshUnread()
})

defineExpose({
  refreshUnread
})

function handleViewAll(): void {
  popoverVisible.value = false
  void router.push(`/info/unreadmsg?msgType=${activeTab.value}`)
}

async function handleMessageClick(msg: MsgItem): Promise<void> {
  popoverVisible.value = false
  const msgType = Number(msg.msgType)

  if (msgType === 2 && msg.wfInstId) {
    try {
      const row = await getProcByWfInstIdApi({
        wfInstId: msg.wfInstId,
        msgId: msg.msgId
      })

      if (row && row.baseUrl) {
        const path = sanitizeInternalRoutePath(row.baseUrl)
        if (path) {
          const query =
            `wfInstId=${row.wfInstId || ''}` +
            `&procInstId=${row.procInstId || ''}` +
            `&tacheCode=${row.tacheCode || ''}` +
            `&taskId=${row.taskId || ''}` +
            `&isH=${row.isH || ''}` +
            `&userId=${row.userId || ''}`

          const sep = path.includes('?') ? '&' : '?'
          await router.push(`${path}${sep}${query}`)
          // 与旧 HeaderDropdownTasks.vue:67-83 一致：跳转后以 msgType=0 刷新未读
          void refreshUnread(0)
          return
        }
      }
    } catch {
      // 容错降级
    }
  }

  const msgId = msg.msgId || msg.seqId
  void router.push(`/info/detail?msgId=${msgId ?? ''}`)
}
</script>

<style scoped lang="scss">
.message-badge-btn {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.icon-circle-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-color: var(--line);
  color: var(--muted);

  &:hover {
    color: var(--blue);
    border-color: var(--blue-light-7);
    background-color: var(--pale);
  }
}

.bell-icon {
  width: 16px;
  height: 16px;
}

.message-box {
  padding: 4px;
}

.message-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--topbar-border);
}

.message-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.message-tabs {
  margin-top: 6px;
}

.message-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.message-item {
  padding: 10px 8px;
  border-bottom: 1px solid var(--divider-color);
  cursor: pointer;
  transition: background-color 0.16s;

  &:hover {
    background-color: var(--pale);
  }

  &:last-child {
    border-bottom: none;
  }
}

.msg-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.msg-title {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-time {
  font-size: var(--font-size-mini);
  color: var(--muted);
  flex-shrink: 0;
}

.empty-tip {
  padding: 24px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
