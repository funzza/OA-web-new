/**
 * T-0037 settings 组 —— 员工/部门考核设置列表页纯函数与会话存储单元测试
 * 覆盖：筛选默认值、列表单元格文案、部门启停确认与 toast 文案（含旧残缺文案
 * 原样保留）、评审部门三态与本地删除、行缓存与页码回写键契约。
 *
 * 对照旧前端（基准 76d3468）：
 * src/views/performance/setting/EmployeeSetting.vue:142-146/:192-203/:466-473、
 * src/views/performance/setting/DepartmentSetting.vue:25-46/:280-372、
 * src/views/performance/setting/EmployeeConfigDetail.vue:157-158/:410-414。
 */

import { afterEach, describe, expect, it } from 'vitest'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'
import {
  DEPARTMENT_SETTING_PARAMS_DEFAULTS,
  EMPLOYEE_SETTING_FILTER_DEFAULTS,
  assessmentFormCellState,
  assessmentFormCellText,
  carryForwardCellText,
  contentTypeCellText,
  deptStateConfirmText,
  deptStateToastText,
  deptStateValue,
  evaluatingCountDisplay,
  evaluatingOrgListState,
  evaluationTypeCellText,
  jobLevelCellText,
  performanceCycleCellText,
  removeEvaluatingOrgLocally
} from '@/modules/performance-v1/composables/settingListPure'
import {
  EMPLOYEE_CONFIG_ROW_KEY_PREFIX,
  EMPLOYEE_SETTING_FILTER_KEY,
  employeeConfigRowKey,
  readEmployeeConfigRow,
  saveEmployeeConfigRow,
  saveEmployeeSettingFilter,
  takeEmployeeSettingFilterPage,
  type SettingStorageLike
} from '@/modules/performance-v1/composables/settingStorage'
import { createMemoryStorage } from '@/core/storage'

/** 包一层 JSON 存取的内存 sessionStorage 替身 */
function memorySessionStorage(): SettingStorageLike {
  const backing = createMemoryStorage()
  return {
    getItem: (key) => backing.getItem(key),
    setItem: (key, value) => backing.setItem(key, value),
    removeItem: (key) => backing.removeItem(key)
  }
}

describe('员工设置筛选默认值（旧 EmployeeSetting.vue:192-203）', () => {
  it('paramData 逐字段一致', () => {
    expect(EMPLOYEE_SETTING_FILTER_DEFAULTS).toEqual({
      pageNo: 1,
      pageSize: 10,
      userName: '',
      orgId: '',
      configured: '',
      disableAssessment: '',
      performanceCycle: '',
      contentType: '',
      evaluationType: '',
      jobLevel: ''
    })
  })

  it('部门设置查询默认值（旧 DepartmentSetting.vue:119-122）', () => {
    expect(DEPARTMENT_SETTING_PARAMS_DEFAULTS).toEqual({ pageNo: 1, pageSize: 10 })
  })
})

describe('员工列表单元格文案（旧 :119-146/:475-485）', () => {
  it('职级列：1 管理层员工 / 0 基层员工 / 其他 未定义', () => {
    expect(jobLevelCellText(1)).toBe('管理层员工')
    expect(jobLevelCellText(0)).toBe('基层员工')
    expect(jobLevelCellText('1')).toBe('管理层员工')
    expect(jobLevelCellText(2)).toBe('未定义')
    expect(jobLevelCellText(null)).toBe('未定义')
  })

  it('周期列：1 季度考核否则月度考核', () => {
    expect(performanceCycleCellText(1)).toBe('季度考核')
    expect(performanceCycleCellText(0)).toBe('月度考核')
    expect(performanceCycleCellText('1')).toBe('季度考核')
    expect(performanceCycleCellText(null)).toBe('月度考核')
  })

  it('规则列经 performance-shared 映射兜底 "-"', () => {
    expect(contentTypeCellText(0)).toBe('指标评分表')
    expect(contentTypeCellText(1)).toBe('工作计划表')
    expect(contentTypeCellText(9)).toBe('-')
    expect(evaluationTypeCellText(0)).toBe('分数制')
    expect(evaluationTypeCellText(1)).toBe('等级制')
    expect(carryForwardCellText(0)).toBe('不续入')
    expect(carryForwardCellText(1)).toBe('上期计划续入')
  })

  it('考核表状态列（旧 :142-146）', () => {
    expect(assessmentFormCellState({ disableAssessment: 1, formId: 'F1' })).toBe('disabled')
    expect(assessmentFormCellText({ disableAssessment: 1, formId: 'F1' })).toBe('已停用')
    expect(assessmentFormCellState({ disableAssessment: 0, formId: '' })).toBe('missing')
    expect(assessmentFormCellText({ disableAssessment: 0, formId: null })).toBe('未配置')
    expect(assessmentFormCellState({ disableAssessment: 0, formId: 'F1' })).toBe('configured')
    expect(assessmentFormCellText({ disableAssessment: 0, formId: 'F1' })).toBe('已配置')
  })
})

