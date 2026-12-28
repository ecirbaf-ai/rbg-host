import { PageHeader } from '@/components/ui';

export default function Terms() {
  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader title="Terms and Conditions" subtitle="Rules for shopping with RBG New Year Gifts 2027." />
      <div className="card space-y-5 p-6 text-sm leading-relaxed text-secondary">
        <p>Customers must provide accurate identity, Rwanda phone, email and delivery or collection information. Each person may maintain one account.</p>
        <p>Prices and stock are maintained by authorized RBG administrators. The server verifies product availability and calculates totals before an order is accepted.</p>
        <p>Payment is complete only after provider authorization and a verified callback confirm success. Browser status or an initiated payment request does not confirm a purchase.</p>
        <p>Orders are collected at the location selected during checkout. QR collection references are single-use and must be verified by an authorized RBG administrator.</p>
        <p>Refunds, cancellations and disputed payments are handled only by authorized RBG administrators under the applicable MTN MoMo and Rebero Business Group procedures.</p>
      </div>
    </div>
  );
}
