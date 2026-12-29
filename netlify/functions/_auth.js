const crypto = require('crypto');

exports.json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

exports.validToken = (token, secret) => {
  if (!token || typeof token !== 'string') return false;
  const [data, signature] = token.split('.');
  if (!data || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const actualBytes = Buffer.from(signature), expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(actualBytes, expectedBytes)) return false;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
    return typeof payload.expiresAt === 'number' && payload.expiresAt > Date.now();
  } catch { return false; }
};

exports.issueToken = (payload, secret) => {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${crypto.createHmac('sha256', secret).update(data).digest('base64url')}`;
};

exports.scraperUrl = (path) => new URL(path, process.env.ARKSCRAPER_BASE_URL || 'https://arkscraper.duckdns.org');
