import { loadEnv } from './env.js';

loadEnv();

let publicClient = null;
let adminClient = null;

export function getSupabasePublicConfig() {
  return {
    url: process.env.SUPABASE_URL || '',
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
    jwksUrl: process.env.SUPABASE_JWKS_URL || ''
  };
}

export async function getSupabasePublicClient() {
  if (publicClient) return publicClient;
  const { url, publishableKey } = getSupabasePublicConfig();
  if (!url || !publishableKey) return null;

  try {
    const { createClient } = await import('@supabase/supabase-js');
    publicClient = createClient(url, publishableKey, {
      auth: { persistSession: false }
    });
    return publicClient;
  } catch {
    return null;
  }
}

export async function getSupabaseAdminClient() {
  if (adminClient) return adminClient;
  const { url } = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !secretKey) return null;

  try {
    const { createClient } = await import('@supabase/supabase-js');
    adminClient = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    return adminClient;
  } catch {
    return null;
  }
}
