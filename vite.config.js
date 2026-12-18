import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base 用相对路径，GitHub Pages 发布在任何仓库路径下都能正常加载
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    host: true,
    port: 5173
  },
  build: {
    chunkSizeWarningLimit: 1500
  }
})
