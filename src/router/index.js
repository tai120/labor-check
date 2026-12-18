import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

// hash 路由：GitHub Pages 刷新页面不会 404，也无需配置 404 页
const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/Login.vue'),
    meta: { public: true, hideNav: true }
  },
  {
    path: '/',
    component: () => import('../components/LayoutShell.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('../views/Dashboard.vue'),
        meta: { title: '概览', icon: 'HomeFilled' }
      },
      {
        path: 'checkin',
        name: 'checkin',
        component: () => import('../views/CheckIn.vue'),
        meta: { title: '登记', icon: 'CameraFilled' }
      },
      {
        path: 'records',
        name: 'records',
        component: () => import('../views/Records.vue'),
        meta: { title: '记录', icon: 'Document' }
      },
      {
        path: 'todo',
        name: 'todo',
        component: () => import('../views/Todo.vue'),
        meta: { title: '整改', icon: 'WarningFilled' }
      },
      {
        path: 'stats',
        name: 'stats',
        component: () => import('../views/Stats.vue'),
        meta: { title: '统计', icon: 'TrendCharts' }
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('../views/Settings.vue'),
        meta: { title: '设置', icon: 'Setting', requiresAdmin: true }
      }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.ready) await auth.init()

  if (to.meta.public) {
    return auth.user ? { name: 'dashboard' } : true
  }
  if (!auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: 'dashboard' }
  }
  return true
})

export default router
