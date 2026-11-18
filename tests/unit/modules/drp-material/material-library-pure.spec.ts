/**
 * T-0027 进销存物资与材料库管理 —— 纯函数单元测试（材料库域）
 * T-0066：按自然职责从原 drp-material-pure.spec.ts 拆出
 * （原材料单文件 492 有效行超 D18 门禁，拆分后各文件 ≤ 400 有效行）。
 *
 * 本文件覆盖 drpMaterialPure.ts 材料库域导出：
 * 1. 材料字典待批改行校验与首个未完成行定位、默认值回填、状态文案
 * 2. 材料分解表校验与保存载荷组装
 * 物资域（类别树 / 空串防御 / 出入库校验 / 查询分页）见 drp-material-pure.spec.ts。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/material/MaterialCatalog.vue:559-562,591-621,673-691
 * - src/views/material/MaterialDecompose.vue:154-204
 */

import { describe, it, expect } from 'vitest'
import {
  buildDecomposePayload,
  buildUncheckedTableRows,
  findFirstUnfinishedUncheckedRow,
  resolveUncheckedStatusText,
  validateDecomposeTable,
  validateUncheckedMaterialRow
} from '@/modules/drp-material/composables/drpMaterialPure'

/* ------------------------------------------------------------------ */
/* 一、材料字典待批改校验                                               */
/* ------------------------------------------------------------------ */

describe('待批改行校验（validateUncheckedMaterialRow）', () => {
  it('三项齐全时通过（旧 MaterialCatalog.vue:591-621）', () => {
    expect(
      validateUncheckedMaterialRow({
        standardMaterialName: '改性沥青',
        standardUnit: '吨',
        categoryId: 3,
        categoryName: '路面材料'
      }).valid
    ).toBe(true)
  })

  it('缺修正材料名称 / 单位 / 类别分别拦截', () => {
    expect(validateUncheckedMaterialRow({ standardUnit: '吨', categoryId: 3 }).message).toBe(
      '请填写修正后的材料名称'
    )
    expect(
      validateUncheckedMaterialRow({ standardMaterialName: '甲', categoryId: 3 }).message
    ).toBe('请填写修正后的材料单位')
    expect(
      validateUncheckedMaterialRow({ standardMaterialName: '甲', standardUnit: '吨' }).message
    ).toBe('请选择材料所属类型')
    expect(
      validateUncheckedMaterialRow({
        standardMaterialName: '甲',
        standardUnit: '吨',
        categoryId: 3,
        categoryName: ''
      }).message
    ).toBe('请选择材料所属类型')
  })

  it('空行按缺名称拦截', () => {
    expect(validateUncheckedMaterialRow(null).valid).toBe(false)
  })
})

describe('首个未完成批改行定位（findFirstUnfinishedUncheckedRow）', () => {
  it('返回首个未勾选且未标记非材料的行（旧 submitCheckedMaterials:675-683）', () => {
    const list = [
      { materialName: '甲', checked: true },
      { materialName: '乙', notMaterial: true },
      { materialName: '丙' }
    ]
    expect(findFirstUnfinishedUncheckedRow(list)?.materialName).toBe('丙')
  })

  it('全部完成时返回 null', () => {
    expect(
      findFirstUnfinishedUncheckedRow([
        { materialName: '甲', checked: true },
        { materialName: '乙', notMaterial: true }
      ])
    ).toBeNull()
  })

  it('线上空串 checked/notMaterial 视为未完成（T-0066 返工项 3）', () => {
    expect(
      findFirstUnfinishedUncheckedRow([{ materialName: '甲', checked: '', notMaterial: '' }])
        ?.materialName
    ).toBe('甲')
    expect(
      findFirstUnfinishedUncheckedRow([{ materialName: '甲', checked: true, notMaterial: '' }])
    ).toBeNull()
  })

  it('空列表返回 null', () => {
    expect(findFirstUnfinishedUncheckedRow([])).toBeNull()
    expect(findFirstUnfinishedUncheckedRow(null)).toBeNull()
  })
})

describe('待批改行默认值回填（buildUncheckedTableRows）', () => {
  it('standardMaterialName / standardUnit 初始取材料名称与单位（旧 :559-562）', () => {
    const rows = buildUncheckedTableRows([{ materialName: '甲', unit: '吨' }])
    expect(rows[0].standardMaterialName).toBe('甲')
    expect(rows[0].standardUnit).toBe('吨')
  })

  it('已有修正值不被覆盖', () => {
    const rows = buildUncheckedTableRows([
      { materialName: '甲', unit: '吨', standardMaterialName: '甲(修正)', standardUnit: '千克' }
    ])
    expect(rows[0].standardMaterialName).toBe('甲(修正)')
    expect(rows[0].standardUnit).toBe('千克')
  })

  it('""/null/undefined 三形态：布尔归一化 + 显式非空串回填（T-0066 返工项 3）', () => {
    const rows = buildUncheckedTableRows([
      // 空串形态：Jackson2Object 把 null 序列化为 ""（线上真实形态）
      {
        materialName: '甲',
        unit: '吨',
        standardMaterialName: '',
        standardUnit: '',
        checked: '',
        notMaterial: ''
      },
      // null 形态：包装类 Boolean 数据库 NULL（MaterialCatalogRawMapper.xml:27）
      { materialName: '乙', unit: '千克', checked: null, notMaterial: null },
      // undefined 形态：字段整体缺失
      { materialName: '丙', unit: '桶' }
    ])
    // 空串不得回退失败：标准名称/单位回落材料名称与单位
    expect(rows[0]).toMatchObject({
      checked: false,
      notMaterial: false,
      standardMaterialName: '甲',
      standardUnit: '吨'
    })
    // null 同样归一为 false 并回填，严防原样提交触发后端拆箱 NPE
    expect(rows[1]).toMatchObject({
      checked: false,
      notMaterial: false,
      standardMaterialName: '乙',
      standardUnit: '千克'
    })
    expect(rows[2]).toMatchObject({
      checked: false,
      notMaterial: false,
      standardMaterialName: '丙',
      standardUnit: '桶'
    })
  })

  it('true 与已有修正值不被归一化吞掉（T-0066 返工项 3）', () => {
    const rows = buildUncheckedTableRows([
      {
        materialName: '甲',
        unit: '吨',
        standardMaterialName: '甲(修正)',
        standardUnit: '千克',
        checked: true,
        notMaterial: true
      }
    ])
    expect(rows[0]).toMatchObject({
      checked: true,
      notMaterial: true,
      standardMaterialName: '甲(修正)',
      standardUnit: '千克'
    })
  })

  it('空输入返回空数组', () => {
    expect(buildUncheckedTableRows(null)).toEqual([])
  })
})

