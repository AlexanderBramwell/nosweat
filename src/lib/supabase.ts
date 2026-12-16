import { createClient } from '@supabase/supabase-js';
import { browserSupabaseKey } from '../../api/lib/supabaseKeys';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = browserSupabaseKey(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

if (!supabaseUrl) {
  throw new Error('Missing Supabase environment variables. Please check your .env file.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    // Re-enabled - password reset now uses direct API calls
    detectSessionInUrl: true
  },
  db: {
    schema: 'public'
  }
});

// Database types for TypeScript
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          membership_type: string;
          join_date: string;
          avatar_url: string | null;
          phone: string | null;
          emergency_contact: string | null;
          emergency_phone: string | null;
          role: 'member' | 'coach' | 'admin';
          coach_id: string | null;
          stripe_customer_id: string | null;
          trial_used: boolean;
          trial_started_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          membership_type?: string;
          join_date?: string;
          avatar_url?: string | null;
          phone?: string | null;
          emergency_contact?: string | null;
          emergency_phone?: string | null;
          role?: 'member' | 'coach' | 'admin';
          coach_id?: string | null;
        };
        Update: {
          full_name?: string;
          membership_type?: string;
          avatar_url?: string | null;
          phone?: string | null;
          emergency_contact?: string | null;
          emergency_phone?: string | null;
          role?: 'member' | 'coach' | 'admin';
          coach_id?: string | null;
        };
      };
    };
  };
}
