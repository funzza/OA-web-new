<script setup lang="ts">
/**
 * 合同/协议动态行 + 附件用印 + 已签章附件区（员工入职 / 员工合同签署共用）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 行结构与增删：StaffEntryApply.vue:261-345,926-938；StaffContractSignApply.vue:113-197,754-762,781-783
 * - 附件行操作（预览/下载/删除/选择用印/无需盖章/需要盖章/已完成线上签章/用印清单）：
 *   StaffEntryApply.vue:304-338；StaffContractSignApply.vue:156-188（多一个「查看签章进度」）
 * - 已签章附件区：StaffEntryApply.vue:347-360；StaffContractSignApply.vue:199-212
 *   （两个旧文件均以 v-if="settingEnableStatus" 包裹，新实现保持一致，不做"统一"改动）
 * - LI-022：不实现已下线的「签章辅助定位」死代码（sealPositioning），positioned/sealPositionUrl 仅保留字段兼容
 */
import { ref } from 'vue'
import { Plus, Select } from '@element-plus/icons-vue'
import type { UploadedFileItem } from '@/api/file'
import type { HrStaffContractAttach, HrStaffContractRow } from '../../types'
import { HR_STAFF_CONTRACT_TYPE_OPTIONS } from '../../types'
import { getContractTypeName } from './entryContractSignPure'

const props = withDefaults(
  defineProps<{
    rows: HrStaffContractRow[]
    isFormEdit: boolean
    /** 线上签章启用状态 */
    settingEnableStatus: boolean
    /** 签章详情入口门禁（旧 canShowSignFlow：已归档且当前用户为申请人） */
    showSignFlowEntry: boolean
    /** 已生成的线上签章附件（onlineSealAttachInfos） */
    signedAttachs: UploadedFileItem[]
  }>(),
  { signedAttachs: () => [] }
)

const emit = defineEmits<{
  (e: 'add-row'): void
  (e: 'remove-row', index: number): void
  (e: 'upload', files: File[], rowIndex: number): void
  (e: 'delete-attach', rowIndex: number, attachIndex: number): void
  (e: 'toggle-sign', rowIndex: number, attachIndex: number, status: boolean): void
  (e: 'select-seal', rowIndex: number, attachIndex: number): void
  (e: 'preview', fileId: number | string): void
  (e: 'download', fileId: number | string): void
  (e: 'show-sign-flow', fileId: number | string): void
}>()

/** 单例隐藏文件选择框 + 目标行号（对齐 ReimbursementItemsTable 凭证上传模式） */
const fileInputRef = ref<HTMLInputElement | null>(null)
const uploadRowIndex = ref(-1)

function triggerUpload(rowIndex: number) {
  uploadRowIndex.value = rowIndex
  fileInputRef.value?.click()
}

async function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0 || uploadRowIndex.value < 0) return
  emit('upload', Array.from(files), uploadRowIndex.value)
  // 旧 StaffEntryApply.vue:1080-1083：解决重复选择同一文件不触发 change 的缺陷
  target.value = ''
}

/** 「已完成线上签章」标记（旧 :327/:179：positioned == 1 && settingEnableStatus） */
function isSignedAttach(attach: HrStaffContractAttach): boolean {
  return props.settingEnableStatus && String(attach.positioned) === '1'
}

/** 附件行内「查看签章进度」显隐（旧 StaffContractSignApply.vue:186） */
function canShowRowSignFlow(attach: HrStaffContractAttach): boolean {
  return (
    props.showSignFlowEntry &&
    props.settingEnableStatus &&
    Boolean(attach.sealList && attach.sealList.length > 0)
  )
}
</script>

