<script setup lang="ts">
/**
 * 未读消息视图（任务卡 T-0020，/info/unreadmsg）
 * 对照旧前端：src/views/info/comm/publish/UnReadMsg.vue:1-43（页签与计数）、
 * :50-52（模块级 context 锁）、:56-78（data/watch）、:81-120（分类计数）、
 * :130-149（加载）、:152-170（全部已读）、:172-203（点击跳转）
 * LI-088 落实：使用受控 loading 状态（finally 中释放），
 * 修复旧代码把锁释放写在异步回调之后、异步完成前提前解锁的并发缺陷
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Star } from '@element-plus/icons-vue'
import { listUnreadMsgApi } from '@/api/msg'
import { readAllMsgApi } from '@/api/info'
import type { MsgItem } from '@/api/msg'
import { getProcByWfInstIdApi } from '@/api/flow/task'
import { buildFlowMsgJumpUrl, filterUnreadByType } from '../composables/infoCommPure'
import { UNREAD_MSG_TABS } from '../types'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const unReadList = ref<MsgItem[]>([])
/** 当前页签：-1 全部 / 1 寻呼消息 / 2 流程消息 / 3 预警消息（支持路由 msgType 初始化） */
const msgType = ref<number>(-1)

/** 寻呼消息计数（旧 :81-91 msgList） */
const msgCount = computed(() => filterUnreadByType(unReadList.value, 1).length)
/** 流程消息计数（旧 :94-104 taskList） */
const taskCount = computed(() => filterUnreadByType(unReadList.value, 2).length)
/** 预警消息计数（旧 :107-117 noticeList） */
const noticeCount = computed(() => filterUnreadByType(unReadList.value, 3).length)

/** 各页签计数展示：全部页签展示分类计数，其余页签展示当前列表长度（旧 :8-10） */
function tabCount(type: number): number {
  if (msgType.value !== -1) return unReadList.value.length
  if (type === 1) return msgCount.value
  if (type === 2) return taskCount.value
  if (type === 3) return noticeCount.value
  return unReadList.value.length
}

/** 全部已读确认文案（旧 :156-161） */
const readAllTipText = computed(() => {
  const tab = UNREAD_MSG_TABS.find((item) => item.msgType === msgType.value)
  return tab ? tab.tipText : '系统消息全部'
})

/** 加载未读消息（旧 :130-149，msgType > 0 传数字否则传空串） */
async function loadData() {
  loading.value = true
  try {
    const res = await listUnreadMsgApi(msgType.value > 0 ? msgType.value : '')
    unReadList.value = Array.isArray(res) ? res : []
  } catch {
    unReadList.value = []
  } finally {
    // LI-088：受控 loading 在 finally 中释放，避免异步完成前提前解锁
    loading.value = false
  }
}

/** 全部标为已读（旧 :152-170） */
async function readAll() {
  try {
    await ElMessageBox.confirm('您确认' + readAllTipText.value + '标为已读吗？', '提示', {
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await readAllMsgApi(msgType.value)
    ElMessage.success('操作成功！')
    await loadData()
  } catch {
    // 失败提示由 http 拦截器统一处理
  }
}

/** 点击跳转（旧 :172-203）：流程消息走流程地址，其余走寻呼详情 */
async function onScan(msg: MsgItem) {
  if (Number(msg.msgType) === 2 && msg.wfInstId) {
    try {
      const row = await getProcByWfInstIdApi({ wfInstId: msg.wfInstId, msgId: msg.msgId ?? '' })
      const jumpUrl = buildFlowMsgJumpUrl(row)
      if (jumpUrl) {
        router.push({ path: jumpUrl })
      } else {
        router.push({ path: '/info/detail?msgId=' + msg.msgId })
      }
    } catch {
      router.push({ path: '/info/detail?msgId=' + msg.msgId })
    } finally {
      void listUnreadMsgApi('')
    }
    return
  }
  router.push({ path: '/info/detail?msgId=' + msg.msgId })
}

onMounted(() => {
  // 旧 :63 支持路由 query.msgType 初始化
  const queryType = Number(route.query.msgType)
  if (Number.isFinite(queryType) && queryType !== 0) {
    msgType.value = queryType
  }
  void loadData()
})

watch(
  () => route.query.msgType,
  (val) => {
    if (!val) return
    msgType.value = Number(val)
    void loadData()
  }
)

watch(msgType, () => {
  void loadData()
})
</script>

<template>
  <div v-loading="loading" class="unread-msg-view">
    <div class="msg-card card">
      <div class="msg-header">
        <div class="header-left">
          <h4 class="card-title">未读消息</h4>
          <div class="count-summary">
            <span v-if="msgType === -1 || msgType === 1" class="count-item">
              寻呼消息: <span class="count-num">{{ tabCount(1) }}</span> 条
            </span>
            <span v-if="msgType === -1 || msgType === 2" class="count-item">
              流程消息: <span class="count-num">{{ tabCount(2) }}</span> 条
            </span>
            <span v-if="msgType === -1 || msgType === 3" class="count-item">
              预警消息: <span class="count-num">{{ tabCount(3) }}</span> 条
            </span>
          </div>
        </div>

        <div class="header-right">
          <el-button
            type="warning"
            circle
            :icon="Star"
            title="全部标为已读"
            :disabled="unReadList.length === 0"
            @click="readAll"
          />
          <el-radio-group v-model="msgType" class="msg-tabs">
            <el-radio-button v-for="tab in UNREAD_MSG_TABS" :key="tab.msgType" :value="tab.msgType">
              {{ tab.text }}
            </el-radio-button>
          </el-radio-group>
        </div>
      </div>

      <div class="list-box">
        <ul v-if="unReadList.length > 0" class="text-list">
          <li
            v-for="(item, index) in unReadList"
            :key="String(item.msgId ?? index)"
            class="list-item"
            :class="{ odd: index % 2 === 0 }"
            @click="onScan(item)"
          >
            <span class="item-index">{{ index + 1 }}</span>
            <span class="item-title">{{ item.msgTitle }}</span>
            <span class="item-time">{{ item.sendTime }}</span>
          </li>
        </ul>
        <p v-else class="list-empty">暂无数据</p>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.msg-card {
  padding: 20px 24px;
}

.msg-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.card-title {
  margin: 0 0 6px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.count-summary {
  display: flex;
  gap: 16px;
  color: var(--muted);
  font-size: var(--font-size-small);
}

.count-num {
  color: var(--red);
  font-weight: 700;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.list-box {
  margin-top: 16px;
}

.text-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  line-height: 2.6;
  cursor: pointer;
  color: var(--text);

  &:hover {
    color: var(--blue);
  }

  &.odd {
    background-color: var(--table-hover-bg);
  }
}

.item-index {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: var(--radius-button);
  background-color: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
}

.item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-time {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--font-size-small);
}

.list-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
}
</style>
