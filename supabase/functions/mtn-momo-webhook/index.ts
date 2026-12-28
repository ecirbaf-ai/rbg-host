import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  try {
    const webhookSecret = Deno.env.get('MTN_MOMO_WEBHOOK_SECRET');
    if (!webhookSecret) return new Response('Webhook secret not configured', { status: 503 });
    if (request.headers.get('X-RBG-Webhook-Secret') !== webhookSecret) {
      return new Response('Unauthorized', { status: 401 });
    }

    const callback = await request.json();
    const providerReference = callback.referenceId ?? callback.reference_id;
    if (!providerReference) return new Response('Missing provider reference', { status: 400 });

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const apiUser = Deno.env.get('MTN_MOMO_API_USER');
    const apiKey = Deno.env.get('MTN_MOMO_API_KEY');
    const subscriptionKey = Deno.env.get('MTN_MOMO_SUBSCRIPTION_KEY');
    const targetEnvironment = Deno.env.get('MTN_MOMO_TARGET_ENVIRONMENT') ?? 'sandbox';
    const baseUrl = Deno.env.get('MTN_MOMO_BASE_URL') ?? (targetEnvironment === 'production'
      ? 'https://proxy.mtnapi.com'
      : 'https://sandbox.mtn.com');
    if (!supabaseUrl || !serviceRoleKey || !apiUser || !apiKey || !subscriptionKey) {
      return new Response('Payment credentials not configured', { status: 503 });
    }

    const tokenResponse = await fetch(`${baseUrl}/collection/token/`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`${apiUser}:${apiKey}`)}`,
        'Ocp-Apim-Subscription-Key': subscriptionKey,
      },
    });
    if (!tokenResponse.ok) return new Response('Could not authenticate provider', { status: 502 });
    const token = await tokenResponse.json();
    const verifyResponse = await fetch(`${baseUrl}/collection/v1_0/requesttopay/${providerReference}`, {
      headers: {
        'Authorization': `Bearer ${token.access_token}`,
        'X-Target-Environment': targetEnvironment,
        'Ocp-Apim-Subscription-Key': subscriptionKey,
      },
    });
    if (!verifyResponse.ok) return new Response('Could not verify provider transaction', { status: 502 });
    const verified = await verifyResponse.json();

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: payment } = await admin
      .from('payment_transactions')
      .select('order_id, amount_rwf')
      .eq('provider_tx_id', providerReference)
      .maybeSingle();
    if (!payment?.order_id) return new Response('Unknown transaction', { status: 404 });
    if (Number(verified.amount) !== payment.amount_rwf || verified.currency !== 'RWF') {
      await admin.from('payment_transactions').update({ status: 'failed', reconciliation_status: 'disputed', updated_at: new Date().toISOString() }).eq('provider_tx_id', providerReference);
      return new Response('Amount or currency mismatch', { status: 409 });
    }

    const statusMap: Record<string, string> = {
      SUCCESSFUL: 'successful',
      FAILED: 'failed',
      PENDING: 'pending',
      EXPIRED: 'expired',
      CANCELLED: 'cancelled',
    };
    const paymentStatus = statusMap[String(verified.status).toUpperCase()] ?? 'failed';
    await admin.from('payment_transactions').update({
      status: paymentStatus,
      verified: paymentStatus === 'successful',
      reconciliation_status: paymentStatus === 'successful' ? 'matched' : 'pending',
      updated_at: new Date().toISOString(),
    }).eq('provider_tx_id', providerReference);

    if (paymentStatus === 'successful') {
      await admin.from('orders').update({
        payment_status: 'successful',
        order_status: 'paid',
        updated_at: new Date().toISOString(),
      }).eq('id', payment.order_id);
      const receiptNumber = `RBG-RCPT-${crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
      await admin.from('receipts').upsert({ order_id: payment.order_id, receipt_number: receiptNumber }, { onConflict: 'order_id' });
    } else if (paymentStatus === 'failed' || paymentStatus === 'expired' || paymentStatus === 'cancelled') {
      await admin.from('orders').update({
        payment_status: paymentStatus,
        order_status: 'cancelled',
        updated_at: new Date().toISOString(),
      }).eq('id', payment.order_id);
      const { data: items } = await admin
        .from('order_items')
        .select('product_id, quantity')
        .eq('order_id', payment.order_id);
      for (const item of items ?? []) {
        const { data: product } = await admin
          .from('gift_products')
          .select('stock_quantity')
          .eq('id', item.product_id)
          .single();
        if (product) {
          await admin.from('gift_products').update({
            stock_quantity: product.stock_quantity + item.quantity,
            updated_at: new Date().toISOString(),
          }).eq('id', item.product_id);
        }
      }
    }
    return new Response('OK');
  } catch {
    return new Response('Webhook processing failed', { status: 400 });
  }
});
