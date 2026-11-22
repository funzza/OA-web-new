<script setup lang="ts">
/**
 * 证照归还提醒设置（T-0028，/licencemanage/backwarnset）
 * 对照旧前端：src/views/licenceManage/BackWarnSet.vue:1-224
 * 行为对齐：
 * - 进入页面 GET /licence/warn/info 回填三个预警天数（旧 getInfo）；
 * - 三个天数必填且为非负整数（旧 ruleTexts：不能为空/不可为负）；
 * - 保存 POST /licence/warn/save，载荷为表单值 + 原配置其余字段（旧 onSave 合并逻辑）。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getLicenceWarnInfoApi, saveLicenceWarnApi } from '@/api/licence'
import type { LicenceBackWarnItem } from '@/api/licence'
import {
  buildLicenceWarnPayload,
  createLicenceWarnForm,
  fillLicenceWarnForm,
  resolveLicenceWarnErrorMessage
} from '../composables/licenceWarnPure'
import type { LicenceWarnFormModel } from '../types'

/** 表单（旧 form：三个天数 + seqId） */
const form = reactive<LicenceWarnFormModel>(createLicenceWarnForm())

/** 后端原始配置（旧 licenceWarn，保存时合并其余字段；防御 Jackson2Object 空串 ""） */
const warnInfo = ref<LicenceBackWarnItem | null>(null)

const loading = ref(false)
const saving = ref(false)

/** 查询当前提醒配置（旧 getInfo） */
async function getInfo() {
  loading.value = true
  try {
    const res = await getLicenceWarnInfoApi()
    warnInfo.value = res && typeof res === 'object' ? res : null
    Object.assign(form, fillLicenceWarnForm(warnInfo.value))
  } finally {
    loading.value = false
  }
}

/** 保存（旧 onSave；修复 P1-8：按值是否为空精确提示“不能为空”或“不可为负”） */
async function handleSave() {
  const errMsg = resolveLicenceWarnErrorMessage(form)
  if (errMsg) {
    ElMessage.warning({ message: errMsg, duration: 1500 })
    return
  }
  saving.value = true
  try {
    await saveLicenceWarnApi(buildLicenceWarnPayload(form, warnInfo.value))
    ElMessage.success({ message: '保存成功 ！', duration: 1500 })
    await getInfo()
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void getInfo()
})
</script>

<template>
  <div class="licence-back-warn-view">
    <div v-loading="loading" class="card warn-card">
      <el-form label-width="320px" class="warn-form">
        <el-form-item label="省内项目证照归还提前预警天数(天)：" required>
          <el-input v-model="form.inDays" placeholder="请输入天数" class="warn-input" />
        </el-form-item>
        <el-form-item label="省外项目证照归还提前预警天数(天)：" required>
          <el-input v-model="form.outDays" placeholder="请输入天数" class="warn-input" />
        </el-form-item>
        <el-form-item label="项目无关的证照归还提前预警天数(天)：" required>
          <el-input v-model="form.days" placeholder="请输入天数" class="warn-input" />
        </el-form-item>
      </el-form>
      <div class="warn-toolbar">
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.warn-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 20px 24px;
}

.warn-input {
  max-width: 320px;
}

.warn-toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

@media (max-width: 767px) {
  .warn-form :deep(.el-form-item) {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .warn-form :deep(.el-form-item__label) {
    width: auto !important;
    text-align: left;
  }

  .warn-form :deep(.el-form-item__content) {
    width: 100%;
  }

  .warn-input {
    max-width: 100%;
  }
}
</style>
