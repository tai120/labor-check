import { supabase } from './supabase'

/** 教室列表（带班级和老师信息），可选按楼栋过滤 */
export async function listClassrooms(buildings = null) {
  let q = supabase
    .from('classrooms')
    .select('*, classes(name, grade), teachers(name, phone)')
    .order('building')
    .order('code')
  if (buildings && buildings.length) q = q.in('building', buildings)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function createClassroom(row) {
  const { data, error } = await supabase.from('classrooms').insert(row).select().single()
  if (error) throw error
  return data
}

export async function updateClassroom(id, row) {
  const { data, error } = await supabase.from('classrooms').update(row).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteClassroom(id) {
  const { error } = await supabase.from('classrooms').delete().eq('id', id)
  if (error) throw error
}

/** 批量导入：按 code 存在则更新，不存在则新增 */
export async function upsertClassrooms(rows) {
  const { data, error } = await supabase.from('classrooms').upsert(rows, { onConflict: 'code' })
  if (error) throw error
  return data
}
