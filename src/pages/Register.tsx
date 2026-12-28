import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Mail, Lock, Eye, EyeOff, User, Phone, Gift } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { useLang } from '@/lib/i18n';
import { normalizeRwandaPhone } from '@/lib/rwandaPhone';

export default function Register() {
  const { refresh } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [show, setShow] = useState(false);
  const [language, setLanguage] = useState<'en' | 'rw'>('en');
  const [marketing, setMarketing] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!privacy) {
      setError('Please accept the Privacy Policy to continue.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Password confirmation does not match.');
      return;
    }
    const phoneResult = normalizeRwandaPhone(phone);
    if (!phoneResult.ok) {
      setError(phoneResult.error);
      return;
    }
    const normalizedPhone = phoneResult.normalized;
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({ email, password });
    if (err) {
      setBusy(false);
      setError(
        err.message.includes('already registered')
          ? 'An account with this email already exists. Try logging in.'
          : err.message.includes('Password')
            ? 'Password must be at least 6 characters.'
            : err.message,
      );
      return;
    }
    if (!data.user) {
      setBusy(false);
      setError('Registration failed. Please try again.');
      return;
    }

    const { error: profileError } = await supabase.rpc('ensure_customer_profile', {
      p_full_name: fullName,
      p_phone: normalizedPhone,
      p_email: email,
      p_language: language,
      p_marketing: marketing,
      p_referral_code: referralCode || null,
    });
    if (profileError) {
      await supabase.auth.signOut();
      setBusy(false);
      setError(
        profileError.message.includes('phone_number_already_registered')
          ? 'This Rwanda phone number is already registered. Log in or use another number.'
          : profileError.message.includes('invalid_rwanda_phone')
            ? 'Enter a valid Rwanda mobile number using 072, 073, 078 or 079.'
            : 'Could not save the phone number. Please try again.',
      );
      return;
    }

    await refresh();
    setBusy(false);
    toast('Welcome to RBG New Year Gifts 2027!', 'success');
    navigate('/dashboard');
  };

  return (
    <div className="mx-auto max-w-md p-4 md:p-8">
      <div className="card p-8">
        <div className="mb-6 text-center">
          <UserPlus className="mx-auto mb-3 text-gold" size={36} />
          <h1 className="text-2xl font-extrabold text-primary">Create your account</h1>
          <p className="mt-1 text-sm text-secondary">Join RBG New Year Gifts 2027</p>
        </div>

        {error && <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">{error}</div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="input pl-10" placeholder="Your full name" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone (Rwanda)</label>
            <div className="relative">
              <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className="input pl-10" placeholder="+250 7XX XXX XXX" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input pl-10" placeholder="you@example.com" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pass">Password (min 8 characters)</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="pass" type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input pl-10 pr-10" placeholder="Create a strong password" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-gold" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password-confirmation">Confirm password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="password-confirmation" type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} className="input pl-10" placeholder="Repeat your password" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ref">Referral code (optional)</label>
            <div className="relative">
              <Gift size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
              <input id="ref" value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())} className="input pl-10" placeholder="Friend's RBG code" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="lang">Preferred language</label>
            <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'rw')} className="input">
              <option value="en">English</option>
              <option value="rw">Kinyarwanda</option>
            </select>
          </div>
          <label className="flex items-start gap-3 text-xs text-secondary">
            <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} className="mt-0.5 h-4 w-4 accent-gold" required />
            <span>
              I agree to the{' '}
              <Link to="/privacy" className="font-semibold text-gold hover:underline">Privacy Policy</Link> and{' '}
              <Link to="/terms" className="font-semibold text-gold hover:underline">Terms and Conditions</Link>.
            </span>
          </label>
          <label className="flex items-start gap-3 text-xs text-secondary">
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-4 w-4 accent-gold" />
            <span>Send me news about campaigns and offers (optional).</span>
          </label>
          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? 'Creating account…' : t('nav.register')}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-secondary">
          Already a member?{' '}
          <Link to="/login" className="font-semibold text-gold hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
