<script setup>
import { computed } from 'vue'
import { rectificationStatus, STATUS_META } from '../utils/format'

const props = defineProps({
  status: { type: String, default: '' },
  deadline: { type: String, default: '' },
  result: { type: String, default: '' }
})

const text = computed(() => {
  // 优秀/合格没有整改概念，不显示状态
  if (props.result !== '不合格') return ''
  return rectificationStatus(props.status, props.deadline)
})

const meta = computed(() => STATUS_META[text.value] || null)
</script>

<template>
  <span v-if="meta" class="status-tag" :style="{ color: meta.color, background: meta.bg }">
    {{ text }}
  </span>
</template>

<style scoped>
.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
}
</style>
