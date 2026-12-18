import { supabase } from './supabase'

export const INSPECTION_SELECT =
  '*, classrooms!inner(code, name, building, floor, classes(name, grade), teachers(name, phone)), inspectors:profiles(name)'

/**
 * 查询检查记录（按时间倒序）
 * scopeBuildings: 检查员只传自己负责的楼栋，管理员传 null 表示全校
 */
export async function listInspections(options = {}) {
  const {
    from,
    to,
    building,
    classroomId,
    classId,
    teacherId,
    result,
    status,
    scopeBuildings,
    page = 1,
    pageSize = 20,
    all = false
  } = options

  let q = supabase.from('inspections').select(INSPECTION_SELECT, { count: 'exact' })
  if (from) q = q.gte('date', from)
  if (to) q = q.lte('date', to)
  if (classroomId) q = q.eq('classroom_id', classroomId)
  if (result) q = q.eq('result', result)
  if (status) q = q.eq('status', status)
  if (building) q = q.eq('classrooms.building', building)
  if (classId) q = q.eq('classrooms.class_id', classId)
  if (teacherId) q = q.eq('classrooms.teacher_id', teacherId)
  if (scopeBuildings && scopeBuildings.length) q = q.in('classrooms.building', scopeBuildings)

  q = q.order('date', { ascending: false }).order('created_at', { ascending: false })

  if (!all) q = q.range((page - 1) * pageSize, page * pageSize - 1)
  else q = q.range(0, 4999)

  const { data, error, count } = await q
  if (error) throw error
  return { data, count: count ?? data.length }
}

/** 某一天已登记的教室 id 集合（用于登记页找下一个未检查教室） */
export async function listInspectedClassroomIds(date, scopeBuildings) {
  const { data, error } = await supabase
    .from('inspections')
    .select('classroom_id, classrooms!inner(building)')
    .eq('date', date)
  if (error) throw error
  // 前端再按楼栋权限过滤一次（RLS 已兜底，这里双保险）
  let rows = data
  if (scopeBuildings && scopeBuildings.length) {
    rows = rows.filter((r) => scopeBuildings.includes(r.classrooms?.building))
  }
  return rows.map((r) => r.classroom_id)
}

export async function createInspection(row) {
  const { data, error } = await supabase.from('inspections').insert(row).select().single()
  if (error) throw error
  return data
}

export async function updateInspection(id, row) {
  const { data, error } = await supabase.from('inspections').update(row).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteInspection(id) {
  const { error } = await supabase.from('inspections').delete().eq('id', id)
  if (error) throw error
}
