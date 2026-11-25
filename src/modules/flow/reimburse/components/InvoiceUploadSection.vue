<template>
  <div v-if="isFormEdit" class="invoice-upload-section print-none">
    <div class="compress-tips-bar">
      <span>如果发票图片太大（超过4M），建议先使用在线工具压缩一下：</span>
      <a
        href="https://www.bejson.com/ui/compress_img/"
        target="_blank"
        rel="noopener noreferrer"
        @click.prevent="handleOpenExternal('https://www.bejson.com/ui/compress_img/')"
        >在线压缩图片1</a
      >
      <a
        href="https://www.iloveimg.com/zh-cn/compress-image"
        target="_blank"
        rel="noopener noreferrer"
        @click.prevent="handleOpenExternal('https://www.iloveimg.com/zh-cn/compress-image')"
        >在线压缩图片2</a
      >
      <a
        href="https://imageresizer.com/zh"
        target="_blank"
        rel="noopener noreferrer"
        @click.prevent="handleOpenExternal('https://imageresizer.com/zh')"
        >在线压缩图片3</a
      >
    </div>

    <el-row :gutter="16" class="upload-main-row">
      <el-col :xs="24" :md="8" class="uploader-col">
        <el-upload
          drag
          multiple
          :auto-upload="false"
          :show-file-list="false"
          :on-change="handleFileSelected"
          class="invoice-uploader"
        >
          <div class="upload-dragger-inner">
            <el-icon class="upload-icon"><UploadFilled /></el-icon>
            <div class="upload-tip-main">拖拽发票文件到此处或点击上传</div>
            <div class="upload-tip-sub">支持PDF/OFD/图片格式，单文件≤10MB</div>
          </div>
        </el-upload>

        <div class="uploader-actions">
          <el-button
            type="primary"
            plain
            :disabled="invoices.length === 0"
            class="btn-remove-invalid"
            @click="$emit('remove-invalid')"
          >
            删除无效发票
          </el-button>
          <el-button
            :disabled="invoices.length === 0"
            class="btn-clear-all"
            @click="$emit('clear-all')"
          >
            删除所有发票
          </el-button>
        </div>
      </el-col>

      <el-col :xs="24" :md="16" class="result-col">
        <div v-if="invoices.length > 0" class="verification-table-wrap">
          <el-table :data="invoices" stripe border size="small" class="verification-table">
            <el-table-column
              prop="fileName"
              label="发票文件名"
              min-width="160"
              show-overflow-tooltip
            />
            <el-table-column label="核验结果" width="120" align="center">
              <template #default="{ row }">
                <el-tag
                  :type="row.manualVerificationRequired ? 'warning' : row.status?.type || 'danger'"
                  size="small"
                  effect="dark"
                  class="cursor-pointer"
                  @click="onShowDetail(row)"
                >
                  <el-icon v-if="row.manualVerificationRequired"><Warning /></el-icon>
                  <el-icon v-else-if="row.status?.type === 'success'"><Check /></el-icon>
                  <el-icon v-else><CircleClose /></el-icon>
                  <span>{{
                    row.verificationResultMsg || (row.verificationStatus ? '核验通过' : '未通过')
                  }}</span>
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="amountTotal" label="发票金额" width="100" align="right">
              <template #default="{ row }">
                <span>¥{{ Number(row.amountTotal || 0).toFixed(2) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="已分配额度" width="100" align="right">
              <template #default="{ row }">
                <span>¥{{ Number(row.allocatedAmount || 0).toFixed(2) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="70" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="onShowDetail(row)">
                  详情
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="invoice-stats-bar">
            <span class="stats-total"
              >已上传：{{ stats.total }}（¥{{ stats.totalAmount.toFixed(2) }}元）</span
            >
            <el-tag type="success" size="small" effect="plain"
              >可用：{{ stats.usableCount }}（¥{{ stats.usableAmount.toFixed(2) }}元）</el-tag
            >
            <el-tag type="warning" size="small" effect="plain"
              >需人工核验：{{ stats.manualCount }}（¥{{ stats.manualAmount.toFixed(2) }}元）</el-tag
            >
            <el-tag type="danger" size="small" effect="plain"
              >不可用：{{ stats.unusableCount }}（¥{{ stats.unusableAmount.toFixed(2) }}元）</el-tag
            >
          </div>
        </div>
        <div v-else class="empty-upload-placeholder">
          暂未上传发票，请从左侧选择或拖拽发票文件上传进行核验
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { UploadFilled, Warning, Check, CircleClose } from '@element-plus/icons-vue'
import { ElMessage, type UploadFile } from 'element-plus'
import { openExternalUrl } from '@/core/platform'
import type { ReimburseInvoiceItem, InvoiceUploadStats } from '../types'

defineProps<{
  invoices: ReimburseInvoiceItem[]
  stats: InvoiceUploadStats
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'add-file', file: File): void
  (e: 'remove-invalid'): void
  (e: 'clear-all'): void
  (e: 'show-detail', invoice: ReimburseInvoiceItem): void
}>()

function handleFileSelected(uploadFile: UploadFile) {
  if (uploadFile.raw) {
    emit('add-file', uploadFile.raw)
  }
}

function onShowDetail(row: unknown) {
  emit('show-detail', row as ReimburseInvoiceItem)
}

async function handleOpenExternal(url: string) {
  try {
    const opened = await openExternalUrl(url)
    if (!opened) {
      ElMessage.warning('无法打开外部链接，请检查浏览器拦截设置或手动访问')
    }
  } catch {
    ElMessage.warning('打开外部链接失败，请稍后重试')
  }
}
</script>

<style scoped lang="scss">
.invoice-upload-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background-color: var(--attachment-bg);
  border: 1px dashed var(--attachment-border);
  border-radius: var(--radius-card);
}

.compress-tips-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: var(--font-size-small);
  color: var(--muted);

  a {
    color: var(--blue);
    text-decoration: underline;

    &:hover {
      color: var(--blue-hover);
    }
  }
}

.upload-main-row {
  align-items: stretch;
}

.uploader-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.invoice-uploader {
  width: 100%;

  :deep(.el-upload-dragger) {
    width: 100%;
    padding: 20px 10px;
    background-color: var(--card);
    border: 1px dashed var(--input-border);
    border-radius: var(--radius-card);

    &:hover {
      border-color: var(--blue);
    }
  }
}

.upload-dragger-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;

  .upload-icon {
    font-size: 36px;
    color: var(--attachment-icon);
  }

  .upload-tip-main {
    font-size: var(--font-size-small);
    color: var(--text);
  }

  .upload-tip-sub {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.uploader-actions {
  display: flex;
  gap: 10px;

  .btn-clear-all {
    color: var(--red);
    border-color: var(--red-light-5);
    background-color: var(--red-light-9);
  }
}

.result-col {
  display: flex;
  flex-direction: column;
}

.verification-table-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cursor-pointer {
  cursor: pointer;
}

.invoice-stats-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  font-size: var(--font-size-small);
  color: var(--text);

  .stats-total {
    font-weight: 500;
  }
}

.empty-upload-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 140px;
  color: var(--muted);
  font-size: var(--font-size-small);
  border: 1px dashed var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}
</style>
