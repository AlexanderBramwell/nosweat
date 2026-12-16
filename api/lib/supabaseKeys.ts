// The new project uses a publishable key in the browser and a secret key
// on the server. The local CLI still prints the older anon and service
// role keys, and those still work until that project exists.
// A secret key is never accepted in the browser.

function firstSet(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

export function browserSupabaseKey(publishable?: string, legacyAnon?: string): string {
  const key = firstSet(publishable, legacyAnon);
  if (!key) {
    throw new Error('Missing Supabase publishable key. Set VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  if (key.startsWith('sb_secret_')) {
    throw new Error('A secret Supabase key must not be used in the browser.');
  }
  return key;
}

export function serverSupabaseKey(secret?: string, legacyService?: string): string {
  const key = firstSet(secret, legacyService);
  if (!key) {
    throw new Error('Missing Supabase secret key. Set SUPABASE_SECRET_KEY.');
  }
  return key;
}
