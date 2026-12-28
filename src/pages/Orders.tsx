import { useEffect, useState } from 'react';
import { Package, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PageHeader, EmptyState, Skeleton, LoginPrompt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

interface Order {
  id: string;
  order_number: string;
  customer_phone: string;
  collection_location: string;
  total_rwf: number;
  payment_status: string;
  order_status: string;
  created_at: string;
  order_items: { product_name: string; quantity: number; unit_price_rwf: number }[];
  collection_records: { qr_reference: string; collected_at: string | null }[];
}

export default function Orders() {
  const { user, profile } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user || !profile) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, customer_phone, collection_location, total_rwf, payment_status, order_status, created_at, order_items(product_name, quantity, unit_price_rwf), collection_records(qr_reference, collected_at)')
        .eq('customer_id', profile.id)
        .order('created_at', { ascending: false });
      setOrders((data as unknown as Order[]) ?? []);
      setLoading(false);
    })();
  }, [user, profile?.id]);

  if (!user || !profile) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <PageHeader title="My Orders" />
        <LoginPrompt message="Log in to view your orders, payments and collection QR codes." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="My Orders" subtitle="Track payment verification, fulfilment and collection." />
      {loading ? <Skeleton className="h-40 rounded-2xl" /> : orders.length === 0 ? (
        <EmptyState icon={<Package size={28} />} title="No orders yet" hint="Choose a real gift from the catalogue to place your first order." />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const collection = order.collection_records?.[0];
            return (
              <article key={order.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-sm font-bold text-gold">{order.order_number}</p>
                    <p className="mt-1 text-xs text-secondary">{new Date(order.created_at).toLocaleString()} • {order.collection_location}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-full bg-gold/15 px-3 py-1 text-[10px] font-bold uppercase text-gold">Payment: {order.payment_status}</span>
                      <span className="rounded-full bg-emerald/15 px-3 py-1 text-[10px] font-bold uppercase text-emerald-light">{order.order_status.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                  <p className="text-xl font-extrabold text-primary">{order.total_rwf.toLocaleString()} RWF</p>
                </div>
                <div className="mt-4 border-t border-subtle pt-4">
                  {(order.order_items ?? []).map((item, index) => (
                    <div key={index} className="flex justify-between py-1 text-sm">
                      <span className="text-primary">{item.product_name} × {item.quantity}</span>
                      <span className="text-secondary">{(item.unit_price_rwf * item.quantity).toLocaleString()} RWF</span>
                    </div>
                  ))}
                </div>
                {collection && order.payment_status === 'successful' && (
                  <div className="mt-4 flex flex-col items-center rounded-xl bg-white p-4">
                    <QRCodeSVG value={collection.qr_reference} size={150} fgColor="#101D2C" />
                    <p className="mt-2 flex items-center gap-2 text-xs font-bold text-navy-600"><QrCode size={14} /> {collection.qr_reference}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
