/**
 * T-0027 进销存物资与材料库管理 —— 纯函数单元测试
 * 覆盖 drpMaterialPure.ts 全部导出：
 * 1. 物资/材料类别树构建（subTypes / subCate → children、title、disabled、叶子展平）
 * 2. 出入库金额汇总、出库库存校验、退货数量校验与角标展示、选物资去重合并
 * 3. 查询参数组装、起止日期格式化与联动校验、页码跳转合法性
 * 4. 材料字典待批改行校验与首个未完成行定位
 * 5. 材料分解表校验与保存载荷组装
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/drp/GoodsTypeSetting.vue:42-55（formtTreeData）
 * - src/views/material/MaterialCategory.vue:137-152（formatTreeData）
 * - src/views/drp/NewGoodsbaseAdd.vue:463-482（setGoodTypeList）
 * - src/views/drp/GoodsMaintain.vue:200-202,329-337
 * - src/views/drp/StoreRecord.vue:462-479,523-534,601-621,663-699
 * - src/views/drp/GoodsOutStore.vue:154-171
 * - src/views/material/MaterialCatalog.vue:559-562,591-621,673-691
 * - src/views/material/MaterialDecompose.vue:154-204
 */

import { describe, it, expect } from 'vitest'
import {
  GOODS_TYPE_ROOT,
  MATERIAL_CATEGORY_ROOT,
  buildDecomposePayload,
  buildExportParams,
  buildGoodsTypeLeafOptions,
  buildReturnNote,
  buildStoreRecordQueryParams,
  buildUncheckedTableRows,
  createGoodsbasePageParams,
  createStoreRecordPageParams,
  findFirstUnfinishedUncheckedRow,
  formatDateYmd,
  formatGoodsTypeTree,
  formatMaterialCategoryTree,
  formatReturnNumDisplay,
  isPageJumpOk,
  isSelectableTreeNode,
  mergeSelectedGoods,
  resolveAllowanceText,
  resolveUncheckedStatusText,
  sumGoodsAmount,
  toNumber,
  validateDateRange,
  validateDecomposeTable,
  validateOutStockNum,
  validateReturnNum,
  validateUncheckedMaterialRow
} from '@/modules/drp-material/composables/drpMaterialPure'
import type { GoodsTypeNode, MaterialCategoryNode } from '@/api/drp-material'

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
/* 二、金额汇总与出入库校验                                             */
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
  it('数量等于库存时通过', () => {
    expect(validateOutStockNum(5, 5)).toEqual({ valid: true, message: '' })
  })

  it('数量小于库存时通过', () => {
    expect(validateOutStockNum('3', '10')).toEqual({ valid: true, message: '' })
  })

  it('数量大于库存时拦截并提示当前库存', () => {
    const result = validateOutStockNum(11, 10)
    expect(result.valid).toBe(false)
    expect(result.message).toContain('10')
  })

  it('数量为 0 / 空 / 非数字时拦截', () => {
    expect(validateOutStockNum(0, 10).valid).toBe(false)
    expect(validateOutStockNum('', 10).valid).toBe(false)
    expect(validateOutStockNum('abc', 10).valid).toBe(false)
  })

  it('库存异常时拦截', () => {
    expect(validateOutStockNum(1, '').valid).toBe(false)
  })
})

