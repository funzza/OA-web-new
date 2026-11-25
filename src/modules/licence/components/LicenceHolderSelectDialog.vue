<script setup lang="ts">
/**
 * 多个持证人选择弹窗（T-0028）
 * 对照旧前端：src/views/licenceManage/Search.vue:320-382、Maintain.vue:485-547
 * 旧版按姓名/身份证/公司搜索到多个持证人时弹出卡片列表供选择
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { LicenceHolderInfo } from '@/api/licence'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    holders: LicenceHolderInfo[]
    selectedIndex?: number | null
  }>(),
  { holders: () => [], selectedIndex: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'update:selectedIndex', val: number): void
  (e: 'confirm'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

function selectHolder(index: number) {
  emit('update:selectedIndex', index)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="找到多个相关人员"
    width="800px"
    :show-cancel="true"
    cancel-text="取 消"
    confirm-text="确 定"
    @confirm="emit('confirm')"
  >
    <el-alert
      title="找到多个符合条件的人员，请选择需要查看的证件信息"
      type="info"
      show-icon
      class="mb-3"
    />
    <el-row :gutter="16">
      <el-col v-for="(holder, index) in holders" :key="index" :xs="24" :sm="12" class="mb-3">
        <el-card
          shadow="hover"
          class="holder-card"
          :class="{ 'active-card': selectedIndex === index }"
          @click="selectHolder(index)"
        >
          <div class="holder-info">
            <div class="info-row">
              <span class="label">姓名：</span>
              <span class="value">{{ holder.ownerName }}</span>
            </div>
            <div class="info-row">
              <span class="label">身份证号：</span>
              <span class="value">
                <OaSensitiveText :value="holder.idCard" type="idCard" />
              </span>
            </div>
            <div class="info-row">
              <span class="label">所属单位：</span>
              <span class="value">{{ holder.companyName }}</span>
            </div>
            <div class="info-row">
              <span class="label">关联证件：</span>
              <el-tag type="success">{{ holder.list?.length ?? 0 }}个</el-tag>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </OaDialog>
</template>

<style scoped lang="scss">
.holder-card {
  cursor: pointer;
  transition: all 0.3s;
  border: 1px solid var(--line);

  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-base);
  }

  &.active-card {
    border-color: var(--blue);
    background-color: var(--blue-pale);
  }
}

.holder-info .info-row {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  font-size: var(--font-size-small);

  .label {
    color: var(--muted);
    min-width: 70px;
  }

  .value {
    flex: 1;
    color: var(--text);
    word-break: break-all;
  }
}
</style>
