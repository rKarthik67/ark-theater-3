/* ARK Play: TMDB-powered discovery UI. Playback via ARK scraper sources/player embeds; "Where to watch" = TMDB/JustWatch providers. */
const DEFAULT_KEY = '5a917d25f7c40ac92b4317c99a46600d';
const API = 'https://api.themoviedb.org/3', IMG = 'https://image.tmdb.org/t/p';
const ARK_LANGUAGES = [
  ['', 'All Languages'], ['en', 'English'], ['ta', 'Tamil'], ['te', 'Telugu'], ['hi', 'Hindi'], ['ml', 'Malayalam'],
  ['kn', 'Kannada'], ['bn', 'Bengali'], ['mr', 'Marathi'], ['pa', 'Punjabi'], ['gu', 'Gujarati'], ['ur', 'Urdu'],
  ['ko', 'Korean'], ['ja', 'Japanese'], ['zh', 'Chinese'], ['ru', 'Russian'], ['tl', 'Tagalog'], ['vi', 'Vietnamese'],
  ['th', 'Thai'], ['id', 'Indonesian'], ['ms', 'Malay'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'],
  ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['sv', 'Swedish'], ['no', 'Norwegian'], ['da', 'Danish'],
  ['fi', 'Finnish'], ['pl', 'Polish'], ['cs', 'Czech'], ['hu', 'Hungarian'], ['ro', 'Romanian'], ['uk', 'Ukrainian'],
  ['el', 'Greek'], ['tr', 'Turkish'], ['ar', 'Arabic'], ['he', 'Hebrew'], ['fa', 'Persian'],
];
const YEARS = Array.from({ length: new Date().getFullYear() - 1949 }, (_, i) => new Date().getFullYear() - i);
const RATINGS = [9, 8, 7, 6, 5];
const SORT_GROUPS = {
  movie: [['popular', 'Popular'], ['top_rated', 'Top rated'], ['hidden_gems', 'Hidden gems'], ['newest', 'Newest'], ['in_theaters', 'In theaters'], ['upcoming', 'Upcoming']],
  tv: [['popular', 'Popular'], ['top_rated', 'Top rated'], ['hidden_gems', 'Hidden gems'], ['newest', 'Newest'], ['airing', 'Airing now'], ['upcoming', 'Upcoming']],
};
const CERTS = { movie: ['G', 'PG', 'PG-13', 'R'], tv: ['TV-Y', 'TV-PG', 'TV-14', 'TV-MA'] };
const LENGTHS = [['short', 'Under 90m', { lte: 89 }], ['medium', '90m – 2h', { gte: 90, lte: 120 }], ['long', 'Over 2h', { gte: 121 }]];
const CURATED_PROVIDERS = [8, 337, 9, 15, 1899, 350, 531, 386];
const STUDIOS = [['2', 'Disney'], ['3', 'Pixar'], ['420', 'Marvel Studios'], ['174', 'Warner Bros.'], ['33', 'Universal'], ['4', 'Paramount'], ['5', 'Sony Pictures'], ['41077', 'A24'], ['25', '20th Century Studios'], ['521', 'DreamWorks'], ['1632', 'Lionsgate']];
const COUNTRIES = [['US', 'United States'], ['GB', 'United Kingdom'], ['IN', 'India'], ['FR', 'France'], ['JP', 'Japan'], ['KR', 'South Korea'], ['CA', 'Canada'], ['DE', 'Germany'], ['CN', 'China'], ['ES', 'Spain']];
function sortParams(t, key) {
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const ago45 = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
  const dateField = t === 'tv' ? 'first_air_date' : 'primary_release_date';
  if (key === 'top_rated') return { sort_by: 'vote_average.desc', 'vote_count.gte': 200 };
  if (key === 'hidden_gems') return { sort_by: 'vote_average.desc', 'vote_count.gte': 20, 'vote_count.lte': 300 };
  if (key === 'newest') return { sort_by: `${dateField}.desc`, [`${dateField}.lte`]: today };
  if (key === 'in_theaters' && t === 'movie') return { sort_by: 'popularity.desc', 'release_date.gte': ago45, 'release_date.lte': today };
  if (key === 'airing' && t === 'tv') return { sort_by: 'popularity.desc', 'air_date.gte': ago45, 'air_date.lte': today };
  if (key === 'upcoming') return { sort_by: `${dateField}.asc`, [`${dateField}.gte`]: soon };
  return { sort_by: 'popularity.desc' };
}
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const settings = () => ({
  key: (() => { try { return localStorage.getItem('ark_tmdb_key') || DEFAULT_KEY; } catch { return DEFAULT_KEY; } })(), // same raw key ARK Play uses
  region: store.get('ark_region', ((navigator.language || '').split('-')[1] || 'IN').toUpperCase()),
});
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const cache = new Map();

/* ---------- cinejoy-style preferences ---------- */
const PREF_DEFAULTS = { theme: 'default', customColor: '#95ff50', episodeView: 'carousel', detailView: 'page', imageLogos: true, spoilerFree: false, reduceMotion: false };
const prefs = () => ({ ...PREF_DEFAULTS, ...store.get('cj_prefs', {}) });
const setPref = (k, v) => { store.set('cj_prefs', { ...store.get('cj_prefs', {}), [k]: v }); applyPrefs(); };
/* palette values observed on cinejoy's theme picker (accentA / accentB); dark & amoled only change surfaces */
const THEMES = [
  { id: 'default', name: 'Default', a: '#95ff50', b: '#43861e' },
  { id: 'surface', name: 'Surface', a: '#95ff50', b: '#43861e', tint: true },
  { id: 'aero', name: 'Aero', a: '#2f95d0', b: '#8cc63f' },
  { id: 'blue', name: 'Blue', a: '#5d65ae', b: '#756790' },
  { id: 'teal', name: 'Teal', a: '#5dae8b', b: '#677c90' },
  { id: 'forest', name: 'Forest', a: '#4f7d4f', b: '#406d40' },
  { id: 'mocha', name: 'Mocha', a: '#987a4e', b: '#907d67' },
  { id: 'red', name: 'Red', a: '#ae5d65', b: '#9c605c' },
  { id: 'pink', name: 'Pink', a: '#ae5d9c', b: '#906788' },
  { id: 'dark', name: 'Dark', a: '#080808', b: '#0d0d0d', mono: '#080808' },
  { id: 'amoled', name: 'AMOLED', a: '#000000', b: '#141414', mono: '#000000' },
  { id: 'purple', name: 'Purple', a: '#8f5dae', b: '#6f4a8a' },
  { id: 'orange', name: 'Orange', a: '#e08a3d', b: '#b86a2a' },
  { id: 'cyan', name: 'Cyan', a: '#3dc9d9', b: '#2a8f9e' },
  { id: 'sunset', name: 'Sunset', a: '#ff8a65', b: '#d9534f' },
];
function applyPrefs() {
  const p = prefs(), h = document.documentElement;
  const t = p.theme === 'custom' ? { id: 'custom', a: p.customColor, b: `color-mix(in srgb, ${p.customColor} 70%, #000)` } : (THEMES.find(t => t.id === p.theme) || THEMES[0]);
  h.dataset.theme = t.mono ? 'mono' : t.id === 'default' ? 'default' : 'color';
  h.dataset.themeId = t.id;
  h.style.setProperty('--theme-a', t.a);
  h.style.setProperty('--theme-b', t.b);
  h.style.setProperty('--theme-bg', t.mono || (t.id === 'default' ? '#050505' : `color-mix(in srgb, ${t.a} ${t.tint ? 6 : 9}%, #050505)`));
  h.dataset.reduceMotion = p.reduceMotion ? 'on' : 'off';
  h.dataset.spoilerFree = p.spoilerFree ? 'on' : 'off';
}
applyPrefs();

async function api(path, params = {}) {
  const u = new URL(API + path);
  u.searchParams.set('api_key', settings().key);
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, v);
  const key = u.toString();
  if (cache.has(key)) return cache.get(key);
  const p = fetch(u).then(r => { if (!r.ok) throw new Error(r.status === 401 ? 'Invalid TMDB key — update it in Settings.' : 'TMDB request failed.'); return r.json(); });
  cache.set(key, p); p.catch(() => cache.delete(key));
  return p;
}

/* ---------- helpers ---------- */
const kindOf = x => x.media_type === 'tv' || (x.name && !x.title) ? 'tv' : 'movie';
const titleOf = x => x.title || x.name || 'Untitled';
const yearOf = x => (x.release_date || x.first_air_date || '').slice(0, 4);
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const hrefOf = x => `#/${kindOf(x) === 'tv' ? 'series' : 'movie'}/${x.id}-${slug(titleOf(x))}${yearOf(x) ? '-' + yearOf(x) : ''}`;
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
  star: '<svg viewBox="0 0 24 24" class="star"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
};
let GENRES = {};
async function loadGenres() {
  if (Object.keys(GENRES).length) return;
  const [m, t] = await Promise.all([api('/genre/movie/list'), api('/genre/tv/list')]);
  for (const g of [...m.genres, ...t.genres]) GENRES[g.id] = g.name;
}
const genreOf = x => x.genres?.[0]?.name || GENRES[x.genre_ids?.[0]] || '';

