import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const apiUser = Deno.env.get('MTN_MOMO_API_USER');
    const apiKey = Deno.env.get('MTN_MOMO_API_KEY');
    const subscriptionKey = Deno.env.get('MTN_MOMO_SUBSCRIPTION_KEY');
    const targetEnvironment = Deno.env.get('MTN_MOMO_TARGET_ENVIRONMENT') ?? 'sandbox';
    const baseUrl = Deno.env.get('MTN_MOMO_BASE_URL') ?? (targetEnvironment === 'production'
      ? 'https://proxy.mtnapi.com'
      : 'https://sandbox.mtn.com');
    if (!supabaseUrl || !serviceRoleKey) throw new Error('Supabase edge secrets are missing');
    if (!apiUser || !apiKey || !subscriptionKey) {
      return new Response(JSON.stringify({
        error: 'live_payment_not_configured',
        missing: ['MTN_MOMO_API_USER', 'MTN_MOMO_API_KEY', 'MTN_MOMO_SUBSCRIPTION_KEY'],
      }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) throw new Error('Authorization required');
    const anonClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey);
    const { data: { user }, error: userError } = await anonClient.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) throw new Error('Invalid customer session');

    const body = await request.json();
    const orderId = body.order_id as string;
    const idempotencyKey = body.idempotency_key as string;
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, order_number, customer_phone, total_rwf, idempotency_key, customer_id')
      .eq('id', orderId)
      .eq('idempotency_key', idempotencyKey)
      .single();
    if (orderError || !order) throw new Error('Order not found');

    const { data: profile } = await admin.from('customer_profiles').select('user_id').eq('id', order.customer_id).single();
    if (!profile || profile.user_id !== user.id) throw new Error('Forbidden');

    const { data: existing } = await admin
      .from('payment_transactions')
      .select('provider_tx_id, status')
      .eq('order_id', orderId)
      .maybeSingle();
    if (existing?.provider_tx_id && existing.status === 'pending') {
      return new Response(JSON.stringify({ status: 'pending', provider_tx_id: existing.provider_tx_id }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const tokenResponse = await fetch(`${baseUrl}/collection/token/`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`${apiUser}:${apiKey}`)}`,
        'Ocp-Apim-Subscription-Key': subscriptionKey,
      },
    });
    if (!tokenResponse.ok) throw new Error(`MTN token request failed: ${tokenResponse.status}`);
    const token = await tokenResponse.json();

    const providerReference = crypto.randomUUID();
    const paymentResponse = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token.access_token}`,
        'X-Reference-Id': providerReference,
        'X-Target-Environment': targetEnvironment,
        'Ocp-Apim-Subscription-Key': subscriptionKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(order.total_rwf),
        currency: 'RWF',
        externalId: order.order_number,
        payer: { partyIdType: 'MSISDN', partyId: order.customer_phone.replace('+', '') },
        payerMessage: `RBG New Year Gifts 2027 — ${order.order_number}`,
        payeeNote: 'RBG New Year Gifts 2027 purchase',
      }),
    });
    if (!paymentResponse.ok) throw new Error(`MTN requesttopay failed: ${paymentResponse.status}`);

    await admin.from('payment_transactions').update({
      status: 'pending',
      provider_tx_id: providerReference,
      updated_at: new Date().toISOString(),
    }).eq('order_id', orderId);

    return new Response(JSON.stringify({ status: 'pending', provider_tx_id: providerReference }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Payment request failed' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