describe('部门设置列与启停文案（旧 DepartmentSetting.vue:25-46/:280-372）', () => {
  it('评审部门数量列（旧 :25-28）', () => {
    expect(evaluatingCountDisplay({ disableMutualEvaluation: 1, evaluatingCount: 3 }, true)).toBe(
      '已禁用'
    )
    expect(evaluatingCountDisplay({ disableMutualEvaluation: 0, evaluatingCount: 3 }, false)).toBe(
      '已禁用'
    )
    expect(evaluatingCountDisplay({ disableMutualEvaluation: 0, evaluatingCount: 3 }, true)).toBe(
      '3'
    )
    expect(evaluatingCountDisplay({ disableMutualEvaluation: 0 }, true)).toBe('')
  })

  it('评审部门列表列三态（旧 :31-46）', () => {
    expect(evaluatingOrgListState({ disableEvaluation: 1, evaluatingOrgList: [] }, true)).toBe(
      'disabled'
    )
    expect(evaluatingOrgListState({ disableEvaluation: 0, evaluatingOrgList: [] }, false)).toBe(
      'disabled'
    )
    expect(
      evaluatingOrgListState(
        { disableEvaluation: 0, evaluatingOrgList: [{ orgName: '质检部' }] },
        true
      )
    ).toBe('list')
    expect(evaluatingOrgListState({ disableEvaluation: 0, evaluatingOrgList: '/' }, true)).toBe(
      'slash'
    )
    expect(evaluatingOrgListState({ disableEvaluation: 0 }, true)).toBe('slash')
  })

  it('三组启停确认文案逐字（旧 :280-347，互评启用残缺文案原样）', () => {
    expect(deptStateConfirmText('performance', true, '财务部')).toBe(
      '启用后则该部门需要参与考核,您选择启用考核的部门是: 财务部。 您确认启用嘛?'
    )
    expect(deptStateConfirmText('performance', false, '财务部')).toBe(
      '禁用后则该部门无需参与考核,您选择停用考核的部门是: 财务部。 您确认停用嘛?'
    )
    expect(deptStateConfirmText('selfEvaluation', true, '财务部')).toBe(
      '启用后则该部门需要提交部门工作自评,您选择启用自评的部门是: 财务部。 您确认启用嘛?'
    )
    expect(deptStateConfirmText('selfEvaluation', false, '财务部')).toBe(
      '禁用后则该部门无需提交部门工作自评,您选择停用自评的部门是: 财务部。 您确认停用嘛?'
    )
    // 旧 :336 原文残缺「需要参与部门」——按可观察行为原样保留
    expect(deptStateConfirmText('mutualEvaluation', true, '财务部')).toBe(
      '启用后则该部门需要参与部门,您选择启用的部门是: 财务部。 您确认启用嘛?'
    )
    expect(deptStateConfirmText('mutualEvaluation', false, '财务部')).toBe(
      '禁用后则该部门无需参与部门互评,您选择停用的部门是: 财务部。 您确认停用嘛?'
    )
  })

  it('启停成功 toast 与 state 请求值（旧 :296-305 等）', () => {
    expect(deptStateToastText('performance', true, '财务部')).toBe('财务部 考核 启用 成功')
    expect(deptStateToastText('performance', false, '财务部')).toBe('财务部 考核 停用 成功')
    expect(deptStateToastText('selfEvaluation', false, '财务部')).toBe(
      '财务部 部门工作自评 停用 成功'
    )
    expect(deptStateToastText('mutualEvaluation', true, '财务部')).toBe('财务部 部门互评 启用 成功')
    expect(deptStateValue(true)).toBe(0)
    expect(deptStateValue(false)).toBe(1)
  })

  it('本地删除：按索引 splice 且 evaluatingCount 数字自减（旧 :361-366）', () => {
    const item = {
      evaluatingOrgList: [{ orgName: '甲' }, { orgName: '乙' }, { orgName: '丙' }],
      evaluatingCount: 3
    }
    expect(removeEvaluatingOrgLocally(item, 1)).toBe(true)
    expect(item.evaluatingOrgList.map((org) => org.orgName)).toEqual(['甲', '丙'])
    expect(item.evaluatingCount).toBe(2)
    expect(removeEvaluatingOrgLocally({ evaluatingOrgList: [] }, 0)).toBe(false)
    expect(removeEvaluatingOrgLocally({}, 0)).toBe(false)
  })
})