/* My List — backed by ARK's Watchlist + SharedWatchlist modules (same storage keys & sync server) */
const inList = x => Watchlist.has(kindOf(x), Number(x.id));
const toWlItem = x => ({
  mediaType: kindOf(x), id: Number(x.id), title: titleOf(x), posterPath: x.poster_path || null,
  voteAverage: x.vote_average ?? null, releaseDate: x.release_date || x.first_air_date || null,
  genreIds: x.genre_ids || (x.genres || []).map(g => g.id), originalLanguage: x.original_language ?? null,
});
const fromWlItem = i => ({
  id: i.id, media_type: i.mediaType, title: i.mediaType === 'movie' ? i.title : undefined, name: i.mediaType === 'tv' ? i.title : undefined,
  poster_path: i.posterPath, vote_average: i.voteAverage,
  release_date: i.mediaType === 'movie' ? i.releaseDate : undefined, first_air_date: i.mediaType === 'tv' ? i.releaseDate : undefined,
});
function toggleList(x) { Watchlist.toggle(toWlItem(x)); return inList(x); }
const isAnimeItem = i => (i.genreIds || []).includes(16) && i.originalLanguage === 'ja';
const WATCHLIST_TABS = [
  { key: 'movie', label: 'Movies', match: i => i.mediaType === 'movie' && !isAnimeItem(i) },
  { key: 'tv', label: 'TV Shows', match: i => i.mediaType === 'tv' && !isAnimeItem(i) },
  { key: 'animeMovie', label: 'Anime Movies', match: i => i.mediaType === 'movie' && isAnimeItem(i) },
  { key: 'animeTv', label: 'Anime Series', match: i => i.mediaType === 'tv' && isAnimeItem(i) },
];
/* Items pulled from the shared server lack genre/language; backfill so anime tabs classify correctly. */
let enrichInFlight = false;
async function enrichWatchlistMetadata() {
  if (enrichInFlight) return;
  const pending = Watchlist.all().filter(i => i.genreIds === undefined);
  if (!pending.length) return;
  enrichInFlight = true;
  let idx = 0, since = 0;
  const worker = async () => {
    while (idx < pending.length) {
      const item = pending[idx++];
      try {
        const d = await api(`/${item.mediaType}/${item.id}`);
        Watchlist.updateMeta(item.mediaType, item.id, { genreIds: (d.genres || []).map(g => g.id), originalLanguage: d.original_language }, { silent: true });
      } catch { Watchlist.updateMeta(item.mediaType, item.id, { genreIds: [], originalLanguage: null }, { silent: true }); }
      if (++since >= 20) { since = 0; document.dispatchEvent(new CustomEvent('ark:watchlist-changed')); }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  enrichInFlight = false;
  document.dispatchEvent(new CustomEvent('ark:watchlist-changed'));
}

/* ambient background */
let ambientFlip = false;
function setAmbient(path) {
  if (!path) return;
  const a = $('#ambient-a'), b = $('#ambient-b'), next = ambientFlip ? a : b, prev = ambientFlip ? b : a;
  ambientFlip = !ambientFlip;
  next.onload = () => { next.classList.add('on'); prev.classList.remove('on'); };
  next.src = `${IMG}/w300${path}`;
}

/* ---------- components ---------- */
function metaRow(x, extra = []) {
  const parts = [];
  if (x.vote_average) parts.push(`<span>${ICON.star}<b>${x.vote_average.toFixed(1)}</b></span>`);
  if (yearOf(x)) parts.push(`<span>${ICON.cal}${yearOf(x)}</span>`);
  if (genreOf(x)) parts.push(`<span>${ICON.tag}${esc(genreOf(x))}</span>`);
  parts.push(...extra);
  return `<div class="meta">${parts.join('<span class="dot">•</span>')}</div>`;
}
function card(x) {
  const img = x.poster_path ? `<img loading="lazy" src="${IMG}/w500${x.poster_path}" alt="${esc(titleOf(x))}">` : '';
  return `<a class="card" href="${hrefOf(x)}" aria-label="${esc(titleOf(x))}"><div class="poster">${img}<div class="veil"></div><div class="hover-info"><span class="play">${ICON.play}</span><b>${esc(titleOf(x))}</b><small>${[yearOf(x), x.vote_average ? '★ ' + x.vote_average.toFixed(1) : ''].filter(Boolean).join(' · ')}</small></div></div><span class="card-title">${esc(titleOf(x))}</span></a>`;
}
function row(title, inner, cls = '') {
  return `<section class="row"><h2>${esc(title)}</h2><button class="arrow l" aria-label="Scroll left">${ICON.left}</button><button class="arrow r" aria-label="Scroll right">${ICON.right}</button><div class="track scrollbar-hide ${cls}">${inner}</div></section>`;
}
const posterRow = (title, items) => items?.length ? row(title, items.filter(i => i.poster_path).map(card).join('')) : '';
const top10Row = (title, items) => row(title, items.slice(0, 10).map((x, i) => `<div class="rank"><span class="num" aria-hidden="true">${i + 1}</span>${card(x)}</div>`).join(''), 'top10');
const providerRow = provs => row('Browse by Provider', provs.map(p => `<a class="tile" href="#/provider/${p.provider_id}"><div class="ico"><img loading="lazy" src="${IMG}/w154${p.logo_path}" alt="${esc(p.provider_name)}"></div><span>${esc(p.provider_name)}</span></a>`).join(''));

async function logoFor(kind, id) {
  if (!prefs().imageLogos) return null;
  try {
    const d = await api(`/${kind}/${id}/images`, { include_image_language: 'en,null' });
    const l = d.logos?.find(l => l.iso_639_1 === 'en') || d.logos?.[0];
    return l ? `${IMG}/w500${l.file_path}` : null;
  } catch { return null; }
}
function heroCopy(x, logo, overviewFull) {
  const t = esc(titleOf(x));
  const saved = inList(x);
  return `<div class="hero-copy">
    ${logo ? `<img class="hero-logo" src="${logo}" alt="${t}">` : `<h1 class="hero-title">${t}</h1>`}
    ${metaRow(x, x.runtime ? [`<span>${ICON.clock}${Math.floor(x.runtime / 60)}h ${x.runtime % 60}m</span>`] : x.number_of_seasons ? [`<span>${x.number_of_seasons} Season${x.number_of_seasons > 1 ? 's' : ''}</span>`] : [])}
    ${x.overview ? `<p class="hero-overview" ${overviewFull ? 'style="-webkit-line-clamp:5"' : ''}>${esc(x.overview)}</p>` : ''}
    <div class="actions">
      <button class="btn-primary" data-play="${kindOf(x)}:${x.id}">${ICON.play} Play</button>
      <div class="action-pill"><button data-list="${kindOf(x)}:${x.id}" aria-label="Add to list" class="${saved ? 'saved' : ''}">${saved ? ICON.check : ICON.plus}</button><span class="sep"></span><a href="${hrefOf(x)}"><button aria-label="More info" tabindex="-1">${ICON.info}</button></a></div>
    </div></div>`;
}
const itemIndex = new Map(); // "kind:id" -> item, for list/play buttons
const remember = arr => (arr || []).forEach(x => itemIndex.set(`${kindOf(x)}:${x.id}`, x));

/* ---------- hero carousel ---------- */
let heroTimer;
async function hero(items) {
  clearInterval(heroTimer);
  const slides = items.slice(0, 7);
  const logos = await Promise.all(slides.map(x => logoFor(kindOf(x), x.id)));
  const el = document.createElement('div');
  el.className = 'hero';
  el.innerHTML = slides.map((x, i) => `<div class="hero-slide${i ? '' : ' on'}" inert><img src="${IMG}/w1280${x.backdrop_path}" alt=""></div>`).join('') +
    `<div class="hero-content"></div><div class="dots">${slides.map((_, i) => `<button aria-label="Go to slide ${i + 1}"><span></span></button>`).join('')}</div>`;
  let cur = -1;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    el.querySelectorAll('.hero-slide').forEach((s, j) => s.classList.toggle('on', j === cur));
    el.querySelectorAll('.dots button').forEach((d, j) => { d.classList.toggle('on', j === cur); const s = d.firstChild; s.style.animation = 'none'; s.offsetWidth; s.style.animation = ''; });
    el.querySelector('.hero-content').innerHTML = heroCopy(slides[cur], logos[cur]);
    setAmbient(slides[cur].backdrop_path);
  };
  el.querySelectorAll('.dots button').forEach((d, j) => d.onclick = () => { show(j); restart(); });
  const restart = () => { clearInterval(heroTimer); if (prefs().reduceMotion) return; heroTimer = setInterval(() => document.body.contains(el) ? show(cur + 1) : clearInterval(heroTimer), 8000); };
  show(0); restart();
  return el;
}

/* ---------- pages ---------- */
async function pageHome() {
  await loadGenres();
  const { region } = settings();
  const [trendAll, trendMovies, trendTv, topMovies, topTv, provs] = await Promise.all([
    api('/trending/all/day'), api('/trending/movie/week'), api('/trending/tv/week'),
    api('/movie/top_rated'), api('/tv/top_rated'), api('/watch/providers/movie', { watch_region: region }),
  ]);
  const heroItems = trendAll.results.filter(x => x.backdrop_path && (x.media_type === 'movie' || x.media_type === 'tv'));
  [trendAll, trendMovies, trendTv, topMovies, topTv].forEach(r => remember(r.results));
  const providers = provs.results.sort((a, b) => (a.display_priorities?.[region] ?? a.display_priority) - (b.display_priorities?.[region] ?? b.display_priority)).slice(0, 16);
  const heroEl = await hero(heroItems);
  app.innerHTML = '';
  app.append(heroEl);
  const rows = document.createElement('div');
  rows.className = 'rows';
  rows.innerHTML = providerRow(providers) + top10Row('Top 10 today', trendAll.results.filter(x => x.poster_path)) +
    posterRow('Trending Movies', trendMovies.results) + posterRow('Trending Shows', trendTv.results) +
    posterRow('Top Rated Movies', topMovies.results) + posterRow('Top Rated Shows', topTv.results) +
    (Watchlist.all().length ? posterRow('My List', Watchlist.sorted('addedAt').map(fromWlItem)) : '');
  app.append(rows);
}

const FILTER_DEFAULTS = () => ({ genre: '', sortKey: 'popular', yearMin: 1920, yearMax: new Date().getFullYear(), cert: '', length: '', providers: [], studios: [], countries: [] });
async function pageBrowse(kind, opts = {}) {
  await loadGenres();
  const t = kind === 'tv' ? 'tv' : 'movie';
  const genres = (await api(`/genre/${t}/list`)).genres;
  const thisYear = new Date().getFullYear();
  let page = 1, lang = '';
  const f = FILTER_DEFAULTS();
  const d2 = { ...f }; // draft state edited live inside the modal, applied on "Show"
  const title = opts.title || (t === 'tv' ? 'Shows' : 'Movies');
  const certs = CERTS[t];
  const lengthLabel = key => (LENGTHS.find(l => l[0] === key) || [, 'Any'])[1];
  const sortLabel = key => (SORT_GROUPS[t].find(s => s[0] === key) || [, 'Popular'])[1];
  const yearLabel = () => (d2.yearMin <= 1920 && d2.yearMax >= thisYear) ? 'Any year' : (d2.yearMin === d2.yearMax ? `${d2.yearMin}` : `${d2.yearMin} – ${d2.yearMax}`);

  app.innerHTML = `<section class="page"><div class="page-title-row"><h1>${esc(title)}</h1>${opts.endpoint ? '' : `<select class="season-select" id="lang-select">${ARK_LANGUAGES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>`}</div><p class="sub">${esc(opts.sub || 'Popular right now')}</p>
    ${opts.provider || opts.endpoint ? '' : `<div class="chips"><button class="chip on" id="open-filters">${ICON.tag || ''}Filters</button></div>`}
    <div class="grid" id="grid"></div><div class="more"><button class="chip" id="more">Load more</button></div></section>

    ${opts.provider || opts.endpoint ? '' : `<div class="overlay filters-overlay" id="filters-overlay" hidden>
      <div class="filters-backdrop" data-close></div>
      <div class="filters-sheet">
        <div class="filters-handle"></div>
        <div class="filters-head"><h2>Filters</h2><button class="icon-btn" data-close aria-label="Close">${ICON.close || '×'}</button></div>
        <div class="filters-body">
          <div class="filters-row-head"><b>Genre</b></div>
          <div class="chips" id="f-genre"><button class="chip on" data-g="">All</button>${genres.map(g => `<button class="chip" data-g="${g.id}">${esc(g.name)}</button>`).join('')}</div>

          <div class="filters-row-head"><b>Sort by</b></div>
          <div class="chips f-grid" id="f-sort">${SORT_GROUPS[t].map(([k, l]) => `<button class="chip${k === 'popular' ? ' on' : ''}" data-sort="${k}">${esc(l)}</button>`).join('')}</div>

          <div class="filters-row-head"><b>Released</b><span class="f-value" id="f-year-label">Any year</span></div>
          <div class="f-range"><input type="range" class="f-range-min" min="1920" max="${thisYear}" value="1920"><input type="range" class="f-range-max" min="1920" max="${thisYear}" value="${thisYear}"><div class="f-range-track"></div><div class="f-range-fill"></div></div>
          <div class="f-range-labels"><span>Older</span><span>Now</span></div>
          <div class="chips f-grid" id="f-decade">
            <button class="chip" data-decade="${thisYear}:${thisYear}">${thisYear}</button>
            <button class="chip" data-decade="2020:2029">2020s</button>
            <button class="chip" data-decade="2010:2019">2010s</button>
            <button class="chip" data-decade="2000:2009">2000s</button>
            <button class="chip" data-decade="1990:1999">90s</button>
            <button class="chip" data-decade="1980:1989">80s</button>
            <button class="chip" data-decade="1970:1979">70s</button>
            <button class="chip" data-decade="1920:1969">Older</button>
          </div>

          <div class="filters-row-head"><b>${t === 'tv' ? 'TV Rating' : 'Age rating'}</b><span class="f-value" id="f-cert-label">Any</span></div>
          <div class="chips f-grid" id="f-cert"><button class="chip on" data-cert="">Any</button>${certs.map(c => `<button class="chip" data-cert="${esc(c)}">${esc(c)}</button>`).join('')}</div>

          ${t === 'movie' ? `<div class="filters-row-head"><b>Length</b><span class="f-value" id="f-length-label">Any</span></div>
          <div class="chips f-grid" id="f-length"><button class="chip on" data-length="">Any</button>${LENGTHS.map(([k, l]) => `<button class="chip" data-length="${k}">${esc(l)}</button>`).join('')}</div>` : ''}

          <div class="filters-row-head"><b>Streaming on</b><span class="f-value" id="f-providers-label">Any</span></div>
          <div class="f-logo-grid" id="f-providers"></div>

          <div class="filters-row-head"><b>Studio</b><span class="f-value" id="f-studio-label">Any</span></div>
          <div class="f-dropdown" id="f-studio-dd"><button class="f-dropdown-btn" id="f-studio-btn">Choose studios${ICON.chev}</button><div class="f-dropdown-panel hidden" id="f-studio-panel">${STUDIOS.map(([v, l]) => `<label class="f-check-row"><input type="checkbox" value="${v}"><span>${esc(l)}</span></label>`).join('')}</div></div>

          <div class="filters-row-head"><b>Country</b><span class="f-value" id="f-country-label">Any</span></div>
          <div class="f-dropdown" id="f-country-dd"><button class="f-dropdown-btn" id="f-country-btn">Choose countries${ICON.chev}</button><div class="f-dropdown-panel hidden" id="f-country-panel">${COUNTRIES.map(([v, l]) => `<label class="f-check-row"><input type="checkbox" value="${v}"><span>${esc(l)}</span></label>`).join('')}</div></div>
        </div>
        <div class="filters-foot"><button class="btn-primary" id="f-apply">Show ${t === 'tv' ? 'shows' : 'movies'}</button></div>
      </div>
    </div>`}`;

  const grid = $('#grid');
  const dateField = t === 'tv' ? 'first_air_date' : 'primary_release_date';
  const buildParams = (state, pg) => {
    const sp = sortParams(t, state.sortKey);
    const explicitGte = state.yearMin > 1920 ? `${state.yearMin}-01-01` : undefined;
    const explicitLte = state.yearMax < thisYear ? `${state.yearMax}-12-31` : undefined;
    return {
      page: pg, with_genres: state.genre || undefined, with_original_language: lang || undefined,
      ...sp,
      'vote_count.gte': sp['vote_count.gte'] ?? 50,
      [`${dateField}.gte`]: explicitGte ?? sp[`${dateField}.gte`],
      [`${dateField}.lte`]: explicitLte ?? sp[`${dateField}.lte`],
      certification_country: state.cert ? 'US' : undefined, certification: state.cert || undefined,
      'with_runtime.gte': (LENGTHS.find(l => l[0] === state.length) || [])[2]?.gte, 'with_runtime.lte': (LENGTHS.find(l => l[0] === state.length) || [])[2]?.lte,
      with_watch_providers: state.providers.join('|') || undefined, watch_region: state.providers.length ? settings().region : undefined,
      with_companies: state.studios.join('|') || undefined, with_origin_country: state.countries.join('|') || undefined,
    };
  };
  const load = async (reset) => {
    if (reset) { page = 1; grid.innerHTML = ''; }
    const resp = opts.endpoint ? await api(opts.endpoint, { page }) : await api(`/discover/${t}`, buildParams(f, page));
    remember(resp.results);
    grid.insertAdjacentHTML('beforeend', resp.results.filter(x => x.poster_path).map(x => card({ ...x, media_type: t })).join(''));
    $('#more').hidden = page >= resp.total_pages;
    if (page === 1 && resp.results[0]) setAmbient(resp.results[0].backdrop_path);
  };
  if ($('#lang-select')) $('#lang-select').onchange = e => { lang = e.target.value; load(true); };
  $('#more').onclick = () => { page++; load(); };

  if (!opts.provider && !opts.endpoint) {
    const providers = (await api(`/watch/providers/${t}`, { watch_region: settings().region }).catch(() => ({ results: [] }))).results
      .filter(p => CURATED_PROVIDERS.includes(p.provider_id));
    $('#f-providers').innerHTML = providers.map(p => `<button class="f-logo-chip" data-provider="${p.provider_id}"><img src="${IMG}/w92${p.logo_path}" alt="${esc(p.provider_name)}"><span>${esc(p.provider_name)}</span></button>`).join('') || '<p class="empty">Unavailable in your region.</p>';

    let countTimer;
    const updateLiveCount = () => {
      clearTimeout(countTimer);
      countTimer = setTimeout(async () => {
        try {
          const resp = await api(`/discover/${t}`, buildParams(d2, 1));
          $('#f-apply').textContent = `Show ${resp.total_results >= 10000 ? '10,000+' : resp.total_results.toLocaleString()} ${t === 'tv' ? 'shows' : 'movies'}`;
        } catch { $('#f-apply').textContent = `Show ${t === 'tv' ? 'shows' : 'movies'}`; }
      }, 400);
    };

    $('#open-filters').onclick = () => { $('#filters-overlay').hidden = false; updateLiveCount(); };
    $('#filters-overlay').querySelectorAll('[data-close]').forEach(b => b.onclick = () => { $('#filters-overlay').hidden = true; });

    $('#f-genre').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; $('#f-genre').querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); d2.genre = c.dataset.g; updateLiveCount(); };
    $('#f-sort').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; $('#f-sort').querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); d2.sortKey = c.dataset.sort; updateLiveCount(); };
    $('#f-cert').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; $('#f-cert').querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); d2.cert = c.dataset.cert; $('#f-cert-label').textContent = c.dataset.cert || 'Any'; updateLiveCount(); };
    if ($('#f-length')) $('#f-length').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; $('#f-length').querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); d2.length = c.dataset.length; $('#f-length-label').textContent = c.dataset.length ? lengthLabel(c.dataset.length) : 'Any'; updateLiveCount(); };
    $('#f-providers').onclick = e => { const c = e.target.closest('.f-logo-chip'); if (!c) return; c.classList.toggle('on'); const id = Number(c.dataset.provider); d2.providers = d2.providers.includes(id) ? d2.providers.filter(x => x !== id) : [...d2.providers, id]; $('#f-providers-label').textContent = d2.providers.length ? `${d2.providers.length} selected` : 'Any'; updateLiveCount(); };

    const wireDropdown = (btnId, panelId, labelId, list, target) => {
      const btn = $(btnId), panel = $(panelId);
      btn.onclick = evt => { evt.stopPropagation(); panel.classList.toggle('hidden'); };
      panel.querySelectorAll('input[type=checkbox]').forEach(cb => cb.onchange = () => {
        const checked = [...panel.querySelectorAll('input:checked')];
        target.length = 0; target.push(...checked.map(c => c.value));
        $(labelId).textContent = checked.length ? checked.map(c => list.find(([v]) => v === c.value)[1]).join(', ') : 'Any';
        btn.textContent = checked.length ? `${checked.length} selected` : 'Choose ' + (btnId.includes('studio') ? 'studios' : 'countries');
        btn.insertAdjacentHTML('beforeend', ICON.chev);
        updateLiveCount();
      });
    };
    wireDropdown('#f-studio-btn', '#f-studio-panel', '#f-studio-label', STUDIOS, d2.studios);
    wireDropdown('#f-country-btn', '#f-country-panel', '#f-country-label', COUNTRIES, d2.countries);
    document.addEventListener('click', e => { if (!e.target.closest('.f-dropdown')) { $('#f-studio-panel')?.classList.add('hidden'); $('#f-country-panel')?.classList.add('hidden'); } });

    const rangeMin = $('.f-range-min'), rangeMax = $('.f-range-max'), rangeFill = $('.f-range-fill');
    const syncRangeUI = () => {
      rangeFill.style.left = `${(d2.yearMin - 1920) / (thisYear - 1920) * 100}%`;
      rangeFill.style.right = `${100 - (d2.yearMax - 1920) / (thisYear - 1920) * 100}%`;
      $('#f-year-label').textContent = yearLabel();
    };
    rangeMin.oninput = () => { d2.yearMin = Math.min(Number(rangeMin.value), d2.yearMax); rangeMin.value = d2.yearMin; syncRangeUI(); updateLiveCount(); };
    rangeMax.oninput = () => { d2.yearMax = Math.max(Number(rangeMax.value), d2.yearMin); rangeMax.value = d2.yearMax; syncRangeUI(); updateLiveCount(); };
    $('#f-decade').onclick = e => {
      const c = e.target.closest('.chip'); if (!c) return;
      const [lo, hi] = c.dataset.decade.split(':').map(Number);
      d2.yearMin = lo; d2.yearMax = hi; rangeMin.value = lo; rangeMax.value = hi;
      $('#f-decade').querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on');
      syncRangeUI(); updateLiveCount();
    };
    syncRangeUI();

    $('#f-apply').onclick = () => {
      Object.assign(f, d2, { providers: [...d2.providers], studios: [...d2.studios], countries: [...d2.countries] });
      $('#filters-overlay').hidden = true;
      load(true);
    };
  }

  await load(true);
}

