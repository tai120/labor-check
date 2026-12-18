import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// 未配置 .env 时 isConfigured 为 false，页面显示引导而不是报错
export const isConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase = isConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null

/** 把数据库错误转成中文提示 */
export function handleError(error, fallback = '操作失败，请重试') {
  if (!error) return
  if (error.code === '23505' || error.message?.includes('duplicate key')) {
    throw new Error('该教室当天已有检查记录，同一天同一教室只允许登记一条')
  }
  if (error.code === '23503' || error.message?.includes('foreign key')) {
    throw new Error('该数据已被检查记录引用，不能直接删除')
  }
  if (error.code === '23514') {
    throw new Error('数据不合法，请检查填写内容')
  }
  throw new Error(error.message || fallback)
}
