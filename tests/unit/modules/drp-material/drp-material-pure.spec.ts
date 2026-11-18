/**
 * T-0027 进销存物资与材料库管理 —— 纯函数单元测试（物资域）
 * T-0066：按自然职责拆分为「物资域」与「材料库域」两个 spec
 * （原材料单文件 492 有效行超 D18 门禁，拆分后各文件 ≤ 400 有效行）。
 *
 * 本文件覆盖 drpMaterialPure.ts 物资域导出：
 * 1. 物资/材料类别树构建（subTypes / subCate → children、title、disabled、叶子展平）
 * 2. 空串陷阱防御助手（resolvePrimaryId / isStockDanger / resolvePageCount）
 * 3. 数值转换与金额汇总、出库库存校验、退货数量校验与角标展示、选物资去重合并
 * 4. 查询参数组装、起止日期格式化与联动校验、页码跳转合法性
 * 材料库域（待批改校验 / 分解表）见 material-library-pure.spec.ts。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/drp/GoodsTypeSetting.vue:42-55（formtTreeData）
 * - src/views/material/MaterialCategory.vue:137-152（formatTreeData）
 * - src/views/drp/NewGoodsbaseAdd.vue:463-482（setGoodTypeList）
 * - src/views/drp/GoodsMaintain.vue:200-202,329-337
 * - src/views/drp/StoreRecord.vue:462-479,523-534,601-621,663-699
 * - src/views/drp/GoodsOutStore.vue:154-171
 */

import { describe, it, expect } from 'vitest'
import {
  GOODS_TYPE_ROOT,
  MATERIAL_CATEGORY_ROOT,
  buildExportParams,
  buildGoodsTypeLeafOptions,
  buildReturnNote,
  buildStoreRecordQueryParams,
  createGoodsbasePageParams,
  createStoreRecordPageParams,
  formatDateYmd,
  formatGoodsTypeTree,
  formatMaterialCategoryTree,
  formatReturnNumDisplay,
  isPageJumpOk,
  isSelectableTreeNode,
  isStockDanger,
  mergeSelectedGoods,
  resolveAllowanceText,
  resolvePageCount,
  resolvePrimaryId,
  sumGoodsAmount,
  toNumber,
  validateDateRange,
  validateOutStockNum,
  validateReturnNum
} from '@/modules/drp-material/composables/drpMaterialPure'
import type { BackendScalar, GoodsTypeNode, MaterialCategoryNode } from '@/api/drp-material'

/* ------------------------------------------------------------------ */
/* 一、类别树构建                                                       */
/* ------------------------------------------------------------------ */

describe('物资类别树构建（formatGoodsTypeTree）', () => {
  const raw: GoodsTypeNode[] = [
    {
      typeId: 1,
      typeName: '沥青',
      isLeaf: 0,
      subTypes: [
        { typeId: 11, typeName: '改性沥青', isLeaf: 1 },
        { typeId: 12, typeName: '乳化沥青', isLeaf: 1 }
      ]
    },
    { typeId: 2, typeName: '水泥', isLeaf: 1 }
  ]

  it('subTypes 映射为 children，并补齐 title/checked/selected/expanded/halfcheck', () => {
    const tree = formatGoodsTypeTree(raw, true)
    expect(tree).toHaveLength(2)
    expect(tree[0].children).toHaveLength(2)
    expect(tree[0].children?.[0].title).toBe('改性沥青')
    expect(tree[0].expanded).toBe(true)
    expect(tree[0].halfcheck).toBe(true)
    expect(tree[0].checked).toBe(false)
    expect(tree[0].selected).toBe(false)
  })

  it('折叠态 expanded 为 false，且子层级联生效', () => {
    const tree = formatGoodsTypeTree(raw, false)
    expect(tree[0].expanded).toBe(false)
    expect(tree[0].children?.[0].expanded).toBe(false)
  })

  it('不修改入参（纯函数约束，旧实现为原地改写）', () => {
    const snapshot = JSON.stringify(raw)
    formatGoodsTypeTree(raw, true)
    expect(JSON.stringify(raw)).toBe(snapshot)
  })

  it('空数组 / null / undefined 安全返回空数组', () => {
    expect(formatGoodsTypeTree([], true)).toEqual([])
    expect(formatGoodsTypeTree(null, true)).toEqual([])
    expect(formatGoodsTypeTree(undefined, true)).toEqual([])
  })

  it('无 subTypes 的节点 children 为空数组而非 undefined', () => {
    const tree = formatGoodsTypeTree([{ typeId: 9, typeName: '砂石' }], true)
    expect(tree[0].children).toEqual([])
    expect(tree[0].subTypes).toEqual([])
  })

  it('根节点常量 typeId 为 0 且不可选中', () => {
    expect(GOODS_TYPE_ROOT.typeId).toBe('0')
    expect(GOODS_TYPE_ROOT.typeName).toBe('物资类别')
    expect(isSelectableTreeNode(GOODS_TYPE_ROOT)).toBe(false)
    expect(isSelectableTreeNode({ typeId: 1 })).toBe(true)
    expect(isSelectableTreeNode({ typeId: '0' })).toBe(false)
  })
})