function pageLiveTv() {
  app.innerHTML = `<section class="page live-tv-page">
    <div class="live-tv-intro"><div><p class="live-eyebrow">LIVE TV</p><h1>Free channels from around the world</h1><p class="sub">Free-to-view sources; availability may vary by country.</p></div><span id="live-count"></span></div>
    <div class="live-tv-filters"><input id="live-search" placeholder="Search channels or countries"><select id="live-language"><option value="">All languages</option></select><select id="live-category"><option value="">All categories</option></select></div>
    <div id="live-player"></div>
    <div class="live-tv-grid" id="live-grid"><div class="player-empty">Loading channels…</div></div>
  </section>`;
  const grid = $('#live-grid');
  fetch('https://arkscraper.duckdns.org/api/v2/live-tv/channels').then(async r => {
    const body = await r.json();
    if (!r.ok || body.success !== true) throw new Error(body.error || 'Could not load channels.');
    return body.channels || [];
  }).then(channels => {
    const language = $('#live-language'), category = $('#live-category');
    [...new Set(channels.map(x => x.language).filter(Boolean))].sort().forEach(x => language.appendChild(el(`<option>${esc(x)}</option>`)));
    [...new Set(channels.map(x => x.category).filter(Boolean))].sort().forEach(x => category.appendChild(el(`<option>${esc(x)}</option>`)));
    let shown = [];
    const draw = () => {
      const term = $('#live-search').value.toLowerCase();
      shown = channels.filter(x => (!term || `${x.name} ${x.country || ''}`.toLowerCase().includes(term)) && (!language.value || x.language === language.value) && (!category.value || x.category === category.value));
      $('#live-count').textContent = `${shown.length} channels`;
      $('#live-grid').innerHTML = shown.map((c, i) => `<button class="live-tv-card" data-idx="${i}">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : '<div class="live-tv-logo">TV</div>'}<strong>${esc(c.name)}</strong><span>${esc(c.country || '')} · ${esc(c.language || '')}</span><small>${esc(c.category || '')}</small></button>`).join('') || '<div class="player-empty">No channels match.</div>';
    };
    $('#live-grid').onclick = e => {
      const btn = e.target.closest('.live-tv-card');
      if (!btn) return;
      const c = shown[Number(btn.dataset.idx)];
      $('#live-player').innerHTML = `<div class="live-tv-player"><div><strong>${esc(c.name)}</strong><span>${esc(c.country || '')} · ${esc(c.language || '')} · ${esc(c.category || '')}</span></div><video controls autoplay playsinline src="${esc(c.url)}">Your browser cannot play this channel.</video></div>`;
    };
    app.querySelectorAll('.live-tv-filters input,.live-tv-filters select').forEach(control => control.addEventListener('input', draw));
    draw();
  }).catch(err => { grid.innerHTML = `<div class="player-empty">${esc(err.message || 'Could not load channels.')}</div>`; });
}

async function pageProvider(id) {
  const provs = await api('/watch/providers/movie', { watch_region: settings().region });
  const p = provs.results.find(x => String(x.provider_id) === String(id));
  const name = p?.provider_name || 'Provider';
  app.innerHTML = `<section class="page"><h1>${esc(name)}</h1><p class="sub">Available on ${esc(name)} in ${esc(settings().region)}</p><div class="chips"><button class="chip on" data-k="movie">Movies</button><button class="chip" data-k="tv">Shows</button></div><div class="grid" id="grid"></div></section>`;
  const load = async k => {
    const d = await api(`/discover/${k}`, { with_watch_providers: id, watch_region: settings().region, sort_by: 'popularity.desc' });
    remember(d.results);
    $('#grid').innerHTML = d.results.filter(x => x.poster_path).map(x => card({ ...x, media_type: k })).join('') || '<p class="empty">Nothing listed.</p>';
  };
  app.querySelectorAll('.chip[data-k]').forEach(c => c.onclick = () => { app.querySelectorAll('.chip[data-k]').forEach(x => x.classList.remove('on')); c.classList.add('on'); load(c.dataset.k); });
  await load('movie');
}

