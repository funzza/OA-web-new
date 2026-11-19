<script setup lang="ts">
/**
 * 法务台账表单分区一：案件基本信息（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/LegalStanding.vue:39-121（案号/关联项目/合同/承包人/第三人/冻结金额/当事人）
 * 与 :122-209（案由/承办法院/承办法官/开庭时间）
 */
import { computed } from 'vue'
import { IS_PROJECT_OPTIONS } from '../../constants'
import { clearLegalProjectLink } from '../../composables/ledgerFormPure'
import type { LegalFormModel } from '../../types'

const props = defineProps<{
  /** 表单模型（弹窗外壳持有的响应式对象） */
  form: LegalFormModel
  /** 只读态（旧 onDetail：isEdit=false） */
  readonly?: boolean
}>()

/**
 * 经 computed 包装表单对象：模板 v-model 写入直接作用于父组件响应式表单
 * （规避 vue/no-mutating-props 对 prop 直接改写的报错）
 */
const form = computed(() => props.form)

const emit = defineEmits<{
  (e: 'pick-project'): void
  (e: 'pick-contract'): void
}>()

/**
 * 是否与项目关联切换（T-0068 缺陷 2）
 * 旧 LegalStanding.vue:800-810 cleanProject 为带副作用的 computed（保存按钮
 * :disabled 触发求值即清空项目字段），新仓改为 el-select @change 显式调用：
 * 切为「否」时清空项目/合同关联六字段，且不用无守卫 watch（会冲掉编辑初始回填）。
 */
function onIsProjectChange(value: string) {
  if (value !== '1') clearLegalProjectLink(props.form)
}
</script>

<template>
  <div class="legal-base-section">
    <el-row :gutter="12">
      <el-col :span="12">
        <el-form-item label="案号：">
          <el-input v-model="form.legalNo" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="是否与项目关联：">
          <el-select
            v-model="form.isProject"
            placeholder="请选择"
            class="form-input"
            @change="onIsProjectChange"
          >
            <el-option
              v-for="item in IS_PROJECT_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col v-if="form.isProject === '1'" :span="24">
        <el-form-item label="关联项目名称：">
          <el-input
            v-model="form.projectName"
            placeholder="点击选择项目"
            readonly
            @click="emit('pick-project')"
          />
        </el-form-item>
      </el-col>
      <el-col v-if="form.isProject === '1'" :span="12">
        <el-form-item label="合同名称：">
          <el-input
            v-model="form.contractName"
            placeholder="点击选择合同"
            readonly
            @click="emit('pick-contract')"
          />
        </el-form-item>
      </el-col>
      <el-col v-if="form.isProject === '1'" :span="12">
        <el-form-item label="承包人：">
          <el-input v-model="form.contractor" readonly />
        </el-form-item>
      </el-col>
      <el-col v-if="form.isProject === '1'" :span="12">
        <el-form-item label="承包人电话：">
          <el-input v-model="form.contractorPhone" readonly />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="案件当事人（原告/申请人）：">
          <el-input v-model="form.plaintiff" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="被告：">
          <el-input v-model="form.defendant" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="第三人：">
          <el-input v-model="form.dirtter" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="案由：">
          <el-input v-model="form.legalReason" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="诉讼请求（或仲裁请求)：">
          <el-input v-model="form.claims" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="受理机构：">
          <el-input v-model="form.acceptOrg" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="承办法院：">
          <el-input v-model="form.undertakeCourt" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="承办法官：">
          <el-input v-model="form.undertakeJudge" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="承办法官电话：">
          <el-input v-model="form.undertakeJudgePhone" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="冻结金额：">
          <el-input v-model="form.frozenAccount" placeholder="" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="开庭时间：">
          <el-date-picker
            v-model="form.courtDate"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择开庭日期"
            class="form-input"
          />
        </el-form-item>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.form-input {
  width: 100%;
}
</style>
