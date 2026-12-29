const { json, validToken, scraperUrl } = require('./_auth');

exports.handler = async (event) => {
  const secret = process.env.ARKPLAY_STREAM_SECRET;
  if (!secret) return json(500, { error: 'Server not configured' });
  if (!validToken((event.queryStringParameters || {}).token, secret)) return json(401, { error: 'Unauthorized' });
  try {
    const response = await fetch(scraperUrl('/api/v2/providers'), { signal: AbortSignal.timeout(15000) });
    return json(response.status, await response.json());
  } catch { return json(502, { error: 'Upstream scraper request failed' }); }
};
