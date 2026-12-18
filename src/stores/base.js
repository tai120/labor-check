import { defineStore } from 'pinia'
import { listClassrooms } from '../api/classrooms'
import { listClasses } from '../api/classes'
import { listTeachers } from '../api/teachers'
import { listHolidays } from '../api/holidays'
import { useAuthStore } from './auth'

/**
 * 基础数据（教室/班级/老师/非检查日），全局共享一份缓存
 */
export const useBaseStore = defineStore('base', {
  state: () => ({
    classrooms: [],
    classes: [],
    teachers: [],
    holidays: [],
    loaded: false
  }),

  getters: {
    /** 当前账号权限范围内的教室 */
    scopeClassrooms: (s) => {
      const auth = useAuthStore()
      if (!auth.profile) return []
      if (auth.isAdmin) return s.classrooms
      return s.classrooms.filter((c) => c.building === auth.profile.building)
    },

    buildings() {
      const set = new Set(this.classrooms.map((c) => c.building))
      return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh-CN'))
    },

    /** 当前账号可看的楼栋（检查员只有自己的） */
    scopeBuildingsList() {
      const auth = useAuthStore()
      if (auth.isAdmin) return this.buildings
      return auth.profile?.building ? [auth.profile.building] : []
    },

    classById: (s) => (id) => s.classes.find((c) => c.id === id),
    teacherById: (s) => (id) => s.teachers.find((t) => t.id === id),
    classroomById: (s) => (id) => s.classrooms.find((c) => c.id === id),
    holidayDates: (s) => new Set(s.holidays.map((h) => h.date))
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const [classrooms, classes, teachers, holidays] = await Promise.all([
        listClassrooms(),
        listClasses(),
        listTeachers(),
        listHolidays()
      ])
      this.classrooms = classrooms
      this.classes = classes
      this.teachers = teachers
      this.holidays = holidays
      this.loaded = true
    },

    async reload() {
      this.loaded = false
      await this.load(true)
    }
  }
})
