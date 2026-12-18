<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { supabase } from '../api/supabase'
import { compressImage } from '../utils/image'
import dayjs from 'dayjs'

const props = defineProps({
  /** 已上传照片的 URL 数组 */
  modelValue: { type: Array, default: () => [] },
  /** 最多几张 */
  max: { type: Number, default: 3 },
  /** 上传失败是否阻止继续 */
  required: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])

const inputRef = ref(null)
const uploading = ref(false)
const viewerVisible = ref(false)
const viewerIndex = ref(0)

function pick() {
  inputRef.value?.click()
}

async function onChange(e) {
  const files = [...e.target.files]
  e.target.value = '' // 允许重复选择同一张
  if (!files.length) return
  const remain = props.max - props.modelValue.length
  if (remain <= 0) {
    ElMessage.warning(`最多上传 ${props.max} 张照片`)
    return
  }

  uploading.value = true
  const urls = []
  try {
    for (const file of files.slice(0, remain)) {
      // 1. 客户端压缩到 300KB 以内
      const compressed = await compressImage(file)
      // 2. 上传到 Supabase Storage
      const folder = dayjs().format('YYYY-MM-DD')
      const path = `${folder}/${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage
        .from('photos')
        .upload(path, compressed, { contentType: 'image/jpeg' })
      if (error) throw error
      const { data: urlData } = supabase.storage.from('photos').getPublicUrl(path)
      urls.push(urlData.publicUrl)
    }
    emit('update:modelValue', [...props.modelValue, ...urls])
  } catch (err) {
    console.error(err)
    ElMessage.error('照片上传失败，请重试')
  } finally {
    uploading.value = false
  }
}

function remove(index) {
  const next = [...props.modelValue]
  next.splice(index, 1)
  emit('update:modelValue', next)
}

function preview(index) {
  viewerIndex.value = index
  viewerVisible.value = true
}
</script>

<template>
  <div class="photo-uploader">
    <div v-for="(url, i) in modelValue" :key="url" class="photo-item">
      <img :src="url" alt="现场照片" @click="preview(i)" />
      <button type="button" class="photo-remove" @click="remove(i)" aria-label="删除照片">×</button>
    </div>

    <button
      v-if="modelValue.length < max"
      type="button"
      class="photo-add"
      :disabled="uploading"
      @click="pick"
    >
      <el-icon v-if="uploading" class="is-loading"><Loading /></el-icon>
      <el-icon v-else :size="24"><CameraFilled /></el-icon>
      <span>{{ uploading ? '上传中…' : '拍照 / 相册' }}</span>
    </button>

    <input
      ref="inputRef"
      type="file"
      accept="image/*"
      capture="environment"
      multiple
      hidden
      @change="onChange"
    />

    <el-image-viewer
      v-if="viewerVisible"
      :url-list="modelValue"
      :initial-index="viewerIndex"
      @close="viewerVisible = false"
    />
  </div>
</template>

<style scoped>
.photo-uploader {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.photo-item {
  position: relative;
  width: 88px;
  height: 88px;
}
.photo-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
  cursor: zoom-in;
  display: block;
}
.photo-remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.photo-add {
  width: 88px;
  height: 88px;
  border: 1.5px dashed #b6c2b8;
  border-radius: 8px;
  background: #fafbfa;
  color: #6b7280;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
}
.photo-add:active {
  background: #f0f7f1;
}
</style>
