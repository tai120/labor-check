import { defineStore } from 'pinia'
import { supabase, isConfigured } from '../api/supabase'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null, // supabase auth 用户
    profile: null, // profiles 表里的角色信息
    ready: false // 是否已完成登录态初始化
  }),

  getters: {
    isAdmin: (s) => s.profile?.role === 'admin',
    /** 检查员负责的楼栋；管理员为 null 表示全校 */
    building: (s) => (s.profile?.role === 'admin' ? null : s.profile?.building),
    /** 查询数据用的楼栋范围：检查员是 [自己楼栋]，管理员是 null（不限） */
    scopeBuildings: (s) => {
      if (!s.profile) return null
      if (s.profile.role === 'admin') return null
      return s.profile.building ? [s.profile.building] : []
    },
    displayName: (s) => s.profile?.name || s.user?.email?.split('@')[0] || ''
  },

  actions: {
    async init() {
      if (!isConfigured) {
        this.ready = true
        return
      }
      // 监听登录状态变化（刷新页面、令牌过期等）
      supabase.auth.onAuthStateChange((_event, session) => {
        this.user = session?.user ?? null
        if (this.user) this.fetchProfile()
        else this.profile = null
      })
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        this.user = data.session.user
        await this.fetchProfile()
      }
      this.ready = true
    },

    async fetchProfile() {
      if (!this.user) return
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', this.user.id)
        .maybeSingle()
      if (error) console.error('读取账号信息失败:', error)
      this.profile = data
    },

    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      this.user = data.user
      await this.fetchProfile()
    },

    async signUp(email, password, name) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } }
      })
      if (error) throw error
      if (data.session) {
        this.user = data.user
        await this.fetchProfile()
      }
      return data
    },

    async signOut() {
      await supabase.auth.signOut()
      this.user = null
      this.profile = null
    }
  }
})
