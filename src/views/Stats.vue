<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { useAuthStore } from '../stores/auth'
import { listInspections } from '../api/inspections'
import { handleError } from '../api/supabase'
import { exportInspections } from '../utils/export'

const auth = useAuthStore()

const month = ref(dayjs().format('YYYY-MM'))
const loading = ref(false)
const monthRecords = ref([])
const trendRecords = ref([]) // 近 6 个月记录（含所选月）

/* ===== 图表实例 ===== */
const donutEl = ref(null)
const trendEl = ref(null)
const roomBarEl = ref(null)
const classBarEl = ref(null)
let donutChart = null
let trendChart = null
let roomBarChart = null
let classBarChart = null

// 图表配色：与全站三档固定色一致（已通过对比度/色觉校验）
const C = {
  excellent: '#16a34a',
  qualified: '#2b6cb0',
  failed: '#dc2626'
}

/* ===== 数据计算 ===== */
const summary = computed(() => {
  const total = monthRecords.value.length
  const excellent = monthRecords.value.filter((r) => r.result === '优秀').length
  const qualified = monthRecords.value.filter((r) => r.result === '合格').length
  const failed = monthRecords.value.filter((r) => r.result === '不合格').length
  const pending = monthRecords.value.filter((r) => r.status === '待整改').length
  return {
    total,
    excellent,
    qualified,
    failed,
    pending,
    excellentRate: total ? Math.round((excellent / total) * 100) : null
  }
})

/** 近 6 个月优秀率趋势（无数据月份置空，不连虚构的点） */
const trendData = computed(() => {
  const months = []
  for (let i = 5; i >= 0; i--) months.push(dayjs(month.value).subtract(i, 'month'))
  const byMonth = new Map()
  for (const r of trendRecords.value) {
    const key = String(r.date).slice(0, 7)
    if (!byMonth.has(key)) byMonth.set(key, { total: 0, excellent: 0 })
    const v = byMonth.get(key)
    v.total++
    if (r.result === '优秀') v.excellent++
  }
  return months.map((m) => {
    const key = m.format('YYYY-MM')
    const v = byMonth.get(key)
    return {
      label: m.format('M月'),
      rate: v && v.total ? Math.round((v.excellent / v.total) * 100) : null
    }
  })
})

/** 问题最多的教室 Top5（按不合格记录数） */
const problemRooms = computed(() => {
  const count = new Map()
  for (const r of monthRecords.value) {
    if (r.result !== '不合格') continue
    const name = r.classrooms?.name || '未知教室'
    count.set(name, (count.get(name) || 0) + 1)
  }
  return [...count.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
})

/** 班级优秀率排行（本月） */
const classRanking = computed(() => {
  const byClass = new Map()
  for (const r of monthRecords.value) {
    const name = r.classrooms?.classes?.name || '未分配班级'
    if (!byClass.has(name)) byClass.set(name, { total: 0, excellent: 0 })
    const v = byClass.get(name)
    v.total++
    if (r.result === '优秀') v.excellent++
  }
  return [...byClass.entries()]
    .map(([name, v]) => ({
      name,
      total: v.total,
      rate: v.total ? Math.round((v.excellent / v.total) * 100) : 0
    }))
    .sort((a, b) => b.rate - a.rate || b.total - a.total)
})

/* ===== 渲染图表 ===== */
function renderDonut() {
  if (!donutEl.value) return
  if (!donutChart) donutChart = echarts.init(donutEl.value)
  const s = summary.value
  donutChart.setOption(
    {
      tooltip: { trigger: 'item', formatter: '{b}：{c} 次（{d}%）' },
      legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { color: '#666666' } },
      series: [
        {
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#ffffff', borderWidth: 2, borderRadius: 4 },
          label: { formatter: '{b} {d}%', color: '#666666', fontSize: 12 },
          labelLine: { length: 8, length2: 6, lineStyle: { color: '#c2c2c2' } },
          data: [
            { name: '优秀', value: s.excellent, itemStyle: { color: C.excellent } },
            { name: '合格', value: s.qualified, itemStyle: { color: C.qualified } },
            { name: '不合格', value: s.failed, itemStyle: { color: C.failed } }
          ].filter((d) => d.value > 0)
        }
      ],
      graphic: [
        {
          type: 'text',
          left: 'center',
          top: '38%',
          style: {
            text: s.total ? `${s.total} 次` : '暂无数据',
            textAlign: 'center',
            fill: '#191919',
            fontSize: 18,
            fontWeight: 700
          }
        }
      ]
    },
    true
  )
}

