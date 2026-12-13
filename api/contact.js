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

  const { name = '', email = '', topic = 'general', message = '' } = req.body || {};
  const cleanName = String(name).trim().slice(0, 120);
  const cleanEmail = String(email).trim().toLowerCase().slice(0, 160);
  const cleanTopic = String(topic).trim().slice(0, 80);
  const cleanMessage = String(message).trim().slice(0, 4000);

  if (!cleanName || !cleanEmail || !EMAIL_RE.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid name and email address.' });
  }

  const fromAddress = process.env.RESEND_FROM_EMAIL || 'APO Ministries <onboarding@resend.dev>';
  const recipient = process.env.CONTACT_RECIPIENT_EMAIL || 'info@apo.com.ng';
  const topicLabels = {
    general: 'General Enquiry / Prayer Request',
    'faith-clinic': 'Faith Clinic & Pastoral Counselling',
    music: 'APO Music / Book Enquiry',
    wec: 'Women Equipped Conference (WEC)',
  };
  const topicLabel = topicLabels[cleanTopic] || cleanTopic;

  const resend = new Resend(apiKey);
  const idempotencyKey = `contact-${crypto
    .createHash('sha256')
    .update(`${cleanEmail}|${topicLabel}|${cleanMessage}|${Math.floor(Date.now() / 60000)}`)
    .digest('hex')
    .slice(0, 24)}`;

  const html = `
    <div style="font-family: Georgia, serif; background:#faf5ee; padding:32px; color:#142022;">
      <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e5dad4; padding:32px;">
        <p style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#936e6c; margin:0 0 8px;">APO Ministries &middot; Contact Form</p>
        <h2 style="font-size:26px; font-weight:500; margin:0 0 24px; color:#603d3b;">${escapeHtml(topicLabel)}</h2>
        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:15px; line-height:1.6; margin:0 0 12px;">
          <strong>From:</strong> ${escapeHtml(cleanName)} (${escapeHtml(cleanEmail)})
        </p>
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:15px; line-height:1.65; padding:18px; background:#faf5ee; border-left:2px solid #936e6c; white-space:pre-wrap;">
${escapeHtml(cleanMessage || '(No message provided)')}
        </div>
        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:12px; color:#735957; margin:24px 0 0;">
          Reply directly to this email to respond to ${escapeHtml(cleanName)}.
        </p>
      </div>
    </div>
  `;

  const { data, error } = await sendWithRetry(
    resend,
    {
      from: fromAddress,
      to: [recipient],
      replyTo: cleanEmail,
      subject: `[APO Ministries] ${topicLabel} — ${cleanName}`,
      html,
    },
    idempotencyKey
  );

  if (error) {
    console.error('[Resend contact error]', error);
    return res.status(502).json({
      error: error.message || 'Unable to deliver your message right now. Please try again shortly.',
    });
  }

  console.log('[Resend contact sent]', data?.id);

  // If a custom domain is verified (not onboarding@resend.dev), send a warm receipt to the sender
  if (!fromAddress.includes('onboarding@resend.dev')) {
    const receiptKey = `contact-receipt-${idempotencyKey}`;
    const receiptHtml = `
      <div style="font-family: Georgia, serif; background:#faf5ee; padding:32px; color:#142022;">
        <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e5dad4; padding:32px;">
          <p style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#936e6c; margin:0 0 8px;">APO Ministries &amp; TGCI</p>
          <h2 style="font-size:26px; font-weight:500; margin:0 0 18px; color:#603d3b;">We have received your message</h2>
          <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:15px; line-height:1.65;">
            Dear ${escapeHtml(cleanName)},<br><br>
            Thank you for reaching out to APO Ministries &amp; The Gardener&rsquo;s Church International regarding <strong>${escapeHtml(topicLabel)}</strong>. Our ministry team has received your note and will respond shortly.
          </p>
          <p style="font-family: Georgia, serif; font-style:italic; font-size:16px; color:#936e6c; margin-top:24px;">
            Bringing the Total Gospel to the Total Man &mdash; from seed to harvest.
          </p>
        </div>
      </div>
    `;
    const receipt = await sendWithRetry(
      resend,
      {
        from: fromAddress,
        to: [cleanEmail],
        subject: 'Thank you for contacting APO Ministries',
        html: receiptHtml,
      },
      receiptKey
    );
    if (receipt.error) {
      console.warn('[Resend contact receipt skipped]', receipt.error);
    }
  }

  return res.status(200).json({ ok: true, id: data?.id });
}
