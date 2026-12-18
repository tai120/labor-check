<script setup>
import { isConfigured } from './api/supabase'
</script>

<template>
  <!-- 未配置 Supabase 时显示引导页，而不是一堆报错 -->
  <div v-if="!isConfigured" class="setup-guide">
    <div class="setup-card">
      <h1>🧹 卫生检查登记系统</h1>
      <p>项目还没连接数据库，请先完成 Supabase 配置：</p>
      <ol>
        <li>在 <b>supabase.com</b> 免费创建一个项目；</li>
        <li>打开 SQL Editor，把仓库里的 <b>database.sql</b> 整段执行一次；</li>
        <li>在 Project Settings → API 复制 URL 和 anon key；</li>
        <li>复制 <b>.env.example</b> 为 <b>.env</b>，填入上面两个值，重启 <code>npm run dev</code>。</li>
      </ol>
      <p class="dim">发布到 GitHub Pages 时，把这两个值配置为仓库 Secrets：<br /><code>VITE_SUPABASE_URL</code>、<code>VITE_SUPABASE_ANON_KEY</code></p>
      <p class="dim">详细步骤见 README.md</p>
    </div>
  </div>
  <router-view v-else />
</template>

<style scoped>
.setup-guide {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f7f5;
  padding: 16px;
}
.setup-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 28px;
  max-width: 560px;
  line-height: 1.9;
}
.setup-card h1 {
  font-size: 20px;
  margin: 0 0 12px;
  color: #111827;
}
.setup-card p {
  color: #374151;
}
.dim {
  color: #6b7280;
  font-size: 13px;
}
</style>
