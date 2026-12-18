<script setup>
import { computed } from 'vue'
import { RESULT_META } from '../utils/format'

const props = defineProps({
  result: { type: String, default: '' }
})

const meta = computed(() => RESULT_META[props.result] || { color: '#6b7280', bg: '#f3f4f6' })
</script>

<template>
  <span class="result-tag" :style="{ color: meta.color, background: meta.bg }">
    {{ result || '—' }}
  </span>
</template>

<style scoped>
.result-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
}
</style>
