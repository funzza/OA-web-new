<script setup lang="ts">
/**
 * 岗位新增/编辑弹窗（T-0022：/crm/post）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/post_manage/Post.vue:56-87（弹窗字段）、:96-140（postData）、
 * :218-224（保存要求已选职务）、:305-309,415-425（打开/回填）
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { STATION_TYPE_OPTIONS, type StationFormModel } from '../types'
import type { StationItem, StationSavePayload } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: StationItem | null
    dutyList: Array<{ value: number | string; label: string }>
  }>(),
  {
    editingRow: null,
    dutyList: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: StationSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改岗位' : '添加岗位'))

/** 旧 postData：sort 默认 '10'、type 默认 ''（两个 radio 均不选中） */
function createInitialForm() {
  return {
    stationId: '',
    postId: '',
    shortName: '',
    fullName: '',
    sort: 10,
    type: '' as number | string,
    stationDuty: '',
    qualifications: '',
    remark: ''
  }
}

/**
 * Jackson2Object 空串防御：后端全局把 null 序列化为 ''，
 * 严禁裸写 Number('')（会得 0）或仅用 ??（'' 不触发 ??）
 */
function toSortNumber(value: number | string | undefined): number {
  return value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : 10
}

const form = reactive<StationFormModel>(createInitialForm())

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 铁律5：弹窗重开先全量重置，杜绝残留上一条记录主键 ID
    Object.assign(form, createInitialForm())
    if (props.editingRow) {
      form.stationId = props.editingRow.stationId ?? ''
      form.postId = props.editingRow.postId ?? ''
      form.shortName = props.editingRow.shortName ?? ''
      form.fullName = props.editingRow.fullName ?? ''
      form.sort = toSortNumber(props.editingRow.sort)
      form.type = props.editingRow.type ?? ''
      form.stationDuty = props.editingRow.stationDuty ?? ''
      form.qualifications = props.editingRow.qualifications ?? ''
      form.remark = props.editingRow.remark ?? ''
    }
  },
  { immediate: true }
)

/** 旧 ok = validateForm(postForm) && postId != ''：简称/全称/排序必填且必须已选职务 */
const canSubmit = computed(() => {
  return (
    String(form.shortName ?? '').trim().length > 0 &&
    String(form.fullName ?? '').trim().length > 0 &&
    String(form.sort ?? '').trim().length > 0 &&
    String(form.postId ?? '').length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项（职务必须选择）')
    return
  }
  const payload: StationSavePayload = {
    stationId: form.stationId,
    postId: form.postId,
    entId: '',
    shortName: form.shortName,
    fullName: form.fullName,
    stationDuty: form.stationDuty,
    qualifications: form.qualifications,
    remark: form.remark,
    sort: form.sort,
    type: form.type
  }
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="640px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-form label-width="110px" class="station-form">
      <el-form-item label="职务：" required>
        <el-select v-model="form.postId" placeholder="请选择职务" class="full-width">
          <el-option
            v-for="item in dutyList"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="岗位简称：" required>
        <el-input
          v-model="form.shortName"
          maxlength="20"
          placeholder="请填写岗位简称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="岗位全称：" required>
        <el-input
          v-model="form.fullName"
          maxlength="30"
          placeholder="请填写岗位全称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="form.sort" :controls="false" class="full-width" />
      </el-form-item>
      <el-form-item label="岗位类别：">
        <el-radio-group v-model="form.type">
          <el-radio v-for="item in STATION_TYPE_OPTIONS" :key="item.value" :value="item.value">
            {{ item.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="岗位职责：">
        <el-input
          v-model="form.stationDuty"
          maxlength="30"
          placeholder="岗位职责，选填"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="任职资格：">
        <el-input
          v-model="form.qualifications"
          maxlength="30"
          placeholder="任职资格，选填"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model="form.remark" maxlength="30" placeholder="备注，选填" show-word-limit />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.station-form {
  :deep(.el-input-number) {
    width: 100%;
  }
}

.full-width {
  width: 100%;
}
</style>
