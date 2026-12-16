// The same key the Supabase client uses when no custom storage key is set.
// It is the first label of the project hostname, so a port on localhost
// does not change the key.

export function defaultAuthStorageKey(supabaseUrl: string): string {
  const hostname = new URL(supabaseUrl).hostname;
  return `sb-${hostname.split('.')[0]}-auth-token`;
}