describe('材料类别树构建（formatMaterialCategoryTree）', () => {
  const raw: MaterialCategoryNode[] = [
    {
      categoryId: 1,
      categoryName: '路面材料',
      subCate: [{ categoryId: 11, categoryName: '沥青', isLeaf: 1 }]
    },
    { categoryId: 2, categoryName: '桥梁材料', isLeaf: 1 }
  ]

  it('subCate 映射为 children，title 取 categoryName', () => {
    const tree = formatMaterialCategoryTree(raw, false)
    expect(tree[0].children).toHaveLength(1)
    expect(tree[0].title).toBe('路面材料')
    expect(tree[0].children?.[0].title).toBe('沥青')
  })

  it('有子节点的节点 disabled=true，仅叶子可选（旧 MaterialCategory.vue:148）', () => {
    const tree = formatMaterialCategoryTree(raw, false)
    expect(tree[0].disabled).toBe(true)
    expect(tree[1].disabled).toBe(false)
    expect(tree[0].children?.[0].disabled).toBe(false)
  })

  it('空数组安全返回空数组', () => {
    expect(formatMaterialCategoryTree([], true)).toEqual([])
    expect(formatMaterialCategoryTree(null, true)).toEqual([])
  })

  it('根节点常量 categoryId 为 0', () => {
    expect(MATERIAL_CATEGORY_ROOT.categoryId).toBe('0')
    expect(MATERIAL_CATEGORY_ROOT.categoryName).toBe('材料类别')
  })
})

describe('物资类别叶子下拉展平（buildGoodsTypeLeafOptions）', () => {
  it('仅收录 isLeaf===1 或无子级的节点（旧 setGoodTypeList）', () => {
    const tree = formatGoodsTypeTree(
      [
        {
          typeId: 1,
          typeName: '沥青',
          isLeaf: 0,
          subTypes: [
            { typeId: 11, typeName: '改性沥青', isLeaf: 1 },
            { typeId: 12, typeName: '乳化沥青', isLeaf: 1 }
          ]
        },
        { typeId: 2, typeName: '水泥', isLeaf: 1 },
        { typeId: 3, typeName: '空父级', isLeaf: 0, subTypes: [] }
      ],
      true
    )
    const options = buildGoodsTypeLeafOptions(tree)
    expect(options).toEqual([
      { value: 11, text: '改性沥青' },
      { value: 12, text: '乳化沥青' },
      { value: 2, text: '水泥' },
      { value: 3, text: '空父级' }
    ])
  })

  it('空输入返回空数组', () => {
    expect(buildGoodsTypeLeafOptions([])).toEqual([])
    expect(buildGoodsTypeLeafOptions(null)).toEqual([])
  })
})

/* ------------------------------------------------------------------ */
/* 二、空串陷阱防御助手（T-0066 必查④）                                  */
/* ------------------------------------------------------------------ */

