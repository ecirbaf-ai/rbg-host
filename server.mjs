import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN?.split(',') ?? true }));
app.use(express.json({ limit: '2mb' }));

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey)
  : null;

const normalizeRwandaPhone = (value) => {
  const cleaned = String(value || '').trim().replace(/[\s-]/g,'').replace(/^\+/, '');
  if(cleaned.startsWith('250')) {
    const national=`0${cleaned.slice(3)}`;
    return /^07\d{8}$/.test(national) && ['072','073','078','079'].includes(national.slice(0,3)) ? `+250${national.slice(1)}` : null;
  }
  if(cleaned.startsWith('0')) {
    return /^07\d{8}$/.test(cleaned) && ['072','073','078','079'].includes(cleaned.slice(0,3)) ? `+250${cleaned.slice(1)}` : null;
  }
  return null;
};
const isRwandaPhone = (value) => Boolean(normalizeRwandaPhone(value));

async function authorizeSuperAdmin(request) {
  if (!supabase || !anonKey) {
    return { status: 503, body: { error: 'backend_supabase_not_configured' } };
  }
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return { status: 401, body: { error: 'authorization_required' } };

  const authClient = createClient(supabaseUrl, anonKey);
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) {
    const status = authError?.status === 400 || authError?.status === 401 || authError?.status === 403 ? 401 : 503;
    return { status, body: { error: status === 401 ? 'invalid_session' : 'supabase_auth_unavailable' } };
  }

  const { data: staff, error: staffError } = await supabase
    .from('staff_members')
    .select('role,is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .eq('role', 'super_admin')
    .maybeSingle();
  if (staffError) {
    const status = staffError.code === 'PGRST116' || (staffError.status && staffError.status < 500) ? 500 : 503;
    return { status, body: { error: status === 500 ? 'admin_role_schema_error' : 'supabase_database_unavailable' } };
  }
  if (!staff) return { status: 403, body: { error: 'super_admin_required' } };
  return { status: 200, user };
}

async function requireAdmin(request, response, next) {
  try {
    const authorization = await authorizeSuperAdmin(request);
    if (authorization.status !== 200) return response.status(authorization.status).json(authorization.body);
    request.adminUser = authorization.user;
    return next();
  } catch (error) {
    console.error('[RBG admin authorization error]', error);
    return response.status(503).json({ error: 'supabase_unavailable' });
  }
}

async function sendVerificationEmail(payment) {
  const text = [
    'RBG New Year Gifts 2027 - MoMo verification request',
    `Player: ${payment.player_name}`,
    `Phone: ${payment.phone}`,
    `Tier: ${payment.tier} RWF`,
    `Amount: ${payment.amount_rwf} RWF`,
    `MoMo Transaction ID: ${payment.momo_transaction_id}`,
    `Screenshot: ${payment.screenshot_url || 'Not provided'}`,
  ].join('\n');

  const smtpHost = process.env.SMTP_HOST;
  if (!smtpHost) {
    console.info('[RBG verification email]', text);
    return { delivered: false, devLog: true };
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    } : undefined,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'RBG Gifts <no-reply@localhost>',
    to: 'reberoremy@gmail.com',
    subject: `RBG MoMo verification - ${payment.momo_transaction_id}`,
    text,
  });
  return { delivered: true, devLog: false };
}

async function sendPaymentStatusEmail(payment, status) {
  const subject = `RBG MoMo ${status.toLowerCase()} - ${payment.momo_transaction_id}`;
  const text = [
    `RBG New Year Gifts 2027 — MoMo payment ${status.toLowerCase()}`,
    `Player: ${payment.player_name}`,
    `Phone: ${payment.phone}`,
    `Tier: ${payment.tier} RWF`,
    `MoMo Transaction ID: ${payment.momo_transaction_id}`,
  ].join('\n');

  const smtpHost = process.env.SMTP_HOST;
  if (!smtpHost) {
    console.info(`[RBG ${status} email]`, text);
    return { delivered: false, devLog: true };
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'RBG Gifts <no-reply@localhost>',
    to: 'reberoremy@gmail.com',
    subject,
    text,
  });
  return { delivered: true, devLog: false };
}