let creditsCleanup = null;
/* ported from ark-theater-play-web's renderCredits() - same filters, search,
   infinite "Show more", and hidden adult-results toggle (Ctrl/Cmd+Shift+A, or
   triple-tap the heading) wired to TMDB's include_adult on person search/popular. */
function pageCredits() {
  app.innerHTML = `<section class="page credits-page">
    <div class="credits-heading"><p>Behind every great story</p><h1>Credits</h1><p class="sub">Discover actors, actresses, writers, and directors.</p></div>
    <form class="credits-search"><input placeholder="Search people" aria-label="Search people" autocomplete="off"><button class="chip on">Search</button></form>
    <div class="chips credits-filters">
      <button class="chip on" data-filter="all">All people</button>
      <button class="chip" data-filter="actor">Actors</button>
      <button class="chip" data-filter="actress">Actresses</button>
      <button class="chip" data-filter="Writing">Writers</button>
      <button class="chip" data-filter="Directing">Directors</button>
    </div>
    <div class="credits-grid" id="credits-grid"></div>
    <div class="more"><button class="chip" id="credits-more">Show more</button></div>
  </section>`;
  let people = [], active = 'all', pageNo = 1, includeAdult = false;
  const grid = $('#credits-grid');
  const matchesFilter = p => active === 'all'
    || (active === 'actor' && p.known_for_department === 'Acting' && p.gender === 2)
    || (active === 'actress' && p.known_for_department === 'Acting' && p.gender === 1)
    || p.known_for_department === active;
  const draw = () => {
    grid.innerHTML = people.filter(matchesFilter).map(p => `<button class="credit-card" data-person="${p.id}">${p.profile_path ? `<img loading="lazy" src="${IMG}/w342${p.profile_path}" alt="">` : '<div class="credit-placeholder">No photo</div>'}<strong>${esc(p.name)}</strong><span>${esc(p.known_for_department || 'Film & TV')}</span></button>`).join('') || '<p class="empty">No people found.</p>';
  };
  grid.onclick = e => { const c = e.target.closest('[data-person]'); if (c) location.hash = `#/person/${c.dataset.person}`; };
  async function fetchPeople(query) {
    let results;
    if (query) {
      results = (await api('/search/person', { query, page: pageNo, include_adult: includeAdult })).results;
    } else {
      const randomPages = [...new Set(Array.from({ length: 5 }, () => Math.floor(Math.random() * 500) + 1))];
      const responses = await Promise.all(randomPages.map(p => api('/person/popular', { page: p, include_adult: includeAdult })));
      results = responses.flatMap(r => r.results || []);
    }
    people = pageNo === 1 ? results : [...new Map([...people, ...results].map(p => [p.id, p])).values()];
    draw();
  }
  $('.credits-search').onsubmit = async e => { e.preventDefault(); pageNo = 1; await fetchPeople(e.currentTarget.querySelector('input').value.trim()); };
  app.querySelectorAll('[data-filter]').forEach(b => b.onclick = async () => {
    active = b.dataset.filter;
    app.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('on', x === b));
    if (active === 'all' && !$('.credits-search input').value.trim()) { pageNo = 1; await fetchPeople(''); } else draw();
  });
  async function setAdultResults(enabled) { includeAdult = enabled; pageNo = 1; await fetchPeople($('.credits-search input').value.trim()); }
  const shortcut = event => { if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); setAdultResults(!includeAdult); } };
  document.addEventListener('keydown', shortcut);
  let headingTapCount = 0, headingTapTimer = null;
  const heading = $('.credits-heading');
  heading.addEventListener('pointerup', () => {
    headingTapCount++;
    clearTimeout(headingTapTimer);
    if (headingTapCount === 3) { headingTapCount = 0; setAdultResults(!includeAdult); return; }
    headingTapTimer = setTimeout(() => { headingTapCount = 0; }, 800);
  });
  creditsCleanup = () => { document.removeEventListener('keydown', shortcut); clearTimeout(headingTapTimer); };
  $('#credits-more').onclick = () => { pageNo++; fetchPeople($('.credits-search input').value.trim()); };
  fetchPeople('').catch(() => { grid.innerHTML = '<p class="empty">Could not load people.</p>'; });
}

async function pagePerson(id) {
  const p = await api(`/person/${id}`, { append_to_response: 'combined_credits' });
  const credits = (p.combined_credits?.cast || [])
    .filter(c => c.poster_path && (c.media_type === 'movie' || c.media_type === 'tv'))
    .sort((a, b) => (b.release_date || b.first_air_date || '').localeCompare(a.release_date || a.first_air_date || ''));
  const movieCredits = credits.filter(c => c.media_type === 'movie');
  const tvCredits = credits.filter(c => c.media_type === 'tv');
  const startTab = movieCredits.length >= tvCredits.length ? 'movie' : 'tv';
  app.innerHTML = `<section class="page person-page">
    <div class="person-head">
      <div class="person-poster">${p.profile_path ? `<img src="${IMG}/w342${p.profile_path}" alt="${esc(p.name)}">` : `<div class="person-placeholder">${esc((p.name || '?')[0])}</div>`}</div>
      <div class="person-info">
        <h1>${esc(p.name)}</h1>
        <div class="facts">${[p.known_for_department, p.birthday ? 'Born ' + p.birthday : '', p.place_of_birth].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
        <p class="sub person-bio">${esc(p.biography || 'No biography available.')}</p>
      </div>
    </div>
    <div class="chips"><button class="chip ${startTab === 'movie' ? 'on' : ''}" data-tab="movie">Movies (${movieCredits.length})</button><button class="chip ${startTab === 'tv' ? 'on' : ''}" data-tab="tv">TV Shows (${tvCredits.length})</button></div>
    <div class="grid" id="grid"></div>
  </section>`;
  const drawTab = tab => {
    const list = tab === 'tv' ? tvCredits : movieCredits;
    $('#grid').innerHTML = list.map(x => card({ ...x, media_type: tab })).join('') || `<p class="empty">No ${tab === 'tv' ? 'TV Shows' : 'Movies'} found</p>`;
  };
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { app.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); drawTab(b.dataset.tab); });
  drawTab(startTab);
}