describe('主键非空解析（resolvePrimaryId）', () => {
  it('空串 / null / undefined 一律归一为 fallback（后端 null 序列化为 ""）', () => {
    expect(resolvePrimaryId('')).toBe(0)
    expect(resolvePrimaryId(null)).toBe(0)
    expect(resolvePrimaryId(undefined)).toBe(0)
    expect(resolvePrimaryId('', 7)).toBe(7)
  })

  it('有效主键原样返回（含字符串主键与 0）', () => {
    expect(resolvePrimaryId(11)).toBe(11)
    expect(resolvePrimaryId('11')).toBe('11')
    expect(resolvePrimaryId(0)).toBe(0)
  })
})

describe('余量标红判定（isStockDanger）', () => {
  it('非正数与空串/非数字均标红（旧 allNum<=0 隐式转换语义）', () => {
    expect(isStockDanger(-3)).toBe(true)
    expect(isStockDanger(0)).toBe(true)
    expect(isStockDanger('')).toBe(true)
    expect(isStockDanger(null)).toBe(true)
    expect(isStockDanger(undefined)).toBe(true)
    expect(isStockDanger('abc')).toBe(true)
  })

  it('正数不标红', () => {
    expect(isStockDanger(20)).toBe(false)
    expect(isStockDanger('20')).toBe(false)
  })
})

describe('分页计数安全解析（resolvePageCount）', () => {
  it('空串/非数字归为 fallback，数值正常解析', () => {
    expect(resolvePageCount('', 0)).toBe(0)
    expect(resolvePageCount(null, 1)).toBe(1)
    expect(resolvePageCount(undefined, 1)).toBe(1)
    expect(resolvePageCount('abc', 1)).toBe(1)
    expect(resolvePageCount(36, 0)).toBe(36)
    expect(resolvePageCount('36', 0)).toBe(36)
  })

  it('结果形态：直接传分页对象取 pages，空值兜底 1 页（T-0066 返工项 4）', () => {
    expect(resolvePageCount({ pages: 5 })).toBe(5)
    expect(resolvePageCount({ pages: '' })).toBe(1)
    expect(resolvePageCount({ pages: null })).toBe(1)
    expect(resolvePageCount({})).toBe(1)
    expect(resolvePageCount(null)).toBe(0)
    expect(resolvePageCount(undefined, 2)).toBe(2)
  })
})

/* ------------------------------------------------------------------ */
/* 三、金额汇总与出入库校验                                             */
/* ------------------------------------------------------------------ */

describe('数值转换与金额汇总（toNumber / sumGoodsAmount）', () => {
  it('toNumber 对空值与非法值返回 NaN', () => {
    expect(toNumber('12')).toBe(12)
    expect(toNumber(3.5)).toBe(3.5)
    expect(toNumber('')).toBeNaN()
    expect(toNumber(null)).toBeNaN()
    expect(toNumber(undefined)).toBeNaN()
    expect(toNumber('abc')).toBeNaN()
  })

  it('汇总 price × num，非数字行按 0 计入', () => {
    expect(
      sumGoodsAmount([
        { price: 10, num: 3 },
        { price: '2.5', num: 4 },
        { price: 'x', num: 5 }
      ])
    ).toBe(40)
    expect(sumGoodsAmount([])).toBe(0)
    expect(sumGoodsAmount(null)).toBe(0)
  })
})

describe('出库数量校验（validateOutStockNum）', () => {
  const cases: Array<{
    label: string
    neckNum: BackendScalar
    allNum: BackendScalar
    valid: boolean
  }> = [
    { label: '数量等于库存时通过', neckNum: 5, allNum: 5, valid: true },
    { label: '数量小于库存时通过', neckNum: '3', allNum: '10', valid: true },
    { label: '数量大于库存时拦截', neckNum: 11, allNum: 10, valid: false },
    { label: '数量为 0 拦截', neckNum: 0, allNum: 10, valid: false },
    { label: '数量空串拦截', neckNum: '', allNum: 10, valid: false },
    { label: '数量非数字拦截', neckNum: 'abc', allNum: 10, valid: false },
    { label: '库存异常拦截', neckNum: 1, allNum: '', valid: false }
  ]

  it.each(cases)('$label', ({ neckNum, allNum, valid }) => {
    expect(validateOutStockNum(neckNum, allNum).valid).toBe(valid)
  })

  it('数量大于库存时提示当前库存', () => {
    const result = validateOutStockNum(11, 10)
    expect(result.valid).toBe(false)
    expect(result.message).toContain('10')
  })
})

