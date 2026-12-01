<script setup lang="ts">
/**
 * 三合一信息详情视图（任务卡 T-0020，/info/detail）
 * LI-087 落实：旧实现仅监听 msgId 导致 wfInstId / infoModId 变化不刷新，
 * 新实现监听 route.query.wfInstId / infoModId / msgId 任一变化即重新加载
 * LI-034 落实：正文只读统一走纯 HTML 渲染 + Quill 兼容样式（不复刻旧 Quill :readonly 失效缺陷）
 * T-0062 落实：
 * - 三处富文本正文统一接入 sanitizeHtml 净化后再渲染（收敛裸 v-html 的 XSS 面）
 * - init() 入口先全量重置三个模式的详情数据，修复 route.query 跨模式切换时
 *   旧模式标题/正文/附件残留在 DOM 的缺陷
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import { navigateBack } from '@/core/platform'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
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
const router = useRouter()

/** 返回上一页；无历史记录时按当前模式回退对应列表页 */
async function handleGoBack() {
  const fallbackPath =
    mode.value === 'mod' ? '/info/mod' : mode.value === 'msg' ? '/info/commmanage' : '/info/index'
  await navigateBack(router, fallbackPath)
}

const detailRootRef = ref<HTMLElement | null>(null)
const loading = ref(false)
const loadError = ref<string | boolean>(false)
const mode = ref<InfoDetailMode>('none')
const infoDetail = ref<InfoDetailData>({})
const modDetail = ref<InfoModItem>({})
const msgDetail = ref<MsgDetailItem>({})

/** 信息详情的正文与附件 */
const infoBody = computed(() => infoDetail.value?.info?.infoDetail || '')
const infoAttachments = computed<UploadedFileItem[]>(() =>
  Array.isArray(infoDetail.value?.fileInfos) ? infoDetail.value.fileInfos : []
)

/** 模板详情的正文与附件 */
const modBody = computed(() => modDetail.value?.infoDetail || '')
const modAttachments = computed<UploadedFileItem[]>(() =>
  Array.isArray(modDetail.value?.attachs) ? modDetail.value.attachs : []
)

/** 寻呼详情的正文与附件 */
const msgBody = computed(() => msgDetail.value?.msgDetail || '')
const msgAttachments = computed<UploadedFileItem[]>(() =>
  Array.isArray(msgDetail.value?.attachs) ? msgDetail.value.attachs : []
)

// T-0083（SEC-001）：将三类只读正文内的历史 /dlid/{id}/1 图片经 Header 鉴权水合为会话内 blob: URL
useProtectedRichHtmlHydrator(detailRootRef, [mode, infoBody, modBody, msgBody])

