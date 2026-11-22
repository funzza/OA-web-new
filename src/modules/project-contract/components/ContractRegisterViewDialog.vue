<script setup lang="ts">
/**
 * 查看项目合同弹窗（任务卡 T-0034）
 * 旧 ContractRegister.vue:220-250,713-737：按合同类型分组展示合同名称与附件（只读）。
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { RegisterContractItem } from '@/api/project/contract'
import { CONTRACT_REGISTER_TYPE_OPTIONS } from '../types'
import { useProjectContractFiles } from '../composables/useProjectContractFiles'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    projectName?: string
    contracts?: RegisterContractItem[]
  }>(),
  { projectName: '', contracts: () => [] }
)
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
const { preview, download } = useProjectContractFiles()
const groups = computed(() =>
  CONTRACT_REGISTER_TYPE_OPTIONS.map((type) => ({
    ...type,
    contracts: (Array.isArray(props.contracts) ? props.contracts : []).filter(
      (item) => String(item.type ?? '') === type.key
    )
  })).filter((group) => group.contracts.length > 0)
)
</script>

<template>
  <OaDialog v-model="visible" title="查看项目合同" width="760px" :show-confirm="false">
    <div class="view-title">项目名称：{{ props.projectName }}</div>
    <el-empty v-if="groups.length === 0" description="此项目暂未上传相关合同" />
    <div v-for="group in groups" :key="group.key" class="type-group">
      <div class="type-title">{{ group.label }}</div>
      <div v-for="item in group.contracts" :key="String(item.contractId)" class="contract-item">
        <div class="contract-name">【{{ item.contractName }}】</div>
        <span v-if="(item.fileInfos?.length ?? 0) === 0" class="empty-text"
          >此合同暂未上传附件</span
        >
        <div
          v-for="file in Array.isArray(item.fileInfos) ? item.fileInfos : []"
          :key="String(file.fileId)"
          class="file-line"
        >
          <span>{{ file.fileName }}</span>
          <el-button link type="primary" @click="preview(file.fileId)">预览</el-button>
          <el-button link type="primary" @click="download(file.fileId)">下载</el-button>
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.view-title {
  margin-bottom: 12px;
  font-weight: 600;
}

.type-group {
  margin-bottom: 14px;
}

.type-title {
  margin-bottom: 6px;
  color: var(--blue);
  font-weight: 600;
}

.contract-item {
  padding-left: 12px;
  margin-bottom: 8px;
}

.contract-name {
  margin-bottom: 4px;
}

.file-line {
  display: flex;
  gap: 10px;
  align-items: center;
}

.empty-text {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
