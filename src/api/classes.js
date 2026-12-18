import { supabase } from './supabase'

export async function listClasses() {
  const { data, error } = await supabase.from('classes').select('*').order('grade').order('name')
  if (error) throw error
  return data
}

export async function createClass(row) {
  const { data, error } = await supabase.from('classes').insert(row).select().single()
  if (error) throw error
  return data
}

export async function updateClass(id, row) {
  const { data, error } = await supabase.from('classes').update(row).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteClass(id) {
  const { error } = await supabase.from('classes').delete().eq('id', id)
  if (error) throw error
}
