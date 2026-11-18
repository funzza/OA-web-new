<script setup lang="ts">
/**
 * 员工编辑弹窗-信息编辑页签（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/StaffEdit.vue:9-175（信息编辑字段）、:295-346（formData）
 * 落实 LI-093 ①：出生日期/入职日期改用 el-date-picker（旧 :89,105 使用未注册的 vue-datepicker-local）。
 */
import { computed, reactive } from 'vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { buildFileUrlById } from '@/api/file-url'
import { useAuthStore } from '@/stores/auth'
import { JOB_LEVEL_OPTIONS, SEX_OPTIONS, type StaffFormModel } from '../types'
import type { PostItem, StaffStateItem, StationItem } from '@/api/crm/hr'
import type { UploadedFileItem } from '@/api/file'

const props = withDefaults(
  defineProps<{
    form: StaffFormModel
    stateList: StaffStateItem[]
    dutyList: PostItem[]
    stationList: StationItem[]
  }>(),
  {
    stateList: () => [],
    dutyList: () => [],
    stationList: () => []
  }
)

const emit = defineEmits<{
  (e: 'pick-org'): void
  (e: 'pick-superior'): void
  (e: 'post-change', postId: number | string): void
}>()

let authStore: ReturnType<typeof useAuthStore> | null = null
try {
  authStore = useAuthStore()
} catch {
  // 容错未挂载 pinia 的隔离环境
}

/** 表单本地别名：props.form 为父级 reactive 对象，reactive() 返回同一代理，别名共享同一份数据 */
const form = reactive(props.form)

/** 头像（旧 image{fileId,filePath} → form.imageId） */
const avatarList = computed<UploadedFileItem[]>({
  get: () => (form.imageId ? [{ fileId: form.imageId, fileName: '', filePath: '' }] : []),
  set: (items: UploadedFileItem[]) => {
    form.imageId = items[0]?.fileId ?? ''
  }
})

const avatarPreviewUrl = computed(() => buildFileUrlById(form.imageId, authStore?.token ?? null))

/**
 * 主表职务切换（旧 StaffEdit.vue:63,578-588 postChange：v-model="form.postId" 天然写回所选职务，
 * @change 仅按新职务拉取岗位下拉；本组件为清空联动岗位改用 :model-value 单向绑定后失去自动写回，
 * 必须在此显式写回 form.postId，否则所选职务静默丢失、提交载荷丢失职务字段）
 * 执行顺序对齐兼职行 StaffPartTimePane.vue:31-35：先写回职务，再清空岗位，最后上报父级刷新岗位下拉；
 * 编辑回填路径由 StaffEditDialog 直接 emit（不经本 handler），已有 stationId 不会被误清
 */
function onPostChange(postId: number | string) {
  form.postId = postId
  form.stationId = ''
  emit('post-change', postId)
}
</script>

<template>
  <el-form label-width="110px" class="staff-edit-form">
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="员工状态：">
          <el-select v-model="form.staffState" placeholder="请选择员工状态" class="full-width">
            <el-option
              v-for="item in stateList"
              :key="String(item.stateId)"
              :label="item.stateName"
              :value="item.stateId"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="员工姓名：" required>
          <el-input
            v-model="form.staffName"
            maxlength="10"
            placeholder="员工姓名,必填"
            show-word-limit
          />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="性别：">
          <el-select v-model="form.sex" class="full-width">
            <el-option
              v-for="item in SEX_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="员工编号：">
          <el-input
            v-model="form.staffNo"
            maxlength="20"
            placeholder="员工编号,选填"
            show-word-limit
          />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="员工机构：">
          <div class="picker-trigger">
            <el-input :model-value="form.orgName" readonly placeholder="请选择机构" />
            <el-button type="primary" @click="emit('pick-org')">选择机构</el-button>
          </div>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="员工上级：">
          <div class="picker-trigger">
            <el-input :model-value="form.superior" readonly placeholder="请选员工上级" />
            <el-button type="primary" @click="emit('pick-superior')">选择上级</el-button>
          </div>
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="职务：">
          <el-select
            :model-value="form.postId"
            placeholder="请选择职务"
            class="full-width"
            @update:model-value="(val) => onPostChange(val as number | string)"
          >
            <el-option
              v-for="item in dutyList"
              :key="String(item.postId)"
              :label="item.shortName"
              :value="item.postId"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="岗位：">
          <el-select v-model="form.stationId" placeholder="请选择岗位" class="full-width">
            <el-option
              v-for="item in stationList"
              :key="String(item.stationId)"
              :label="item.shortName"
              :value="item.stationId"
            />
          </el-select>
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="所在公司：">
          <el-input v-model="form.company" maxlength="50" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="所在项目：">
          <el-input v-model="form.project" maxlength="50" />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="出生日期：">
          <el-date-picker
            v-model="form.birthday"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择出生日期"
            class="full-width"
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="出生月份：">
          <el-input v-model="form.birthdayMonth" maxlength="20" />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="年龄：">
          <el-input v-model="form.age" maxlength="20" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="入职日期：">
          <el-date-picker
            v-model="form.officeDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择入职日期"
            class="full-width"
          />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="移动电话：">
          <el-input
            v-model="form.mobile"
            maxlength="11"
            placeholder="移动电话,选填"
            show-word-limit
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="个人邮箱：">
          <el-input
            v-model="form.email"
            maxlength="30"
            placeholder="个人邮箱,选填"
            show-word-limit
          />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="紧急联系人：">
          <el-input v-model="form.emergency" maxlength="30" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="紧急联系人电话：">
          <el-input v-model="form.emergencyPhone" maxlength="30" />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="省份：">
          <el-input v-model="form.province" maxlength="11" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="县市：">
          <el-input v-model="form.county" maxlength="30" />
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="身份证号：">
          <el-input v-model="form.idCard" maxlength="30" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="员工职级：">
          <el-select v-model="form.jobLevel" placeholder="请选择员工职级" class="full-width">
            <el-option
              v-for="item in JOB_LEVEL_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
    </el-row>
    <el-form-item label="现居地：">
      <el-input v-model="form.address" maxlength="30" />
    </el-form-item>
    <el-form-item label="头像：">
      <div class="avatar-area">
        <OaAttachmentUpload
          v-model="avatarList"
          title="员工头像"
          upload-tip="点击或选择文件上传头像（建议尺寸 240*240px，不传则采用系统默认 LOGO 图）"
        />
        <img v-if="avatarPreviewUrl" :src="avatarPreviewUrl" alt="头像" class="avatar-preview" />
      </div>
    </el-form-item>
  </el-form>
</template>

<style scoped lang="scss">
.staff-edit-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }
}

.picker-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.avatar-area {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.avatar-preview {
  width: 75px;
  height: 75px;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  object-fit: cover;
}

.full-width {
  width: 100%;
}
</style>
