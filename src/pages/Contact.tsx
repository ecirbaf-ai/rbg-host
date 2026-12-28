import { useState } from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';

export default function Contact() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      toast('Please log in before submitting a support ticket.', 'info');
      return;
    }
    setBusy(true);
    const reference = `SUP-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
    const { error } = await supabase.from('support_tickets').insert({ reference, category: 'gift_order', subject, description });
    setBusy(false);
    if (error) toast(error.message, 'error');
    else {
      toast(`Support ticket ${reference} submitted.`, 'success');
      setSubject('');
      setDescription('');
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Contact RBG" subtitle="Get help with gifts, payments, orders and collection." />
      <div className="grid gap-6 md:grid-cols-[1fr_340px]">
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div><label className="label" htmlFor="subject">Subject</label><input id="subject" className="input" value={subject} onChange={(event) => setSubject(event.target.value)} required /></div>
          <div><label className="label" htmlFor="description">Message</label><textarea id="description" className="input min-h-36" value={description} onChange={(event) => setDescription(event.target.value)} required /></div>
          <button disabled={busy} className="btn-gold" type="submit">{busy ? 'Submitting…' : 'Submit support ticket'}</button>
        </form>
        <aside className="card space-y-5 p-6">
          <div className="flex gap-3"><Mail className="shrink-0 text-gold" size={20} /><div><p className="font-bold text-primary">RBG Support & Verification</p><a href="mailto:reberoremy@gmail.com" className="text-sm text-gold">reberoremy@gmail.com</a><p className="mt-1 text-xs text-secondary">Super Admin account: nishimwefabri@gmail.com</p></div></div>
          <div className="flex gap-3"><Phone className="shrink-0 text-gold" size={20} /><div><p className="font-bold text-primary">Call / WhatsApp</p><a href="tel:0781556904" className="text-sm font-bold text-gold">0781556904</a><br/><a href="https://wa.me/250781556904" target="_blank" rel="noreferrer" className="text-sm text-gold underline">Open WhatsApp</a></div></div>
          <div className="flex gap-3"><MapPin className="shrink-0 text-gold" size={20} /><div><p className="font-bold text-primary">Collection</p><p className="text-sm text-secondary">Use the location selected on your paid order.</p></div></div>
        </aside>
      </div>
    </div>
  );
}
