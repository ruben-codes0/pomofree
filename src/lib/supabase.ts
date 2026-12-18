import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        storage: {
          getItem(key: string) {
            const staySignedIn = localStorage.getItem('pomofree-stay-signed-in') !== 'false'
            return (staySignedIn ? localStorage : sessionStorage).getItem(key)
          },
          setItem(key: string, value: string) {
            const staySignedIn = localStorage.getItem('pomofree-stay-signed-in') !== 'false'
            ;(staySignedIn ? localStorage : sessionStorage).setItem(key, value)
          },
          removeItem(key: string) {
            localStorage.removeItem(key)
            sessionStorage.removeItem(key)
          },
        },
      },
    })
  : null

export function setAuthPersistence(staySignedIn: boolean) {
  localStorage.setItem('pomofree-stay-signed-in', String(staySignedIn))

  const from = staySignedIn ? sessionStorage : localStorage
  const to = staySignedIn ? localStorage : sessionStorage
  for (let index = 0; index < from.length; index += 1) {
    const key = from.key(index)
    if (!key?.startsWith('sb-')) continue
    const value = from.getItem(key)
    if (value) to.setItem(key, value)
    from.removeItem(key)
  }
}
