<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const navItems = [
  { name: 'dashboard', title: '概览', icon: 'HomeFilled' },
  { name: 'checkin', title: '登记', icon: 'CameraFilled' },
  { name: 'records', title: '记录', icon: 'Document' },
  { name: 'todo', title: '整改', icon: 'WarningFilled' },
  { name: 'stats', title: '统计', icon: 'TrendCharts' },
  { name: 'settings', title: '设置', icon: 'Setting', adminOnly: true }
].filter((i) => !i.adminOnly || auth.isAdmin)

const active = computed(() => route.name)

function go(name) {
  router.push({ name })
}

async function logout() {
  await auth.signOut()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="shell">
    <!-- 桌面端：左侧导航 -->
    <aside class="sidebar">
      <div class="logo">
        <span class="logo-icon">🧹</span>
        <div>
          <div class="logo-name">卫生检查登记</div>
          <div class="logo-sub">校园卫生 · 每日检查</div>
        </div>
      </div>
      <nav>
        <button
          v-for="item in navItems"
          :key="item.name"
          class="nav-item"
          :class="{ active: active === item.name }"
          @click="go(item.name)"
        >
          <el-icon><component :is="item.icon" /></el-icon>
          <span>{{ item.title }}</span>
        </button>
      </nav>
      <div class="sidebar-footer">
        <div class="user-box">
          <div class="user-name">
            {{ auth.displayName }}
            <el-tag v-if="auth.isAdmin" size="small" type="success">管理员</el-tag>
            <el-tag v-else size="small" type="info">检查员</el-tag>
          </div>
          <div class="muted" v-if="auth.building">{{ auth.building }} 楼栋</div>
        </div>
        <el-button text size="small" @click="logout">退出登录</el-button>
      </div>
    </aside>

    <!-- 主体内容 -->
    <main class="main">
      <router-view />
    </main>

    <!-- 手机端：底部导航 -->
    <nav class="tabbar">
      <button
        v-for="item in navItems"
        :key="item.name"
        class="tab-item"
        :class="{ active: active === item.name }"
        @click="go(item.name)"
      >
        <el-icon :size="20"><component :is="item.icon" /></el-icon>
        <span>{{ item.title }}</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 210px;
  flex-shrink: 0;
  background: #fff;
  border-right: 1px solid var(--border);
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 16px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 12px;
}
.logo-icon {
  font-size: 26px;
}
.logo-name {
  font-weight: 700;
  font-size: 16px;
}
.logo-sub {
  font-size: 12px;
  color: var(--text-2);
}

nav {
  flex: 1;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  margin-bottom: 4px;
  border: none;
  background: none;
  border-radius: 8px;
  font-size: 14px;
  color: #374151;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
}
.nav-item:hover {
  background: #f0f7f1;
}
.nav-item.active {
  background: var(--brand);
  color: #fff;
  font-weight: 600;
}

.sidebar-footer {
  border-top: 1px solid var(--border);
  padding: 12px 8px 0;
}
.user-box {
  margin-bottom: 6px;
}
.user-name {
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}

.main {
  flex: 1;
  min-width: 0;
}

.tabbar {
  display: none;
}

/* 手机竖屏：底部标签栏 */
@media (max-width: 768px) {
  .sidebar {
    display: none;
  }
  .main {
    padding-bottom: 66px;
  }
  .tabbar {
    display: flex;
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    background: #fff;
    border-top: 1px solid var(--border);
    padding-bottom: env(safe-area-inset-bottom);
    z-index: 100;
  }
  .tab-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 8px 0 6px;
    border: none;
    background: none;
    color: #6b7280;
    font-size: 11px;
    cursor: pointer;
    font-family: inherit;
  }
  .tab-item.active {
    color: var(--brand);
    font-weight: 600;
  }
}
</style>
