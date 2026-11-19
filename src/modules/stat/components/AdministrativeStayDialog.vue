<script setup lang="ts">
/**
 * 入退宿台账 新增/修改弹窗（T-0036 印章证照组，/stat/administrative）
 *
 * 承接旧④:71-124 b-modal 表单与 :144-223 formData：
 * - 字段与控件逐项对应：入住人姓名/部门（placeholder「员工机构」）/性别/入退宿/
 *   是否长期入住/宿舍号/入退宿日期/领退物资/联系方式/备注
 * - 旧 sex/inOutStay/isContinue 下拉为数字值（1/0），deptName 的 required 规则被注释
 *   （旧④:209-214），仅 sex、inOutStay 实际校验（在 useAdministrativeStay 内，
 *   消息与键序保真）；必填星号按旧 class="important" 标注 4 项
 * - stayDate 旧 <vue-datepicker-local> 未注册不渲染（g1·G-10/LI-118①）：统一换
 *   el-date-picker；行回填的时间戳数字转 yyyy-MM-dd 展示，提交由父级转毫秒时间戳
 * - 确定/取消：旧 @ok=onOk（preventDefault 成功才关窗）、cancelTitle 取消
 * - 字段编辑经 update-field 事件回写父级表单（vue/no-mutating-props，
 *   范式同 bid-detection BidProjectFormSection）
 */
import { computed } from 'vue'
import type { StayRptFormState } from '../composables/useAdministrativeStay'
import { formatStatCellDate } from '../composables/useSealUseStat'

const props = defineProps<{
  modelValue: boolean
  title: string
  form: StayRptFormState
  saving?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  /** 确定（旧 @ok=onOk，是否关窗由父级校验/提交结果决定） */
  (e: 'ok'): void
  /** 字段编辑回写（强类型：值域为表单字段联合类型，父级受控写回） */
  (
    e: 'update-field',
    field: keyof StayRptFormState,
    value: StayRptFormState[keyof StayRptFormState]
  ): void
}>()

/** 字段级可写代理：读取 prop 表单、写入经 update-field 交父级回写 */
function fieldModel<K extends keyof StayRptFormState>(
  field: K,
  empty: StayRptFormState[K] = '' as StayRptFormState[K]
) {
  return computed<StayRptFormState[K]>({
    get: () => props.form[field],
    set: (val) =>
      emit('update-field', field, (val ?? empty) as StayRptFormState[keyof StayRptFormState])
  })
}

const stayPersonModel = fieldModel('stayPerson')
const deptNameModel = fieldModel('deptName')
const sexModel = fieldModel('sex')
const inOutStayModel = fieldModel('inOutStay')
const isContinueModel = fieldModel('isContinue')
const stayNumberModel = fieldModel('stayNumber')
const goodsNameModel = fieldModel('goodsName')
const phoneModel = fieldModel('phone')
const remarkModel = fieldModel('remark')

/**
 * stayDate 控件值：行回填的时间戳（数字）转 yyyy-MM-dd 供 el-date-picker 展示，
 * 用户改选后为 value-format 字符串；清空回 ''
 */
const stayDateModel = computed<string>({
  get: () =>
    typeof props.form.stayDate === 'number'
      ? formatStatCellDate(props.form.stayDate)
      : (props.form.stayDate ?? ''),
  set: (value) => emit('update-field', 'stayDate', value ?? '')
})

/** 性别选项（旧④:296-299，数字值） */
const sexOptions = [
  { value: 1, label: '男' },
  { value: 0, label: '女' }
]

/** 入退宿选项（旧④:286-289，数字值；必填文案「合同类型不能为空」为旧原文） */
const staffinOutStayOptions = [
  { value: 1, label: '入宿' },
  { value: 0, label: '退宿' }
]

/** 是否长期入住选项（旧④:291-294，数字值） */
const isContinueOptions = [
  { value: 1, label: '是' },
  { value: 0, label: '否' }
]

function handleClose() {
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="640px"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-form label-width="110px" @submit.prevent>
      <el-form-item label="入住人姓名：" prop="stayPerson">
        <el-input v-model="stayPersonModel" />
      </el-form-item>
      <el-form-item label="部门：" prop="deptName" required>
        <el-input v-model="deptNameModel" placeholder="员工机构" />
      </el-form-item>
      <el-form-item label="性别：" prop="sex" required>
        <el-select v-model="sexModel" class="administrative-stay-select">
          <el-option
            v-for="item in sexOptions"
            :key="item.value"
            :value="item.value"
            :label="item.label"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="入退宿：" prop="inOutStay" required>
        <el-select v-model="inOutStayModel" class="administrative-stay-select">
          <el-option
            v-for="item in staffinOutStayOptions"
            :key="item.value"
            :value="item.value"
            :label="item.label"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="是否长期入住：" prop="isContinue" required>
        <el-select v-model="isContinueModel" class="administrative-stay-select">
          <el-option
            v-for="item in isContinueOptions"
            :key="item.value"
            :value="item.value"
            :label="item.label"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="宿舍号：" prop="stayNumber">
        <el-input v-model="stayNumberModel" />
      </el-form-item>
      <el-form-item label="入退宿日期：" prop="stayDate">
        <!-- 旧④:105-108：LI-118① 换 el-date-picker，提交仍转毫秒时间戳 -->
        <el-date-picker
          v-model="stayDateModel"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="入退宿日期,必填"
          class="administrative-stay-date"
        />
      </el-form-item>
      <el-form-item label="领/退物资：" prop="goodsName">
        <el-input v-model="goodsNameModel" />
      </el-form-item>
      <el-form-item label="联系方式：" prop="phone">
        <el-input v-model="phoneModel" />
      </el-form-item>
      <el-form-item label="备注：" prop="remark">
        <el-input v-model="remarkModel" type="textarea" :rows="3" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button type="primary" :loading="saving" @click="emit('ok')">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.administrative-stay-select {
  width: 180px;
}

.administrative-stay-date {
  width: 200px;
}
</style>
