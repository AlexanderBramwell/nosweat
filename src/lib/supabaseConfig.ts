export interface SupabaseBrowserEnv {
  url?: string;
  publishableKey?: string;
  anonKey?: string;
}

function isSet(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

/** Names of the browser Supabase settings that are missing. */
export function missingSupabaseConfig(env: SupabaseBrowserEnv): string[] {
  const missing: string[] = [];
  if (!isSet(env.url)) missing.push('VITE_SUPABASE_URL');
  if (!isSet(env.publishableKey) && !isSet(env.anonKey)) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }
  return missing;
}

export function supabaseConfigMessage(missing: string[]): string {
  if (missing.length === 0) return '';
  const names = missing.join(' and ');
  const verb = missing.length === 1 ? 'is' : 'are';
  return `${names} ${verb} missing. Add the missing value${missing.length === 1 ? '' : 's'} to the site configuration, then refresh the page.`;
}