describe('退货数量校验（validateReturnNum）', () => {
  const cases: Array<{ label: string; num: BackendScalar; max: BackendScalar; valid: boolean }> = [
    { label: '1 ~ maxReturnValue 范围内通过（含边界）', num: 1, max: 5, valid: true },
    { label: '上限边界通过', num: 5, max: 5, valid: true },
    { label: '字符串数字通过', num: '3', max: '5', valid: true },
    { label: '0 拦截', num: 0, max: 5, valid: false },
    { label: '越界值拦截', num: 6, max: 5, valid: false },
    { label: '空串拦截', num: '', max: 5, valid: false },
    { label: '非数字拦截', num: 'abc', max: 5, valid: false },
    { label: '上限非数字拦截', num: 1, max: '', valid: false }
  ]

  it.each(cases)('$label', ({ num, max, valid }) => {
    expect(validateReturnNum(num, max).valid).toBe(valid)
  })
})

describe('退货文案与角标（buildReturnNote / formatReturnNumDisplay）', () => {
  it('退货数量占位提示拼接上限与单位（旧 StoreRecord.vue:601-603）', () => {
    expect(buildReturnNote(5, '吨')).toBe('退货数量应为 1~5吨')
    expect(buildReturnNote(5)).toBe('退货数量应为 1~5')
  })

  it('returnNum 为空时仅展示原数量', () => {
    expect(formatReturnNumDisplay(10, '')).toBe('10')
    expect(formatReturnNumDisplay(10, null)).toBe('10')
    expect(formatReturnNumDisplay(10, undefined)).toBe('10')
  })

  it('returnNum 非空时追加 (n)（旧 StoreRecord.vue:71）', () => {
    expect(formatReturnNumDisplay(10, 3)).toBe('10(3)')
    expect(formatReturnNumDisplay(0, 1)).toBe('0(1)')
  })
})

describe('选物资去重合并（mergeSelectedGoods）', () => {
  it('已存在于保存列表的物资不重复入队（旧 GoodsOutStore.vue:154-171）', () => {
    const saved = [{ goodsId: 1, goodsName: '甲' }]
    const selected = [
      { goodsId: 1, goodsName: '甲' },
      { goodsId: 2, goodsName: '乙' }
    ]
    const merged = mergeSelectedGoods(selected, saved)
    expect(merged).toHaveLength(2)
    expect(merged.map((item) => item.goodsId)).toEqual([1, 2])
  })

  it('新入队物资 neckNum 置 0、note 置空串（旧 onModRowClick:147-150）', () => {
    const merged = mergeSelectedGoods([{ goodsId: 7, neckNum: 99, note: '旧值' }], [])
    expect(merged[0].neckNum).toBe(0)
    expect(merged[0].note).toBe('')
  })

  it('保存列表为空时全部入队', () => {
    expect(mergeSelectedGoods([{ goodsId: 1 }, { goodsId: 2 }], [])).toHaveLength(2)
  })

  it('空入参安全返回空数组', () => {
    expect(mergeSelectedGoods(null, null)).toEqual([])
  })
})

/* ------------------------------------------------------------------ */
/* 四、查询参数与分页                                                   */
/* ------------------------------------------------------------------ */

describe('查询参数初始值', () => {
  it('物资分页参数与旧 paramData 逐键一致（GoodsMaintain.vue:100-106）', () => {
    expect(createGoodsbasePageParams()).toEqual({
      goodsName: '',
      allowance: '',
      typeId: 0,
      pageNo: 1,
      pageSize: 10
    })
  })

  it('出入库记录参数与旧 paramData 逐键一致（StoreRecord.vue:184-194）', () => {
    expect(createStoreRecordPageParams()).toEqual({
      goodsName: '',
      userName: '',
      typeId: 0,
      pageNo: 1,
      pageSize: 10,
      startTime: '',
      endTime: '',
      storeType: '',
      receiverDept: ''
    })
  })
})

