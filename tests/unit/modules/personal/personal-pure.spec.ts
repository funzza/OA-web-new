/**
 * 个人中心与修改密码纯函数单元测试
 * 覆盖：
 * - LI-066：修改密码全规则校验与提交拦截
 * - MD5 摘要载荷计算
 * - LI-067：头像文件格式校验
 * - LI-068：日程当天日期格式化、保留时分秒的时间回填与提交载荷组装
 */

import { describe, it, expect } from 'vitest'
import {
  validatePasswordChange,
  buildModPasswdPayload,
  validateAvatarImageFile,
  getTodayYmd,
  formatScheduleDateString,
  isPositiveValue,
  buildScheduleSaveOrUpdatePayload,
  PASSWORD_COMPLEXITY_REGEX
} from '@/modules/personal/utils/personalPure'

describe('validatePasswordChange 密码规则校验 (LI-066)', () => {
  it('为空时准确拦截并给出对应字段提示', () => {
    expect(
      validatePasswordChange({ oldPwd: '', newPwd: 'Password123', onceNewPwd: 'Password123' })
    ).toEqual({ valid: false, message: '原密码不能为空' })

    expect(
      validatePasswordChange({ oldPwd: 'old12345', newPwd: '', onceNewPwd: 'Password123' })
    ).toEqual({ valid: false, message: '新密码不能为空' })

    expect(
      validatePasswordChange({ oldPwd: 'old12345', newPwd: 'Password123', onceNewPwd: '' })
    ).toEqual({ valid: false, message: '确认密码不能为空' })
  })

  it('超过 50 个字符时拦截并提示密码过长', () => {
    const longPwd = 'a'.repeat(51)
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: longPwd,
        onceNewPwd: longPwd
      })
    ).toEqual({ valid: false, message: '密码过长(不超过50个字符)' })

    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: 'Password123',
        onceNewPwd: longPwd
      })
    ).toEqual({ valid: false, message: '密码过长(不超过50个字符)' })
  })

  it('新密码不能为初始密码 000000', () => {
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: '000000',
        onceNewPwd: '000000'
      })
    ).toEqual({ valid: false, message: '新密码不能为初始密码！' })
  })

  it('新密码不能与原密码相同', () => {
    expect(
      validatePasswordChange({
        oldPwd: 'Password123',
        newPwd: 'Password123',
        onceNewPwd: 'Password123'
      })
    ).toEqual({ valid: false, message: '新密码不能与旧密码相同！' })
  })

  it('弱密码不满足复杂度正则时拦截 (长度>=8且至少含字母/数字/特殊字符中两项)', () => {
    // 纯字母（即使超过8位）
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: 'abcdefghij',
        onceNewPwd: 'abcdefghij'
      })
    ).toEqual({
      valid: false,
      message: '新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项'
    })

    // 纯数字（即使超过8位）
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: '1234567890',
        onceNewPwd: '1234567890'
      })
    ).toEqual({
      valid: false,
      message: '新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项'
    })

    // 少于8位（即使含字母数字）
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: 'Pass12',
        onceNewPwd: 'Pass12'
      })
    ).toEqual({
      valid: false,
      message: '新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项'
    })
  })

  it('两次输入不一致时拦截', () => {
    expect(
      validatePasswordChange({
        oldPwd: 'old12345',
        newPwd: 'Password123',
        onceNewPwd: 'Password456'
      })
    ).toEqual({ valid: false, message: '新密码两次输入不一致！' })
  })

  it('合法复杂密码通过全部校验', () => {
    // 字母 + 数字
    expect(
      validatePasswordChange({
        oldPwd: 'OldPassword1',
        newPwd: 'NewPassword2',
        onceNewPwd: 'NewPassword2'
      })
    ).toEqual({ valid: true, message: '' })

    // 字母 + 特殊字符
    expect(
      validatePasswordChange({
        oldPwd: 'OldPassword1',
        newPwd: 'Password@#$',
        onceNewPwd: 'Password@#$'
      })
    ).toEqual({ valid: true, message: '' })

    // 数字 + 特殊字符
    expect(
      validatePasswordChange({
        oldPwd: 'OldPassword1',
        newPwd: '12345678#$',
        onceNewPwd: '12345678#$'
      })
    ).toEqual({ valid: true, message: '' })
  })

  it('PASSWORD_COMPLEXITY_REGEX 严格对齐旧 validator.js:55 正则表达式', () => {
    expect(PASSWORD_COMPLEXITY_REGEX.test('Pass1234')).toBe(true)
    expect(PASSWORD_COMPLEXITY_REGEX.test('Pass####')).toBe(true)
    expect(PASSWORD_COMPLEXITY_REGEX.test('1234####')).toBe(true)
    expect(PASSWORD_COMPLEXITY_REGEX.test('1234567')).toBe(false)
  })
})

