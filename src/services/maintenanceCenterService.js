import { supabase } from '../lib/supabase/client'

export const maintenanceCenterService = {
  async overview() {
    const { data, error } = await supabase.rpc('platform_maintenance_overview')
    if (error || !data) throw new Error('maintenance_overview_unavailable')
    return data
  },
  async retry(runId, ordinal) {
    const { data, error } = await supabase.rpc('platform_maintenance_retry', { p_run: runId, p_ordinal: ordinal })
    if (error || !data) throw new Error('maintenance_retry_unavailable')
    return data
  },
  async setAutomatic(enabled) {
    const { data, error } = await supabase.rpc('platform_maintenance_settings', { p_enabled: enabled })
    if (error || typeof data !== 'boolean') throw new Error('maintenance_settings_unavailable')
    return data
  },
}
