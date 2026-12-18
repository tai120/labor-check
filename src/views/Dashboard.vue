<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { useAuthStore } from '../stores/auth'
import { useBaseStore } from '../stores/base'
import { listInspections } from '../api/inspections'
import { isWorkday, daysUntilDeadline } from '../utils/format'
import ResultTag from '../components/ResultTag.vue'

const router = useRouter()
const auth = useAuthStore()
const base = useBaseStore()

const todayRecords = ref([])
const pendingRectifications = ref([])
const monthRecords = ref([])
const loading = ref(true)

const today = dayjs().format('YYYY-MM-DD')
const todayWorkday = computed(() => isWorkday(today, base.holidayDates))

const checkedCount = computed(() => todayRecords.value.length)
const totalCount = computed(() => base.scopeClassrooms.length)
const progress = computed(() =>
  totalCount.value ? Math.round((checkedCount.value / totalCount.value) * 100) : 0
)

/** 各楼栋完成度 */
const buildingProgress = computed(() => {
  const map = new Map()
  for (const c of base.scopeClassrooms) {
    if (!map.has(c.building)) map.set(c.building, { total: 0, done: 0 })
    map.get(c.building).total++
  }
  for (const r of todayRecords.value) {
    const c = base.classroomById(r.classroom_id)
    if (c && map.has(c.building)) map.get(c.building).done++
  }
  return [...map.entries()]
    .map(([name, v]) => ({
      name,
      total: v.total,
      done: v.done,
      pct: v.total ? Math.round((v.done / v.total) * 100) : 0
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})

/** 还没检查的教室（检查日才显示） */
const uncheckedClassrooms = computed(() => {
  const done = new Set(todayRecords.value.map((r) => r.classroom_id))
  return base.scopeClassrooms.filter((c) => !done.has(c.id))
})

/** 待复查提醒：待整改且明天到期或已逾期 */
const reviewList = computed(() =>
  pendingRectifications.value
    .filter((r) => r.status === '待整改')
    .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
)

/** 本月优秀率 */
const monthExcellentRate = computed(() => {
  if (!monthRecords.value.length) return null
  const excellent = monthRecords.value.filter((r) => r.result === '优秀').length
  return Math.round((excellent / monthRecords.value.length) * 100)
})

const monthExcellentCount = computed(
  () => monthRecords.value.filter((r) => r.result === '优秀').length
)

function deadlineText(r) {
  const days = daysUntilDeadline(r.deadline)
  if (days < 0) return `已逾期 ${-days} 天`
  if (days === 0) return '今天到期'
  return `还有 ${days} 天到期`
}

onMounted(async () => {
  await base.load()
  const monthStart = dayjs().startOf('month').format('YYYY-MM-DD')
  const [t, p, m] = await Promise.all([
    listInspections({ from: today, to: today, scopeBuildings: auth.scopeBuildings, pageSize: 500 }),
    listInspections({
      status: '待整改',
      scopeBuildings: auth.scopeBuildings,
      pageSize: 200,
      all: true
    }),
    listInspections({ from: monthStart, to: today, scopeBuildings: auth.scopeBuildings, pageSize: 1000 })
  ])
  todayRecords.value = t.data
  pendingRectifications.value = p.data
  monthRecords.value = m.data
  loading.value = false
})
</script>

<template>
  <div class="page" v-loading="loading">
    <div class="head">
      <div>
        <h2>今日概览</h2>
        <p class="muted">
          {{ dayjs().format('YYYY年M月D日 dddd') }} ·
          {{ auth.isAdmin ? '全校' : `${auth.building} 楼栋` }}
          <el-tag v-if="!todayWorkday" type="info" size="small" style="margin-left: 8px">
            今日为非检查日
          </el-tag>
        </p>
      </div>
      <el-button type="primary" @click="router.push({ name: 'checkin' })">
        <el-icon style="margin-right: 4px"><CameraFilled /></el-icon>去登记
      </el-button>
    </div>

    <!-- 今日进度 -->
    <div class="card">
      <div class="flex-between">
        <h3 class="card-title">今日检查进度</h3>
        <span class="muted">{{ checkedCount }} / {{ totalCount }} 间</span>
      </div>
      <el-progress
        :percentage="progress"
        :stroke-width="14"
        :color="progress === 100 ? '#16a34a' : '#16a34a'"
        :format="() => (progress === 100 ? '全部完成 🎉' : `${progress}%`)"
      />
      <div class="unchecked" v-if="uncheckedClassrooms.length && todayWorkday">
        <div class="muted" style="margin-bottom: 6px">还未检查的教室：</div>
        <el-tag
          v-for="c in uncheckedClassrooms.slice(0, 16)"
          :key="c.id"
          type="info"
          effect="plain"
          style="margin: 0 6px 6px 0"
        >
          {{ c.name }}
        </el-tag>
        <span v-if="uncheckedClassrooms.length > 16" class="muted">等 {{ uncheckedClassrooms.length }} 间…</span>
      </div>
    </div>

    <!-- 各楼栋完成情况 -->
    <div class="card">
      <h3 class="card-title">各楼栋完成情况</h3>
      <div class="building-list">
        <div v-for="b in buildingProgress" :key="b.name" class="building-row">
          <div class="building-name">
            {{ b.name }}
            <span class="muted">{{ b.done }}/{{ b.total }}</span>
          </div>
          <el-progress
            :percentage="b.pct"
            :stroke-width="10"
            :show-text="false"
            color="#16a34a"
            style="flex: 1"
          />
        </div>
        <div v-if="!buildingProgress.length" class="empty-tip">
          还没有维护教室信息，请管理员在「设置」中添加
        </div>
      </div>
    </div>

    <!-- 待复查提醒 -->
    <div class="card">
      <div class="flex-between">
        <h3 class="card-title">
          <el-icon color="#b45309"><WarningFilled /></el-icon>整改复查提醒
        </h3>
        <el-button text type="primary" @click="router.push({ name: 'todo' })">全部台账 →</el-button>
      </div>
      <div v-if="!reviewList.length" class="empty-tip">暂无待复查的教室 👍</div>
      <div v-for="r in reviewList.slice(0, 6)" :key="r.id" class="review-row" @click="router.push({ name: 'todo' })">
        <div class="review-main">
          <div class="review-title">
            <ResultTag :result="r.result" />
            <span class="room-name">{{ r.classrooms?.name }}</span>
            <span class="deadline" :class="{ overdue: daysUntilDeadline(r.deadline) < 0 }">
              {{ deadlineText(r) }}
            </span>
          </div>
          <div class="muted">{{ r.note }}</div>
        </div>
        <el-button size="small" type="warning" plain @click.stop="router.push({ name: 'todo' })">
          复查
        </el-button>
      </div>
    </div>

    <!-- 本月优秀率 -->
    <div class="card">
      <h3 class="card-title">本月优秀率</h3>
      <div v-if="monthExcellentRate !== null" class="month-rate">
        <div class="rate-num">{{ monthExcellentRate }}<span>%</span></div>
        <div class="muted">
          本月共检查 {{ monthRecords.length }} 次，优秀 {{ monthExcellentCount }} 次
          <el-button text type="primary" size="small" @click="router.push({ name: 'stats' })">
            查看统计 →
          </el-button>
        </div>
      </div>
      <div v-else class="empty-tip">本月还没有检查记录</div>
    </div>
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
  margin: 0 0 4px;
  font-size: 20px;
}
.head p {
  margin: 0;
}

.unchecked {
  margin-top: 12px;
}

.building-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.building-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.building-name {
  width: 110px;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}

.review-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
}
.review-row:last-child {
  border-bottom: none;
}
.review-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.room-name {
  font-weight: 600;
}
.deadline {
  font-size: 12px;
  color: #b45309;
}
.deadline.overdue {
  color: var(--failed);
  font-weight: 600;
}

.month-rate {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}
.rate-num {
  font-size: 40px;
  font-weight: 700;
  color: var(--excellent);
}
.rate-num span {
  font-size: 18px;
}

@media (max-width: 768px) {
  .head h2 {
    font-size: 18px;
  }
}
</style>
