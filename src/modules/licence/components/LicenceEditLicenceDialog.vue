<script setup lang="ts">
/**
 * 证照编辑弹窗（持有人视图，T-0028）
 * 对照旧前端：src/views/licenceManage/Maintain.vue:359-443（弹窗）、:720-750（字段配置）、
 * :1311-1326（分类选择）、:1352-1380（editLicenceOk）
 * 保存链路：POST /licence/info/updateLicenceInfoV2（日期为 yyyy-MM-dd HH:mm:ss 字符串，
 * 与旧 formatDate 产出一致，接口契约零改动）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { getLicenceCateTreeApi } from '@/api/licence'
import type { LicenceEditLicenceV2Payload, LicenceInfoItem } from '@/api/licence'
import type { LicenceEditLicenceModel } from '../types'
import {
  buildLicenceEditLicencePayload,
  createLicenceEditLicence,
  formatCateTreeNodes,
  validateLicenceEditLicence
} from '../composables/licencePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的证照行；为空表示新增（旧 onAddLicence 场景） */
    licence?: LicenceInfoItem | null
    /** 新增时归属的持证人身份证号（旧 personLicenceParams.idCard） */
    holderIdCard?: string
  }>(),
  { licence: null, holderIdCard: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved', payload: LicenceEditLicenceV2Payload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const dialogTitle = computed(() => (props.licence ? '编辑证照' : '添加证照'))

/** 编辑表单（旧 curEditLicence） */
const form = reactive<LicenceEditLicenceModel>(createLicenceEditLicence())

/** 证照类别树（旧 oldCateList，打开时懒加载） */
const cateNodes = ref<ReturnType<typeof formatCateTreeNodes>>([])
const cateTreeVisible = ref(false)

/** 输入字段配置（旧 Maintain.vue:720-737 inputFields） */
const inputFields: {
  label: string
  key: 'licenceNo' | 'professionalName' | 'remark'
  placeholder: string
  max?: number
}[] = [
  { label: '证照编号', key: 'licenceNo', placeholder: '请输入编号（例：赣A0123456789）', max: 20 },
  { label: '专业名词', key: 'professionalName', placeholder: '请输入专业领域（例：市政、建筑）' },
  { label: '备注信息', key: 'remark', placeholder: '可输入其他补充说明' }
]

/** 日期字段配置（旧 Maintain.vue:739-750 dateFields：颁发不超过今日、年检最多 10 年） */
const today = new Date()
const tenYearsLater = new Date(new Date().setFullYear(today.getFullYear() + 10))
const dateFields: {
  label: string
  key: 'issuing' | 'yearlyInspection'
  maxDate: Date
}[] = [
  { label: '颁发日期', key: 'issuing', maxDate: today },
  { label: '年检到期日', key: 'yearlyInspection', maxDate: tenYearsLater }
]

/** 懒加载个人证照类别树（旧 toggleCateTree(true) → getOldCateList；修复 P1-2：限定 licenceType: 2） */
async function openCateTree() {
  cateTreeVisible.value = true
  const res = await getLicenceCateTreeApi({ licenceType: 2 })
  cateNodes.value = formatCateTreeNodes(res?.subCates)
}

/** 选择证照类别（旧 handleCateSelect） */
function handleTreeNodeClick(node: { cateId?: number | string; cateName?: string }) {
  form.cateId = node.cateId ?? ''
  form.cateName = node.cateName ?? ''
  cateTreeVisible.value = false
}

/** 保存（旧 editLicenceOk：确认 → V2 保存 → 父组件成功后关窗并刷新） */
async function handleConfirm() {
  const check = validateLicenceEditLicence(form)
  if (!check.valid) {
    ElMessage.warning({ message: check.message, duration: 1500 })
    return
  }
  try {
    await ElMessageBox.confirm('您确认要保存当前编辑的内容？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  const payload = buildLicenceEditLicencePayload(form)
  if (form.licenceId === undefined || form.licenceId === null || form.licenceId === '') {
    payload.idCard = props.holderIdCard
  }
  emit('saved', payload)
}

watch(
  () => [props.modelValue, props.licence],
  ([val]) => {
    if (val) {
      Object.assign(form, createLicenceEditLicence(props.licence))
      cateTreeVisible.value = false
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog v-model="visible" :title="dialogTitle" width="720px" @confirm="handleConfirm">
    <el-form :model="form" label-width="120px">
      <el-form-item v-for="field in inputFields" :key="field.key" :label="`${field.label}：`">
        <el-input
          v-model="form[field.key]"
          :maxlength="field.max || 50"
          :placeholder="field.placeholder"
        />
      </el-form-item>
      <el-form-item v-for="field in dateFields" :key="field.key" :label="`${field.label}：`">
        <el-date-picker
          v-model="form[field.key]"
          type="date"
          value-format="YYYY-MM-DD HH:mm:ss"
          :disabled-date="(date: Date) => date > field.maxDate"
          clearable
          class="date-picker"
        />
      </el-form-item>
      <el-form-item label="证照类别：" required>
        <div class="cate-picker">
          <span class="cate-picker-text" @click="openCateTree">
            {{ form.cateName || '点击选择证件类别' }}
          </span>
          <div v-if="cateTreeVisible" class="tree-box">
            <div class="tree-header">
              <span>当前选类：{{ form.cateName || '未选择' }}</span>
              <el-button size="small" @click="cateTreeVisible = false">关闭</el-button>
            </div>
            <el-tree
              :data="cateNodes"
              node-key="cateId"
              :props="{ label: 'title', children: 'children' }"
              :expand-on-click-node="false"
              default-expand-all
              @node-click="handleTreeNodeClick"
            />
          </div>
        </div>
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.cate-picker {
  position: relative;
  width: 100%;
}

.cate-picker-text {
  display: block;
  padding: 6px 12px;
  font-size: var(--font-size-small);
  color: var(--text);
  background-color: var(--card);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-button);
  cursor: pointer;

  &:hover {
    border-color: var(--input-border-hover);
  }
}

.tree-box {
  margin-top: 6px;
  width: 100%;
  max-height: 220px;
  overflow: auto;
  background-color: var(--card);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-button);
  box-shadow: var(--shadow-base);
}

.tree-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  font-size: var(--font-size-small);
  color: var(--text);
}

.date-picker {
  width: 100%;
}
</style>
