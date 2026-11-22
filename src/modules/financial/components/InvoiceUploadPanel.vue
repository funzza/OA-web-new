<script setup lang="ts">
/**
 * 发票查验上传与处理进度面板（T-0024，发票查验页左侧）
 * 对照旧前端：src/views/financialManagement/InvoiceVerification.vue:5-77
 * 纯展示组件：上传区、文件队列与三阶段进度，交互经 emit 交还视图层
 * LI-091 关联：清空队列由视图层将 unSupportFileList 重置为 []（旧误赋空串）
 */
import { CircleCheck, CircleClose, Upload } from '@element-plus/icons-vue'
import type { InvoiceProcessStages, InvoiceQueueFile } from '../types'

withDefaults(
  defineProps<{
    /** 上传队列文件 */
    fileList: InvoiceQueueFile[]
    /** 处理中（禁用上传与按钮，防重复提交） */
    processing: boolean
    /** 三阶段进度；未开始为 null */
    stages: InvoiceProcessStages | null
    /** 总进度百分比 */
    totalProgress: number
    /** 总进度状态：100 为 success，否则空串 */
    processingStatus?: '' | 'success'
  }>(),
  {
    fileList: () => [],
    processing: false,
    stages: null,
    totalProgress: 0,
    processingStatus: ''
  }
)

const emit = defineEmits<{
  (e: 'add-files', file: { raw?: File }): void
  (e: 'remove-file', index: number): void
  (e: 'clear-all'): void
  (e: 'start-processing'): void
}>()

/** 文件选择/拖入变化：交还视图层处理（el-upload on-change 首个参数为文件对象） */
function handleUploadChange(file: { raw?: File }) {
  emit('add-files', file)
}
</script>

<template>
  <div class="upload-panel">
    <el-card class="panel-card">
      <template #header>
        <div class="card-header">
          <h3>
            <el-icon><Upload /></el-icon> 批量上传
          </h3>
          <div class="controls">
            <el-button :disabled="processing" @click="emit('clear-all')">清空队列</el-button>
            <el-button
              type="primary"
              :disabled="!fileList.length || processing"
              :loading="processing"
              @click="emit('start-processing')"
            >
              开始处理
            </el-button>
          </div>
        </div>
      </template>

      <el-upload
        drag
        multiple
        :auto-upload="false"
        :show-file-list="false"
        :disabled="processing"
        class="uploader"
        :on-change="handleUploadChange"
      >
        <div class="drop-zone">
          <el-icon class="drop-icon"><Upload /></el-icon>
          <p>拖放文件或点击选择</p>
          <p class="tip">支持PDF/OFD/图片，单文件≤4MB</p>
        </div>
      </el-upload>

      <div v-for="(file, index) in fileList" :key="String(file.fileId ?? index)" class="file-item">
        <div class="file-info">
          <span class="index">{{ index + 1 }}.</span>
          <el-tooltip :content="String(file.fileName ?? '')">
            <span class="name">{{ file.fileName }}</span>
          </el-tooltip>
          <el-icon
            v-if="!file.verifiedStatus && !processing"
            class="delete-btn"
            @click.stop="emit('remove-file', index)"
          >
            <CircleClose />
          </el-icon>
          <el-icon
            v-else-if="file.verifiedStatus === 'success'"
            class="status-badge status-success"
          >
            <CircleCheck />
          </el-icon>
          <el-icon v-else-if="file.verifiedStatus === 'error'" class="status-badge status-error">
            <CircleClose />
          </el-icon>
        </div>
      </div>
    </el-card>

    <el-card class="panel-card progress-card">
      <div class="overall-progress">
        <h4>处理进度</h4>
        <el-progress :percentage="totalProgress" :status="processingStatus" :stroke-width="16" />
        <div v-if="stages" class="stage-progress">
          <div v-for="(stage, key) in stages" :key="key" class="stage">
            <span class="label">{{ stage.label }}</span>
            <el-progress :percentage="stage.progress" :stroke-width="10" />
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.upload-panel {
  min-width: 0;
}

.panel-card {
  border-radius: var(--radius-card);

  & + .panel-card {
    margin-top: 16px;
  }
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  h3 {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
  }

  .controls {
    display: flex;
    gap: 8px;
  }
}

.uploader {
  :deep(.el-upload-dragger) {
    padding: 18px;
    border-color: var(--attachment-border);
    background-color: var(--attachment-bg);
  }
}

.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--muted);

  p {
    margin: 0;
    font-size: var(--font-size-small);
  }

  .tip {
    font-size: var(--font-size-mini);
    color: var(--attachment-icon);
  }

  .drop-icon {
    font-size: 28px;
    color: var(--blue);
  }
}

.file-item {
  padding: 8px 0;
  border-bottom: 1px solid var(--divider-color);

  .file-info {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: var(--font-size-small);
    color: var(--text);

    .index {
      color: var(--muted);
    }

    .name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .delete-btn {
      cursor: pointer;
      color: var(--red);

      &:hover {
        color: var(--red-dark-2);
      }
    }

    .status-badge {
      font-size: var(--font-size-medium);
    }

    .status-success {
      color: var(--green);
    }

    .status-error {
      color: var(--red);
    }
  }
}

.overall-progress {
  h4 {
    margin: 0 0 10px;
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--text);
  }
}

.stage-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;

  .stage {
    display: flex;
    align-items: center;
    gap: 10px;

    .label {
      width: 40px;
      flex-shrink: 0;
      font-size: var(--font-size-mini);
      color: var(--muted);
    }

    :deep(.el-progress) {
      flex: 1;
    }
  }
}
</style>