async function init() {
  // T-0062：入口先全量重置三个模式的详情数据，杜绝跨模式切换或接口异常时的旧数据残留
  infoDetail.value = {}
  modDetail.value = {}
  msgDetail.value = {}
  loadError.value = false

  const resolution = resolveInfoDetailMode(route.query)
  mode.value = resolution.mode
  if (resolution.mode === 'none') return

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
  } catch (error) {
    loadError.value =
      error instanceof Error && error.message.trim()
        ? error.message.trim()
        : '公告详情加载失败，请稍后重试'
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
  <div ref="detailRootRef" v-loading="loading" class="info-detail-view">
    <div class="detail-topbar">
      <el-button :icon="ArrowLeft" @click="handleGoBack">返回</el-button>
    </div>

    <div v-if="mode === 'none'" class="detail-card">
      <OaErrorState
        variant="missing-param"
        title="未指定公告单据"
        description="缺少公告参数，请从信息列表选择后查看"
        show-back
        back-text="返回信息列表"
        @back="handleGoBack"
      />
    </div>

    <div v-else-if="loadError && !loading" class="detail-card">
      <OaErrorState
        variant="error"
        title="公告详情加载失败"
        :description="typeof loadError === 'string' ? loadError : undefined"
        show-back
        back-text="返回信息列表"
        @retry="init"
        @back="handleGoBack"
      />
    </div>

    <!-- 信息详情（wfInstId） -->
    <template v-else-if="mode === 'info'">
      <div class="detail-card">
        <h3 class="detail-title">{{ infoDetail.info?.infoTitle }}</h3>
        <div class="detail-meta-panel">
          <p class="detail-meta">
            <span class="meta-label">重要程度：</span>
            <span class="meta-val">{{
              formatImportance(infoDetail.wfBaseMsg?.importance) || '-'
            }}</span>
          </p>
          <p class="detail-meta">
            <span class="meta-label">信息类型：</span>
            <span class="meta-val">{{ infoDetail.info?.bigCateName || '-' }}</span>
          </p>
          <p class="detail-meta">
            <span class="meta-label">发布人：</span>
            <span class="meta-val">{{ infoDetail.info?.issueManName || '-' }}</span>
          </p>
          <p class="detail-meta">
            <span class="meta-label">时间：</span>
            <span class="meta-val">{{ infoDetail.info?.createTime || '-' }}</span>
          </p>
          <p class="detail-meta detail-meta-wide">
            <span class="meta-label">接收部门：</span>
            <span class="meta-val">{{ formatOrgNames(infoDetail.orgs) || '-' }}</span>
          </p>
        </div>
        <div
          v-if="infoBody"
          class="detail-body oa-rich-text-readonly"
          v-html="sanitizeHtml(infoBody)"
        />
      </div>

      <div v-if="infoAttachments.length > 0" class="detail-card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="infoAttachments" readonly title="附件列表" />
      </div>
    </template>

    <!-- 模板详情（infoModId） -->
    <template v-else-if="mode === 'mod'">
      <div class="detail-card">
        <div
          v-if="modBody"
          class="detail-body oa-rich-text-readonly"
          v-html="sanitizeHtml(modBody)"
        />
      </div>

      <div v-if="modAttachments.length > 0" class="detail-card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="modAttachments" readonly title="附件列表" />
      </div>
    </template>

    <!-- 寻呼消息详情（msgId） -->
    <template v-else-if="mode === 'msg'">
      <div class="detail-card">
        <div class="detail-meta-panel">
          <p class="detail-meta detail-meta-wide">
            <span class="meta-label">主题：</span>
            <span class="msg-title">{{ msgDetail.msgTitle }}</span>
          </p>
          <p class="detail-meta">
            <span class="meta-label">发送人：</span>
            <span class="meta-val">{{ msgDetail.fromUserName || '-' }}</span>
          </p>
          <p class="detail-meta">
            <span class="meta-label">时间：</span>
            <span class="meta-val">{{ msgDetail.sendTime || '-' }}</span>
          </p>
          <p class="detail-meta detail-meta-wide">
            <span class="meta-label">接收人：</span>
            <span class="meta-val">{{ formatReceivesInfo(msgDetail.receivesInfo) || '-' }}</span>
          </p>
        </div>
        <div
          v-if="msgBody"
          class="detail-body oa-rich-text-readonly"
          v-html="sanitizeHtml(msgBody)"
        />
      </div>

      <div v-if="msgAttachments.length > 0" class="detail-card">
        <h5 class="attachment-title">附件</h5>
        <OaAttachmentUpload :model-value="msgAttachments" readonly title="附件列表" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 14px;
}

.detail-card {
  margin-bottom: 16px;
  padding: 24px 28px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.detail-title {
  margin: 0 0 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line-soft);
  text-align: center;
  font-size: var(--font-size-section);
  font-weight: 700;
  color: var(--text);
}

.detail-meta-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px 20px;
  padding: 14px 18px;
  background-color: var(--surface-2);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-tile);
}

.detail-meta {
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-small);
  line-height: 1.6;
}

.detail-meta-wide {
  grid-column: 1 / -1;
}

.meta-label {
  color: var(--muted);
}

.meta-val {
  color: var(--text);
  font-weight: 500;
}

.msg-title {
  font-weight: 700;
  color: var(--text);
}

.detail-body {
  margin-top: 18px;
  padding: 20px 22px;
  background-color: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-tile);
  color: var(--text);
  font-size: var(--font-size-small);
  line-height: var(--line-height-base);
}

.attachment-title {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}
</style>
