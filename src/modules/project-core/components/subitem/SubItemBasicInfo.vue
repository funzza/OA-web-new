<script setup lang="ts">
/**
 * 分项管理 - 基本信息（T-0032）
 * 对照旧 manageSubItem/BasicInfo.vue:1-350：旧页仅渲染空表单、未接后端，字段重复错绑、日期组件未注册（LI-024）。
 * 新仓接真实契约：GET /project/detail/get/formInfo、POST /project/detail/update/formInfo。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getProjectFormInfoApi, updateProjectFormInfoApi } from '@/api/project/core'
import { listProvinceApi } from '@/api/system/entConfig'
import { loadSubAreaOptions } from '../../composables/useProjectDetail'
import type { ProjectFormInfo } from '@/api/project/coreTypes'
import type { ProjectAreaItem } from '../../types'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { PROJECT_OPERATION_OPTIONS, PROJECT_STATE_OPTIONS } from '../../constants'

const props = withDefaults(defineProps<{ projectId?: string; readonly?: boolean }>(), {
  projectId: '',
  readonly: false
})

/**
 * 空白基本信息表单（字段对照后端 ProjectFormInfoDto.java:19-224，仅声明页面真实绑定字段）。
 * 回填必须走下方显式白名单映射，严禁 Record 索引签名强转，避免字段静默丢失或串字段。
 */
function createEmptyFormInfo(): ProjectFormInfo {
  return {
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
    contractorPhone: '',
    // 公司派驻管理人员：后端 updateProjectForm 先按 projectId 全删再按本列表重插
    // （StmProjectBaseServiceImpl.java:490-508），载荷必须显式携带该键，严禁缺席
    projectManagePersons: []
  }
}

const form = reactive(createEmptyFormInfo())
const provinces = ref<ProjectAreaItem[]>([])
const cities = ref<ProjectAreaItem[]>([])
const loading = ref(false)
const saving = ref(false)
/** 详情请求序号：连续切换 projectId 时丢弃过期响应，防止上一项目旧数据反向覆盖当前表单 */
let loadSeq = 0
/** 区域请求序号：连续切换省份时丢弃过期的下级区域响应 */
let citySeq = 0

/** 字符串字段空值归一（Jackson2Object 全局把 null 序列化为 ""） */
function textOrEmpty(value: string | null | undefined): string {
  return value === null || value === undefined ? '' : value
}

/**
 * 数值/编码字段空值归一（对齐 useProjectForm.ts readBaseValue 口径）：
 * 后端 Jackson2Object 全局把 null 序列化为 ""，空串与 null/undefined 一视同仁归一为空串，
 * 其余一律 String(value) 转字符串——模板 el-select 的 :value 均为字符串（省市区 areaId、
 * constants.ts 的 '1'/'0' 等），严格 === 匹配才不会裸显 330000 / 0 / 1。
 */
function valueOrEmpty(value: number | string | null | undefined): string {
  return value === '' || value == null ? '' : String(value)
}

/** 显式白名单字段映射：逐项赋值，杜绝索引签名强转 */
function applyFormInfo(source: ProjectFormInfo): void {
  form.projectName = textOrEmpty(source.projectName)
  form.address = textOrEmpty(source.address)
  form.bidDate = textOrEmpty(source.bidDate)
  form.bidPrice = valueOrEmpty(source.bidPrice)
  form.openDate = textOrEmpty(source.openDate)
  form.projectState = valueOrEmpty(source.projectState)
  form.finishDate = textOrEmpty(source.finishDate)
  form.developer = textOrEmpty(source.developer)
  form.contractSignDate = textOrEmpty(source.contractSignDate)
  form.period = textOrEmpty(source.period)
  form.operation = valueOrEmpty(source.operation)
  form.partnerPrincipal = textOrEmpty(source.partnerPrincipal)
  form.projectRemark = textOrEmpty(source.projectRemark)
  form.province = valueOrEmpty(source.province)
  form.city = valueOrEmpty(source.city)
  form.projectCate = valueOrEmpty(source.projectCate)
  form.projectCateName = textOrEmpty(source.projectCateName)
  form.manager = textOrEmpty(source.manager)
  form.engineer = textOrEmpty(source.engineer)
  form.leaderManager = textOrEmpty(source.leaderManager)
  form.changeManager = textOrEmpty(source.changeManager)
  form.changeEngineer = textOrEmpty(source.changeEngineer)
  form.changeLeaderManager = textOrEmpty(source.changeLeaderManager)
  form.contractor = textOrEmpty(source.contractor)
  form.contractorPhone = textOrEmpty(source.contractorPhone)
  // 派驻人员显式克隆承接（浅拷贝每行），非数组一律归一为空列表，严禁索引签名强转
  form.projectManagePersons = Array.isArray(source.projectManagePersons)
    ? source.projectManagePersons.map((person) => ({ ...person }))
    : []
}

async function loadCities(upAreaId: string | number | undefined, keepCity: boolean): Promise<void> {
  const seq = ++citySeq
  const list = await loadSubAreaOptions(upAreaId)
  if (seq !== citySeq) return
  cities.value = list
  if (!keepCity) form.city = ''
}

async function loadDetail(): Promise<void> {
  if (!props.projectId) return
  const seq = ++loadSeq
  loading.value = true
  try {
    const info = await getProjectFormInfoApi(props.projectId)
    if (seq !== loadSeq) return
    applyFormInfo(info)
    await loadCities(form.province, true)
  } finally {
    if (seq === loadSeq) loading.value = false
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

/** 切换 projectId 时全量重置表单与下级区域再重载，严禁残留上一项目数据（铁律 5） */
async function reload(): Promise<void> {
  // 先递增序号并归零 loading：使在途详情/区域请求立即失效，切空 projectId 也不残留加载态
  loadSeq += 1
  citySeq += 1
  loading.value = false
  Object.assign(form, createEmptyFormInfo())
  cities.value = []
  await loadDetail()
}

watch(
  () => props.projectId,
  (next, previous) => {
    // 从有 projectId 切到空 projectId 也必须全量重置（reload 内 Object.assign 覆盖新字段）
    if (next !== previous) void reload()
  }
)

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
              source="custom"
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
.subitem-basic-info :deep(.el-date-editor.el-input) {
  width: 100%;
  --el-date-editor-width: 100%;
}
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
