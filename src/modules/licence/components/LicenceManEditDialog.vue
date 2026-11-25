<script setup lang="ts">
/**
 * 证照信息录入/编辑弹窗（T-0028）
 * 对照旧前端：src/views/licenceManage/licenceMan_edit/LicenceManEdit.vue:1-703
 * 拆分说明（LI-103）：旧 703 行单文件拆分为本弹窗 + 纯函数（licencePure.ts）；
 * 旧 vue-datepicker-local 统一替换为 el-date-picker value-format="YYYY-MM-DD"；
 * 旧未注册日期控件与 URL 明文 token 下载一并消除。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { getHolderByCompanyListApi, getLicenceCateTreeApi } from '@/api/licence'
import type { LicenceCompanyOption, LicenceInfoItem } from '@/api/licence'
import type { UploadedFileItem } from '@/api/file'
import { SEX_OPTIONS } from '../types'
import {
  buildLicenceInputPayload,
  createLicenceInputForm,
  fillLicenceInputForm,
  formatCateTreeNodes,
  validateLicenceInputForm
} from '../composables/licencePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 证照类别：1 公司证照 / 2 个人证照 */
    licenceType: number
    /** 旧 showAdd：为 0 时展示附件上传区（新增态） */
    showAdd?: number | null
    /** 编辑的证照行；为空表示新增 */
    editForm?: LicenceInfoItem | null
  }>(),
  { showAdd: null, editForm: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', payload: LicenceInfoItem): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 是否编辑态（旧 editorModal：存在 editForm 即编辑） */
const isEdit = computed(() => Boolean(props.editForm))
const dialogTitle = computed(() => (isEdit.value ? '证照信息编辑' : '证照信息录入'))

/** 表单（旧 form 字段逐项对齐） */
const form = reactive(createLicenceInputForm())

/** 证照附件（旧 attachs，上传至 /upload 后随 fileInfos 提交） */
const attachs = ref<UploadedFileItem[]>([])

/** 证照类别树（旧 cateList） */
const cateNodes = ref<ReturnType<typeof formatCateTreeNodes>>([])
const treeVisible = ref(false)

/** 关联公司下拉（旧 companyList，GET /licence/cate/getHolderByCompanyList） */
const companyList = ref<LicenceCompanyOption[]>([])

/** 加载证照类别树（旧 getCateList：按 licenceType 查询） */
async function loadCateTree() {
  const res = await getLicenceCateTreeApi({ licenceType: props.licenceType })
  cateNodes.value = formatCateTreeNodes(res?.subCates)
}

/** 加载关联公司列表（旧 getLicenceCateByCompanyList） */
async function loadCompanyList() {
  companyList.value = await getHolderByCompanyListApi()
}

/** 选择证照类别（旧 treeSel） */
function handleTreeNodeClick(node: { cateId?: number | string; cateName?: string }) {
  form.cateName = node.cateName ?? ''
  form.cateId = node.cateId ?? ''
  treeVisible.value = false
}

/** 确定（旧 onOk：validateForm 校验 → 组装 licenceInfo 抛出；修复 P0-3：提交后清空 attachs 防止跨记录串附件） */
function handleOk() {
  const check = validateLicenceInputForm(form, props.licenceType)
  if (!check.valid) {
    ElMessage.warning({ message: check.message, duration: 3000 })
    return
  }
  const payload = buildLicenceInputPayload(form, attachs.value)
  attachs.value = []
  emit('ok', payload)
}

/** 取消（旧 onCancel：resetData 后抛出） */
function handleCancel() {
  Object.assign(form, createLicenceInputForm())
  attachs.value = []
  treeVisible.value = false
  emit('cancel')
}

watch(
  () => [props.modelValue, props.editForm, props.licenceType],
  () => {
    if (!props.modelValue) return
    if (props.editForm) {
      Object.assign(form, fillLicenceInputForm(props.editForm))
    } else {
      Object.assign(form, createLicenceInputForm())
    }
    // 修复 P0-3：每次打开弹窗均清空上一轮残留的附件列表
    attachs.value = []
    treeVisible.value = false
    void loadCateTree()
  },
  { immediate: true }
)

onMounted(() => {
  void loadCompanyList()
})
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="dialogTitle"
    width="680px"
    @confirm="handleOk"
    @cancel="handleCancel"
  >
    <el-form :model="form" label-width="110px" class="man-edit-form">
      <div class="form-grid">
        <el-form-item v-if="licenceType == 2" label="姓名：" required>
          <el-input v-model="form.ownerName" maxlength="50" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="性别：" required>
          <el-select v-model="form.sex" placeholder="请选择">
            <el-option
              v-for="item in SEX_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="关联公司：" required>
          <el-select v-model="form.cateByCompany" placeholder="请选择">
            <el-option
              v-for="item in companyList"
              :key="String(item.value)"
              :label="item.text"
              :value="item.value ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="身份证号：" required>
          <el-input v-model="form.idCard" maxlength="18" placeholder="请输入身份证号" />
        </el-form-item>
        <el-form-item label="证照类别：" required class="span-full">
          <div class="cate-picker">
            <span class="cate-picker-text" @click="treeVisible = !treeVisible">
              {{ form.cateName || '点击选择证件类别' }}
            </span>
            <div v-if="treeVisible" class="tree-box">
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
        <el-form-item v-if="licenceType == 1" label="证照名称：" required>
          <el-input v-model="form.professionalName" maxlength="50" placeholder="请输入证照名称" />
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="专业名词：">
          <el-input v-model="form.professionalName" maxlength="50" placeholder="请输入专业名词" />
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="职称等级：">
          <el-input v-model="form.grade" maxlength="50" placeholder="请输入职称等级" />
        </el-form-item>
        <el-form-item label="日费用(元)：">
          <el-input v-model="form.dayFee" placeholder="请输入日费用" @mousewheel.prevent />
        </el-form-item>
        <el-form-item label="证照编号：">
          <el-input v-model="form.licenceNo" maxlength="50" placeholder="请输入证书编号" />
        </el-form-item>
        <el-form-item label="发证时间：">
          <el-date-picker
            v-model="form.issuing"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="发证时间"
            class="date-picker"
          />
        </el-form-item>
        <el-form-item v-if="licenceType == 2" label="年检日期：">
          <el-date-picker
            v-model="form.yearlyInspection"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="年检日期"
            class="date-picker"
          />
        </el-form-item>
        <el-form-item label="备注：" class="span-full">
          <el-input v-model="form.remark" maxlength="50" placeholder="请输入备注" />
        </el-form-item>
        <el-form-item v-if="showAdd === 0" label="证照附件" class="span-full">
          <OaAttachmentUpload v-model="attachs" upload-tip="文件选择框按住ctrl多选" />
        </el-form-item>
      </div>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.man-edit-form {
  max-height: 62vh;
  max-height: 62dvh;
  padding-right: 4px;
  overflow-y: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.span-full {
  grid-column: 1 / -1;
}

.cate-picker {
  position: relative;
  width: 100%;
}

.cate-picker-text {
  display: block;
  padding: 6px 12px;
  font-size: var(--font-size-small);
  line-height: 1.5;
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
  padding: 8px;
  width: 100%;
  max-height: 200px;
  overflow-y: auto;
  background-color: var(--card);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-button);
  box-shadow: var(--shadow-base);
}

.date-picker {
  width: 100%;
}

@media (max-width: 767px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
