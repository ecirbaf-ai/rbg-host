import { Link } from 'react-router-dom';
import { Package, ShoppingBag, Gift, MapPin } from 'lucide-react';
import { PageHeader, LoginPrompt } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function Dashboard() {
  const { user, profile } = useAuth();
  if (!user || !profile) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <PageHeader title="Customer Dashboard" />
        <LoginPrompt message="Log in to shop gifts and track your orders." />
      </div>
    );
  }
  const firstName = profile.full_name.split(' ')[0] || 'there';
  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title={`Hello, ${firstName}`} subtitle="Welcome to RBG New Year Gifts 2027." />
      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/marketplace" className="card group flex items-center gap-4 p-5 transition-transform hover:-translate-y-1">
          <Gift className="text-gold" size={24} />
          <div className="flex-1"><p className="font-bold text-primary">Shop gifts</p><p className="text-xs text-secondary">Browse the 2027 catalogue</p></div>
        </Link>
        <Link to="/cart" className="card group flex items-center gap-4 p-5 transition-transform hover:-translate-y-1">
          <ShoppingBag className="text-gold" size={24} />
          <div className="flex-1"><p className="font-bold text-primary">Shopping cart</p><p className="text-xs text-secondary">Review selected products</p></div>
        </Link>
        <Link to="/orders" className="card group flex items-center gap-4 p-5 transition-transform hover:-translate-y-1">
          <Package className="text-gold" size={24} />
          <div className="flex-1"><p className="font-bold text-primary">My orders</p><p className="text-xs text-secondary">Payment and collection status</p></div>
        </Link>
      </div>
      <div className="card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gold">Customer profile</p>
            <p className="mt-2 text-xl font-extrabold text-primary">{profile.full_name}</p>
            <p className="mt-1 text-sm text-secondary">{profile.phone}</p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-gold/40 px-3 py-1.5 text-xs font-bold text-gold"><MapPin size={14} /> Rwanda</span>
        </div>
      </div>
    </div>
  );
}
