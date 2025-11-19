import { createClient } from '@supabase/supabase-js';

// CRITICAL: Vite statically replaces these at BUILD TIME
// They MUST be accessed directly with full string path
// @ts-ignore
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
// @ts-ignore
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Validate that build-time injection worked
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. ' +
    'Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in Vercel/Netlify environment settings, ' +
    'then redeploy with a fresh build (disable build cache).'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
