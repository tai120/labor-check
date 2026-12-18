/**
 * 照片压缩：上传前压缩到 300KB 以内（JPEG），长边不超过 1600px。
 * 手机拍照动辄 3-5MB，压缩后流量和存储占用都小得多。
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality)
  })
}

export async function compressImage(file, maxKB = 300, maxDim = 1600) {
  const url = URL.createObjectURL(file)
  const img = await loadImage(url)

  let scale = Math.min(1, maxDim / Math.max(img.width, img.height))
  let canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // PNG 透明底转白底
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(url)

  let quality = 0.9
  let blob = await canvasToBlob(canvas, quality)

  // 先降质量，质量到 0.4 还超限就再缩小尺寸
  while (blob.size > maxKB * 1024 && quality > 0.4) {
    quality -= 0.1
    blob = await canvasToBlob(canvas, quality)
  }
  if (blob.size > maxKB * 1024) {
    scale *= 0.6
    canvas.width = Math.round(canvas.width * 0.6)
    canvas.height = Math.round(canvas.height * 0.6)
    const ctx2 = canvas.getContext('2d')
    ctx2.fillStyle = '#fff'
    ctx2.fillRect(0, 0, canvas.width, canvas.height)
    ctx2.drawImage(img, 0, 0, canvas.width, canvas.height)
    blob = await canvasToBlob(canvas, 0.7)
  }

  const base = (file.name || 'photo').replace(/\.[^.]+$/, '')
  return new File([blob], `${base}.jpg`, { type: 'image/jpeg' })
}
