<script setup lang="ts">
/**
 * 合同签署流程详情弹窗（T-0099 共享只读弹窗）
 * 对照旧 SignFlowDetailModal.vue:1-210，支持单据级与附件级签章进度查询展示，
 * 附件预览/下载与关联 OA 流程跳转统一通过事件上抛由父组件经平台适配器安全执行。
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { SignAttachItem, SignFlowDetail, SignFlowSigner } from '@/api/signature'
import { hasNonEmptyValue } from '../../utils/contractManagePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    detail?: SignFlowDetail | null
    loading?: boolean
  }>(),
  {
    detail: null,
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'preview', fileId: number | string, fileName?: string): void
  (e: 'download', fileId: number | string, fileName?: string): void
  (e: 'open-flow', payload: { wfId: number | string; wfInstId: number | string }): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const signers = computed<SignFlowSigner[]>(() => {
  const list = props.detail?.signers
  return Array.isArray(list) ? list : []
})

const originalFiles = computed<SignAttachItem[]>(() => {
  const list = props.detail?.originalAttachList
  return Array.isArray(list) ? list : []
})

const signedFiles = computed<SignAttachItem[]>(() => {
  const list = props.detail?.signedAttachList
  return Array.isArray(list) ? list : []
})

function displayText(value: unknown): string {
  return hasNonEmptyValue(value) ? String(value) : '/'
}

function handleOpenFlow() {
  if (!props.detail || !hasNonEmptyValue(props.detail.wfInstId)) return
  emit('open-flow', {
    wfId: hasNonEmptyValue(props.detail.wfId) ? props.detail.wfId : '',
    wfInstId: props.detail.wfInstId
  })
}
</script>

<template>
  <OaDialog v-model="visible" title="签署流程详情" width="760px" :show-confirm="false">
    <div v-loading="loading">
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
        <el-descriptions-item label="关联OA流程：" :span="2">
          <el-link
            v-if="hasNonEmptyValue(detail.wfInstName) && hasNonEmptyValue(detail.wfInstId)"
            type="primary"
            underline="never"
            @click="handleOpenFlow"
          >
            {{ detail.wfInstName }}
          </el-link>
          <span v-else>{{ displayText(detail.wfInstName) }}</span>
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
        <div
          v-for="(item, index) in originalFiles"
          :key="`original-${String(item.fileId ?? index)}`"
          class="file-item"
        >
          <span class="file-name">原件：{{ item.fileName || '未命名附件' }}</span>
          <el-button
            v-if="hasNonEmptyValue(item.fileId)"
            link
            type="primary"
            @click="emit('preview', item.fileId, item.fileName)"
          >
            预览
          </el-button>
          <el-button
            v-if="hasNonEmptyValue(item.fileId)"
            link
            type="primary"
            @click="emit('download', item.fileId, item.fileName)"
          >
            下载
          </el-button>
        </div>

        <div
          v-for="(item, index) in signedFiles"
          :key="`signed-${String(item.fileId ?? index)}`"
          class="file-item"
        >
          <span class="file-name">已签章附件：{{ item.fileName || '未命名附件' }}</span>
          <el-button
            v-if="hasNonEmptyValue(item.fileId)"
            link
            type="primary"
            @click="emit('preview', item.fileId, item.fileName)"
          >
            预览
          </el-button>
          <el-button
            v-if="hasNonEmptyValue(item.fileId)"
            link
            type="primary"
            @click="emit('download', item.fileId, item.fileName)"
          >
            下载
          </el-button>
        </div>

        <div v-if="originalFiles.length === 0 && signedFiles.length === 0" class="file-empty">
          暂无附件
        </div>
      </div>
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
