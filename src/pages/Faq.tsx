import { PageHeader } from '@/components/ui';

const faqs = [
  ['How do I buy a gift?', 'Create an account, browse the Gift Shop, add real available products to your cart and proceed to checkout.'],
  ['How is the product price calculated?', 'The application calculates the total on the server using the product price in the database. Browser-submitted prices are never trusted.'],
  ['Which payment method is supported?', 'Checkout supports MTN Mobile Money through the official merchant API. Live activation requires approved merchant credentials and verified provider callbacks.'],
  ['Can an order be paid without confirmation?', 'No. An order remains pending until a verified MTN callback and server-side transaction verification succeeds.'],
  ['How do I collect my order?', 'After successful payment, RBG staff process the order and mark it ready for collection. Present the secure QR reference at the selected location.'],
  ['Can stock run negative?', 'No. Checkout reserves stock in a database transaction and prevents overselling or negative inventory.'],
];

export default function Faq() {
  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader title="Frequently Asked Questions" subtitle="Payment, inventory, checkout and collection for RBG New Year Gifts 2027." />
      <div className="space-y-3">{faqs.map(([question, answer]) => (
        <details key={question} className="card group p-5">
          <summary className="cursor-pointer font-bold text-primary">{question}</summary>
          <p className="mt-3 text-sm leading-relaxed text-secondary">{answer}</p>
        </details>
      ))}</div>
    </div>
  );
}
