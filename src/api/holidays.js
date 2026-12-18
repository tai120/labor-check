import { supabase } from './supabase'

export async function listHolidays() {
  const { data, error } = await supabase.from('holidays').select('*').order('date')
  if (error) throw error
  return data
}

export async function addHoliday(date, note) {
  const { data, error } = await supabase.from('holidays').insert({ date, note }).select().single()
  if (error) throw error
  return data
}

export async function deleteHoliday(id) {
  const { error } = await supabase.from('holidays').delete().eq('id', id)
  if (error) throw error
}
