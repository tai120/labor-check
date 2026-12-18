import { supabase } from './supabase'

export async function listTeachers() {
  const { data, error } = await supabase.from('teachers').select('*, classes(name)').order('name')
  if (error) throw error
  return data
}

export async function createTeacher(row) {
  const { data, error } = await supabase.from('teachers').insert(row).select().single()
  if (error) throw error
  return data
}

export async function updateTeacher(id, row) {
  const { data, error } = await supabase.from('teachers').update(row).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteTeacher(id) {
  const { error } = await supabase.from('teachers').delete().eq('id', id)
  if (error) throw error
}
