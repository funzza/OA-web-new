/**
 * 车辆管理与企业资质管理模块纯函数单元测试 · 油费报销与企业资质域（任务卡 T-0025 / T-0066）
 * 覆盖：油费报销校验（旧 validator is_positive/max_length 语义）与载荷、查询/导出参数、
 * 资质树归一/校验/保存归算（含 Jackson null -> "" 空串防御）
 * 车辆域纯函数（日期助手/使用汇总/详情/类型/录入/维护）见 car-qual-pure.spec.ts
 */

import { describe, it, expect } from 'vitest'
import {
  buildFuelExpenseSubmitPayload,
  buildOilExpenseExportParams,
  buildOilExpenseQuery,
  buildQualSavePayload,
  buildQualUpdatePayload,
  canRemoveQualNode,
  formatQualTree,
  formatQualTreeWithRoot,
  isRealQualNode,
  resolveUpAptitudeId,
  validateFuelExpenseForm,
  validateQualForm
} from '@/modules/car-qual/composables/fuelQualPure'
import { QUAL_FORM_DEFAULTS } from '@/modules/car-qual/types'
import type { QualTreeNode } from '@/api/car-qual/types'

/** 构造资质树节点（避免为凑类型而写伪强转） */
function qualNode(aptitudeId: number | string, children: QualTreeNode[] = []): QualTreeNode {
  return { aptitudeId, aptitudeName: '节点', title: '节点', children, expanded: true }
}

describe('T-0025 纯函数单测：车辆油费报销登记与查询', () => {
  const validForm = {
    carNo: '闽A12345',
    staffId: 1001,
    balance: '200',
    amount: '500',
    regDate: '2026-01-05'
  }

  it('validateFuelExpenseForm 必填校验（旧 ruleTexts 文案）', () => {
    expect(validateFuelExpenseForm({ ...validForm, carNo: '' }).message).toBe('车牌号不能为空')
    expect(validateFuelExpenseForm({ ...validForm, staffId: '' }).message).toBe('报销人不能为空')
    expect(validateFuelExpenseForm({ ...validForm, balance: '' }).message).toBe('余额不能为空')
    expect(validateFuelExpenseForm({ ...validForm, amount: '' }).message).toBe('报销金额不能为空')
    expect(validateFuelExpenseForm({ ...validForm, regDate: '' }).message).toBe('登记日期不能为空')
    expect(validateFuelExpenseForm(validForm)).toEqual({ valid: true, message: '' })
  })

  it('validateFuelExpenseForm is_positive 语义（validator.js:54,84-86）', () => {
    expect(validateFuelExpenseForm({ ...validForm, balance: '0' }).valid).toBe(true)
    expect(validateFuelExpenseForm({ ...validForm, balance: '-1' }).message).toBe(
      '余额必须为有效数字'
    )
    expect(validateFuelExpenseForm({ ...validForm, balance: 'abc' }).message).toBe(
      '余额必须为有效数字'
    )
    expect(validateFuelExpenseForm({ ...validForm, balance: '1'.repeat(17) }).message).toBe(
      '余额超出范围'
    )
  })

  it('buildFuelExpenseSubmitPayload regDate 归一为 yyyy-MM-dd（旧 :272）', () => {
    expect(buildFuelExpenseSubmitPayload({ ...validForm, regDate: '2026-01-05 09:30:00' })).toEqual(
      {
        carNo: '闽A12345',
        staffId: 1001,
        balance: '200',
        amount: '500',
        regDate: '2026-01-05'
      }
    )
  })

  it('查询/导出参数组装（含 expore 路径对应的参数名）', () => {
    expect(
      buildOilExpenseQuery(
        { carNo: '闽A', staffName: '张三', beginTime: '2026-01-01', endTime: '2026-01-31' },
        { pageNum: 1, pageSize: 10 }
      )
    ).toEqual({
      carNo: '闽A',
      staffName: '张三',
      beginTime: '2026-01-01',
      endTime: '2026-01-31',
      pageNum: 1,
      pageSize: 10
    })
    expect(
      buildOilExpenseExportParams({
        carNo: '闽A',
        staffName: '张三',
        beginTime: '2026-01-01',
        endTime: '2026-01-31'
      })
    ).toEqual({
      carNo: '闽A',
      staffName: '张三',
      beginTime: '2026-01-01',
      endTime: '2026-01-31'
    })
  })
})