describe('会话存储键契约（旧 EmployeeConfigDetail.vue:157-158/:410-414、EmployeeSetting.vue:342-347/:466-468）', () => {
  it('行缓存写入与读取键名为 performance_employee_config_row_<staffId>', () => {
    const storage = memorySessionStorage()
    const row = { staffId: 7, staffName: '李四', formId: 'F1' }
    saveEmployeeConfigRow(7, row, storage)
    expect(readEmployeeConfigRow(7, storage)).toEqual(row)
    expect(storage.getItem(employeeConfigRowKey(7))).toBeTruthy()
    expect(readEmployeeConfigRow(8, storage)).toBeNull()
  })

  it('损坏 JSON 读返回 null 不抛错', () => {
    const storage = memorySessionStorage()
    storage.setItem(employeeConfigRowKey(9), '{broken')
    expect(readEmployeeConfigRow(9, storage)).toBeNull()
  })

  it('页码回写：取回后即清除；无真值页码返回空串且不清除', () => {
    const storage = memorySessionStorage()
    expect(takeEmployeeSettingFilterPage(storage)).toBe('')
    saveEmployeeSettingFilter('2', storage)
    expect(storage.getItem(EMPLOYEE_SETTING_FILTER_KEY)).toBeTruthy()
    expect(takeEmployeeSettingFilterPage(storage)).toBe('2')
    expect(storage.getItem(EMPLOYEE_SETTING_FILTER_KEY)).toBeNull()
    saveEmployeeSettingFilter(0, storage)
    expect(takeEmployeeSettingFilterPage(storage)).toBe('')
    expect(storage.getItem(EMPLOYEE_SETTING_FILTER_KEY)).not.toBeNull()
  })

  it('键名常量与旧字符串严格一致', () => {
    expect(EMPLOYEE_CONFIG_ROW_KEY_PREFIX).toBe('performance_employee_config_row_')
    expect(EMPLOYEE_SETTING_FILTER_KEY).toBe('performance_employee_setting_filter')
  })

  it('未显式注入 storage 时默认走 @/core/platform 的 sessionTempStorage 适配器', () => {
    const store = new Map<string, string>()
    configurePlatformAdapters({
      storage: {
        sessionBacking: {
          getItem: (key) => store.get(key) ?? null,
          setItem: (key, value) => {
            store.set(key, value)
          },
          removeItem: (key) => {
            store.delete(key)
          },
          clearTracked: () => {
            store.clear()
          }
        }
      }
    })
    try {
      saveEmployeeConfigRow(18, { staffId: 18, staffName: '赵六' })
      expect(readEmployeeConfigRow(18)).toEqual({ staffId: 18, staffName: '赵六' })
      saveEmployeeSettingFilter(4)
      expect(takeEmployeeSettingFilterPage()).toBe(4)
      expect(store.has(EMPLOYEE_SETTING_FILTER_KEY)).toBe(false)
    } finally {
      resetPlatformAdaptersForTest()
    }
  })
})

afterEach(() => {
  resetPlatformAdaptersForTest()
})
