<script setup lang="ts">
/**
 * 签署流程详情弹窗（员工入职 / 员工合同签署共用，只读展示）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 旧 StaffContractSignApply.vue:217-233 内嵌 signatureManagement/SignFlowDetailModal.vue，
 *   由 showSignFlowDetailByFileId（:720-730）与 showSignFlowDetail（:975-988）两个入口赋值；
 * - 展示结构参考本仓 src/modules/signature/components/SignFlowDetailDialog.vue（T-0029）
 *   与旧 SignFlowDetailModal.vue:13-101 的字段口径（签署流程主题/发起人/状态/起止时间/签署方）。
 * 说明：本组件为流程表单侧只读复用，故在分片目录内自建，不修改 src/modules/signature/**；
 *       附件预览/下载上抛父组件统一处理（与 OaAttachmentUpload 同口径）。
 */
import { computed } from 'vue'
import { ensureArray } from '@/core/utils/safeArray'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { SignAttachItem, SignFlowDetail, SignFlowSigner } from '@/api/signature'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 签章流程详情；为空时渲染空态 */
    detail?: SignFlowDetail | null
  }>(),
  { detail: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'preview', fileId: number | string): void
  (e: 'download', fileId: number | string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 签署方列表（旧 SignFlowDetailModal.vue:169-176 signerFields） */
const signers = computed<SignFlowSigner[]>(() => ensureArray<SignFlowSigner>(props.detail?.signers))
/** 原件附件（旧 :105 originalAttachList） */
const originalFiles = computed<SignAttachItem[]>(() =>
  ensureArray<SignAttachItem>(props.detail?.originalAttachList)
)
/** 已签章附件（旧 :119 signedAttachList） */
const signedFiles = computed<SignAttachItem[]>(() =>
  ensureArray<SignAttachItem>(props.detail?.signedAttachList)
)

/** 空值占位（旧模板直接渲染 undefined 为空白，此处归一为 /） */
function displayText(value: unknown): string {
  return value === null || value === undefined || value === '' ? '/' : String(value)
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
        {{ displayText(detail.wfInstName) }}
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
      <div v-for="(item, index) in originalFiles" :key="`original-${index}`" class="file-item">
        <span class="file-name">原件：{{ item.fileName }}</span>
        <el-button link type="primary" @click="emit('preview', item.fileId ?? '')">预览</el-button>
        <el-button link type="primary" @click="emit('download', item.fileId ?? '')">下载</el-button>
      </div>
      <div v-for="(item, index) in signedFiles" :key="`signed-${index}`" class="file-item">
        <span class="file-name">已签章附件：{{ item.fileName }}</span>
        <el-button link type="primary" @click="emit('preview', item.fileId ?? '')">预览</el-button>
        <el-button link type="primary" @click="emit('download', item.fileId ?? '')">下载</el-button>
      </div>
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
