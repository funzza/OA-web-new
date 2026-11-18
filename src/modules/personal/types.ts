/**
 * 个人中心、修改密码与个人日程模块类型定义
 * 对齐旧前端：
 * - src/views/system/user/ChangePwd.vue (修改密码)
 * - src/views/system/user/CurrUserView.vue (用户信息)
 * - src/views/personal/Index.vue (个人日程列表)
 * - src/views/personal/show/ScheduleEdit.vue (日程编辑弹窗)
 */

import type { SchedulePayload } from '@/api'

/** 修改密码表单 */
export interface ChangePwdForm {
  oldPwd: string
  newPwd: string
  onceNewPwd: string
}

/** 密码规则校验结果 */
export interface PasswordValidationResult {
  valid: boolean
  message: string
}

/** 修改密码提交载荷 */
export interface ModPasswdPayload {
  oldPwd: string
  newPwd: string
}

/** 用户信息页签标识：1 登录信息, 2 更换头像, 3 我的档案(占位), 4 系统介绍 */
export type CurrUserTabKey = 1 | 2 | 3 | 4

/**
 * 个人日程表单数据结构
 * 数值字段标注 number | string：后端 Jackson2Object 全局把 null 序列化为 ""，
 * 回填与提交前必须做 `!== '' && != null` 空串非空守卫（铁律④）
 */
export interface PersonalScheduleForm {
  schId?: number | string
  schTitle: string
  schRecord: string
  startTime: string | number
  endTime: string | number
  schType: string | number
  schToUser?: number | string
  schToUserName?: string
  importance?: number | string
}

/** 数据字典键值项契约 */
export interface ScheduleDictItem {
  keyValue: string | number
  valueName: string
}

/** 操作人基础信息 */
export interface ScheduleOperator {
  userId?: number | string
  userName?: string
}

export type { SchedulePayload }
