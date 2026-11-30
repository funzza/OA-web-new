<script setup lang="ts">
/**
 * 合同电子签章共享附件区（T-0099 共享组件）
 * 承接 ContractCachetApplyNewView 与 AlterationOfContractView 共用的电子签章附件交互。
 */
import { ref } from 'vue'
import {
  CircleCheck,
  Delete,
  Document,
  Download,
  Link as LinkIcon,
  Plus,
  Upload,
  View
} from '@element-plus/icons-vue'
import type { ContractAttachFileItem, ContractSignAttachItem } from '../../types'
import { hasNonEmptyValue, normalizeSealPositionUrl } from '../../utils/contractManagePure'
import ContractReadonlyAttachList from './ContractReadonlyAttachList.vue'
import ContractSealSelectDialog from './ContractSealSelectDialog.vue'
import ContractSignFlowDetailDialog from './ContractSignFlowDetailDialog.vue'
import {
  formatContractSealNames,
  isContractAttachNoSignNeeded,
  isContractAttachPendingSign,
  isContractAttachSigned,
  useContractSignAttachment
} from './useContractSignAttachment'

const props = withDefaults(
  defineProps<{
    modelValue: ContractSignAttachItem[]
    isFormEdit: boolean
    settingEnableStatus: boolean
    signatory?: string
    canShowSignFlow?: boolean
    canShowFlowSignDetail?: boolean
    wfInstId?: number | string | null
    sessionKey?: number | string | null
    signedAttachs?: ContractAttachFileItem[]
    showSignedSection?: boolean
    signedSectionTitle?: string
  }>(),
  {
    signatory: '',
    canShowSignFlow: false,
    canShowFlowSignDetail: false,
    wfInstId: null,
    sessionKey: undefined,
    signedAttachs: () => [],
    showSignedSection: false,
    signedSectionTitle: '已签章附件'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', list: ContractSignAttachItem[]): void
  (e: 'open-flow', payload: { wfId: number | string; wfInstId: number | string }): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const {
  uploading,
  sealDialogVisible,
  signFlowDialogVisible,
  signFlowLoading,
  signFlowDetail,
  resetSession,
  uploadFilesToAttachList,
  removeAttachAt,
  toggleSignStatus,
  toggleCorporateSeal,
  openSealDialog,
  handleSealConfirmed,
  cancelSeals,
  previewFile,
  downloadFile,
  openPositionUrl,
  openFileSignDetail,
  openFlowSignDetail
} = useContractSignAttachment(
  () => props.modelValue,
  (next) => emit('update:modelValue', next),
  {
    getSessionKey: () => props.sessionKey,
    getWfInstId: () => props.wfInstId
  }
)

function triggerUpload() {
  if (!props.isFormEdit || uploading.value) return
  fileInputRef.value?.click()
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files ? Array.from(target.files) : []
  target.value = ''
  if (files.length === 0) return
  await uploadFilesToAttachList(files)
}

function canShowCorporateSealToggle(item: ContractSignAttachItem): boolean {
  return (
    props.isFormEdit &&
    props.settingEnableStatus &&
    item.disableSignStatus !== true &&
    Boolean(props.signatory && props.signatory.trim() !== '')
  )
}

function canShowFileSignFlow(item: ContractSignAttachItem): boolean {
  return (
    props.canShowSignFlow &&
    props.settingEnableStatus &&
    (item.sealList?.length ?? 0) > 0 &&
    hasNonEmptyValue(item.fileId)
  )
}

defineExpose({
  openFileSignDetail,
  openFlowSignDetail,
  resetSession
})
</script>

<template>
  <div class="contract-sign-attach-section">
    <input
      ref="fileInputRef"
      type="file"
      multiple
      class="hidden-file-input"
      @change="handleFileChange"
    />

    <div class="section-toolbar print-none">
      <el-button
        v-if="isFormEdit"
        type="primary"
        size="small"
        :loading="uploading"
        @click="triggerUpload"
      >
        <el-icon><Upload /></el-icon>
        <span>{{ uploading ? '上传中...' : '上传附件' }}</span>
      </el-button>
      <span v-if="isFormEdit" class="upload-hint">支持按住 Ctrl 多选文件上传</span>
      <el-button
        v-if="canShowFlowSignDetail && settingEnableStatus && hasNonEmptyValue(wfInstId)"
        link
        type="primary"
        size="small"
        @click="openFlowSignDetail(wfInstId)"
      >
        查看单据签章进度
      </el-button>
    </div>

    <div v-if="modelValue.length > 0" class="attach-list">
      <div
        v-for="(item, index) in modelValue"
        :key="`${String(item.fileId ?? index)}-${index}`"
        class="attach-item"
      >
        <div class="attach-main">
          <el-icon class="file-icon"><Document /></el-icon>
          <span
            class="file-name"
            :title="item.fileName"
            @click="previewFile(item.fileId, item.fileName)"
          >
            {{ item.fileName }}
          </span>
          <div class="attach-ops print-none">
            <el-button
              link
              type="primary"
              size="small"
              @click="previewFile(item.fileId, item.fileName)"
            >
              <el-icon><View /></el-icon><span>预览</span>
            </el-button>
            <el-button
              link
              type="primary"
              size="small"
              @click="downloadFile(item.fileId, item.fileName)"
            >
              <el-icon><Download /></el-icon><span>下载</span>
            </el-button>
            <el-button
              v-if="isFormEdit"
              link
              type="danger"
              size="small"
              @click="removeAttachAt(index)"
            >
              <el-icon><Delete /></el-icon><span>删除</span>
            </el-button>
            <el-button
              v-if="isFormEdit && settingEnableStatus && !item.disableSignStatus"
              link
              type="primary"
              size="small"
              @click="openSealDialog(index)"
            >
              <el-icon><Plus /></el-icon><span>选择我方用印</span>
            </el-button>
            <el-button
              v-if="settingEnableStatus && normalizeSealPositionUrl(item.sealPositionUrl)"
              link
              type="primary"
              size="small"
              @click="openPositionUrl(item.sealPositionUrl)"
            >
              <el-icon><LinkIcon /></el-icon><span>签章辅助定位</span>
            </el-button>
            <el-button
              v-if="canShowFileSignFlow(item)"
              link
              type="primary"
              size="small"
              @click="openFileSignDetail(item.fileId)"
            >
              查看签章进度
            </el-button>
          </div>
        </div>

        <div v-if="settingEnableStatus" class="attach-meta">
          <div v-if="isFormEdit" class="sign-toggles print-none">
            <button
              type="button"
              class="toggle-chip"
              :class="{ active: item.disableSignStatus === true }"
              @click="toggleSignStatus(index, true)"
            >
              {{ item.disableSignStatus ? '☑' : '☐' }} 无需盖章
            </button>
            <button
              type="button"
              class="toggle-chip"
              :class="{ active: item.disableSignStatus !== true }"
              @click="toggleSignStatus(index, false)"
            >
              {{ item.disableSignStatus ? '☐' : '☑' }} 需要盖章
            </button>
            <button
              v-if="canShowCorporateSealToggle(item)"
              type="button"
              class="toggle-chip"
              :class="{ active: item.corporateSeal === true }"
              @click="toggleCorporateSeal(index, !item.corporateSeal)"
            >
              {{ item.corporateSeal ? '☑' : '☐' }} 需盖对方法人章
            </button>
          </div>

          <span
            v-if="isContractAttachSigned(item, settingEnableStatus)"
            class="status-tag status-signed"
          >
            <el-icon><CircleCheck /></el-icon><span>已完成线上签章</span>
          </span>
          <span
            v-else-if="isContractAttachPendingSign(item, settingEnableStatus)"
            class="status-tag status-pending"
          >
            未完成签章
          </span>
          <span
            v-else-if="isContractAttachNoSignNeeded(item, settingEnableStatus)"
            class="status-tag status-muted"
          >
            无需签章
          </span>
          <span v-if="formatContractSealNames(item)" class="seal-summary">
            用印列表：【{{ formatContractSealNames(item) }}】
          </span>
        </div>
      </div>
    </div>
    <div v-else class="empty-tip">暂无附件</div>

    <div v-if="showSignedSection && settingEnableStatus" class="signed-section">
      <div class="signed-title">{{ signedSectionTitle }}</div>
      <ContractReadonlyAttachList :files="signedAttachs" empty-text="暂无已签章附件" />
    </div>

    <ContractSealSelectDialog
      v-model="sealDialogVisible"
      @confirm="handleSealConfirmed"
      @cancel="cancelSeals"
    />

    <ContractSignFlowDetailDialog
      v-model="signFlowDialogVisible"
      :detail="signFlowDetail"
      :loading="signFlowLoading"
      @preview="previewFile"
      @download="downloadFile"
      @open-flow="emit('open-flow', $event)"
    />
  </div>
</template>

<style scoped lang="scss">
.contract-sign-attach-section {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hidden-file-input {
  display: none;
}
.section-toolbar,
.attach-main,
.attach-ops,
.attach-meta,
.sign-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.upload-hint,
.empty-tip {
  font-size: var(--font-size-mini);
  color: var(--muted);
}
.attach-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.attach-item {
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background-color: var(--surface-2);
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.file-icon {
  color: var(--attachment-item-icon);
  flex-shrink: 0;
}
.file-name {
  flex: 1;
  min-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-size-small);
  color: var(--text);
  cursor: pointer;
  &:hover {
    color: var(--blue);
  }
}
.attach-meta {
  font-size: var(--font-size-mini);
}
.toggle-chip {
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background-color: var(--card);
  color: var(--text-2);
  font-size: var(--font-size-mini);
  padding: 2px 8px;
  cursor: pointer;
  &.active {
    border-color: var(--green);
    background-color: var(--green-soft);
    color: var(--green);
    font-weight: 600;
  }
}
.status-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  &.status-signed {
    color: var(--green);
    font-weight: 600;
  }
  &.status-pending {
    color: var(--warn);
  }
  &.status-muted {
    color: var(--muted);
  }
}
.seal-summary {
  color: var(--text-2);
}
.signed-section {
  border-top: 1px dashed var(--line);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.signed-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}
@media print {
  .print-none {
    display: none !important;
  }
}
</style>
