/**
 * 个人中心纯函数集合：密码校验、MD5 计算、头像校验、日程格式化与提交载荷
 * 落实旧前端逻辑与问题单修复：
 * - LI-066：修改密码提交漏校验复杂度与长度
 * - LI-067：个人信息页读取未定义变量 avatar 与图片校验
 * - LI-068：个人日程重置未恢复日期与时间回填截断时分秒
 */

import { md5Hex } from '@/core/crypto/md5'
import type {
  ChangePwdForm,
  ModPasswdPayload,
  PasswordValidationResult,
  PersonalScheduleForm,
  ScheduleOperator,
  SchedulePayload
} from '../types'

/** 密码复杂度正则（原样对齐 validator.js:55） */
export const PASSWORD_COMPLEXITY_REGEX =
  /^(?=.*[a-zA-Z])(?=.*\d).{8,}|(?=.*[a-zA-Z])(?=.*[\W_]).{8,}|(?=.*\d)(?=.*[\W_]).{8,}$/

/** 正数校验正则（对齐 validator.js:54） */
const POSITIVE_PATTERN = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/**
 * 校验日程类型是否为非空且合法的正值或 0
 */
export function isPositiveValue(value: unknown): boolean {
  const text = String(value ?? '').trim()
  if (text === '') return false
  return POSITIVE_PATTERN.test(text) || text === '0'
}

/**
 * 修改密码表单校验纯函数（落实 LI-066）
 * 完整覆盖：必填、50 字符长度、初始密码、相同旧密码、复杂度正则、两次一致
 */
export function validatePasswordChange(form: ChangePwdForm): PasswordValidationResult {
  const oldPwd = form.oldPwd ?? ''
  const newPwd = form.newPwd ?? ''
  const onceNewPwd = form.onceNewPwd ?? ''

  if (!oldPwd) {
    return { valid: false, message: '原密码不能为空' }
  }
  if (!newPwd) {
    return { valid: false, message: '新密码不能为空' }
  }
  if (!onceNewPwd) {
    return { valid: false, message: '确认密码不能为空' }
  }
  if (newPwd.length > 50 || onceNewPwd.length > 50) {
    return { valid: false, message: '密码过长(不超过50个字符)' }
  }
  if (newPwd === '000000') {
    return { valid: false, message: '新密码不能为初始密码！' }
  }
  if (newPwd === oldPwd) {
    return { valid: false, message: '新密码不能与旧密码相同！' }
  }
  if (!PASSWORD_COMPLEXITY_REGEX.test(newPwd)) {
    return {
      valid: false,
      message: '新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项'
    }
  }
  if (newPwd !== onceNewPwd) {
    return { valid: false, message: '新密码两次输入不一致！' }
  }

  return { valid: true, message: '' }
}

/**
 * 构造修改密码的 MD5 加密载荷
 */
export function buildModPasswdPayload(form: { oldPwd: string; newPwd: string }): ModPasswdPayload {
  return {
    oldPwd: md5Hex(form.oldPwd),
    newPwd: md5Hex(form.newPwd)
  }
}

/**
 * 校验上传头像文件是否为合法图片类型（落实 LI-067，对齐 CurrUserView.vue:199）
 */
export function validateAvatarImageFile(file: { name?: string; type?: string }): {
  valid: boolean
  message: string
} {
  const name = file.name || ''
  const type = (file.type || '').toLowerCase()
  const validExtensions = /\.(jpe?g|png|gif)$/i
  const validMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/jpg']

  const isExtValid = validExtensions.test(name)
  const isMimeValid = validMimes.includes(type)

  if (!isExtValid && !isMimeValid) {
    return { valid: false, message: '头像必须为图片' }
  }
  return { valid: true, message: '' }
}

/**
 * 获取当前日期（YYYY-MM-DD，用于初始化与重置恢复，落实 LI-068）
 */
export function getTodayYmd(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 将时间转换为规范的 YYYY-MM-DD HH:mm:ss 字符串（保留时分秒精度，落实 LI-068）
 */
export function formatScheduleDateString(val: string | number | Date | null | undefined): string {
  if (val === null || val === undefined || val === '') {
    return ''
  }

  let dateObj: Date
  if (val instanceof Date) {
    dateObj = val
  } else if (typeof val === 'number') {
    dateObj = new Date(val)
  } else {
    const trimmed = String(val).trim()
    // 若纯数字（毫秒时间戳）
    if (/^\d{10,13}$/.test(trimmed)) {
      dateObj = new Date(Number(trimmed))
    } else {
      dateObj = new Date(trimmed.replace(/-/g, '/'))
    }
  }

  if (Number.isNaN(dateObj.getTime())) {
    return String(val)
  }

  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  const hh = String(dateObj.getHours()).padStart(2, '0')
  const mm = String(dateObj.getMinutes()).padStart(2, '0')
  const ss = String(dateObj.getSeconds()).padStart(2, '0')

  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`
}

/**
 * 组装日程保存/修改提交载荷（毫秒时间戳转换）
 * importance 做空串非空守卫：后端 Jackson2Object 把 null 序列化为 ""，?? 不拦截空串（铁律④）
 */
export function buildScheduleSaveOrUpdatePayload(
  form: PersonalScheduleForm,
  operator: ScheduleOperator
): SchedulePayload {
  const startMs = new Date(form.startTime).getTime()
  const endMs = new Date(form.endTime).getTime()

  const payload: SchedulePayload = {
    schTitle: form.schTitle,
    schRecord: form.schRecord,
    startTime: Number.isNaN(startMs) ? 0 : startMs,
    endTime: Number.isNaN(endMs) ? 0 : endMs,
    schType: form.schType,
    importance:
      form.importance !== '' && form.importance !== null && form.importance !== undefined
        ? form.importance
        : 1,
    schToUser: form.schToUser ?? operator.userId,
    schToUserName: form.schToUserName ?? operator.userName
  }

  if (form.schId !== undefined && form.schId !== null && form.schId !== '') {
    payload.schId = form.schId
  }

  return payload
}
