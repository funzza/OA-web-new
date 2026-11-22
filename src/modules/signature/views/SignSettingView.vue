<script setup lang="ts">
/**
 * 签章设置主视图（T-0029，/signatureManagement/SignSetting）
 * 对照旧前端：src/views/signatureManagement/SignSetting.vue:1-274
 * 落实 LI-104-③：线上签章启用开关改为受控绑定，仅在后端接口返回成功后再更新状态，
 *   失败时保持原状态（旧版 v-model 即时翻转，接口失败后开关与后端状态不一致）；
 * 落实 D18：开关配色改走设计令牌 var(--green)/var(--red)（旧 :10-11 硬编码 #13ce66/#ff4949）；
 * 说明：旧模板中"经办人/经办人电话/签章主体"整体为注释态死代码（signEntityEditFinish 无入口），
 *   新实现不渲染该区块；init 仍按旧行为并行调用 getEnableStatus 与 getSettingInfo 两个接口
 */
import { onMounted, reactive, ref } from 'vue'
import {
  getEsignEnableStatusApi,
  getEsignSettingInfoApi,
  switchEsignEnableStatusApi,
  updateEsignBaseSettingApi
} from '@/api/signature'

/** 基础设置编辑态（对齐旧 :141-144 的四个编辑开关） */
const editFlags = reactive({
  eSignAppId: false,
  eSignAppSecret: false,
  eSignHost: false,
  eSignOrgId: false
})

/** 基础设置表单（后端 getSettingInfo 返回前已将四字段置空，旧版同样恒为空串起步） */
const settings = reactive({
  eSignAppId: '',
  eSignAppSecret: '',
  eSignHost: '',
  eSignOrgId: ''
})

/** 线上签章启用状态（受控绑定，LI-104-③） */
const enableOnlineSignature = ref(false)

/** 主体设置信息（旧 init 拉取后仅存入状态、模板区块整体注释；新实现保留拉取行为备查） */
const entitySettings = reactive({
  signingEntity: '',
  transactor: '',
  transactorPhone: ''
})

/** 基础设置字段键（驱动模板循环，避免四段重复） */
const baseSettingFields = [
  { key: 'eSignAppId', label: '易签宝应用ID：' },
  { key: 'eSignAppSecret', label: '易签宝应用密钥：' },
  { key: 'eSignHost', label: '易签宝接口调用域名：' },
  { key: 'eSignOrgId', label: '易签宝企业ID：' }
] as const

type BaseSettingKey = (typeof baseSettingFields)[number]['key']

onMounted(() => {
  void init()
})

/** 初始化：并行拉取启用状态与设置信息（复刻旧 :157-160 init 双调用） */
async function init() {
  const [enabled, settingInfo] = await Promise.all([
    getEsignEnableStatusApi(),
    getEsignSettingInfoApi()
  ])
  enableOnlineSignature.value = enabled
  // 旧 :175-183 同样只读取主体三字段（接口层已将空库归一为 {}，规避旧版 res.data 为 null 的 TypeError）
  entitySettings.signingEntity = settingInfo.signingEntity ?? ''
  entitySettings.transactor = settingInfo.transactor ?? ''
  entitySettings.transactorPhone = settingInfo.transactorPhone ?? ''
}

/**
 * 切换线上签章启用状态（LI-104-③）
 * 旧 :163-167 仅发送请求不处理结果，v-model 已即时翻转；新实现仅在后端返回成功后更新本地状态，
 * 失败时受控值不变（保持原状态），错误提示由 http 统一拦截器弹出
 */
async function handleEnableChange(value: boolean | string | number) {
  const target = Boolean(value)
  try {
    await switchEsignEnableStatusApi()
    enableOnlineSignature.value = target
  } catch {
    // 失败保持原状态：受控绑定未写入新值，开关展示不变
  }
}

/** 进入编辑（旧 :191-193 等四个 OnEdit） */
function handleEdit(key: BaseSettingKey) {
  editFlags[key] = true
}

/**
 * 保存基础设置（复刻旧 :194-204 等四个 EditFinish）
 * 旧版：值非空时单键提交 baseSettingUpdate，随后无论接口成败都清空字段并退出编辑；
 * 新实现保持同一行为（清空与退编辑不依赖接口结果），错误提示由 http 统一拦截器弹出
 */
async function handleSave(key: BaseSettingKey) {
  const value = settings[key]
  if (value !== '') {
    try {
      await updateEsignBaseSettingApi({ [key]: value })
    } catch {
      // 与旧版一致：保存失败不影响清空与退出编辑动作，错误提示由拦截器统一弹出
    }
  }
  settings[key] = ''
  editFlags[key] = false
}
</script>

<template>
  <div class="sign-setting-view">
    <el-card shadow="never" class="setting-card">
      <template #header>
        <div class="card-header">
          <h3 class="card-title">
            {{ enableOnlineSignature ? '停用线上签章' : '启用线上签章' }}
          </h3>
          <el-switch
            :model-value="enableOnlineSignature"
            active-color="var(--green)"
            inactive-color="var(--red)"
            @change="handleEnableChange"
          />
        </div>
      </template>

      <div v-if="enableOnlineSignature" class="setting-body">
        <el-form label-width="180px">
          <el-form-item v-for="field in baseSettingFields" :key="field.key" :label="field.label">
            <div class="setting-row">
              <el-input
                v-model="settings[field.key]"
                :readonly="!editFlags[field.key]"
                placeholder="非管理员请勿修改,误操作请及时联系管理员"
                class="setting-input"
              />
              <el-button v-if="!editFlags[field.key]" @click="handleEdit(field.key)"
                >修改</el-button
              >
              <el-button v-else type="primary" @click="handleSave(field.key)">保存</el-button>
            </div>
          </el-form-item>
        </el-form>
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.setting-card {
  border-radius: var(--radius-card);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.card-title {
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.setting-input {
  max-width: 420px;
}
</style>
