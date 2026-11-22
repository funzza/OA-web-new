/**
 * F-002 分片 B1 回归单测：在建项目核心模块 6 组件 / 11 处自定义字典源断言
 *
 * 验证下列 11 处字典拉取全部走自定义字典 `/custom/dict/getDictValByKeyCode`
 * （`getCustomDictValByKeyCodeApi`），严禁回退为系统字典 `sm`：
 * 1. ProjectAttachmentPanel：attachType
 * 2. ProjectBaseInfoFields：qualityRequirement、projectProperty（OaDictSelect source="custom"）
 * 3. ProjectMaterialCostTable：metericalType、unit（OaDictSelect source="custom"）
 * 4. ProjectListFilterBar：projectProperty
 * 5. SubItemBasicInfo：projectProperty（OaDictSelect source="custom"）
 * 6. SubItemContract：humanContract、materialContract、mechanicalContract、otherContract
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import * as projectCoreApi from '@/api/project/core'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { clearDictCache } from '@/components/dict/useDict'
import ProjectAttachmentPanel from '@/modules/project-core/components/form/ProjectAttachmentPanel.vue'
import ProjectBaseInfoFields from '@/modules/project-core/components/form/ProjectBaseInfoFields.vue'
import ProjectMaterialCostTable from '@/modules/project-core/components/form/ProjectMaterialCostTable.vue'
import ProjectListFilterBar from '@/modules/project-core/components/list/ProjectListFilterBar.vue'
import SubItemBasicInfo from '@/modules/project-core/components/subitem/SubItemBasicInfo.vue'
import SubItemContract from '@/modules/project-core/components/subitem/SubItemContract.vue'
import {
  createEmptyProjectForm,
  provideProjectFormContext
} from '@/modules/project-core/composables/useProjectForm'
import type { ProjectListFilterModel } from '@/modules/project-core/types'

let customDictSpy: MockInstance<typeof dictApi.getCustomDictValByKeyCodeApi>
let smDictSpy: MockInstance<typeof dictApi.getSmDictValByKeyCodeApi>

function createFilterModel(): ProjectListFilterModel {
  return {
    projectName: '',
    manager: '',
    engineer: '',
    contractor: '',
    isProvince: '',
    areaName: '',
    bidDate: '',
    projectState: '',
    startTime: '',
    endTime: '',
    pageNo: 1,
    pageSize: 10
  }
}

beforeEach(() => {
  clearDictCache()
  customDictSpy = vi
    .spyOn(dictApi, 'getCustomDictValByKeyCodeApi')
    .mockResolvedValue([{ keyValue: '1', valueName: '测试选项' }])
  smDictSpy = vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
  vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({})
  vi.spyOn(projectCoreApi, 'pageProjectSubItemContractApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  clearDictCache()
})

describe('F-002 分片 B1：project-core 11 处自定义字典源回归断言', () => {
  it('ProjectAttachmentPanel 使用 custom 源拉取 attachType', async () => {
    const wrapper = mount(ProjectAttachmentPanel, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('attachType')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ProjectBaseInfoFields 使用 custom 源拉取 qualityRequirement 与 projectProperty', async () => {
    const Host = defineComponent({
      name: 'BaseInfoDictHost',
      setup() {
        provideProjectFormContext(createEmptyProjectForm())
        return () => h(ProjectBaseInfoFields)
      }
    })
    const wrapper = mount(Host, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const selects = wrapper.findAllComponents(OaDictSelect)
    const pairs = selects.map((item) => ({
      source: item.props('source'),
      keyCode: item.props('keyCode')
    }))
    expect(pairs).toEqual([
      { source: 'custom', keyCode: 'qualityRequirement' },
      { source: 'custom', keyCode: 'projectProperty' }
    ])
    expect(customDictSpy).toHaveBeenCalledWith('qualityRequirement')
    expect(customDictSpy).toHaveBeenCalledWith('projectProperty')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ProjectMaterialCostTable 使用 custom 源拉取 metericalType 与 unit', async () => {
    const wrapper = mount(ProjectMaterialCostTable, {
      props: {
        modelValue: [
          {
            metericalType: '',
            metericalTypeName: '',
            metericalName: '',
            company: '',
            companyName: '',
            contractNumber: '',
            changeNumber: '',
            remark: ''
          }
        ]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const selects = wrapper.findAllComponents(OaDictSelect)
    const pairs = selects.map((item) => ({
      source: item.props('source'),
      keyCode: item.props('keyCode')
    }))
    expect(pairs).toContainEqual({ source: 'custom', keyCode: 'metericalType' })
    expect(pairs).toContainEqual({ source: 'custom', keyCode: 'unit' })
    expect(customDictSpy).toHaveBeenCalledWith('metericalType')
    expect(customDictSpy).toHaveBeenCalledWith('unit')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ProjectListFilterBar 使用 custom 源拉取 projectProperty', async () => {
    const wrapper = mount(ProjectListFilterBar, {
      props: { modelValue: createFilterModel() },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('projectProperty')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('SubItemBasicInfo 使用 custom 源拉取 projectProperty', async () => {
    const wrapper = mount(SubItemBasicInfo, {
      props: { projectId: '' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const dictSelect = wrapper.findComponent(OaDictSelect)
    expect(dictSelect.exists()).toBe(true)
    expect(dictSelect.props('source')).toBe('custom')
    expect(dictSelect.props('keyCode')).toBe('projectProperty')
    expect(customDictSpy).toHaveBeenCalledWith('projectProperty')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('SubItemContract 使用 custom 源拉取 4 类合同字典', async () => {
    const wrapper = mount(SubItemContract, {
      props: { projectId: '' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('humanContract')
    expect(customDictSpy).toHaveBeenCalledWith('materialContract')
    expect(customDictSpy).toHaveBeenCalledWith('mechanicalContract')
    expect(customDictSpy).toHaveBeenCalledWith('otherContract')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