describe('buildModPasswdPayload MD5 计算', () => {
  it('正确计算 32 位小写 MD5 摘要', () => {
    const payload = buildModPasswdPayload({
      oldPwd: 'admin',
      newPwd: 'Password123'
    })
    // 'admin' 的 md5 值为 21232f297a57a5a743894a0e4a801fc3
    expect(payload.oldPwd).toBe('21232f297a57a5a743894a0e4a801fc3')
    expect(payload.newPwd).toHaveLength(32)
    expect(payload.newPwd).toMatch(/^[0-9a-f]{32}$/)
  })
})

describe('validateAvatarImageFile 头像图片校验 (LI-067)', () => {
  it('放行合法图片扩展名与 MIME 类型', () => {
    expect(validateAvatarImageFile({ name: 'avatar.png', type: 'image/png' })).toEqual({
      valid: true,
      message: ''
    })
    expect(validateAvatarImageFile({ name: 'photo.JPG', type: 'image/jpeg' })).toEqual({
      valid: true,
      message: ''
    })
    expect(validateAvatarImageFile({ name: 'anim.gif', type: 'image/gif' })).toEqual({
      valid: true,
      message: ''
    })
  })

  it('拦截非图片文件并提示头像必须为图片', () => {
    expect(validateAvatarImageFile({ name: 'resume.pdf', type: 'application/pdf' })).toEqual({
      valid: false,
      message: '头像必须为图片'
    })
    expect(validateAvatarImageFile({ name: 'script.exe', type: '' })).toEqual({
      valid: false,
      message: '头像必须为图片'
    })
  })
})

describe('日程时间处理与提交载荷 (LI-068)', () => {
  it('getTodayYmd 正确格式化当天日期为 YYYY-MM-DD', () => {
    const fixedDate = new Date(2026, 10, 5) // 2026-11-05
    expect(getTodayYmd(fixedDate)).toBe('2026-11-05')
  })

  it('formatScheduleDateString 完整保留时分秒精度，不截断', () => {
    expect(formatScheduleDateString(null)).toBe('')
    expect(formatScheduleDateString('')).toBe('')

    // 毫秒时间戳测试 (2026-11-05 14:30:45)
    const testDate = new Date(2026, 10, 5, 14, 30, 45)
    const timestamp = testDate.getTime()
    expect(formatScheduleDateString(timestamp)).toBe('2026-11-05 14:30:45')
    expect(formatScheduleDateString(String(timestamp))).toBe('2026-11-05 14:30:45')
    expect(formatScheduleDateString(testDate)).toBe('2026-11-05 14:30:45')
  })

  it('isPositiveValue 准确识别正值与 0', () => {
    expect(isPositiveValue('1')).toBe(true)
    expect(isPositiveValue(2)).toBe(true)
    expect(isPositiveValue('0')).toBe(true)
    expect(isPositiveValue('')).toBe(false)
    expect(isPositiveValue(null)).toBe(false)
    expect(isPositiveValue('-1')).toBe(false)
  })

  it('buildScheduleSaveOrUpdatePayload 正确转换时间戳并保留 schId 与执行人', () => {
    const form = {
      schId: 888,
      schTitle: '项目评审会议',
      schRecord: '讨论阶段 3 第一层架构',
      startTime: '2026-11-05 09:00:00',
      endTime: '2026-11-05 11:30:00',
      schType: '1',
      schToUser: 101,
      schToUserName: '张三'
    }

    const payload = buildScheduleSaveOrUpdatePayload(form, {
      userId: 999,
      userName: '当前操作人'
    })

    expect(payload.schId).toBe(888)
    expect(payload.schTitle).toBe('项目评审会议')
    expect(payload.startTime).toBe(new Date('2026-11-05 09:00:00').getTime())
    expect(payload.endTime).toBe(new Date('2026-11-05 11:30:00').getTime())
    expect(payload.schToUser).toBe(101)
    expect(payload.schToUserName).toBe('张三')
    expect(payload.importance).toBe(1)
  })

  it('buildScheduleSaveOrUpdatePayload 新增态默认回退操作人信息', () => {
    const form = {
      schTitle: '新个人日程',
      schRecord: '梳理核对表',
      startTime: '2026-11-05 14:00:00',
      endTime: '2026-11-05 15:00:00',
      schType: '2'
    }

    const payload = buildScheduleSaveOrUpdatePayload(form, {
      userId: 999,
      userName: '当前操作人'
    })

    expect(payload.schId).toBeUndefined()
    expect(payload.schToUser).toBe(999)
    expect(payload.schToUserName).toBe('当前操作人')
  })
})
