/**
 * 员工管理页详细信息/人员附件/三类经历状态与动作（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue:110-138（人员附件）、:185-279（三类经历）、
 * :27-105,1159-1203（详细信息）、:806-815,1230-1244,1426-1446（附件保存/上传/回显）
 * 落实 LI-093：④ 切换员工前先清空详情/附件/三类经历残留数据（旧 :1255-1264 未清空，
 * selAttaList 跨员工只增不清）。
 */

import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getStaffEduApi,
  getStaffFileApi,
  getStaffInfoDetailApi,
  getStaffPrecvApi,
  getStaffProjectApi,
  saveStaffDetailApi,
  saveStaffEduApi,
  saveStaffFileApi,
  saveStaffPrecvApi,
  saveStaffProjectApi,
  type StaffEducationItem,
  type StaffFileAttachItem,
  type StaffPrecvItem,
  type StaffProjectItem
} from '@/api/crm/hr'
import { useDict } from '@/components/dict/useDict'
import type {
  EduFormModel,
  ExperienceMode,
  PrecvFormModel,
  ProjectFormModel,
  StaffDetailFormModel
} from '../types'
import { validateIdCard, toDateInputValue, toOptionNumber } from './crmHrPure'
import {
  buildEduPayload,
  buildPrecvPayload,
  buildProjectPayload,
  buildStaffDetailForm,
  buildStaffDetailPayload,
  createEduForm,
  createPrecvForm,
  createProjectForm,
  createStaffDetailForm,
  EXPERIENCE_MAX_COUNT,
  EXPERIENCE_TITLE,
  fillEducationName
} from './staffPure'

