/**
 * T-0037 result-progress 组 —— 报送进度纯逻辑单测
 * 对照旧 src/views/performance/progressManagement/Index.vue 与 Detail.vue
 * （只读基准 76d3468）：query.param 解析、摘要字段、三态文案、停用过滤。
 */
import { describe, expect, it } from 'vitest'
import {
  createProgressQueryForm,
  displayCycleLabel,
  displayEmployeeFillIn,
  displayLeaderFillIn,
  filterActiveSubordinates,
  parseProgressParam,
  resolveExaminerParam
} from '@/modules/performance-v1/composables/progressPure'

describe('进度查询参数初始值（旧 Index.vue orgParamData :69-74）', () => {
  it('pageNo=1/pageSize=10/orgId 与 state 默认空串', () => {
    expect(createProgressQueryForm()).toEqual({ pageNo: 1, pageSize: 10, orgId: '', state: '' })
  })
})

describe('query.param 解析（旧 Detail.vue :116 直接 JSON.parse）', () => {
  it('合法 JSON 对象正常解析', () => {
    const raw = JSON.stringify({ examinerId: 5, examinerName: '李四', state: 1 })
    expect(parseProgressParam(raw)).toEqual({ examinerId: 5, examinerName: '李四', state: 1 })
  })

  it('缺参/空串/坏 JSON/非对象返回 null（旧抛错中断渲染，新仓安全解析保持空白展示）', () => {
    expect(parseProgressParam(undefined)).toBeNull()
    expect(parseProgressParam(null)).toBeNull()
    expect(parseProgressParam('')).toBeNull()
    expect(parseProgressParam('not-json{')).toBeNull()
    expect(parseProgressParam('[1,2]')).toBeNull()
    expect(parseProgressParam('"text"')).toBeNull()
  })
})

describe('摘要字段（旧 assemblyParameter :123-130）', () => {
  it('state 真值已完成、否则未完成；examinerId 原样透传（不做字符串化）', () => {
    const summary = resolveExaminerParam({
      examinerName: '李四',
      performanceEnableCount: 3,
      state: 1,
      examinerId: 5
    })
    expect(summary).toEqual({
      examinerName: '李四',
      performanceEnableCount: 3,
      stateDesc: '已完成',
      evaluatorStaffId: 5
    })
    expect(resolveExaminerParam({ examinerId: 9, state: 0 }).stateDesc).toBe('未完成')
    expect(resolveExaminerParam(null)).toEqual({
      examinerName: '',
      performanceEnableCount: '',
      stateDesc: '未完成',
      evaluatorStaffId: ''
    })
  })
})

describe('三态文案（旧 Detail.vue 模板 :28-45）', () => {
  it('员工填报列：已停用 > 未配置考核表 > 已于X填写 > 否', () => {
    expect(displayEmployeeFillIn({ disableAssessment: 1, formId: 'f1' })).toBe('已停用')
    expect(displayEmployeeFillIn({ disableAssessment: 0, formId: '' })).toBe('未配置考核表')
    expect(
      displayEmployeeFillIn({
        disableAssessment: 0,
        formId: 'f1',
        employeeFormState: 1,
        employeeFormFillInTime: '2026-01-02 10:00'
      })
    ).toBe('已于2026-01-02 10:00填写')
    expect(
      displayEmployeeFillIn({ disableAssessment: 0, formId: 'f1', employeeFormState: 0 })
    ).toBe('否')
  })

  it('打分列：已停用 > 未配置考核表 > 空=否 > 已于X打分', () => {
    expect(displayLeaderFillIn({ disableAssessment: 1, formId: 'f1' })).toBe('已停用')
    expect(displayLeaderFillIn({ disableAssessment: 0, formId: '' })).toBe('未配置考核表')
    expect(
      displayLeaderFillIn({ disableAssessment: 0, formId: 'f1', leaderFormFillInTime: '' })
    ).toBe('否')
    expect(
      displayLeaderFillIn({
        disableAssessment: 0,
        formId: 'f1',
        leaderFormFillInTime: '2026-02-03'
      })
    ).toBe('已于2026-02-03打分')
  })

  it('周期列：==1 季度考核，否则月度考核（旧 :35-38）', () => {
    expect(displayCycleLabel(1)).toBe('季度考核')
    expect(displayCycleLabel(0)).toBe('月度考核')
    expect(displayCycleLabel(undefined)).toBe('月度考核')
  })
})

describe('停用过滤（旧 Detail.vue :137：Number(disableAssessment) !== 1）', () => {
  it('过滤数字与字符串的 1，保留其余；空列表安全', () => {
    const list = [
      { staffName: '甲', disableAssessment: 1 },
      { staffName: '乙', disableAssessment: '1' },
      { staffName: '丙', disableAssessment: 0 },
      { staffName: '丁' }
    ]
    expect(filterActiveSubordinates(list).map((item) => item.staffName)).toEqual(['丙', '丁'])
    expect(filterActiveSubordinates(null)).toEqual([])
    expect(filterActiveSubordinates(undefined)).toEqual([])
  })
})
