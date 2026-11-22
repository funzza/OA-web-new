<script setup lang="ts">
/**
 * 企业新增/编辑弹窗
 * 对照旧前端：src/views/system/open/EntEdit.vue:1-391
 * LI-075：① webSite（官方网站）设为选填，仅非空时校验 URL 格式（旧 EntEdit.vue:167-173 误配 required）；
 *         ② 打开编辑弹窗且存在 provinceId 时立即加载城市下拉并回填 cityId（旧 EntEdit.vue:285 漏加载）
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addSmEntApi,
  getEntAreaDictApi,
  listProvinceApi,
  listSubAreaApi,
  updateSmEntApi,
  type AreaItem,
  type SmEntItem,
  type SmEntPayload
} from '@/api/system/entConfig'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById } from '@/api/file-url'
import {
  buildEntPayload,
  createEntFormModel,
  toSortInputValue,
  validateEntForm,
  type EntFormModel
} from '../composables/entConfigPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待编辑企业行；为空表示新增 */
    entRow?: SmEntItem | null
  }>(),
  { entRow: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved', payload: SmEntPayload): void
}>()

/** 所在大区字典选项（旧 EntEdit.vue:248 getSmDictValByKeyCode('area')） */
const areaOptions = ref<Array<{ keyValue: string | number; valueName: string }>>([])
/** 省份下拉（旧 EntEdit.vue:351-355 getProvinces） */
const provinces = ref<AreaItem[]>([])
/** 城市下拉（旧 EntEdit.vue:357-364 getCurCities） */
const cities = ref<AreaItem[]>([])
const saveLoading = ref(false)
const uploading = ref(false)

const form = reactive<EntFormModel>(createEntFormModel())

/** 当前 LOGO 预览地址（旧 EntEdit.vue:229-232 currLogoPath） */
const logoPreviewUrl = ref('')

/** 加载省份与大区字典 */
async function loadBaseOptions() {
  try {
    const [dictList, provinceList] = await Promise.all([getEntAreaDictApi(), listProvinceApi()])
    areaOptions.value = (dictList || []).map((item) => ({
      keyValue: item.keyValue ?? '',
      valueName: item.valueName ?? ''
    }))
    provinces.value = provinceList || []
  } catch {
    ElMessage.warning('大区或省份数据加载失败')
  }
}

/** 按省份加载城市下拉 */
async function loadCities(provinceId: number | string | '') {
  if (provinceId === '' || provinceId === null || provinceId === undefined) {
    cities.value = []
    return
  }
  try {
    cities.value = (await listSubAreaApi(provinceId)) || []
  } catch {
    cities.value = []
  }
}

/** 弹窗打开：重置/回填表单，编辑态立即加载城市（LI-075） */
onMounted(() => {
  // 大区字典与省份下拉沿用旧 EntEdit.vue:247-256 的 created 时机加载
  loadBaseOptions()
})

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    const model = createEntFormModel(props.entRow)
    Object.assign(form, model)
    logoPreviewUrl.value = form.logoId ? buildFileUrlById(form.logoId) : ''
    if (form.provinceId !== '' && form.provinceId !== null && form.provinceId !== undefined) {
      loadCities(form.provinceId)
    } else {
      cities.value = []
    }
  },
  { immediate: true }
)

/** 省份切换：清空城市并重载（旧 EntEdit.vue:36 @input="getCurCities"） */
function handleProvinceChange(value: number | string | '') {
  form.cityId = ''
  loadCities(value)
}

/** LOGO 上传（旧 EntEdit.vue:367-383 onImport，仅图片） */
async function handleLogoChange(file: { raw?: File }) {
  const raw = file.raw
  if (!raw) return
  uploading.value = true
  try {
    const list = await uploadAttachmentApi(raw)
    const first = list[0]
    if (first) {
      form.logoId = first.fileId
      form.logoPath = first.filePath ?? ''
      logoPreviewUrl.value = buildFileUrlById(first.fileId)
    }
  } catch {
    ElMessage.warning('LOGO 上传失败')
  } finally {
    uploading.value = false
  }
}

/** 排序输入：el-input-number 仅接受数字，清空时置空串交由校验拦截（对齐旧 sort 必填语义） */
function handleSortChange(value: number | null | undefined) {
  form.sort = value === null || value === undefined ? '' : value
}