describe('T-0025 纯函数单测：企业资质信息管理', () => {
  const treeSource = [
    {
      aptitudeId: 10,
      aptitudeName: '施工资质',
      aptitudeType: 1,
      upAptitudeId: 0,
      sort: 10,
      subAptitudes: [
        {
          aptitudeId: 101,
          aptitudeName: '专业类型A',
          aptitudeType: 2,
          upAptitudeId: 10,
          sort: 10,
          subAptitudes: []
        }
      ]
    }
  ]

  it('formatQualTree 递归归一 subAptitudes→children（复刻旧 formtTreeData）', () => {
    const nodes = formatQualTree(treeSource, true)
    expect(nodes).toHaveLength(1)
    expect(nodes[0].title).toBe('施工资质')
    expect(nodes[0].expanded).toBe(true)
    expect(nodes[0].children).toHaveLength(1)
    expect(nodes[0].children[0].title).toBe('专业类型A')
    expect(nodes[0].children[0].children).toEqual([])
    expect(formatQualTree(treeSource, false)[0].expanded).toBe(false)
    expect(formatQualTree(null, true)).toEqual([])
  })

  it('formatQualTreeWithRoot 挂载虚拟根「资质信息」', () => {
    const [root] = formatQualTreeWithRoot(treeSource, true)
    expect(root.aptitudeId).toBe('0')
    expect(root.title).toBe('资质信息')
    expect(root.children).toHaveLength(1)
  })

  it('isRealQualNode 虚拟根不参与选中（旧 :317）', () => {
    expect(isRealQualNode(qualNode('0'))).toBe(false)
    expect(isRealQualNode(qualNode(10))).toBe(true)
    expect(isRealQualNode(null)).toBe(false)
  })

  it('canRemoveQualNode 有子级不可删除（旧 :239-242）', () => {
    expect(canRemoveQualNode(qualNode(101))).toBe(true)
    expect(canRemoveQualNode(qualNode(10, [qualNode(101)]))).toBe(false)
    expect(canRemoveQualNode(null)).toBe(true)
  })

  it('validateQualForm 三项必填（旧 ruleTexts 文案与顺序）', () => {
    expect(validateQualForm({ ...QUAL_FORM_DEFAULTS }).message).toBe('资质名称不能为空')
    expect(validateQualForm({ ...QUAL_FORM_DEFAULTS, aptitudeName: 'A' }).message).toBe(
      '资质类型不能为空'
    )
    expect(
      validateQualForm({ ...QUAL_FORM_DEFAULTS, aptitudeName: 'A', aptitudeType: 1, sort: '' })
        .message
    ).toBe('排序不能为空')
    expect(validateQualForm({ ...QUAL_FORM_DEFAULTS, aptitudeName: 'A', aptitudeType: 1 })).toEqual(
      {
        valid: true,
        message: ''
      }
    )
  })

  it('buildQualSavePayload 顶级 upAptitudeId=0、子级取选中节点（旧 :277-281）', () => {
    const form = { aptitudeName: 'A', aptitudeType: 1, sort: '10' }
    expect(buildQualSavePayload(form, { addType: 'top' })).toEqual({
      aptitudeName: 'A',
      aptitudeType: 1,
      sort: '10',
      upAptitudeId: 0
    })
    expect(
      buildQualSavePayload(form, { addType: 'sub', selectedMenu: { aptitudeId: 10 } })
    ).toEqual({
      aptitudeName: 'A',
      aptitudeType: 1,
      sort: '10',
      upAptitudeId: 10
    })
    expect(buildQualSavePayload(form, { addType: 'sub' }).upAptitudeId).toBe(0)
  })

  it('buildQualSavePayload 上级 ID 空串归算为顶级 0（Jackson null -> "" 防御）', () => {
    const form = { aptitudeName: 'A', aptitudeType: 1, sort: '10' }
    // 后端把 null 序列化为 ''，空串不会触发 ??，必须显式归算为 0
    expect(
      buildQualSavePayload(form, { addType: 'sub', selectedMenu: { aptitudeId: '' } }).upAptitudeId
    ).toBe(0)
    expect(buildQualSavePayload(form, { addType: 'sub', selectedMenu: null }).upAptitudeId).toBe(0)
  })

  it('resolveUpAptitudeId 显式判空（返工项 3：树点击刷新子级复用同一归算）', () => {
    // 旧写法 node.aptitudeId ?? 0 不防空串：'' ?? 0 仍为 ''，会被当作非顶级下发后端
    expect(resolveUpAptitudeId(10)).toBe(10)
    expect(resolveUpAptitudeId('10')).toBe('10')
    expect(resolveUpAptitudeId(0)).toBe(0)
    expect(resolveUpAptitudeId('')).toBe(0)
    expect(resolveUpAptitudeId(null)).toBe(0)
    expect(resolveUpAptitudeId(undefined)).toBe(0)
  })

  it('buildQualUpdatePayload 编辑态回传 aptitudeId 且不带 upAptitudeId（旧 :266-269）', () => {
    const payload = buildQualUpdatePayload({
      aptitudeId: 10,
      aptitudeName: 'A',
      aptitudeType: 2,
      sort: '20'
    })
    expect(payload).toEqual({ aptitudeId: 10, aptitudeName: 'A', aptitudeType: 2, sort: '20' })
    expect('upAptitudeId' in payload).toBe(false)
  })
})