app.get('/api/health', async (_request, response) => {
  if (!supabase || !anonKey || !supabaseUrl) {
    return response.status(503).json({ ok: false, error: 'backend_supabase_not_configured', databaseConfigured: false });
  }
  try {
    const [databaseResult, authResult] = await Promise.all([
      supabase.from('staff_members').select('id').limit(1),
      fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: anonKey } }),
    ]);
    if (databaseResult.error) {
      const status = databaseResult.error.status && databaseResult.error.status < 500 ? 500 : 503;
      return response.status(status).json({
        ok: false,
        error: status === 500 ? 'database_schema_unavailable' : 'supabase_database_unavailable',
        databaseConfigured: true,
        checks: { database: 'unavailable', auth: authResult.ok ? 'reachable' : 'unavailable' },
      });
    }
    if (!authResult.ok) {
      return response.status(authResult.status >= 500 ? 503 : 500).json({
        ok: false,
        error: 'supabase_auth_unavailable',
        databaseConfigured: true,
        checks: { database: 'reachable', auth: 'unavailable' },
      });
    }
    return response.json({ ok: true, databaseConfigured: true, checks: { database: 'reachable', auth: 'reachable' } });
  } catch (error) {
    console.error('[RBG health check failed]', error);
    return response.status(503).json({ ok: false, error: 'supabase_database_unavailable', databaseConfigured: true });
  }
});

app.get('/api/admin/session', async (request, response) => {
  try {
    const authorization = await authorizeSuperAdmin(request);
    if (authorization.status !== 200) return response.status(authorization.status).json(authorization.body);
    return response.json({ ok: true, role: 'super_admin', email: authorization.user.email });
  } catch (error) {
    console.error('[RBG admin session check failed]', error);
    return response.status(503).json({ error: 'supabase_unavailable' });
  }
});

app.get('/api/gifts', async (_request, response) => {
  if (!supabase) return response.status(503).json({ error: 'backend_database_not_configured' });
  const { data, error } = await supabase
    .from('gift_products')
    .select('id,name,description,category,product_code,tier,cost_rwf,stock_quantity,image_url,approved,collection_location')
    .eq('approved', true)
    .gt('stock_quantity', 0)
    .not('image_url', 'is', null)
    .order('tier')
    .order('name');
  if (error) return response.status(400).json({ error: error.message });
  response.json({ gifts: data });
});

app.post('/api/payments/verify-request', async (request, response) => {
  if (!supabase) return response.status(503).json({ error: 'backend_database_not_configured' });
  const { playerName, phone, tier, momoTransactionId, screenshotUrl } = request.body ?? {};
  const normalizedPhone = normalizeRwandaPhone(phone);
  if (!playerName || !normalizedPhone) {
    return response.status(400).json({ error: 'invalid_player_or_phone' });
  }
  if (![500, 1000, 2000].includes(Number(tier))) {
    return response.status(400).json({ error: 'invalid_tier' });
  }
  if (!momoTransactionId || String(momoTransactionId).trim().length < 4) {
    return response.status(400).json({ error: 'momo_transaction_id_required' });
  }
  const transactionId = String(momoTransactionId).trim().toUpperCase();
  const { data: existing } = await supabase
    .from('payment_requests')
    .select('id')
    .eq('momo_transaction_id', transactionId)
    .maybeSingle();
  if (existing) return response.status(409).json({ error: 'duplicate_momo_transaction_id' });

  const payment = {
    player_name: String(playerName).trim(),
    phone: normalizedPhone,
    tier: Number(tier),
    momo_transaction_id: transactionId,
    screenshot_url: screenshotUrl ? String(screenshotUrl).trim() : null,
    amount_rwf: Number(tier),
  };
  const { data, error } = await supabase
    .from('payment_requests')
    .insert(payment)
    .select('id,player_name,phone,tier,momo_transaction_id,amount_rwf,status,created_at')
    .single();
  if (error) return response.status(400).json({ error: error.message });
  let email;
  try {
    email = await sendVerificationEmail(payment);
  } catch (emailError) {
    console.error('[RBG verification email failed]', emailError);
    email = { delivered: false, error: 'email_delivery_failed' };
  }
  response.status(201).json({ payment: data, email });
});