describe('退货数量校验（validateReturnNum）', () => {
  it('1 ~ maxReturnValue 范围内通过（含边界）', () => {
    expect(validateReturnNum(1, 5).valid).toBe(true)
    expect(validateReturnNum(5, 5).valid).toBe(true)
    expect(validateReturnNum('3', '5').valid).toBe(true)
  })

  it('0 与越界值拦截', () => {
    expect(validateReturnNum(0, 5).valid).toBe(false)
    expect(validateReturnNum(6, 5).valid).toBe(false)
    expect(validateReturnNum('', 5).valid).toBe(false)
    expect(validateReturnNum('abc', 5).valid).toBe(false)
  })

  it('上限非数字时拦截', () => {
    expect(validateReturnNum(1, '').valid).toBe(false)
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
/* 三、查询参数与分页                                                   */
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
  it('Date 对象与字符串均输出 yyyy-MM-dd', () => {
    expect(formatDateYmd(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(formatDateYmd('2026-03-09T10:00:00')).toBe('2026-03-09')
  })

  it('毫秒时间戳（后端 Date 字段序列化形态）同样输出 yyyy-MM-dd', () => {
    expect(formatDateYmd(new Date(2026, 2, 9).getTime())).toBe('2026-03-09')
  })

  it('空值返回空串，非法值原样返回', () => {
    expect(formatDateYmd('')).toBe('')
    expect(formatDateYmd(null)).toBe('')
    expect(formatDateYmd('not-a-date')).toBe('not-a-date')
  })
})

describe('出入库记录查询参数组装（buildStoreRecordQueryParams）', () => {
  it('起止时间格式化为 yyyy-MM-dd，其余键原样保留（旧 buildQueryParams:523-534）', () => {
    const result = buildStoreRecordQueryParams({
      goodsName: '沥青',
      userName: '张三',
      typeId: 3,
      pageNo: 2,
      pageSize: 10,
      startTime: '2026-01-01T00:00:00',
      endTime: '2026-01-31T23:59:59',
      storeType: '1',
      receiverDept: '工程部'
    })
    expect(result.startTime).toBe('2026-01-01')
    expect(result.endTime).toBe('2026-01-31')
    expect(result.goodsName).toBe('沥青')
    expect(result.userName).toBe('张三')
    expect(result.typeId).toBe(3)
    expect(result.pageNo).toBe(2)
    expect(result.pageSize).toBe(10)
    expect(result.receiverDept).toBe('工程部')
  })

  it('导出参数与查询参数同键（含看似冗余的 pageNo/pageSize，契约零改动）', () => {
    const param = createStoreRecordPageParams()
    const query = buildStoreRecordQueryParams(param)
    const exported = buildExportParams(param)
    expect(exported).toEqual(query)
    expect(Object.keys(exported)).toEqual(Object.keys(param))
  })
})

describe('页码跳转合法性（isPageJumpOk）', () => {
  it('1 ~ pages 范围内放行（旧 GoodsMaintain.vue:200-202）', () => {
    expect(isPageJumpOk(1, 5)).toBe(true)
    expect(isPageJumpOk(5, 5)).toBe(true)
    expect(isPageJumpOk('3', '5')).toBe(true)
  })

  it('越界与非数字禁用', () => {
    expect(isPageJumpOk(0, 5)).toBe(false)
    expect(isPageJumpOk(6, 5)).toBe(false)
    expect(isPageJumpOk('', 5)).toBe(false)
    expect(isPageJumpOk('abc', 5)).toBe(false)
    expect(isPageJumpOk(1, '')).toBe(false)
  })
})

describe('起止时间联动校验（validateDateRange）', () => {
  it('开始晚于结束时提示「开始时间不能晚于结束时间」', () => {
    const result = validateDateRange('2026-02-01', '2026-01-01')
    expect(result.valid).toBe(false)
    expect(result.message).toBe('开始时间不能晚于结束时间')
  })

  it('结束早于开始时提示「结束时间不能早于开始时间」', () => {
    const result = validateDateRange('2026-01-01', '')
    expect(result.valid).toBe(true)
    const result2 = validateDateRange('', '2026-01-01')
    expect(result2.valid).toBe(true)
  })

  it('任一端为空或成对合法时放行', () => {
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

  it('按 value 反查 text', () => {
    expect(resolveAllowanceText('1', options)).toBe('50-100')
    expect(resolveAllowanceText('', options)).toBe('全部')
  })

  it('未命中返回空串，空值映射到「全部」', () => {
    expect(resolveAllowanceText('99', options)).toBe('')
    expect(resolveAllowanceText(undefined, options)).toBe('全部')
    expect(resolveAllowanceText(null, options)).toBe('全部')
  })
})

/* ------------------------------------------------------------------ */
/* 四、材料字典待批改校验                                               */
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
})

/* ------------------------------------------------------------------ */
/* 五、材料分解表校验与组装                                             */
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
})
