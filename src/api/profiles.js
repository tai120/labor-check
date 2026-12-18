import { supabase } from './supabase'

export async function listProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function updateProfile(id, row) {
  const { data, error } = await supabase.from('profiles').update(row).eq('id', id).select().single()
  if (error) throw error
  return data
}
