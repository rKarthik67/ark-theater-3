const { json, validToken, scraperUrl } = require('./_auth');

exports.handler = async (event) => {
  const secret = process.env.ARKPLAY_STREAM_SECRET, params = event.queryStringParameters || {};
  if (!secret) return json(500, { error: 'Server not configured' });
  if (!validToken(params.token, secret)) return json(401, { error: 'Unauthorized' });
  if (!/^\d+$/.test(params.tmdbId || '')) return json(400, { error: 'Missing or invalid tmdbId' });
  if ((params.season !== undefined) !== (params.episode !== undefined)) return json(400, { error: 'season and episode must both be provided, or neither' });
  const url = scraperUrl('/api/v2/subtitles'); url.searchParams.set('tmdbId', params.tmdbId);
  if (params.season !== undefined) { url.searchParams.set('season', params.season); url.searchParams.set('episode', params.episode); }
  try { const response = await fetch(url, { signal: AbortSignal.timeout(15000) }); return json(response.status, await response.json()); }
  catch { return json(502, { error: 'Upstream scraper request failed' }); }
};
