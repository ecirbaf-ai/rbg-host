import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, Eye, EyeOff, KeyRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { useLang } from '@/lib/i18n';
import { apiRequest } from '@/lib/api';

export default function Login() {
  const { refresh } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [resetSent, setResetSent] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (mode === 'reset') {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      setBusy(false);
      if (resetError) {
        setError('Could not send the reset email. Please check the address and try again.');
        return;
      }
      setResetSent(true);
      return;
    }
    const { error: err } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    setBusy(false);
    if (err) {
      const msg = err.message.includes('Invalid login') ? 'Incorrect email or password.' : err.message;
      setError(msg);
      if (import.meta.env.DEV) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
        const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
        const [apiReachable, authReachable] = await Promise.all([
          fetch(`${(import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || ''}/api/health`).then(() => true).catch(() => false),
          supabaseUrl && supabaseAnonKey
            ? fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } }).then((res) => res.ok).catch(() => false)
            : Promise.resolve(false),
        ]);
        setError(`${msg} Dev diagnostic: API ${apiReachable ? 'reachable' : 'unreachable'}; Supabase Auth ${authReachable ? 'reachable' : 'unreachable'}.`);
      }
      return;
    }
    await refresh();
    const { data: sessionData } = await supabase.auth.getSession();
    const signedInUser = sessionData.session?.user;
    if (signedInUser?.email?.trim().toLowerCase() === 'nishimwefabri@gmail.com') {
      try {
        await apiRequest('/api/admin/session', {
          headers: { Authorization: `Bearer ${sessionData.session?.access_token}` },
        });
      } catch {
        setError('Signed in, but Super Admin authorization could not be verified. Check that the API is running, its backend .env is configured, and the Super Admin migration has been applied.');
        return;
      }
      toast('Welcome, RBG Super Admin.', 'success');
      navigate('/admin');
      return;
    }
    toast('Welcome back to RBG New Year Gifts!', 'success');
    navigate('/dashboard');
  };
  return (
    <div className="mx-auto flex max-w-md flex-col justify-center p-4 md:p-8" style={{ minHeight: 'calc(100vh - 8rem)' }}>
      <div className="card p-8">
        <div className="mb-6 text-center">
          {mode === 'reset' ? (
            <KeyRound className="mx-auto mb-3 text-gold" size={36} />
          ) : (
            <LogIn className="mx-auto mb-3 text-gold" size={36} />
          )}
          <h1 className="text-2xl font-extrabold text-primary">
            {mode === 'reset' ? 'Reset your password' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {mode === 'reset' ? 'We will email you a secure reset link' : 'Log in to RBG New Year Gifts 2027'}
          </p>
        </div>

        {resetSent && (
          <div className="mb-4 rounded-xl border border-emerald/40 bg-emerald/10 p-3 text-sm text-emerald-light">
            Reset link sent! Check your inbox and follow the link to set a new password.
          </div>
        )}
        {error && <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">{error}</div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input pl-12" placeholder="you@example.com" />
            </div>
          </div>
          {mode === 'login' && (
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary" />
                <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input pl-10 pr-10" placeholder="Your password" />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-gold" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}
          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? 'Please wait…' : mode === 'reset' ? 'Send reset link' : t('nav.login')}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-secondary">
          {mode === 'login' ? (
            <>
              <button onClick={() => { setMode('reset'); setError(null); setResetSent(false); }} className="font-semibold text-gold hover:underline">
                Forgot your password?
              </button>
              <span>
                New to RBG Gifts?{' '}
                <Link to="/register" className="font-semibold text-gold hover:underline">
                  Create a free account
                </Link>
              </span>
            </>
          ) : (
            <button onClick={() => { setMode('login'); setError(null); setResetSent(false); }} className="font-semibold text-gold hover:underline">
              Back to login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
