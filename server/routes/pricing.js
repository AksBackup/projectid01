/**
 * /api/pricing
 *
 * Proxies pricing updates to the Cashfree payment server.
 * The ADMIN_API_KEY never leaves the server — it's never sent to the browser.
 *
 * ENV VARS required (add to your .env):
 *   CASHFREE_SERVER_URL      e.g. https://your-payment-server.onrender.com
 *   CASHFREE_SERVER_ADMIN_KEY  The ADMIN_API_KEY you set on the payment server
 */

const express     = require('express');
const router      = express.Router();
const requireAuth = require('../middleware/auth');
const admin       = require('../firebase');

router.use(requireAuth);

const PRICE_KEYS = [
  'standard_monthly',
  'standard_quarterly',
  'standard_annual',
  'premium_monthly',
  'premium_quarterly',
  'premium_annual',
  'token_pack_price',
  'website_trial_price',
  'website_standard_price',
  'website_pro_price',
  'app_trial_price',
  'app_standard_price',
  'app_pro_price',
  'whatsapp_monthly_price',
  'whatsapp_annual_price',
  // PayPal-only USD price list. The payment server (services/pricing.js getPaypalUsd) charges these when set
  // and falls back to converting the INR price above when a field is empty.
  'paypal_standard_monthly', 'paypal_standard_quarterly', 'paypal_standard_annual',
  'paypal_premium_monthly',  'paypal_premium_quarterly',  'paypal_premium_annual',
  'paypal_token_pack_price',
  'paypal_website_trial', 'paypal_website_standard', 'paypal_website_pro',
  'paypal_app_trial', 'paypal_app_standard', 'paypal_app_pro',
  'paypal_whatsapp_monthly', 'paypal_whatsapp_annual',
  // Astric Voice (AI calling) minutes — INR list
  'voice_trial_price',
  'voice_trial_minutes',
  'voice_pack_price',
  'voice_pack_minutes',
  'voice_rate_per_min',
  'voice_min_recharge',
  'voice_trial_once',            // 0 or 1 — checked by the payment server
  // Astric Voice — PayPal (USD) list
  'paypal_voice_trial',
  'paypal_voice_pack',
  'paypal_voice_rate_per_min',
  'paypal_voice_min_recharge',
];
// Whole numbers: how many AI tokens ONE PayPal token pack contains (e.g. $5 -> 500 tokens).
const PAYPAL_INT_KEYS = ['paypal_token_pack_size'];

// ── GET /api/pricing ──────────────────────────────────────────────────────────
// Fetches current prices from the payment server's Firestore via /health or a
// dedicated endpoint. Since the payment server doesn't expose a GET /prices
// endpoint by default, we return the last-known values from a lightweight
// Firestore-mirroring strategy: the admin dashboard just caches prices locally
// via the POST response.
//
// For now we return an empty object and let the frontend start with blank fields
// (admin types in the prices they want to set). If you add a GET /pricing
// endpoint to the payment server in the future, proxy it here the same way.
router.get('/', async (req, res) => {
  try {
    const snap = await admin.firestore().collection('pricing_config').doc('plans').get();
    const data = snap.exists ? snap.data() : {};
    const prices = {};
    for (const k of [...PRICE_KEYS, ...PAYPAL_INT_KEYS, 'whatsapp_api_base_url', 'voice_api_base_url']) {
      if (data[k] !== undefined && data[k] !== null) prices[k] = data[k];
    }
    return res.json({ prices });
  } catch (err) {
    console.error('Pricing read error:', err.message);
    return res.json({ prices: {} });   // the page still works with blank fields
  }
});

// ── POST /api/pricing ─────────────────────────────────────────────────────────
// Validates the payload, then forwards it to the payment server's /update-pricing.
router.post('/', async (req, res) => {
  const serverUrl = process.env.CASHFREE_SERVER_URL;
  const adminKey  = process.env.CASHFREE_SERVER_ADMIN_KEY;

  if (!serverUrl || !adminKey) {
    return res.status(500).json({
      error: 'Payment server not configured. Set CASHFREE_SERVER_URL and CASHFREE_SERVER_ADMIN_KEY in .env',
    });
  }

  // Validate fields
  const payload = {};
  for (const key of PRICE_KEYS) {
    if (req.body[key] !== undefined) {
      const val = Number(req.body[key]);
      if (isNaN(val) || val < 0) {
        return res.status(400).json({ error: `${key} must be a non-negative number.` });
      }
      payload[key] = val;
    }
  }
  for (const key of PAYPAL_INT_KEYS) {
    if (req.body[key] !== undefined) {
      const n = Number(req.body[key]);
      if (!Number.isInteger(n) || n < 0) {
        return res.status(400).json({ error: `${key} must be a whole number (e.g. 500).` });
      }
      payload[key] = n;
    }
  }
  // Base URL of the deployed PHP WhatsApp backend — a string, not a price,
  // so it's validated/forwarded separately from PRICE_KEYS above.
  if (req.body.whatsapp_api_base_url !== undefined) {
    payload.whatsapp_api_base_url = String(req.body.whatsapp_api_base_url).trim();
  }
  // Base URL of the deployed Astric Voice (Python) backend — same treatment.
  if (req.body.voice_api_base_url !== undefined) {
    payload.voice_api_base_url = String(req.body.voice_api_base_url).trim();
  }

  if (Object.keys(payload).length === 0) {
    return res.status(400).json({ error: 'No valid price fields provided.' });
  }

  // Attach audit info
  payload.updatedBy = req.user?.email || 'admin';

  try {
    const upstream = await fetch(`${serverUrl}/update-pricing`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${adminKey}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      console.error('Payment server rejected pricing update:', data);
      return res.status(upstream.status).json({ error: data.error || 'Payment server error.' });
    }

    return res.json(data); // { success, updated, message }

  } catch (err) {
    console.error('Pricing proxy error:', err.message);
    return res.status(500).json({ error: `Could not reach payment server: ${err.message}` });
  }
});

module.exports = router;
