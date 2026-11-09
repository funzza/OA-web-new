<script setup lang="ts">
/**
 * 三合一信息详情视图（任务卡 T-0020，/info/detail）
 * 对照旧前端：src/views/info/detail/Index.vue:1-71（三个模式区块）、:86-144（计算与加载）
 * LI-087 落实：旧代码仅监听 msgId（:96-103）导致 wfInstId / infoModId 变化不刷新，
 * 新实现监听 route.query.wfInstId / infoModId / msgId 任一变化即重新加载
 * LI-034 落实：正文只读统一走纯 HTML 渲染 + Quill 兼容样式（不复刻旧 Quill :readonly 失效缺陷）
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import {
  getInfoDetailApi,
  getInfoModApi,
  getMsgApi,
  type InfoDetailData,
  type InfoModItem,
  type MsgDetailItem
} from '@/api/info'
import { listUnreadMsgApi } from '@/api/msg'
import {
  formatImportance,
  formatOrgNames,
  formatReceivesInfo,
  resolveInfoDetailMode
} from '../composables/infoPure'
import type { InfoDetailMode } from '../types'
import '../components/quill-compat.css'

const route = useRoute()

const loading = ref(false)
const mode = ref<InfoDetailMode>('none')
const infoDetail = ref<InfoDetailData>({})
const modDetail = ref<InfoModItem>({})
const msgDetail = ref<MsgDetailItem>({})

/** 信息详情的正文与附件（旧 :18 与 :20-29） */
const infoBody = computed(() => infoDetail.value?.info?.infoDetail || '')
const infoAttachments = computed<UploadedFileItem[]>(() => infoDetail.value?.fileInfos ?? [])

/** 模板详情的正文与附件（旧 :34 与 :36-45） */
const modBody = computed(() => modDetail.value?.infoDetail || '')
const modAttachments = computed<UploadedFileItem[]>(() => modDetail.value?.attachs ?? [])

/** 寻呼详情的正文与附件（旧 :58 与 :60-69） */
const msgBody = computed(() => msgDetail.value?.msgDetail || '')
const msgAttachments = computed<UploadedFileItem[]>(() => msgDetail.value?.attachs ?? [])

async function init() {
  const resolution = resolveInfoDetailMode(route.query)
  mode.value = resolution.mode
  if (resolution.mode === 'none') {
    infoDetail.value = {}
    modDetail.value = {}
    msgDetail.value = {}
    return
  }

  loading.value = true
  try {
    if (resolution.mode === 'info') {
      const res = await getInfoDetailApi({ wfInstId: resolution.id })
      infoDetail.value = res ?? {}
    } else if (resolution.mode === 'mod') {
      const res = await getInfoModApi(resolution.id)
      modDetail.value = res ?? {}
    } else {
      const res = await getMsgApi(resolution.id)
      msgDetail.value = res ?? {}
      // 旧 :138 拉取详情后刷新未读消息（驱动顶栏未读计数）
      void listUnreadMsgApi('')
    }
  } catch {
    // 失败提示由 http 拦截器统一处理，保持各模式数据为空
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void init()
})

// LI-087：三个查询参数任一变化均重新加载
watch(
  () => [route.query.wfInstId, route.query.infoModId, route.query.msgId],
  () => {
    void init()
  }
)
</script>

<template>
  <div v-loading="loading" class="info-detail-view">
    <!-- 信息详情（wfInstId） -->
    <template v-if="mode === 'info'">
      <div class="detail-card card">
        <h3 class="detail-title">{{ infoDetail.info?.infoTitle }}</h3>
        <p class="detail-meta">
          重要程度：{{ formatImportance(infoDetail.wfBaseMsg?.importance) || '-' }}
        </p>
        <p class="detail-meta">信息类型：{{ infoDetail.info?.bigCateName }}</p>
        <p class="detail-meta">发布人：{{ infoDetail.info?.issueManName }}</p>
        <p class="detail-meta">时间：{{ infoDetail.info?.createTime }}</p>
        <p class="detail-meta">接收部门：{{ formatOrgNames(infoDetail.orgs as never) || '-' }}</p>
        <div v-if="infoBody" class="detail-body oa-rich-text-readonly" v-html="infoBody" />
      </div>

      <div v-if="infoAttachments.length > 0" class="detail-card card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="infoAttachments" readonly title="附件列表" />
      </div>
    </template>

    <!-- 模板详情（infoModId） -->
    <template v-else-if="mode === 'mod'">
      <div class="detail-card card">
        <div v-if="modBody" class="detail-body oa-rich-text-readonly" v-html="modBody" />
      </div>

      <div v-if="modAttachments.length > 0" class="detail-card card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="modAttachments" readonly title="附件列表" />
      </div>
    </template>

    <!-- 寻呼消息详情（msgId） -->
    <template v-else-if="mode === 'msg'">
      <div class="detail-card card">
        <p class="detail-meta">
          主题：<span class="msg-title">{{ msgDetail.msgTitle }}</span>
        </p>
        <p class="detail-meta">发送人：{{ msgDetail.fromUserName }}</p>
        <p class="detail-meta">时间：{{ msgDetail.sendTime }}</p>
        <p class="detail-meta">
          接收人：{{ formatReceivesInfo(msgDetail.receivesInfo as never) || '-' }}
        </p>
        <div v-if="msgBody" class="detail-body oa-rich-text-readonly" v-html="msgBody" />
      </div>

      <div v-if="msgAttachments.length > 0" class="detail-card card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="msgAttachments" readonly title="附件列表" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.detail-card {
  margin-bottom: 16px;
  padding: 20px 24px;
}

.detail-title {
  margin: 4px 0 16px;
  text-align: center;
  font-size: var(--font-size-base);
  font-weight: 700;
  color: var(--text);
}

.detail-meta {
  margin: 0 0 8px;
  color: var(--text);
  font-size: var(--font-size-small);
}

.msg-title {
  font-weight: 700;
}

.detail-body {
  margin-top: 16px;
  padding: 15px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  color: var(--text);
  font-size: var(--font-size-small);
}

.attachment-title {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}
</style>
