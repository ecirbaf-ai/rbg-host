import { useState } from 'react';
import { Copy, ExternalLink, Phone, Upload, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { useToast } from '@/lib/toast';
import { normalizeRwandaPhone } from '@/lib/rwandaPhone';
import { apiRequest } from '@/lib/api';

export default function PaymentVerification() {
  const { toast } = useToast();
  const [tier, setTier] = useState(500);
  const [playerName, setPlayerName] = useState('');
  const [phone, setPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast('Copied to clipboard.', 'success');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const phoneResult = normalizeRwandaPhone(phone);
    if (!phoneResult.ok) {
      toast(phoneResult.error, 'error');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/payments/verify-request', {
        method: 'POST',
        body: JSON.stringify({
          playerName,
          phone: phoneResult.normalized,
          tier,
          momoTransactionId: transactionId,
          screenshotUrl: screenshotUrl || undefined,
        }),
      });
      setSubmitted(true);
      toast('Verification request submitted. RBG will review it.', 'success');
    } catch (error) {
      toast(error instanceof Error ? (error.message === 'duplicate_momo_transaction_id' ? 'This MoMo Transaction ID was already submitted.' : error.message) : 'Submission failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <PageHeader title="Verification Submitted" subtitle="Your payment request is pending Super Admin approval." />
        <div className="card p-8 text-center"><CheckCircle2 className="mx-auto text-emerald" size={42} /><p className="mt-4 text-sm text-secondary">A verification alert was sent to RBG. You will receive your one-time Spin Code only after approval.</p></div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Pay & Verify" subtitle="Pay Rebero Business Group using MoMo Code 2202216, then submit your proof for approval." />
      <div className="grid gap-6 md:grid-cols-[1fr_340px]">
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div>
            <label className="label" htmlFor="player-name">Player name</label>
            <input id="player-name" className="input" value={playerName} onChange={(event) => setPlayerName(event.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="phone">Rwanda phone</label>
            <input id="phone" className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+250781234567" required />
          </div>
          <div>
            <label className="label" htmlFor="tier">Gift tier</label>
            <select id="tier" className="input" value={tier} onChange={(event) => setTier(Number(event.target.value))}>
              <option value={500}>Bronze — 500 RWF</option>
              <option value={1000}>Silver — 1,000 RWF</option>
              <option value={2000}>Gold — 2,000 RWF</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="transaction-id">Unique MoMo Transaction ID</label>
            <input id="transaction-id" className="input" value={transactionId} onChange={(event) => setTransactionId(event.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="screenshot-url"><span className="flex items-center gap-2"><Upload size={14} /> SMS screenshot URL (optional)</span></label>
            <input id="screenshot-url" type="url" className="input" value={screenshotUrl} onChange={(event) => setScreenshotUrl(event.target.value)} placeholder="https://..." />
          </div>
          <button type="submit" disabled={busy} className="btn-gold w-full">{busy ? 'Submitting…' : 'Submit for verification'}</button>
        </form>
        <aside className="card h-fit space-y-4 p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-gold">Rebero Business Group (RBG)</p>
          <div className="rounded-xl bg-secondary p-4">
            <p className="text-xs text-secondary">MoMo Code</p>
            <div className="mt-1 flex items-center justify-between"><span className="font-mono text-2xl font-extrabold text-gold">2202216</span><button onClick={() => copy('2202216')} className="text-gold" aria-label="Copy MoMo code"><Copy size={18} /></button></div>
          </div>
          <div className="rounded-xl bg-secondary p-4">
            <p className="text-xs text-secondary">Exact tier amount</p>
            <div className="mt-1 flex items-center justify-between"><span className="text-xl font-extrabold text-primary">{tier.toLocaleString()} RWF</span><button onClick={() => copy(String(tier))} className="text-gold" aria-label="Copy tier amount"><Copy size={18} /></button></div>
          </div>
          <a href="tel:*182*8*1*2202216%23" className="btn-gold w-full"><Phone size={16} /> Dial on mobile</a>
          <p className="text-xs leading-relaxed text-secondary">On desktop, dial <strong>*182*8*1*2202216#</strong> from your MTN phone or copy the code and amount.</p>
          <a href="https://wa.me/250781556904" target="_blank" rel="noreferrer" className="btn-outline w-full"><ExternalLink size={16} /> WhatsApp RBG</a>
        </aside>
      </div>
    </div>
  );
}
