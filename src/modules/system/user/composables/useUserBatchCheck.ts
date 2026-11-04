/**
 * 系统用户批量操作状态校验纯函数与元数据
 * 对照旧前端：src/common/js/utils/util.js:594-627 (checkBatchOption) 与 src/views/system/user/UserGrid.vue:302-365
 */

import type { SystemUserItem } from '@/api'

/**
 * 批量操作类型：
 * 1 - 批量重置密码
 * 2 - 批量启用
 * 3 - 批量停用
 * 4 - 批量锁定
 * 5 - 批量解锁
 */
export type UserBatchOptionType = 1 | 2 | 3 | 4 | 5

/** 校验返回结果契约 */
export interface UserBatchCheckResult {
  isOk: boolean
  ids: Array<number | string>
  error: string
}

/** 批量操作元数据项 */
export interface BatchOptionMetaItem {
  type: UserBatchOptionType
  confirmMsg: string
  successMsg: string
}

/**
 * 批量操作文案配置元数据映射
 * 严格对齐 UserGrid.vue:309-340 的确认文案与成功提示文案
 */
export const BATCH_OPTION_META: Record<UserBatchOptionType, BatchOptionMetaItem> = {
  1: {
    type: 1,
    confirmMsg: '您确认重置选中的用户的密码吗？',
    successMsg: '重置密码成功！'
  },
  2: {
    type: 2,
    confirmMsg: '您确认启用选中的用户吗？',
    successMsg: '启用成功！'
  },
  3: {
    type: 3,
    confirmMsg: '您确认停用选中的用户吗？',
    successMsg: '停用成功！'
  },
  4: {
    type: 4,
    confirmMsg: '您确定锁定选中的用户吗？',
    successMsg: '锁定成功！'
  },
  5: {
    type: 5,
    confirmMsg: '您确定解锁选中的用户吗？',
    successMsg: '解锁成功！'
  }
}

/**
 * 校验用户列表批量操作合法性
 * @param rows 选中的用户列表项
 * @param type 批量操作类型
 */
export function checkUserBatchOption(
  rows: SystemUserItem[],
  type: UserBatchOptionType
): UserBatchCheckResult {
  if (!rows || rows.length === 0) {
    return {
      isOk: false,
      ids: [],
      error: '请选择需要操作的信息！'
    }
  }

  const ids: Array<number | string> = []
  let hasError = false
  let error = ''

  for (const item of rows) {
    if (item.userId !== undefined && item.userId !== null && item.userId !== '') {
      ids.push(item.userId)
    }

    if (hasError) {
      continue
    }

    if (type === 2 && Number(item.state) !== 0) {
      hasError = true
      error = '不能启用已经启用的信息！'
    } else if (type === 3 && Number(item.state) !== 1) {
      hasError = true
      error = '不能停用已经停用的信息！'
    } else if (type === 4 && Number(item.lockState) !== 0) {
      hasError = true
      error = '不能锁定已经锁定的信息！'
    } else if (type === 5 && Number(item.lockState) !== 1) {
      hasError = true
      error = '不能解锁未锁定的信息！'
    }
  }

  return {
    isOk: !hasError,
    ids,
    error: hasError ? error : ''
  }
}