let listCleanup = null;
function pageList() {
  app.innerHTML = `<section class="page"><h1>My List</h1><p class="sub" id="wl-sub"></p>
    <div class="chips" id="wl-tabs">${WATCHLIST_TABS.map((t, i) => `<button class="chip${i ? '' : ' on'}" data-tab="${t.key}">${t.label}</button>`).join('')}</div>
    <div class="wl-toolbar">
      <div class="wl-search glass"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="wl-search" placeholder="Search your list…" autocomplete="off"></div>
      <select id="wl-sort" class="season-select"><option value="addedAt">Recently Added</option><option value="title">Title (A–Z)</option><option value="titleDesc">Title (Z–A)</option><option value="rating">Rating</option><option value="releaseDate">Release Date</option></select>
      <button class="chip" id="wl-export">Export</button>
      <label class="chip wl-import">Import<input id="wl-import" type="file" accept="application/json" hidden></label>
      <button class="chip danger" id="wl-clear">Clear</button>
    </div>
    <div class="grid" id="wl-grid"></div>
    <p class="attrib" style="margin-top:32px">Sync this list across devices from <a href="#/settings" style="text-decoration:underline">Settings → Share Across Devices</a>.</p></section>`;
  let activeTab = 'movie';
  const draw = () => {
    if (!$('#wl-grid')) return;
    const all = Watchlist.sorted($('#wl-sort').value), q = $('#wl-search').value.trim().toLowerCase();
    $('#wl-sub').textContent = all.length ? `${all.length} saved title${all.length > 1 ? 's' : ''}` : 'Titles you save will appear here.';
    app.querySelectorAll('#wl-tabs .chip').forEach(c => { const t = WATCHLIST_TABS.find(t => t.key === c.dataset.tab); c.textContent = `${t.label} (${all.filter(t.match).length})`; });
    let items = all.filter(WATCHLIST_TABS.find(t => t.key === activeTab).match);
    if (q) items = items.filter(i => (i.title || '').toLowerCase().includes(q));
    $('#wl-grid').innerHTML = items.map(i => card(fromWlItem(i))).join('') || `<p class="empty">${q ? 'No matches in your list.' : 'Nothing here yet. Tap + on any title.'}</p>`;
  };
  $('#wl-tabs').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; app.querySelectorAll('#wl-tabs .chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); activeTab = c.dataset.tab; draw(); };
  $('#wl-sort').onchange = draw;
  $('#wl-search').oninput = draw;
  $('#wl-export').onclick = () => Watchlist.exportJson();
  $('#wl-import').onchange = async e => { const f = e.target.files[0]; if (f) { await Watchlist.importJson(f); enrichWatchlistMetadata(); } e.target.value = ''; };
  $('#wl-clear').onclick = () => { if (confirm('Empty your entire list?')) Watchlist.clear(); };
  document.addEventListener('ark:watchlist-changed', draw);
  listCleanup = () => document.removeEventListener('ark:watchlist-changed', draw);
  draw();
  enrichWatchlistMetadata();
}

function drawShare() {
  const body = $('#sw-body'), status = $('#sw-status');
  const setStatus = (m, err) => { status.textContent = m; status.classList.toggle('err', !!err); };
  if (SharedWatchlist.isLinked()) {
    body.innerHTML = '<button class="chip on" id="sw-sync">Sync Now</button><button class="chip danger" id="sw-unlink">Unlink Device</button>';
    $('#sw-sync').onclick = async () => { setStatus('Syncing…'); try { const r = await SharedWatchlist.pullSync(); setStatus(`Synced — ${r.items.length} item(s) in the shared library (revision ${r.revision}).`); } catch (e) { setStatus(e.message, true); } };
    $('#sw-unlink').onclick = () => { SharedWatchlist.unlink(); setStatus('Unlinked from shared library.'); drawShare(); };
  } else {
    body.innerHTML = '<button class="chip on" id="sw-create">Create Pairing Code</button><input id="sw-code" class="code-input" placeholder="Code" maxlength="4" inputmode="numeric"><button class="chip" id="sw-join">Join with Code</button>';
    $('#sw-create').onclick = async () => { setStatus('Creating pairing code…'); try { const { code, expiresAt } = await SharedWatchlist.createPairingCode(); const mins = Math.max(1, Math.round((new Date(expiresAt) - Date.now()) / 60000)); setStatus(`Pairing code: ${code} — enter it on your other device within ~${mins} min.`); } catch (e) { setStatus(e.message, true); } };
    $('#sw-join').onclick = async () => { const code = $('#sw-code').value.trim(); if (!code) return; setStatus('Joining…'); try { await SharedWatchlist.joinPairingCode(code); setStatus('Linked! This device now shares the same library.'); drawShare(); enrichWatchlistMetadata(); } catch (e) { setStatus(e.message, true); } };
  }
}

/* Scraper Sources unlock, surfaced in Settings → Account (in addition to the
   inline form inside the player's Servers panel) so it can be set up once
   ahead of time, same four-digit ArkPlay unlock code either way. */
function drawUnlock() {
  const body = $('#unlock-body'), status = $('#unlock-status');
  const setStatus = (m, err) => { status.textContent = m; status.classList.toggle('err', !!err); };
  const saved = store.get(STREAM_TOKEN, null);
  if (streamToken()) {
    const until = saved?.expiresAt ? new Date(saved.expiresAt).toLocaleDateString() : null;
    body.innerHTML = '<button class="chip danger" id="unlock-lock">Lock</button>';
    setStatus(until ? `Unlocked until ${until}.` : 'Unlocked.');
    $('#unlock-lock').onclick = () => { lockPlayback(); setStatus('Locked.'); drawUnlock(); };
  } else {
    body.innerHTML = '<input id="unlock-code" class="code-input" placeholder="Code" maxlength="4" inputmode="numeric"><button class="chip on" id="unlock-submit">Unlock</button>';
    setStatus('Locked — scraper playback is unavailable until unlocked.');
    $('#unlock-submit').onclick = async () => {
      const code = $('#unlock-code').value.trim();
      if (!code) return;
      setStatus('Unlocking…');
      try { await unlockPlayback(code); setStatus('Unlocked!'); drawUnlock(); }
      catch (e) { setStatus(e.message, true); }
    };
  }
}

async function pageDetail(kind, id, root = app) {
  const q = sel => root.querySelector(sel);
  await loadGenres();
  const d = await api(`/${kind}/${id}`, { append_to_response: 'credits,recommendations,similar,watch/providers' });
  d.media_type = kind;
  remember([d]); remember(d.recommendations?.results);
  const logo = await logoFor(kind, id);
  setAmbient(d.backdrop_path);
  const wp = d['watch/providers']?.results?.[settings().region];
  const group = (label, arr) => arr?.length ? `<div class="wtw-group"><b>${label}</b>${arr.map(p => `<a href="${wp.link}" target="_blank" rel="noreferrer" title="${esc(p.provider_name)}"><img src="${IMG}/w92${p.logo_path}" alt="${esc(p.provider_name)}"></a>`).join('')}</div>` : '';
  const wtw = wp ? group('Stream', wp.flatrate) + group('Free', [...(wp.free || []), ...(wp.ads || [])]) + group('Rent', wp.rent) + group('Buy', wp.buy) : '';
  const cast = (d.credits?.cast || []).slice(0, 20);
  const crew = kind === 'movie' ? (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name) : (d.created_by || []).map(c => c.name);
  const seasons = kind === 'tv' ? (d.seasons || []).filter(s => s.season_number > 0) : [];

  root.innerHTML = `<div class="hero detail-hero"><div class="hero-slide on" inert>${d.backdrop_path ? `<img src="${IMG}/original${d.backdrop_path}" alt="">` : ''}</div><div class="hero-content">${heroCopy(d, logo, true)}</div></div>
  <div class="detail-body">
    <section><h2 class="section-title">Where to watch</h2>${wtw ? `<div class="wtw">${wtw}</div><p class="attrib">Availability in ${esc(settings().region)} by JustWatch.</p>` : `<p class="attrib">No streaming providers listed for ${esc(settings().region)}. Change region in Settings.</p>`}</section>
    <section class="facts">
      ${crew.length ? `<div><b>${kind === 'movie' ? 'Director' : 'Created by'}</b>${esc(crew.join(', '))}</div>` : ''}
      ${d.genres?.length ? `<div><b>Genres</b>${esc(d.genres.map(g => g.name).join(', '))}</div>` : ''}
      ${d.spoken_languages?.length ? `<div><b>Language</b>${esc(d.spoken_languages.map(l => l.english_name).join(', '))}</div>` : ''}
      ${d.status ? `<div><b>Status</b>${esc(d.status)}</div>` : ''}
    </section>
    ${seasons.length ? `<section><h2 class="section-title">Episodes</h2><select class="season-select" id="season">${seasons.map(s => `<option value="${s.season_number}">${esc(s.name)}</option>`).join('')}</select><div class="episodes ${prefs().episodeView}" id="episodes"></div></section>` : ''}
  </div>
  <div class="rows">
    ${cast.length ? row('Cast', cast.map(c => `<div class="person"><div class="face">${c.profile_path ? `<img loading="lazy" src="${IMG}/w185${c.profile_path}" alt="">` : ''}</div><b>${esc(c.name)}</b><small>${esc(c.character || '')}</small></div>`).join('')) : ''}
    ${posterRow('More Like This', (d.recommendations?.results?.length ? d.recommendations.results : d.similar?.results || []).map(x => ({ ...x, media_type: x.media_type || kind })))}
  </div>`;

  if (seasons.length) {
    const loadSeason = async n => {
      const s = await api(`/tv/${id}/season/${n}`);
      const sf = prefs().spoilerFree;
      q('#episodes').innerHTML = s.episodes.map(e => `<div class="ep" data-play="tv:${id}:${s.season_number}:${e.episode_number}"><div class="still">${e.still_path ? `<img loading="lazy" src="${IMG}/w300${e.still_path}" alt="">` : ''}<span class="ep-num">E${e.episode_number}</span><span class="ep-play">${ICON.play}</span></div><div class="ep-copy"><b>${sf ? `Episode ${e.episode_number}` : `${e.episode_number}. ${esc(e.name)}`}</b><small>${[e.air_date, e.runtime ? e.runtime + 'm' : ''].filter(Boolean).join(' · ')}</small>${sf ? '' : `<p>${esc(e.overview || '')}</p>`}</div></div>`).join('');
    };
    q('#season').onchange = e => loadSeason(e.target.value);
    loadSeason(seasons[0].season_number);
  }
}

/* ---------- Player Servers: public iframe embeds, no unlock needed - ported
   from ark-theater-play-web's player-sources.js ---------- */
const PLAYER_SOURCES = [
  ['vidsrc-sh', 'VidSrc', id => `https://vidsrc.sh/embed/movie/${id}`, (id, s, e) => `https://vidsrc.sh/embed/tv/${id}/${s}/${e}?autonext=1`],
  ['vidsync', 'VidSync', id => `https://vidsync.pro/embed/movie/${id}`, (id, s, e) => `https://vidsync.pro/embed/tv/${id}/${s}/${e}`],
  ['moviesnexus', 'MoviesNexus', id => `https://www.moviesnexus.fun/movie/${id}?sv=multiaudio2`, (id, s, e) => `https://www.moviesnexus.fun/tv/${id}/${s}/${e}?sv=multiaudio2`],
  ['vidsrcme', 'VidSrc.me', id => `https://vidsrcme.ru/embed/movie/${id}`, (id, s, e) => `https://vidsrcme.ru/embed/tv?tmdb=${id}&season=${s}&episode=${e}`],
  ['vidsrcpro', 'VidSrc Pro', id => `https://pro.vidsrc.sbs/embed/movie/${id}`, (id, s, e) => `https://pro.vidsrc.sbs/embed/tv/${id}/${s}/${e}`],
  ['vidcore', 'VidCore', id => `https://vidcore.org/embed/movie/${id}`, (id, s, e) => `https://vidcore.org/embed/tv/${id}/${s}/${e}`],
  ['vidlink', 'VidLink', id => `https://vidlink.pro/movie/${id}`, (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}`],
  ['vidrift', 'VidRift', id => `https://embed.vidrift.net/embed/movie/${id}`, (id, s, e) => `https://embed.vidrift.net/embed/tv/${id}/${s}/${e}`],
  ['vidrock', 'VidRock', id => `https://vidrock.net/movie/${id}`, (id, s, e) => `https://vidrock.net/tv/${id}/${s}/${e}`],
  ['codeera', 'Codeera', id => `https://iembed.codeera.dev/embed/movie/${id}`, (id, s, e) => `https://iembed.codeera.dev/embed/tv/${id}/${s}/${e}`],
  ['videasy', 'Videasy', id => `https://player.videasy.net/movie/${id}`, (id, s, e) => `https://player.videasy.net/tv/${id}/${s}/${e}`],
  ['vidstuck', 'VidStuck', id => `https://vidstuck.cc/embed/movie/${id}`, (id, s, e) => `https://vidstuck.cc/embed/tv/${id}/${s}/${e}`],
  ['vidy', 'Vidy', id => `https://www.vidy.st/movie/${id}`, (id, s, e) => `https://www.vidy.st/tv/${id}/${s}/${e}`],
  ['atlantic', 'Atlantic', id => `https://atlantic.bz/embed/movie/${id}`, (id, s, e) => `https://atlantic.bz/embed/tv/${id}/${s}/${e}`],
  ['vixsrc', 'VixSrc', id => `https://vixsrc.to/movie/${id}`, (id, s, e) => `https://vixsrc.to/tv/${id}/${s}/${e}`],
  ['vidfast', 'VidFast', id => `https://vidfast.pro/movie/${id}`, (id, s, e) => `https://vidfast.pro/tv/${id}/${s}/${e}`],
  ['vidzee', 'VidZee', id => `https://player.vidzee.wtf/embed/movie/${id}`, (id, s, e) => `https://player.vidzee.wtf/embed/tv/${id}/${s}/${e}`],
  ['cinesrc', 'CineSrc', id => `https://cinesrc.st/embed/movie/${id}`, (id, s, e) => `https://cinesrc.st/embed/tv/${id}/${s}/${e}`],
  ['vidnest', 'VidNest', id => `https://vidnest.fun/movie/${id}`, (id, s, e) => `https://vidnest.fun/tv/${id}/${s}/${e}`],
].map(([id, label, movie, tv]) => ({ id, label, movie, tv }));
const playerSourceUrl = (sourceId, kind, id, season = 1, episode = 1) => {
  const source = PLAYER_SOURCES.find(s => s.id === sourceId) || PLAYER_SOURCES[0];
  return kind === 'tv' ? source.tv(id, season, episode) : source.movie(id);
};

/* ---------- Cinejoy-style protected player ---------- */
let activePlayback = null;
const STREAM_TOKEN = 'arkplay_stream_token';
function streamToken() {
  const saved = store.get(STREAM_TOKEN, null);
  if (!saved?.token || saved.expiresAt <= Date.now()) { localStorage.removeItem(STREAM_TOKEN); return null; }
  return saved.token;
}
async function unlockPlayback(code) {
  const r = await fetch('/.netlify/functions/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passphrase: code }) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(body.error || 'Unlock failed.');
  store.set(STREAM_TOKEN, { token: body.token, expiresAt: body.expiresAt });
}
function lockPlayback() { localStorage.removeItem(STREAM_TOKEN); }
async function streamProviders(token) {
  const r = await fetch('/.netlify/functions/providers?' + new URLSearchParams({ token }));
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !Array.isArray(b.providers)) throw Error(b.error || 'Could not load playback sources.');
  return b.providers.filter(p => p.enabled);
}
async function providerStream(token, { kind, id, provider, season, episode }) {
  const params = new URLSearchParams({ token, type: kind, tmdbId: id, provider: provider.id });
  if (kind === 'tv') { params.set('season', String(season || 1)); params.set('episode', String(episode || 1)); }
  const r = await fetch('/.netlify/functions/stream?' + params);
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.links?.length) throw Error(b.error || 'No playable stream found.');
  return b.links.map(link => ({ ...link, providerName: b.provider || provider.name || 'Source' }));
}
async function scraperSubtitles(token, { id, kind, season, episode }) {
  const params = new URLSearchParams({ token, tmdbId: id });
  if (kind === 'tv') { params.set('season', String(season || 1)); params.set('episode', String(episode || 1)); }
  const r = await fetch('/.netlify/functions/subtitles?' + params);
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b.success === false) throw Error(b.error || 'Subtitle search failed.');
  return b.subtitles || [];
}
function loadHls(video, url) {
  if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = url; return Promise.resolve(); }
  if (window.Hls?.isSupported()) {
    activePlayback?.hls?.destroy(); const hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
    activePlayback.hls = hls;
    // Ported from ark-theater-play-web's attachNativePlayback: without this,
    // a transient fatal error (common on some scraper providers' CDNs) left
    // playback stuck, or forced a full reload back to the start - the exact
    // "gets stuck and plays and/or starts from the beginning" bug already
    // fixed there.
    // Feeds ArkPlayer's Quality and Audio cards (see startCinejoyPlayer).
    hls.on(window.Hls.Events.MANIFEST_PARSED, (_event, data) => activePlayback?.onHlsReady?.(hls, data));
    hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, () => activePlayback?.onHlsAudio?.(hls));
    hls.on(window.Hls.Events.AUDIO_TRACK_SWITCHED, () => activePlayback?.onHlsAudio?.(hls));
    let recoveryAttempts = 0;
    hls.on(window.Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (recoveryAttempts++ >= 3) { hls.destroy(); return; }
      if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
      else if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
      else hls.destroy();
    });
    hls.loadSource(url); hls.attachMedia(video); return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js';
    s.onload = () => window.Hls?.isSupported() ? resolve(loadHls(video, url)) : reject(Error('This browser does not support HLS playback.'));
    s.onerror = () => reject(Error('Could not load the HLS player.')); document.head.appendChild(s);
  });
}
function formatTime(n) { if (!Number.isFinite(n)) return '0:00'; return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0'); }
async function startCinejoyPlayer(kind, id, title, season, episode, detail = null) {
  try { activePlayback?.ark?.destroy(); } catch {}
  try { activePlayback?.hls?.destroy(); } catch {}
  const slot = $('#player-slot');
  const token = streamToken();
  const s = Number(season) || 1, e = Number(episode) || 1;
  const epBadge = kind === 'tv' ? ` <small class="cj-ep-badge">S${s}E${e}</small>` : '';
  slot.innerHTML = `<div class="cj-player"><div class="cj-top"><span class="cj-title">${esc(title)}${epBadge}</span><button class="cj-close" data-close>×</button></div><video class="cj-video" playsinline></video><iframe class="cj-iframe" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe><div class="cj-scrim"></div><div class="cj-center"><button class="cj-big-play" aria-label="Play">▶</button></div><div class="cj-bottom"><div class="cj-progress"><input type="range" min="0" max="100" value="0" aria-label="Seek"><span class="cj-buffer"></span></div><div class="cj-controls"><button data-cj-play>▶</button><span class="cj-time">0:00 / 0:00</span><button data-cj-mute>⌕</button><input class="cj-volume" type="range" min="0" max="1" step=".05" value="1" aria-label="Volume"><span class="cj-grow"></span><button data-cj-subs>CC</button><button data-cj-sources>Servers</button><button data-cj-fullscreen>⛶</button></div></div><aside class="cj-panel"><div class="cj-panel-head"><b data-cj-panel-title>Servers</b><button data-cj-sources>×</button></div><div class="cj-server-list"></div></aside></div>`;
  const root = slot.firstElementChild, video = root.querySelector('video'), iframe = root.querySelector('.cj-iframe'), list = root.querySelector('.cj-server-list'), seek = root.querySelector('.cj-progress input'), time = root.querySelector('.cj-time');
  // Player Servers is always available, unlock or not - load it immediately
  // so there's something playable right away, exactly like ark-theater-play-
  // web's #player-frame iframe, which defaults to vidsrc-sh on page load
  // rather than waiting on a Scraper Sources unlock.
  iframe.src = playerSourceUrl('vidsrc-sh', kind, id, s, e);
  root.classList.add('showing-iframe');
  activePlayback = { root, video, hls: null, links: [], failures: [], activeLink: null, token, kind, id, season: s, episode: e, playerSource: 'vidsrc-sh', providersSettled: false };
  activePlayback.detail = detail;

  /* ---- ArkPlayer for Scraper Sources (same chrome as ark-theater-play-web
     and ARKTheater's "new player (beta)"): wraps the <video> whenever a
     scraper link plays; iframe Player Servers keep the cinejoy chrome. ---- */
  const arkMeta = (() => {
    const d = detail || {};
    const runtimeNum = kind === 'tv' ? (d.episode_run_time || [])[0] : d.runtime;
    const h = runtimeNum ? Math.floor(runtimeNum / 60) : 0, m = runtimeNum ? runtimeNum % 60 : 0;
    return {
      title: esc(title),
      eyebrow: kind === 'tv' ? `TV Show · S${s} E${e}` : 'Movie',
      year: (d.release_date || d.first_air_date || '').slice(0, 4) || null,
      runtimeLabel: runtimeNum ? (h ? `${h}h ${m}m` : `${m}m`) : null,
      rating: d.vote_average ? d.vote_average.toFixed(1) : null,
      genresLabel: (d.genres || []).slice(0, 3).map(g => esc(g.name)).join(', ') || null,
      overview: d.overview ? esc(d.overview) : null,
      onBack: () => closeOverlays(),
    };
  })();
  logoFor(kind, id).then(url => { if (url) arkMeta.logoUrl = url; }).catch(() => {});
  // Some providers serve raw SRT labelled as VTT; <track> only parses WebVTT.
  const srtToVtt = text => /^\uFEFF?WEBVTT/i.test(text.trim()) ? text
    : `WEBVTT\n\n${text.replace(/\r+/g, '').replace(/^\d+\s*$/gm, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').trim()}\n`;
  const assignTrackSrc = (trackEl, url) => {
    fetch(url).then(r => r.text())
      .then(text => { trackEl.src = URL.createObjectURL(new Blob([srtToVtt(text)], { type: 'text/vtt' })); })
      .catch(() => { trackEl.src = url; });
  };
  const destroyArk = () => {
    try { activePlayback?.ark?.destroy(); } catch {}
    if (activePlayback) activePlayback.ark = null;
    root.classList.remove('ark-mode');
  };
  const selectSubtitleIndex = (link, index) => {
    [...video.textTracks].forEach((t, i) => { t.mode = i === index ? 'showing' : 'disabled'; });
    activePlayback?.ark?.setSubtitles(
      (link?.subtitles || []).map((sub, i) => ({ ...sub, active: i === index })),
      next => selectSubtitleIndex(link, next === null || next === undefined ? -1 : next)
    );
  };
  const addExternalSubtitle = (link, sub) => {
    const t = document.createElement('track');
    t.kind = 'subtitles'; t.label = sub.display || sub.label || 'Subtitle';
    video.append(t); assignTrackSrc(t, sub.url);
    link.subtitles = [...(link.subtitles || []), { file: sub.url, label: t.label }];
    selectSubtitleIndex(link, video.textTracks.length - 1);
  };
  /* ArkPlayer menus follow ARKTheater's Android beta player: Server lists
     each provider once (plus the embed Player Servers), Quality picks among
     that provider's links with the same audio, Audio picks among its
     languages. The cinejoy Servers panel still lists every link. */
  const audioOf = link => ArkPlayer.audioLabelForLink(link);
  const qualityOf = link => link?.quality || 'Auto';
  const providerLinks = name => activePlayback.links.filter(l => l.providerName === name);
  const playLink = link => { select(link, null); if (list.dataset.mode !== 'subtitles') renderSources(); };
  const syncArkQuality = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink, hls = activePlayback.hls;
    const sameAudio = current ? providerLinks(current.providerName).filter(l => audioOf(l) === audioOf(current)) : [];
    const qualities = [...new Set(sameAudio.map(qualityOf))];
    if (qualities.length > 1) {
      ark.setQualityLevels(
        qualities.map((q, index) => ({ index, label: esc(q), active: q === qualityOf(current) })),
        index => { const next = sameAudio.find(l => qualityOf(l) === qualities[index]); if (next && next !== activePlayback.activeLink) playLink(next); },
        { auto: false }
      );
      return;
    }
    const levels = activePlayback.hlsLevels || [];
    if (hls && levels.length > 1) {
      const selectLevel = levelIndex => {
        hls.currentLevel = levelIndex;
        ark.setQualityLevels(levels.map(l => ({ ...l, active: l.index === levelIndex })), selectLevel);
      };
      selectLevel(hls.currentLevel);
      return;
    }
    ark.setQualityLevels(null, null);
  };
  const syncArkAudio = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink, hls = activePlayback.hls;
    const siblings = current ? providerLinks(current.providerName) : [];
    const labels = [...new Set(siblings.map(audioOf))];
    if (labels.length > 1) {
      ark.setAudioTracks(
        labels.map((label, index) => ({ index, label: esc(label), active: label === audioOf(current) })),
        index => {
          const options = siblings.filter(l => audioOf(l) === labels[index]);
          const next = options.find(l => qualityOf(l) === qualityOf(activePlayback.activeLink)) || options[0];
          if (next && next !== activePlayback.activeLink) playLink(next);
        }
      );
      return;
    }
    if (!hls || !hls.audioTracks || hls.audioTracks.length < 2) { ark.setAudioTracks(null, null); return; }
    ark.setAudioTracks(
      hls.audioTracks.map((t, index) => ({ index, label: esc(t.name || t.lang || `Track ${index + 1}`), active: index === hls.audioTrack })),
      index => { hls.audioTrack = index; syncArkAudio(); }
    );
  };
  const syncArkServers = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink;
    const providers = [...new Set(activePlayback.links.map(l => l.providerName))];
    const servers = providers.map(name => ({ id: 'provider:' + name, label: esc(name || 'Source'), active: name === current?.providerName }))
      .concat(PLAYER_SOURCES.map(src => ({ id: 'embed:' + src.id, label: esc(`Embed · ${src.label}`), active: false })));
    ark.setServers(servers, sid => {
      if (sid.startsWith('embed:')) {
        const src = PLAYER_SOURCES.find(x => 'embed:' + x.id === sid);
        if (src) selectPlayerSource(src, null);
        return;
      }
      const name = sid.slice('provider:'.length);
      if (name === activePlayback.activeLink?.providerName) return;
      const links = providerLinks(name), cur = activePlayback.activeLink;
      const next = links.find(l => cur && audioOf(l) === audioOf(cur) && qualityOf(l) === qualityOf(cur))
        || links.find(l => cur && audioOf(l) === audioOf(cur)) || links[0];
      if (next) playLink(next);
    });
    syncArkQuality();
    syncArkAudio();
  };
  activePlayback.onHlsAudio = hls => { if (hls === activePlayback?.hls) syncArkAudio(); };
  activePlayback.onHlsReady = (hls, data) => {
    if (hls !== activePlayback?.hls) return;
    activePlayback.hlsLevels = (data.levels || []).map((l, index) => ({
      index, sortKey: l.height || l.bitrate || 0,
      label: l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`,
    })).sort((x, y) => y.sortKey - x.sortKey);
    syncArkQuality();
    syncArkAudio();
  };
  const attachArk = link => {
    const ark = ArkPlayer.attach(video, arkMeta);
    activePlayback.ark = ark;
    activePlayback.hlsLevels = [];
    root.classList.add('ark-mode');
    selectSubtitleIndex(link, link.subtitles?.length ? 0 : -1);
    syncArkServers();
    ark.setSubtitleSearch(
      () => scraperSubtitles(token, { id, kind, season: activePlayback.season, episode: activePlayback.episode }),
      sub => addExternalSubtitle(link, sub)
    );
  };

  const setPlaying = () => root.classList.toggle('is-playing', !video.paused);
  root.querySelectorAll('[data-cj-play],.cj-big-play').forEach(b => b.onclick = () => video.paused ? video.play() : video.pause());
  root.querySelectorAll('[data-cj-sources]').forEach(b => b.onclick = () => {
    if (list.dataset.mode === 'subtitles') renderSources();
    root.classList.toggle('panel-open');
  });
  root.querySelector('[data-cj-fullscreen]').onclick = () => root.requestFullscreen?.();
  root.querySelector('[data-cj-mute]').onclick = () => { video.muted = !video.muted; };
  root.querySelector('.cj-volume').oninput = e => { video.volume = e.target.value; video.muted = false; };
  video.onplay = video.onpause = setPlaying;
  video.ontimeupdate = () => { seek.value = video.duration ? video.currentTime / video.duration * 100 : 0; time.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`; };
  seek.oninput = () => { if (video.duration) video.currentTime = video.duration * seek.value / 100; };
  const select = async (link, button) => {
    root.querySelectorAll('.cj-server').forEach(x => x.classList.toggle('active', x === button));
    root.querySelectorAll('.cj-chip').forEach(x => x.classList.remove('active'));
    activePlayback.playerSource = null; iframe.src = 'about:blank'; root.classList.remove('showing-iframe');
    activePlayback.activeLink = link; activePlayback.hls?.destroy(); activePlayback.hls = null; video.replaceChildren();
    destroyArk();
    for (const [i, sub] of (link.subtitles || []).entries()) { const t = document.createElement('track'); t.kind = 'subtitles'; t.label = sub.label || 'Subtitle'; t.default = i === 0; video.append(t); assignTrackSrc(t, sub.file); }
    attachArk(link);
    try { link.isM3U8 ? await loadHls(video, link.url) : (video.src = link.url); await video.play(); root.classList.remove('panel-open'); }
    catch (e) { list.querySelector('.cj-panel-state')?.replaceChildren(document.createTextNode(e.message)); }
  };
  const sourceButton = link => {
    const b = document.createElement('button'); b.className = 'cj-server' + (activePlayback.activeLink === link ? ' active' : '');
    b.innerHTML = `<span><b>${esc(link.providerName)}</b><small>${esc(link.server || 'Server')}${link.quality ? ' · ' + esc(link.quality) : ''}</small></span><em>${esc(link.quality || 'HD')}</em>`;
    b.onclick = () => select(link, b); return b;
  };
  // Player Servers never needs the unlock code - mirrors ark-theater-play-
  // web, where "Scraper Sources" (gated) and "Player Servers" (public
  // iframe embeds) are two independent chip rows, not one gated list.
  const selectPlayerSource = (source, button) => {
    destroyArk();
    root.querySelectorAll('.cj-chip').forEach(x => x.classList.toggle('active', x === button));
    root.querySelectorAll('.cj-server').forEach(x => x.classList.remove('active'));
    activePlayback.playerSource = source.id; activePlayback.activeLink = null;
    activePlayback.hls?.destroy(); activePlayback.hls = null; video.pause(); video.removeAttribute('src'); video.load();
    iframe.src = playerSourceUrl(source.id, kind, id, activePlayback.season, activePlayback.episode);
    root.classList.add('showing-iframe');
    root.classList.remove('panel-open');
  };
  const playerSourcesSection = () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="cj-divider">Player Servers</div><div class="cj-chip-row"></div>';
    const row = wrap.querySelector('.cj-chip-row');
    PLAYER_SOURCES.forEach(source => {
      const b = document.createElement('button');
      b.className = 'cj-chip' + (activePlayback.playerSource === source.id ? ' active' : '');
      b.textContent = source.label;
      b.onclick = () => selectPlayerSource(source, b);
      row.append(b);
    });
    return wrap;
  };
  const renderSources = () => {
    list.dataset.mode = 'sources'; root.querySelector('[data-cj-panel-title]').textContent = 'Servers'; list.replaceChildren();
    list.append(el('<div class="cj-divider">Scraper Sources</div>'));
    if (!activePlayback.links.length) {
      list.append(el(`<div class="cj-panel-state">${activePlayback.providersSettled ? 'No sources were returned for this title.' : 'Finding sources…'}</div>`));
    } else {
      activePlayback.links.forEach(link => list.append(sourceButton(link)));
      if (activePlayback.failures.length) {
        const note = document.createElement('div'); note.className = 'cj-source-note'; note.textContent = `${activePlayback.failures.length} provider${activePlayback.failures.length === 1 ? '' : 's'} returned no playable source.`; list.append(note);
      }
    }
    if (!token) list.append(playerSourcesSection());
  };
  const add = link => {
    activePlayback.links.push(link); renderSources(); syncArkServers();
    if (activePlayback.links.length === 1) select(link, list.querySelector('.cj-server'));
  };
  root.querySelector('[data-cj-subs]').onclick = async () => {
    root.classList.add('panel-open');
    root.querySelector('[data-cj-panel-title]').textContent = 'Subtitles';
    list.dataset.mode = 'subtitles';
    if (!activePlayback.activeLink) { list.innerHTML = '<div class="cj-panel-state">Select a server before searching subtitles.</div>'; return; }
    list.innerHTML = '<div class="cj-panel-state">Searching subtitles…</div>';
    try {
      const subs = await scraperSubtitles(token, { id, kind, season: activePlayback.season, episode: activePlayback.episode });
      if (!subs.length) { list.innerHTML = '<div class="cj-panel-state">No subtitles found.</div>'; return; }
      list.replaceChildren();
      subs.forEach(sub => {
        const b = document.createElement('button'); b.className = 'cj-server'; b.innerHTML = `<span><b>${esc(sub.display || sub.label || 'Subtitle')}</b><small>${esc(sub.language || 'External subtitle')}</small></span><em>CC</em>`;
        b.onclick = () => {
          const track = document.createElement('track'); track.kind = 'subtitles'; track.src = sub.url; track.label = sub.display || sub.label || 'Subtitle'; track.default = true; video.append(track);
          for (const t of video.textTracks) t.mode = 'disabled';
          track.track.mode = 'showing'; b.classList.add('active');
        }; list.append(b);
      });
    } catch (e) { list.innerHTML = `<div class="cj-panel-state">${esc(e.message)}</div>`; }
  };
  if (!token) {
    list.innerHTML = '<div class="cj-divider">Scraper Sources</div><form class="cj-unlock"><b>Unlock playback</b><small>Enter the four-digit code from your configured source service.</small><input inputmode="numeric" maxlength="4" pattern="\\d{4}" placeholder="••••"><button>Unlock</button><p></p></form>';
    list.querySelector('form').onsubmit = async evt => { evt.preventDefault(); const form = evt.currentTarget, code = form.querySelector('input').value; try { await unlockPlayback(code); await startCinejoyPlayer(kind, id, title, activePlayback.season, activePlayback.episode, activePlayback.detail); } catch (x) { form.querySelector('p').textContent = x.message; } };
    list.append(playerSourcesSection());
    return;
  }
  try {
    const providers = await streamProviders(token);
    await Promise.all(providers.map(p => providerStream(token, { kind, id, provider: p, season: activePlayback.season, episode: activePlayback.episode })
      .then(links => links.forEach(add))
      .catch(() => activePlayback.failures.push(p.name || p.id))));
    activePlayback.providersSettled = true;
    renderSources();
  } catch (e) {
    activePlayback.providersSettled = true;
    list.innerHTML = `<div class="cj-panel-state">${esc(e.message)}</div>`;
  }
}
async function play(kind, id, season, episode) {
  $('#player-overlay').hidden = false;
  $('#player-slot').innerHTML = '<div class="player-empty skeleton"></div>';
  const detail = await api(`/${kind}/${id}`).catch(() => ({ title: 'Now playing' }));
  await startCinejoyPlayer(kind, id, titleOf(detail), season, episode, detail);
}
function closeOverlays() {
  try { activePlayback?.ark?.destroy(); } catch {}
  activePlayback?.hls?.destroy(); activePlayback = null;
  document.querySelectorAll('.overlay').forEach(o => o.hidden = true);
  $('#player-slot').innerHTML = '';
  $('#detail-slot').innerHTML = '';
  document.body.classList.remove('modal-open');
}

/* ---------- search ---------- */
let searchTimer, searchResults = [];
$('#search-lang-select').innerHTML = ARK_LANGUAGES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
function openSearch() {
  $('#search-overlay').hidden = false;
  const inp = $('#search-input');
  inp.focus(); inp.select();
}
function drawSearchResults() {
  const lang = $('#search-lang-select').value;
  const r = lang ? searchResults.filter(x => x.original_language === lang) : searchResults;
  $('#search-results').innerHTML = r.map(card).join('') || '<p class="empty">No results.</p>';
}
$('#search-input').addEventListener('input', e => {
  clearTimeout(searchTimer);
  const q = e.target.value.trim();
  searchTimer = setTimeout(async () => {
    if (!q) { searchResults = []; $('#search-results').innerHTML = ''; return; }
    const d = await api('/search/multi', { query: q, include_adult: false });
    searchResults = d.results.filter(x => (x.media_type === 'movie' || x.media_type === 'tv') && x.poster_path);
    remember(searchResults);
    drawSearchResults();
  }, 280);
});
$('#search-lang-select').addEventListener('change', drawSearchResults);

/* ---------- settings: cinejoy layout + cinejoy options + ARK Play options ---------- */
const SICON = {
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  palette: '<svg viewBox="0 0 24 24"><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A1.7 1.7 0 0 1 12 22z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16.5" cy="10.5" r="1"/></svg>',
  type: '<svg viewBox="0 0 24 24"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="m6 4 14 8-14 8z"/></svg>',
  db: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
};
const REGIONS = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia']];

function pageSettings() {
  const p = prefs(), s = settings();
  const curFont = localStorage.getItem('ark_font') || 'Inter';
  const curAccent = localStorage.getItem('ark_accent') || '';
  const curTextColor = localStorage.getItem('ark_text_color') || '';
  const srow = (title, sub, control, cls = '') => `<div class="srow ${cls}"><div class="srow-text"><b>${title}</b><span>${sub}</span></div><div class="srow-ctl">${control}</div></div>`;
  const seg = (key, opts) => `<div class="seg" data-pref="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${p[key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tog = key => `<button class="toggle ${p[key] ? 'on' : ''}" data-toggle="${key}" role="switch" aria-checked="${!!p[key]}"><span></span></button>`;
  const swatch = t => `<span class="tswatch" style="background:linear-gradient(90deg,${t.a} 50%,${t.b} 50%)"></span>`;
  const curTheme = p.theme === 'custom' ? { name: 'Custom', a: p.customColor, b: p.customColor } : (THEMES.find(t => t.id === p.theme) || THEMES[0]);
  const tabs = [['account', 'Account', SICON.user], ['appearance', 'Appearance', SICON.palette], ['font', 'Font & Accent', SICON.type], ['playback', 'Playback', SICON.play], ['data', 'Data', SICON.db]];

  app.innerHTML = `<section class="settings-wrap">
    <div class="settings-title"><button class="icon-btn back-btn" onclick="history.length>1?history.back():location.hash='#/'" aria-label="Back">${SICON.back}</button>${SICON.gear}<h1>Settings</h1></div>
    <nav class="stabs scrollbar-hide">${tabs.map(([id, l, ic], i) => `<button data-tab="${id}" class="${i ? '' : 'on'}">${ic}${l}</button>`).join('')}</nav>

    <div class="scard" id="sec-account"><div class="scard-head"><h2>Account</h2><p>Sync your watchlist across devices with ARK Theater's shared library.</p></div>
      ${srow(SharedWatchlist.isLinked() ? 'Linked to shared library' : 'Not linked', SharedWatchlist.isLinked() ? 'This browser shares its list with your paired devices.' : 'Create a pairing code here, or join one from ARK Theater.', '')}
      <div class="srow column"><div class="share-actions" id="sw-body"></div><div class="share-status" id="sw-status"></div></div>
      ${srow('Scraper Sources', 'Enter the four-digit code from ARKTheater\'s Settings → ArkPlay unlock code to enable scraper playback here (separate from Player Servers, which never need a code).', '')}
      <div class="srow column"><div class="share-actions" id="unlock-body"></div><div class="share-status" id="unlock-status"></div></div>
    </div>

    <div class="scard" id="sec-appearance"><div class="scard-head"><h2>Appearance</h2><p>Change the look of the site to suit your needs.</p></div>
      ${srow('Theme', 'Pick a color palette for the entire interface.', `<div class="tpick"><button class="tpick-btn" id="tpick-btn">${swatch(curTheme)}<span>${esc(curTheme.name)}</span>${SICON.chev}</button>
        <div class="tmenu" id="tmenu" hidden>
          <label class="titem custom"><span class="tplus">${SICON.plus}</span><span>Custom</span><input type="color" id="tcustom" value="${esc(p.customColor)}"></label>
          <div class="tsep"></div>
          ${THEMES.map(t => `<button class="titem" data-theme="${t.id}">${swatch(t)}<span>${t.name}</span>${p.theme === t.id ? SICON.check : ''}</button>`).join('')}
        </div></div>`)}
      ${srow('Episode View Style', 'Choose how episodes appear on series pages.', seg('episodeView', [['carousel', 'Carousel'], ['grid', 'Grid']]))}
      ${srow('Detail View Type', 'Pick between a full page or a compact modal.', seg('detailView', [['page', 'Page'], ['modal', 'Modal']]))}
      ${srow('Use Image Logos', 'Display movie and series titles as image logos.', tog('imageLogos'))}
      ${srow('Spoiler-Free Mode', 'Hide information about episodes.', tog('spoilerFree'))}
      ${srow('Reduce Motion', 'Reduce effects and stop the hero carousel from auto-advancing.', tog('reduceMotion'))}
    </div>

    <div class="scard" id="sec-font"><div class="scard-head"><h2>App Font</h2><p>From ARK Play — applies to the whole interface.</p></div>
      <div class="font-grid">${ARK_FONTS.map(f => `<button class="font-option${f.family === curFont ? ' active' : ''}" data-font="${esc(f.family)}" style="font-family:'${esc(f.family)}',sans-serif"><span class="fname">${esc(f.label)}</span><span class="fdesc">${esc(f.desc)}</span></button>`).join('')}</div>
      <div class="scard-head" style="margin-top:28px"><h2>Accent Color</h2><p>From ARK Play — tints the logo, Top 10 numerals, slide progress and saved state.</p></div>
      <div class="accent-grid"><button class="accent-swatch${curAccent ? '' : ' active'}" data-accent="" aria-label="Default" title="Default" style="background:linear-gradient(135deg,#e6ffd0,#95ff50 45%,#5fc41f 75%,#2e6b0b)"></button>${ARK_ACCENTS.map(a => `<button class="accent-swatch${a.id === curAccent ? ' active' : ''}" data-accent="${a.id}" aria-label="${esc(a.name)}" title="${esc(a.name)}" style="background:linear-gradient(135deg,${a.c1},${a.c2} 45%,${a.c3} 75%,${a.c4})"></button>`).join('')}</div>
      <div class="scard-head" style="margin-top:28px"><h2>Text Color</h2><p>From ARK Play — changes the default reading color used across the interface.</p></div>
      <div class="accent-grid"><button class="accent-swatch${curTextColor ? '' : ' active'}" data-text-color="" aria-label="Default" title="Default" style="background:#ffffff"></button>${ARK_TEXT_COLORS.map(t => `<button class="accent-swatch${t.id === curTextColor ? ' active' : ''}" data-text-color="${t.id}" aria-label="${esc(t.name)}" title="${esc(t.name)}" style="background:${t.c}"></button>`).join('')}</div>
    </div>

    <div class="scard" id="sec-data"><div class="scard-head"><h2>Data</h2><p>Metadata source and region (from ARK Play).</p></div>
      <div class="srow column"><div class="srow-text"><b>TMDB API Key</b><span>Used to fetch movie &amp; TV metadata. Stored only in this browser. Leave empty to use the built-in key.</span></div>
        <div class="set-inline"><input id="set-key" class="set-input" placeholder="TMDB API Key (v3)" autocomplete="off" value="${esc(localStorage.getItem('ark_tmdb_key') || '')}"><button class="btn-primary sm" id="set-key-save">Save Key</button></div><div class="share-status" id="key-status"></div></div>
      ${srow('Streaming Region', 'Country for “Where to watch” and Browse by Provider.', `<div class="set-inline"><select class="season-select" id="set-region">${REGIONS.map(([v, l]) => `<option value="${v}" ${s.region === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn-primary sm" id="set-region-save">Save</button></div>`)}
    </div>
    <p class="attrib settings-foot">Metadata from TMDB · availability from JustWatch. This site does not host or stream any titles.</p>
  </section>`;

  /* tabs scroll to their section + scrollspy */
  const tabBtns = [...app.querySelectorAll('.stabs button')];
  tabBtns.forEach(b => b.onclick = () => { const el = $('#sec-' + b.dataset.tab); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 150, behavior: prefs().reduceMotion ? 'auto' : 'smooth' }); });
  const spy = () => { if (!$('.stabs')) return window.removeEventListener('scroll', spy); let cur = tabBtns[0]; tabBtns.forEach(b => { if ($('#sec-' + b.dataset.tab).getBoundingClientRect().top < 220) cur = b; }); tabBtns.forEach(b => b.classList.toggle('on', b === cur)); };
  window.addEventListener('scroll', spy, { passive: true });

  /* appearance */
  app.querySelectorAll('.seg').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setPref(g.dataset.pref, b.dataset.v); });
  app.querySelectorAll('[data-toggle]').forEach(t => t.onclick = () => { const on = !t.classList.contains('on'); t.classList.toggle('on', on); t.setAttribute('aria-checked', on); setPref(t.dataset.toggle, on); });
  const menu = $('#tmenu');
  $('#tpick-btn').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener('click', function closeT(e) { if (!document.body.contains(menu)) return document.removeEventListener('click', closeT); if (!e.target.closest('.tpick')) menu.hidden = true; });
  menu.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { setPref('theme', b.dataset.theme); pageSettingsKeepScroll(); });
  $('#tcustom').oninput = e => { store.set('cj_prefs', { ...store.get('cj_prefs', {}), theme: 'custom', customColor: e.target.value }); applyPrefs(); };
  $('#tcustom').onchange = () => pageSettingsKeepScroll();

  /* ARK font + accent */
  app.querySelectorAll('[data-font]').forEach(o => o.onclick = () => { applyArkFont(o.dataset.font); app.querySelectorAll('[data-font]').forEach(x => x.classList.remove('active')); o.classList.add('active'); });
  app.querySelectorAll('[data-accent]').forEach(o => o.onclick = () => {
    if (o.dataset.accent) applyArkAccent(o.dataset.accent);
    else { ['--gold-1', '--gold-2', '--gold-3', '--gold-4'].forEach(v => document.documentElement.style.removeProperty(v)); try { localStorage.removeItem('ark_accent'); } catch {} }
    app.querySelectorAll('[data-accent]').forEach(x => x.classList.remove('active')); o.classList.add('active');
  });
  app.querySelectorAll('[data-text-color]').forEach(o => o.onclick = () => {
    applyArkTextColor(o.dataset.textColor);
    app.querySelectorAll('[data-text-color]').forEach(x => x.classList.remove('active')); o.classList.add('active');
  });

  /* data */
  $('#set-key-save').onclick = () => {
    const v = $('#set-key').value.trim();
    try { v ? localStorage.setItem('ark_tmdb_key', v) : localStorage.removeItem('ark_tmdb_key'); } catch {}
    cache.clear();
    api('/configuration').then(() => { $('#key-status').textContent = v ? 'API key saved and verified.' : 'Using built-in key.'; $('#key-status').classList.remove('err'); })
      .catch(e => { $('#key-status').textContent = e.message; $('#key-status').classList.add('err'); });
  };
  $('#set-region-save').onclick = () => {
    const r = $('#set-region').value;
    store.set('ark_region', r); cache.clear(); $('#set-region-save').textContent = 'Saved ✓'; setTimeout(() => { const b = $('#set-region-save'); if (b) b.textContent = 'Save'; }, 1500);
  };
  drawShare();
  drawUnlock();
}
function pageSettingsKeepScroll() { const y = scrollY; pageSettings(); window.scrollTo(0, y); }

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action],[data-play],[data-list],[data-close],.arrow');
  if (!t) { if (e.target.classList.contains('overlay')) closeOverlays(); return; }
  if (t.dataset.action === 'search') openSearch();
  else if (t.dataset.action === 'settings') location.hash = '#/settings';
  else if (t.dataset.action === 'more') $('#more-overlay').hidden = false;
  else if (t.dataset.close != null) closeOverlays();
  else if (t.dataset.play) { const [k, id, s, ep] = t.dataset.play.split(':'); play(k, id, s, ep); }
  else if (t.dataset.list) {
    const x = itemIndex.get(t.dataset.list); if (!x) return;
    const added = toggleList(x);
    t.classList.toggle('saved', added); t.innerHTML = added ? ICON.check : ICON.plus;
  } else if (t.classList.contains('arrow')) {
    const tr = t.parentElement.querySelector('.track');
    tr.scrollBy({ left: (t.classList.contains('l') ? -1 : 1) * tr.clientWidth * 0.8 });
  }
});
document.addEventListener('click', e => {
  const c = e.target.closest('a.card');
  if (c && prefs().detailView === 'modal') {
    const m = c.getAttribute('href').match(/^#\/(movie|series)\/(\d+)/);
    if (m) { e.preventDefault(); openDetailModal(m[1] === 'series' ? 'tv' : 'movie', m[2]); return; }
  }
  if (e.target.closest('#search-results .card')) closeOverlays();
});
async function openDetailModal(kind, id) {
  $('#search-overlay').hidden = true;
  const o = $('#detail-overlay'), slot = $('#detail-slot');
  o.hidden = false; document.body.classList.add('modal-open'); o.scrollTop = 0;
  slot.innerHTML = '<div class="hero skeleton"></div>';
  try { await pageDetail(kind, id, slot); } catch (err) { slot.innerHTML = `<section class="page"><h1>Something went wrong</h1><p class="sub">${esc(err.message)}</p></section>`; }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeOverlays();
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
});

/* ---------- nav pill ---------- */
function updateNav(section) {
  document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === section));
  const active = document.querySelector('.desktop-nav .nav-item.active'), pill = $('#nav-pill');
  if (active) { pill.style.opacity = 1; pill.style.width = active.offsetWidth + 'px'; pill.style.transform = `translate3d(${active.offsetLeft}px,0,0)`; }
  else pill.style.opacity = 0;
}
window.addEventListener('resize', () => updateNav(document.querySelector('[data-route].active')?.dataset.route ?? null));

/* ---------- router ---------- */
async function route() {
  clearInterval(heroTimer);
  if (listCleanup) { listCleanup(); listCleanup = null; }
  if (creditsCleanup) { creditsCleanup(); creditsCleanup = null; }
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [a, b, c] = parts;
  const section = !a ? '' : a === 'movie' ? 'movies' : ['movies', 'series', 'lists', 'live', 'credits'].includes(a) ? a : null;
  updateNav(section);
  window.scrollTo(0, 0);
  app.innerHTML = '<div class="hero skeleton"></div>';
  try {
    const id = (b || '').split('-')[0];
    if (!a) await pageHome();
    else if (a === 'movies') await pageBrowse('movie');
    else if (a === 'series' && !b) await pageBrowse('tv');
    else if (a === 'lists') pageList();
    else if (a === 'live') pageLiveTv();
    else if (a === 'credits') pageCredits();
    else if (a === 'settings') pageSettings();
    else if (a === 'movie' && id) await pageDetail('movie', id);
    else if (a === 'series' && id) await pageDetail('tv', id);
    else if (a === 'provider' && id) await pageProvider(id);
    else if (a === 'person' && id) await pagePerson(id);
    else if (a === 'category' && b && c) await pageBrowse(b, { endpoint: `/${c === 'trending' ? 'trending/' + b + '/week' : b + '/' + c}`, title: `${c === 'trending' ? 'Trending' : 'Top Rated'} ${b === 'tv' ? 'Shows' : 'Movies'}`, sub: ' ', provider: 'x' });
    else app.innerHTML = '<section class="page"><h1>Not found</h1><p class="sub">This page doesn’t exist.</p></section>';
  } catch (err) {
    app.innerHTML = `<section class="page"><h1>Something went wrong</h1><p class="sub">${esc(err.message)}</p></section>`;
  }
}
initArkFont();
initArkAccent();
initArkTextColor();
window.addEventListener('hashchange', route);
route();

/* Shared-watchlist: local adds/removes push immediately (Watchlist.add/remove);
   this poll only picks up changes made on other linked devices. */
const pollShared = () => SharedWatchlist.isLinked() && SharedWatchlist.pullSync().catch(() => {});
pollShared();
setInterval(pollShared, 15000);
/* keep any visible +/✓ buttons in sync when the list changes from elsewhere */
document.addEventListener('ark:watchlist-changed', () => {
  document.querySelectorAll('[data-list]').forEach(b => { const x = itemIndex.get(b.dataset.list); if (!x) return; const on = inList(x); b.classList.toggle('saved', on); b.innerHTML = on ? ICON.check : ICON.plus; });
});
