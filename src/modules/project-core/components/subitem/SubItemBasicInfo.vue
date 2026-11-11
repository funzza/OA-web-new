<script setup lang="ts">
/**
 * 分项管理 - 基本信息（T-0032）
 * 对照旧 manageSubItem/BasicInfo.vue:1-350：旧页仅渲染空表单、未接后端，字段重复错绑、日期组件未注册（LI-024）。
 * 新仓接真实契约：GET /project/detail/get/formInfo、POST /project/detail/update/formInfo。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getProjectFormInfoApi, updateProjectFormInfoApi } from '@/api/project/core'
import { listProvinceApi, listSubAreaApi } from '@/api/system/entConfig'
import type { ProjectFormInfo } from '@/api/project/coreTypes'
import type { ProjectAreaItem } from '../../types'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { PROJECT_OPERATION_OPTIONS, PROJECT_STATE_OPTIONS } from '../../constants'

const props = withDefaults(defineProps<{ projectId?: string; readonly?: boolean }>(), {
  projectId: '',
  readonly: false
})
const form = reactive<ProjectFormInfo>({
  projectName: '',
  address: '',
  bidDate: '',
  bidPrice: '',
  openDate: '',
  projectState: '',
  finishDate: '',
  developer: '',
  contractSignDate: '',
  period: '',
  operation: '',
  partnerPrincipal: '',
  projectRemark: '',
  province: '',
  city: '',
  projectCate: '',
  projectCateName: '',
  manager: '',
  engineer: '',
  leaderManager: '',
  changeManager: '',
  changeEngineer: '',
  changeLeaderManager: '',
  contractor: '',
  contractorPhone: ''
})
const provinces = ref<ProjectAreaItem[]>([])
const cities = ref<ProjectAreaItem[]>([])
const loading = ref(false)
const saving = ref(false)

async function loadCities(upAreaId: string | number | undefined, keepCity: boolean): Promise<void> {
  if (!upAreaId) {
    cities.value = []
    return
  }
  const list = await listSubAreaApi(upAreaId)
  cities.value = list as ProjectAreaItem[]
  if (!keepCity) form.city = ''
}

async function loadDetail(): Promise<void> {
  if (!props.projectId) return
  loading.value = true
  try {
    const info = await getProjectFormInfoApi(props.projectId)
    Object.entries(info).forEach(([key, value]) => {
      if (key in form)
        (form as Record<string, unknown>)[key] = value === null || value === undefined ? '' : value
    })
    if (form.province) await loadCities(form.province, true)
  } finally {
    loading.value = false
  }
}

async function onSave(): Promise<void> {
  if (!props.projectId) {
    ElMessage.warning('未选择项目，无法保存基本信息')
    return
  }
  saving.value = true
  try {
    await updateProjectFormInfoApi({ ...form, projectId: props.projectId })
    ElMessage.success({ message: '保存成功！', duration: 1500 })
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  const list = await listProvinceApi()
  provinces.value = list as ProjectAreaItem[]
  await loadDetail()
})
</script>

<template>
  <div v-loading="loading" class="subitem-basic-info">
    <el-form :model="form" label-width="150px" :disabled="props.readonly">
      <el-row :gutter="16">
        <el-col :span="12"
          ><el-form-item label="项目名称："><el-input v-model="form.projectName" /></el-form-item
        ></el-col>
        <el-col :span="12">
          <el-form-item label="项目归属地：">
            <div class="region-row">
              <el-select
                v-model="form.province"
                placeholder="请选择"
                @change="loadCities(form.province, false)"
              >
                <el-option
                  v-for="item in provinces"
                  :key="String(item.areaId)"
                  :label="item.areaName"
                  :value="String(item.areaId)"
                />
              </el-select>
              <el-select v-model="form.city" placeholder="请选择">
                <el-option
                  v-for="item in cities"
                  :key="String(item.areaId)"
                  :label="item.areaName"
                  :value="String(item.areaId)"
                />
              </el-select>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="24"
          ><el-form-item label="项目详细地址："><el-input v-model="form.address" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="项目性质/技术等级："
            ><OaDictSelect
              v-model="form.projectCate"
              key-code="projectProperty"
              :readonly="props.readonly" /></el-form-item
        ></el-col>
        <el-col :span="12">
          <el-form-item label="项目类别/运营方式：">
            <el-select v-model="form.operation" placeholder="请选择">
              <el-option
                v-for="item in PROJECT_OPERATION_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12"
          ><el-form-item label="中标日期："
            ><el-date-picker
              v-model="form.bidDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择中标日期" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="中标价格（万元）："
            ><el-input v-model="form.bidPrice" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="业主方："><el-input v-model="form.developer" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="承包责任人及电话："
            ><el-input v-model="form.contractor" /><el-input
              v-model="form.contractorPhone"
              placeholder="联系电话"
              class="second-input" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="合同计划开工日期："
            ><el-date-picker
              v-model="form.openDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择开工日期" /></el-form-item
        ></el-col>
        <el-col :span="12"
          ><el-form-item label="合同工期："><el-input v-model="form.period" /></el-form-item
        ></el-col>
        <el-col :span="12">
          <el-form-item label="项目状态：">
            <el-select v-model="form.projectState" placeholder="请选择">
              <el-option
                v-for="item in PROJECT_STATE_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12"
          ><el-form-item label="竣工日期："
            ><el-date-picker
              v-model="form.finishDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择竣工日期" /></el-form-item
        ></el-col>
        <el-col :span="24"
          ><el-form-item label="项目备注说明："
            ><el-input
              v-model="form.projectRemark"
              type="textarea"
              :rows="3"
              maxlength="1000" /></el-form-item
        ></el-col>
      </el-row>
      <div v-if="!props.readonly" class="basic-actions">
        <el-button type="primary" :loading="saving" @click="onSave">保存</el-button>
      </div>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.region-row {
  display: flex;
  gap: 12px;
  width: 100%;
}
.region-row :deep(.el-select) {
  flex: 1;
}
.second-input {
  margin-top: 8px;
}
.basic-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
