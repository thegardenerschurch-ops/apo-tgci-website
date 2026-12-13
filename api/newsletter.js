import { Resend } from 'resend';
import crypto from 'node:crypto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendWithRetry(resend, payload, idempotencyKey) {
  let attempt = 0;
  while (attempt < 3) {
    attempt += 1;
    try {
      const result = await resend.emails.send(payload, { idempotencyKey });
      if (!result.error) return result;
      const status = result.error.statusCode || 0;
      if (status === 429 || status >= 500) {
        await new Promise((r) => setTimeout(r, attempt * 600));
        continue;
      }
      return result;
    } catch (err) {
      if (attempt >= 3) {
        return { data: null, error: { message: err?.message || 'Network error contacting Resend' } };
      }
      await new Promise((r) => setTimeout(r, attempt * 600));
    }
  }
  return { data: null, error: { message: 'Unable to send email after retries' } };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'RESEND_API_KEY is not configured on the server.' });
  }

  const { email = '' } = req.body || {};
  const cleanEmail = String(email).trim().toLowerCase().slice(0, 160);

  if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const fromAddress = process.env.RESEND_FROM_EMAIL || 'APO Ministries <onboarding@resend.dev>';
  const recipient = process.env.CONTACT_RECIPIENT_EMAIL || 'info@apo.com.ng';
  const isCustomDomain = !fromAddress.includes('onboarding@resend.dev');

  const resend = new Resend(apiKey);
  const idempotencyKey = `newsletter-${crypto
    .createHash('sha256')
    .update(`${cleanEmail}|${Math.floor(Date.now() / 60000)}`)
    .digest('hex')
    .slice(0, 24)}`;

  const toAddress = isCustomDomain ? cleanEmail : recipient;
  const subject = isCustomDomain
    ? 'Welcome to APO Ministries Updates'
    : `[APO Ministries] New Newsletter Subscriber — ${cleanEmail}`;

  const html = isCustomDomain
    ? `
      <div style="font-family: Georgia, serif; background:#faf5ee; padding:32px; color:#142022;">
        <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e5dad4; padding:32px;">
          <p style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#936e6c; margin:0 0 8px;">APO Ministries &amp; TGCI</p>
          <h2 style="font-size:26px; font-weight:500; margin:0 0 18px; color:#603d3b;">Welcome to our community</h2>
          <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:15px; line-height:1.65;">
            Thank you for subscribing to APO Ministries updates. You will receive news on worship releases in APO Music, upcoming services at The Gardener&rsquo;s Church International, and Women Equipped Conference gatherings.
          </p>
          <p style="font-family: Georgia, serif; font-style:italic; font-size:16px; color:#936e6c; margin-top:24px;">
            Bringing the Total Gospel to the Total Man &mdash; from seed to harvest.
          </p>
        </div>
      </div>
    `
    : `
      <div style="font-family: Georgia, serif; background:#faf5ee; padding:32px; color:#142022;">
        <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e5dad4; padding:32px;">
          <p style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#936e6c; margin:0 0 8px;">APO Ministries &middot; Newsletter</p>
          <h2 style="font-size:24px; font-weight:500; margin:0 0 16px; color:#603d3b;">New Newsletter Subscriber</h2>
          <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:15px; line-height:1.6;">
            <strong>Email:</strong> ${escapeHtml(cleanEmail)}
          </p>
        </div>
      </div>
    `;

  const { data, error } = await sendWithRetry(
    resend,
    {
      from: fromAddress,
      to: [toAddress],
      subject,
      html,
    },
    idempotencyKey
  );

  if (error) {
    console.error('[Resend newsletter error]', error);
    return res.status(502).json({
      error: error.message || 'Unable to process your subscription right now.',
    });
  }

  console.log('[Resend newsletter sent]', data?.id);
  return res.status(200).json({ ok: true, id: data?.id });
}
