<script setup lang="ts">
/**
 * 编辑项目合同弹窗（任务卡 T-0034）
 * 旧 ContractRegister.vue:252-324,647-811：
 * - 按合同类型分组（0 分包类/1 材料类/2 机械类/4 劳务类/3 其它）
 * - 添加合同：合同名称 + 附件 → POST /project/detail/save/contract
 * - 已有合同：上传附件 → POST /project/detail/save/contractAttach
 * - 删除合同 → GET /project/detail/remove/contract；删除附件 → GET /project/detail/remove/contractAttach
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { uploadAttachmentApi } from '@/api/file'
import {
  getRegisterContractApi,
  removeRegisterContractApi,
  removeRegisterContractAttachApi,
  saveRegisterContractApi,
  saveRegisterContractAttachApi,
  type ContractFileInfo,
  type RegisterContractItem
} from '@/api/project/contract'
import SimpleFileUploadButton from './SimpleFileUploadButton.vue'
import { CONTRACT_REGISTER_TYPE_OPTIONS } from '../types'
import {
  buildRegisterAttachPayload,
  buildRegisterContractPayload
} from '../composables/contractPayloadPure'
import { useProjectContractFiles } from '../composables/useProjectContractFiles'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    projectId?: string | number
    projectName?: string
  }>(),
  { projectId: '', projectName: '' }
)
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'refresh'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
const contracts = ref<RegisterContractItem[]>([])
const loading = ref(false)
const addingType = ref('')
const newContractName = ref('')
const newAttachs = ref<ContractFileInfo[]>([])
const uploadingType = ref('')
const { preview, download } = useProjectContractFiles()

/**
 * 合同列表加载请求序号（缺陷 5.2 修复：弹窗重开脏状态防护）
 * 每次加载自增序号，回调内比对，过期响应直接丢弃；
 * 打开时另同步清空 contracts 与新增临时态，杜绝残留上一单已上传合同。
 */
let requestToken = 0

async function loadContracts() {
  if (!props.projectId) return
  requestToken += 1
  const token = requestToken
  loading.value = true
  try {
    const rawList = await getRegisterContractApi({ projectId: props.projectId })
    const list = Array.isArray(rawList) ? rawList : []
    if (token !== requestToken) return
    contracts.value = list
  } catch {
    if (token !== requestToken) return
    contracts.value = []
  } finally {
    if (token === requestToken) loading.value = false
  }
}

function contractsOf(type: string): RegisterContractItem[] {
  return contracts.value.filter((item) => String(item.type ?? '') === type)
}

function startAdd(type: string) {
  addingType.value = type
  newContractName.value = ''
  newAttachs.value = []
}

function cancelAdd() {
  addingType.value = ''
  newContractName.value = ''
  newAttachs.value = []
}

async function onUploadNew(files: File[]) {
  uploadingType.value = 'new'
  try {
    const uploaded = await uploadAttachmentApi(files)
    newAttachs.value.push(...uploaded)
    ElMessage.success('上传成功')
  } finally {
    uploadingType.value = ''
  }
}

async function saveNew(type: string) {
  if (!newContractName.value.trim()) {
    ElMessage.warning('请输入合同名称')
    return
  }
  await saveRegisterContractApi(
    buildRegisterContractPayload(
      props.projectId,
      type,
      newContractName.value.trim(),
      newAttachs.value
    )
  )
  ElMessage.success('保存成功')
  cancelAdd()
  await loadContracts()
  emit('refresh')
}

function removeNewAttach(index: number) {
  newAttachs.value.splice(index, 1)
}

async function onUploadAttach(contract: RegisterContractItem, files: File[]) {
  if (!contract.contractId) return
  uploadingType.value = String(contract.contractId)
  try {
    const uploaded = await uploadAttachmentApi(files)
    for (const file of uploaded) {
      await saveRegisterContractAttachApi(
        buildRegisterAttachPayload(contract.contractId, file.fileId)
      )
    }
    ElMessage.success('上传成功')
    await loadContracts()
    emit('refresh')
  } finally {
    uploadingType.value = ''
  }
}