describe('待批改行状态文案（resolveUncheckedStatusText）', () => {
  it('非材料 / 已批改 / 未批改 三态（旧 :204-210）', () => {
    expect(resolveUncheckedStatusText({ notMaterial: true })).toBe('非材料')
    expect(resolveUncheckedStatusText({ notMaterial: true, checked: true })).toBe('非材料')
    expect(resolveUncheckedStatusText({ checked: true })).toBe('已批改')
    expect(resolveUncheckedStatusText({})).toBe('未批改')
    expect(resolveUncheckedStatusText(null)).toBe('')
  })

  it('线上空串形态按未批改/已批改展示（T-0066 返工项 3）', () => {
    expect(resolveUncheckedStatusText({ checked: '', notMaterial: '' })).toBe('未批改')
    expect(resolveUncheckedStatusText({ checked: true, notMaterial: '' })).toBe('已批改')
    expect(resolveUncheckedStatusText({ checked: '', notMaterial: true })).toBe('非材料')
  })
})

/* ------------------------------------------------------------------ */
/* 二、材料分解表校验与组装                                             */
/* ------------------------------------------------------------------ */

describe('分解表校验（validateDecomposeTable）', () => {
  const okRow = { childMaterialId: 1, ratioQuantity: 2 }

  it('至少 2 个材料（旧 MaterialDecompose.vue:155-158）', () => {
    expect(validateDecomposeTable([okRow]).message).toBe('请至少添加2个材料')
    expect(validateDecomposeTable([]).message).toBe('请至少添加2个材料')
    expect(validateDecomposeTable(null).message).toBe('请至少添加2个材料')
  })

  it('子材料必选', () => {
    expect(
      validateDecomposeTable([okRow, { childMaterialName: '乙', ratioQuantity: 1 }]).message
    ).toBe('请选择配比材料')
  })

  it('子材料不得重复', () => {
    expect(validateDecomposeTable([okRow, { childMaterialId: 1, ratioQuantity: 3 }]).message).toBe(
      '所选材料不能重复'
    )
  })

  it('数量必填', () => {
    expect(validateDecomposeTable([okRow, { childMaterialId: 2, ratioQuantity: '' }]).message).toBe(
      '所有材料的数量都必须填写'
    )
    expect(validateDecomposeTable([okRow, { childMaterialId: 2 }]).message).toBe(
      '所有材料的数量都必须填写'
    )
  })

  it('合法数据通过', () => {
    expect(
      validateDecomposeTable([
        { childMaterialId: 1, ratioQuantity: 2 },
        { childMaterialId: 2, ratioQuantity: '3.5' }
      ]).valid
    ).toBe(true)
  })
})

describe('分解表保存载荷组装（buildDecomposePayload）', () => {
  it('ratioQuantity 统一 parseFloat（旧 :184-193）', () => {
    const payload = buildDecomposePayload(100, '复合沥青', [
      { childMaterialId: 1, childMaterialName: '甲', unit: '吨', ratioQuantity: '2.5' },
      { childMaterialId: 2, childMaterialName: '乙', unit: '千克', ratioQuantity: 3 }
    ])
    expect(payload.parentMaterialId).toBe(100)
    expect(payload.parentMaterialName).toBe('复合沥青')
    expect(payload.childMaterials).toHaveLength(2)
    expect(payload.childMaterials[0].ratioQuantity).toBe(2.5)
    expect(payload.childMaterials[1].ratioQuantity).toBe(3)
    expect(payload.childMaterials[1]).toEqual({
      childMaterialId: 2,
      childMaterialName: '乙',
      unit: '千克',
      ratioQuantity: 3
    })
  })

  it('空列表产出空 childMaterials', () => {
    expect(buildDecomposePayload(1, '甲', []).childMaterials).toEqual([])
  })

  it('父材料主键/名称为空时归一为空串（禁裸传 null）', () => {
    const payload = buildDecomposePayload(null, undefined, [
      { childMaterialId: 1, childMaterialName: '甲', unit: '吨', ratioQuantity: 2 },
      { childMaterialId: 2, childMaterialName: '乙', unit: '千克', ratioQuantity: 1 }
    ])
    expect(payload.parentMaterialId).toBe('')
    expect(payload.parentMaterialName).toBe('')
  })
})