/** 提交：校验通过后落库，失败不关闭弹窗（对齐旧 EntGrid.vue:327-361 的成功/失败提示语义） */
async function handleConfirm() {
  const result = validateEntForm(form)
  if (!result.isOk) {
    ElMessage.warning(result.error)
    return
  }
  const payload = buildEntPayload(form)
  saveLoading.value = true
  try {
    if (payload.entId) {
      await updateSmEntApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addSmEntApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved', payload)
    emit('update:modelValue', false)
  } catch {
    // 请求失败时由 HTTP 拦截器统一提示，保持弹窗打开以便修正
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="企业编辑"
    width="720px"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="110px" class="ent-form">
      <el-form-item label="企业全称：" required>
        <el-input v-model="form.fullName" placeholder="企业全称,必填" maxlength="100" />
      </el-form-item>
      <el-form-item label="企业简称：" required>
        <el-input v-model="form.shortName" placeholder="企业简称,必填" maxlength="50" />
      </el-form-item>
      <el-form-item label="联系电话：">
        <el-input v-model="form.telPhone" placeholder="联系电话,选填" maxlength="30" />
      </el-form-item>
      <el-form-item label="联系人：">
        <el-input v-model="form.relaName" placeholder="联系人,选填" maxlength="50" />
      </el-form-item>
      <el-form-item label="邮箱：">
        <el-input v-model="form.email" placeholder="邮箱,选填" maxlength="100" />
      </el-form-item>
      <el-form-item label="所在大区：" required>
        <el-select v-model="form.area" placeholder="请选择分区" clearable class="full-width">
          <el-option
            v-for="item in areaOptions"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="公司地址：" required>
        <div class="address-row">
          <el-select
            v-model="form.provinceId"
            placeholder="请选择省份"
            class="address-item"
            @change="handleProvinceChange"
          >
            <el-option
              v-for="item in provinces"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="item.areaId"
            />
          </el-select>
          <el-select v-model="form.cityId" placeholder="请选择城市" class="address-item">
            <el-option
              v-for="item in cities"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="item.areaId"
            />
          </el-select>
        </div>
      </el-form-item>
      <el-form-item label="详细地址：">
        <el-input v-model="form.entAddress" type="textarea" :rows="2" maxlength="200" />
      </el-form-item>
      <el-form-item label="企业LOGO：">
        <div class="logo-row">
          <el-upload
            :show-file-list="false"
            :auto-upload="false"
            accept="image/jpeg,image/png,image/gif"
            :on-change="handleLogoChange"
          >
            <el-button :loading="uploading" type="primary" plain>
              {{ form.logoId ? '重传LOGO图' : '上传LOGO图' }}
            </el-button>
          </el-upload>
          <span class="logo-tip">LOGO图建议尺寸: 550*156px 不传则采用系统默认LOGO图</span>
        </div>
        <img v-if="logoPreviewUrl" :src="logoPreviewUrl" alt="企业LOGO图" class="logo-preview" />
      </el-form-item>
      <el-form-item label="官方网站：">
        <el-input
          v-model="form.webSite"
          placeholder="官方网站选填,不填小程序则默认展示技术支持的官方网站"
          maxlength="200"
        />
      </el-form-item>
      <el-form-item label="公司简介：">
        <el-input
          v-model="form.entIntro"
          type="textarea"
          :rows="3"
          placeholder="公司简介选填,不填小程序则默认展示技术支持的企业信息"
          maxlength="500"
        />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number
          :model-value="toSortInputValue(form.sort)"
          :min="0"
          :step="1"
          :precision="0"
          @update:model-value="handleSortChange"
        />
      </el-form-item>
      <el-form-item label="是否启用：">
        <el-switch v-model="form.state" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.ent-form {
  padding-top: 12px;
}

.full-width {
  width: 100%;
}

.address-row {
  display: flex;
  width: 100%;
  gap: 8px;
}

.address-item {
  flex: 1;
}

.logo-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-tip {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.logo-preview {
  margin-top: 8px;
  width: 150px;
  height: 43px;
  object-fit: contain;
  border: 1px solid var(--line);
  border-radius: var(--radius-input);
}
</style>
