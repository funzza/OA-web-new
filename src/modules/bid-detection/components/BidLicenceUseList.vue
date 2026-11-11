<script setup lang="ts">
/**
 * 投标证照使用明细列表（任务卡 T-0030）
 * 对照旧前端 src/views/bid/Detail.vue:239-270（Edit.vue:238-269 同构）
 * - 字段：申请时间 licenceUse.applyDate、申请人 licenceUse.applyManName、
 *   申请部门 licenceUse.orgName、用途说明 licenceUse.useDesc
 * - 证照清单 licences 表：证照名称（ownerName_professionalName_cateName，旧 :266）、
 *   数量 licenceNum、是否需要原件（needOriginal==1?'是':'否'，旧 :267）、备注说明 remark
 */
import type { BidLicenceUseItem } from '@/api/bid-detection'
import { formatLicenceName, needOriginalText } from '../composables/useBidDetectionPure'

defineProps<{
  licUses: BidLicenceUseItem[]
}>()

const licenceFields = [
  { key: 'licenceName', label: '证照名称' },
  { key: 'licenceNum', label: '数量' },
  { key: 'needOriginal', label: '是否需要原件' },
  { key: 'remark', label: '备注说明' }
]
</script>

<template>
  <div class="bid-licence-use-list">
    <template v-for="(item, index) in licUses" :key="index">
      <p class="section-title">证照明细（{{ index + 1 }}）</p>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请时间：</label>
            <el-input
              :model-value="item && item.licenceUse && item.licenceUse.applyDate"
              readonly
            />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请人：</label>
            <el-input
              :model-value="item && item.licenceUse && item.licenceUse.applyManName"
              readonly
            />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">申请部门：</label>
            <el-input :model-value="item && item.licenceUse && item.licenceUse.orgName" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label">用途说明：</label>
            <el-input :model-value="item && item.licenceUse && item.licenceUse.useDesc" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="24">
          <el-table :data="(item && item.licences) || []" border size="small" class="licence-table">
            <el-table-column
              v-for="field in licenceFields"
              :key="field.key"
              :label="field.label"
              min-width="120"
            >
              <template #default="{ row }">
                <span v-if="field.key === 'licenceName'">{{ formatLicenceName(row) }}</span>
                <span v-else-if="field.key === 'needOriginal'">{{
                  needOriginalText(row.needOriginal)
                }}</span>
                <span v-else>{{ row[field.key] }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<style scoped lang="scss">
.bid-licence-use-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  margin: 0;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--blue);
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}

.licence-table {
  width: 100%;
}
</style>
