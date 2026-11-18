<script setup lang="ts">
/**
 * 车辆基础信息新增/编辑弹窗（T-0025，/car/bmenter）
 * 对照旧前端：src/views/car/basic_message/BasicMessage.vue:61-99,331-390
 * LI-100②：旧版 3 个日期控件使用未注册的 <vue-datepicker-local>（旧 :85,90,95），
 * 本弹窗统一改用 <el-date-picker value-format="YYYY-MM-DD">
 * 提交契约：新增请求体为单元素数组（POST /car/manage/info/input），
 * 修改为对象（POST /car/manage/info/update），三个日期转毫秒时间戳（旧 :371-373）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  inputCarInfoApi,
  updateCarInfoApi,
  type CarInfoListItem,
  type CarTypeOption
} from '@/api/car-qual'
import {
  buildCarInfoSubmitPayload,
  isCarInfoEdit,
  toDateInputValue,
  validateCarInfoForm
} from '../composables/carQualPure'
import { createCarInfoForm, type CarInfoFormModel } from '../types'

const props = defineProps<{
  modelValue: boolean
  /** 编辑态行数据；为空即新增 */
  car: CarInfoListItem | null
  /** 车辆类型下拉（GET /car/manage/list/cartype） */
  typeList: CarTypeOption[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const dialogTitle = computed(() => (isEdit.value ? '修改车辆信息' : '新增车辆信息'))

const form = reactive<CarInfoFormModel>(createCarInfoForm())
const saving = ref(false)

const isEdit = computed(() => isCarInfoEdit(form))

/**
 * 打开时按编辑/新增全量重建表单（铁律⑤）
 * 对齐旧 BasicMessage.vue:314-325 rowClicked 与 :331-334 addCarMessage（深拷 formData 后按行回填）；
 * 必须 createCarInfoForm() 整单重建，严禁 Object.assign 局部覆盖残留上一条记录的主键 ID 与日期
 */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createCarInfoForm())
    if (props.car) {
      form.carId = props.car.carId ?? ''
      form.carNo = props.car.carNo ?? ''
      form.vin = props.car.vin ?? ''
      form.engineNum = props.car.engineNum ?? ''
      form.certNo = props.car.certNo ?? ''
      form.carTypeId = props.car.carTypeId ?? ''
      form.annualTime = toDateInputValue(props.car.annualTime)
      form.maintenanceTime = toDateInputValue(props.car.maintenanceTime)
      form.insuranceTime = toDateInputValue(props.car.insuranceTime)
    }
  },
  { immediate: true }
)

/** 确定：纯函数校验 → 按 carId>0 走 update/input（对齐旧 :354-388） */
async function handleConfirm() {
  const check = validateCarInfoForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    const payload = buildCarInfoSubmitPayload(form)
    if (isEdit.value) {
      await updateCarInfoApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await inputCarInfoApi([payload])
      ElMessage.success('添加成功！')
    }
    visible.value = false
    emit('saved')
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="dialogTitle"
    width="600px"
    :confirm-loading="saving"
    @confirm="handleConfirm"
  >
    <el-form :model="form" label-width="120px">
      <el-form-item label="车牌号：" required>
        <el-input v-model.trim="form.carNo" maxlength="30" placeholder="输入车牌号" />
      </el-form-item>
      <el-form-item label="车架号：" required>
        <el-input v-model.trim="form.vin" maxlength="30" placeholder="输入车架号" />
      </el-form-item>
      <el-form-item label="车辆类型：" required>
        <el-select v-model="form.carTypeId" placeholder="选择车辆类型" class="form-select">
          <el-option
            v-for="item in typeList"
            :key="String(item.carTypeId)"
            :label="item.typeName"
            :value="item.carTypeId ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="发动机号码：">
        <el-input v-model.trim="form.engineNum" maxlength="30" placeholder="输入发动机号码" />
      </el-form-item>
      <el-form-item label="登记书证号：">
        <el-input v-model.trim="form.certNo" maxlength="30" placeholder="输入登记书证号" />
      </el-form-item>
      <el-form-item label="年检时间">
        <el-date-picker
          v-model="form.annualTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请输入年检时间"
          class="form-date"
        />
      </el-form-item>
      <el-form-item label="维修保养时间">
        <el-date-picker
          v-model="form.maintenanceTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请输入维修保养时间"
          class="form-date"
        />
      </el-form-item>
      <el-form-item label="保险到期时间">
        <el-date-picker
          v-model="form.insuranceTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请输入保险到期时间"
          class="form-date"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-select,
.form-date {
  width: 100%;
}
</style>
