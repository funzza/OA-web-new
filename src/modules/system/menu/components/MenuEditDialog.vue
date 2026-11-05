<script setup lang="ts">
/**
 * 系统菜单新增/编辑弹窗（T-0014）
 * 对照旧前端：src/views/system/menu/MenuEdit.vue:1-322
 * - 表单默认值：menuName/menuCode 空、menuIcon 'icon-puzzle'、menuType 1、menuUrl '#'、
 *   perms/menuDesc 空、sort 10、isLeaf 1、state true（旧 MenuEdit.vue:101-166）
 * - 类型切换为按钮时图标联动为 'icon-shield'（旧 MenuEdit.vue:312-319）
 * LI-070：各字段校验反馈独立——提交时用 validateMenuForm 整体校验并提示，
 *   不再沿用旧 MenuEdit.vue:64,71-72 把 perms/menuDesc 反馈错绑到 menuType 的写法；
 *   同时修正旧 MenuTree.vue:247 修改失败误提示「添加失败！」的笔误
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { addSmMenuApi, updateSmMenuApi, type SmMenuItem } from '@/api/sys/menu'
import {
  buildMenuPayload,
  createMenuForm,
  stripMenuTreeProps,
  validateMenuForm,
  type MenuSaveContext
} from '../composables/menuPure'
import {
  MENU_ICON_BUTTON,
  MENU_ICON_DEFAULT,
  MENU_ICON_OPTIONS,
  MENU_SORT_DEFAULT,
  MENU_TYPE_OPTIONS,
  MENU_URL_DEFAULT,
  type MenuFormModel
} from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    /** 为空表示新增，否则为编辑回填 */
    menuRow?: SmMenuItem | null
    /** 添加方式：top 顶级 / sub 子级 / edit 编辑 */
    addType?: 'top' | 'sub' | 'edit'
    /** 添加子级时的上级菜单 */
    selectedMenu?: SmMenuItem | null
    /** 弹窗是否挂载到 body（对齐 UserEditDialog / RoleEditDialog 约定，默认 false 行内渲染） */
    appendToBody?: boolean
  }>(),
  { menuRow: null, addType: 'top', selectedMenu: null, appendToBody: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const saving = ref(false)
const form = reactive<MenuFormModel>(createMenuForm())

/** 排序输入桥接：表单模型 sort 允许字符串，el-input-number 需要 number */
const sortValue = computed<number>({
  get: () => {
    const num = Number(form.sort)
    return Number.isFinite(num) ? num : MENU_SORT_DEFAULT
  },
  set: (val: number | null | undefined) => {
    form.sort = typeof val === 'number' ? val : MENU_SORT_DEFAULT
  }
})

/** 是否有效桥接：el-switch 需要布尔值（表单模型 state 允许布尔/数字/字符串） */
const stateValue = computed<boolean>({
  get: () => Number(form.state) === 1,
  set: (val: boolean) => {
    form.state = val
  }
})

/** 打开时重置表单：有行数据则回填（去树属性、state 转布尔），否则用新增默认值 */
function resetForm() {
  Object.assign(form, createMenuForm())
  const row = props.menuRow
  if (!row) return
  const data = stripMenuTreeProps(row)
  if (data.menuId !== undefined && data.menuId !== null && data.menuId !== '') {
    form.menuId = data.menuId
  }
  form.menuCode = data.menuCode ?? ''
  form.menuName = data.menuName ?? ''
  form.menuIcon = data.menuIcon ?? MENU_ICON_DEFAULT
  form.menuType = data.menuType ?? 1
  form.menuUrl = data.menuUrl ?? MENU_URL_DEFAULT
  form.menuDesc = data.menuDesc ?? ''
  form.upperMenuId = data.upperMenuId ?? -1
  form.perms = data.perms ?? ''
  form.sort = data.sort ?? MENU_SORT_DEFAULT
  form.isLeaf = data.isLeaf ?? 1
  form.state = data.state === undefined || data.state === null ? true : Number(data.state) === 1
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetForm()
  }
)

watch(
  () => props.menuRow,
  () => {
    if (props.modelValue) resetForm()
  }
)

function handleClose() {
  emit('update:modelValue', false)
}

/** 类型切换为按钮时图标联动为 'icon-shield'（旧 MenuEdit.vue:312-319） */
function handleTypeChange(val: number | string) {
  if (Number(val) === 2) {
    form.menuIcon = MENU_ICON_BUTTON
  }
}

async function handleConfirm() {
  // LI-070：整体校验，失败仅提示不关闭，各字段规则相互独立
  const check = validateMenuForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const ctx: MenuSaveContext = { addType: props.addType, selectedMenu: props.selectedMenu }
  const payload = buildMenuPayload(form, ctx)
  const isEdit = payload.menuId !== undefined
  saving.value = true
  try {
    if (isEdit) {
      await updateSmMenuApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addSmMenuApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    // LI-070：修正旧 MenuTree.vue:247 修改失败误提示「添加失败！」
    ElMessage.error(isEdit ? '修改失败！' : '添加失败！')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="props.title"
    width="560px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-form label-width="90px" class="menu-edit-form">
      <el-form-item label="名称：" required>
        <el-input v-model="form.menuName" placeholder="名称,必填" />
      </el-form-item>
      <el-form-item label="编码：" required>
        <el-input v-model="form.menuCode" placeholder="编码必填,且必须唯一" />
      </el-form-item>
      <el-form-item label="图标：">
        <el-select
          v-model="form.menuIcon"
          class="icon-select"
          placeholder="菜单图标,选填"
          filterable
          allow-create
          default-first-option
        >
          <el-option v-for="icon in MENU_ICON_OPTIONS" :key="icon" :label="icon" :value="icon">
            <i :class="icon" class="icon-preview"></i>
            <span class="icon-label">{{ icon }}</span>
          </el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="类型：" required>
        <el-select v-model="form.menuType" placeholder="选择类型" @change="handleTypeChange">
          <el-option
            v-for="item in MENU_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="URL：" required>
        <el-input
          v-model="form.menuUrl"
          placeholder="访问URL,必填,若类型为按钮填写#号,支持外链http"
        />
      </el-form-item>
      <el-form-item label="授权标识：">
        <el-input
          v-model="form.perms"
          type="textarea"
          :rows="4"
          placeholder="输入授权标识,多个用逗号分隔,配置规则为 模块:功能:操作 如: sm:user:list,sm:user:create"
        />
      </el-form-item>
      <el-form-item label="描述：">
        <el-input v-model="form.menuDesc" placeholder="一句话描述它的主要功能" />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="sortValue" :min="0" :precision="0" />
      </el-form-item>
      <el-form-item label="是否有效：">
        <el-switch v-model="stateValue" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.menu-edit-form {
  padding-top: 8px;
}

.icon-select {
  width: 100%;
}

.icon-preview {
  display: inline-block;
  width: 20px;
  margin-right: 8px;
  text-align: center;
  vertical-align: middle;
}

.icon-label {
  vertical-align: middle;
}
</style>
