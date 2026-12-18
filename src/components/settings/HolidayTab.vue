<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useBaseStore } from '../../stores/base'
import { addHoliday, deleteHoliday } from '../../api/holidays'
import { handleError } from '../../api/supabase'

const base = useBaseStore()

const date = ref('')
const note = ref('')
const saving = ref(false)

async function onAdd() {
  if (!date.value) {
    ElMessage.warning('请选择日期')
    return
  }
  saving.value = true
  try {
    await addHoliday(date.value, note.value.trim() || null)
    ElMessage.success('已添加非检查日')
    date.value = ''
    note.value = ''
    base.reload()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    saving.value = false
  }
}

async function onDelete(row) {
  const { value } = await ElMessageBox.confirm(
    `确定删除 ${row.date} 的非检查日设置吗？`,
    '删除确认',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).catch(() => ({ value: 'cancel' }))
  if (value !== 'confirm') return
  try {
    await deleteHoliday(row.id)
    ElMessage.success('已删除')
    base.reload()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  }
}

onMounted(() => base.load())
</script>

<template>
  <div>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom: 12px"
      title="周末自动不算检查日。在这里添加节假日等临时非检查日，概览页会显示提醒，登记页补登时会提示确认。"
    />

    <div class="add-row">
      <el-date-picker
        v-model="date"
        type="date"
        value-format="YYYY-MM-DD"
        format="YYYY年M月D日"
        placeholder="选择日期"
        style="flex: 1"
      />
      <el-input v-model="note" placeholder="备注（如：国庆放假）" style="flex: 2" />
      <el-button type="primary" :loading="saving" @click="onAdd">添加</el-button>
    </div>

    <el-table :data="base.holidays" size="small" stripe max-height="360" style="margin-top: 12px">
      <el-table-column prop="date" label="日期" width="140" />
      <el-table-column prop="note" label="备注" min-width="180" />
      <el-table-column label="操作" width="90">
        <template #default="{ row }">
          <el-button link type="danger" size="small" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <div v-if="!base.holidays.length" class="empty-tip">还没有设置非检查日</div>
  </div>
</template>

<style scoped>
.add-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
@media (max-width: 640px) {
  .add-row {
    flex-direction: column;
  }
}
</style>
