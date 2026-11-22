/**
 * 行政后勤与快递收发管理模块纯函数单元测试（任务卡 T-0026，T-0065 加固）
 * 覆盖：菜系表单校验与日期双向转换、查询/导出参数组装（含旧冗余键保留）、
 * 快递录入·代签·核实·签收·寄件载荷构造与校验、状态与空值映射、行操作可用性、序号赋值
 * T-0065 新增：LI-105 我的快递双字段兼容兜底、铁律⑤ 全量重置工厂、铁律① 选人回传守卫
 */

import { describe, it, expect } from 'vitest'
import type { StaffItem } from '@/api/staff'
import {
  assignSerialNumbers,
  buildAdminSignPayload,
  buildClientPostPayload,
  buildClientSignPayload,
  buildDownloadParams,
  buildMyExpressQuery,
  buildMyParcelQuery,
  buildMyReceiveQuery,
  buildParcelEnteringPayload,
  buildParcelPageQuery,
  buildParcelPostPayload,
  buildVegetablesPayload,
  buildVegetablesQuery,
  buildVerifyPayload,
  canOperateParcelRow,
  createMyPostForm,
  createMyReceiveSignForm,
  createParcelEntryForm,
  createParcelTakeOutForm,
  createParcelVerifyState,
  createVegetableForm,
  formatCellText,
  formatExpressStateText,
  formatParcelTypeText,
  formatPayTypeText,
  formatReceiveStateText,
  formatVegetablesDate,
  pickMyParcelArrivalTime,
  pickMyParcelCourierCompany,
  pickMyParcelExpressNumber,
  readPickedStaff,
  toVegetablesDatePayload,
  validateAdminSignForm,
  validateParcelEntryForm,
  validateVegetableForm
} from '@/modules/administrator/composables/administratorPure'

/* ------------------------------------------------------------------ */
/* 一、食堂菜系                                                        */
/* ------------------------------------------------------------------ */

