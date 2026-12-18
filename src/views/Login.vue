<script setup>
import { ref, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const mode = ref('login') // login | register
const loading = ref(false)

const form = reactive({
  email: '',
  password: '',
  name: ''
})

const rules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' }
  ],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }]
}

function friendlyError(err) {
  const msg = err?.message || ''
  if (msg.includes('Invalid login credentials')) return '邮箱或密码不正确'
  if (msg.includes('already registered')) return '该邮箱已注册，请直接登录'
  if (msg.includes('Password should be')) return '密码至少 6 位'
  if (msg.includes('rate limit')) return '尝试次数过多，请稍后再试'
  return msg || '操作失败，请重试'
}

async function onSubmit() {
  loading.value = true
  try {
    if (mode.value === 'login') {
      await auth.signIn(form.email.trim(), form.password)
      ElMessage.success(`欢迎回来，${auth.displayName}`)
      router.push(route.query.redirect || '/')
    } else {
      const data = await auth.signUp(form.email.trim(), form.password, form.name.trim())
      if (data.session) {
        ElMessage.success('注册成功，欢迎使用')
        router.push('/')
      } else {
        ElMessage.info('注册成功！请先查收邮箱完成验证，再登录（或让管理员在 Supabase 后台关闭邮箱验证）')
        mode.value = 'login'
      }
    }
  } catch (err) {
    ElMessage.error(friendlyError(err))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <div class="brand-icon">🧹</div>
        <h1>卫生检查登记系统</h1>
        <p>教室卫生每日检查 · 记录 · 统计</p>
      </div>

      <el-tabs v-model="mode" stretch>
        <el-tab-pane label="登录" name="login" />
        <el-tab-pane label="注册" name="register" />
      </el-tabs>

      <el-form :model="form" :rules="rules" label-position="top" @submit.prevent="onSubmit">
        <el-form-item v-if="mode === 'register'" label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="真实姓名，将作为检查人显示" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" type="email" placeholder="用于登录" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="至少 6 位"
            @keyup.enter="onSubmit"
          />
        </el-form-item>
        <el-button
          type="primary"
          size="large"
          style="width: 100%"
          :loading="loading"
          @click="onSubmit"
        >
          {{ mode === 'login' ? '登 录' : '注 册' }}
        </el-button>
      </el-form>

      <p class="tip">
        {{ mode === 'login'
          ? '第一个注册的账号自动成为管理员，可维护教室信息和检查员账号'
          : '新账号默认是检查员，由管理员在「设置」里分配楼栋' }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #eef6ee 0%, #f5f7f5 60%);
  padding: 16px;
}
.login-card {
  width: 100%;
  max-width: 400px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 28px 24px;
}
.brand {
  text-align: center;
  margin-bottom: 16px;
}
.brand-icon {
  font-size: 40px;
}
.brand h1 {
  font-size: 20px;
  margin: 8px 0 4px;
}
.brand p {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
}
.tip {
  margin-top: 14px;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.7;
}
</style>
