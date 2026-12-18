<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '../stores/auth'
import { listInspections, updateInspection } from '../api/inspections'
import { handleError } from '../api/supabase'
import { daysUntilDeadline } from '../utils/format'
import PhotoUploader from '../components/PhotoUploader.vue'
import StatusTag from '../components/StatusTag.vue'

const auth = useAuthStore()

const records = ref([])
const loading = ref(true)
const activeTab = ref('all') // all | pending | overdue

const filtered = computed(() => {
  let list = records.value
  if (activeTab.value === 'pending') {
    list = list.filter((r) => daysUntilDeadline(r.deadline) >= 0)
  } else if (activeTab.value === 'overdue') {
    list = list.filter((r) => daysUntilDeadline(r.deadline) < 0)
  }
  // 按期限升序：马上到期的排最前
  return [...list].sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
})

const overdueCount = computed(
  () => records.value.filter((r) => daysUntilDeadline(r.deadline) < 0).length
)
const pendingCount = computed(() => records.value.length - overdueCount.value)

async function load() {
  loading.value = true
  try {
    const { data } = await listInspections({
      status: '待整改',
      scopeBuildings: auth.scopeBuildings,
      all: true
    })
    records.value = data.filter((r) => r.result === '不合格')
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    loading.value = false
  }
}

function deadlineText(r) {
  const days = daysUntilDeadline(r.deadline)
  if (days < 0) return `已逾期 ${-days} 天`
  if (days === 0) return '今天到期'
  return `剩余 ${days} 天`
}

/* ===== 复查 ===== */
const reviewVisible = ref(false)
const reviewRecord = ref(null)
const reviewPhotos = ref([])
const reviewing = ref(false)

function openReview(r) {
  reviewRecord.value = r
  reviewPhotos.value = []
  reviewVisible.value = true
}

async function confirmReview() {
  try {
    reviewing.value = true
    // 复查照片追加到原记录里（留证整改前后对比），状态改为已整改
    await updateInspection(reviewRecord.value.id, {
      status: '已整改',
      photos: [...(reviewRecord.value.photos || []), ...reviewPhotos.value]
    })
    ElMessage.success('已标记为已整改 ✅')
    reviewVisible.value = false
    load()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    reviewing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="head">
      <h2>不合格整改台账</h2>
      <p class="muted">
        共 {{ records.length }} 项：待整改 {{ pendingCount }} 项，逾期未改 {{ overdueCount }} 项
      </p>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane :label="`全部 (${records.length})`" name="all" />
      <el-tab-pane :label="`待整改 (${pendingCount})`" name="pending" />
      <el-tab-pane :label="`逾期未改 (${overdueCount})`" name="overdue" />
    </el-tabs>

    <div v-loading="loading">
      <div v-if="!filtered.length && !loading" class="card empty-tip">
        没有待整改的教室 🎉
      </div>

      <div v-for="r in filtered" :key="r.id" class="card">
        <div class="todo-top">
          <div class="todo-title">
            <span class="room-name">{{ r.classrooms?.name }}</span>
            <span class="building muted">{{ r.classrooms?.building }}</span>
            <StatusTag :result="r.result" :status="r.status" :deadline="r.deadline" />
          </div>
          <span
            class="deadline"
            :class="{ overdue: daysUntilDeadline(r.deadline) < 0 }"
          >
            {{ deadlineText(r) }}
          </span>
        </div>

        <div class="todo-body">
          <div class="muted">检查日期：{{ r.date }} ｜ 班级：{{ r.classrooms?.classes?.name || '—' }} ｜ 负责老师：{{ r.classrooms?.teachers?.name || '—' }}</div>
          <div class="problem">
            <b>问题：</b>{{ r.note || '（未填写）' }}
            <span v-if="r.items?.length" class="muted">（扣分项：{{ r.items.join('、') }}）</span>
          </div>
          <div class="muted">整改期限：{{ r.deadline }} ｜ 检查人：{{ r.inspectors?.name || '—' }}</div>
          <div v-if="r.photos?.length" class="todo-photos">
            <el-image
              v-for="(p, i) in r.photos"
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

        <div class="todo-actions">
          <el-button type="warning" @click="openReview(r)">
            <el-icon style="margin-right: 4px"><CircleCheck /></el-icon>复查并标记已整改
          </el-button>
        </div>
      </div>
    </div>

    <!-- 复查弹窗 -->
    <el-dialog v-model="reviewVisible" title="复查确认" width="min(520px, 94vw)">
      <template v-if="reviewRecord">
        <p>
          确认 <b>{{ reviewRecord.classrooms?.name }}</b> 的问题已整改完成？
        </p>
        <p class="muted" style="margin-top: -6px">问题：{{ reviewRecord.note }}</p>
        <div class="field-label">整改后照片（选填，可拍 1-3 张用于对比留证）</div>
        <PhotoUploader v-model="reviewPhotos" :max="3" />
      </template>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="confirmReview">
          确认已整改
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 4px;
}
.head h2 {
  margin: 0 0 4px;
  font-size: 20px;
}
.head p {
  margin: 0 0 8px;
}

.todo-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}
.todo-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.room-name {
  font-weight: 700;
  font-size: 15px;
}
.deadline {
  font-size: 13px;
  color: #b45309;
  font-weight: 600;
}
.deadline.overdue {
  color: var(--failed);
}

.todo-body {
  margin-top: 10px;
  line-height: 1.9;
}
.problem {
  color: #b45309;
}
.todo-photos {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.thumb {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  border: 1px solid var(--border);
}

.todo-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
}

.field-label {
  font-weight: 600;
  margin: 14px 0 8px;
}
</style>