function renderTrend() {
  if (!trendEl.value) return
  if (!trendChart) trendChart = echarts.init(trendEl.value)
  const data = trendData.value
  trendChart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', crossStyle: { color: '#c2c2c2' } },
        valueFormatter: (v) => (v == null ? '无记录' : `${v}%`)
      },
      grid: { left: 44, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.label),
        axisLine: { lineStyle: { color: '#c2c2c2' } },
        axisTick: { show: false },
        axisLabel: { color: '#666666' }
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: { color: '#666666', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#e7e7e7' } }
      },
      series: [
        {
          type: 'line',
          data: data.map((d) => d.rate),
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: { width: 2, color: C.excellent },
          itemStyle: { color: C.excellent, borderColor: '#ffffff', borderWidth: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(22,163,74,0.14)' },
              { offset: 1, color: 'rgba(22,163,74,0)' }
            ])
          },
          connectNulls: false
        }
      ]
    },
    true
  )
}

function renderRoomBar() {
  if (!roomBarEl.value) return
  if (!roomBarChart) roomBarChart = echarts.init(roomBarEl.value)
  const data = problemRooms.value
  roomBarChart.setOption(
    {
      tooltip: { trigger: 'item', formatter: '{b}<br/>不合格：{c} 次' },
      grid: { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#666666' },
        splitLine: { lineStyle: { color: '#e7e7e7' } }
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: data.map((d) => d.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#191919', width: 96, overflow: 'truncate' }
      },
      series: [
        {
          type: 'bar',
          data: data.map((d) => d.value),
          barWidth: 14,
          itemStyle: { color: C.failed, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#666666', formatter: '{c} 次' }
        }
      ]
    },
    true
  )
}

function renderClassBar() {
  if (!classBarEl.value) return
  if (!classBarChart) classBarChart = echarts.init(classBarEl.value)
  const data = classRanking.value.slice(0, 6)
  classBarChart.setOption(
    {
      tooltip: {
        trigger: 'item',
        formatter: (p) => `${p.name}<br/>优秀率：${p.value}%（检查 ${p.data.total} 次）`
      },
      grid: { left: 8, right: 46, top: 8, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: '#666666', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#e7e7e7' } }
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: data.map((d) => d.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#191919', width: 96, overflow: 'truncate' }
      },
      series: [
        {
          type: 'bar',
          data: data.map((d) => ({ value: d.rate, total: d.total })),
          barWidth: 14,
          itemStyle: { color: C.excellent, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#666666', formatter: '{c}%' }
        }
      ]
    },
    true
  )
}

function renderAll() {
  renderDonut()
  renderTrend()
  renderRoomBar()
  renderClassBar()
}

/* ===== 数据加载 ===== */
async function load() {
  loading.value = true
  try {
    const monthStart = `${month.value}-01`
    const monthEnd = dayjs(monthStart).endOf('month').format('YYYY-MM-DD')
    const trendStart = dayjs(monthStart).subtract(5, 'month').format('YYYY-MM-DD')

    const [m, t] = await Promise.all([
      listInspections({
        from: monthStart,
        to: monthEnd,
        scopeBuildings: auth.scopeBuildings,
        all: true
      }),
      listInspections({
        from: trendStart,
        to: monthEnd,
        scopeBuildings: auth.scopeBuildings,
        all: true
      })
    ])
    monthRecords.value = m.data
    trendRecords.value = t.data
    renderAll()
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    loading.value = false
  }
}

/* ===== 导出 ===== */
const exporting = ref(false)
async function onExport() {
  exporting.value = true
  try {
    if (!monthRecords.value.length) {
      ElMessage.warning(`${month.value} 没有可导出的记录`)
      return
    }
    exportInspections(monthRecords.value, `${month.value} 卫生检查统计`)
    ElMessage.success(`已导出 ${monthRecords.value.length} 条记录`)
  } finally {
    exporting.value = false
  }
}

function onMonthChange() {
  load()
}

function onResize() {
  donutChart?.resize()
  trendChart?.resize()
  roomBarChart?.resize()
  classBarChart?.resize()
}

onMounted(() => {
  window.addEventListener('resize', onResize)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  donutChart?.dispose()
  trendChart?.dispose()
  roomBarChart?.dispose()
  classBarChart?.dispose()
})
</script>

<template>
  <div class="page viz-root" v-loading="loading">
    <div class="head">
      <div>
        <h2>数据统计</h2>
        <p class="muted">{{ auth.isAdmin ? '全校范围' : `${auth.building} 楼栋` }}</p>
      </div>
      <div class="head-actions">
        <el-date-picker
          v-model="month"
          type="month"
          value-format="YYYY-MM"
          format="YYYY年M月"
          placeholder="选择月份"
          :clearable="false"
          @change="onMonthChange"
        />
        <el-button type="primary" plain :loading="exporting" @click="onExport">
          <el-icon style="margin-right: 4px"><Download /></el-icon>导出本月
        </el-button>
      </div>
    </div>

    <!-- 指标卡片 -->
    <div class="stat-row">
      <div class="card stat-card">
        <div class="stat-num">{{ summary.total }}</div>
        <div class="stat-label">本月检查次数</div>
      </div>
      <div class="card stat-card">
        <div class="stat-num" style="color: var(--excellent)">
          {{ summary.excellentRate === null ? '—' : summary.excellentRate + '%' }}
        </div>
        <div class="stat-label">优秀率（优秀 {{ summary.excellent }} 次）</div>
      </div>
      <div class="card stat-card">
        <div class="stat-num" style="color: var(--failed)">{{ summary.failed }}</div>
        <div class="stat-label">不合格次数</div>
      </div>
      <div class="card stat-card">
        <div class="stat-num" style="color: #b45309">{{ summary.pending }}</div>
        <div class="stat-label">本月待整改</div>
      </div>
    </div>

    <!-- 占比 + 趋势 -->
    <div class="chart-row">
      <div class="card">
        <h3 class="card-title">三档占比（{{ month }}）</h3>
        <div v-if="summary.total" ref="donutEl" class="chart-box"></div>
        <div v-else class="empty-tip">该月还没有检查记录</div>
      </div>
      <div class="card">
        <h3 class="card-title">优秀率趋势（近 6 个月）</h3>
        <div ref="trendEl" class="chart-box"></div>
      </div>
    </div>

    <!-- 排行榜 -->
    <div class="chart-row">
      <div class="card">
        <h3 class="card-title">问题最多的教室 Top5（不合格次数）</h3>
        <div v-if="problemRooms.length" ref="roomBarEl" class="chart-box"></div>
        <div v-else class="empty-tip">该月没有不合格记录 🎉</div>
      </div>
      <div class="card">
        <h3 class="card-title">班级优秀率排行</h3>
        <div v-if="classRanking.length" ref="classBarEl" class="chart-box"></div>
        <div v-else class="empty-tip">该月还没有检查记录</div>
      </div>
    </div>

    <!-- 班级排行明细表 -->
    <div class="card" v-if="classRanking.length">
      <h3 class="card-title">班级排行明细</h3>
      <el-table :data="classRanking" size="small" stripe>
        <el-table-column type="index" label="排名" width="64" />
        <el-table-column prop="name" label="班级" min-width="120" />
        <el-table-column prop="total" label="检查次数" width="100" />
        <el-table-column label="优秀率" width="110">
          <template #default="{ row }">
            <span :style="{ color: row.rate >= 80 ? 'var(--excellent)' : 'var(--text)', fontWeight: 600 }">
              {{ row.rate }}%
            </span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.viz-root {
  --excellent: #16a34a;
  --qualified: #2b6cb0;
  --failed: #dc2626;
}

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
.head-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}
.stat-card {
  margin-bottom: 0;
  text-align: center;
  padding: 14px 8px;
}
.stat-num {
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.stat-label {
  color: var(--text-2);
  font-size: 12px;
  margin-top: 4px;
}

.chart-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.chart-box {
  height: 260px;
}

@media (max-width: 768px) {
  .stat-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .chart-row {
    grid-template-columns: 1fr;
  }
  .chart-box {
    height: 240px;
  }
}
</style>
