import { PageHeader } from '@/components/ui';

export default function Privacy() {
  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader title="Privacy Policy" subtitle="How RBG New Year Gifts 2027 protects customer information." />
      <div className="card space-y-5 p-6 text-sm leading-relaxed text-secondary">
        <p>We collect profile details required to operate customer accounts and orders, including name, email, Rwanda phone number and account preferences.</p>
        <p>Payment records contain transaction references and status. Mobile Money PINs, passwords and merchant secrets are never stored in this application or displayed in the frontend.</p>
        <p>Database row-level security limits customer access to their own orders and profile records. Super-admin and staff access is authorized from trusted server-side role records.</p>
        <p>Passwords are managed by Supabase Auth using secure password hashing. Password reset and email verification use Supabase email flows.</p>
        <p>Customers may request correction or deletion of account information by contacting RBG support, subject to legally required order and payment record retention.</p>
      </div>
    </div>
  );
}
