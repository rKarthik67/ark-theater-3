const { json, validToken, scraperUrl } = require('./_auth');

exports.handler = async (event) => {
  const secret = process.env.ARKPLAY_STREAM_SECRET, params = event.queryStringParameters || {};
  if (!secret) return json(500, { error: 'Server not configured' });
  if (!validToken(params.token, secret)) return json(401, { error: 'Unauthorized' });
  const { type, tmdbId, season, episode, provider } = params;
  if (!['movie', 'tv'].includes(type) || !/^\d+$/.test(tmdbId || '')) return json(400, { error: 'Missing or invalid parameters' });
  if (type === 'tv' && (!/^\d+$/.test(season || '') || !/^\d+$/.test(episode || ''))) return json(400, { error: 'Missing or invalid season/episode' });
  if (!provider) return json(400, { error: 'Missing provider parameter' });
  const url = scraperUrl(type === 'tv' ? '/api/v2/stream-tv' : '/api/v2/stream-movie');
  url.searchParams.set('tmdbId', tmdbId); url.searchParams.set('provider', provider); url.searchParams.set('client', 'browser');
  if (type === 'tv') { url.searchParams.set('season', season); url.searchParams.set('episode', episode); }
  try { const response = await fetch(url, { signal: AbortSignal.timeout(45000) }); return json(response.status, await response.json()); }
  catch { return json(502, { error: 'Upstream scraper request failed' }); }
};