describe('T-0026 纯函数：食堂菜系校验与日期转换', () => {
  it('validateVegetableForm：菜系1 为空报错，非空通过', () => {
    expect(validateVegetableForm({ vegetablesName1: '' })).toEqual({
      valid: false,
      message: '菜系1不能为空'
    })
    expect(validateVegetableForm({ vegetablesName1: '   ' })).toEqual({
      valid: false,
      message: '菜系1不能为空'
    })
    expect(validateVegetableForm({ vegetablesName1: '红烧肉' })).toEqual({
      valid: true,
      message: ''
    })
  })

  it('buildVegetablesQuery：默认值兜底且可被覆盖', () => {
    expect(buildVegetablesQuery({})).toEqual({
      pageNo: 1,
      pageSize: 10,
      vageTableName: '',
      vegetablesName: '',
      startTime: '',
      endTime: ''
    })
    expect(
      buildVegetablesQuery({ pageNo: 3, vageTableName: '红烧', startTime: '2026-01-01' })
    ).toEqual({
      pageNo: 3,
      pageSize: 10,
      vageTableName: '红烧',
      vegetablesName: '',
      startTime: '2026-01-01',
      endTime: ''
    })
  })

  it('buildVegetablesQuery：保留旧前端原始拼写 vageTableName（接口契约零改动）', () => {
    expect(Object.keys(buildVegetablesQuery({}))).toContain('vageTableName')
  })

  it('LI-105：vageTableName 与 vegetablesName 双参数同时传递（后端仅读 vegetablesName）', () => {
    const query = buildVegetablesQuery({ vageTableName: '红烧', vegetablesName: '红烧' })
    expect(query.vageTableName).toBe('红烧')
    expect(query.vegetablesName).toBe('红烧')
  })

  it('toVegetablesDatePayload：YYYY-MM-DD 转本地零点毫秒时间戳', () => {
    expect(toVegetablesDatePayload('2026-01-05')).toBe(new Date(2026, 0, 5).getTime())
    expect(toVegetablesDatePayload('2026-12-31')).toBe(new Date(2026, 11, 31).getTime())
  })

  it('toVegetablesDatePayload：空值与非法值均回退空串', () => {
    expect(toVegetablesDatePayload('')).toBe('')
    expect(toVegetablesDatePayload(null)).toBe('')
    expect(toVegetablesDatePayload(undefined)).toBe('')
    expect(toVegetablesDatePayload('   ')).toBe('')
    expect(toVegetablesDatePayload('不是日期')).toBe('')
  })

  it('formatVegetablesDate：日期时间串与时间戳均格式化为 yyyy-MM-dd', () => {
    expect(formatVegetablesDate('2026-01-05 00:00:00')).toBe('2026-01-05')
    expect(formatVegetablesDate('2026-01-05')).toBe('2026-01-05')
    expect(formatVegetablesDate(new Date(2026, 0, 5).getTime())).toBe('2026-01-05')
    expect(formatVegetablesDate('')).toBe('')
    expect(formatVegetablesDate(null)).toBe('')
  })

  it('buildVegetablesPayload：日期字段经时间戳转换，新增态主键为 null', () => {
    expect(
      buildVegetablesPayload({
        vegetablesName1: '红烧肉',
        vegetablesName2: '小炒肉',
        vegetablesName3: '',
        vegetablesDate: '2026-01-05',
        remark: '备注'
      })
    ).toEqual({
      vegetablesId: null,
      vegetablesName1: '红烧肉',
      vegetablesName2: '小炒肉',
      vegetablesName3: '',
      vegetablesDate: new Date(2026, 0, 5).getTime(),
      remark: '备注'
    })
    expect(
      buildVegetablesPayload({
        vegetablesId: 99,
        vegetablesName1: '红烧肉',
        vegetablesDate: '',
        remark: ''
      }).vegetablesDate
    ).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 二、查询与导出参数组装                                              */
/* ------------------------------------------------------------------ */

describe('T-0026 纯函数：查询与导出参数组装', () => {
  it('buildMyParcelQuery：保留我的快递初始参数全集', () => {
    expect(buildMyParcelQuery({})).toEqual({
      pageNo: 1,
      pageSize: 10,
      expressNumber: '',
      type: '',
      inOrOut: '',
      inDateStart: '',
      inDateEnd: '',
      outDateStart: '',
      outDateEnd: ''
    })
  })

  it('buildParcelPageQuery：保留旧冗余键 ownerName/departmentName（接口契约零改动）', () => {
    const query = buildParcelPageQuery({ pageNo: 2, owner: '张三', department: '工程部' })
    expect(query).toEqual({
      pageNo: 2,
      pageSize: 10,
      expressNumber: '',
      ownerName: '',
      departmentName: '',
      owner: '张三',
      department: '工程部',
      type: '',
      state: '',
      inDateStart: '',
      inDateEnd: '',
      outDateStart: '',
      outDateEnd: ''
    })
  })

  it('buildMyReceiveQuery / buildMyExpressQuery：分别保留个人页初始参数', () => {
    expect(buildMyReceiveQuery({})).toEqual({
      pageNo: 1,
      pageSize: 10,
      expressNumber: '',
      type: '',
      inDateStart: '',
      inDateEnd: '',
      outDateStart: '',
      outDateEnd: ''
    })
    const expressQuery = buildMyExpressQuery({ remark: '急件' })
    expect(expressQuery.remark).toBe('急件')
    expect(Object.keys(buildMyExpressQuery({}))).toContain('remark')
  })

  it('buildDownloadParams：透传全量查询参数（含 pageNo/pageSize，等价旧 obj2String）', () => {
    const source = { pageNo: 2, pageSize: 10, expressNumber: 'SF123', state: '0' }
    const params = buildDownloadParams(source)
    expect(params).toEqual(source)
    expect(params).not.toBe(source)
  })
})

/* ------------------------------------------------------------------ */
/* 二-B、LI-105 我的快递新旧双字段兼容兜底                               */
/* ------------------------------------------------------------------ */

describe('T-0065 纯函数：我的快递双字段兼容兜底（LI-105）', () => {
  it('pickMyParcelExpressNumber：expressNumber 优先，回退 trackNumber/deliveryNo', () => {
    expect(pickMyParcelExpressNumber({ expressNumber: 'SF1' })).toBe('SF1')
    expect(pickMyParcelExpressNumber({ expressNumber: '', trackNumber: 'YT2' })).toBe('YT2')
    expect(pickMyParcelExpressNumber({ trackNumber: '', deliveryNo: 'ZT3' })).toBe('ZT3')
  })

  it('pickMyParcelExpressNumber：空串防御（后端 null 序列化为 ""，不误显示）', () => {
    expect(pickMyParcelExpressNumber({ expressNumber: '', trackNumber: '', deliveryNo: '' })).toBe(
      ''
    )
    expect(pickMyParcelExpressNumber({})).toBe('')
    expect(pickMyParcelExpressNumber(null)).toBe('')
    expect(pickMyParcelExpressNumber(undefined)).toBe('')
  })

  it('pickMyParcelCourierCompany：courierCompany 优先，回退旧 expressSimpleName', () => {
    expect(pickMyParcelCourierCompany({ courierCompany: '顺丰' })).toBe('顺丰')
    expect(pickMyParcelCourierCompany({ courierCompany: '', expressSimpleName: '韵达' })).toBe(
      '韵达'
    )
    expect(pickMyParcelCourierCompany({})).toBe('')
  })

  it('pickMyParcelArrivalTime：inDate 优先，回退 arrivalTime/receiveDate', () => {
    expect(pickMyParcelArrivalTime({ inDate: '2026-01-05 09:00:00' })).toBe('2026-01-05 09:00:00')
    expect(pickMyParcelArrivalTime({ inDate: '', arrivalTime: '2026-01-06 10:00:00' })).toBe(
      '2026-01-06 10:00:00'
    )
    expect(pickMyParcelArrivalTime({ arrivalTime: '', receiveDate: '2026-01-07' })).toBe(
      '2026-01-07'
    )
    expect(pickMyParcelArrivalTime({})).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 二-C、铁律⑤ 弹窗全量重置工厂                                          */
/* ------------------------------------------------------------------ */

describe('T-0065 纯函数：弹窗表单全量重置工厂（铁律⑤）', () => {
  it('createMyPostForm：每次返回含全部 7 个字段的新对象', () => {
    const form = createMyPostForm()
    expect(form).toEqual({
      seqId: null,
      expressNumber: '',
      owner: '',
      ownerName: '',
      department: '',
      departmentName: '',
      type: ''
    })
    expect(createMyPostForm()).not.toBe(form)
  })

  it('createMyReceiveSignForm：seqId 为空主键且付费模式/备注均为空串', () => {
    expect(createMyReceiveSignForm()).toEqual({
      seqId: null,
      expressNumber: '',
      payType: '',
      payer: '',
      remark: ''
    })
  })

  it('createParcelEntryForm：10 个字段齐备且不含上一记录主键', () => {
    const form = createParcelEntryForm()
    expect(form.seqId).toBeNull()
    expect(Object.keys(form)).toHaveLength(10)
    expect(createParcelEntryForm()).not.toBe(form)
  })

  it('createParcelTakeOutForm：取件人 outMan/outManName 重置为空', () => {
    const form = createParcelTakeOutForm()
    expect(form.outMan).toBe('')
    expect(form.outManName).toBe('')
    expect(form.seqId).toBeNull()
  })

  it('createParcelVerifyState：主键与费用归属均重置', () => {
    expect(createParcelVerifyState()).toEqual({ parcelId: '', payer: '' })
  })

  it('createVegetableForm：主键为 null 且日期/备注为空', () => {
    expect(createVegetableForm()).toEqual({
      vegetablesId: null,
      vegetablesName1: '',
      vegetablesName2: '',
      vegetablesName3: '',
      vegetablesDate: '',
      remark: ''
    })
  })
})

/* ------------------------------------------------------------------ */
/* 二-D、铁律① 选人弹窗回传守卫收敛                                      */
/* ------------------------------------------------------------------ */

describe('T-0065 纯函数：选人弹窗回传读取（铁律① 守卫替代 as 强转）', () => {
  it('readPickedStaff：单选对象回传 userId/staffName/orgId/orgName', () => {
    expect(
      readPickedStaff({
        staffId: 1,
        staffName: '赵六',
        userId: 7,
        orgId: 10,
        orgName: '工程部'
      })
    ).toEqual({ staffName: '赵六', userId: 7, orgId: 10, orgName: '工程部' })
  })

  it('readPickedStaff：数组回传取首行；orgId/orgName 缺省回落空串', () => {
    expect(readPickedStaff([{ staffId: 2, staffName: '李四', userId: 8 }])).toEqual({
      staffName: '李四',
      userId: 8,
      orgId: '',
      orgName: ''
    })
  })

  it('readPickedStaff：userId 非 number/string（越契约脏数据）时返回 null', () => {
    // T-0064 移除 StaffItem 索引签名并按 StaffBaseExtend.java:27 声明 userId?: number | string 后，
    // 越契约脏数据不再能用对象字面量直接表达，改经 Object.assign 注入（零强转、零类型伪造），
    // 运行期形态与线上脏回传一致，仍覆盖 typeof 守卫的拒绝分支
    const dirtyUser: StaffItem = { staffId: 3, staffName: '王五' }
    Object.assign(dirtyUser, { userId: null })
    expect(readPickedStaff(dirtyUser)).toBeNull()
    expect(readPickedStaff({ staffId: 3, staffName: '王五' })).toBeNull()
    expect(readPickedStaff([])).toBeNull()
  })
})

/* ------------------------------------------------------------------ */
/* 三、快递录入 / 代签 / 核实 / 签收 / 寄件载荷                        */
/* ------------------------------------------------------------------ */

describe('T-0026 纯函数：快递业务载荷构造', () => {
  it('buildParcelEnteringPayload：展平表单为录入请求体', () => {
    expect(
      buildParcelEnteringPayload({
        expressNumber: 'SF123',
        owner: 7,
        ownerName: '张三',
        department: 10,
        departmentName: '工程部',
        type: 0,
        payer: '甲公司',
        payType: 1,
        remark: '某地址'
      })
    ).toEqual({
      seqId: '',
      expressNumber: 'SF123',
      owner: 7,
      ownerName: '张三',
      department: 10,
      departmentName: '工程部',
      type: 0,
      payer: '甲公司',
      payType: 1,
      remark: '某地址'
    })
  })

  it('buildParcelPostPayload：与录入载荷同构（行政寄件录入共用）', () => {
    expect(
      buildParcelPostPayload({ expressNumber: 'YT1', owner: 1, department: 2, type: 1 })
    ).toEqual(
      buildParcelEnteringPayload({ expressNumber: 'YT1', owner: 1, department: 2, type: 1 })
    )
  })

  it('buildClientPostPayload：仅个人寄件 7 个字段（不含 payer/payType/remark）', () => {
    expect(
      buildClientPostPayload({
        expressNumber: 'ZT9',
        owner: 3,
        ownerName: '李四',
        department: 4,
        departmentName: '财务部',
        type: 0
      })
    ).toEqual({
      seqId: '',
      expressNumber: 'ZT9',
      owner: 3,
      ownerName: '李四',
      department: 4,
      departmentName: '财务部',
      type: 0
    })
  })

  it('buildAdminSignPayload：outMan 映射为 userId（对齐旧 Receive.vue:641-646）', () => {
    expect(
      buildAdminSignPayload({
        seqId: 88,
        outMan: 7,
        payer: '甲公司',
        payType: 1,
        remark: '代取'
      })
    ).toEqual({ seqId: 88, userId: 7, payer: '甲公司', payType: 1, remark: '代取' })
  })

  it('buildVerifyPayload：仅 seqId 与 payer 两项', () => {
    expect(buildVerifyPayload({ seqId: 5, payer: '乙公司' })).toEqual({ seqId: 5, payer: '乙公司' })
    expect(buildVerifyPayload({ seqId: 5 })).toEqual({ seqId: 5, payer: '' })
  })

  it('buildClientSignPayload：四项齐备（对齐旧 MyReceive.vue:366-371）', () => {
    expect(
      buildClientSignPayload({ seqId: 12, payer: '丙公司', payType: 1, remark: '已取' })
    ).toEqual({ seqId: 12, payer: '丙公司', payType: 1, remark: '已取' })
  })
})

/* ------------------------------------------------------------------ */
/* 四、表单校验                                                        */
/* ------------------------------------------------------------------ */

describe('T-0026 纯函数：快递录入与代签校验（文案对齐后端 @NotNull）', () => {
  const validForm = { expressNumber: 'SF123', owner: 7, department: 10, type: 0 }

  it('四项齐备时通过', () => {
    expect(validateParcelEntryForm(validForm)).toEqual({ valid: true, message: '' })
  })

  it('快递单号为空报「单号不能为空」', () => {
    expect(validateParcelEntryForm({ ...validForm, expressNumber: '' })).toEqual({
      valid: false,
      message: '单号不能为空'
    })
  })

  it('未选员工报「用户ID不能为空」', () => {
    expect(validateParcelEntryForm({ ...validForm, owner: '' })).toEqual({
      valid: false,
      message: '用户ID不能为空'
    })
  })

  it('未选部门报「部门ID不能为空」', () => {
    expect(validateParcelEntryForm({ ...validForm, department: '' })).toEqual({
      valid: false,
      message: '部门ID不能为空'
    })
  })

  it('未选包裹类型报「包裹类型不能为空」', () => {
    expect(validateParcelEntryForm({ ...validForm, type: '' })).toEqual({
      valid: false,
      message: '包裹类型不能为空'
    })
  })

  it('数字 0 的 type 不视为空（包裹类型 0 = 文件可提交）', () => {
    expect(validateParcelEntryForm({ ...validForm, type: 0 }).valid).toBe(true)
  })

  it('validateAdminSignForm：未选取件人或未选付费模式时报错（LI-079）', () => {
    expect(validateAdminSignForm({ outMan: '' })).toEqual({
      valid: false,
      message: '请选择取件人'
    })
    expect(validateAdminSignForm({ outMan: 7, payType: '' })).toEqual({
      valid: false,
      message: '请选择付费模式'
    })
    expect(validateAdminSignForm({ outMan: 7, payType: 0 })).toEqual({ valid: true, message: '' })
    expect(validateAdminSignForm({ outMan: 7, payType: '1' })).toEqual({ valid: true, message: '' })
  })
})

/* ------------------------------------------------------------------ */
/* 五、状态与空值映射                                                  */
/* ------------------------------------------------------------------ */

describe('T-0026 纯函数：状态映射与空值兜底', () => {
  it('formatParcelTypeText：0 文件 / 1 物品 / 其余空串', () => {
    expect(formatParcelTypeText(0)).toBe('文件')
    expect(formatParcelTypeText('0')).toBe('文件')
    expect(formatParcelTypeText(1)).toBe('物品')
    expect(formatParcelTypeText('1')).toBe('物品')
    expect(formatParcelTypeText('')).toBe('')
    expect(formatParcelTypeText(null)).toBe('')
  })

  it('formatReceiveStateText / formatExpressStateText：收寄状态文案分别对齐旧页', () => {
    expect(formatReceiveStateText(0)).toBe('未取件')
    expect(formatReceiveStateText(1)).toBe('已取件')
    expect(formatReceiveStateText('')).toBe('')
    expect(formatExpressStateText(0)).toBe('未确认')
    expect(formatExpressStateText(1)).toBe('已确认')
    expect(formatExpressStateText('')).toBe('')
  })

  it('formatPayTypeText：0 寄付 / 1 到付 / 其余 /', () => {
    expect(formatPayTypeText(0)).toBe('寄付')
    expect(formatPayTypeText('1')).toBe('到付')
    expect(formatPayTypeText('')).toBe('/')
    expect(formatPayTypeText(null)).toBe('/')
  })

  it('formatCellText：空值统一显示 /（后端 null 序列化为空串）', () => {
    expect(formatCellText('')).toBe('/')
    expect(formatCellText(null)).toBe('/')
    expect(formatCellText(undefined)).toBe('/')
    expect(formatCellText('张三')).toBe('张三')
    expect(formatCellText(0)).toBe('0')
  })

  it('canOperateParcelRow：state === 1 时禁用代取件/删除/确认/取消', () => {
    expect(canOperateParcelRow({ state: 0 })).toBe(true)
    expect(canOperateParcelRow({ state: 1 })).toBe(false)
    expect(canOperateParcelRow({ state: '1' })).toBe(false)
    expect(canOperateParcelRow({})).toBe(true)
    expect(canOperateParcelRow(null)).toBe(false)
  })

  it('assignSerialNumbers：页内序号从 1 递增且不修改入参', () => {
    const rows = [{ parcelId: 1 }, { parcelId: 2 }]
    const result = assignSerialNumbers(rows)
    expect(result.map((item) => item.serialNumber)).toEqual([1, 2])
    expect(rows[0]).not.toHaveProperty('serialNumber')
    expect(assignSerialNumbers(null)).toEqual([])
  })
})