<template>
  <div class="contract-rows-wrap">
    <div class="rows-toolbar">
      <el-button v-if="isFormEdit" type="primary" size="small" @click="emit('add-row')">
        <el-icon><Plus /></el-icon>
        <span>添加合同信息</span>
      </el-button>
    </div>

    <input ref="fileInputRef" type="file" multiple style="display: none" @change="onFileChange" />

    <div v-for="(row, rowIndex) in rows" :key="rowIndex" class="contract-row-card">
      <div class="row-head">
        <span class="row-title">合同/协议 {{ rowIndex + 1 }}</span>
        <el-button
          v-if="isFormEdit"
          link
          type="danger"
          size="small"
          @click="emit('remove-row', rowIndex)"
        >
          删除合同信息
        </el-button>
      </div>

      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-cell">
            <label>合同/协议起始日期：</label>
            <el-date-picker
              v-if="isFormEdit"
              v-model="row.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="field-control"
            />
            <span v-else class="readonly-value">{{ row.startDate || '—' }}</span>
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-cell">
            <label>截止日期：</label>
            <el-date-picker
              v-if="isFormEdit"
              v-model="row.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="field-control"
            />
            <span v-else class="readonly-value">{{ row.endDate || '—' }}</span>
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-cell">
            <label>合同类型：</label>
            <el-select
              v-if="isFormEdit"
              v-model="row.contractType"
              placeholder="请选择合同类型"
              clearable
              class="field-control"
            >
              <el-option
                v-for="item in HR_STAFF_CONTRACT_TYPE_OPTIONS"
                :key="item.value"
                :label="item.text"
                :value="item.value"
              />
            </el-select>
            <span v-else class="readonly-value">{{
              getContractTypeName(row.contractType) || '—'
            }}</span>
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-cell">
            <label>备注：</label>
            <el-input
              v-if="isFormEdit"
              v-model="row.remark"
              placeholder="请输入备注"
              class="field-control"
            />
            <span v-else class="readonly-value">{{ row.remark || '—' }}</span>
          </div>
        </el-col>
      </el-row>

      <div class="attach-area">
        <label class="attach-label">
          <span class="required-mark">*</span>
          合同附件：
        </label>
        <el-button v-if="isFormEdit" size="small" @click="triggerUpload(rowIndex)">
          <el-icon><Plus /></el-icon>
          <span>上传附件</span>
        </el-button>

        <div v-for="(attach, attachIndex) in row.attachs" :key="attachIndex" class="attach-item">
          <span class="attach-name" @click="emit('preview', attach.fileId)">{{
            attach.fileName
          }}</span>
          <el-button link type="primary" size="small" @click="emit('preview', attach.fileId)">
            预览
          </el-button>
          <el-button link type="primary" size="small" @click="emit('download', attach.fileId)">
            下载
          </el-button>
          <el-button
            v-if="isFormEdit"
            link
            type="danger"
            size="small"
            @click="emit('delete-attach', rowIndex, attachIndex)"
          >
            删除
          </el-button>
          <el-button
            v-if="isFormEdit && settingEnableStatus && !attach.disableSignStatus"
            link
            type="primary"
            size="small"
            @click="emit('select-seal', rowIndex, attachIndex)"
          >
            选择用印
          </el-button>

          <span v-if="isFormEdit && settingEnableStatus" class="sign-toggle">
            <span
              class="toggle-option"
              :class="{ checked: attach.disableSignStatus }"
              @click="emit('toggle-sign', rowIndex, attachIndex, true)"
            >
              <span>{{ attach.disableSignStatus ? '☑' : '☐' }}</span>
              &nbsp;无需盖章
            </span>
            <span
              class="toggle-option"
              :class="{ checked: !attach.disableSignStatus }"
              @click="emit('toggle-sign', rowIndex, attachIndex, false)"
            >
              <span>{{ attach.disableSignStatus ? '☐' : '☑' }}</span>
              &nbsp;需要盖章
            </span>
          </span>

          <span v-if="isSignedAttach(attach)" class="signed-flag">
            <el-icon><Select /></el-icon>
            <span>已完成线上签章</span>
          </span>

          <span
            v-if="settingEnableStatus && attach.sealList && attach.sealList.length > 0"
            class="seal-names"
          >
            用印：【
            <span v-for="(seal, sealIndex) in attach.sealList" :key="sealIndex">
              {{ seal.sealName }}{{ sealIndex < (attach.sealList?.length ?? 0) - 1 ? '、' : '' }}
            </span>
            】
          </span>

          <el-button
            v-if="canShowRowSignFlow(attach)"
            link
            type="primary"
            size="small"
            @click="emit('show-sign-flow', attach.fileId)"
          >
            查看签章进度
          </el-button>
        </div>
      </div>
    </div>

    <div v-if="settingEnableStatus" class="signed-attachs-area">
      <label class="attach-label">已签章附件：</label>
      <div v-for="(item, index) in signedAttachs" :key="index" class="attach-item">
        <span class="attach-name" @click="emit('preview', item.fileId)">{{ item.fileName }}</span>
        <el-button link type="primary" size="small" @click="emit('preview', item.fileId)">
          预览
        </el-button>
        <el-button link type="primary" size="small" @click="emit('download', item.fileId)">
          下载
        </el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.contract-rows-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rows-toolbar {
  display: flex;
  justify-content: flex-end;
}

.contract-row-card {
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  padding: 16px;
}

.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;

  .row-title {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--text);
  }
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;

  > label {
    font-size: var(--font-size-small);
    color: var(--muted);
  }

  .field-control {
    width: 100%;
  }

  .readonly-value {
    min-height: 32px;
    line-height: 32px;
    font-size: var(--font-size-base);
    color: var(--text);
    word-break: break-all;
  }
}

.attach-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attach-label {
  font-size: var(--font-size-small);
  color: var(--muted);

  .required-mark {
    color: var(--field-error-text);
    margin-right: 2px;
  }
}

.attach-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-small);

  .attach-name {
    color: var(--text);
    cursor: pointer;
    max-width: 260px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    &:hover {
      color: var(--blue);
    }
  }
}

.sign-toggle {
  display: inline-flex;
  align-items: center;
  gap: 12px;

  .toggle-option {
    color: var(--muted);
    cursor: pointer;

    &.checked {
      color: var(--green);
      font-weight: 600;
    }
  }
}

.signed-flag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--green);
}

.seal-names {
  color: var(--text);
}

.signed-attachs-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px dashed var(--line);
  padding-top: 12px;
}
</style>
