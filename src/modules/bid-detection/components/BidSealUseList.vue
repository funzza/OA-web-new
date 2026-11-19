<script setup lang="ts">
/**
 * 投标公章使用明细列表（任务卡 T-0030）
 * 对照旧前端 src/views/bid/Detail.vue:198-238（Edit.vue:197-237 同构）
 * - 字段：申请时间 sealUse.applyDate、申请人 sealUse.applyManName、申请部门 sealUse.orgName、
 *   公章名称（sealDescsName 以两个空格拼接，旧 :589-594）、用途说明 sealUse.useDesc
 * - 附件区域 fileInfos：预览 / 下载（旧 onPreview / onDownload）
 */
import type { BidDetectionFileItem, BidSealUseItem } from '@/api/bid-detection'
import { buildSealUseNames } from '../composables/useBidDetectionPure'
import { useBidFileActions } from '../composables/useBidFileActions'

defineProps<{
  sealUses: BidSealUseItem[]
}>()

const { preview, download } = useBidFileActions()

function sealNamesOf(item: BidSealUseItem): string {
  return buildSealUseNames(item)
}

/** 附件 ID 归一（undefined 归一为空串，由 preview/download 内部判空跳过，避免强转） */
function fileIdOf(file: BidDetectionFileItem): number | string {
  return file.fileId ?? ''
}
</script>

<template>
  <div class="bid-seal-use-list">
    <template v-for="(item, index) in sealUses" :key="index">
      <p class="section-title">公章明细（{{ index + 1 }}）</p>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请时间：</label>
            <el-input :model-value="item && item.sealUse && item.sealUse.applyDate" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请人：</label>
            <el-input :model-value="item && item.sealUse && item.sealUse.applyManName" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请部门：</label>
            <el-input :model-value="item && item.sealUse && item.sealUse.orgName" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">公章名称：</label>
            <el-input :model-value="sealNamesOf(item)" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">用途说明：</label>
            <el-input :model-value="item && item.sealUse && item.sealUse.useDesc" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">附件区域</label>
            <div class="file-list">
              <div
                v-for="(file, fileIndex) in (item && item.fileInfos) || []"
                :key="fileIndex"
                class="file-item"
              >
                <span class="file-name" @click="preview(fileIdOf(file))">{{ file.fileName }}</span>
                <el-button link type="primary" size="small" @click="preview(fileIdOf(file))"
                  >预览</el-button
                >
                <el-button link type="primary" size="small" @click="download(fileIdOf(file))"
                  >下载</el-button
                >
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<style scoped lang="scss">
.bid-seal-use-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  margin: 0;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--blue);
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-small);

  .file-name {
    color: var(--text);
    cursor: pointer;
    word-break: break-all;

    &:hover {
      color: var(--blue);
      text-decoration: underline;
    }
  }
}
</style>
