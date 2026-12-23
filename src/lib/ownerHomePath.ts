import { supabase } from './supabase';

/** Where a platform owner should land after sign-in or from an old /dashboard link. */
export async function ownerHomePath(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return '/login';

  const { data: gym } = await supabase
    .from('gyms')
    .select('slug')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (!gym?.slug) return '/onboarding';
  return `/gym/${gym.slug}/gym-admin`;
}
