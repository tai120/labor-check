<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '../../stores/auth'
import { useBaseStore } from '../../stores/base'
import { listProfiles, updateProfile } from '../../api/profiles'
import { handleError } from '../../api/supabase'

const auth = useAuthStore()
const base = useBaseStore()

const rows = ref([])
const dialogVisible = ref(false)
const editingRow = ref(null)
const saving = ref(false)

const form = reactive({ name: '', role: 'inspector', building: '' })

function openEdit(row) {
  editingRow.value = row
  Object.assign(form, {
    name: row.name || '',
    role: row.role || 'inspector',
    building: row.building || ''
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
    await updateProfile(editingRow.value.id, {
      name: form.name.trim(),
      role: form.role,
      building: form.role === 'admin' ? null : form.building || null
    })
    ElMessage.success('账号信息已更新')
    dialogVisible.value = false
    load()
    if (editingRow.value.id === auth.user?.id) auth.fetchProfile()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    saving.value = false
  }
}

async function load() {
  rows.value = await listProfiles()
}

onMounted(() => {
  base.load()
  load()
})
</script>

<template>
  <div>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom: 12px"
      title="新检查员在登录页自行注册，注册后在这里分配楼栋和角色。第一个注册的账号自动成为管理员。"
    />

    <el-table :data="rows" size="small" stripe max-height="420">
      <el-table-column prop="name" label="姓名" width="110" />
      <el-table-column prop="email" label="登录邮箱" min-width="180" />
      <el-table-column label="角色" width="100">
        <template #default="{ row }">
          <el-tag :type="row.role === 'admin' ? 'success' : 'info'" size="small">
            {{ row.role === 'admin' ? '管理员' : '检查员' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="负责楼栋" min-width="120">
        <template #default="{ row }">
          <el-tag v-if="row.building" size="small" effect="plain">{{ row.building }}</el-tag>
          <span v-else class="muted">{{ row.role === 'admin' ? '全校' : '未分配' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" title="编辑检查员账号" width="min(440px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="姓名" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select
            v-model="form.role"
            style="width: 100%"
            :disabled="editingRow?.id === auth.user?.id"
          >
            <el-option value="inspector" label="检查员" />
            <el-option value="admin" label="管理员" />
          </el-select>
          <div v-if="editingRow?.id === auth.user?.id" class="muted" style="margin-top: 4px">
            不能修改自己的角色（避免失去管理员）
          </div>
        </el-form-item>
        <el-form-item v-if="form.role === 'inspector'" label="负责楼栋（只能看自己楼栋的数据）">
          <el-select
            v-model="form.building"
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入楼栋"
            style="width: 100%"
          >
            <el-option v-for="b in base.buildings" :key="b" :value="b" :label="b" />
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
