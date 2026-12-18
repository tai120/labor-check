<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { useAuthStore } from '../stores/auth'
import { useBaseStore } from '../stores/base'
import { createInspection, listInspections } from '../api/inspections'
import { handleError } from '../api/supabase'
import InspectionForm from '../components/InspectionForm.vue'
import { isWorkday } from '../utils/format'

const auth = useAuthStore()
const base = useBaseStore()

const loading = ref(true)
const submitting = ref(false)
const formReady = ref(false) // 草稿恢复确认完成后才渲染表单

// 当前表单里的检查日期（由表单通知回来）
const currentDate = ref(dayjs().format('YYYY-MM-DD'))
// 该日期已检查的教室 id
const doneIds = ref(new Set())
// 提交成功后递增，触发表单清空并跳到下一间未检查教室
const resetSignal = ref(0)
// 恢复出来的草稿
const restoredDraft = ref(null)

const today = dayjs().format('YYYY-MM-DD')
const isBackfill = computed(() => currentDate.value !== today)
const isWorkdayDate = computed(() => isWorkday(currentDate.value, base.holidayDates))

/** 下一间未检查教室 */
const nextUnchecked = computed(
  () => base.scopeClassrooms.find((c) => !doneIds.value.has(c.id))
)

const draftKey = computed(() => `labor-check-draft-${auth.user?.id}`)

async function loadDone(date) {
  const { data } = await listInspections({
    from: date,
    to: date,
    scopeBuildings: auth.scopeBuildings,
    pageSize: 500
  })
  doneIds.value = new Set(data.map((r) => r.classroom_id))
}

/* ===== 草稿缓存：本地只留未提交的草稿，换设备不迁移 ===== */
function saveDraft(snapshot) {
  // 有实际内容才存，避免每次自动选中教室就写草稿
  const hasContent =
    snapshot.photos.length || snapshot.result || snapshot.note || snapshot.items.length
  if (!hasContent) return
  try {
    localStorage.setItem(
      draftKey.value,
      JSON.stringify({ savedAt: Date.now(), payload: snapshot })
    )
  } catch {
    /* 忽略 */
  }
}
function clearDraft() {
  localStorage.removeItem(draftKey.value)
}

let draftTimer = null
function onFormChange(snapshot) {
  clearTimeout(draftTimer)
  draftTimer = setTimeout(() => saveDraft(snapshot), 600)
}

function onDateChange(date) {
  currentDate.value = date
  loadDone(date)
}

async function onSubmit(payload) {
  // 前端先拦一道，数据库唯一约束再兜底
  if (doneIds.value.has(payload.classroom_id)) {
    ElMessage.warning('该教室当天已登记过，同一天只允许一条记录')
    return
  }
  try {
    submitting.value = true
    await createInspection(payload)
    doneIds.value.add(payload.classroom_id)
    clearDraft()
    if (nextUnchecked.value) {
      ElMessage.success('已提交 ✅ 自动进入下一间未检查教室')
    } else {
      ElMessage.success('已提交 ✅ 该日所有教室都检查完了！')
    }
    resetSignal.value++
  } catch (err) {
    ElMessage.error(handleError(err).message)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await base.load()
  await loadDone(today)

  // 恢复上次未提交的草稿
  try {
    const raw = localStorage.getItem(draftKey.value)
    if (raw) {
      const draft = JSON.parse(raw)
      const stale = Date.now() - (draft.savedAt || 0) > 24 * 3600 * 1000
      if (stale) {
        clearDraft()
      } else {
        const { value } = await ElMessageBox.confirm(
          '发现上次未提交的检查草稿，是否恢复？',
          '恢复草稿',
          { confirmButtonText: '恢复', cancelButtonText: '放弃', type: 'info' }
        ).catch(() => ({ value: 'cancel' }))
        if (value === 'confirm') {
          restoredDraft.value = draft.payload
          currentDate.value = draft.payload.date || today
          await loadDone(currentDate.value)
        } else {
          clearDraft()
        }
      }
    }
  } catch {
    clearDraft()
  }

  formReady.value = true
  loading.value = false
})
</script>

<template>
  <div class="page">
    <div class="head">
      <h2>卫生检查登记</h2>
      <p class="muted">
        {{ auth.isAdmin ? '全校' : `${auth.building} 楼栋` }} ·
        {{ currentDate }} 已检查 {{ doneIds.size }} / {{ base.scopeClassrooms.length }} 间
        <el-tag v-if="isBackfill" type="warning" size="small" style="margin-left: 6px">补登</el-tag>
        <el-tag
          v-else-if="!isWorkdayDate"
          type="info"
          size="small"
          style="margin-left: 6px"
        >今日为非检查日，可补登</el-tag>
      </p>
    </div>

    <div class="card" v-loading="loading">
      <InspectionForm
        v-if="formReady"
        :initial="restoredDraft"
        :classrooms="base.scopeClassrooms"
        :next-classroom-id="nextUnchecked?.id || null"
        :reset-signal="resetSignal"
        :submit-text="submitting ? '提交中…' : '提交检查记录'"
        @submit="onSubmit"
        @date-change="onDateChange"
        @change="onFormChange"
      />
    </div>

    <div class="muted" style="text-align: center">
      💡 手机登记时点「拍照 / 相册」可直接调起相机；提交后自动跳转到下一间未检查教室
    </div>
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 12px;
}
.head h2 {
  margin: 0 0 4px;
  font-size: 20px;
}
.head p {
  margin: 0;
}
</style>
