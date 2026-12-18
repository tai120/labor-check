<script setup>
import { ref } from 'vue'
import ClassroomTab from '../components/settings/ClassroomTab.vue'
import ClassTab from '../components/settings/ClassTab.vue'
import TeacherTab from '../components/settings/TeacherTab.vue'
import InspectorTab from '../components/settings/InspectorTab.vue'
import HolidayTab from '../components/settings/HolidayTab.vue'

const activeTab = ref('classrooms')
</script>

<template>
  <div class="page">
    <div class="head">
      <h2>基础信息维护</h2>
      <p class="muted">仅管理员可见。维护好这里，登记页就能只做「选」，不用重复打字。</p>
    </div>

    <div class="card">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="教室" name="classrooms">
          <ClassroomTab />
        </el-tab-pane>
        <el-tab-pane label="班级" name="classes">
          <ClassTab />
        </el-tab-pane>
        <el-tab-pane label="老师" name="teachers">
          <TeacherTab />
        </el-tab-pane>
        <el-tab-pane label="检查员账号" name="inspectors">
          <InspectorTab />
        </el-tab-pane>
        <el-tab-pane label="非检查日" name="holidays">
          <HolidayTab />
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 12px;
}
.head h2 {
  margin: 0 0 4px;
  font-size: 20px;
}
.head p {
  margin: 0;
}
</style>
