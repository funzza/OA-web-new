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
import { Check } from '@element-plus/icons-vue'
import { listUnreadMsgApi } from '@/api/msg'
import { readAllMsgApi } from '@/api/info'
import type { MsgItem } from '@/api/msg'
import { getProcByWfInstIdApi } from '@/api/flow/task'
import { buildFlowMsgJumpLocation, filterUnreadByType } from '../composables/infoCommPure'
import { UNREAD_MSG_TABS } from '../types'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const unReadList = ref<MsgItem[]>([])

/**
 * 路由 msgType 归一化：缺省/空串/非法值回落 -1
 * （旧 UnReadMsg.vue:63 的 `this.$route.query.msgType || -1` 语义）
 */
function normalizeRouteMsgType(value: unknown): number {
  if (value === null || value === undefined || value === '') return -1
  const num = Number(value)
  return Number.isFinite(num) ? num : -1
}

/** 当前页签：-1 全部 / 1 寻呼消息 / 2 流程消息 / 3 预警消息（初始值由路由 msgType 决定） */
const msgType = ref<number>(normalizeRouteMsgType(route.query.msgType))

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

/** 点击跳转（旧 :172-203）：流程消息走流程地址，其余走寻呼详情（Vue Router 4 规范 { path, query }） */
async function onScan(msg: MsgItem) {
  const detailLocation = { path: '/info/detail', query: { msgId: String(msg.msgId ?? '') } }
  if (
    msg.msgType != null &&
    String(msg.msgType) !== '' &&
    Number(msg.msgType) === 2 &&
    msg.wfInstId
  ) {
    try {
      const row = await getProcByWfInstIdApi({ wfInstId: msg.wfInstId, msgId: msg.msgId ?? '' })
      const jumpLocation = buildFlowMsgJumpLocation(row)
      if (jumpLocation) {
        router.push(jumpLocation)
      } else {
        router.push(detailLocation)
      }
    } catch {
      router.push(detailLocation)
    } finally {
      void listUnreadMsgApi('')
    }
    return
  }
  router.push(detailLocation)
}

onMounted(() => {
  // T-0062：初始页签已在 ref 初始化时按路由 msgType 决定（旧 :62-66），此处只加载一次
  void loadData()
})

/**
 * 同路由 route.query.msgType 切换（T-0062）
 * 依据 src/layouts/AppShell.vue:14 的 <router-view /> 无 :key，同实例切换页签参数时
 * 必须自行监听：此处只把页签改写为最新值（无参回落 -1），加载统一由下方
 * watch(msgType) 触发一次，严禁路由切换时连续发两次请求（旧 :67-77 两个 watch 各发一次）
 */
watch(
  () => route.query.msgType,
  (val) => {
    msgType.value = normalizeRouteMsgType(val)
  }
)

/** 页签切换重新加载（旧 :75-77 的 msgType watch） */
watch(msgType, () => {
  void loadData()
})
</script>

<template>
  <div v-loading="loading" class="unread-msg-view">
    <div class="msg-card">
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
            type="primary"
            plain
            :icon="Check"
            title="全部标为已读"
            :disabled="unReadList.length === 0"
            @click="readAll"
          >
            全部标为已读
          </el-button>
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
        <el-empty v-else description="暂无未读消息" :image-size="80" class="list-empty" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.msg-card {
  padding: 22px 26px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.msg-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-soft);
}

.card-title {
  margin: 0 0 8px;
  font-size: var(--font-size-section);
  font-weight: 600;
  color: var(--text);
}

.count-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 18px;
  color: var(--muted);
  font-size: var(--font-size-caption);
}

.count-num {
  color: var(--red);
  font-family: var(--font-family-num);
  font-weight: 700;
}

.header-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.list-box {
  margin-top: 16px;
}

.text-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: var(--radius-button);
  line-height: 1.5;
  cursor: pointer;
  color: var(--text);
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &.odd {
    background-color: var(--surface-2);
  }

  &:hover {
    background-color: var(--blue-pale);
    color: var(--blue);
  }
}

.item-index {
  flex-shrink: 0;
  min-width: 24px;
  padding: 2px 7px;
  border-radius: var(--radius-button);
  background-color: var(--blue-pale);
  color: var(--blue);
  font-family: var(--font-family-num);
  font-size: var(--font-size-mini);
  font-weight: 600;
  text-align: center;
}

.item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-size-small);
}

.item-time {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}

.list-empty {
  padding: 28px 0 20px;
}
</style>
