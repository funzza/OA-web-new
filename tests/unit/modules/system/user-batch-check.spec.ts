import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  checkUserBatchOption,
  BATCH_OPTION_META
} from '@/modules/system/user/composables/useUserBatchCheck'
import type { SystemUserItem } from '@/api'

describe('系统用户批量操作前置校验纯函数 (user-batch-check.spec.ts)', () => {
  it('判空：列表为空或未选择时返回提示并阻止操作', () => {
    const res1 = checkUserBatchOption([], 1)
    expect(res1.isOk).toBe(false)
    expect(res1.ids).toEqual([])
    expect(res1.error).toBe('请选择需要操作的信息！')

    const res2 = checkUserBatchOption(asDirtyBackendPayload<SystemUserItem[]>(null), 2)
    expect(res2.isOk).toBe(false)
    expect(res2.error).toBe('请选择需要操作的信息！')
  })

  it('type=1 (批量重置密码)：无状态冲突限制，收集 ids 并通过', () => {
    const rows: SystemUserItem[] = [
      { userId: 101, userName: '张三', loginCode: 'zhangsan', state: 0, lockState: 1 },
      { userId: 102, userName: '李四', loginCode: 'lisi', state: 1, lockState: 0 }
    ]
    const res = checkUserBatchOption(rows, 1)
    expect(res.isOk).toBe(true)
    expect(res.ids).toEqual([101, 102])
    expect(res.error).toBe('')
  })

  it('type=2 (批量启用)：存在非停用态(state!=0)时拦截并报错', () => {
    const invalidRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', state: 0 },
      { userId: 2, userName: '用户2', loginCode: 'u2', state: 1 }
    ]
    const failRes = checkUserBatchOption(invalidRows, 2)
    expect(failRes.isOk).toBe(false)
    expect(failRes.error).toBe('不能启用已经启用的信息！')
    expect(failRes.ids).toEqual([1, 2])

    const validRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', state: 0 },
      { userId: 2, userName: '用户2', loginCode: 'u2', state: '0' }
    ]
    const successRes = checkUserBatchOption(validRows, 2)
    expect(successRes.isOk).toBe(true)
    expect(successRes.error).toBe('')
  })

  it('type=3 (批量停用)：存在非启用态(state!=1)时拦截并报错', () => {
    const invalidRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', state: 1 },
      { userId: 2, userName: '用户2', loginCode: 'u2', state: 0 }
    ]
    const failRes = checkUserBatchOption(invalidRows, 3)
    expect(failRes.isOk).toBe(false)
    expect(failRes.error).toBe('不能停用已经停用的信息！')

    const validRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', state: 1 },
      { userId: 2, userName: '用户2', loginCode: 'u2', state: '1' }
    ]
    const successRes = checkUserBatchOption(validRows, 3)
    expect(successRes.isOk).toBe(true)
    expect(successRes.error).toBe('')
  })

  it('type=4 (批量锁定)：存在已锁定(lockState!=0)时拦截并报错', () => {
    const invalidRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', lockState: 0 },
      { userId: 2, userName: '用户2', loginCode: 'u2', lockState: 1 }
    ]
    const failRes = checkUserBatchOption(invalidRows, 4)
    expect(failRes.isOk).toBe(false)
    expect(failRes.error).toBe('不能锁定已经锁定的信息！')

    const validRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', lockState: 0 },
      { userId: 2, userName: '用户2', loginCode: 'u2', lockState: '0' }
    ]
    const successRes = checkUserBatchOption(validRows, 4)
    expect(successRes.isOk).toBe(true)
  })

  it('type=5 (批量解锁)：存在未锁定(lockState!=1)时拦截并报错', () => {
    const invalidRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', lockState: 1 },
      { userId: 2, userName: '用户2', loginCode: 'u2', lockState: 0 }
    ]
    const failRes = checkUserBatchOption(invalidRows, 5)
    expect(failRes.isOk).toBe(false)
    expect(failRes.error).toBe('不能解锁未锁定的信息！')

    const validRows: SystemUserItem[] = [
      { userId: 1, userName: '用户1', loginCode: 'u1', lockState: 1 },
      { userId: 2, userName: '用户2', loginCode: 'u2', lockState: '1' }
    ]
    const successRes = checkUserBatchOption(validRows, 5)
    expect(successRes.isOk).toBe(true)
  })

  it('BATCH_OPTION_META 对齐旧前端确认与成功提示文案', () => {
    expect(BATCH_OPTION_META[1].confirmMsg).toBe('您确认重置选中的用户的密码吗？')
    expect(BATCH_OPTION_META[1].successMsg).toBe('重置密码成功！')

    expect(BATCH_OPTION_META[2].confirmMsg).toBe('您确认启用选中的用户吗？')
    expect(BATCH_OPTION_META[2].successMsg).toBe('启用成功！')

    expect(BATCH_OPTION_META[3].confirmMsg).toBe('您确认停用选中的用户吗？')
    expect(BATCH_OPTION_META[3].successMsg).toBe('停用成功！')

    expect(BATCH_OPTION_META[4].confirmMsg).toBe('您确定锁定选中的用户吗？')
    expect(BATCH_OPTION_META[4].successMsg).toBe('锁定成功！')

    expect(BATCH_OPTION_META[5].confirmMsg).toBe('您确定解锁选中的用户吗？')
    expect(BATCH_OPTION_META[5].successMsg).toBe('解锁成功！')
  })
})