async function onDeleteContract(contract: RegisterContractItem) {
  if (!contract.contractId) return
  try {
    await ElMessageBox.confirm('您确认删除该合同嘛？（合同附件也会一并删除）', '提示', {
      type: 'warning'
    })
  } catch {
    return
  }
  await removeRegisterContractApi({ contractId: contract.contractId })
  ElMessage.success('删除成功')
  await loadContracts()
  emit('refresh')
}

async function onDeleteAttach(file: ContractFileInfo) {
  try {
    await ElMessageBox.confirm('您确认删除该附件嘛？', '提示', { type: 'warning' })
  } catch {
    return
  }
  await removeRegisterContractAttachApi({ contractAttachId: file.fileId })
  ElMessage.success('删除成功')
  await loadContracts()
  emit('refresh')
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    // 打开 → 先同步全量清空（cancelAdd 清新增临时态，contracts 清空杜绝上一单残留）→ 再发起请求
    cancelAdd()
    contracts.value = []
    void loadContracts()
  }
)
</script>

<template>
  <OaDialog v-model="visible" title="修改项目合同" width="860px" :show-confirm="false">
    <div class="view-title">项目名称：{{ props.projectName }}</div>
    <div v-loading="loading" class="type-groups">
      <div v-for="type in CONTRACT_REGISTER_TYPE_OPTIONS" :key="type.key" class="type-group">
        <div class="type-header">
          <span class="type-title">{{ type.label }}</span>
          <el-button
            v-if="addingType !== type.key"
            type="primary"
            plain
            size="small"
            @click="startAdd(type.key)"
          >
            添加合同
          </el-button>
          <el-button v-else size="small" @click="cancelAdd">取消</el-button>
        </div>
        <div v-if="addingType === type.key" class="add-form">
          <el-input v-model="newContractName" placeholder="合同名称" class="name-input" />
          <SimpleFileUploadButton
            :loading="uploadingType === 'new'"
            button-text="上传附件"
            @select="onUploadNew"
          />
          <el-button type="primary" size="small" @click="saveNew(type.key)">保存</el-button>
          <div v-if="newAttachs.length > 0" class="attach-list">
            <span
              v-for="(file, index) in newAttachs"
              :key="String(file.fileId)"
              class="attach-line"
            >
              {{ file.fileName }}
              <el-button link type="danger" @click="removeNewAttach(index)">删除</el-button>
            </span>
          </div>
        </div>
        <div
          v-for="contract in contractsOf(type.key)"
          :key="String(contract.contractId)"
          class="contract-item"
        >
          <div class="contract-header">
            <span class="contract-name">【{{ contract.contractName }}】</span>
            <SimpleFileUploadButton
              :loading="uploadingType === String(contract.contractId)"
              button-text="上传附件"
              @select="(files: File[]) => onUploadAttach(contract, files)"
            />
            <el-button type="danger" size="small" @click="onDeleteContract(contract)"
              >删除合同</el-button
            >
          </div>
          <span v-if="(contract.fileInfos?.length ?? 0) === 0" class="empty-text"
            >此合同暂未上传附件</span
          >
          <div
            v-for="file in Array.isArray(contract.fileInfos) ? contract.fileInfos : []"
            :key="String(file.fileId)"
            class="file-line"
          >
            <span>{{ file.fileName }}</span>
            <el-button link type="primary" @click="preview(file.fileId)">预览</el-button>
            <el-button link type="primary" @click="download(file.fileId)">下载</el-button>
            <el-button link type="danger" @click="onDeleteAttach(file)">删除</el-button>
          </div>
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

.type-groups {
  max-height: 62vh;
  max-height: 62dvh;
  overflow-y: auto;
}

.type-group {
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.type-header {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}

.type-title {
  color: var(--blue);
  font-weight: 600;
}

.add-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.name-input {
  max-width: 240px;
}

.attach-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.contract-item {
  margin-bottom: 10px;
  padding-left: 10px;
}

.contract-header {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 6px;
}

.contract-name {
  min-width: 180px;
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
