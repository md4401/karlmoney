import { createClient } from '@supabase/supabase-js'

// Chave publicável: feita para ficar no navegador. A proteção está no RLS e nas funções do banco.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://dmrvjmohgojohnpzvsaq.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_bJRsgRvG8KP2HTFHeUWevw_WTIk0rzU'

export const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})
