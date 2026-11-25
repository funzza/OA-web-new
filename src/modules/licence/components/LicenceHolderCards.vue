<script setup lang="ts">
/**
 * 持证人视图：摘要信息 + 证照卡片列表（T-0028，证照查询/维护页持有人视图）
 * 对照旧前端：src/views/licenceManage/Maintain.vue:99-260、Search.vue:104-199
 * 旧版证照元数据（证书编号/类别/专业名词/发证/年检/备注） hover 才展示（el-tooltip），
 * 新实现改为卡片内常驻摘要行，信息不丢失且可被测试断言（差异已登记核对表）。
 */
import { ref, watch } from 'vue'
import { Document } from '@element-plus/icons-vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { LicenceHolderSummaryModel } from '../types'
import type { LicenceAttachFileInfo, LicenceCompanyOption, LicenceInfoItem } from '@/api/licence'
import { formatDateText } from '../composables/licencePure'

const props = withDefaults(
  defineProps<{
    holderInfo: LicenceHolderSummaryModel
    licenceList: LicenceInfoItem[]
    /** 持证人信息编辑态（旧 holderInfoEdit） */
    holderInfoEdit?: boolean
    /** 归属公司下拉项（旧 companyList） */
    companyList?: LicenceCompanyOption[]
    /** 选中的归属公司（v-model） */
    bindCompany?: number | string | null
    /** 持证人身份证号（附件删除后回调用） */
    holderIdCard?: string
    /**
     * 只读模式（证照查询页）：隐藏持证人编辑/添加、证照上传/编辑/删除与附件删除，
     * 仅保留预览与下载（旧 Search.vue:106-199 持有人视图为纯只读）
     */
    readonly?: boolean
  }>(),
  {
    holderInfoEdit: false,
    companyList: () => [],
    bindCompany: null,
    holderIdCard: '',
    readonly: false
  }
)

const emit = defineEmits<{
  (e: 'edit-holder'): void
  (e: 'cancel-holder'): void
  (e: 'save-holder', summary: LicenceHolderSummaryModel): void
  (e: 'add-licence'): void
  (e: 'certificate-upload', certificate: LicenceInfoItem): void
  (e: 'certificate-edit', certificate: LicenceInfoItem): void
  (e: 'certificate-delete', certificate: LicenceInfoItem): void
  (e: 'attach-preview', fileId: number | string): void
  (e: 'attach-download', fileId: number | string): void
  (e: 'attach-delete', attach: LicenceAttachFileInfo, idCard: string): void
  (e: 'update:bindCompany', val: number | string | null): void
}>()

/**
 * 持证人编辑副本：进入编辑态或切换持证人时从 prop 同步拷贝（修复 P0-7：严防切人后残留旧人员快照）
 */
const editableHolder = ref<LicenceHolderSummaryModel>({ ...props.holderInfo })

watch(
  () => [props.holderInfoEdit, props.holderInfo] as const,
  ([editing, info]) => {
    if (editing || info) {
      editableHolder.value = { ...info }
    }
  },
  { deep: true, immediate: true }
)

/** 完成编辑：回传编辑后的摘要（旧 editHolderOk 入参来源） */
function handleSaveHolder() {
  emit('save-holder', { ...editableHolder.value })
}
</script>

