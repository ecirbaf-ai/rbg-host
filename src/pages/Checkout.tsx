import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Lock, MapPin, Phone } from 'lucide-react';
import { PageHeader, LoginPrompt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { getGiftCart, saveGiftCart } from '@/lib/giftCart';
import { normalizeRwandaPhone } from '@/lib/rwandaPhone';

export default function Checkout() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const items = getGiftCart();
  const total = items.reduce((sum, item) => sum + item.price_rwf * item.quantity, 0);

  useEffect(() => {
    if (profile?.phone) setPhone(profile.phone);
  }, [profile?.phone]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const phoneResult = normalizeRwandaPhone(phone);
    if (!phoneResult.ok) {
      setError(phoneResult.error);
      return;
    }
    const normalizedPhone = phoneResult.normalized;
    setPhone(normalizedPhone);
    if (!location.trim()) {
      setError('Select or enter a collection location.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const idempotencyKey = `gift-${profile?.id}-${crypto.randomUUID()}`;
    const { data, error: rpcError } = await supabase.rpc('create_gift_order', {
      p_items: items.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
        size: item.size ?? null,
        colour: item.colour ?? null,
      })),
      p_phone: normalizedPhone,
      p_collection_location: location.trim(),
      p_idempotency_key: idempotencyKey,
    });
    if (rpcError) {
      setBusy(false);
      setError(rpcError.message);
      return;
    }
    const result = data as { error?: string; order_id?: string; order_number?: string; total_rwf?: number };
    if (result.error) {
      setBusy(false);
      setError(result.error);
      return;
    }

    const { error: paymentError } = await supabase.functions.invoke('mtn-momo-request', {
      body: { order_id: result.order_id, idempotency_key: idempotencyKey },
    });
    if (paymentError) {
      setNotice('Order created. Live MTN MoMo activation is not available until the approved merchant API credentials are configured.');
    } else {
      setNotice('Payment request submitted. Complete authorization on your phone. This order will remain pending until the provider callback is verified.');
    }
    saveGiftCart([]);
    setBusy(false);
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <PageHeader title="Secure Checkout" />
        <LoginPrompt message="Log in to complete checkout and track your orders." />
      </div>
    );
  }

  if (items.length === 0 && !notice) {
    navigate('/cart');
    return null;
  }

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Secure Checkout" subtitle="Your price is calculated by the server. Payment is confirmed only by the verified MTN callback." />
      {notice && (
        <div className="mb-6 rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-primary">{notice}</div>
      )}
      <form onSubmit={submit} className="grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="card space-y-5 p-5">
          {error && <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">{error}</div>}
          <div>
            <label className="label" htmlFor="momo-phone"><span className="flex items-center gap-2"><Phone size={14} /> MTN MoMo phone</span></label>
            <input id="momo-phone" className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+2507XXXXXXXX" required />
          </div>
          <div>
            <label className="label" htmlFor="collection-location"><span className="flex items-center gap-2"><MapPin size={14} /> Collection location</span></label>
            <select id="collection-location" className="input" value={location} onChange={(event) => setLocation(event.target.value)} required>
              <option value="">Choose a location</option>
              <option value="RBG Kigali Head Office">RBG Kigali Head Office</option>
              <option value="RBG Kigali Collection Point">RBG Kigali Collection Point</option>
            </select>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-secondary p-4">
            <Lock size={18} className="mt-0.5 shrink-0 text-emerald" />
            <p className="text-xs leading-relaxed text-secondary">No card details are collected here. MTN Mobile Money authorization is completed through the official mobile-money provider.</p>
          </div>
        </div>
        <aside className="card h-fit p-5">
          <p className="flex items-center gap-2 font-bold text-primary"><CreditCard size={18} className="text-gold" /> Payment summary</p>
          <div className="mt-4 flex justify-between border-t border-subtle pt-4">
            <span className="text-sm text-secondary">Total</span>
            <span className="text-xl font-extrabold text-gold">{total.toLocaleString()} RWF</span>
          </div>
          <button type="submit" disabled={busy} className="btn-gold mt-5 w-full">{busy ? 'Creating order…' : 'Request MTN MoMo payment'}</button>
        </aside>
      </form>
      {notice && <button onClick={() => navigate('/orders')} className="btn-outline mt-6">View my orders</button>}
    </div>
  );
}