export function useStaffDetail() {
  /* ------------------------------ 详细信息 ------------------------------ */
  const detailForm = reactive<StaffDetailFormModel>(createStaffDetailForm())
  const detailLoading = ref(false)

  /* ------------------------------ 人员附件 ------------------------------ */
  const { items: attachTypeItems } = useDict('custom', () => 'staffFileInfoType')
  /** 已添加的附件类型（旧 selAttaList；切换员工时重置，修跨员工累积） */
  const usedAttachTypes = ref<Array<{ keyValue: string; valueName: string }>>([])
  const attachs = ref<StaffFileAttachItem[]>([])

  /* ------------------------------ 三类经历 ------------------------------ */
  const { items: educationItems } = useDict('custom', () => 'education')
  const precvs = ref<StaffPrecvItem[]>([])
  const projects = ref<StaffProjectItem[]>([])
  const educations = ref<StaffEducationItem[]>([])

  /** 经历弹窗状态 */
  const experienceDialogVisible = ref(false)
  const experienceMode = ref<ExperienceMode>('precv')
  const experienceEditingIndex = ref(-1)
  const experienceTitle = ref('')
  const precvForm = reactive<PrecvFormModel>(createPrecvForm())
  const projectForm = reactive<ProjectFormModel>(createProjectForm())
  const eduForm = reactive<EduFormModel>(createEduForm())

  /** 切换员工：整体重置后再加载（LI-093 ④） */
  function resetDetailData() {
    Object.assign(detailForm, createStaffDetailForm())
    usedAttachTypes.value = []
    attachs.value = []
    precvs.value = []
    projects.value = []
    educations.value = []
  }

  async function loadDetail(staffId: number | string) {
    detailLoading.value = true
    try {
      const res = await getStaffInfoDetailApi({ staffId })
      // 铁律④⑤：白名单装配，杜绝响应里的非表单键（假期/*Name 等）挂到 detailForm 后残留写穿库表
      Object.assign(detailForm, buildStaffDetailForm(res, staffId))
    } catch {
      Object.assign(detailForm, createStaffDetailForm())
      detailForm.staffId = staffId
    } finally {
      detailLoading.value = false
    }
  }

  /** 保存详细信息（旧 doSaveDetail:1179-1203：身份证校验失败阻断） */
  async function saveDetail() {
    if (!validateIdCard(detailForm.idCard)) {
      ElMessage.warning('身份证号码错误!请重新核对！')
      return
    }
    await saveStaffDetailApi(buildStaffDetailPayload(detailForm, detailForm.staffId))
    ElMessage.success('保存成功！')
    loadDetail(detailForm.staffId)
  }

  /* ------------------------------ 附件 ------------------------------ */

  /** 打开附件类型选择前的候选列表（过滤已添加类型） */
  function attachTypeOptions() {
    const used = new Set(usedAttachTypes.value.map((item) => String(item.keyValue)))
    return attachTypeItems.value
      .map((item) => ({
        keyValue: String(item.keyValue ?? ''),
        valueName: String(item.valueName ?? '')
      }))
      .filter((item) => item.keyValue && !used.has(item.keyValue))
  }

  /** 添加附件类型（旧 onAddAttaOk:1407-1422：按 keyValue 去重；不再永久禁用字典项） */
  function addAttachTypes(keys: string[]) {
    keys.forEach((key) => {
      const matched = attachTypeItems.value.find((item) => String(item.keyValue ?? '') === key)
      const exists = usedAttachTypes.value.some((item) => String(item.keyValue) === key)
      if (matched && !exists) {
        usedAttachTypes.value.push({
          keyValue: key,
          valueName: String(matched.valueName ?? '')
        })
      }
    })
  }

  /** 某类型下的附件（旧 :124 v-if="item.attachType == sub.keyValue"） */
  function attachsOfType(typeKey: string): StaffFileAttachItem[] {
    return attachs.value.filter((item) => String(item.attachType ?? '') === String(typeKey))
  }

  /** 更新某类型下的附件列表（上传/删除后合回全量数组） */
  function updateAttachsOfType(typeKey: string, items: StaffFileAttachItem[]) {
    const others = attachs.value.filter((item) => String(item.attachType ?? '') !== String(typeKey))
    attachs.value = [...others, ...items.map((item) => ({ ...item, attachType: typeKey }))]
  }

  /** 保存人员附件（旧 saveStaffFile:806-815） */
  async function saveAttachments() {
    await saveStaffFileApi({ staffId: detailForm.staffId, atts: attachs.value })
    ElMessage.success('保存成功！')
    loadStaffFile(detailForm.staffId)
  }

  /** 回显人员附件（旧 getStaffFile:1426-1446：据 atts 反补类型列表） */
  async function loadStaffFile(staffId: number | string) {
    try {
      const res = await getStaffFileApi({ staffId })
      const atts = Array.isArray(res?.atts) ? res.atts : []
      attachs.value = atts
      const typeMap = new Map<string, string>()
      atts.forEach((item) => {
        const key = String(item.attachType ?? '')
        if (key && !typeMap.has(key)) {
          typeMap.set(key, String(item.attachTypeName ?? key))
        }
      })
      usedAttachTypes.value = Array.from(typeMap.entries()).map(([keyValue, valueName]) => ({
        keyValue,
        valueName
      }))
    } catch {
      attachs.value = []
      usedAttachTypes.value = []
    }
  }

  /* ------------------------------ 三类经历 ------------------------------ */

  async function loadPrecvs(staffId: number | string) {
    try {
      const res = await getStaffPrecvApi({ staffId })
      precvs.value = Array.isArray(res?.precvs) ? res.precvs : []
    } catch {
      precvs.value = []
    }
  }

  async function loadProjects(staffId: number | string) {
    try {
      const res = await getStaffProjectApi({ staffId })
      projects.value = Array.isArray(res) ? res : []
    } catch {
      projects.value = []
    }
  }

  async function loadEducations(staffId: number | string) {
    try {
      const res = await getStaffEduApi({ staffId })
      const items = Array.isArray(res?.educations) ? res.educations : []
      // 旧 doGetEdu:1042-1054：按字典反查 educationName
      educations.value = items.map((item) => fillEducationName(item, educationItems.value))
    } catch {
      educations.value = []
    }
  }

  /** 打开经历弹窗（重置表单；上限校验与提示文案对齐旧代码） */
  function openExperienceDialog(mode: ExperienceMode, index = -1) {
    const current =
      mode === 'precv' ? precvs.value : mode === 'project' ? projects.value : educations.value
    if (index < 0 && current.length >= EXPERIENCE_MAX_COUNT[mode]) {
      ElMessage.warning(EXPERIENCE_TITLE[mode].over)
      return
    }
    experienceMode.value = mode
    experienceEditingIndex.value = index
    if (mode === 'precv') {
      Object.assign(precvForm, createPrecvForm())
      if (index >= 0) {
        const row = precvs.value[index]
        precvForm.companyName = String(row.companyName ?? '')
        precvForm.post = String(row.post ?? '')
        // 后端 Date 字段返回 "yyyy-MM-dd HH:mm:ss"，需归一化为日期选择器输入值
        precvForm.beginDate = toDateInputValue(row.beginDate)
        precvForm.endDate = toDateInputValue(row.endDate)
      }
      experienceTitle.value = index >= 0 ? EXPERIENCE_TITLE.precv.edit : EXPERIENCE_TITLE.precv.add
    } else if (mode === 'project') {
      Object.assign(projectForm, createProjectForm())
      if (index >= 0) {
        const row = projects.value[index]
        projectForm.beginDate = toDateInputValue(row.beginDate)
        projectForm.endDate = toDateInputValue(row.endDate)
        projectForm.scale = String(row.scale ?? '')
        projectForm.post = String(row.post ?? '')
      }
      experienceTitle.value =
        index >= 0 ? EXPERIENCE_TITLE.project.edit : EXPERIENCE_TITLE.project.add
    } else {
      Object.assign(eduForm, createEduForm())
      if (index >= 0) {
        const row = educations.value[index]
        // 后端 DefStaffEducation.java:52 education 为 Integer（返回数字），
        // 经 toOptionNumber 归一化以匹配数字选项值，编辑已存记录不再显裸数字
        eduForm.education = toOptionNumber(row.education, '')
        eduForm.mode = String(row.mode ?? '')
        // 教育经历日期为 VARCHAR，按毫秒串存储，toDateInputValue 已兼容
        eduForm.beginDate = toDateInputValue(row.beginDate)
        eduForm.endDate = toDateInputValue(row.endDate)
        eduForm.school = String(row.school ?? '')
        eduForm.major = String(row.major ?? '')
      }
      experienceTitle.value = index >= 0 ? EXPERIENCE_TITLE.edu.edit : EXPERIENCE_TITLE.edu.add
    }
    experienceDialogVisible.value = true
  }

  /** 经历弹窗确定：校验通过后写入本地数组（各弹窗自身校验，LI-093 ④） */
  function submitExperienceDialog(): boolean {
    if (experienceMode.value === 'precv') {
      if (
        !precvForm.companyName.trim() ||
        !precvForm.post.trim() ||
        !precvForm.beginDate ||
        !precvForm.endDate
      ) {
        ElMessage.warning('请完整填写必填项')
        return false
      }
      const row = { ...precvForm }
      if (experienceEditingIndex.value >= 0) {
        precvs.value.splice(experienceEditingIndex.value, 1, row)
      } else {
        precvs.value.push(row)
      }
    } else if (experienceMode.value === 'project') {
      if (!projectForm.beginDate || !projectForm.endDate) {
        ElMessage.warning('请完整填写必填项')
        return false
      }
      const row = { ...projectForm }
      if (experienceEditingIndex.value >= 0) {
        projects.value.splice(experienceEditingIndex.value, 1, row)
      } else {
        projects.value.push(row)
      }
    } else {
      if (
        // 学历为数字型选项值，0 是合法字典项，必须显式判空而非假值判断
        eduForm.education === '' ||
        eduForm.education == null ||
        !eduForm.mode.trim() ||
        !String(eduForm.beginDate ?? '').trim() ||
        !String(eduForm.endDate ?? '').trim() ||
        !eduForm.major.trim()
      ) {
        ElMessage.warning('请完整填写必填项')
        return false
      }
      // 旧 onEduOk:965-970：按字典反查 educationName
      const row: StaffEducationItem = { ...eduForm }
      const filled = fillEducationName(row, educationItems.value)
      if (experienceEditingIndex.value >= 0) {
        educations.value.splice(experienceEditingIndex.value, 1, filled)
      } else {
        educations.value.push(filled)
      }
    }
    experienceDialogVisible.value = false
    return true
  }

  /** 行内删除经历（旧 deleteXxxRow：确认「您确认删除吗？」，仅删本地数组） */
  async function deleteExperience(mode: ExperienceMode, index: number) {
    try {
      await ElMessageBox.confirm('您确认删除吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    if (mode === 'precv') {
      precvs.value.splice(index, 1)
    } else if (mode === 'project') {
      projects.value.splice(index, 1)
    } else {
      educations.value.splice(index, 1)
    }
    ElMessage.success('删除成功！')
  }

  /** 保存三类经历（分别调用各自接口，LI-093 ④） */
  async function saveExperience(mode: ExperienceMode) {
    const staffId = detailForm.staffId
    if (mode === 'precv') {
      await saveStaffPrecvApi(buildPrecvPayload(staffId, precvs.value))
      ElMessage.success('保存成功！')
      loadPrecvs(staffId)
    } else if (mode === 'project') {
      await saveStaffProjectApi(buildProjectPayload(staffId, projects.value))
      ElMessage.success('保存成功！')
      loadProjects(staffId)
    } else {
      await saveStaffEduApi(buildEduPayload(staffId, educations.value))
      ElMessage.success('保存成功！')
      loadEducations(staffId)
    }
  }

  return {
    detailForm,
    detailLoading,
    attachTypeItems,
    usedAttachTypes,
    attachs,
    educationItems,
    precvs,
    projects,
    educations,
    experienceDialogVisible,
    experienceMode,
    experienceEditingIndex,
    experienceTitle,
    precvForm,
    projectForm,
    eduForm,
    resetDetailData,
    loadDetail,
    saveDetail,
    attachTypeOptions,
    addAttachTypes,
    attachsOfType,
    updateAttachsOfType,
    saveAttachments,
    loadStaffFile,
    loadPrecvs,
    loadProjects,
    loadEducations,
    openExperienceDialog,
    submitExperienceDialog,
    deleteExperience,
    saveExperience
  }
}
