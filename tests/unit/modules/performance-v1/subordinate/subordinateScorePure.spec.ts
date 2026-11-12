/**
 * T-0037 subordinate 组 —— Score 页纯函数单元测试
 * 覆盖：报送名单三桶统计与 staffSize、名单文案拼装（顿号结尾替换/空桶兜底）、
 * 截止时间超时判定与条幅文案、关联部门绩效系数查找。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/performance/subordinatePerformanceMangement/Score.vue:140-162、:215-231、:262-308
 * 依赖说明：无真实后端（D19），全部为纯函数本地 fixture。
 */

import { describe, expect, it } from 'vitest'
import {
  buildDeadlineMsg,
  buildSubmissionRoster,
  buildSubmitConfirmMessage,
  buildUnfinishedToastMessage,
  findDepartmentCoefficient,
  isDeadlineExpired,
  replaceTrailingDunHao,
  type SubmissionRosterItem
} from '@/modules/performance-v1/composables/subordinateScorePure'

function staff(overrides: Partial<SubmissionRosterItem> = {}): SubmissionRosterItem {
  return { staffName: '张三', disableAssessment: 0, leaderFormFillInTime: '', ...overrides }
}

describe('buildSubmissionRoster：报送名单三桶统计（旧 :272-284）', () => {
  it('已打分/未打分/免考核分别入桶，staffSize 为已打分人数', () => {
    const roster = buildSubmissionRoster([
      staff({ staffName: '张三', leaderFormFillInTime: '2026-01-02' }),
      staff({ staffName: '李四', leaderFormFillInTime: '' }),
      staff({ staffName: '王五', disableAssessment: 1 })
    ])
    expect(roster.finishPerformanceNames).toBe('张三、')
    expect(roster.unFinishPerformanceNames).toBe('李四、')
    expect(roster.dispensePerformanceNames).toBe('王五、')
    expect(roster.staffSize).toBe(1)
  })

  it('全部免考核：staffSize=0（未打分桶为空，可进入 confirm 报送）', () => {
    const roster = buildSubmissionRoster([
      staff({ staffName: '张三', disableAssessment: 1 }),
      staff({ staffName: '李四', disableAssessment: '1' })
    ])
    expect(roster.staffSize).toBe(0)
    expect(roster.unFinishPerformanceNames).toBe('')
    expect(roster.finishPerformanceNames).toBe('')
    expect(roster.dispensePerformanceNames).toBe('张三、李四、')
  })

  it('空列表：三桶全空、staffSize=0（旧空名单仍走 confirm）', () => {
    const roster = buildSubmissionRoster([])
    expect(roster.finishPerformanceNames).toBe('')
    expect(roster.unFinishPerformanceNames).toBe('')
    expect(roster.dispensePerformanceNames).toBe('')
    expect(roster.staffSize).toBe(0)
  })
})

describe('名单文案拼装（旧 :295、:301-305）', () => {
  it('replaceTrailingDunHao：仅末尾顿号替换为「。\n」', () => {
    expect(replaceTrailingDunHao('张三、李四、')).toBe('张三、李四。\n')
    expect(replaceTrailingDunHao('张三')).toBe('张三')
    expect(replaceTrailingDunHao('无。')).toBe('无。')
  })

  it('未打分阻断 toast 文案', () => {
    expect(buildUnfinishedToastMessage('张三、李四、')).toBe(
      '存在以下人员未完成填报/打分绩效考核:\n张三、李四。\n'
    )
  })

  it('confirm 文案：非空名单逐字保留旧拼装', () => {
    const message = buildSubmitConfirmMessage({
      unFinishPerformanceNames: '',
      finishPerformanceNames: '张三、李四、',
      dispensePerformanceNames: '王五、',
      staffSize: 2
    })
    expect(message).toBe(
      '已进行绩效考核打分人员: 张三、李四。\n  无需进行绩效考核打分人员: 王五。\n' +
        '\n\n 确认报送本期绩效考核结果嘛？(报送后不可进行修改)'
    )
  })

  it('confirm 文案：空桶兜底 finish=「无。」、dispense=「无」（旧 :286-292）', () => {
    const message = buildSubmitConfirmMessage({
      unFinishPerformanceNames: '',
      finishPerformanceNames: '',
      dispensePerformanceNames: '',
      staffSize: 0
    })
    expect(message).toContain('已进行绩效考核打分人员: 无。')
    expect(message).toContain('  无需进行绩效考核打分人员: 无')
  })
})

describe('截止时间判定（旧 :140-162）', () => {
  const now = new Date('2026-01-15T10:00:00')

  it('isDeadlineExpired：超过截止时间为 true，未到为 false', () => {
    expect(isDeadlineExpired('2026-01-01 18:00:00', now)).toBe(true)
    expect(isDeadlineExpired('2026-02-01 18:00:00', now)).toBe(false)
  })

  it("deadline 空串/undefined 时为 Invalid Date 恒未超时（旧 new Date('') 行为）", () => {
    expect(isDeadlineExpired('', now)).toBe(false)
    expect(isDeadlineExpired(undefined, now)).toBe(false)
  })

  it('buildDeadlineMsg：超时追加「 （已超时）」（全角空格保留）', () => {
    expect(buildDeadlineMsg('2026-01-01 18:00:00', now)).toBe('2026-01-01 18:00:00 （已超时）')
    expect(buildDeadlineMsg('2026-02-01 18:00:00', now)).toBe('2026-02-01 18:00:00')
  })

  it('buildDeadlineMsg：deadline 为 undefined 时返回空串（条幅显示「报送截止时间：」）', () => {
    expect(buildDeadlineMsg(undefined, now)).toBe('')
  })
})

describe('findDepartmentCoefficient：关联系数查找（旧 :215-224）', () => {
  it('按 orgPerformanceScoreLevel 宽松 == 匹配 DEPARTMENT_LEVEL_OPTIONS', () => {
    expect(findDepartmentCoefficient(0)).toBe('1.2')
    expect(findDepartmentCoefficient('1')).toBe('1')
    expect(findDepartmentCoefficient(2)).toBe('0.9')
    expect(findDepartmentCoefficient(3)).toBe('0.8')
  })

  it("评级不存在返回 undefined（调用方 toast 阻断）；空串因 0 == '' 宽松命中「优秀」系数（旧行为保留）", () => {
    expect(findDepartmentCoefficient(9)).toBeUndefined()
    expect(findDepartmentCoefficient(null)).toBeUndefined()
    expect(findDepartmentCoefficient(undefined)).toBeUndefined()
    expect(findDepartmentCoefficient('')).toBe('1.2')
  })
})
