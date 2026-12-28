import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Lock, Package, Users, ShoppingBag, RefreshCw } from 'lucide-react';
import { PageHeader, StatCard, Skeleton } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { apiBaseUrl } from '@/lib/api';

type Tab = 'overview'|'payments'|'gifts'|'rules'|'claims';

interface PaymentRow {
  id:string;
  player_name:string;
  phone:string;
  tier:number;
  momo_transaction_id:string;
  screenshot_url?:string;
  status:string;
}

interface GiftRow {
  id:string;
  name:string;
  tier:number;
  stock_quantity:number;
  cost_rwf:number;
  approved:boolean;
  image_url:string;
}

interface RuleRow {
  outcome_mode:string;
  win_chance_percent:number;
  max_gift_cost_percent:number;
  profit_reserve_rwf:number;
  allow_first_player_hook:boolean;
  pause_high_tier_on_low_profit:boolean;
  scheduled_win_at?:number|null;
  forced_gift_id?:string|null;
}

interface ClaimRow {
  id:string;
  claim_code:string;
  player_name:string;
  phone:string;
  status:string;
  gift_products?:{name:string};
}

export default function Admin() {
  const { user, staff, isAdmin } = useAuth();
  const { toast } = useToast();
  const [tab,setTab] = useState<Tab>('overview');
  const [loading,setLoading] = useState(true);
  const [metrics,setMetrics] = useState({deposits:0,awardedCost:0,netProfit:0,marginPercent:0});
  const [payments,setPayments] = useState<PaymentRow[]>([]);
  const [gifts,setGifts] = useState<GiftRow[]>([]);
  const [rules,setRules] = useState<RuleRow|null>(null);
  const [claims,setClaims] = useState<ClaimRow[]>([]);
  const [customers,setCustomers] = useState(0);

  const authorizedFetch = async (path:string, options:RequestInit={}) => {
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;
    const response = await fetch(`${apiBaseUrl}${path}`,{
      ...options,
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,...(options.headers || {})},
    });
    const body = await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(body.error || 'Request failed');
    return body;
  };

  const load = async () => {
    setLoading(true);
    try {
      const [metricData,paymentData,giftData,ruleData,claimData,customerData] = await Promise.all([
        authorizedFetch('/api/admin/metrics'),
        authorizedFetch('/api/admin/payments'),
        authorizedFetch('/api/admin/gifts'),
        authorizedFetch('/api/admin/rules'),
        authorizedFetch('/api/admin/claims'),
        supabase.from('customer_profiles').select('id',{count:'exact',head:true}),
      ]);
      setMetrics(metricData);
      setPayments(paymentData.payments || []);
      setGifts(giftData.gifts || []);
      setRules(ruleData.rules);
      setClaims(claimData.claims || []);
      setCustomers(customerData.count || 0);
    } catch(error) {
      toast(error instanceof Error ? error.message : 'Could not load admin data','error');
    } finally { setLoading(false); }
  };

  useEffect(()=>{ if(isAdmin) load(); else setLoading(false); },[isAdmin]);

  if(!user || !staff) return <div className="mx-auto max-w-3xl p-8"><PageHeader title="Super Admin" /><div className="card p-8 text-center"><Lock className="mx-auto text-gold"/><Link to="/login" className="btn-gold mt-4">Log in</Link></div></div>;
  if(!isAdmin) return <div className="mx-auto max-w-3xl p-8"><div className="card p-8 text-center"><AlertCircle className="mx-auto text-red-400"/><p className="mt-3 text-sm text-secondary">Super Admin access is required.</p></div></div>;

  const approvePayment = async (id:string) => {
    try {
      const data = await authorizedFetch(`/api/admin/payments/${id}/approve`,{method:'POST'});
      toast(`Payment approved. Spin Code: ${data.spinCode}`,'success');
      await load();
    } catch(error) { toast(error instanceof Error ? error.message : 'Approval failed','error'); }
  };
  const rejectPayment = async (id:string) => {
    try {
      await authorizedFetch(`/api/admin/payments/${id}/reject`,{method:'POST',body:JSON.stringify({note:'Rejected by Super Admin'})});
      toast('Payment rejected.','success');
      await load();
    } catch(error) { toast(error instanceof Error ? error.message : 'Rejection failed','error'); }
  };
  const saveRules = async (patch:Record<string,unknown>) => {
    try { const data = await authorizedFetch('/api/admin/rules',{method:'PUT',body:JSON.stringify(patch)}); setRules(data.rules as RuleRow); toast('Spin rules saved.','success'); }
    catch(error) { toast(error instanceof Error ? error.message : 'Save failed','error'); }
  };
  const updateGift = async (gift:GiftRow, patch:Record<string,unknown>) => {
    try { await authorizedFetch(`/api/admin/gifts/${gift.id}`,{method:'PUT',body:JSON.stringify(patch)}); toast('Gift updated.','success'); await load(); }
    catch(error) { toast(error instanceof Error ? error.message : 'Update failed','error'); }
  };
  const addGift = async (event:React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      await authorizedFetch('/api/admin/gifts',{method:'POST',body:JSON.stringify({
        name:body.name,
        product_code:body.product_code,
        category:body.category,
        description:body.description,
        tier:Number(body.tier),
        cost_rwf:Number(body.cost_rwf),
        stock_quantity:Number(body.stock_quantity),
        image_url:body.image_url,
        approved:body.approved==='on',
      })});
      event.currentTarget.reset();
      toast('Gift created.','success');
      await load();
    } catch(error){toast(error instanceof Error?error.message:'Could not create gift','error');}
  };
  const deleteGift = async (gift:GiftRow) => {
    try { await authorizedFetch(`/api/admin/gifts/${gift.id}`,{method:'DELETE'}); toast('Gift archived.','success'); await load(); }
    catch(error){toast(error instanceof Error?error.message:'Could not archive gift','error');}
  };
  const updateClaim = async (code:string,status:string) => {
    try { await authorizedFetch(`/api/admin/claims/${encodeURIComponent(code)}`,{method:'PUT',body:JSON.stringify({status})}); toast('Claim updated.','success'); await load(); }
    catch(error) { toast(error instanceof Error ? error.message : 'Claim update failed','error'); }
  };

  const exportClaims = async () => {
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;
    const response = await fetch(`${apiBaseUrl}/api/admin/claims/export.csv`,{
      headers:{Authorization:`Bearer ${token}`},
    });
    if(!response.ok){toast('Could not export claims','error');return;}
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href=url;
    link.download='rbg_claims.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <PageHeader title="RBG Super Admin" subtitle="Payments, profit controls, gifts, spin rules and claims." action={<button onClick={load} className="btn-outline !py-2 !text-xs"><RefreshCw size={14}/> Refresh</button>} />
      {loading ? <Skeleton className="h-40 rounded-2xl"/> : <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Customers" value={customers} icon={<Users size={20}/>}/>
          <StatCard label="Verified deposits" value={`${metrics.deposits.toLocaleString()} RWF`} icon={<ShoppingBag size={20}/>}/>
          <StatCard label="Gift cost awarded" value={`${metrics.awardedCost.toLocaleString()} RWF`} icon={<Package size={20}/>}/>
          <StatCard label="Net profit" value={`${metrics.netProfit.toLocaleString()} RWF`} icon={<ShoppingBag size={20}/>} accent="emerald"/>
        </div>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['overview','payments','gifts','rules','claims'] as Tab[]).map(item=><button key={item} onClick={()=>setTab(item)} className={`rounded-full px-4 py-2 text-xs font-bold capitalize ${tab===item?'bg-gold text-navy-600':'border border-subtle text-secondary'}`}>{item}</button>)}
        </div>

        {tab==='overview' && <div className="card mt-6 p-6"><p className="font-bold text-primary">Projected margin</p><p className="mt-2 text-3xl font-extrabold text-gold">{metrics.marginPercent.toFixed(2)}%</p><p className="mt-2 text-sm text-secondary">Net profit = approved deposits minus the cost of gifts already won.</p></div>}

        {tab==='payments' && <div className="card mt-6 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-subtle text-xs uppercase text-secondary"><th className="p-4">Player / phone</th><th className="p-4">Tier</th><th className="p-4">Transaction</th><th className="p-4">Proof</th><th className="p-4">Status / action</th></tr></thead><tbody>{payments.map(payment=><tr key={payment.id} className="border-b border-subtle"><td className="p-4"><p className="font-bold text-primary">{payment.player_name}</p><p className="text-xs text-secondary">{payment.phone}</p></td><td className="p-4 text-gold">{payment.tier} RWF</td><td className="p-4 font-mono text-xs">{payment.momo_transaction_id}</td><td className="p-4">{payment.screenshot_url?<a href={payment.screenshot_url} target="_blank" rel="noreferrer" className="text-gold underline">Preview</a>:<span className="text-secondary">No image</span>}</td><td className="p-4">{payment.status==='PENDING'?<div className="flex gap-2"><button onClick={()=>approvePayment(payment.id)} className="rounded-full bg-emerald px-3 py-1 text-xs font-bold text-white">Approve</button><button onClick={()=>rejectPayment(payment.id)} className="rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">Reject</button></div>:<span className="text-xs font-bold uppercase text-secondary">{payment.status}</span>}</td></tr>)}</tbody></table>{payments.length===0&&<p className="p-6 text-sm text-secondary">No payment requests.</p>}</div>}

        {tab==='gifts' && <div className="mt-6 space-y-6"><form onSubmit={addGift} className="card grid gap-3 p-5 md:grid-cols-3"><p className="md:col-span-3 font-bold text-primary">Add approved gift</p>{[['name','Gift name'],['product_code','Product code'],['category','Category'],['cost_rwf','Purchase cost RWF'],['stock_quantity','Starting stock'],['image_url','Image URL']].map(([key,label])=><label key={key} className="text-xs text-secondary">{label}<input name={key} required={key!=='category'} className="input mt-1"/></label>)}<label className="text-xs text-secondary">Tier<select name="tier" className="input mt-1"><option value="500">500 RWF Bronze</option><option value="1000">1000 RWF Silver</option><option value="2000">2000 RWF Gold</option></select></label><label className="text-xs text-secondary md:col-span-2">Description<textarea name="description" className="input mt-1"/></label><label className="flex items-center gap-2 text-xs text-secondary"><input type="checkbox" name="approved"/> Approved</label><button type="submit" className="btn-gold md:col-span-3">Add gift</button></form><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{gifts.map(gift=><div key={gift.id} className="card overflow-hidden"><img src={gift.image_url} alt={gift.name} className="h-40 w-full object-cover"/><div className="p-4"><p className="text-xs text-gold">{gift.tier} RWF</p><p className="font-bold text-primary">{gift.name}</p><div className="mt-3 grid grid-cols-2 gap-2"><label className="text-xs text-secondary">Stock<input type="number" min="0" className="input mt-1" defaultValue={gift.stock_quantity} onBlur={event=>updateGift(gift,{stock_quantity:Number(event.target.value)})}/></label><label className="text-xs text-secondary">Cost RWF<input type="number" min="0" className="input mt-1" defaultValue={gift.cost_rwf} onBlur={event=>updateGift(gift,{cost_rwf:Number(event.target.value)})}/></label></div><div className="mt-3 flex gap-2"><button onClick={()=>updateGift(gift,{approved:!gift.approved})} className={`rounded-full px-3 py-1 text-xs font-bold ${gift.approved?'bg-emerald/15 text-emerald-light':'bg-red-500/15 text-red-400'}`}>{gift.approved?'Approved':'Unapproved'}</button><button onClick={()=>deleteGift(gift)} className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-400">Archive</button></div></div></div>)}</div></div>}

        {tab==='rules' && rules && <div className="card mt-6 space-y-4 p-6"><label className="block text-xs font-bold text-secondary">Outcome mode<select className="input mt-1" value={rules.outcome_mode} onChange={event=>saveRules({outcome_mode:event.target.value})}><option>AUTO_PROFIT_ENGINE</option><option>ADMIN_FORCE_WIN_GIFT</option><option>ADMIN_FORCE_LOSE</option><option>SCHEDULED_WIN_AT_SPIN_N</option></select></label><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"><label className="text-xs text-secondary">Win chance %<input type="number" min="0" max="100" className="input mt-1" defaultValue={rules.win_chance_percent} onBlur={event=>saveRules({win_chance_percent:Number(event.target.value)})}/></label><label className="text-xs text-secondary">Max gift cost %<input type="number" min="0" max="100" className="input mt-1" defaultValue={rules.max_gift_cost_percent} onBlur={event=>saveRules({max_gift_cost_percent:Number(event.target.value)})}/></label><label className="text-xs text-secondary">Profit reserve RWF<input type="number" min="0" className="input mt-1" defaultValue={rules.profit_reserve_rwf} onBlur={event=>saveRules({profit_reserve_rwf:Number(event.target.value)})}/></label><label className="text-xs text-secondary">Scheduled win spin #<input type="number" min="1" className="input mt-1" defaultValue={rules.scheduled_win_at||''} onBlur={event=>saveRules({scheduled_win_at:event.target.value?Number(event.target.value):null})}/></label></div><label className="block text-xs text-secondary">Forced gift ID<input className="input mt-1" defaultValue={rules.forced_gift_id||''} onBlur={event=>saveRules({forced_gift_id:event.target.value||null})}/></label><label className="flex items-center gap-2 text-sm text-secondary"><input type="checkbox" checked={rules.allow_first_player_hook} onChange={event=>saveRules({allow_first_player_hook:event.target.checked})}/> Allow first-player low-cost hook</label><label className="flex items-center gap-2 text-sm text-secondary"><input type="checkbox" checked={rules.pause_high_tier_on_low_profit} onChange={event=>saveRules({pause_high_tier_on_low_profit:event.target.checked})}/> Pause high tiers on low profit</label><div className="rounded-xl bg-secondary p-4 text-xs text-secondary"><strong className="text-primary">Stock and profit advisor:</strong> Gifts stay eligible only while stock exists, the tier matches, the cost guard passes, and projected net profit remains above the reserve and gift threshold.</div></div>}

        {tab==='claims' && <div className="card mt-6 overflow-x-auto"><div className="flex justify-end p-3"><button onClick={exportClaims} className="btn-outline !py-2 !text-xs">Export CSV</button></div><table className="w-full text-left text-sm"><thead><tr className="border-b border-subtle text-xs uppercase text-secondary"><th className="p-4">Claim</th><th className="p-4">Player</th><th className="p-4">Gift</th><th className="p-4">Status</th></tr></thead><tbody>{claims.map(claim=><tr key={claim.id} className="border-b border-subtle"><td className="p-4 font-mono text-gold">{claim.claim_code}</td><td className="p-4"><p>{claim.player_name}</p><p className="text-xs text-secondary">{claim.phone}</p></td><td className="p-4">{claim.gift_products?.name}</td><td className="p-4"><select className="input max-w-48" value={claim.status} onChange={event=>updateClaim(claim.claim_code,event.target.value)}><option>PENDING_PICKUP</option><option>DELIVERED</option><option>CANCELLED</option></select></td></tr>)}</tbody></table>{claims.length===0&&<p className="p-6 text-sm text-secondary">No claim codes.</p>}</div>}
      </>}
    </div>
  );
}
