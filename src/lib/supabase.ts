import { createClient } from '@supabase/supabase-js'

// Chave publicável: feita para ficar no navegador. A proteção está no RLS e nas funções do banco.
// `import.meta.env` só existe no Vite; scripts em Node recebem as variáveis do ambiente.
const env: Partial<Record<string, string>> = (import.meta as { env?: Record<string, string> }).env ?? {}
const nodeEnv = typeof process === 'undefined' ? {} : process.env
const url = env.VITE_SUPABASE_URL || nodeEnv.VITE_SUPABASE_URL || 'https://dmrvjmohgojohnpzvsaq.supabase.co'
const key = env.VITE_SUPABASE_ANON_KEY || nodeEnv.VITE_SUPABASE_ANON_KEY || 'sb_publishable_bJRsgRvG8KP2HTFHeUWevw_WTIk0rzU'

export const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})
