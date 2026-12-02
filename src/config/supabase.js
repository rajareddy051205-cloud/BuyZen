export const SUPABASE_URL = 'https://hivrrgghyqmkqugdxtzh.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_horwIm7Y0UB5jXOwV6VGkg_1rsxsRgP';

let clientPromise = null;

export async function getSupabaseClient() {
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2')
      .then(({ createClient }) =>
        createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        })
      )
      .catch((err) => {
        console.warn('Supabase client CDN load failed, using REST/local fallback:', err);
        return null;
      });
  }
  return clientPromise;
}
