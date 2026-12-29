const { json, issueToken, scraperUrl } = require('./_auth');
const TTL = 1000 * 60 * 60 * 24 * 14;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  const secret = process.env.ARKPLAY_STREAM_SECRET;
  if (!secret) return json(500, { error: 'Server not configured' });
  let passphrase;
  try { ({ passphrase } = JSON.parse(event.body || '{}')); } catch { return json(400, { error: 'Invalid request' }); }
  const code = typeof passphrase === 'string' ? passphrase.trim() : '';
  if (!/^\d{4}$/.test(code)) return json(400, { error: 'Enter the four-digit code.' });
  try {
    const response = await fetch(scraperUrl('/api/v2/stream-unlock/claim'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(15000) });
    const claim = await response.json();
    if (!response.ok || claim.success !== true) return json(response.status, { error: claim.error || 'That code is invalid, used, or expired.' });
  } catch { return json(502, { error: 'Could not reach the unlock server.' }); }
  const expiresAt = Date.now() + TTL;
  return json(200, { token: issueToken({ expiresAt }, secret), expiresAt });
};
