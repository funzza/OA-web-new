<script setup lang="ts">
/**
 * 项目登记 / 修改（/project/edit，任务卡 T-0032；T-0067 三方契约加固）
 * 对照旧前端 Edit.vue:1-1893（项目登记表单全部区块）。
 * 拆分：字段由 components/form/* 子组件承接；本文件仅负责数据加载、省市区联动、校验与保存编排。
 * T-0067：新增（/project/edit）与编辑（/project/edit?projectId=）进入及路由参数切换，
 * 均经 resetEditState → resetProjectFormModel 全量重建（主键 ID、四张子表、附件一个不落），
 * 严禁 Object.assign(form, partialDefaults) 局部覆盖残留；连续切换按载入序号丢弃过期响应。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listProvinceApi, listSubAreaApi } from '@/api/system/entConfig'
import type {
  ProjectAttachmentRow,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow
} from '@/api/project/coreTypes'
import { ensureArray } from '@/core/utils/safeArray'
import { useAuthStore } from '@/stores/auth'
import {
  applyProjectBase,
  buildProjectSavePayload,
  createEmptyProjectForm,
  loadProjectDetailData,
  provideProjectFormContext,
  resetProjectFormModel,
  saveProjectData
} from '../composables/useProjectForm'
import {
  validateProjectForm,
  validateProjectPersonRows,
  validateProjectPriceRows
} from '../composables/useProjectCorePure'
import type { ProjectAreaItem } from '../types'
import ProjectBaseInfoFields from '../components/form/ProjectBaseInfoFields.vue'
import ProjectBidTeamFields from '../components/form/ProjectBidTeamFields.vue'
import ProjectContentFields from '../components/form/ProjectContentFields.vue'
import ProjectFinanceFields from '../components/form/ProjectFinanceFields.vue'
import ProjectBudgetFields from '../components/form/ProjectBudgetFields.vue'
import ProjectPersonTable from '../components/form/ProjectPersonTable.vue'
import ProjectPriceChangeTable from '../components/form/ProjectPriceChangeTable.vue'
import ProjectOutputTable from '../components/form/ProjectOutputTable.vue'
import ProjectMaterialCostTable from '../components/form/ProjectMaterialCostTable.vue'
import ProjectRemarkFields from '../components/form/ProjectRemarkFields.vue'
import ProjectAttachmentPanel from '../components/form/ProjectAttachmentPanel.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const form = reactive(createEmptyProjectForm())
provideProjectFormContext(form)

const provinces = ref<ProjectAreaItem[]>([])
const cities = ref<ProjectAreaItem[]>([])
const otherProjectCate = ref('')
const isOtherProject = ref(false)
const persons = ref<ProjectPersonRow[]>([])
const priceChanges = ref<ProjectPriceChangeRow[]>([])
const outputs = ref<ProjectOutputRow[]>([])
const materials = ref<ProjectMaterialRow[]>([])
const atts = ref<ProjectAttachmentRow[]>([])
const loading = ref(false)
const saving = ref(false)

/** 载入序号：路由参数连续切换时丢弃过期响应，防止上一个项目的快照反向覆盖 */
let loadSeq = 0
/** 城市序号：连续切换省份时丢弃旧省份慢响应，防止旧列表覆盖最新选择 */
let citySeq = 0

const projectId = computed(() => {
  const value = route.query.projectId
  return typeof value === 'string' ? value : ''
})
const isEdit = computed(() => projectId.value !== '')
const isScan = computed(() => route.query.isScan === '1')

async function loadCities(upAreaId: string, keepCity: boolean): Promise<void> {
  const seq = ++citySeq
  if (!upAreaId) {
    cities.value = []
    if (!keepCity) form.city = ''
    return
  }
  const list = await listSubAreaApi(upAreaId)
  if (seq !== citySeq) return
  cities.value = list as ProjectAreaItem[]
  if (!keepCity) form.city = ''
}

async function handleProvinceChange(value: string): Promise<void> {
  await loadCities(value, false)
}

/** 全量重建编辑态：表单模型 + 城市 + 四张子表 + 附件 + 其他类别状态，一个不落 */
function resetEditState(): void {
  resetProjectFormModel(form)
  cities.value = []
  citySeq += 1
  otherProjectCate.value = ''
  isOtherProject.value = false
  persons.value = []
  priceChanges.value = []
  outputs.value = []
  materials.value = []
  atts.value = []
}

