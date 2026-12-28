import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center p-8 text-center" style={{ minHeight: '60vh' }}>
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold">
        <Sparkles size={28} />
      </div>
      <h1 className="text-3xl font-extrabold text-primary">Page not found</h1>
      <p className="mt-2 text-sm text-secondary">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="btn-gold mt-6">
        Back to Home
      </Link>
    </div>
  );
}
