<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useBaseStore } from '../../stores/base'
import {
  createClassroom,
  updateClassroom,
  deleteClassroom,
  upsertClassrooms
} from '../../api/classrooms'
import { handleError } from '../../api/supabase'
import { exportClassroomTemplate, parseImportFile } from '../../utils/export'

const base = useBaseStore()

const rows = computed(() => base.classrooms)
const dialogVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)

const form = reactive({
  code: '',
  name: '',
  building: '',
  floor: '',
  class_id: '',
  teacher_id: ''
})

const buildingOptions = computed(() => {
  const set = new Set(base.classrooms.map((c) => c.building))
  return [...set].filter(Boolean)
})

function openAdd() {
  editingId.value = null
  Object.assign(form, { code: '', name: '', building: '', floor: '', class_id: '', teacher_id: '' })
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    code: row.code,
    name: row.name,
    building: row.building,
    floor: row.floor || '',
    class_id: row.class_id || '',
    teacher_id: row.teacher_id || ''
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.code.trim() || !form.name.trim() || !form.building.trim()) {
    ElMessage.warning('教室编号、名称、楼栋必填')
    return
  }
  saving.value = true
  try {
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      building: form.building.trim(),
      floor: form.floor?.trim() || null,
      class_id: form.class_id || null,
      teacher_id: form.teacher_id || null
    }
    if (editingId.value) {
      await updateClassroom(editingId.value, payload)
      ElMessage.success('教室已更新')
    } else {
      await createClassroom(payload)
      ElMessage.success('教室已添加')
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
  const { value } = await ElMessageBox.confirm(
    `确定删除教室「${row.name}」吗？其历史检查记录会一并删除。`,
    '删除确认',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).catch(() => ({ value: 'cancel' }))
  if (value !== 'confirm') return
  try {
    await deleteClassroom(row.id)
    ElMessage.success('已删除')
    base.reload()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  }
}

/* ===== 批量导入 ===== */
const importVisible = ref(false)
const importFile = ref(null)
const importing = ref(false)
const importResult = ref(null)

async function onImport() {
  if (!importFile.value) {
    ElMessage.warning('请先选择要导入的文件')
    return
  }
  importing.value = true
  try {
    const rawRows = await parseImportFile(importFile.value)
    if (!rawRows.length) {
      ElMessage.warning('文件里没有数据行')
      return
    }
    const classNameMap = new Map(base.classes.map((c) => [c.name, c.id]))
    const teacherNameMap = new Map(base.teachers.map((t) => [t.name, t.id]))

    const ok = []
    const failed = []
    for (const [i, r] of rawRows.entries()) {
      const code = String(r['教室编号'] || '').trim()
      const name = String(r['教室名称'] || '').trim()
      const building = String(r['楼栋'] || '').trim()
      const classId = classNameMap.get(String(r['班级名称'] || '').trim()) || null
      const teacherId = teacherNameMap.get(String(r['老师姓名'] || '').trim()) || null
      if (!code || !name || !building) {
        failed.push(`第 ${i + 2} 行：编号/名称/楼栋不能为空`)
        continue
      }
      if (r['班级名称'] && !classId) {
        failed.push(`第 ${i + 2} 行：班级「${r['班级名称']}」不存在，请先在班级页添加`)
        continue
      }
      ok.push({
        code,
        name,
        building,
        floor: String(r['楼层'] || '').trim() || null,
        class_id: classId,
        teacher_id: teacherId
      })
    }

    if (ok.length) await upsertClassrooms(ok)
    importResult.value = { ok: ok.length, failed }
    if (failed.length === 0) ElMessage.success(`成功导入 ${ok.length} 间教室`)
    await base.reload()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    importing.value = false
  }
}

onMounted(() => base.load())
</script>

<template>
  <div>
    <div class="tab-actions">
      <el-button type="primary" @click="openAdd">
        <el-icon style="margin-right: 4px"><Plus /></el-icon>添加教室
      </el-button>
      <el-button @click="exportClassroomTemplate">
        <el-icon style="margin-right: 4px"><Download /></el-icon>下载导入模板
      </el-button>
      <el-button @click="importVisible = true">
        <el-icon style="margin-right: 4px"><Upload /></el-icon>批量导入
      </el-button>
    </div>

    <el-table :data="rows" size="small" stripe max-height="420">
      <el-table-column prop="code" label="编号" width="90" />
      <el-table-column prop="name" label="教室名称" min-width="130" />
      <el-table-column prop="building" label="楼栋" width="100" />
      <el-table-column prop="floor" label="楼层" width="70" />
      <el-table-column label="负责班级" min-width="110">
        <template #default="{ row }">{{ row.classes?.name || '—' }}</template>
      </el-table-column>
      <el-table-column label="负责老师" min-width="100">
        <template #default="{ row }">{{ row.teachers?.name || '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 添加/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑教室' : '添加教室'" width="min(480px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="教室编号（如 A302）" required>
          <el-input v-model="form.code" placeholder="A302" />
        </el-form-item>
        <el-form-item label="教室名称（如 A302教室）" required>
          <el-input v-model="form.name" placeholder="A302教室" />
        </el-form-item>
        <el-form-item label="楼栋（如 教学楼 / 实验楼）" required>
          <el-select
            v-model="form.building"
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入新楼栋"
            style="width: 100%"
          >
            <el-option v-for="b in buildingOptions" :key="b" :value="b" :label="b" />
          </el-select>
        </el-form-item>
        <el-form-item label="楼层">
          <el-input v-model="form.floor" placeholder="如 3" />
        </el-form-item>
        <el-form-item label="负责班级">
          <el-select v-model="form.class_id" clearable filterable placeholder="选择班级" style="width: 100%">
            <el-option v-for="c in base.classes" :key="c.id" :value="c.id" :label="c.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="负责老师">
          <el-select v-model="form.teacher_id" clearable filterable placeholder="选择老师" style="width: 100%">
            <el-option v-for="t in base.teachers" :key="t.id" :value="t.id" :label="t.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入弹窗 -->
    <el-dialog v-model="importVisible" title="批量导入教室" width="min(520px, 94vw)">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 12px"
        title="按模板填写 xlsx 或 csv：编号相同的教室会更新，新编号会新增。班级名称和老师姓名必须先在系统里建好。"
      />
      <input type="file" accept=".xlsx,.xls,.csv" @change="(e) => (importFile = e.target.files[0])" />
      <div v-if="importResult" style="margin-top: 12px">
        <p>
          导入完成：成功 <b style="color: var(--excellent)">{{ importResult.ok }}</b> 条
          <template v-if="importResult.failed.length">，失败 {{ importResult.failed.length }} 条</template>
        </p>
        <p v-for="f in importResult.failed" :key="f" class="muted" style="color: var(--failed)">{{ f }}</p>
      </div>
      <template #footer>
        <el-button @click="importVisible = false">关闭</el-button>
        <el-button type="primary" :loading="importing" @click="onImport">开始导入</el-button>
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