async function init(): Promise<void> {
  const seq = ++loadSeq
  loading.value = true
  resetEditState()
  try {
    const provinceList = await listProvinceApi()
    if (seq !== loadSeq) return
    provinces.value = provinceList as ProjectAreaItem[]
    if (isEdit.value) {
      const data = await loadProjectDetailData(projectId.value)
      if (seq !== loadSeq) return
      const state = applyProjectBase(form, data.projectBase)
      if (!form.projectId) form.projectId = projectId.value
      otherProjectCate.value = state.otherProjectCate
      isOtherProject.value = state.isOtherProject
      persons.value = ensureArray<ProjectPersonRow>(data.projectManagePersons)
      priceChanges.value = ensureArray<ProjectPriceChangeRow>(data.projectPriceChanges)
      outputs.value = ensureArray<ProjectOutputRow>(data.outputLists)
      materials.value = ensureArray<ProjectMaterialRow>(data.materialCostLists)
      atts.value = ensureArray<ProjectAttachmentRow>(data.atts)
      if (form.province) await loadCities(form.province, true)
    } else {
      const provinceId = String(authStore.userInfo?.provinceId ?? '')
      form.province = provinceId
      await loadCities(provinceId, true)
    }
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

async function onSave(): Promise<void> {
  const formResult = validateProjectForm(form)
  if (!formResult.valid) {
    ElMessage.warning({ message: formResult.message, duration: 3000 })
    return
  }
  const personResult = validateProjectPersonRows(persons.value)
  if (!personResult.valid) {
    ElMessage.warning({ message: personResult.message, duration: 3000 })
    return
  }
  const priceResult = validateProjectPriceRows(priceChanges.value)
  if (!priceResult.valid) {
    ElMessage.warning({ message: priceResult.message, duration: 3000 })
    return
  }
  if (isOtherProject.value && !otherProjectCate.value.trim()) {
    ElMessage.error('您选择的其他工程，请填写项目类别')
    return
  }
  saving.value = true
  try {
    const payload = buildProjectSavePayload(form, {
      projectManagePersons: persons.value,
      projectPriceChanges: priceChanges.value,
      outputLists: outputs.value,
      materialCostLists: materials.value,
      atts: atts.value,
      otherProjectCate: otherProjectCate.value,
      isOtherProject: isOtherProject.value
    })
    await saveProjectData(payload, isEdit.value)
    ElMessage.success({ message: isEdit.value ? '修改成功！' : '保存成功！', duration: 1500 })
    router.push({ path: '/project/index', query: { type: '1' } })
  } finally {
    saving.value = false
  }
}

watch([projectId, isScan], () => {
  void init()
})

onMounted(() => {
  void init()
})
</script>

<template>
  <div v-loading="loading" class="project-edit-view">
    <el-card class="project-edit-card">
      <div class="project-edit-header">
        <span class="project-edit-title">项目登记</span>
        <el-button v-if="!isScan" type="primary" :loading="saving" @click="onSave">保存</el-button>
      </div>
      <ProjectBaseInfoFields
        v-model:other-project-cate="otherProjectCate"
        v-model:is-other-project="isOtherProject"
        :readonly="isScan"
        :provinces="provinces"
        :cities="cities"
        @province-change="handleProvinceChange"
      />
      <ProjectBidTeamFields :readonly="isScan" />
      <ProjectContentFields :readonly="isScan" />
      <ProjectFinanceFields :readonly="isScan" />
      <ProjectBudgetFields :readonly="isScan" />
      <ProjectPersonTable v-model="persons" :readonly="isScan" />
      <ProjectPriceChangeTable v-model="priceChanges" :readonly="isScan" />
      <ProjectOutputTable v-model="outputs" :readonly="isScan" />
      <ProjectMaterialCostTable v-model="materials" :readonly="isScan" />
      <ProjectRemarkFields :readonly="isScan" />
      <ProjectAttachmentPanel :key="projectId" v-model="atts" :readonly="isScan" />
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.project-edit-view {
  padding: 4px;
}

.project-edit-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.project-edit-title {
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
</style>
