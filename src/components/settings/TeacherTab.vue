<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useBaseStore } from '../../stores/base'
import { createTeacher, updateTeacher, deleteTeacher } from '../../api/teachers'
import { handleError } from '../../api/supabase'

const base = useBaseStore()
const rows = computed(() => base.teachers)

const dialogVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)

const form = reactive({ name: '', phone: '', class_id: '' })

function openAdd() {
  editingId.value = null
  Object.assign(form, { name: '', phone: '', class_id: '' })
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name,
    phone: row.phone || '',
    class_id: row.class_id || ''
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.name.trim()) {
    ElMessage.warning('姓名必填')
    return
  }
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      phone: form.phone?.trim() || null,
      class_id: form.class_id || null
    }
    if (editingId.value) {
      await updateTeacher(editingId.value, payload)
      ElMessage.success('老师已更新')
    } else {
      await createTeacher(payload)
      ElMessage.success('老师已添加')
    }
    dialogVisible.value = false
    base.reload()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  const count = base.classrooms.filter((c) => c.teacher_id === row.id).length
  const { value } = await ElMessageBox.confirm(
    `确定删除老师「${row.name}」吗？${count ? `有 ${count} 间教室由该老师负责，删除后这些教室将失去老师关联。` : ''}`,
    '删除确认',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).catch(() => ({ value: 'cancel' }))
  if (value !== 'confirm') return
  try {
    await deleteTeacher(row.id)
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
    <div class="tab-actions">
      <el-button type="primary" @click="openAdd">
        <el-icon style="margin-right: 4px"><Plus /></el-icon>添加老师
      </el-button>
    </div>

    <el-table :data="rows" size="small" stripe max-height="420">
      <el-table-column prop="name" label="姓名" width="120" />
      <el-table-column prop="phone" label="联系方式" min-width="140" />
      <el-table-column label="所属班级" min-width="110">
        <template #default="{ row }">{{ row.classes?.name || '—' }}</template>
      </el-table-column>
      <el-table-column label="负责教室" min-width="180">
        <template #default="{ row }">
          <el-tag
            v-for="c in base.classrooms.filter((x) => x.teacher_id === row.id)"
            :key="c.id"
            size="small"
            effect="plain"
            style="margin-right: 4px"
          >
            {{ c.name }}
          </el-tag>
          <span v-if="!base.classrooms.some((x) => x.teacher_id === row.id)" class="muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑老师' : '添加老师'" width="min(460px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="姓名" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="联系方式（用于整改通知）">
          <el-input v-model="form.phone" placeholder="手机号或微信" />
        </el-form-item>
        <el-form-item label="所属班级">
          <el-select v-model="form.class_id" clearable filterable placeholder="选择班级" style="width: 100%">
            <el-option v-for="c in base.classes" :key="c.id" :value="c.id" :label="c.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.tab-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
</style>
