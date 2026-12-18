<script setup>
import { reactive, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import PhotoUploader from './PhotoUploader.vue'
import { DEDUCT_ITEMS, isWorkday } from '../utils/format'
import { useAuthStore } from '../stores/auth'
import { useBaseStore } from '../stores/base'

const props = defineProps({
  /** 编辑或恢复草稿时传入已有内容；新增为 null */
  initial: { type: Object, default: null },
  /** 可选教室列表（已按楼栋权限过滤） */
  classrooms: { type: Array, default: () => [] },
  /** 提交按钮文字 */
  submitText: { type: String, default: '提交检查记录' },
  /** 提交成功后由父组件递增，触发表单清空并选中下一间未检查教室 */
  resetSignal: { type: Number, default: 0 },
  /** 下一间未检查的教室 id（配合 resetSignal 使用） */
  nextClassroomId: { type: String, default: null }
})

const emit = defineEmits(['submit', 'cancel', 'date-change', 'change'])

const auth = useAuthStore()
const base = useBaseStore()

const form = reactive({
  date: dayjs().format('YYYY-MM-DD'),
  classroom_id: '',
  photos: [],
  result: '',
  items: [],
  note: '',
  deadline: dayjs().add(3, 'day').format('YYYY-MM-DD')
})

// 回填已有内容（编辑记录 / 恢复草稿）
if (props.initial) {
  form.date = props.initial.date || form.date
  form.classroom_id = props.initial.classroom_id || ''
  form.photos = [...(props.initial.photos || [])]
  form.result = props.initial.result || ''
  form.items = [...(props.initial.items || [])]
  form.note = props.initial.note || ''
  form.deadline = props.initial.deadline || form.deadline
}

/** 选中的教室对象 */
const selectedClassroom = computed(() =>
  props.classrooms.find((c) => c.id === form.classroom_id)
)

/** 判不合格时问题描述和整改期限必填 */
const needRectification = computed(() => form.result === '不合格')

/** 检查日期是否属于补登（非当天） */
const isBackfill = computed(() => form.date !== dayjs().format('YYYY-MM-DD'))

/** 教室按楼栋分组（Element Plus 下拉分组） */
const groupedClassrooms = computed(() => {
  const map = new Map()
  for (const c of props.classrooms) {
    if (!map.has(c.building)) map.set(c.building, [])
    map.get(c.building).push(c)
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'))
})

// 判不合格时自动带出默认期限
watch(
  () => form.result,
  (val) => {
    if (val === '不合格' && !form.deadline) {
      form.deadline = dayjs(form.date).add(3, 'day').format('YYYY-MM-DD')
    }
  }
)

// 日期变化通知父组件（父组件要重载当天已检查列表）
watch(
  () => form.date,
  (d) => emit('date-change', d)
)

// 内容变化通知父组件（用于草稿缓存）
watch(
  form,
  () => {
    emit('change', {
      date: form.date,
      classroom_id: form.classroom_id,
      photos: [...form.photos],
      result: form.result,
      items: [...form.items],
      note: form.note,
      deadline: form.deadline
    })
  },
  { deep: true }
)

// 首次加载时自动选中第一间未检查教室（已有回填内容时不打扰）
watch(
  () => props.nextClassroomId,
  (id) => {
    if (id && !form.classroom_id) form.classroom_id = id
  }
)

// 提交成功后重置表单并跳到下一间未检查教室（保留日期，便于连续补登）
watch(
  () => props.resetSignal,
  () => {
    if (!props.resetSignal) return
    form.classroom_id = props.nextClassroomId || ''
    form.photos = []
    form.result = ''
    form.items = []
    form.note = ''
    form.deadline = dayjs(form.date).add(3, 'day').format('YYYY-MM-DD')
  }
)

/** 禁用未来日期（补登只能选过去） */
function disabledDate(date) {
  return dayjs(date).isAfter(dayjs(), 'day')
}

function validate() {
  if (!form.date) return '请选择检查日期'
  if (!isWorkday(form.date, base.holidayDates)) {
    return '所选日期是周末或非检查日，请确认是否真的要补登'
  }
  if (!form.classroom_id) return '请选择教室'
  if (!form.photos.length) return '请至少拍摄一张现场照片'
  if (form.photos.length > 3) return '照片最多三张'
  if (!form.result) return '请选择检查结果'
  if (needRectification.value && !form.note.trim()) return '判为不合格时，问题描述必填'
  if (needRectification.value && !form.deadline) return '判为不合格时，整改期限必填'
  return ''
}

function submit() {
  const err = validate()
  if (err) {
    ElMessage.warning(err)
    return
  }
  emit('submit', {
    classroom_id: form.classroom_id,
    date: form.date,
    result: form.result,
    photos: [...form.photos],
    items: [...form.items],
    note: form.note.trim() || null,
    deadline: needRectification.value ? form.deadline : null,
    // 不合格自动进入待整改，其余无需整改
    status: needRectification.value ? '待整改' : null,
    inspector_id: auth.user?.id
  })
}
</script>

<template>
  <div class="inspection-form">
    <!-- 检查日期 -->
    <div class="field">
      <label>检查日期 <span class="req">*</span></label>
      <div class="date-row">
        <el-date-picker
          v-model="form.date"
          type="date"
          value-format="YYYY-MM-DD"
          format="YYYY年M月D日"
          placeholder="选择日期"
          :disabled-date="disabledDate"
          style="flex: 1"
        />
        <el-tag v-if="isBackfill" type="warning" effect="light">补登</el-tag>
      </div>
    </div>

    <!-- 教室 -->
    <div class="field">
      <label>教室 <span class="req">*</span></label>
      <el-select
        v-model="form.classroom_id"
        placeholder="选择教室"
        filterable
        style="width: 100%"
      >
        <el-option-group
          v-for="[building, list] in groupedClassrooms"
          :key="building"
          :label="building"
        >
          <el-option
            v-for="c in list"
            :key="c.id"
            :value="c.id"
            :label="`${c.name}（${c.code}）`"
          />
        </el-option-group>
      </el-select>
    </div>

    <!-- 负责班级 / 负责老师（自动带出，只读） -->
    <div class="info-row" v-if="selectedClassroom">
      <div class="info-item">
        <span class="info-label">负责班级</span>
        <span class="info-value">{{ selectedClassroom.classes?.name || '未设置' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">负责老师</span>
        <span class="info-value">{{ selectedClassroom.teachers?.name || '未设置' }}</span>
      </div>
    </div>

    <!-- 现场照片 -->
    <div class="field">
      <label>现场照片 <span class="req">*</span><span class="hint">1-3 张，自动压缩后上传</span></label>
      <PhotoUploader v-model="form.photos" :max="3" />
    </div>

    <!-- 检查结果 -->
    <div class="field">
      <label>检查结果 <span class="req">*</span></label>
      <div class="result-picker">
        <button
          type="button"
          class="result-btn"
          :class="{ 'active excellent': form.result === '优秀' }"
          @click="form.result = '优秀'"
        >
          优秀
        </button>
        <button
          type="button"
          class="result-btn"
          :class="{ 'active qualified': form.result === '合格' }"
          @click="form.result = '合格'"
        >
          合格
        </button>
        <button
          type="button"
          class="result-btn"
          :class="{ 'active failed': form.result === '不合格' }"
          @click="form.result = '不合格'"
        >
          不合格
        </button>
      </div>
    </div>

    <!-- 扣分项 -->
    <div class="field">
      <label>扣分项</label>
      <el-checkbox-group v-model="form.items">
        <el-checkbox v-for="item in DEDUCT_ITEMS" :key="item" :value="item" :label="item" />
      </el-checkbox-group>
    </div>

    <!-- 不合格时的必填项 -->
    <template v-if="needRectification">
      <div class="field">
        <label>问题描述 <span class="req">*</span></label>
        <el-input
          v-model="form.note"
          type="textarea"
          :rows="2"
          maxlength="200"
          show-word-limit
          placeholder="一句话写清具体情况，如：地面有纸屑、垃圾桶未倒"
        />
      </div>
      <div class="field">
        <label>整改期限 <span class="req">*</span></label>
        <el-date-picker
          v-model="form.deadline"
          type="date"
          value-format="YYYY-MM-DD"
          format="YYYY年M月D日"
          placeholder="默认三天后"
          style="width: 100%"
        />
      </div>
    </template>

    <!-- 检查人 -->
    <div class="info-row">
      <div class="info-item">
        <span class="info-label">检查人</span>
        <span class="info-value">{{ auth.displayName }}</span>
      </div>
    </div>

    <div class="form-actions">
      <el-button type="primary" size="large" style="flex: 2" @click="submit">
        {{ submitText }}
      </el-button>
      <el-button size="large" style="flex: 1" @click="emit('cancel')">取消</el-button>
    </div>
  </div>
</template>

<style scoped>
.inspection-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field label {
  display: block;
  font-weight: 600;
  margin-bottom: 8px;
  font-size: 14px;
}
.req {
  color: var(--failed);
}
.hint {
  font-weight: 400;
  color: var(--text-2);
  font-size: 12px;
  margin-left: 8px;
}

.date-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.info-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.info-item {
  flex: 1;
  min-width: 140px;
  background: #f6f8f6;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.info-label {
  font-size: 12px;
  color: var(--text-2);
}
.info-value {
  font-weight: 600;
}

.result-picker {
  display: flex;
  gap: 10px;
}
.result-btn {
  flex: 1;
  padding: 14px 0;
  border: 1.5px solid var(--border);
  border-radius: 10px;
  background: #fff;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-2);
  cursor: pointer;
  font-family: inherit;
}
.result-btn.active.excellent {
  border-color: var(--excellent);
  background: #e7f6ec;
  color: var(--excellent);
}
.result-btn.active.qualified {
  border-color: var(--qualified);
  background: #e8f1fb;
  color: var(--qualified);
}
.result-btn.active.failed {
  border-color: var(--failed);
  background: #fdeaea;
  color: var(--failed);
}

.form-actions {
  display: flex;
  gap: 10px;
  position: sticky;
  bottom: 0;
  background: #fff;
  padding-top: 8px;
}
</style>
