import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.SUPER_ADMIN_BOOTSTRAP_PASSWORD;
const email = 'nishimwefabri@gmail.com';

if (!url || !serviceRole || !password) {
  console.error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPER_ADMIN_BOOTSTRAP_PASSWORD in the process environment or backend .env.');
  process.exit(1);
}

const supabase = createClient(url, serviceRole);
const emailNormalized = email.trim().toLowerCase();

let user = null;
for (let page = 1; page <= 100; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
  if (error) throw error;
  user = data.users.find((item) => item.email?.trim().toLowerCase() === emailNormalized) ?? null;
  if (user || data.users.length < 100) break;
}

if (!user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: emailNormalized,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  user = data.user;
} else {
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    email: emailNormalized,
    password,
    email_confirm: true,
  });
  if (error) throw error;
}

const { error: staffError } = await supabase
  .from('staff_members')
  .upsert({ user_id: user.id, full_name: 'RBG Super Administrator', role: 'super_admin', is_active: true }, { onConflict: 'user_id' });
if (staffError) throw staffError;

const { data: verifiedStaff, error: verifyError } = await supabase
  .from('staff_members')
  .select('role,is_active')
  .eq('user_id', user.id)
  .maybeSingle();
if (verifyError) throw verifyError;
if (verifiedStaff?.role !== 'super_admin' || !verifiedStaff.is_active) {
  throw new Error('Super Admin role verification failed.');
}

console.log(`Verified Supabase Auth user and active super_admin role for ${emailNormalized}`);