<template>
  <div class="licence-holder-cards">
    <!-- 摘要行：无证照数据时不渲染（旧 Search.vue:106 / Maintain.vue:101 v-if="licenceAttachAndDetailList.length > 0"） -->
    <div v-if="licenceList.length > 0" class="summary-row">
      <div class="summary-item">
        <span class="label">姓名：</span>
        <span v-if="!holderInfoEdit" class="value">{{ holderInfo.ownerName }}</span>
        <el-input v-else v-model="editableHolder.ownerName" class="value-input" />
      </div>
      <div class="summary-item">
        <span class="label">身份证：</span>
        <span v-if="!holderInfoEdit" class="value">
          <OaSensitiveText :value="holderInfo.idCard" type="idCard" />
        </span>
        <el-input v-else v-model="editableHolder.idCard" class="value-input" />
      </div>
      <div class="summary-item">
        <span class="label">性别：</span>
        <span v-if="!holderInfoEdit" class="value">{{ holderInfo.sex }}</span>
        <el-select v-else v-model="editableHolder.sex" class="value-input" placeholder="请选择">
          <el-option label="男" value="男" />
          <el-option label="女" value="女" />
        </el-select>
      </div>
      <div class="summary-item">
        <span class="label">证书数量：</span>
        <span class="value">{{ holderInfo.licenceNum }}</span>
      </div>
      <div class="summary-item">
        <span class="label">所属公司：</span>
        <span v-if="!holderInfoEdit" class="value">{{ holderInfo.companyName }}</span>
        <el-select
          v-else
          :model-value="bindCompany"
          class="value-input"
          placeholder="请选择"
          @update:model-value="emit('update:bindCompany', $event as number | string | null)"
        >
          <el-option
            v-for="item in companyList"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value ?? ''"
          />
        </el-select>
      </div>
      <div v-if="!readonly" class="summary-item summary-actions">
        <el-button v-if="!holderInfoEdit" size="small" @click="emit('edit-holder')">编辑</el-button>
        <template v-else>
          <el-button size="small" type="primary" @click="handleSaveHolder">完成</el-button>
          <el-button size="small" @click="emit('cancel-holder')">取消</el-button>
        </template>
        <el-button size="small" type="primary" @click="emit('add-licence')">添加</el-button>
      </div>
    </div>

    <el-divider v-if="licenceList.length > 0" class="custom-divider" />

    <div v-if="licenceList.length > 0" class="file-grid">
      <div v-for="(certificate, index) in licenceList" :key="index" class="file-col">
        <el-card shadow="hover" class="certificate-card" :body-style="{ padding: '16px' }">
          <div class="certificate-header">
            <h4 class="cate-name">{{ certificate.cateName }}</h4>
            <div v-if="!readonly" class="header-actions">
              <el-button size="small" @click="emit('certificate-upload', certificate)"
                >上传</el-button
              >
              <el-button size="small" type="primary" @click="emit('certificate-edit', certificate)"
                >编辑</el-button
              >
              <el-button size="small" type="danger" @click="emit('certificate-delete', certificate)"
                >删除</el-button
              >
            </div>
          </div>
          <div class="certificate-meta">
            <span>证书编号：{{ certificate.licenceNo || '' }}</span>
            <span>专业名词：{{ certificate.professionalName || '' }}</span>
            <span>发证时间：{{ formatDateText(certificate.issuing) }}</span>
            <span>年检时间：{{ formatDateText(certificate.yearlyInspection) }}</span>
            <span v-if="certificate.remark">备注：{{ certificate.remark }}</span>
          </div>
          <div class="attachment-list">
            <div
              v-for="(attach, aIndex) in certificate.attachs || []"
              :key="aIndex"
              class="attachment-item"
            >
              <div class="file-main">
                <div class="file-name-combo">
                  <el-icon class="file-icon"><Document /></el-icon>
                  <span class="filename" @click="emit('attach-preview', attach.fileId ?? '')">
                    {{ attach.fileName }}
                  </span>
                </div>
                <div class="action-group">
                  <el-button
                    size="small"
                    type="primary"
                    @click="emit('attach-download', attach.fileId ?? '')"
                  >
                    下载
                  </el-button>
                  <el-button
                    v-if="!readonly"
                    size="small"
                    type="danger"
                    @click="emit('attach-delete', attach, holderIdCard)"
                  >
                    删除
                  </el-button>
                </div>
              </div>
            </div>
            <div v-if="!certificate.attachs?.length" class="attachment-empty">暂无附件</div>
          </div>
        </el-card>
      </div>
    </div>
    <div v-else class="holder-empty">暂无证照数据，请从左侧选择或搜索持证人</div>
  </div>
</template>

<style scoped lang="scss">
.summary-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-small);
  color: var(--text);

  .label {
    color: var(--muted);
    white-space: nowrap;
  }
}

.value-input {
  width: 160px;
}

.summary-actions {
  margin-left: auto;
  gap: 8px;
}

.custom-divider {
  margin: 12px 0;
}

.file-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
}

.file-col {
  min-width: 0;
}

.certificate-card {
  height: 100%;
}

.certificate-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  .cate-name {
    margin: 0;
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.header-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.certificate-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attachment-item .file-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-name-combo {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.file-icon {
  color: var(--blue);
  flex-shrink: 0;
}

.filename {
  color: var(--blue);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-group {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
  margin-left: auto;
}

.attachment-empty {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.holder-empty {
  padding: 36px 0;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
