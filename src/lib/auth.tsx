import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';

export interface CustomerProfile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  referral_code: string;
  membership_tier: string;
  marketing_consent: boolean;
  is_active: boolean;
  avatar_url: string | null;
}

export interface StaffProfile {
  id: string;
  role: string;
  full_name: string;
}

interface AuthCtx {
  user: { id: string; email?: string } | null;
  profile: CustomerProfile | null;
  staff: StaffProfile | null;
  isAdmin: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  profile: null,
  staff: null,
  isAdmin: false,
  loading: true,
  refresh: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionUser = sessionData.session?.user ?? null;
    setUser(sessionUser ? { id: sessionUser.id, email: sessionUser.email } : null);
    setStaff(null);
    setProfile(null);
    if (!sessionUser) {
      setLoading(false);
      return;
    }

    const [{ data: staffData }, { data: profileData }] = await Promise.all([
      supabase.from('staff_members').select('id, role, full_name, is_active').eq('user_id', sessionUser.id).eq('is_active', true).maybeSingle(),
      supabase.from('customer_profiles').select('*').eq('user_id', sessionUser.id).maybeSingle(),
    ]);

    if (staffData) setStaff(staffData as StaffProfile);

    if (profileData) setProfile(profileData as CustomerProfile);
    setLoading(false);
  };

  useEffect(() => {
    (async () => {
      await refresh();
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setProfile(null);
        setStaff(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        (async () => {
          await refresh();
        })();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setStaff(null);
  };

  const isAdmin = staff?.role === 'super_admin';

  return (
    <AuthContext.Provider value={{ user, profile, staff, isAdmin, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
