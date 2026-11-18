<script setup lang="ts">
/**
 * 签署流程详情弹窗（T-0029，签章流程管理页）
 * 对照旧前端：src/views/signatureManagement/SignFlowDetailModal.vue:1-210
 * 差异说明：关联 OA 流程链接改为上抛 open-flow 事件由父组件经纯函数归一化跳转（LI-104-②，
 * 旧组件内自行 window.open('#' + flowPath + wfInstId)）；附件预览/下载同样上抛由父组件统一处理
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { SignAttachItem, SignFlowDetail, SignFlowSigner } from '@/api/signature'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 签章流程详情；为空时渲染空态 */
    detail?: SignFlowDetail | null
  }>(),
  {
    detail: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'preview', fileId: number | string): void
  (e: 'download', fileId: number | string): void
  (e: 'open-flow', payload: { wfId: number | string; wfInstId: number | string }): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/**
 * 签署人列表（旧 SignFlowDetailModal.vue:99 的 items）
 * 铁律④：后端 null→"" 后子表可能是空串，Array.isArray 显式守卫后降级为空列表
 */
const signers = computed<SignFlowSigner[]>(() => {
  const list = props.detail?.signers
  return Array.isArray(list) ? list : []
})

/** 原件附件列表（旧 :105 的 originalAttachList；铁律④：同上 Array.isArray 守卫） */
const originalFiles = computed<SignAttachItem[]>(() => {
  const list = props.detail?.originalAttachList
  return Array.isArray(list) ? list : []
})

/** 已签章附件列表（旧 :119 的 signedAttachList；铁律④：同上 Array.isArray 守卫） */
const signedFiles = computed<SignAttachItem[]>(() => {
  const list = props.detail?.signedAttachList
  return Array.isArray(list) ? list : []
})

/** 关联 OA 流程跳转（上抛父组件，LI-104-② 归一化在 signaturePure 完成） */
function handleOpenFlow() {
  if (props.detail?.wfInstName == null || props.detail.wfInstName === '') return
  emit('open-flow', {
    wfId: props.detail.wfId ?? '',
    wfInstId: props.detail.wfInstId ?? ''
  })
}

/** 空值占位（旧模板直接渲染 undefined 为空白） */
function displayText(value: unknown): string {
  return value == null || value === '' ? '/' : String(value)
}
</script>

<template>
  <OaDialog v-model="visible" title="签署流程详情" width="760px" :show-confirm="false">
    <el-descriptions v-if="detail" :column="2" border>
      <el-descriptions-item label="签署流程主题：">
        {{ displayText(detail.signFlowTitle) }}
      </el-descriptions-item>
      <el-descriptions-item label="签署流程发起人：">
        {{ displayText(detail.flowCreateManName) }}
      </el-descriptions-item>
      <el-descriptions-item label="是否已解约：">
        {{ displayText(detail.rescissionStatus) }}
      </el-descriptions-item>
      <el-descriptions-item label="签署流程状态：">
        {{ displayText(detail.signFlowDescription) }}
      </el-descriptions-item>
      <el-descriptions-item label="签署截止时间：">
        {{ displayText(detail.signFlowExpireTimeStr) }}
      </el-descriptions-item>
      <el-descriptions-item label="签署流程发起时间：">
        {{ displayText(detail.signFlowStartTimeStr) }}
      </el-descriptions-item>
      <el-descriptions-item label="签署流程完结时间：">
        {{ displayText(detail.signFlowFinishTimeStr) }}
      </el-descriptions-item>
      <el-descriptions-item label="关联项目：">
        {{ displayText(detail.projectName) }}
      </el-descriptions-item>
      <el-descriptions-item label="关联OA流程：">
        <el-link v-if="detail.wfInstName" type="primary" underline="never" @click="handleOpenFlow">
          {{ detail.wfInstName }}
        </el-link>
        <span v-else>/</span>
      </el-descriptions-item>
    </el-descriptions>

    <div class="detail-section">
      <div class="detail-section-title">签署方</div>
      <el-table :data="signers" border size="small">
        <el-table-column prop="signOrder" label="签署顺序" width="90" align="center" />
        <el-table-column prop="psnName" label="签署人" min-width="110" show-overflow-tooltip />
        <el-table-column
          prop="accountMobile"
          label="签署人电话"
          min-width="130"
          show-overflow-tooltip
        />
        <el-table-column prop="orgName" label="签署企业" min-width="150" show-overflow-tooltip />
        <el-table-column
          prop="signStatusDesc"
          label="签署状态"
          min-width="110"
          show-overflow-tooltip
        />
        <el-table-column
          prop="statusUpdateTimeStr"
          label="签署时间"
          min-width="160"
          show-overflow-tooltip
        />
      </el-table>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">合同附件</div>
      <template v-if="originalFiles.length">
        <div v-for="(item, index) in originalFiles" :key="`original-${index}`" class="file-item">
          <span class="file-name">原件：{{ item.fileName }}</span>
          <el-button link type="primary" @click="emit('preview', item.fileId ?? '')"
            >预览</el-button
          >
          <el-button link type="primary" @click="emit('download', item.fileId ?? '')"
            >下载</el-button
          >
        </div>
      </template>
      <template v-if="signedFiles.length">
        <div v-for="(item, index) in signedFiles" :key="`signed-${index}`" class="file-item">
          <span class="file-name">已签章附件：{{ item.fileName }}</span>
          <el-button link type="primary" @click="emit('preview', item.fileId ?? '')"
            >预览</el-button
          >
          <el-button link type="primary" @click="emit('download', item.fileId ?? '')"
            >下载</el-button
          >
        </div>
      </template>
      <div v-if="!originalFiles.length && !signedFiles.length" class="file-empty">暂无附件</div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.detail-section {
  margin-top: 16px;
}

.detail-section-title {
  margin-bottom: 8px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  font-size: var(--font-size-small);
}

.file-empty {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
