/**
 * 项目详情表单状态、加载竞态守卫、保存与删除编排（自 ProjectDetailView.vue 抽离）
 * 保持同路由 projectId / isScan 切换全字段重建（铁律 5）与 loadToken/citySeq 竞态丢弃。
 */
import { reactive, ref, type ComputedRef } from 'vue'
import type { Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listProvinceApi } from '@/api/system/entConfig'
import { removeProjectApi } from '@/api/project/core'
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
  saveProjectData
} from './useProjectForm'
import {
  validateProjectForm,
  validateProjectPersonRows,
  validateProjectPriceRows
} from './useProjectCorePure'
import { loadSubAreaOptions } from './useProjectDetail'
import type { ProjectAreaItem } from '../types'

export interface UseProjectDetailFormOptions {
  projectId: ComputedRef<string>
  router: Router
  onResetExtra: () => void
  onAfterDetailLoaded: (projectId: string, isCurrent: () => boolean) => Promise<void>
}

export function useProjectDetailForm(options: UseProjectDetailFormOptions) {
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

  /** 载入序号：连续切换 projectId/isScan 时丢弃过期响应，防止上一项目快照反向覆盖 */
  let loadToken = 0
  /** 城市序号：连续切换省份时丢弃旧省份慢响应，防止旧列表覆盖最新选择 */
  let citySeq = 0

  /**
   * 全量重建详情页状态（加固铁律 5：同路由切换 projectId 或重新初始化时，
   * 必须整表重置，严禁 Object.assign 局部覆盖导致残留上一项目的主键、子表明细与附件）。
   * createEmptyProjectForm() 覆盖 ProjectFormModel 全部字段，故此处为完整重建而非局部叠加。
   */
  function resetDetailState(): void {
    Object.assign(form, createEmptyProjectForm())
    otherProjectCate.value = ''
    isOtherProject.value = false
    persons.value = []
    priceChanges.value = []
    outputs.value = []
    materials.value = []
    atts.value = []
    cities.value = []
    citySeq += 1
    options.onResetExtra()
  }

  async function loadCities(
    upAreaId: string | number | undefined,
    keepCity: boolean
  ): Promise<void> {
    const seq = ++citySeq
    const list = await loadSubAreaOptions(upAreaId)
    if (seq !== citySeq) return
    cities.value = list
    if (!keepCity) form.city = ''
  }

  async function handleProvinceChange(value: string): Promise<void> {
    await loadCities(value, false)
  }

  async function init(): Promise<void> {
    const token = ++loadToken
    const isCurrent = () => token === loadToken
    resetDetailState()
    loading.value = true
    try {
      const provinceList = await listProvinceApi()
      if (!isCurrent()) return
      provinces.value = provinceList as ProjectAreaItem[]
      const currentProjectId = options.projectId.value
      if (currentProjectId) {
        const data = await loadProjectDetailData(currentProjectId)
        if (!isCurrent()) return
        const state = applyProjectBase(form, data.projectBase)
        if (!form.projectId) form.projectId = currentProjectId
        otherProjectCate.value = state.otherProjectCate
        isOtherProject.value = state.isOtherProject
        persons.value = ensureArray<ProjectPersonRow>(data.projectManagePersons)
        priceChanges.value = ensureArray<ProjectPriceChangeRow>(data.projectPriceChanges)
        outputs.value = ensureArray<ProjectOutputRow>(data.outputLists)
        materials.value = ensureArray<ProjectMaterialRow>(data.materialCostLists)
        atts.value = ensureArray<ProjectAttachmentRow>(data.atts)
        if (form.province) await loadCities(form.province, true)
        if (!isCurrent()) return
        await options.onAfterDetailLoaded(currentProjectId, isCurrent)
      } else {
        const provinceId = String(authStore.userInfo?.provinceId ?? '')
        form.province = provinceId
        await loadCities(provinceId, true)
        if (!isCurrent()) return
      }
    } finally {
      if (isCurrent()) loading.value = false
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
      await saveProjectData(payload, Boolean(options.projectId.value))
      ElMessage.success({ message: '保存成功！', duration: 1500 })
      options.router.push({ path: '/project/index', query: { type: '1' } })
    } finally {
      saving.value = false
    }
  }

  async function onDelete(): Promise<void> {
    if (!options.projectId.value) return
    try {
      await ElMessageBox.confirm('您确认要删除该项目数据?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await removeProjectApi(options.projectId.value)
    ElMessage.success({ message: '删除成功！', duration: 1500 })
    options.router.push({ path: '/project/index', query: { type: '1' } })
  }

  return {
    form,
    provinces,
    cities,
    otherProjectCate,
    isOtherProject,
    persons,
    priceChanges,
    outputs,
    materials,
    atts,
    loading,
    saving,
    handleProvinceChange,
    init,
    onSave,
    onDelete
  }
}
