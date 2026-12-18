<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useBaseStore } from '../../stores/base'
import { createClass, updateClass, deleteClass } from '../../api/classes'
import { handleError } from '../../api/supabase'

const base = useBaseStore()
const rows = computed(() => base.classes)

const dialogVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)

const form = reactive({ name: '', grade: '', head_teacher: '', monitor: '' })

function openAdd() {
  editingId.value = null
  Object.assign(form, { name: '', grade: '', head_teacher: '', monitor: '' })
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name,
    grade: row.grade || '',
    head_teacher: row.head_teacher || '',
    monitor: row.monitor || ''
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.name.trim()) {
    ElMessage.warning('班级名称必填')
    return
  }
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      grade: form.grade?.trim() || null,
      head_teacher: form.head_teacher?.trim() || null,
      monitor: form.monitor?.trim() || null
    }
    if (editingId.value) {
      await updateClass(editingId.value, payload)
      ElMessage.success('班级已更新')
    } else {
      await createClass(payload)
      ElMessage.success('班级已添加')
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
  const count = base.classrooms.filter((c) => c.class_id === row.id).length
  const { value } = await ElMessageBox.confirm(
    `确定删除班级「${row.name}」吗？${count ? `有 ${count} 间教室关联此班级，删除后这些教室将失去班级归属。` : ''}`,
    '删除确认',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).catch(() => ({ value: 'cancel' }))
  if (value !== 'confirm') return
  try {
    await deleteClass(row.id)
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
        <el-icon style="margin-right: 4px"><Plus /></el-icon>添加班级
      </el-button>
    </div>

    <el-table :data="rows" size="small" stripe max-height="420">
      <el-table-column prop="name" label="班级名称" min-width="130" />
      <el-table-column prop="grade" label="年级" width="90" />
      <el-table-column prop="head_teacher" label="班主任" width="110" />
      <el-table-column prop="monitor" label="劳动委员" width="110" />
      <el-table-column label="负责教室" min-width="160">
        <template #default="{ row }">
          <el-tag
            v-for="c in base.classrooms.filter((x) => x.class_id === row.id)"
            :key="c.id"
            size="small"
            effect="plain"
            style="margin-right: 4px"
          >
            {{ c.name }}
          </el-tag>
          <span v-if="!base.classrooms.some((x) => x.class_id === row.id)" class="muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑班级' : '添加班级'" width="min(460px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="班级名称（如 高一(1)班）" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="年级">
          <el-input v-model="form.grade" placeholder="如 高一" />
        </el-form-item>
        <el-form-item label="班主任">
          <el-input v-model="form.head_teacher" placeholder="姓名" />
        </el-form-item>
        <el-form-item label="劳动委员">
          <el-input v-model="form.monitor" placeholder="姓名" />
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