app.post('/api/admin/payments/:id/approve', requireAdmin, async (request, response) => {
  const { id } = request.params;
  const { data: payment, error } = await supabase
    .from('payment_requests')
    .select('*')
    .eq('id', id)
    .eq('status', 'PENDING')
    .single();
  if (error || !payment) return response.status(404).json({ error: 'pending_payment_not_found' });

  let spinCode;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    spinCode = `RBG${String(Math.floor(100000 + Math.random() * 900000))}`;
    const { data, error: codeError } = await supabase
      .from('spin_codes')
      .insert({
        code: spinCode,
        tier: payment.tier,
        payment_request_id: payment.id,
        status: 'ACTIVE',
      })
      .select('code')
      .maybeSingle();
    if (!codeError) break;
  }
  if (!spinCode) return response.status(409).json({ error: 'could_not_issue_spin_code' });

  const { error: updateError } = await supabase
    .from('payment_requests')
    .update({
      status: 'APPROVED',
      reviewed_by: request.adminUser.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (updateError) return response.status(400).json({ error: updateError.message });
  let email;
  try {
    email = await sendPaymentStatusEmail(payment, 'APPROVED');
  } catch (emailError) {
    console.error('[RBG approval email failed]', emailError);
    email = { delivered: false, error: 'email_delivery_failed' };
  }
  response.json({ payment: { ...payment, status: 'APPROVED' }, spinCode, email });
});

app.post('/api/admin/payments/:id/reject', requireAdmin, async (request, response) => {
  const { note } = request.body ?? {};
  const { data, error } = await supabase
    .from('payment_requests')
    .update({
      status: 'REJECTED',
      reviewed_by: request.adminUser.id,
      reviewed_at: new Date().toISOString(),
      review_note: note ? String(note).trim() : null,
    })
    .eq('id', request.params.id)
    .eq('status', 'PENDING')
    .select('*')
    .maybeSingle();
  if (error || !data) return response.status(404).json({ error: 'pending_payment_not_found' });
  let email;
  try {
    email = await sendPaymentStatusEmail(data, 'REJECTED');
  } catch (emailError) {
    console.error('[RBG rejection email failed]', emailError);
    email = { delivered: false, error: 'email_delivery_failed' };
  }
  response.json({ payment: data, email });
});

app.get('/api/admin/payments', requireAdmin, async (_request, response) => {
  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return response.status(400).json({ error: error.message });
  response.json({ payments: data });
});

app.post('/api/spins/execute', async (request, response) => {
  if (!supabase) return response.status(503).json({ error: 'backend_database_not_configured' });
  const code = String(request.body?.code || '').trim().toUpperCase();
  if (!code) return response.status(400).json({ error: 'spin_code_required' });
  const { data, error } = await supabase.rpc('execute_paid_spin', { p_code: code });
  if (error) return response.status(400).json({ error: error.message });
  const result = data;
  if (result?.error) return response.status(409).json(result);
  response.json(result);
});

app.get('/api/admin/metrics', requireAdmin, async (_request, response) => {
  const [payments, history] = await Promise.all([
    supabase.from('payment_requests').select('tier,amount_rwf,status'),
    supabase.from('spin_history').select('outcome,gift_id,gift_products(cost_rwf)').eq('outcome', 'WIN'),
  ]);
  const approved = (payments.data ?? []).filter((item) => item.status === 'APPROVED');
  const deposits = approved.reduce((sum, item) => sum + item.amount_rwf, 0);
  const awardedCost = (history.data ?? []).reduce((sum, item) =>
    sum + (Array.isArray(item.gift_products) ? item.gift_products[0]?.cost_rwf ?? 0 : item.gift_products?.cost_rwf ?? 0), 0);
  response.json({
    deposits,
    awardedCost,
    netProfit: deposits - awardedCost,
    marginPercent: deposits ? ((deposits - awardedCost) / deposits) * 100 : 0,
  });
});

app.get('/api/admin/gifts', requireAdmin, async (_request, response) => {
  const { data, error } = await supabase.from('gift_products').select('*').order('tier').order('name');
  if (error) return response.status(400).json({ error: error.message });
  response.json({ gifts: data });
});

app.post('/api/admin/gifts', requireAdmin, async (request, response) => {
  const gift = request.body ?? {};
  if (![500, 1000, 2000].includes(Number(gift.tier))) return response.status(400).json({ error: 'invalid_tier' });
  const { data, error } = await supabase.from('gift_products').insert({
    name: gift.name,
    description: gift.description || '',
    category: gift.category || 'Other products',
    product_code: gift.product_code,
    selling_price_rwf: Number(gift.tier),
    tier: Number(gift.tier),
    cost_rwf: Number(gift.cost_rwf || 0),
    stock_quantity: Number(gift.stock_quantity || 0),
    image_url: gift.image_url,
    approved: Boolean(gift.approved),
    profit_multiplier: Number(gift.profit_multiplier || 100),
    margin_floor_rwf: Number(gift.margin_floor_rwf || 0),
    max_cost_percent: Number(gift.max_cost_percent || 40),
    collection_location: gift.collection_location || 'RBG Gift Centre',
    is_available: true,
  }).select('*').single();
  if (error) return response.status(400).json({ error: error.message });
  response.status(201).json({ gift: data });
});

app.put('/api/admin/gifts/:id', requireAdmin, async (request, response) => {
  const allowed = ['name','description','category','product_code','cost_rwf','stock_quantity','image_url','approved','profit_multiplier','margin_floor_rwf','max_cost_percent','collection_location','tier'];
  const patch = {};
  for (const key of allowed) if (Object.prototype.hasOwnProperty.call(request.body ?? {}, key)) patch[key] = request.body[key];
  if (patch.tier) patch.selling_price_rwf = Number(patch.tier);
  const { data, error } = await supabase.from('gift_products').update(patch).eq('id', request.params.id).select('*').maybeSingle();
  if (error || !data) return response.status(400).json({ error: error?.message || 'gift_not_found' });
  response.json({ gift: data });
});

app.delete('/api/admin/gifts/:id', requireAdmin, async (request, response) => {
  const { error } = await supabase.from('gift_products').update({ approved:false,is_available:false,stock_quantity:0 }).eq('id', request.params.id);
  if (error) return response.status(400).json({ error: error.message });
  response.json({ archived: true });
});

app.get('/api/admin/rules', requireAdmin, async (_request, response) => {
  const { data, error } = await supabase.from('spin_rules').select('*').eq('id',1).single();
  if (error) return response.status(400).json({ error: error.message });
  response.json({ rules: data });
});

app.put('/api/admin/rules', requireAdmin, async (request, response) => {
  const patch = { ...request.body, updated_at: new Date().toISOString() };
  const { data, error } = await supabase.from('spin_rules').update(patch).eq('id',1).select('*').single();
  if (error) return response.status(400).json({ error: error.message });
  response.json({ rules: data });
});

app.get('/api/admin/claims', requireAdmin, async (_request, response) => {
  const { data, error } = await supabase
    .from('claims')
    .select('*,gift_products(name,image_url)')
    .order('created_at',{ascending:false});
  if (error) return response.status(400).json({ error: error.message });
  response.json({ claims: data });
});

app.put('/api/admin/claims/:code', requireAdmin, async (request, response) => {
  const status = request.body?.status;
  if (!['PENDING_PICKUP','DELIVERED','CANCELLED'].includes(status)) {
    return response.status(400).json({ error: 'invalid_claim_status' });
  }
  const patch = { status, delivered_at: status === 'DELIVERED' ? new Date().toISOString() : null };
  const { data, error } = await supabase.from('claims').update(patch).eq('claim_code', request.params.code).select('*').maybeSingle();
  if (error || !data) return response.status(400).json({ error: error?.message || 'claim_not_found' });
  response.json({ claim: data });
});

app.get('/api/admin/claims/export.csv', requireAdmin, async (_request, response) => {
  const { data, error } = await supabase.from('claims').select('claim_code,player_name,phone,status,created_at,delivered_at');
  if (error) return response.status(400).json({ error: error.message });
  const rows = [['claim_code','player_name','phone','status','created_at','delivered_at'], ...(data ?? []).map((row) => [row.claim_code,row.player_name,row.phone,row.status,row.created_at,row.delivered_at || ''])];
  const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
  response.setHeader('Content-Type','text/csv');
  response.setHeader('Content-Disposition','attachment; filename="rbg_claims.csv"');
  response.send(csv);
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`RBG Express API listening on port ${port}`));
