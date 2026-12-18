<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { useAuthStore } from '../stores/auth'
import { useBaseStore } from '../stores/base'
import { listInspections, updateInspection, deleteInspection } from '../api/inspections'
import { handleError } from '../api/supabase'
import { exportInspections } from '../utils/export'
import { fmtTime, daysUntilDeadline } from '../utils/format'
import ResultTag from '../components/ResultTag.vue'
import StatusTag from '../components/StatusTag.vue'
import InspectionForm from '../components/InspectionForm.vue'

const auth = useAuthStore()
const base = useBaseStore()

const records = ref([])
const total = ref(0)
const loading = ref(false)

const filters = reactive({
  range: [dayjs().subtract(6, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')],
  building: '',
  classroomId: '',
  classId: '',
  teacherId: '',
  result: ''
})

const page = ref(1)
const pageSize = 20

const buildingOptions = computed(() => {
  const all = auth.isAdmin ? base.buildings : base.scopeBuildingsList
  return all
})

const classroomOptions = computed(() =>
  filters.building
    ? base.scopeClassrooms.filter((c) => c.building === filters.building)
    : base.scopeClassrooms
)

const classOptions = computed(() => {
  const ids = new Set(classroomOptions.value.map((c) => c.class_id).filter(Boolean))
  return base.classes.filter((c) => ids.has(c.id))
})

const teacherOptions = computed(() => {
  const ids = new Set(classroomOptions.value.map((c) => c.teacher_id).filter(Boolean))
  return base.teachers.filter((t) => ids.has(t.id))
})

async function load() {
  loading.value = true
  try {
    const { data, count } = await listInspections({
      from: filters.range?.[0],
      to: filters.range?.[1],
      building: filters.building,
      classroomId: filters.classroomId,
      classId: filters.classId,
      teacherId: filters.teacherId,
      result: filters.result,
      scopeBuildings: auth.scopeBuildings,
      page: page.value,
      pageSize
    })
    records.value = data
    total.value = count
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    loading.value = false
  }
}

watch(filters, () => {
  page.value = 1
  load()
})
watch(page, load)

/** 清除所有筛选 */
function resetFilters() {
  Object.assign(filters, {
    range: [dayjs().subtract(6, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')],
    building: '',
    classroomId: '',
    classId: '',
    teacherId: '',
    result: ''
  })
}

/* ===== 详情 / 修改 / 删除 ===== */
const detailVisible = ref(false)
const detailRecord = ref(null)
const editVisible = ref(false)
const editRecord = ref(null)

function openDetail(r) {
  detailRecord.value = r
  detailVisible.value = true
}

/** 从详情弹窗进入修改弹窗 */
function openEdit() {
  editRecord.value = detailRecord.value
  detailVisible.value = false
  editVisible.value = true
}

async function onEditSubmit(payload) {
  try {
    await updateInspection(editRecord.value.id, payload)
    ElMessage.success('记录已更新')
    editVisible.value = false
    load()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  }
}

async function onDelete(r) {
  const { value } = await ElMessageBox.confirm(
    `确定删除「${r.classrooms?.name}」${r.date} 的检查记录吗？照片也会一并失效。`,
    '删除确认',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).catch(() => ({ value: 'cancel' }))
  if (value !== 'confirm') return
  try {
    await deleteInspection(r.id)
    ElMessage.success('已删除')
    detailVisible.value = false
    load()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  }
}

/* ===== 导出 ===== */
const exporting = ref(false)
async function onExport() {
  exporting.value = true
  try {
    const { data } = await listInspections({
      from: filters.range?.[0],
      to: filters.range?.[1],
      building: filters.building,
      classroomId: filters.classroomId,
      classId: filters.classId,
      teacherId: filters.teacherId,
      result: filters.result,
      scopeBuildings: auth.scopeBuildings,
      all: true
    })
    if (!data.length) {
      ElMessage.warning('当前筛选条件下没有可导出的记录')
      return
    }
    exportInspections(data)
    ElMessage.success(`已导出 ${data.length} 条记录`)
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    exporting.value = false
  }
}

function backfillFlag(r) {
  return r.date !== dayjs(r.created_at).format('YYYY-MM-DD')
}

onMounted(async () => {
  await base.load()
  load()
})
</script>

<template>
  <div class="page">
    <div class="head">
      <h2>检查记录</h2>
      <el-button type="primary" plain :loading="exporting" @click="onExport">
        <el-icon style="margin-right: 4px"><Download /></el-icon>导出 Excel
      </el-button>
    </div>

    <!-- 筛选条 -->
    <div class="card filter-card">
      <el-date-picker
        v-model="filters.range"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        style="width: 100%"
      />
      <el-select v-model="filters.building" placeholder="楼栋（全部）" clearable>
        <el-option v-for="b in buildingOptions" :key="b" :value="b" :label="b" />
      </el-select>
      <el-select v-model="filters.classroomId" placeholder="教室（全部）" clearable filterable>
        <el-option
          v-for="c in classroomOptions"
          :key="c.id"
          :value="c.id"
          :label="c.name"
        />
      </el-select>
      <el-select v-model="filters.classId" placeholder="班级（全部）" clearable filterable>
        <el-option v-for="c in classOptions" :key="c.id" :value="c.id" :label="c.name" />
      </el-select>
      <el-select v-model="filters.teacherId" placeholder="老师（全部）" clearable filterable>
        <el-option v-for="t in teacherOptions" :key="t.id" :value="t.id" :label="t.name" />
      </el-select>
      <el-select v-model="filters.result" placeholder="结果（全部）" clearable>
        <el-option value="优秀" label="优秀" />
        <el-option value="合格" label="合格" />
        <el-option value="不合格" label="不合格" />
      </el-select>
      <el-button @click="resetFilters">重置</el-button>
    </div>

    <!-- 记录列表 -->
    <div v-loading="loading">
      <div v-if="!records.length && !loading" class="card empty-tip">
        没有符合条件的检查记录
      </div>

      <div v-for="r in records" :key="r.id" class="card record-card" @click="openDetail(r)">
        <div class="record-top">
          <div class="record-title">
            <ResultTag :result="r.result" />
            <span class="room-name">{{ r.classrooms?.name }}</span>
            <StatusTag :result="r.result" :status="r.status" :deadline="r.deadline" />
            <el-tag v-if="backfillFlag(r)" size="small" type="warning" effect="light">补登</el-tag>
          </div>
          <span class="record-date">{{ r.date }} {{ fmtTime(r.created_at).slice(11) }}</span>
        </div>
        <div class="record-meta muted">
          班级：{{ r.classrooms?.classes?.name || '—' }} ｜ 老师：{{ r.classrooms?.teachers?.name || '—' }} ｜
          检查人：{{ r.inspectors?.name || '—' }}
          <span v-if="r.items?.length">｜ 扣分项：{{ r.items.join('、') }}</span>
        </div>
        <div v-if="r.note" class="record-note">问题：{{ r.note }}</div>
        <div v-if="r.deadline" class="record-deadline" :class="{ overdue: daysUntilDeadline(r.deadline) < 0 && r.status === '待整改' }">
          整改期限：{{ r.deadline }}
          <template v-if="r.status === '待整改'">
            （{{ daysUntilDeadline(r.deadline) < 0 ? `已逾期 ${-daysUntilDeadline(r.deadline)} 天` : `剩余 ${daysUntilDeadline(r.deadline)} 天` }}）
          </template>
        </div>
        <div v-if="r.photos?.length" class="record-photos">
          <el-image
            v-for="(p, i) in r.photos.slice(0, 3)"
            :key="p"
            :src="p"
            fit="cover"
            class="thumb"
            :preview-src-list="r.photos"
            :initial-index="i"
            preview-teleported
          />
        </div>
      </div>
    </div>

    <!-- 分页 -->
    <div v-if="total > pageSize" class="pager">
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="prev, pager, next, total"
        background
        small
      />
    </div>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="检查记录详情" width="min(560px, 94vw)">
      <template v-if="detailRecord">
        <div class="detail-grid">
          <div class="detail-item"><span class="k">检查日期</span><span>{{ detailRecord.date }}</span></div>
          <div class="detail-item"><span class="k">检查时间</span><span>{{ fmtTime(detailRecord.created_at) }}</span></div>
          <div class="detail-item"><span class="k">教室</span><span>{{ detailRecord.classrooms?.name }}</span></div>
          <div class="detail-item"><span class="k">楼栋</span><span>{{ detailRecord.classrooms?.building }}</span></div>
          <div class="detail-item"><span class="k">负责班级</span><span>{{ detailRecord.classrooms?.classes?.name || '—' }}</span></div>
          <div class="detail-item"><span class="k">负责老师</span><span>{{ detailRecord.classrooms?.teachers?.name || '—' }}</span></div>
          <div class="detail-item"><span class="k">检查结果</span><ResultTag :result="detailRecord.result" /></div>
          <div class="detail-item">
            <span class="k">整改状态</span>
            <StatusTag :result="detailRecord.result" :status="detailRecord.status" :deadline="detailRecord.deadline" />
          </div>
          <div class="detail-item full"><span class="k">扣分项</span><span>{{ detailRecord.items?.length ? detailRecord.items.join('、') : '—' }}</span></div>
          <div class="detail-item full"><span class="k">问题描述</span><span>{{ detailRecord.note || '—' }}</span></div>
          <div class="detail-item full"><span class="k">整改期限</span><span>{{ detailRecord.deadline || '—' }}</span></div>
          <div class="detail-item"><span class="k">检查人</span><span>{{ detailRecord.inspectors?.name || '—' }}</span></div>
          <div class="detail-item">
            <span class="k">补登</span><span>{{ backfillFlag(detailRecord) ? '是（补登）' : '否' }}</span>
          </div>
        </div>
        <div v-if="detailRecord.photos?.length" class="detail-photos">
          <div class="k" style="margin-bottom: 8px">现场照片</div>
          <el-image
            v-for="(p, i) in detailRecord.photos"
            :key="p"
            :src="p"
            fit="cover"
            class="thumb big"
            :preview-src-list="detailRecord.photos"
            :initial-index="i"
            preview-teleported
          />
        </div>
      </template>
      <template #footer>
        <el-button type="danger" plain @click="onDelete(detailRecord)">删除</el-button>
        <el-button type="primary" @click="openEdit">修改</el-button>
      </template>
    </el-dialog>

    <!-- 修改弹窗 -->
    <el-dialog v-model="editVisible" title="修改检查记录" width="min(560px, 94vw)" @closed="editRecord = null">
      <InspectionForm
        v-if="editRecord"
        :key="editRecord.id"
        :initial="editRecord"
        :classrooms="base.scopeClassrooms"
        submit-text="保存修改"
        @submit="onEditSubmit"
        @cancel="editVisible = false"
      />
    </el-dialog>
  </div>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.head h2 {
  margin: 0;
  font-size: 20px;
}

.filter-card {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
@media (min-width: 640px) {
  .filter-card {
    grid-template-columns: 2fr 1fr 1fr;
  }
}

.record-card {
  cursor: pointer;
  transition: border-color 0.15s;
}
.record-card:hover {
  border-color: #b6c2b8;
}
.record-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}
.record-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.room-name {
  font-weight: 600;
  font-size: 15px;
}
.record-date {
  color: var(--text-2);
  font-size: 13px;
}
.record-meta {
  margin-top: 8px;
}
.record-note {
  margin-top: 6px;
  color: #b45309;
  font-size: 13px;
}
.record-deadline {
  margin-top: 4px;
  font-size: 12px;
  color: #b45309;
}
.record-deadline.overdue {
  color: var(--failed);
  font-weight: 600;
}
.record-photos {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.thumb {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  border: 1px solid var(--border);
}
.thumb.big {
  width: 96px;
  height: 96px;
}

.pager {
  display: flex;
  justify-content: center;
  margin: 16px 0;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
}
.detail-item {
  display: flex;
  gap: 8px;
  align-items: center;
}
.detail-item.full {
  grid-column: 1 / -1;
}
.detail-item .k {
  color: var(--text-2);
  flex-shrink: 0;
}
.detail-photos {
  margin-top: 14px;
}
@media (max-width: 480px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