describe('日期格式化（formatDateYmd）', () => {
  const cases: Array<{ label: string; input: unknown; expected: string }> = [
    { label: 'Date 对象', input: new Date(2026, 0, 5), expected: '2026-01-05' },
    { label: '日期字符串', input: '2026-03-09T10:00:00', expected: '2026-03-09' },
    {
      label: '毫秒时间戳（后端 Date 字段序列化形态）',
      input: new Date(2026, 2, 9).getTime(),
      expected: '2026-03-09'
    },
    { label: '空串', input: '', expected: '' },
    { label: 'null', input: null, expected: '' },
    { label: '非法值原样返回', input: 'not-a-date', expected: 'not-a-date' }
  ]

  it.each(cases)('$label', ({ input, expected }) => {
    expect(formatDateYmd(input)).toBe(expected)
  })
})

describe('出入库记录查询参数组装（buildStoreRecordQueryParams）', () => {
  const base = {
    goodsName: '沥青',
    userName: '张三',
    typeId: 3,
    pageNo: 2,
    pageSize: 10,
    startTime: '2026-01-01T00:00:00',
    endTime: '2026-01-31T23:59:59',
    storeType: '1',
    receiverDept: '工程部'
  }

  it('起止时间格式化为 yyyy-MM-dd，其余键原样保留（旧 buildQueryParams:523-534）', () => {
    expect(buildStoreRecordQueryParams(base)).toEqual({
      ...base,
      startTime: '2026-01-01',
      endTime: '2026-01-31'
    })
  })

  it('导出参数与查询参数同键（含看似冗余的 pageNo/pageSize，契约零改动）', () => {
    const param = createStoreRecordPageParams()
    expect(buildExportParams(param)).toEqual(buildStoreRecordQueryParams(param))
    expect(Object.keys(buildExportParams(param))).toEqual(Object.keys(param))
  })
})

describe('页码跳转合法性（isPageJumpOk）', () => {
  const cases: Array<{ label: string; toPage: BackendScalar; pages: BackendScalar; ok: boolean }> =
    [
      {
        label: '1 ~ pages 范围内放行（旧 GoodsMaintain.vue:200-202）',
        toPage: 1,
        pages: 5,
        ok: true
      },
      { label: '上限边界放行', toPage: 5, pages: 5, ok: true },
      { label: '字符串数字放行', toPage: '3', pages: '5', ok: true },
      { label: '0 禁用', toPage: 0, pages: 5, ok: false },
      { label: '越界禁用', toPage: 6, pages: 5, ok: false },
      { label: '空串禁用', toPage: '', pages: 5, ok: false },
      { label: '非数字禁用', toPage: 'abc', pages: 5, ok: false },
      { label: '上限空串禁用', toPage: 1, pages: '', ok: false }
    ]

  it.each(cases)('$label', ({ toPage, pages, ok }) => {
    expect(isPageJumpOk(toPage, pages)).toBe(ok)
  })
})

describe('起止时间联动校验（validateDateRange）', () => {
  it('开始晚于结束时提示「开始时间不能晚于结束时间」', () => {
    expect(validateDateRange('2026-02-01', '2026-01-01')).toEqual({
      valid: false,
      message: '开始时间不能晚于结束时间'
    })
  })

  it('任一端为空或成对合法时放行', () => {
    expect(validateDateRange('2026-01-01', '').valid).toBe(true)
    expect(validateDateRange('', '2026-01-01').valid).toBe(true)
    expect(validateDateRange('', '').valid).toBe(true)
    expect(validateDateRange('2026-01-01', '2026-01-31').valid).toBe(true)
  })
})

describe('余量查询选项文案（resolveAllowanceText）', () => {
  const options = [
    { text: '全部', value: '' },
    { text: '50-100', value: '1' },
    { text: '小于等于0', value: '4' }
  ]

  it('按 value 反查 text，空值映射到「全部」，未命中返回空串', () => {
    expect(resolveAllowanceText('1', options)).toBe('50-100')
    expect(resolveAllowanceText('', options)).toBe('全部')
    expect(resolveAllowanceText('99', options)).toBe('')
    expect(resolveAllowanceText(undefined, options)).toBe('全部')
    expect(resolveAllowanceText(null, options)).toBe('全部')
  })
})
